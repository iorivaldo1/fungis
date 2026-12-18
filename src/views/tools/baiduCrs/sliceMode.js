import { reactive } from 'vue'

/**
 * BD09MC 切片网格模式（原 views/Baidu/TileSlice.vue 的脚本部分）
 *
 * 逻辑没有改：把百度自有切片编号换算成 GeoServer 的 TILECOL/TILEROW，
 * 用 BMap.TileLayer 挂两个 WMTS 图层，并实时读出 level / 比例尺 / 中心点。
 *
 * 与旧页的差别只有生命周期：
 * - 地图实例由 useMapAdapter 的 baidu 引擎托管，与坐标偏差模式共用一份 BMap；
 * - 瓦片图层实例放在非响应式 Map 里（避免把 BMap 对象包成 Proxy），
 *   deactivate() 摘图层、activate() 按当前勾选状态重建；
 * - 显隐/透明度存在 state.layers 里，来回切换不丢。
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''
const WMTS_URL = `${API_BASE}/geoserver/gwc/service/wmts`
const TILEMATRIXSET = 'BD09MC'
const GRIDSET_MIN_X = -33554432 // -2^25
const GRIDSET_MIN_Y = -16777216 // -2^24
const GRIDSET_MAX_X = 33554432 //  2^25
const GRIDSET_MAX_Y = 16777216 //  2^24

export const SLICE_DEFAULT_VIEW = { center: [103.05, 30.02], zoom: 16 }

const MAP_STYLE = {
  styleJson: [{ featureType: 'districtlabel', elementType: 'all', stylers: { visibility: 'off' } }]
}

const EMPTY_TILE_URL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

/**
 * 各图层在 GeoServer GWC BD09MC (EPSG:99001) 下的有效行列号范围
 * 格式：{ [zoom]: [minCol, maxCol, minRow, maxRow] }，来源：WMTS GetCapabilities TileMatrixSetLimits
 */
const LAYER_DEFS = [
  {
    name: '河流 (hydro:ya_river_bd09mc)',
    layerName: 'hydro:ya_river_bd09mc',
    format: 'image/png',
    zIndex: 2,
    visible: true,
    opacity: 1,
    tileLimits: {
      3: [5, 5, 1, 1],
      4: [10, 10, 3, 3],
      5: [21, 21, 6, 6],
      6: [42, 42, 12, 12],
      7: [85, 85, 25, 25],
      8: [171, 171, 50, 51],
      9: [342, 343, 100, 102],
      10: [685, 687, 201, 205],
      11: [1370, 1375, 402, 410],
      12: [2740, 2750, 804, 820],
      13: [5481, 5501, 1608, 1640],
      14: [10963, 11002, 3216, 3281],
      15: [21926, 22005, 6433, 6562],
      16: [43853, 44010, 12867, 13124],
      17: [87707, 88021, 25734, 26249],
      18: [175414, 176043, 51469, 52498],
      19: [350828, 352087, 102939, 104996]
    }
  },
  {
    name: '影像 (ya_yuchenqu_dom_l17)',
    layerName: 'imagery:ya_yuchenqu_dom_l17_bd09mc',
    // image/png8 = 调色板 + 1 位全透明色，体积约 50kb（png 200kb / jpeg 有白边）
    format: 'image/png8',
    zIndex: 1,
    visible: true,
    opacity: 1,
    tileLimits: {
      3: [5, 5, 1, 1],
      4: [10, 10, 3, 3],
      5: [21, 21, 6, 6],
      6: [42, 42, 12, 12],
      7: [85, 85, 25, 25],
      8: [171, 171, 50, 50],
      9: [343, 343, 101, 101],
      10: [686, 687, 202, 202],
      11: [1373, 1374, 405, 405],
      12: [2747, 2749, 810, 811],
      13: [5495, 5498, 1621, 1623],
      14: [10990, 10996, 3243, 3247],
      15: [21980, 21992, 6486, 6495],
      16: [43960, 43985, 12973, 12990],
      17: [87920, 87970, 25947, 25981],
      18: [175840, 175941, 51895, 51963],
      19: [351681, 351883, 103790, 103927]
    }
  }
]

/**
 * 百度切片坐标 (xb, yb, zb) -> WMTS TILECOL / TILEROW
 * 百度: y 轴向北递增；WMTS: TILEROW 从北向南递增
 */
const baiduTileToWmts = (xb, yb, zb) => {
  const tileSpan = 256 * Math.pow(2, 18 - zb)
  const TILECOL = Math.round((xb * tileSpan - GRIDSET_MIN_X) / tileSpan)
  const TILEROW = Math.round((GRIDSET_MAX_Y - (yb + 1) * tileSpan) / tileSpan)
  return { TILECOL, TILEROW }
}

/** 校验当前缩放级别与瓦片行列号是否落在 GWC 图层有效范围内 */
const isTileInBounds = (tileLimits, zoom, col, row) => {
  if (!tileLimits) return true
  const range = tileLimits[zoom]
  if (!range) return false
  const [minCol, maxCol, minRow, maxRow] = range
  return col >= minCol && col <= maxCol && row >= minRow && row <= maxRow
}

const formatScale = (scaleDenominator) => `1:${Math.round(scaleDenominator).toLocaleString('zh-CN')}`

/**
 * @param {Object} options
 * @param {Object} options.map   useMapAdapter 的 wrap 代理（addTileLayer / addEventListener 会被托管）
 * @param {Object} options.BMap  百度地图命名空间（脚本异步加载，由页面注入）
 */
export function createSliceMode({ map, BMap }) {
  const state = reactive({
    zoomLevel: '--',
    scaleText: '--',
    centerText: '',
    layers: LAYER_DEFS.map((def) => ({ ...def }))
  })

  /** 下标 -> { layer, container }；BMap 对象不进 reactive，避免被 Proxy 包住 */
  const instances = new Map()
  let view = null
  let active = false

  const createLayer = (cfg) => {
    const layer = new BMap.TileLayer({
      isTransparentPng: cfg.format === 'image/png',
      zIndex: cfg.zIndex
    })
    layer.getTilesUrl = (tileCoord, zoom) => {
      const { TILECOL, TILEROW } = baiduTileToWmts(tileCoord.x, tileCoord.y, zoom)
      if (!isTileInBounds(cfg.tileLimits, zoom, TILECOL, TILEROW)) {
        return EMPTY_TILE_URL
      }
      const params = new URLSearchParams({
        SERVICE: 'WMTS',
        REQUEST: 'GetTile',
        VERSION: '1.0.0',
        LAYER: cfg.layerName,
        STYLE: '',
        FORMAT: cfg.format || 'image/png',
        TILEMATRIXSET,
        TILEMATRIX: `EPSG:99001:${zoom}`,
        TILEROW,
        TILECOL
      })
      return `${WMTS_URL}?${params}`
    }
    return layer
  }

  /**
   * addTileLayer 前后对比 DOM，捕获新建的瓦片容器元素——BMap 不给图层对应容器，
   * 透明度只能落到这个 div 上（这也是旧页留下的唯一可行办法）。
   */
  const addLayer = (idx) => {
    const cfg = state.layers[idx]
    if (!cfg || instances.has(idx)) return
    const layer = createLayer(cfg)
    const mapEl = typeof map.getContainer === 'function' ? map.getContainer() : null
    const before = mapEl ? new Set(mapEl.querySelectorAll('*')) : null

    map.addTileLayer(layer)

    let container = null
    if (mapEl && before) {
      for (const el of mapEl.querySelectorAll('div')) {
        if (!before.has(el)) {
          container = el
          break
        }
      }
    }
    if (container) container.style.opacity = cfg.opacity
    instances.set(idx, { layer, container })
  }

  const removeLayer = (idx) => {
    const record = instances.get(idx)
    if (!record) return
    map.removeTileLayer(record.layer)
    instances.delete(idx)
  }

  const toggleLayer = (idx) => {
    const cfg = state.layers[idx]
    if (!cfg) return
    if (cfg.visible) addLayer(idx)
    else removeLayer(idx)
  }

  const updateLayerOpacity = (idx) => {
    const cfg = state.layers[idx]
    const record = instances.get(idx)
    if (!cfg || !record || !record.container) return
    record.container.style.opacity = cfg.opacity
  }

  const updateMapInfo = () => {
    const zoom = map.getZoom()
    state.zoomLevel = zoom

    const p1 = map.pixelToPoint(new BMap.Pixel(0, 0))
    const p2 = map.pixelToPoint(new BMap.Pixel(100, 0))
    if (p1 && p2) {
      const metersPerPixel = map.getDistance(p1, p2) / 100
      // 96 dpi ≈ 3779.5 px/m，得到与百度右下角同口径的分母
      const scaleDenominator = metersPerPixel * (96 / 0.0254)
      if (Number.isFinite(scaleDenominator) && scaleDenominator > 0) {
        state.scaleText = formatScale(scaleDenominator)
      }
    }

    const center = map.getCenter()
    if (center) state.centerText = `${center.lng.toFixed(6)}, ${center.lat.toFixed(6)}`
  }

  const activate = () => {
    if (active) return
    active = true
    if (typeof map.setMapStyleV2 === 'function') map.setMapStyleV2(MAP_STYLE)
    const target = view || SLICE_DEFAULT_VIEW
    map.centerAndZoom(new BMap.Point(target.center[0], target.center[1]), target.zoom)
    state.layers.forEach((cfg, idx) => {
      if (cfg.visible) addLayer(idx)
    })
    map.addEventListener('zoomend', updateMapInfo)
    map.addEventListener('moveend', updateMapInfo)
    map.addEventListener('tilesloaded', updateMapInfo)
    updateMapInfo()
  }

  const deactivate = () => {
    if (!active) return
    active = false
    map.removeEventListener('zoomend', updateMapInfo)
    map.removeEventListener('moveend', updateMapInfo)
    map.removeEventListener('tilesloaded', updateMapInfo)
    const center = map.getCenter()
    if (center) view = { center: [center.lng, center.lat], zoom: map.getZoom() }
    state.layers.forEach((cfg, idx) => removeLayer(idx))
  }

  const dispose = () => {
    deactivate()
    instances.clear()
  }

  return { state, toggleLayer, updateLayerOpacity, activate, deactivate, dispose }
}