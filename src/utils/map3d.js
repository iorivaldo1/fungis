/**
 * 移动端 3D（MapLibre GL）瓦片源配置
 *
 * 静态底图与建筑编辑层使用不同数据源：
 *   - 底图瓦片模板由 VITE_TILES_3D 配置，本地默认走 /tiles_vector/；
 *   - 建筑编辑层固定走 /get_geo_pg/building/tiles/ 动态 MVT 接口。
 *
 * 不要用 TileJSON 端点（source.url）作为矢量源，
 * 也不要让建筑编辑层误用静态底图 Source，否则编辑后的高度和层数无法即时生效。
 */
import {
  BUILDING_THEMES,
  BUILDING_RENDER_MODES,
  BUILDING_RENDER_MODE_ORDER,
  UNIFORM_BUILDING_HEIGHT,
  BUILDING_SHADOW_LAYER_ID,
  BUILDING_OUTLINE_LAYER_ID,
  BUILDING_FACADE_LAYER_ID,
  BUILDING_ROOF_LAYER_ID,
  BUILDING_HIGHLIGHT_LAYER_ID,
  normalizeBuildingRenderMode,
  getNextBuildingRenderMode,
  registerBuildingFacadeImages,
  apply3dSceneTheme,
  applyBuildingRenderMode,
  applyBuildingShaderMode,
  getSceneThemeConfig,
  buildDynamicHeightExpr,
  buildUniformBuildingColorExpr,
  buildHighlightTopExpr,
  buildNativeBuildingColorExpr,
  buildFacadePatternExpr,
  buildRoofColorExpr,
  describeBuildingStyleByFloors,
} from './buildingFacades'
import {
  ROAD_FLOW_LAYER_ID,
  extractMajorRoadLayerGroups,
  createRoadFlowShaderLayer,
} from './roadFlowShaderLayer'

export {
  BUILDING_THEMES,
  BUILDING_RENDER_MODES,
  BUILDING_RENDER_MODE_ORDER,
  UNIFORM_BUILDING_HEIGHT,
  BUILDING_SHADOW_LAYER_ID,
  BUILDING_OUTLINE_LAYER_ID,
  BUILDING_FACADE_LAYER_ID,
  BUILDING_ROOF_LAYER_ID,
  BUILDING_HIGHLIGHT_LAYER_ID,
  normalizeBuildingRenderMode,
  getNextBuildingRenderMode,
  registerBuildingFacadeImages,
  apply3dSceneTheme,
  applyBuildingRenderMode,
  applyBuildingShaderMode,
  buildUniformBuildingColorExpr,
  buildHighlightTopExpr,
  buildNativeBuildingColorExpr,
  describeBuildingStyleByFloors,
  ROAD_FLOW_LAYER_ID,
  extractMajorRoadLayerGroups,
  createRoadFlowShaderLayer,
}

// env 缺失时的兜底：指向本地 nginx 的 toomap 静态目录
// 注意不是 /tiles_base（那是 SMGI 天地图数据，图层名与 toomap 样式不匹配）
const DEFAULT_TEMPLATE = '/tiles_vector/{z}/{x}/{y}.pbf'

const normalizeTemplate = (val, fallback) => {
  const s = typeof val === 'string' ? val.trim() : ''
  return (s.startsWith('/') || /^https?:\/\//i.test(s)) ? s : fallback
}

const normalizeOrigin = (val) => {
  const s = typeof val === 'string' ? val.trim() : ''
  if (!/^https?:\/\//i.test(s)) return ''
  try {
    return new URL(s).origin
  } catch {
    return ''
  }
}

const isLocalAccessHost = (hostname) => {
  const host = (hostname || '').toLowerCase()
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    /^192\.168\.\d+\.\d+$/.test(host) ||
    /^10\.\d+\.\d+\.\d+$/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host)
  )
}

// 本地开发（localhost / 127.0.0.1 / 局域网 IP）走同源 Vite 代理 → 本地 127.0.0.1:8088 与本地字体目录；
// 云端沙盒（*.run.app）直连远端静态资源域名（VITE_API_BASE_URL，默认 https://www.fungis.site）；
// 线上自有域名访问时，location.origin 本身就是该域名。
const isCloudSandboxHost =
  typeof location !== 'undefined' &&
  !isLocalAccessHost(location.hostname) &&
  /\.run\.app$/i.test(location.hostname)

const REMOTE_STATIC_ORIGIN = normalizeOrigin(import.meta.env.VITE_API_BASE_URL) || 'https://www.fungis.site'
export const STATIC_ASSET_ORIGIN = isCloudSandboxHost
  ? REMOTE_STATIC_ORIGIN
  : (typeof location !== 'undefined' ? location.origin : '')

// 构建期注入的原始模板（相对路径或完整 URL）
export const TILE_3D_TEMPLATE = normalizeTemplate(import.meta.env.VITE_TILES_3D, DEFAULT_TEMPLATE)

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
  : STATIC_ASSET_ORIGIN + TILE_3D_TEMPLATE

// 主线程自定义协议（如 vector-river://）专用同源地址模板：
// 主线程 fetch 携带同源 / CHIPS Cookie，在本地开发、AI Studio 云端预览（*.run.app Vite 代理）
// 以及自有线上域名下均走同源通道，避开远端静态瓦片重复 Access-Control-Allow-Origin 响应头导致的 CORS 拦截。
// 注意：MapLibre blob: Web Worker 内的字体（GLYPHS_URL）与 OSM 瓦片仍沿用 STATIC_ASSET_ORIGIN 跨源直连。
export const TILE_3D_MAIN_THREAD_URL = /^https?:\/\//i.test(TILE_3D_TEMPLATE)
  ? TILE_3D_TEMPLATE
  : (typeof location !== 'undefined' ? location.origin : '') + TILE_3D_TEMPLATE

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
 * 主线程自定义协议专用瓦片地址（同源代理优先，规避跨源重复 CORS 响应头）
 */
export function buildMainThreadTile3dUrl(z, x, y) {
  return TILE_3D_MAIN_THREAD_URL
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
}

/**
 * 返回当前 3D 瓦片源的解析结果，初始化地图时打一条日志，
 * 出问题时能立刻看出静态底图与动态建筑接口各自指向哪里。
 */
export function describeTile3dSource() {
  // 通过路径前缀判断后端类型，排查时能快速分辨是不是指错了数据目录
  let backend = 'static'
  if (/\/tiles_mb\//.test(TILE_3D_URL)) {
    backend = 'martin'
  } else if (!/\/tiles_vector\//.test(TILE_3D_URL)) {
    backend = 'static-unknown' // 既不是 Martin 也不是矢量底图目录，极可能指到了 SMGI 数据
  }

  return {
    backend,
    template: TILE_3D_TEMPLATE,
    url: TILE_3D_URL,
    mainThreadUrl: TILE_3D_MAIN_THREAD_URL,
    dynamicBuildingUrl: DYNAMIC_BUILDING_URL,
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
const VECTOR_STYLE_JS = '/Public/js/vectorMapStyle.js'

// 字体切片地址模板（Glyphs）
// 字体不进前端构建产物，由 nginx 的 /map_fonts/ 提供：
//   本地  D:/TOOMAP_DATA/fonts/        → /map_fonts/{fontstack}/{range}.pbf
//   线上  /opt/data/toomap_fonts/      → 同名前缀
const DEFAULT_GLYPHS_TEMPLATE = '/map_fonts/{fontstack}/{range}.pbf'

const GLYPHS_TEMPLATE = normalizeTemplate(import.meta.env.VITE_FONTS_3D, DEFAULT_GLYPHS_TEMPLATE)

// 同样不能用 new URL()：会把 {fontstack}/{range} 的花括号编码掉
export const GLYPHS_URL = /^https?:\/\//i.test(GLYPHS_TEMPLATE)
  ? GLYPHS_TEMPLATE
  : STATIC_ASSET_ORIGIN + GLYPHS_TEMPLATE

export const FONT_STACK = ['Noto Sans Regular']

// 与 2D 页 .mobile-map-page 的底色保持一致，避免切到 3D 时闪白
export const BACKGROUND_COLOR = '#e8eef3'

/* -------------------------------------------------------------------------- *
 * 3D 建筑（动态切片 PostGIS + Spring Boot）
 *
 * 架构改造说明：
 *   底图切片（building）仅保留 _h <= 0 的 2D 贴地构筑物（如操场跑道），height > 0 的建筑实体通过 Spring Boot 接口
 *   /get_geo_pg/building/tiles/{z}/{x}/{y}.pbf 从 PostGIS 实时 ST_AsMVT 生成。
 *   高度字段为 height（米），支持通过 feature-state 实现点选高亮与编辑即时刷新。
 * -------------------------------------------------------------------------- */
export const BUILDING_LAYER = 'building'
export const DYNAMIC_BUILDING_SOURCE_ID = 'toomapBuildings'
export const DYNAMIC_BUILDING_LAYER_NAME = 'toomap_buildings'
export const DYNAMIC_BUILDING_LAYER_ID = 'mobile-3d-buildings'
export const DYNAMIC_BUILDING_PICKABLE_LAYER_IDS = [
  DYNAMIC_BUILDING_LAYER_ID,
  BUILDING_FACADE_LAYER_ID,
  BUILDING_ROOF_LAYER_ID,
  BUILDING_HIGHLIGHT_LAYER_ID,
]
export const ALL_DYNAMIC_BUILDING_LAYER_IDS = [
  BUILDING_SHADOW_LAYER_ID,
  BUILDING_OUTLINE_LAYER_ID,
  DYNAMIC_BUILDING_LAYER_ID,
  BUILDING_FACADE_LAYER_ID,
  BUILDING_ROOF_LAYER_ID,
]
export const BUILDING_HEIGHT_PROP = 'height'
export const BUILDING_FLOORS_PROP = 'floors'
export const DEFAULT_BUILDING_HEIGHT = 10

// 动态建筑切片地址模板（支持环境变量重写）
const DEFAULT_DYNAMIC_BUILDING_TEMPLATE = '/get_geo_pg/building/tiles/{z}/{x}/{y}.pbf'
export const DYNAMIC_BUILDING_TEMPLATE = normalizeTemplate(import.meta.env.VITE_DYNAMIC_BUILDING_TILES, DEFAULT_DYNAMIC_BUILDING_TEMPLATE)
export const DYNAMIC_BUILDING_URL = /^https?:\/\//i.test(DYNAMIC_BUILDING_TEMPLATE)
  ? DYNAMIC_BUILDING_TEMPLATE
  : (typeof location !== 'undefined' ? location.origin : '') + DYNAMIC_BUILDING_TEMPLATE

// 自定义协议前缀：让动态建筑 MVT 请求在主线程发起 fetch（携带同源 / CHIPS 分区 Cookie），
// 避免 MapLibre blob: Web Worker 在云端 iframe 沙盒中丢失登录态 Cookie，被外层代理 302 到 HTML 页触发 PBF "Unimplemented type: 4"。
export const DYNAMIC_BUILDING_PROTOCOL = 'building-mvt'

let buildingProtocolRegistered = false

function isNonProtobufResponse(contentType, buffer) {
  const ct = (contentType || '').toLowerCase()
  if (ct.includes('text/html') || ct.includes('application/json') || ct.includes('text/plain')) {
    return true
  }
  if (buffer && buffer.byteLength > 0) {
    const firstByte = new Uint8Array(buffer, 0, 1)[0]
    // 0x3c ('<') 对应 <!DOCTYPE html> / <html>，直接交给 PBF 解析会报 Unimplemented type: 4
    if (firstByte === 0x3c) {
      const head = new TextDecoder('utf-8', { fatal: false })
        .decode(buffer.slice(0, Math.min(32, buffer.byteLength)))
        .trimStart()
        .toLowerCase()
      if (head.startsWith('<!doctype') || head.startsWith('<html') || head.startsWith('<head') || head.startsWith('<script')) {
        return true
      }
    }
  }
  return false
}

export function ensureDynamicBuildingProtocol(maplibregl = (typeof window !== 'undefined' ? window.maplibregl : null)) {
  if (buildingProtocolRegistered || !maplibregl || typeof maplibregl.addProtocol !== 'function') {
    return
  }
  buildingProtocolRegistered = true
  const prefix = `${DYNAMIC_BUILDING_PROTOCOL}://`

  maplibregl.addProtocol(DYNAMIC_BUILDING_PROTOCOL, async (params, abortController) => {
    const rawUrl = params && typeof params.url === 'string' ? params.url : ''
    const targetUrl = rawUrl.startsWith(prefix) ? rawUrl.slice(prefix.length) : rawUrl
    if (!targetUrl) {
      return { data: new ArrayBuffer(0) }
    }

    const fetchBuildingTile = async (url, credentialsMode) => {
      const res = await fetch(url, {
        method: 'GET',
        credentials: credentialsMode,
        signal: abortController ? abortController.signal : undefined,
      })
      if (res.status === 204 || res.status === 404) {
        return { kind: 'empty', status: res.status }
      }
      if (!res.ok) {
        return { kind: 'http-error', status: res.status, statusText: res.statusText }
      }
      const buffer = await res.arrayBuffer()
      if (!buffer || buffer.byteLength === 0) {
        return { kind: 'empty', status: 204 }
      }
      const contentType = res.headers.get('content-type') || ''
      if (isNonProtobufResponse(contentType, buffer)) {
        return { kind: 'non-pbf', contentType, bytes: buffer.byteLength }
      }
      return {
        kind: 'ok',
        data: buffer,
        cacheControl: res.headers.get('cache-control') || undefined,
        expires: res.headers.get('expires') || undefined,
      }
    }

    const currentOrigin = typeof location !== 'undefined' ? location.origin : ''
    const canFallbackRemote =
      Boolean(currentOrigin) &&
      Boolean(REMOTE_STATIC_ORIGIN) &&
      currentOrigin !== REMOTE_STATIC_ORIGIN &&
      targetUrl.startsWith(currentOrigin + '/')

    let result
    try {
      result = await fetchBuildingTile(targetUrl, 'same-origin')
    } catch (err) {
      if (err && err.name === 'AbortError') throw err
      result = { kind: 'network-error', err }
    }

    // 若同源代理不可用（例如纯静态托管返回 HTML / 404 / 网络异常），尝试回退到远端动态建筑接口
    if (
      canFallbackRemote &&
      (result.kind === 'non-pbf' || result.kind === 'network-error' || result.kind === 'http-error')
    ) {
      const remoteUrl = REMOTE_STATIC_ORIGIN + targetUrl.slice(currentOrigin.length)
      try {
        const fallbackResult = await fetchBuildingTile(remoteUrl, 'omit')
        if (fallbackResult.kind === 'ok' || fallbackResult.kind === 'empty') {
          result = fallbackResult
        }
      } catch (err) {
        if (err && err.name === 'AbortError') throw err
      }
    }

    if (result.kind === 'ok') {
      return {
        data: result.data,
        cacheControl: result.cacheControl,
        expires: result.expires,
      }
    }
    if (result.kind === 'empty') {
      return { data: new ArrayBuffer(0) }
    }
    if (result.kind === 'non-pbf') {
      console.warn('[3D] 动态建筑切片返回非 MVT 响应，已安全跳过:', {
        url: targetUrl,
        contentType: result.contentType,
        bytes: result.bytes,
      })
      return { data: new ArrayBuffer(0) }
    }
    if (result.kind === 'http-error') {
      throw new Error(`HTTP ${result.status} ${result.statusText} (${targetUrl})`)
    }
    throw result.err || new Error(`Failed to fetch dynamic building tile (${targetUrl})`)
  })
}

function wrapBuildingTileUrl(url) {
  if (!url || typeof url !== 'string') return url
  if (url.startsWith(`${DYNAMIC_BUILDING_PROTOCOL}://`)) return url
  if (/^https?:\/\//i.test(url)) {
    return `${DYNAMIC_BUILDING_PROTOCOL}://${url}`
  }
  return url
}

// building 在数据里只存在于 z15，z14 及以下只有绿地/水体，故拉伸体也从 15 起
export const BUILDING_MIN_ZOOM = 15

// 按高度做浅→深渐变；支持 feature-state 选中高亮与即时高度更新
const BUILDING_COLOR = [
  'case',
  ['boolean', ['feature-state', 'selected'], false],
  '#2563eb',
  [
    'interpolate',
    ['linear'],
    [
      'coalesce',
      ['feature-state', 'height'],
      ['get', BUILDING_HEIGHT_PROP],
      DEFAULT_BUILDING_HEIGHT
    ],
    0, '#e8eef4',
    10, '#dde6ee',
    30, '#c8d6e3',
    60, '#aec2d4',
    120, '#8fa8bf',
    250, '#7591aa'
  ]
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
    ensureDynamicBuildingProtocol(window.maplibregl)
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
      await loadScriptOnce(VECTOR_STYLE_JS)
    }
    if (!window.vectorLayerStyle) throw new Error('矢量样式脚本未能正确加载')

    ensureDynamicBuildingProtocol(window.maplibregl)
    return window.maplibregl
  })().catch((err) => {
    maplibrePromise = null
    throw err
  })

  return maplibrePromise
}

/**
 * 基于 vectorMapStyle.js 生成 3D 页可用的样式对象
 *
 * 处理四件事：
 *   1. 把相对瓦片路径 ./tiles/{z}/{x}/{y}.pbf 换成 TILE_3D_URL
 *   2. glyphs 指向 nginx 提供的字体切片 /map_fonts/...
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

  // 挂载独立的动态建筑矢量源（PostGIS ST_AsMVT 实时接口）
  ensureDynamicBuildingProtocol()
  const rawBuildingTileUrl = options.buildingTileUrl || DYNAMIC_BUILDING_URL
  const buildingTileUrl =
    typeof window !== 'undefined' && window.maplibregl && typeof window.maplibregl.addProtocol === 'function'
      ? wrapBuildingTileUrl(rawBuildingTileUrl)
      : rawBuildingTileUrl
  style.sources[DYNAMIC_BUILDING_SOURCE_ID] = {
    type: 'vector',
    tiles: [buildingTileUrl],
    minzoom: BUILDING_MIN_ZOOM,
    maxzoom: 15,
    scheme: 'xyz'
  }

  // 1. 底图 building 中仅保留已烘焙且 _h <= 0 的 2D 贴地构筑物（如操场跑道）；
  //    _h > 0 的立体建筑交由动态源 toomapBuildings 拉伸渲染，避免重叠闪烁与误拉高跑道
  ;(style.layers || []).forEach((layer) => {
    if (layer['source-layer'] === BUILDING_LAYER && layer.type === 'fill') {
      layer.filter = ['all', ['==', ['get', '_symbol'], 0], ['has', '_h'], ['<=', ['get', '_h'], 0]]
    }
  })

  // 2. 配置场景方向光与天空大气，并插入多层写实建筑合成管线
  const initialTheme = options.theme === BUILDING_THEMES.NIGHT ? BUILDING_THEMES.NIGHT : BUILDING_THEMES.DAY
  const sceneCfg = getSceneThemeConfig(initialTheme)
  style.light = sceneCfg.light
  style.sky = sceneCfg.sky

  if (options.extrudeBuildings !== false) {
    let insertAt = style.layers.length
    for (let i = style.layers.length - 1; i >= 0; i--) {
      if (style.layers[i].type !== 'symbol') {
        insertAt = i + 1
        break
      }
    }

    const buildingMode = options.buildingMode !== undefined
      ? normalizeBuildingRenderMode(options.buildingMode)
      : (
          options.useBuildingShader !== undefined
            ? (options.useBuildingShader ? BUILDING_RENDER_MODES.SHADER : BUILDING_RENDER_MODES.HEIGHT)
            : BUILDING_RENDER_MODES.UNIFORM
        )
    const useBuildingShader = buildingMode === BUILDING_RENDER_MODES.SHADER
    const isUniformMode = buildingMode === BUILDING_RENDER_MODES.UNIFORM
    const uniformHeight = options.uniformHeight ?? UNIFORM_BUILDING_HEIGHT
    const shaderVis = useBuildingShader ? 'visible' : 'none'
    const nativeVis = useBuildingShader ? 'none' : 'visible'
    const dynamicHeightExpr = buildDynamicHeightExpr(BUILDING_HEIGHT_PROP, DEFAULT_BUILDING_HEIGHT)
    const roofBaseExpr = ['case', ['>', dynamicHeightExpr, 0.6], ['-', dynamicHeightExpr, 0.5], 0]
    const roofTopExpr = ['case', ['>', dynamicHeightExpr, 0], ['+', dynamicHeightExpr, 0.35], 0]
    const highlightTopExpr = buildHighlightTopExpr(
      BUILDING_HEIGHT_PROP,
      DEFAULT_BUILDING_HEIGHT,
      buildingMode,
      uniformHeight
    )

    const buildingLayers = [
      // 层 1：方向性地面接触阴影（仅开启楼层建筑 Shader 时显示）
      {
        id: BUILDING_SHADOW_LAYER_ID,
        type: 'fill',
        source: DYNAMIC_BUILDING_SOURCE_ID,
        'source-layer': DYNAMIC_BUILDING_LAYER_NAME,
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: 18,
        layout: { visibility: shaderVis },
        paint: {
          'fill-color': sceneCfg.shadowColor,
          'fill-opacity': sceneCfg.shadowOpacity,
          'fill-translate': sceneCfg.shadowTranslate,
          'fill-translate-anchor': 'map',
        },
      },
      // 层 2：基底轮廓 AO 描边与选中脚线高亮（仅开启楼层建筑 Shader 时显示）
      {
        id: BUILDING_OUTLINE_LAYER_ID,
        type: 'line',
        source: DYNAMIC_BUILDING_SOURCE_ID,
        'source-layer': DYNAMIC_BUILDING_LAYER_NAME,
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: 18,
        layout: { visibility: shaderVis },
        paint: {
          'line-color': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            sceneCfg.outlineSelectedColor,
            sceneCfg.outlineColor,
          ],
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            2.4,
            0.9,
          ],
        },
      },
      // 层 3A：MapLibre 原始 fill-extrusion 填色建筑（默认显示，零自定义贴图/Shader 开销）
      {
        id: DYNAMIC_BUILDING_LAYER_ID,
        type: 'fill-extrusion',
        source: DYNAMIC_BUILDING_SOURCE_ID,
        'source-layer': DYNAMIC_BUILDING_LAYER_NAME,
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: 18,
        layout: { visibility: nativeVis },
        paint: {
          'fill-extrusion-color': isUniformMode
            ? buildUniformBuildingColorExpr(initialTheme)
            : buildNativeBuildingColorExpr(
                initialTheme,
                BUILDING_HEIGHT_PROP,
                DEFAULT_BUILDING_HEIGHT
              ),
          'fill-extrusion-height': isUniformMode ? uniformHeight : dynamicHeightExpr,
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': options.buildingOpacity ?? 0.96,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      // 层 3B：程序化建筑立面贴图主体（默认隐藏；开启后按层数档位切换 5 大建筑风格，≤3层保持白模）
      {
        id: BUILDING_FACADE_LAYER_ID,
        type: 'fill-extrusion',
        source: DYNAMIC_BUILDING_SOURCE_ID,
        'source-layer': DYNAMIC_BUILDING_LAYER_NAME,
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: 18,
        layout: { visibility: shaderVis },
        paint: {
          'fill-extrusion-pattern': buildFacadePatternExpr(
            initialTheme,
            BUILDING_FLOORS_PROP,
            BUILDING_HEIGHT_PROP
          ),
          'fill-extrusion-height': dynamicHeightExpr,
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': options.buildingOpacity ?? 0.96,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      // 层 4：独立屋顶压顶盖板（仅开启楼层建筑 Shader 时显示）
      {
        id: BUILDING_ROOF_LAYER_ID,
        type: 'fill-extrusion',
        source: DYNAMIC_BUILDING_SOURCE_ID,
        'source-layer': DYNAMIC_BUILDING_LAYER_NAME,
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: 18,
        layout: { visibility: shaderVis },
        paint: {
          'fill-extrusion-color': buildRoofColorExpr(
            initialTheme,
            BUILDING_FLOORS_PROP,
            BUILDING_HEIGHT_PROP
          ),
          'fill-extrusion-base': roofBaseExpr,
          'fill-extrusion-height': roofTopExpr,
          'fill-extrusion-opacity': 0.98,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      // 层 5：编辑选中态专属高亮包覆层（未选中时过滤为空，零额外渲染开销）
      {
        id: BUILDING_HIGHLIGHT_LAYER_ID,
        type: 'fill-extrusion',
        source: DYNAMIC_BUILDING_SOURCE_ID,
        'source-layer': DYNAMIC_BUILDING_LAYER_NAME,
        minzoom: BUILDING_MIN_ZOOM,
        maxzoom: 18,
        filter: ['==', ['id'], -1],
        paint: {
          'fill-extrusion-color': sceneCfg.highlightColor,
          'fill-extrusion-base': 0,
          'fill-extrusion-height': highlightTopExpr,
          'fill-extrusion-opacity': sceneCfg.highlightOpacity,
          'fill-extrusion-vertical-gradient': true,
        },
      },
    ]

    style.layers.splice(insertAt, 0, ...buildingLayers)
  }

  // 在任何夜间调色之前，基于原始日间样式识别高速/快速路与城市主干道核心图层集合
  const majorRoadLayers = extractMajorRoadLayerGroups(style)

  return { style, hiddenIconLayers, majorRoadLayers }
}

/**
 * 强制刷新动态建筑 MVT 矢量瓦片（通过递增版本号 URL 触发 MapLibre 重新拉取）
 * @param {object} map MapLibre Map 实例
 * @param {{ clearIds?: Array<string|number> }} [options]
 */
export function refreshDynamicBuildingTiles(map, options = {}) {
  if (!map) return false
  const src = map.getSource && map.getSource(DYNAMIC_BUILDING_SOURCE_ID)
  if (!src) return false

  const clearIds = Array.isArray(options.clearIds) ? options.clearIds : []
  clearIds.forEach((rawId) => {
    if (rawId === null || rawId === undefined) return
    try {
      const numericId = Number(rawId)
      map.removeFeatureState({
        source: DYNAMIC_BUILDING_SOURCE_ID,
        sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
        id: Number.isNaN(numericId) ? rawId : numericId
      })
    } catch {
      // 忽略尚未加载或不存在的要素状态
    }
  })

  const sep = DYNAMIC_BUILDING_URL.includes('?') ? '&' : '?'
  const bustedRawUrl = `${DYNAMIC_BUILDING_URL}${sep}v=${Date.now()}`
  const bustedUrl =
    typeof window !== 'undefined' && window.maplibregl && typeof window.maplibregl.addProtocol === 'function'
      ? wrapBuildingTileUrl(bustedRawUrl)
      : bustedRawUrl

  if (typeof src.setTiles === 'function') {
    src.setTiles([bustedUrl])
    if (typeof map.triggerRepaint === 'function') map.triggerRepaint()
    return true
  }

  // 兜底：若底层 MapLibre 版本无 setTiles，则手动更新 tiles 配置并触发源重载
  try {
    src.tiles = [bustedUrl]
    if (map.style && typeof map.style.sourceCaches === 'object' && map.style.sourceCaches[DYNAMIC_BUILDING_SOURCE_ID]) {
      const cache = map.style.sourceCaches[DYNAMIC_BUILDING_SOURCE_ID]
      if (typeof cache.clearTiles === 'function') cache.clearTiles()
      if (typeof cache.update === 'function' && map.transform) cache.update(map.transform)
    }
    if (typeof map.triggerRepaint === 'function') map.triggerRepaint()
    return true
  } catch {
    return false
  }
}

/**
 * 临时隐藏指定的 MVT 建筑要素（用于删除/编辑轮廓时的零闪烁乐观 UI）
 * @param {object} map MapLibre Map 实例
 * @param {Array<string|number>} ids
 */
export function setHiddenBuildingIds(map, ids = []) {
  if (!map || !map.getLayer) return
  const normalized = []
  const seen = new Set()
  ;(ids || []).forEach((rawId) => {
    if (rawId === null || rawId === undefined) return
    const numericId = Number(rawId)
    const val = Number.isNaN(numericId) ? rawId : numericId
    if (!seen.has(val)) {
      seen.add(val)
      normalized.push(val)
    }
  })

  const filter = normalized.length > 0
    ? ['!', ['in', ['id'], ['literal', normalized]]]
    : null

  ALL_DYNAMIC_BUILDING_LAYER_IDS.forEach((layerId) => {
    if (!map.getLayer(layerId)) return
    try {
      map.setFilter(layerId, filter)
    } catch {
      // 忽略只读或未挂载图层
    }
  })

  if (typeof map.triggerRepaint === 'function') {
    map.triggerRepaint()
  }
}

