/**
 * 天地图绘图与测量工具统一工厂（内置大地测量兜底实现）
 *
 * 背景：public/tianditu.api.js 是本地定制的天地图 API 4.0，仅同步提供基础图层/矢量类
 * （T.Polyline / T.Polygon / T.Marker / T.Label / T.LngLat），而 PolylineTool / PolygonTool /
 * MarkTool 依赖远端动态注入的 components.js。远端脚本加载较慢、被拦截或离线时，直接
 * `new window.T.PolylineTool(...)` 会同步抛出 TypeError。
 *
 * 策略：
 *   1. 若原生 window.T.PolylineTool / PolygonTool / MarkTool 已就绪，优先使用原生实例；
 *   2. 否则无缝切换为基于 T.Polyline / T.Polygon / T.Marker / T.Label 的内置大地测量实现，
 *      完整对齐 open() / close() / clear() / addEventListener() / removeEventListener() /
 *      getPolygons() / getPolylines() / destroy() 契约。
 */

const EARTH_MEAN_RADIUS_M = 6371008.8
const EARTH_EQUATORIAL_RADIUS_M = 6378137
const DEG_TO_RAD = Math.PI / 180

const NODE_DOT_SVG =
  'data:image/svg+xml;base64,' +
  'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIgdmlld0JveD0iMCAwIDEwIDEwIj4' +
  '8Y2lyY2xlIGN4PSI1IiBjeT0iNSIgcj0iMy41IiBmaWxsPSIjZmZmZmZmIiBzdHJva2U9IiMzYjgyZjYiIHN0cm9rZS13aWR0aD0iMiIvPjwvc3ZnPg=='

function extractLngLat(pt) {
  if (!pt) return null
  const lng = typeof pt.getLng === 'function' ? pt.getLng() : Number(pt.lng)
  const lat = typeof pt.getLat === 'function' ? pt.getLat() : Number(pt.lat)
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  return { lng, lat }
}

/**
 * 计算两点间球面 Haversine 距离（米）
 */
export function calcSegmentDistance(a, b) {
  const p1 = extractLngLat(a)
  const p2 = extractLngLat(b)
  if (!p1 || !p2) return 0

  const dLat = (p2.lat - p1.lat) * DEG_TO_RAD
  const dLng = (p2.lng - p1.lng) * DEG_TO_RAD
  const lat1 = p1.lat * DEG_TO_RAD
  const lat2 = p2.lat * DEG_TO_RAD

  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng
  return 2 * EARTH_MEAN_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/**
 * 计算折线总大地距离（米）
 */
export function calcGeodesicDistance(points) {
  if (!Array.isArray(points) || points.length < 2) return 0
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += calcSegmentDistance(points[i - 1], points[i])
  }
  return total
}

/**
 * 计算多边形球面面积（平方米，WGS84 球面积分近似）
 */
export function calcGeodesicArea(points) {
  if (!Array.isArray(points) || points.length < 3) return 0
  const coords = points.map(extractLngLat).filter(Boolean)
  if (coords.length < 3) return 0

  let total = 0
  const len = coords.length
  for (let i = 0; i < len; i++) {
    const p1 = coords[i]
    const p2 = coords[(i + 1) % len]
    const lng1 = p1.lng * DEG_TO_RAD
    const lng2 = p2.lng * DEG_TO_RAD
    const lat1 = p1.lat * DEG_TO_RAD
    const lat2 = p2.lat * DEG_TO_RAD
    total += (lng2 - lng1) * (2 + Math.sin(lat1) + Math.sin(lat2))
  }
  return Math.abs((total * EARTH_EQUATORIAL_RADIUS_M * EARTH_EQUATORIAL_RADIUS_M) / 2)
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return '0.0 m'
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`
  return `${meters.toFixed(1)} m`
}

export function formatArea(sqMeters) {
  if (!Number.isFinite(sqMeters) || sqMeters <= 0) return '0.0 m²'
  if (sqMeters >= 1_000_000) return `${(sqMeters / 1_000_000).toFixed(2)} km²`
  return `${sqMeters.toFixed(1)} m²`
}

function getCentroid(points) {
  const coords = points.map(extractLngLat).filter(Boolean)
  if (coords.length === 0) return null
  let sumLng = 0
  let sumLat = 0
  for (const c of coords) {
    sumLng += c.lng
    sumLat += c.lat
  }
  return new window.T.LngLat(sumLng / coords.length, sumLat / coords.length)
}

function safeRemoveOverlay(map, overlay) {
  if (!map || !overlay) return
  try {
    map.removeOverLay(overlay)
  } catch {
    // 覆盖物可能已被 clearOverLays 移除
  }
}

function setMapCursor(map, cursor) {
  try {
    const container = map?.getContainer?.()
    if (container) container.style.cursor = cursor
  } catch {
    // ignore
  }
}

function createNodeMarker(lnglat) {
  const icon = new window.T.Icon({
    iconUrl: NODE_DOT_SVG,
    iconSize: new window.T.Point(10, 10),
    iconAnchor: new window.T.Point(5, 5)
  })
  return new window.T.Marker(lnglat, { icon })
}

function createMetricLabel(lnglat, text, isFinal = false) {
  const bg = isFinal ? '#1d4ed8' : 'rgba(15, 23, 42, 0.85)'
  const html = `<span style="display:inline-block;background:${bg};color:#ffffff;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);border:1px solid rgba(255,255,255,0.25);">${text}</span>`
  return new window.T.Label({
    text: html,
    position: lnglat,
    offset: new window.T.Point(10, -14)
  })
}

function isSamePoint(a, b) {
  const p1 = extractLngLat(a)
  const p2 = extractLngLat(b)
  if (!p1 || !p2) return false
  return Math.abs(p1.lng - p2.lng) < 1e-7 && Math.abs(p1.lat - p2.lat) < 1e-7
}

/**
 * 内置折线测距 / 绘线工具（兜底实现）
 */
export function createFallbackPolylineTool(map, options = {}) {
  const style = {
    color: options.color || '#3b82f6',
    weight: options.weight ?? 3,
    opacity: options.opacity ?? 0.85
  }
  const showLabel = options.showLabel !== false

  const listeners = { draw: [] }
  let active = false
  let vertices = []
  let activeMarkers = []
  let previewLine = null
  let previewLabel = null
  let lastClickTime = 0
  let prevDblClickZoom = true

  const completedOverlays = []
  const completedPolylines = []

  const emit = (type, payload) => {
    ;(listeners[type] || []).slice().forEach((fn) => {
      try {
        fn(payload)
      } catch (err) {
        console.error('[tdtDrawTools] PolylineTool listener error:', err)
      }
    })
  }

  const cleanupDraft = () => {
    safeRemoveOverlay(map, previewLine)
    previewLine = null
    safeRemoveOverlay(map, previewLabel)
    previewLabel = null
    activeMarkers.forEach((m) => safeRemoveOverlay(map, m))
    activeMarkers = []
    vertices = []
  }

  const restoreInteraction = () => {
    setMapCursor(map, '')
    try {
      if (prevDblClickZoom && typeof map.enableDoubleClickZoom === 'function') {
        map.enableDoubleClickZoom()
      }
    } catch {
      // ignore
    }
  }

  const updatePreview = (cursorLngLat) => {
    const pts = cursorLngLat ? [...vertices, cursorLngLat] : [...vertices]
    if (pts.length < 2) return

    if (previewLine && typeof previewLine.setLngLats === 'function') {
      previewLine.setLngLats(pts)
    } else {
      safeRemoveOverlay(map, previewLine)
      previewLine = new window.T.Polyline(pts, style)
      map.addOverLay(previewLine)
    }

    if (showLabel) {
      const dist = calcGeodesicDistance(pts)
      const tipPos = pts[pts.length - 1]
      safeRemoveOverlay(map, previewLabel)
      previewLabel = createMetricLabel(tipPos, formatDistance(dist), false)
      map.addOverLay(previewLabel)
    }
  }

  const finalize = (emitEvent = true) => {
    if (!active) return
    active = false
    restoreInteraction()

    safeRemoveOverlay(map, previewLine)
    previewLine = null
    safeRemoveOverlay(map, previewLabel)
    previewLabel = null

    if (vertices.length >= 2) {
      const finalPoints = [...vertices]
      const polyline = new window.T.Polyline(finalPoints, style)
      map.addOverLay(polyline)
      completedOverlays.push(polyline)
      completedPolylines.push(polyline)

      activeMarkers.forEach((m) => completedOverlays.push(m))
      activeMarkers = []

      const distance = calcGeodesicDistance(finalPoints)
      if (showLabel) {
        const endLabel = createMetricLabel(
          finalPoints[finalPoints.length - 1],
          `总长: ${formatDistance(distance)}`,
          true
        )
        map.addOverLay(endLabel)
        completedOverlays.push(endLabel)
      }

      vertices = []

      if (emitEvent) {
        emit('draw', {
          currentPolyline: polyline,
          currentDistance: distance,
          allPolylines: [...completedPolylines]
        })
      }
    } else {
      cleanupDraft()
    }
  }

  const onClick = (e) => {
    if (!active || !e?.lnglat) return
    const now = Date.now()
    if (vertices.length > 0 && now - lastClickTime < 260 && isSamePoint(vertices[vertices.length - 1], e.lnglat)) {
      return
    }
    lastClickTime = now

    const pt = new window.T.LngLat(e.lnglat.getLng(), e.lnglat.getLat())
    vertices.push(pt)

    const dot = createNodeMarker(pt)
    map.addOverLay(dot)
    activeMarkers.push(dot)

    updatePreview(null)
  }

  const onMouseMove = (e) => {
    if (!active || vertices.length === 0 || !e?.lnglat) return
    updatePreview(e.lnglat)
  }

  const onDblClick = (e) => {
    if (!active) return
    if (e?.originalEvent?.preventDefault) e.originalEvent.preventDefault()
    if (e?.originalEvent?.stopPropagation) e.originalEvent.stopPropagation()
    finalize(true)
  }

  const onRightClick = () => {
    if (!active) return
    finalize(true)
  }

  map.addEventListener('click', onClick)
  map.addEventListener('mousemove', onMouseMove)
  map.addEventListener('dblclick', onDblClick)
  map.addEventListener('rightclick', onRightClick)

  return {
    __isFallback: true,
    open() {
      cleanupDraft()
      active = true
      lastClickTime = 0
      setMapCursor(map, 'crosshair')
      try {
        prevDblClickZoom = typeof map.isDoubleClickZoom === 'function' ? map.isDoubleClickZoom() : true
        if (typeof map.disableDoubleClickZoom === 'function') {
          map.disableDoubleClickZoom()
        }
      } catch {
        prevDblClickZoom = true
      }
    },
    close() {
      if (!active) return
      finalize(false)
    },
    clear() {
      active = false
      restoreInteraction()
      cleanupDraft()
      completedOverlays.forEach((ov) => safeRemoveOverlay(map, ov))
      completedOverlays.length = 0
      completedPolylines.length = 0
    },
    getPolylines() {
      return [...completedPolylines]
    },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = []
      if (typeof fn === 'function') listeners[type].push(fn)
    },
    removeEventListener(type, fn) {
      const arr = listeners[type]
      if (!arr) return
      if (!fn) {
        arr.length = 0
        return
      }
      const idx = arr.indexOf(fn)
      if (idx !== -1) arr.splice(idx, 1)
    },
    destroy() {
      this.clear()
      try {
        map.removeEventListener('click', onClick)
        map.removeEventListener('mousemove', onMouseMove)
        map.removeEventListener('dblclick', onDblClick)
        map.removeEventListener('rightclick', onRightClick)
      } catch {
        // ignore
      }
    }
  }
}

/**
 * 内置多边形测面 / 画面工具（兜底实现）
 */
export function createFallbackPolygonTool(map, options = {}) {
  const style = {
    color: options.color || '#3b82f6',
    weight: options.weight ?? 3,
    opacity: options.opacity ?? 0.85,
    fillColor: options.fillColor || '#3b82f6',
    fillOpacity: options.fillOpacity ?? 0.25
  }
  const showLabel = options.showLabel !== false

  const listeners = { draw: [] }
  let active = false
  let vertices = []
  let activeMarkers = []
  let previewLine = null
  let previewPolygon = null
  let previewLabel = null
  let lastClickTime = 0
  let prevDblClickZoom = true

  const completedOverlays = []
  const completedPolygons = []

  const emit = (type, payload) => {
    ;(listeners[type] || []).slice().forEach((fn) => {
      try {
        fn(payload)
      } catch (err) {
        console.error('[tdtDrawTools] PolygonTool listener error:', err)
      }
    })
  }

  const cleanupDraft = () => {
    safeRemoveOverlay(map, previewLine)
    previewLine = null
    safeRemoveOverlay(map, previewPolygon)
    previewPolygon = null
    safeRemoveOverlay(map, previewLabel)
    previewLabel = null
    activeMarkers.forEach((m) => safeRemoveOverlay(map, m))
    activeMarkers = []
    vertices = []
  }

  const restoreInteraction = () => {
    setMapCursor(map, '')
    try {
      if (prevDblClickZoom && typeof map.enableDoubleClickZoom === 'function') {
        map.enableDoubleClickZoom()
      }
    } catch {
      // ignore
    }
  }

  const updatePreview = (cursorLngLat) => {
    const pts = cursorLngLat ? [...vertices, cursorLngLat] : [...vertices]
    if (pts.length < 2) return

    if (pts.length === 2) {
      safeRemoveOverlay(map, previewPolygon)
      previewPolygon = null
      if (previewLine && typeof previewLine.setLngLats === 'function') {
        previewLine.setLngLats(pts)
      } else {
        safeRemoveOverlay(map, previewLine)
        previewLine = new window.T.Polyline(pts, {
          color: style.color,
          weight: style.weight,
          opacity: style.opacity
        })
        map.addOverLay(previewLine)
      }
      return
    }

    safeRemoveOverlay(map, previewLine)
    previewLine = null
    if (previewPolygon && typeof previewPolygon.setLngLats === 'function') {
      previewPolygon.setLngLats(pts)
    } else {
      safeRemoveOverlay(map, previewPolygon)
      previewPolygon = new window.T.Polygon(pts, style)
      map.addOverLay(previewPolygon)
    }

    if (showLabel) {
      const area = calcGeodesicArea(pts)
      const center = getCentroid(pts) || pts[pts.length - 1]
      safeRemoveOverlay(map, previewLabel)
      previewLabel = createMetricLabel(center, formatArea(area), false)
      map.addOverLay(previewLabel)
    }
  }

  const finalize = (emitEvent = true) => {
    if (!active) return
    active = false
    restoreInteraction()

    safeRemoveOverlay(map, previewLine)
    previewLine = null
    safeRemoveOverlay(map, previewPolygon)
    previewPolygon = null
    safeRemoveOverlay(map, previewLabel)
    previewLabel = null

    if (vertices.length >= 3) {
      const finalPoints = [...vertices]
      const polygon = new window.T.Polygon(finalPoints, style)
      map.addOverLay(polygon)
      completedOverlays.push(polygon)
      completedPolygons.push(polygon)

      activeMarkers.forEach((m) => completedOverlays.push(m))
      activeMarkers = []

      const area = calcGeodesicArea(finalPoints)
      if (showLabel) {
        const center = getCentroid(finalPoints) || finalPoints[0]
        const areaLabel = createMetricLabel(center, `面积: ${formatArea(area)}`, true)
        map.addOverLay(areaLabel)
        completedOverlays.push(areaLabel)
      }

      vertices = []

      if (emitEvent) {
        emit('draw', {
          currentPolygon: polygon,
          currentArea: area,
          allPolygons: [...completedPolygons]
        })
      }
    } else {
      cleanupDraft()
    }
  }

  const onClick = (e) => {
    if (!active || !e?.lnglat) return
    const now = Date.now()
    if (vertices.length > 0 && now - lastClickTime < 260 && isSamePoint(vertices[vertices.length - 1], e.lnglat)) {
      return
    }
    lastClickTime = now

    const pt = new window.T.LngLat(e.lnglat.getLng(), e.lnglat.getLat())
    vertices.push(pt)

    const dot = createNodeMarker(pt)
    map.addOverLay(dot)
    activeMarkers.push(dot)

    updatePreview(null)
  }

  const onMouseMove = (e) => {
    if (!active || vertices.length === 0 || !e?.lnglat) return
    updatePreview(e.lnglat)
  }

  const onDblClick = (e) => {
    if (!active) return
    if (e?.originalEvent?.preventDefault) e.originalEvent.preventDefault()
    if (e?.originalEvent?.stopPropagation) e.originalEvent.stopPropagation()
    finalize(true)
  }

  const onRightClick = () => {
    if (!active) return
    finalize(true)
  }

  map.addEventListener('click', onClick)
  map.addEventListener('mousemove', onMouseMove)
  map.addEventListener('dblclick', onDblClick)
  map.addEventListener('rightclick', onRightClick)

  return {
    __isFallback: true,
    open() {
      cleanupDraft()
      active = true
      lastClickTime = 0
      setMapCursor(map, 'crosshair')
      try {
        prevDblClickZoom = typeof map.isDoubleClickZoom === 'function' ? map.isDoubleClickZoom() : true
        if (typeof map.disableDoubleClickZoom === 'function') {
          map.disableDoubleClickZoom()
        }
      } catch {
        prevDblClickZoom = true
      }
    },
    close() {
      if (!active) return
      finalize(false)
    },
    clear() {
      active = false
      restoreInteraction()
      cleanupDraft()
      completedOverlays.forEach((ov) => safeRemoveOverlay(map, ov))
      completedOverlays.length = 0
      completedPolygons.length = 0
    },
    getPolygons() {
      return [...completedPolygons]
    },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = []
      if (typeof fn === 'function') listeners[type].push(fn)
    },
    removeEventListener(type, fn) {
      const arr = listeners[type]
      if (!arr) return
      if (!fn) {
        arr.length = 0
        return
      }
      const idx = arr.indexOf(fn)
      if (idx !== -1) arr.splice(idx, 1)
    },
    destroy() {
      this.clear()
      try {
        map.removeEventListener('click', onClick)
        map.removeEventListener('mousemove', onMouseMove)
        map.removeEventListener('dblclick', onDblClick)
        map.removeEventListener('rightclick', onRightClick)
      } catch {
        // ignore
      }
    }
  }
}

/**
 * 内置点标注工具（兜底实现，供 Hhgl 等页面在 MarkTool 不可用时使用）
 */
export function createFallbackMarkTool(map) {
  const listeners = { mouseup: [], draw: [] }
  let active = false
  const markers = []

  const emit = (type, payload) => {
    ;(listeners[type] || []).slice().forEach((fn) => {
      try {
        fn(payload)
      } catch (err) {
        console.error('[tdtDrawTools] MarkTool listener error:', err)
      }
    })
  }

  const onClick = (e) => {
    if (!active || !e?.lnglat) return
    const pt = new window.T.LngLat(e.lnglat.getLng(), e.lnglat.getLat())
    const marker = new window.T.Marker(pt)
    map.addOverLay(marker)
    markers.push(marker)
    active = false
    setMapCursor(map, '')
    const payload = { currentLnglat: pt, currentMarker: marker, allMarkers: [...markers] }
    emit('mouseup', payload)
    emit('draw', payload)
  }

  map.addEventListener('click', onClick)

  return {
    __isFallback: true,
    open() {
      active = true
      setMapCursor(map, 'crosshair')
    },
    close() {
      active = false
      setMapCursor(map, '')
    },
    clear() {
      active = false
      setMapCursor(map, '')
      markers.forEach((m) => safeRemoveOverlay(map, m))
      markers.length = 0
    },
    getMarkers() {
      return [...markers]
    },
    addEventListener(type, fn) {
      if (!listeners[type]) listeners[type] = []
      if (typeof fn === 'function') listeners[type].push(fn)
    },
    removeEventListener(type, fn) {
      const arr = listeners[type]
      if (!arr) return
      if (!fn) {
        arr.length = 0
        return
      }
      const idx = arr.indexOf(fn)
      if (idx !== -1) arr.splice(idx, 1)
    },
    destroy() {
      this.clear()
      try {
        map.removeEventListener('click', onClick)
      } catch {
        // ignore
      }
    }
  }
}

/**
 * 统一创建折线测距 / 绘线工具（优先原生，缺失时自动回退内置实现）
 */
export function createPolylineTool(map, options = {}) {
  if (!map || !window.T) return null
  if (typeof window.T.PolylineTool === 'function') {
    return new window.T.PolylineTool(map, options)
  }
  return createFallbackPolylineTool(map, options)
}

/**
 * 统一创建多边形测面 / 画面工具（优先原生，缺失时自动回退内置实现）
 */
export function createPolygonTool(map, options = {}) {
  if (!map || !window.T) return null
  if (typeof window.T.PolygonTool === 'function') {
    return new window.T.PolygonTool(map, options)
  }
  return createFallbackPolygonTool(map, options)
}

/**
 * 统一创建标点工具（优先原生，缺失时自动回退内置实现）
 */
export function createMarkTool(map, options = {}) {
  if (!map || !window.T) return null
  if (typeof window.T.MarkTool === 'function') {
    return new window.T.MarkTool(map, options)
  }
  return createFallbackMarkTool(map, options)
}
