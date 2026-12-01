import { ref, watch } from 'vue'

/**
 * OSM 矢量瓦片查询（移植自 LocalPros/0928_osm_data/0928_sichuan_osm_preview_3D.html）
 *
 * 职责：
 *   - 开关状态与提示文案（纯界面态）
 *   - 点击地图 → Web 墨卡托行列号 → 高亮外包框 + 深色玻璃弹窗
 *   - 样式切换（map.setStyle）后由页面调用 onStyleLoaded() 重建高亮图层
 *
 * 坐标换算与超分提示的算法与参考页保持一致：Z > maxDataZoom 时按数据层级
 * 回算真实瓦片路径，并提示当前层级由矢量超分渲染。
 */

const SOURCE_ID = 'osm-clicked-tile-source'
const FILL_ID = 'osm-clicked-tile-fill'
const STROKE_ID = 'osm-clicked-tile-stroke'

// 经纬度 → 瓦片行列号（Web 墨卡托标准算法）
export function lngLatToTile(lng, lat, zoom) {
  const z = Math.floor(zoom)
  const n = Math.pow(2, z)
  const x = Math.floor((lng + 180.0) / 360.0 * n)
  const latRad = lat * Math.PI / 180.0
  const y = Math.floor((1.0 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2.0 * n)
  return { z, x, y }
}

// 瓦片行列号 → 经纬度外包框 [minLon, minLat, maxLon, maxLat]
export function tileToBoundingBox(z, x, y) {
  const n = Math.pow(2, z)
  const minLon = x / n * 360.0 - 180.0
  const maxLon = (x + 1) / n * 360.0 - 180.0
  const latRadMin = Math.atan(Math.sinh(Math.PI * (1.0 - 2.0 * (y + 1) / n)))
  const latRadMax = Math.atan(Math.sinh(Math.PI * (1.0 - 2.0 * y / n)))
  return [minLon, latRadMin * 180.0 / Math.PI, maxLon, latRadMax * 180.0 / Math.PI]
}

export function useOsmTileQuery({
  getMap,
  tilePrefix = 'tiles_osm_sichuan',
  maxDataZoom = 15
} = {}) {
  const enabled = ref(false)
  const hint = ref('')

  let popup = null
  let feature = null
  let bound = false
  let updating = false

  function map() {
    return getMap ? getMap() : null
  }

  function removePopup() {
    if (popup && popup.isOpen()) popup.remove()
  }

  function setHighlight(data) {
    const m = map()
    const source = m && m.getSource(SOURCE_ID)
    if (source && typeof source.setData === 'function') source.setData(data)
  }

  function clearHighlight() {
    feature = null
    setHighlight({ type: 'FeatureCollection', features: [] })
  }

  function ensurePopup() {
    if (popup || !window.maplibregl) return
    popup = new window.maplibregl.Popup({
      closeButton: true,
      closeOnClick: false,
      offset: 12,
      className: 'osm-tile-popup'
    })
    popup.on('close', () => {
      // 更新弹窗内容时会先 close 再 open，这里要跳过，避免自己把高亮清掉
      if (updating) return
      clearHighlight()
    })
  }

  // 样式切换后重建高亮图层（map.setStyle 会移除运行时添加的 source/layer）
  function ensureLayers() {
    const m = map()
    if (!m || typeof m.addSource !== 'function') return
    if (m.getSource(SOURCE_ID)) {
      setHighlight({
        type: 'FeatureCollection',
        features: feature ? [feature] : []
      })
      return
    }
    m.addSource(SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: feature ? [feature] : [] }
    })
    if (!m.getLayer(FILL_ID)) {
      m.addLayer({
        id: FILL_ID,
        type: 'fill',
        source: SOURCE_ID,
        paint: { 'fill-color': '#38bdf8', 'fill-opacity': 0.16 }
      })
    }
    if (!m.getLayer(STROKE_ID)) {
      m.addLayer({
        id: STROKE_ID,
        type: 'line',
        source: SOURCE_ID,
        paint: {
          'line-color': '#38bdf8',
          'line-width': 2,
          'line-dasharray': [2, 2]
        }
      })
    }
  }

  function applyEnabled(value) {
    const m = map()
    if (m && m.getCanvas()) m.getCanvas().style.cursor = value ? 'crosshair' : ''
    hint.value = value ? '已开启（点击地图查询）' : ''
    if (!value) {
      removePopup()
      clearHighlight()
    }
  }

  watch(enabled, applyEnabled)

  function toggle(force) {
    enabled.value = typeof force === 'boolean' ? force : !enabled.value
  }

  function onMapClick(e) {
    if (!enabled.value) return
    const m = map()
    if (!m) return

    const lng = e.lngLat.lng
    const lat = e.lngLat.lat
    const currentZoom = m.getZoom()
    const tile = lngLatToTile(lng, lat, currentZoom)
    const bbox = tileToBoundingBox(tile.z, tile.x, tile.y)

    feature = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [bbox[0], bbox[1]],
          [bbox[2], bbox[1]],
          [bbox[2], bbox[3]],
          [bbox[0], bbox[3]],
          [bbox[0], bbox[1]]
        ]]
      }
    }

    updating = true
    try {
      ensureLayers()
      setHighlight({ type: 'FeatureCollection', features: [feature] })

      const isOverzoomed = tile.z > maxDataZoom
      const sourceTile = isOverzoomed ? lngLatToTile(lng, lat, maxDataZoom) : tile
      const relativePath = `${tilePrefix}/${sourceTile.z}/${sourceTile.x}/${sourceTile.y}.pbf`

      const html = `
        <div class="osm-tile-popup-body">
          <div class="osm-tile-popup-header">
            <span>瓦片坐标查询</span>
            <span style="font-size:12px;color:#38bdf8;">Zoom ${currentZoom.toFixed(2)}</span>
          </div>
          <div class="osm-tile-popup-row"><span class="osm-tile-popup-label">视窗层级 (Z):</span><span class="osm-tile-popup-val">${tile.z}</span></div>
          <div class="osm-tile-popup-row"><span class="osm-tile-popup-label">列号 (X):</span><span class="osm-tile-popup-val">${tile.x}</span></div>
          <div class="osm-tile-popup-row"><span class="osm-tile-popup-label">行号 (Y):</span><span class="osm-tile-popup-val">${tile.y}</span></div>
          <div class="osm-tile-popup-row"><span class="osm-tile-popup-label">点击坐标:</span><span class="osm-tile-popup-val">${lng.toFixed(5)}, ${lat.toFixed(5)}</span></div>
          <div class="osm-tile-popup-row"><span class="osm-tile-popup-label">经度范围:</span><span class="osm-tile-popup-val">${bbox[0].toFixed(4)} ~ ${bbox[2].toFixed(4)}</span></div>
          <div class="osm-tile-popup-row"><span class="osm-tile-popup-label">纬度范围:</span><span class="osm-tile-popup-val">${bbox[1].toFixed(4)} ~ ${bbox[3].toFixed(4)}</span></div>
          <div class="osm-tile-popup-path">
            瓦片路径:<br /><b>${relativePath}</b>
            ${isOverzoomed ? `<div class="osm-tile-overscaled-badge">当前 Z=${tile.z} 采用 ${maxDataZoom} 级切片矢量超分渲染</div>` : ''}
          </div>
        </div>`

      ensurePopup()
      if (popup) popup.setLngLat(e.lngLat).setHTML(html).addTo(m)
    } finally {
      updating = false
    }
  }

  // 地图实例就绪后调用一次
  function bind() {
    const m = map()
    if (!m || bound) return
    bound = true
    m.on('click', onMapClick)
    ensurePopup()
    ensureLayers()
  }

  // 底图样式切换完成后调用：弹窗与高亮重新挂回新样式
  function onStyleLoaded() {
    updating = true
    removePopup()
    feature = null
    try {
      ensurePopup()
      ensureLayers()
    } finally {
      updating = false
    }
  }

  function dispose() {
    removePopup()
    popup = null
    feature = null
    bound = false
  }

  return { enabled, hint, toggle, bind, onStyleLoaded, dispose }
}
