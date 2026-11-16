import { wgs84ToGcj02, gcj02ToBd09 } from '@/utils/baiduUtils.js'
import * as Cesium from 'cesium'
import proj4 from 'proj4'
import L from 'leaflet'

/**
 * SHP 面要素「分类配色」渲染模式的调色板
 */
export const SHP_RENDER_PALETTE = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
  '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1',
  '#14b8a6', '#a855f7', '#eab308', '#0ea5e9', '#f43f5e'
]

/**
 * SHP 面要素渲染模式常量
 * default: 统一填充 + 加深边界；multicolor: 每个面不同颜色；outline: 只画边界
 */
export const SHP_RENDER_MODES = {
  DEFAULT: 'default',
  MULTICOLOR: 'multicolor',
  OUTLINE: 'outline'
}

/**
 * 将 HEX 颜色按比例调暗，用于生成与填充色有明显区分度的边界色
 */
function darkenHexColor(hexColor, amount = 0.4) {
  if (typeof hexColor !== 'string') return hexColor
  let hex = hexColor.trim().replace('#', '')
  if (hex.length === 3) {
    hex = hex.split('').map(ch => ch + ch).join('')
  }
  if (hex.length !== 6) return hexColor
  const num = parseInt(hex, 16)
  if (Number.isNaN(num)) return hexColor
  const ratio = 1 - Math.min(Math.max(amount, 0), 0.95)
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) * ratio)))
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) * ratio)))
  const b = Math.max(0, Math.min(255, Math.round((num & 255) * ratio)))
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}

/**
 * 获取单个面要素的渲染颜色（分类配色时按要素序号取色）
 */
function getFeatureRenderColor(baseColor, featureIndex, renderMode) {
  if (renderMode === SHP_RENDER_MODES.MULTICOLOR) {
    return SHP_RENDER_PALETTE[featureIndex % SHP_RENDER_PALETTE.length]
  }
  return baseColor
}

/**
 * 获取各渲染模式的默认面填充透明度
 * 仅描边默认不填充，分类配色更实一些，统一填充居中
 */
export function getDefaultFillOpacity(renderMode) {
  if (renderMode === SHP_RENDER_MODES.OUTLINE) return 0
  if (renderMode === SHP_RENDER_MODES.MULTICOLOR) return 0.55
  return 0.35
}

/**
 * 计算图层实际使用的面填充透明度：优先使用用户拖动设置的值，未设置时回退到模式默认值
 */
export function resolveFillOpacity(renderMode, fillOpacity) {
  if (typeof fillOpacity === 'number' && !Number.isNaN(fillOpacity)) {
    return Math.min(Math.max(fillOpacity, 0), 1)
  }
  return getDefaultFillOpacity(renderMode)
}

/**
 * 提取 PRJ 文本中的中央经线 (Central Meridian)
 */
function extractCentralMeridian(prjStr) {
  if (!prjStr || typeof prjStr !== 'string') return null

  // 1. 直接匹配 PARAMETER["Central_Meridian", 105.0] 或 Central_Meridian: 105
  let match = prjStr.match(/PARAMETER\["Central_Meridian"\s*,\s*([\d.]+)/i) ||
              prjStr.match(/Central_Meridian["\s,:]*([\d.]+)/i)
  if (match && match[1]) {
    const val = parseFloat(match[1])
    if (val > 0) return val
  }

  // 2. 匹配名称中的 CM_105E / CM_105 / 105E
  match = prjStr.match(/CM_([\d.]+)/i) || prjStr.match(/_([\d]{2,3})E/i)
  if (match && match[1]) {
    const val = parseFloat(match[1])
    if (val >= 70 && val <= 140) return val
  }

  // 3. 匹配带号 (如 3_Degree_GK_Zone_35 或 Zone_35 或 35带)
  match = prjStr.match(/Zone_([\d]+)/i) || prjStr.match(/([\d]{2})带/i)
  if (match && match[1]) {
    const z = parseInt(match[1], 10)
    if (z >= 24 && z <= 45) {
      return z * 3 // 3度带 (Zone 35 -> 105)
    }
    if (z >= 13 && z <= 23) {
      return z * 6 - 3 // 6度带 (Zone 18 -> 105)
    }
  }

  return null
}

/**
 * 获取第一个包含坐标的有效点
 */
function getFirstPoint(geojson) {
  if (!geojson || !geojson.features) return null
  for (const feature of geojson.features) {
    if (!feature.geometry || !feature.geometry.coordinates) continue
    let coords = feature.geometry.coordinates
    while (Array.isArray(coords) && Array.isArray(coords[0])) {
      coords = coords[0]
    }
    if (Array.isArray(coords) && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      return coords
    }
  }
  return null
}

/**
 * 递归转换坐标点
 */
function transformCoord(coord, transformFn) {
  if (typeof coord[0] === 'number' && typeof coord[1] === 'number') {
    return transformFn(coord[0], coord[1])
  }
  if (Array.isArray(coord)) {
    return coord.map(c => transformCoord(c, transformFn))
  }
  return coord
}

/**
 * 检查并确保 GeoJSON 为 WGS84 经纬度单位
 * 如果为平面投影坐标（如 CGCS2000 高斯克吕格 / UTM 等米制坐标），自动转回 WGS84
 */
export function ensureWgs84GeoJson(geojson, prjText = '') {
  if (!geojson || !geojson.features || geojson.features.length === 0) return geojson

  const samplePoint = getFirstPoint(geojson)
  if (!samplePoint) return geojson

  const [sampleX, sampleY] = samplePoint
  // 如果坐标已在 [-180, 180] 和 [-90, 90] 范围内，说明已经是地理经纬度
  if (Math.abs(sampleX) <= 180 && Math.abs(sampleY) <= 90) {
    return geojson
  }

  console.log('检测到 Shapefile 为平面投影坐标，正在自动重投影转为 WGS84 经纬度:', sampleX, sampleY)

  const extractedCM = extractCentralMeridian(prjText)

  const transformFn = (X, Y) => {
    const absX = Math.abs(X)
    let centralMeridian = extractedCM
    let actualX = X

    // 1. 如果 X 坐标包含带号 (8位数以上，如 35xxxxxx 或 18xxxxxx)
    if (absX >= 10000000) {
      const zone = Math.floor(absX / 1000000)
      actualX = X % 1000000

      if (!centralMeridian) {
        if (zone >= 24 && zone <= 45) {
          // 3度分带 (例如 35带 -> 105°)
          centralMeridian = zone * 3
        } else if (zone >= 13 && zone <= 23) {
          // 6度分带 (例如 18带 -> 105°)
          centralMeridian = zone * 6 - 3
        }
      }
    }

    // 2. 如果中央经线依然未识别出，默认使用 105° (沐川/乐山/四川最常用的 35带/105E 中央经线)
    if (!centralMeridian) {
      centralMeridian = 105
    }

    const cgcs2000Proj = `+proj=tmerc +lat_0=0 +lon_0=${centralMeridian} +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs`
    const wgs84Proj = `+proj=longlat +datum=WGS84 +no_defs`

    try {
      const [lng, lat] = proj4(cgcs2000Proj, wgs84Proj, [actualX, Y])
      return [lng, lat]
    } catch (e) {
      console.warn('投影转换失败:', e)
      return [X, Y]
    }
  }

  // 深拷贝 GeoJSON 并转换所有坐标
  const newGeojson = JSON.parse(JSON.stringify(geojson))
  newGeojson.features.forEach(feature => {
    if (feature.geometry && feature.geometry.coordinates) {
      feature.geometry.coordinates = transformCoord(feature.geometry.coordinates, transformFn)
    }
  })

  return newGeojson
}

/**
 * 创建天地图圆点 Marker 覆盖物
 */
function createTiandituPointMarker(pt, color = '#3b82f6', size = 14, fillOpacity = 0.85) {
  const radius = size / 2
  const innerRadius = Math.max(1, radius - 1.5)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${radius}" cy="${radius}" r="${innerRadius}" fill="${color}" fill-opacity="${fillOpacity}" stroke="#ffffff" stroke-width="2"/>
  </svg>`
  const iconUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  const icon = new window.T.Icon({
    iconUrl,
    iconSize: new window.T.Point(size, size),
    iconAnchor: new window.T.Point(radius, radius)
  })
  return new window.T.Marker(pt, { icon })
}

/**
 * 将 GeoJSON 渲染为天地图 (TMap) 覆盖物组
 * @param {Object} map 天地图实例 (window.T.Map)
 * @param {Object} rawGeojson GeoJSON 数据
 * @param {String} color 渲染颜色 HEX/RGB
 * @param {String} renderMode 渲染模式: default | multicolor | outline
 * @param {Number} fillOpacity 面填充透明度（0-1），为空时按渲染模式取默认值
 * @returns {Object} { overlays: Array, boundsPoints: Array<T.LngLat> }
 */
export function renderGeoJsonToTianditu(map, rawGeojson, color = '#3b82f6', renderMode = SHP_RENDER_MODES.DEFAULT, fillOpacity = null) {
  const geojson = ensureWgs84GeoJson(rawGeojson)
  if (!map || !window.T || !geojson || !geojson.features) return { overlays: [], boundsPoints: [] }

  const overlays = []
  const boundsPoints = []
  const isOutlineOnly = renderMode === SHP_RENDER_MODES.OUTLINE
  const fillAlpha = resolveFillOpacity(renderMode, fillOpacity)

  const parseCoordsToLngLats = (coords) => {
    return coords.map(c => {
      const pt = new window.T.LngLat(c[0], c[1])
      boundsPoints.push(pt)
      return pt
    })
  }

  geojson.features.forEach((feature, featureIndex) => {
    if (!feature.geometry) return
    const type = feature.geometry.type
    const coordinates = feature.geometry.coordinates
    const featureColor = getFeatureRenderColor(color, featureIndex, renderMode)
    const edgeColor = darkenHexColor(featureColor, 0.35)

    if (type === 'Point') {
      const pt = new window.T.LngLat(coordinates[0], coordinates[1])
      boundsPoints.push(pt)
      const marker = createTiandituPointMarker(pt, featureColor, 14, 0.85)
      map.addOverLay(marker)
      overlays.push(marker)
    } else if (type === 'MultiPoint') {
      coordinates.forEach(c => {
        const pt = new window.T.LngLat(c[0], c[1])
        boundsPoints.push(pt)
        const marker = createTiandituPointMarker(pt, featureColor, 14, 0.85)
        map.addOverLay(marker)
        overlays.push(marker)
      })
    } else if (type === 'LineString') {
      const pts = parseCoordsToLngLats(coordinates)
      const polyline = new window.T.Polyline(pts, {
        color: featureColor,
        weight: 3,
        opacity: 0.85
      })
      map.addOverLay(polyline)
      overlays.push(polyline)
    } else if (type === 'MultiLineString') {
      coordinates.forEach(lineCoords => {
        const pts = parseCoordsToLngLats(lineCoords)
        const polyline = new window.T.Polyline(pts, {
          color: featureColor,
          weight: 3,
          opacity: 0.85
        })
        map.addOverLay(polyline)
        overlays.push(polyline)
      })
    } else if (type === 'Polygon') {
      const outerRing = parseCoordsToLngLats(coordinates[0] || [])
      const polygon = new window.T.Polygon(outerRing, {
        color: isOutlineOnly ? featureColor : edgeColor,
        weight: isOutlineOnly ? 3 : 2,
        opacity: 1,
        fillColor: featureColor,
        fillOpacity: fillAlpha
      })
      map.addOverLay(polygon)
      overlays.push(polygon)
    } else if (type === 'MultiPolygon') {
      coordinates.forEach(polyCoords => {
        const outerRing = parseCoordsToLngLats(polyCoords[0] || [])
        const polygon = new window.T.Polygon(outerRing, {
          color: isOutlineOnly ? featureColor : edgeColor,
          weight: isOutlineOnly ? 3 : 2,
          opacity: 1,
          fillColor: featureColor,
          fillOpacity: fillAlpha
        })
        map.addOverLay(polygon)
        overlays.push(polygon)
      })
    }
  })

  return { overlays, boundsPoints }
}

/**
 * 将 GeoJSON (WGS84) 转换坐标并渲染为百度地图 (BMap/BMapGL) 覆盖物组
 * @param {Object} map 百度地图实例
 * @param {Object} rawGeojson GeoJSON 数据 (WGS84)
 * @param {String} color 渲染颜色 HEX/RGB
 * @param {String} renderMode 渲染模式: default | multicolor | outline
 * @param {Number} fillOpacity 面填充透明度（0-1），为空时按渲染模式取默认值
 * @returns {Object} { overlays: Array, boundsPoints: Array<BMap.Point> }
 */
export function renderGeoJsonToBaidu(map, rawGeojson, color = '#3b82f6', renderMode = SHP_RENDER_MODES.DEFAULT, fillOpacity = null) {
  const geojson = ensureWgs84GeoJson(rawGeojson)
  if (!map || !geojson || !geojson.features) return { overlays: [], boundsPoints: [] }
  const BMap = window.BMap || window.BMapGL
  if (!BMap) return { overlays: [], boundsPoints: [] }

  const overlays = []
  const boundsPoints = []
  const isOutlineOnly = renderMode === SHP_RENDER_MODES.OUTLINE
  const fillAlpha = resolveFillOpacity(renderMode, fillOpacity)

  const convertWgsToBdPoint = (lng, lat) => {
    const gcj = wgs84ToGcj02(lng, lat)
    const [bdLng, bdLat] = gcj02ToBd09(gcj[0], gcj[1])
    const pt = new BMap.Point(bdLng, bdLat)
    boundsPoints.push(pt)
    return pt
  }

  const parseCoordsToBdPoints = (coords) => {
    return coords.map(c => convertWgsToBdPoint(c[0], c[1]))
  }

  geojson.features.forEach((feature, featureIndex) => {
    if (!feature.geometry) return
    const type = feature.geometry.type
    const coordinates = feature.geometry.coordinates
    const featureColor = getFeatureRenderColor(color, featureIndex, renderMode)
    const edgeColor = darkenHexColor(featureColor, 0.35)

    if (type === 'Point') {
      const pt = convertWgsToBdPoint(coordinates[0], coordinates[1])
      const marker = new BMap.Marker(pt)
      map.addOverlay(marker)
      overlays.push(marker)
    } else if (type === 'MultiPoint') {
      coordinates.forEach(c => {
        const pt = convertWgsToBdPoint(c[0], c[1])
        const marker = new BMap.Marker(pt)
        map.addOverlay(marker)
        overlays.push(marker)
      })
    } else if (type === 'LineString') {
      const pts = parseCoordsToBdPoints(coordinates)
      const polyline = new BMap.Polyline(pts, {
        strokeColor: featureColor,
        strokeWeight: 3,
        strokeOpacity: 0.85
      })
      map.addOverlay(polyline)
      overlays.push(polyline)
    } else if (type === 'MultiLineString') {
      coordinates.forEach(lineCoords => {
        const pts = parseCoordsToBdPoints(lineCoords)
        const polyline = new BMap.Polyline(pts, {
          strokeColor: featureColor,
          strokeWeight: 3,
          strokeOpacity: 0.85
        })
        map.addOverlay(polyline)
        overlays.push(polyline)
      })
    } else if (type === 'Polygon') {
      const outerRing = parseCoordsToBdPoints(coordinates[0] || [])
      const polygon = new BMap.Polygon(outerRing, {
        strokeColor: isOutlineOnly ? featureColor : edgeColor,
        strokeWeight: isOutlineOnly ? 3 : 2,
        strokeOpacity: 1,
        fillColor: featureColor,
        fillOpacity: fillAlpha
      })
      map.addOverlay(polygon)
      overlays.push(polygon)
    } else if (type === 'MultiPolygon') {
      coordinates.forEach(polyCoords => {
        const outerRing = parseCoordsToBdPoints(polyCoords[0] || [])
        const polygon = new BMap.Polygon(outerRing, {
          strokeColor: isOutlineOnly ? featureColor : edgeColor,
          strokeWeight: isOutlineOnly ? 3 : 2,
          strokeOpacity: 1,
          fillColor: featureColor,
          fillOpacity: fillAlpha
        })
        map.addOverlay(polygon)
        overlays.push(polygon)
      })
    }
  })

  return { overlays, boundsPoints }
}

/**
 * 获取 GeoJSON Feature 的中心点与包围盒
 */
export function getFeatureCenterAndBounds(feature) {
  if (!feature || !feature.geometry || !feature.geometry.coordinates) return null
  const pts = []
  function extractPts(coords) {
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      pts.push(typeof coords[2] === 'number' ? [coords[0], coords[1], coords[2]] : [coords[0], coords[1]])
    } else if (Array.isArray(coords)) {
      coords.forEach(extractPts)
    }
  }
  extractPts(feature.geometry.coordinates)
  if (pts.length === 0) return null

  let minLng = pts[0][0], maxLng = pts[0][0], minLat = pts[0][1], maxLat = pts[0][1]
  let sumLng = 0, sumLat = 0
  pts.forEach(([lng, lat]) => {
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
    sumLng += lng
    sumLat += lat
  })

  const centerLng = sumLng / pts.length
  const centerLat = sumLat / pts.length

  return {
    center: [centerLng, centerLat],
    bounds: [[minLng, minLat], [maxLng, maxLat]],
    pts
  }
}

/**
 * 在天地图上聚焦并高亮闪烁 Feature 3 次
 */
export function flashFeatureTianditu(map, feature, highlightColor = '#ff0055') {
  if (!map || !window.T || !feature || !feature.geometry) return

  const info = getFeatureCenterAndBounds(feature)
  if (!info) return

  // 1. 视图居中
  const centerPt = new window.T.LngLat(info.center[0], info.center[1])
  const currentZoom = map.getZoom ? map.getZoom() : 14
  map.centerAndZoom(centerPt, Math.max(currentZoom, 16))

  // 2. 创建高亮闪烁覆盖物
  const geometry = feature.geometry
  const type = geometry.type
  const coords = geometry.coordinates
  let flashOverlay = null

  const parseCoords = (cList) => cList.map(c => new window.T.LngLat(c[0], c[1]))

  if (type === 'Point') {
    flashOverlay = createTiandituPointMarker(centerPt, highlightColor, 22, 0.95)
  } else if (type === 'LineString') {
    flashOverlay = new window.T.Polyline(parseCoords(coords), {
      color: highlightColor,
      weight: 6,
      opacity: 1
    })
  } else if (type === 'MultiLineString') {
    const polylines = coords.map(c => new window.T.Polyline(parseCoords(c), { color: highlightColor, weight: 6, opacity: 1 }))
    flashOverlay = {
      addToMap: () => polylines.forEach(p => map.addOverLay(p)),
      removeFromMap: () => polylines.forEach(p => map.removeOverLay(p)),
      setOpacity: (op) => polylines.forEach(p => p.setOpacity && p.setOpacity(op))
    }
  } else if (type === 'Polygon') {
    flashOverlay = new window.T.Polygon(parseCoords(coords[0] || []), {
      color: highlightColor,
      weight: 4,
      opacity: 1,
      fillColor: highlightColor,
      fillOpacity: 0.5
    })
  } else if (type === 'MultiPolygon') {
    const polygons = coords.map(pCoords => new window.T.Polygon(parseCoords(pCoords[0] || []), {
      color: highlightColor,
      weight: 4,
      opacity: 1,
      fillColor: highlightColor,
      fillOpacity: 0.5
    }))
    flashOverlay = {
      addToMap: () => polygons.forEach(p => map.addOverLay(p)),
      removeFromMap: () => polygons.forEach(p => map.removeOverLay(p)),
      setOpacity: (op) => polygons.forEach(p => p.setOpacity && p.setOpacity(op))
    }
  }

  if (!flashOverlay) return

  if (flashOverlay.addToMap) {
    flashOverlay.addToMap()
  } else {
    map.addOverLay(flashOverlay)
  }

  // 闪烁 3 下 (在 ON/OFF 间切换 6 次)
  let count = 0
  const interval = setInterval(() => {
    count++
    const visible = count % 2 === 1
    if (flashOverlay.setOpacity) {
      flashOverlay.setOpacity(visible ? 1 : 0.1)
    } else if (flashOverlay.setOpacity === undefined) {
      if (visible) {
        if (flashOverlay.addToMap) flashOverlay.addToMap()
        else map.addOverLay(flashOverlay)
      } else {
        if (flashOverlay.removeFromMap) flashOverlay.removeFromMap()
        else map.removeOverLay(flashOverlay)
      }
    }
    if (count >= 6) {
      clearInterval(interval)
      if (flashOverlay.removeFromMap) {
        flashOverlay.removeFromMap()
      } else {
        map.removeOverLay(flashOverlay)
      }
    }
  }, 280)
}

/**
 * 在百度地图上聚焦并高亮闪烁 Feature 3 次
 */
export function flashFeatureBaidu(map, feature, highlightColor = '#ff0055') {
  if (!map || !feature || !feature.geometry) return
  const BMap = window.BMap || window.BMapGL
  if (!BMap) return

  const info = getFeatureCenterAndBounds(feature)
  if (!info) return

  const gcj = wgs84ToGcj02(info.center[0], info.center[1])
  const [bdLng, bdLat] = gcj02ToBd09(gcj[0], gcj[1])
  const centerPt = new BMap.Point(bdLng, bdLat)

  // 1. 视图居中
  const currentZoom = map.getZoom ? map.getZoom() : 16
  map.centerAndZoom(centerPt, Math.max(currentZoom, 17))

  // 2. 创建高亮覆盖物
  const geometry = feature.geometry
  const type = geometry.type
  const coords = geometry.coordinates

  const convertCoords = (cList) => cList.map(c => {
    const g = wgs84ToGcj02(c[0], c[1])
    const b = gcj02ToBd09(g[0], g[1])
    return new BMap.Point(b[0], b[1])
  })

  let overlay = null
  if (type === 'Point') {
    overlay = new BMap.Marker(centerPt)
  } else if (type === 'LineString') {
    overlay = new BMap.Polyline(convertCoords(coords), { strokeColor: highlightColor, strokeWeight: 6, strokeOpacity: 1 })
  } else if (type === 'Polygon') {
    overlay = new BMap.Polygon(convertCoords(coords[0] || []), { strokeColor: highlightColor, strokeWeight: 4, strokeOpacity: 1, fillColor: highlightColor, fillOpacity: 0.5 })
  } else if (type === 'MultiPolygon') {
    const polygons = coords.map(pCoords => new BMap.Polygon(convertCoords(pCoords[0] || []), { strokeColor: highlightColor, strokeWeight: 4, strokeOpacity: 1, fillColor: highlightColor, fillOpacity: 0.5 }))
    overlay = {
      addToMap: () => polygons.forEach(p => map.addOverlay(p)),
      removeFromMap: () => polygons.forEach(p => map.removeOverlay(p)),
      show: () => polygons.forEach(p => p.show && p.show()),
      hide: () => polygons.forEach(p => p.hide && p.hide())
    }
  }

  if (!overlay) return

  if (overlay.addToMap) {
    overlay.addToMap()
  } else {
    map.addOverlay(overlay)
  }

  // 闪烁 3 次
  let count = 0
  const interval = setInterval(() => {
    count++
    const visible = count % 2 === 1
    if (overlay.show && overlay.hide) {
      if (visible) overlay.show()
      else overlay.hide()
    } else {
      if (visible) map.addOverlay(overlay)
      else map.removeOverlay(overlay)
    }
    if (count >= 6) {
      clearInterval(interval)
      if (overlay.removeFromMap) overlay.removeFromMap()
      else map.removeOverlay(overlay)
    }
  }, 280)
}

// 全局保存当前选中的 Cesium 高亮对象
let activeCesiumHighlight = null

export function clearCesiumHighlight(viewer) {
  if (!viewer) return
  if (activeCesiumHighlight) {
    if (activeCesiumHighlight.dataSource) {
      try {
        viewer.dataSources.remove(activeCesiumHighlight.dataSource, true)
      } catch (_) {}
    }
    if (Array.isArray(activeCesiumHighlight.entities)) {
      activeCesiumHighlight.entities.forEach(ent => {
        try {
          viewer.entities.remove(ent)
        } catch (_) {}
      })
    }
    activeCesiumHighlight = null
  }
  // 额外清理可能残留的以 selected_highlight_ 为前缀的实体
  try {
    const toRemove = []
    viewer.entities.values.forEach(ent => {
      if (ent.id && String(ent.id).startsWith('selected_highlight_')) {
        toRemove.push(ent)
      }
    })
    toRemove.forEach(ent => viewer.entities.remove(ent))
  } catch (_) {}
}

/**
 * 从要素属性中提取有意义的名称标识用于高亮悬浮标注
 */
function getFeatureLabelText(feature) {
  if (!feature || !feature.properties) return ''
  const props = feature.properties
  const priorityKeys = ['name', 'NAME', 'Name', 'mc', 'MC', '名称', '点名', 'title', 'TITLE', 'id', 'ID', 'Id']
  for (const k of priorityKeys) {
    if (props[k] !== undefined && props[k] !== null && String(props[k]).trim() !== '') {
      return String(props[k])
    }
  }
  for (const k of Object.keys(props)) {
    const v = props[k]
    if (v !== undefined && v !== null && String(v).trim() !== '' && typeof v !== 'object') {
      return `${v}`
    }
  }
  return ''
}

/**
 * 在 Cesium 3D 上聚焦并高亮显示 Feature（常驻高亮显示，并带有动态呼吸光圈动画）
 */
export function flashFeatureCesium(viewer, feature, highlightColor = '#ff0055', customAltitude = null) {
  if (!viewer || !feature || !feature.geometry) return

  const info = getFeatureCenterAndBounds(feature)
  if (!info) return

  const [lng, lat] = info.center
  const [[minLng, minLat], [maxLng, maxLat]] = info.bounds

  // 清除上一次选中的高亮
  clearCesiumHighlight(viewer)

  // 计算要素的经纬度范围跨度（估算水平/垂直米数）
  const spanLngMeters = Math.abs(maxLng - minLng) * 111000 * Math.cos((lat * Math.PI) / 180)
  const spanLatMeters = Math.abs(maxLat - minLat) * 111000
  const maxSpanMeters = Math.max(spanLngMeters, spanLatMeters)

  // 获取地表/要素基础高程（支持 3D SHP Z 轴坐标或 Cesium 地表高程采样）
  let groundHeight = 0
  if (typeof info.pts[0]?.[2] === 'number') {
    groundHeight = info.pts[0][2]
  } else if (viewer.scene?.globe) {
    const carto = Cesium.Cartographic.fromDegrees(lng, lat)
    const h = viewer.scene.globe.getHeight(carto)
    if (typeof h === 'number' && !isNaN(h)) {
      groundHeight = Math.max(0, h)
    }
  }

  // 计算适宜的镜头高度：点要素默认 5000 米，线面要素按包围盒自适应
  let targetAltitude
  if (typeof customAltitude === 'number' && customAltitude > 0) {
    targetAltitude = customAltitude
  } else {
    const viewDistance = maxSpanMeters > 0 ? Math.max(5000, maxSpanMeters * 1.8) : 5000
    targetAltitude = groundHeight + viewDistance
  }

  // 1. 视角 FlyTo 居中
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(lng, lat, targetAltitude),
    duration: 1.2
  })

  const isPoint = feature.geometry.type === 'Point' || feature.geometry.type === 'MultiPoint' || (info.pts && info.pts.length === 1)
  const labelText = getFeatureLabelText(feature)
  const colorObj = Cesium.Color.fromCssColorString(highlightColor)

  if (isPoint) {
    // 2. 如果是点要素，创建醒目的常驻高亮标记实体（中心点 + 动态呼吸光晕波纹 + 浮动标签）
    const haloStartTime = Date.now()
    const haloEntity = viewer.entities.add({
      id: `selected_highlight_halo_${Date.now()}`,
      position: Cesium.Cartesian3.fromDegrees(lng, lat),
      point: {
        pixelSize: new Cesium.CallbackProperty(() => {
          const progress = ((Date.now() - haloStartTime) % 1800) / 1800
          return 22 + progress * 32 // 22px -> 54px 动态扩散光环
        }, false),
        color: Cesium.Color.TRANSPARENT,
        outlineColor: new Cesium.CallbackProperty(() => {
          const progress = ((Date.now() - haloStartTime) % 1800) / 1800
          return colorObj.withAlpha(Math.max(0, 1.0 - progress * 0.9))
        }, false),
        outlineWidth: 3,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    })

    const coreEntity = viewer.entities.add({
      id: `selected_highlight_core_${Date.now()}`,
      position: Cesium.Cartesian3.fromDegrees(lng, lat),
      point: {
        color: colorObj,
        pixelSize: 18,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 3,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      },
      label: labelText ? {
        text: String(labelText),
        font: 'bold 13px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineColor: Cesium.Color.fromCssColorString('#1e293b'),
        outlineWidth: 3,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -24),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      } : undefined
    })

    activeCesiumHighlight = {
      entities: [haloEntity, coreEntity]
    }
  } else {
    // 3. 如果是线或面要素，加载高亮 GeoJSON 并常驻显示
    const singleFeatureGeojson = {
      type: 'FeatureCollection',
      features: [feature]
    }

    Cesium.GeoJsonDataSource.load(singleFeatureGeojson, {
      stroke: colorObj,
      fill: colorObj.withAlpha(0.45),
      strokeWidth: 6,
      markerColor: colorObj,
      clampToGround: true
    }).then(ds => {
      const entities = ds.entities.values
      for (let i = 0; i < entities.length; i++) {
        const entity = entities[i]
        if (entity.billboard) {
          entity.billboard = undefined
        }
        if (entity.point) {
          entity.point.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND
        }
      }
      viewer.dataSources.add(ds)
      activeCesiumHighlight = { dataSource: ds }
    })
  }
}

/**
 * 在天地图上根据指定属性字段生成文字标注 Label 数组
 */
export function renderGeoJsonLabelsTianditu(map, geojson, fieldName, labelColor = '#1e293b') {
  if (!map || !window.T || !geojson || !geojson.features || !fieldName) return []

  const labels = []

  geojson.features.forEach(feature => {
    const val = feature.properties ? feature.properties[fieldName] : null
    if (val === undefined || val === null || String(val).trim() === '') return

    const info = getFeatureCenterAndBounds(feature)
    if (!info) return

    const pt = new window.T.LngLat(info.center[0], info.center[1])
    const label = new window.T.Label({
      text: String(val),
      position: pt,
      offset: new window.T.Point(-20, -12)
    })

    if (label.setBackgroundColor) label.setBackgroundColor('rgba(255, 255, 255, 0.92)')
    if (label.setFontColor) label.setFontColor(labelColor)
    if (label.setFontSize) label.setFontSize(12)
    if (label.setBorderColor) label.setBorderColor('#3b82f6')

    map.addOverLay(label)
    labels.push(label)
  })

  return labels
}

/**
 * 在百度地图上根据指定属性字段生成文字标注 Label 数组
 */
export function renderGeoJsonLabelsBaidu(map, geojson, fieldName, labelColor = '#1e293b') {
  if (!map || !geojson || !geojson.features || !fieldName) return []
  const BMap = window.BMap || window.BMapGL
  if (!BMap) return []

  const labels = []

  geojson.features.forEach(feature => {
    const val = feature.properties ? feature.properties[fieldName] : null
    if (val === undefined || val === null || String(val).trim() === '') return

    const info = getFeatureCenterAndBounds(feature)
    if (!info) return

    const gcj = wgs84ToGcj02(info.center[0], info.center[1])
    const [bdLng, bdLat] = gcj02ToBd09(gcj[0], gcj[1])
    const pt = new BMap.Point(bdLng, bdLat)

    const label = new BMap.Label(String(val), { position: pt, offset: new BMap.Size(-20, -14) })
    label.setStyle({
      color: labelColor,
      backgroundColor: 'rgba(255, 255, 255, 0.92)',
      borderColor: '#3b82f6',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderRadius: '4px',
      padding: '2px 6px',
      fontSize: '12px',
      fontWeight: '500',
      boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
    })

    map.addOverlay(label)
    labels.push(label)
  })

  return labels
}

/**
 * 在 Cesium 3D 上根据指定属性字段生成文字标注 Entity 数组
 */
export function renderGeoJsonLabelsCesium(viewer, geojson, fieldName, labelColorCss = '#ffffff', dataSource = null) {
  if (!viewer || !geojson || !geojson.features || !fieldName) return []

  const labelColor = Cesium.Color.fromCssColorString(labelColorCss)

  // 1. 如果提供了现成的 GeoJsonDataSource，直接将 Label 绑定到 DataSource 内部现有的 Entity 上
  if (dataSource && dataSource.entities && dataSource.entities.values.length > 0) {
    const dsEntities = dataSource.entities.values
    // 仅描边模式下一条要素会被拆成多个边界实体，此时不再按序号对应要素，避免注记错位
    const indexAligned = dsEntities.length === geojson.features.length
    dsEntities.forEach((entity, idx) => {
      const feat = indexAligned ? geojson.features[idx] : null
      let val = null
      if (entity.properties && typeof entity.properties.hasProperty === 'function' && entity.properties.hasProperty(fieldName)) {
        val = entity.properties[fieldName].getValue()
      } else if (feat && feat.properties) {
        val = feat.properties[fieldName]
      }

      if (val !== undefined && val !== null && String(val).trim() !== '') {
        if (!entity.position && feat) {
          const info = getFeatureCenterAndBounds(feat)
          if (info) {
            entity.position = Cesium.Cartesian3.fromDegrees(info.center[0], info.center[1])
          }
        }
        // 仅描边模式下无法按序号对应要素时，用边界坐标均值作为注记锚点
        if (!entity.position && entity.polyline && entity.polyline.positions) {
          const positions = entity.polyline.positions.getValue
            ? entity.polyline.positions.getValue(Cesium.JulianDate.now())
            : entity.polyline.positions
          if (Array.isArray(positions) && positions.length > 0) {
            let sumX = 0, sumY = 0, sumZ = 0
            positions.forEach(p => {
              sumX += p.x
              sumY += p.y
              sumZ += p.z
            })
            entity.position = new Cesium.Cartesian3(
              sumX / positions.length,
              sumY / positions.length,
              sumZ / positions.length
            )
          }
        }

        entity.label = new Cesium.LabelGraphics({
          text: String(val),
          font: 'bold 12px sans-serif',
          fillColor: labelColor,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: entity.billboard ? new Cesium.Cartesian2(0, -32) : new Cesium.Cartesian2(0, -10),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        })
      }
    })
    return []
  }

  // 2. 否则创建独立的文字标注 Entity
  const entities = []
  geojson.features.forEach(feature => {
    const val = feature.properties ? feature.properties[fieldName] : null
    if (val === undefined || val === null || String(val).trim() === '') return

    const info = getFeatureCenterAndBounds(feature)
    if (!info) return

    const [lng, lat] = info.center

    const entity = viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(lng, lat),
      label: {
        text: String(val),
        font: 'bold 12px sans-serif',
        fillColor: labelColor,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -32),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      }
    })

    entities.push(entity)
  })

  return entities
}

/**
 * 清除 Cesium 图层上的文字标注
 */
export function clearGeoJsonLabelsCesium(viewer, dataSource = null, labelEntities = []) {
  if (dataSource && dataSource.entities) {
    dataSource.entities.values.forEach(entity => {
      entity.label = undefined
    })
  }
  if (viewer && Array.isArray(labelEntities)) {
    labelEntities.forEach(entity => viewer.entities.remove(entity))
  }
}

/**
 * 在「仅描边」模式下为单个要素创建贴地边界线
 * Cesium 的贴地多边形不支持 outline 描边，改用贴地 Polyline 逐环绘制边界
 * 填充透明度大于 0 时，额外补充贴地面实体
 */
function addFeatureOutlineEntities(dataSource, feature, outlineColor, featureIndex, fillAlpha = 0) {
  const geometry = feature.geometry
  if (!geometry) return
  const type = geometry.type
  const coordinates = geometry.coordinates || []

  const rings = []
  const parts = []
  const points = []

  if (type === 'Polygon') {
    rings.push(...coordinates)
    parts.push(coordinates)
  } else if (type === 'MultiPolygon') {
    coordinates.forEach(polyCoords => {
      rings.push(...polyCoords)
      parts.push(polyCoords)
    })
  } else if (type === 'LineString') {
    rings.push(coordinates)
  } else if (type === 'MultiLineString') {
    rings.push(...coordinates)
  } else if (type === 'Point') {
    points.push(coordinates)
  } else if (type === 'MultiPoint') {
    points.push(...coordinates)
  }

  const toCartesians = (ring) => ring.map(c => Cesium.Cartesian3.fromDegrees(c[0], c[1]))

  // 只有第一个实体挂载属性，保证属性表/注记仍能按要素取到字段值
  let propertyOwnerAdded = false
  const appendEntity = (entityOptions, suffix) => {
    entityOptions.id = `shp_outline_${featureIndex}_${suffix}`
    if (!propertyOwnerAdded) {
      if (feature.properties) entityOptions.properties = feature.properties
      propertyOwnerAdded = true
    }
    dataSource.entities.add(entityOptions)
  }

  rings.forEach((ring, ringIndex) => {
    if (!Array.isArray(ring) || ring.length < 2) return
    const positions = toCartesians(ring)
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) {
      positions.push(Cesium.Cartesian3.fromDegrees(first[0], first[1]))
    }
    appendEntity({
      polyline: {
        positions,
        width: 3,
        material: outlineColor,
        clampToGround: true
      }
    }, `ring_${ringIndex}`)
  })

  // 用户抬高填充透明度时，补齐贴地面（外环填充 + 内环抠洞）
  if (fillAlpha > 0) {
    parts.forEach((part, partIndex) => {
      const outer = part[0]
      if (!Array.isArray(outer) || outer.length < 3) return
      const holes = part.slice(1).map(hole => new Cesium.PolygonHierarchy(toCartesians(hole)))
      appendEntity({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(toCartesians(outer), holes),
          material: outlineColor.withAlpha(fillAlpha),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
        }
      }, `fill_${partIndex}`)
    })
  }

  points.forEach((c, pointIndex) => {
    appendEntity({
      position: Cesium.Cartesian3.fromDegrees(c[0], c[1]),
      point: {
        pixelSize: 10,
        color: outlineColor,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
      }
    }, `point_${pointIndex}`)
  })
}

/**
 * 将 GeoJSON 渲染到 Cesium Viewer 数据源
 * @param {Cesium.Viewer} viewer
 * @param {Object} rawGeojson
 * @param {String} colorCss
 * @param {String} renderMode 渲染模式: default | multicolor | outline
 * @param {Number} fillOpacity 面填充透明度（0-1），为空时按渲染模式取默认值
 * @returns {Promise<Cesium.DataSource>}
 */
export async function renderGeoJsonToCesium(viewer, rawGeojson, colorCss = '#3b82f6', renderMode = SHP_RENDER_MODES.DEFAULT, fillOpacity = null) {
  const geojson = ensureWgs84GeoJson(rawGeojson)
  if (!viewer || !geojson) return null

  const isMultiColor = renderMode === SHP_RENDER_MODES.MULTICOLOR
  const isOutlineOnly = renderMode === SHP_RENDER_MODES.OUTLINE
  const baseColor = Cesium.Color.fromCssColorString(colorCss)
  const fillAlpha = resolveFillOpacity(renderMode, fillOpacity)

  // 仅描边模式：逐环绘制贴地边界线，面内填充透明度由用户滑块控制
  if (isOutlineOnly) {
    const outlineSource = new Cesium.CustomDataSource('shp_outline_' + Date.now())
    ;(geojson.features || []).forEach((feature, featureIndex) => {
      if (!feature.geometry) return
      const featureColor = Cesium.Color.fromCssColorString(getFeatureRenderColor(colorCss, featureIndex, renderMode))
      addFeatureOutlineEntities(outlineSource, feature, featureColor, featureIndex, fillAlpha)
    })
    viewer.dataSources.add(outlineSource)
    return outlineSource
  }

  const dataSource = await Cesium.GeoJsonDataSource.load(geojson, {
    stroke: baseColor,
    fill: baseColor.withAlpha(fillAlpha),
    strokeWidth: 3,
    markerColor: baseColor,
    clampToGround: true
  })

  // 实体样式处理：
  // 1. 彻底移除 Cesium 默认生成的蓝色大图钉 Billboard（解决用户提出的“不要使用这个图标”问题）
  // 2. 统一替换为紧贴地表的蓝色圆形 Point 图标（蓝色填充 + 白色边框）
  // 3. 严格遵从地形深度遮挡（绝不设置 disableDepthTestDistance = Infinity），山体背面的点自然被山峰遮挡，绝不浮在空中！
  // 4. 分类配色模式下按要素序号取调色板颜色，面/线/点同步着色
  const entities = dataSource.entities.values
  for (let i = 0; i < entities.length; i++) {
    const entity = entities[i]
    const featureColor = isMultiColor
      ? Cesium.Color.fromCssColorString(getFeatureRenderColor(colorCss, i, renderMode))
      : baseColor
    const pointColor = isMultiColor ? featureColor : Cesium.Color.fromCssColorString('#2563eb')

    if (entity.billboard) {
      entity.billboard.show = false
      entity.billboard = undefined
    }
    if (entity.polygon) {
      entity.polygon.material = featureColor.withAlpha(fillAlpha)
    }
    if (entity.polyline) {
      entity.polyline.material = featureColor.withAlpha(0.9)
    }
    if (!entity.polygon && !entity.polyline && entity.position) {
      entity.point = new Cesium.PointGraphics({
        pixelSize: 10,
        color: pointColor,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
      })
    } else if (entity.point) {
      entity.point.color = pointColor
      entity.point.pixelSize = 10
      entity.point.outlineColor = Cesium.Color.WHITE
      entity.point.outlineWidth = 2
      entity.point.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND
    }
    if (entity.label) {
      entity.label.heightReference = Cesium.HeightReference.CLAMP_TO_GROUND
    }
  }

  viewer.dataSources.add(dataSource)
  return dataSource
}

/**
 * 将 GeoJSON 渲染为 Leaflet 图层
 * @param {Object} map Leaflet Map 实例
 * @param {Object} rawGeojson GeoJSON 数据 (经纬度)
 * @param {String} color 渲染颜色
 * @param {Function} onFeatureClick 要素点击回调
 * @param {String} renderMode 渲染模式: default | multicolor | outline
 * @param {Number} fillOpacity 面填充透明度（0-1），为空时按渲染模式取默认值
 * @returns {Object} { layerGroup, bounds }
 */
export function renderGeoJsonToLeaflet(map, rawGeojson, color = '#3b82f6', onFeatureClick = null, renderMode = SHP_RENDER_MODES.DEFAULT, fillOpacity = null) {
  const geojson = ensureWgs84GeoJson(rawGeojson)
  if (!map || !geojson || !geojson.features) return { layerGroup: null, bounds: null }

  const isOutlineOnly = renderMode === SHP_RENDER_MODES.OUTLINE
  const isMultiColor = renderMode === SHP_RENDER_MODES.MULTICOLOR
  const fillAlpha = resolveFillOpacity(renderMode, fillOpacity)

  // 预先建立「要素 -> 序号」映射，供分类配色按顺序取色
  const featureIndexMap = new Map()
  geojson.features.forEach((feature, featureIndex) => featureIndexMap.set(feature, featureIndex))

  const resolveColor = (feature) => {
    return getFeatureRenderColor(color, featureIndexMap.get(feature) || 0, renderMode)
  }

  const layerGroup = L.geoJSON(geojson, {
    style: (feature) => {
      const featureColor = resolveColor(feature)
      const geomType = feature && feature.geometry ? feature.geometry.type : ''
      // 点要素不参与描边/填充模式，保持白边实心圆点
      if (geomType === 'Point' || geomType === 'MultiPoint') {
        return {
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillColor: featureColor,
          fillOpacity: 0.9
        }
      }
      if (isOutlineOnly) {
        return {
          color: featureColor,
          weight: 3,
          opacity: 1,
          fillColor: featureColor,
          fillOpacity: fillAlpha
        }
      }
      if (isMultiColor) {
        return {
          color: darkenHexColor(featureColor, 0.35),
          weight: 2,
          opacity: 1,
          fillColor: featureColor,
          fillOpacity: fillAlpha
        }
      }
      return {
        color: featureColor,
        weight: 3,
        opacity: 0.9,
        fillColor: featureColor,
        fillOpacity: fillAlpha
      }
    },
    pointToLayer: (feature, latlng) => {
      return L.circleMarker(latlng, {
        radius: 6,
        fillColor: resolveColor(feature),
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9
      })
    },
    onEachFeature: (feature, layer) => {
      layer.on('click', (e) => {
        if (e && e.originalEvent) {
          L.DomEvent.stopPropagation(e)
        }
        if (onFeatureClick) {
          onFeatureClick(feature, layer, e)
        }
      })
    }
  })

  layerGroup.addTo(map)
  let bounds = null
  try {
    bounds = layerGroup.getBounds()
  } catch (_) {}

  return { layerGroup, bounds }
}

/**
 * 在 Leaflet 地图上聚焦并高亮闪烁 Feature 3 次
 */
export function flashFeatureLeaflet(map, feature, highlightColor = '#ff0055') {
  if (!map || !feature || !feature.geometry) return

  const info = getFeatureCenterAndBounds(feature)
  if (!info) return

  const [lng, lat] = info.center
  const currentZoom = map.getZoom ? map.getZoom() : 15
  map.setView([lat, lng], Math.max(currentZoom, 16))

  const highlightLayer = L.geoJSON(feature, {
    style: () => ({
      color: highlightColor,
      weight: 5,
      opacity: 1,
      fillColor: highlightColor,
      fillOpacity: 0.55
    }),
    pointToLayer: (feat, latlng) => {
      return L.circleMarker(latlng, {
        radius: 12,
        fillColor: highlightColor,
        color: '#ffffff',
        weight: 3,
        opacity: 1,
        fillOpacity: 0.9
      })
    }
  }).addTo(map)

  let count = 0
  const interval = setInterval(() => {
    count++
    const visible = count % 2 === 1
    if (visible) {
      if (!map.hasLayer(highlightLayer)) map.addLayer(highlightLayer)
    } else {
      if (map.hasLayer(highlightLayer)) map.removeLayer(highlightLayer)
    }
    if (count >= 6) {
      clearInterval(interval)
      if (map.hasLayer(highlightLayer)) map.removeLayer(highlightLayer)
    }
  }, 280)
}

/**
 * 在 Leaflet 地图上生成属性文字标注
 */
export function renderGeoJsonLabelsLeaflet(map, geojson, fieldName, labelColor = '#1e293b') {
  if (!map || !geojson || !geojson.features || !fieldName) return []

  const labelMarkers = []

  geojson.features.forEach(feature => {
    const val = feature.properties ? feature.properties[fieldName] : null
    if (val === undefined || val === null || String(val).trim() === '') return

    const info = getFeatureCenterAndBounds(feature)
    if (!info) return

    const [lng, lat] = info.center
    const labelHtml = `<div class="leaflet-shp-label" style="background: rgba(255, 255, 255, 0.92); color: ${labelColor}; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; border: 1px solid rgba(0,0,0,0.25); box-shadow: 0 2px 4px rgba(0,0,0,0.2); white-space: nowrap; pointer-events: none;">${val}</div>`

    const icon = L.divIcon({
      className: 'leaflet-label-wrapper',
      html: labelHtml,
      iconAnchor: [12, 12]
    })

    const marker = L.marker([lat, lng], { icon, interactive: false }).addTo(map)
    labelMarkers.push(marker)
  })

  return labelMarkers
}

/**
 * 清除 Leaflet 地图上的属性文字标注
 */
export function clearGeoJsonLabelsLeaflet(map, labelMarkers = []) {
  if (!map || !Array.isArray(labelMarkers)) return
  labelMarkers.forEach(m => {
    if (map.hasLayer(m)) map.removeLayer(m)
  })
}
