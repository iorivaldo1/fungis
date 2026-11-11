/**
 * 移动端 3D（MapLibre GL）瓦片源配置
 *
 * 设计目标：本地静态瓦片目录与线上 Martin 服务共用同一份前端代码，
 *          差异只通过 .env 里的 VITE_TILES_3D 一个变量表达。
 *
 *   .env.development  VITE_TILES_3D=/tiles_toomap/{z}/{x}/{y}.pbf
 *                     → http://localhost:3000/tiles_toomap/... → vite proxy → 本地 nginx 8088
 *                     （本地 nginx: /tiles_toomap/ → D:/TOOMAP_DATA/tiles/）
 *   .env.production   VITE_TILES_3D=/tiles_mb/toomap/{z}/{x}/{y}.pbf
 *                     → https://www.fungis.site/tiles_mb/... → nginx 反代 → Martin
 *
 * 注意：不要用 Martin 的 TileJSON 端点（source.url）作为矢量源，
 *      本地没有 Martin 时该路径不可用，会导致两套代码。
 */

// env 缺失时的兜底：指向本地 nginx 的 toomap 静态目录
// 注意不是 /tiles_base（那是 SMGI 天地图数据，图层名与 toomap 样式不匹配）
const DEFAULT_TEMPLATE = '/tiles_toomap/{z}/{x}/{y}.pbf'

// 构建期注入的原始模板（相对路径或完整 URL）
export const TILE_3D_TEMPLATE = import.meta.env.VITE_TILES_3D || DEFAULT_TEMPLATE

// 数据实际可用层级（toomap.mbtiles metadata: minzoom=3 / maxzoom=15）
export const TILE_3D_MINZOOM = 3
export const TILE_3D_SOURCE_MAXZOOM = 15

// 画布允许缩放到的最大级别。
// 超过数据层级后 MapLibre 会用 z15 的瓦片放大渲染（overzoom），
// 因此 source.maxzoom 必须留在 15，否则会去请求不存在的 z16/z17 而拿到 404。
export const TILE_3D_MAXZOOM = 17

/**
 * 绝对地址模板。
 *
 * 不能写成 new URL(TILE_3D_TEMPLATE, location.origin)：
 * URL 规范化会把路径里的 { } 百分号编码成 %7B %7D，
 * MapLibre 拿到的模板就不再匹配，结果是瓦片全部 404。
 */
export const TILE_3D_URL = /^https?:\/\//i.test(TILE_3D_TEMPLATE)
  ? TILE_3D_TEMPLATE
  : location.origin + TILE_3D_TEMPLATE

/**
 * 把地址模板替换成一片具体瓦片的地址（仅用于日志与排查）
 */
export function buildTile3dUrl(z, x, y) {
  return TILE_3D_URL
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
}

/**
 * 返回当前 3D 瓦片源的解析结果，初始化地图时打一条日志，
 * 出问题时能立刻看出用的是静态目录还是 Martin。
 */
export function describeTile3dSource() {
  // 通过路径前缀判断后端类型，排查时能快速分辨是不是指错了数据目录
  let backend = 'static'
  if (/\/tiles_mb\//.test(TILE_3D_URL)) {
    backend = 'martin'
  } else if (!/\/tiles_toomap\//.test(TILE_3D_URL)) {
    backend = 'static-unknown' // 既不是 Martin 也不是 toomap 目录，极可能指到了 SMGI 数据
  }

  return {
    backend,
    template: TILE_3D_TEMPLATE,
    url: TILE_3D_URL,
    minzoom: TILE_3D_MINZOOM,
    maxzoom: TILE_3D_SOURCE_MAXZOOM,
    mapMaxzoom: TILE_3D_MAXZOOM,
    glyphs: GLYPHS_URL
  }
}

/* ========================================================================== *
 * 以下为 MapLibre GL 的按需加载与样式加工
 * ========================================================================== */

const MAPLIBRE_JS = '/Public/lib/maplibre-gl/maplibre-gl.js'
const MAPLIBRE_CSS = '/Public/lib/maplibre-gl/maplibre-gl.css'
const TOOMAP_STYLE_JS = '/Public/js/toomapVectorMapStyle.js'

// 字体切片地址模板（Glyphs）
// 字体不进前端构建产物，由 nginx 的 /toomap_fonts/ 提供：
//   本地  D:/TOOMAP_DATA/fonts/        → /toomap_fonts/{fontstack}/{range}.pbf
//   线上  /opt/data/toomap_fonts/      → 同名前缀
const DEFAULT_GLYPHS_TEMPLATE = '/toomap_fonts/{fontstack}/{range}.pbf'

const GLYPHS_TEMPLATE = import.meta.env.VITE_FONTS_3D || DEFAULT_GLYPHS_TEMPLATE

// 同样不能用 new URL()：会把 {fontstack}/{range} 的花括号编码掉
export const GLYPHS_URL = /^https?:\/\//i.test(GLYPHS_TEMPLATE)
  ? GLYPHS_TEMPLATE
  : location.origin + GLYPHS_TEMPLATE

export const FONT_STACK = ['Noto Sans Regular']

// 与 2D 页 .mobile-map-page 的底色保持一致，避免切到 3D 时闪白
export const BACKGROUND_COLOR = '#e8eef3'

/* -------------------------------------------------------------------------- *
 * 3D 建筑
 *
 * 高度来自重写后的瓦片：6V1RLN 每个要素多了一个 _h 属性（米），由离线脚本
 * 12_rewrite_z15_tiles.py 写入（真实 OSM 高度 + 面积档分布采样兜底）。
 * 未重写的瓦片没有该属性，这里用 DEFAULT_BUILDING_HEIGHT 兜底，保证不出现
 * 高度 missing 导致整个图层不出图。
 * -------------------------------------------------------------------------- */
export const BUILDING_LAYER = '6V1RLN'
export const BUILDING_HEIGHT_PROP = '_h'
export const DEFAULT_BUILDING_HEIGHT = 10

// 6V1RLN 在数据里只存在于 z15，z14 及以下只有绿地/水体，故拉伸体也从 15 起
export const BUILDING_MIN_ZOOM = 15

// 按高度做浅→深渐变：既保留白模观感，又能一眼看出高楼集中在哪
const BUILDING_COLOR = [
  'interpolate',
  ['linear'],
  ['coalesce', ['get', BUILDING_HEIGHT_PROP], DEFAULT_BUILDING_HEIGHT],
  0, '#e8eef4',
  10, '#dde6ee',
  30, '#c8d6e3',
  60, '#aec2d4',
  120, '#8fa8bf',
  250, '#7591aa'
]

const scriptCache = new Map()
const cssCache = new Set()

function loadScriptOnce(src) {
  if (scriptCache.has(src)) return scriptCache.get(src)
  const promise = new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = src
    el.async = true
    el.onload = () => resolve()
    el.onerror = () => {
      scriptCache.delete(src)
      reject(new Error('脚本加载失败: ' + src))
    }
    document.head.appendChild(el)
  })
  scriptCache.set(src, promise)
  return promise
}

function loadCssOnce(href) {
  if (cssCache.has(href)) return
  cssCache.add(href)
  const el = document.createElement('link')
  el.rel = 'stylesheet'
  el.href = href
  document.head.appendChild(el)
}

let maplibrePromise = null

/**
 * 按需加载 maplibre-gl 与 toomap 样式脚本（幂等，失败后可重试）
 * 返回 window.maplibregl
 */
export function loadMaplibre() {
  if (window.maplibregl && window.vectorLayerStyle) {
    return Promise.resolve(window.maplibregl)
  }
  if (maplibrePromise) return maplibrePromise

  maplibrePromise = (async () => {
    if (!window.maplibregl) {
      loadCssOnce(MAPLIBRE_CSS)
      await loadScriptOnce(MAPLIBRE_JS)
    }
    if (!window.maplibregl) throw new Error('maplibre-gl 未能正确加载')

    if (!window.vectorLayerStyle) {
      await loadScriptOnce(TOOMAP_STYLE_JS)
    }
    if (!window.vectorLayerStyle) throw new Error('矢量样式脚本未能正确加载')

    return window.maplibregl
  })().catch((err) => {
    maplibrePromise = null
    throw err
  })

  return maplibrePromise
}

/**
 * 基于 toomapVectorMapStyle.js 生成 3D 页可用的样式对象
 *
 * 处理四件事：
 *   1. 把相对瓦片路径 ./tiles/{z}/{x}/{y}.pbf 换成 TILE_3D_URL
 *   2. glyphs 指向 nginx 提供的字体切片 /toomap_fonts/...
 *   3. 删除远程 sprite（scgis.net，移动端不加载），并隐藏纯图标图层
 *   4. 补齐 background 底色图层
 */
export function build3dStyle(options = {}) {
  const base = window.vectorLayerStyle
  if (!base) throw new Error('未找到 vectorLayerStyle，请先调用 loadMaplibre()')

  const style = JSON.parse(JSON.stringify(base))
  const tileUrl = options.tileUrl || TILE_3D_URL
  const minzoom = options.minzoom ?? TILE_3D_MINZOOM
  const maxzoom = options.maxzoom ?? TILE_3D_SOURCE_MAXZOOM

  Object.keys(style.sources || {}).forEach((id) => {
    const source = style.sources[id]
    if (!source || source.type !== 'vector') return
    source.tiles = [tileUrl]
    source.minzoom = minzoom
    source.maxzoom = maxzoom
    source.scheme = source.scheme || 'xyz'
  })

  style.glyphs = options.glyphs || GLYPHS_URL
  // 当前样式本身没有 sprite 字段；保留这行作为防御，将来换样式也不会意外去拉远程图标
  delete style.sprite

  const hiddenIconLayers = []
  ;(style.layers || []).forEach((layer) => {
    if (layer.layout && Array.isArray(layer.layout['text-font'])) {
      layer.layout['text-font'] = [...FONT_STACK]
    }

    // 本地无 sprite 资源，图标一定找不到。
    // 注意不能只靠 visibility 隐藏：带 icon-image 的 symbol 图层在图标缺失时
    // 会连 text-field 一起不画。所以先摘掉 icon-image，保证文字图层能正常出字。
    if (layer.type === 'symbol' && layer.layout && layer.layout['icon-image']) {
      delete layer.layout['icon-image']

      // 纯图标图层（没有 text-field）已经没有可绘制的部分，直接隐藏
      if (!layer.layout['text-field'] && options.hideIconOnlyLayers !== false) {
        layer.layout.visibility = 'none'
        hiddenIconLayers.push(layer.id)
      }
    }
  })

  const bgColor = options.backgroundColor || BACKGROUND_COLOR
  const firstBackground = (style.layers || []).find((l) => l.type === 'background')
  if (firstBackground) {
    firstBackground.paint = { ...(firstBackground.paint || {}), 'background-color': bgColor }
  } else {
    style.layers.unshift({
      id: 'mobile-3d-background',
      type: 'background',
      paint: { 'background-color': bgColor }
    })
  }

  // 把白色的平面建筑换成拉伸体块。
  // 原样式里 6V1RLN 拆成两段（15~15.41 与 15.41~18）分别控制，
  // 这里统一隐藏，改由单个 fill-extrusion 承接，避免重复绘制。
  if (options.extrudeBuildings !== false) {
    const flat = []
    ;(style.layers || []).forEach((layer, i) => {
      if (layer['source-layer'] === BUILDING_LAYER && layer.type === 'fill') {
        flat.push({ layer, i })
      }
    })

    if (flat.length) {
      flat.forEach(({ layer }) => {
        layer.layout = { ...(layer.layout || {}), visibility: 'none' }
      })

      const ref = flat[0]

      // 插入位置很关键，不能直接插在 6V1RLN 原位。
      // 该样式共 372 层，6V1RLN 在 index 34，紧接着 index 36~209 是 174 个
      // 道路 line 图层，index 210 之后才是连续的 162 个 symbol（路名/地名）。
      // 若插在 34，道路会后绘制并盖在楼体上（表现就是白色道路从楼中间穿过）。
      // 所以从末尾往前找最后一个非 symbol 图层，插在它之后：
      //   建筑之前 → 所有 fill/line 被建筑遮挡（3D 正确遮挡关系）
      //   建筑之后 → 路名/地名仍浮在建筑之上（可读）
      let insertAt = style.layers.length
      for (let i = style.layers.length - 1; i >= 0; i--) {
        if (style.layers[i].type !== 'symbol') {
          insertAt = i + 1
          break
        }
      }

      style.layers.splice(insertAt, 0, {
        id: 'mobile-3d-buildings',
        type: 'fill-extrusion',
        source: ref.layer.source,
        'source-layer': BUILDING_LAYER,
        filter: ref.layer.filter || ['==', '_symbol', 0],
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: ref.layer.maxzoom || 18,
        paint: {
          'fill-extrusion-color': BUILDING_COLOR,
          'fill-extrusion-height': ['coalesce', ['get', BUILDING_HEIGHT_PROP], DEFAULT_BUILDING_HEIGHT],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': options.buildingOpacity ?? 0.95,
          // 侧面带明暗过渡，避免整块平色看起来像贴纸
          'fill-extrusion-vertical-gradient': true
        }
      })
    }
  }

  return { style, hiddenIconLayers }
}
