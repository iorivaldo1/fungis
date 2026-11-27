import { ref } from 'vue'
import { initBBoxLayer } from '@/utils/spatialRender.mjs'

/**
 * 空间索引步进页（views/Algorithm/spatialKnn/SpatialKnnPage.vue，QIX / SBN / GiST 三个 engine 共用）的天地图底座与叠置物层。
 *
 * 只负责「地图实例 + 河流 WMTS 瓦片 + bbox 图层 + 当前步包围盒 + 永久折线 + 高亮 + 查询点标记」，
 * 优先队列、日志、历史栈与具体索引的节点展开仍留在各页面，通过下面的读写函数操作叠置物。
 */
export function useSpatialKnnMap({
  center = [103, 30],
  zoom = 8,
  southWest = [101.96, 28.86],
  northEast = [103.41, 30.92]
} = {}) {
  const showRiverLayer = ref(false)
  const showMouseCoord = ref(false)
  const mouseLng = ref(0)
  const mouseLat = ref(0)

  let map = null
  let lay = null
  let bboxLayer = null
  let pMarker = null

  let currentBBoxes = []
  let permanentShapes = []
  let activeHighlightPolygon = null
  let activeHighlightPolylines = []

  const handleMapMouseMove = (e) => {
    if (e && e.lnglat) {
      mouseLng.value = typeof e.lnglat.getLng === 'function' ? e.lnglat.getLng() : e.lnglat.lng
      mouseLat.value = typeof e.lnglat.getLat === 'function' ? e.lnglat.getLat() : e.lnglat.lat
    }
  }

  const initMap = () => {
    map = new window.T.Map("mapDiv")
    map.centerAndZoom(new window.T.LngLat(center[0], center[1]), zoom)

    const imageURL =
      `${import.meta.env.VITE_API_BASE_URL || ''}/geoserver/gwc/service/wmts?` +
      'Request=GetTile' +
      '&Service=WMTS' +
      '&Version=1.0.0' +
      '&LAYER=hydro%3Aya_river' +
      '&STYLE=' +
      '&Format=image%2Fpng' +
      '&TILEMATRIXSET=EPSG%3A900913' +
      '&TILEMATRIX=EPSG%3A900913%3A{z}' +
      '&TILEROW={y}' +
      '&TILECOL={x}'

    const sw = new window.T.LngLat(southWest[0], southWest[1])
    const ne = new window.T.LngLat(northEast[0], northEast[1])
    const f_bounds = new window.T.LngLatBounds(sw, ne)

    lay = new window.T.TileLayer(imageURL, { minZoom: 1, maxZoom: 18, bounds: f_bounds })
    lay.setZIndex(1000)

    if (initBBoxLayer) {
      bboxLayer = initBBoxLayer(map)
    }

    map.addEventListener('mousemove', handleMapMouseMove)
  }

  const toggleLayer = () => {
    if (showRiverLayer.value) {
      map.addLayer(lay)
    } else {
      map.removeLayer(lay)
    }
  }

  const distToBBox = (px, py, xmin, ymin, xmax, ymax) => {
    const dx = Math.max(xmin - px, 0, px - xmax)
    const dy = Math.max(ymin - py, 0, py - ymax)
    return Math.sqrt(dx * dx + dy * dy)
  }

  const distToSegment = (px, py, x1, y1, x2, y2) => {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2
    if (l2 === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2)
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2
    t = Math.max(0, Math.min(1, t))
    const projX = x1 + t * (x2 - x1)
    const projY = y1 + t * (y2 - y1)
    return Math.sqrt((px - projX) ** 2 + (py - projY) ** 2)
  }

  const removeOverlay = (overlay) => {
    if (bboxLayer && bboxLayer.removeLayer) bboxLayer.removeLayer(overlay)
    else {
      map.removeOverLay(overlay)
      if (bboxLayer) {
        const idx = bboxLayer.indexOf(overlay)
        if (idx > -1) bboxLayer.splice(idx, 1)
      }
    }
  }

  const addOverlayToBBoxLayer = (overlay) => {
    if (bboxLayer && bboxLayer.addLayer) bboxLayer.addLayer(overlay)
    else {
      map.addOverLay(overlay)
      if (bboxLayer) bboxLayer.push(overlay)
    }
  }

  const createPolygon = (b) => {
    const points = [
      new window.T.LngLat(b.xmin, b.ymin),
      new window.T.LngLat(b.xmax, b.ymin),
      new window.T.LngLat(b.xmax, b.ymax),
      new window.T.LngLat(b.xmin, b.ymax)
    ]
    const polygon = new window.T.Polygon(points, {
      color: b.color, weight: b.weight, opacity: 0.8,
      fillColor: b.color, fillOpacity: 0.1
    })
    addOverlayToBBoxLayer(polygon)
    return polygon
  }

  const drawBBox = (xmin, ymin, xmax, ymax, color, weight = 2) => {
    const params = { xmin, ymin, xmax, ymax, color, weight }
    const p = createPolygon(params)
    currentBBoxes.push({ p, params })
  }

  // 清掉「当前步」画下的包围盒，供 Step / Prev 切换前复用
  const clearCurrentBBoxes = () => {
    currentBBoxes.forEach(item => removeOverlay(item.p))
    currentBBoxes = []
  }

  const pushBox = (item) => { currentBBoxes.push(item) }
  const getBoxParams = () => currentBBoxes.map(i => i.params)

  const pushShape = (item) => { permanentShapes.push(item) }
  const getShapesLen = () => permanentShapes.length

  // 回退时把永久折线裁回指定长度
  const trimShapesTo = (len) => {
    while (permanentShapes.length > len) {
      const item = permanentShapes.pop()
      removeOverlay(item.p)
    }
  }

  const setMarker = (lng, lat) => {
    pMarker = new window.T.Marker(new window.T.LngLat(lng, lat))
    map.addOverLay(pMarker)
  }

  const clearHighlight = () => {
    if (activeHighlightPolygon) {
      map.removeOverLay(activeHighlightPolygon)
      activeHighlightPolygon = null
    }
    if (activeHighlightPolylines && activeHighlightPolylines.length > 0) {
      activeHighlightPolylines.forEach(pl => map.removeOverLay(pl))
      activeHighlightPolylines = []
    }
  }

  const highlightBBox = (xmin, ymin, xmax, ymax) => {
    clearHighlight()
    const points = [
      new window.T.LngLat(xmin, ymin),
      new window.T.LngLat(xmax, ymin),
      new window.T.LngLat(xmax, ymax),
      new window.T.LngLat(xmin, ymax)
    ]
    activeHighlightPolygon = new window.T.Polygon(points, {
      color: "#ffeb3b", weight: 6, opacity: 1,
      fillColor: "#ffeb3b", fillOpacity: 0.5
    })
    map.addOverLay(activeHighlightPolygon)

    const cx = (xmin + xmax) / 2
    const cy = (ymin + ymax) / 2
    map.panTo(new window.T.LngLat(cx, cy))
  }

  const highlightPolyline = (parts) => {
    clearHighlight()
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity

    parts.forEach(part => {
      const polyline = new window.T.Polyline(part, {
        color: "#ff0000", weight: 6, opacity: 1, lineStyle: "solid"
      })
      map.addOverLay(polyline)
      activeHighlightPolylines.push(polyline)

      part.forEach(pt => {
        if (pt.lng < minX) minX = pt.lng
        if (pt.lng > maxX) maxX = pt.lng
        if (pt.lat < minY) minY = pt.lat
        if (pt.lat > maxY) maxY = pt.lat
      })
    })

    if (minX !== Infinity) {
      const cx = (minX + maxX) / 2
      const cy = (minY + maxY) / 2
      map.panTo(new window.T.LngLat(cx, cy))
    }
  }

  const clearMap = () => {
    if (bboxLayer && bboxLayer.clearLayers) bboxLayer.clearLayers()
    else if (bboxLayer) {
      bboxLayer.forEach(p => map.removeOverLay(p))
      bboxLayer.length = 0
    }

    currentBBoxes = []

    permanentShapes.forEach(item => {
      if (bboxLayer && bboxLayer.removeLayer) bboxLayer.removeLayer(item.p)
      else map.removeOverLay(item.p)
    })
    permanentShapes = []

    if (pMarker) {
      map.removeOverLay(pMarker)
      pMarker = null
    }
    clearHighlight()
  }

  const releaseMap = () => {
    map = null
  }

  const getMap = () => map

  return {
    showRiverLayer,
    showMouseCoord,
    mouseLng,
    mouseLat,
    handleMapMouseMove,
    initMap,
    toggleLayer,
    distToBBox,
    distToSegment,
    addOverlayToBBoxLayer,
    createPolygon,
    drawBBox,
    clearCurrentBBoxes,
    pushBox,
    getBoxParams,
    pushShape,
    getShapesLen,
    trimShapesTo,
    setMarker,
    clearHighlight,
    highlightBBox,
    highlightPolyline,
    clearMap,
    releaseMap,
    getMap
  }
}