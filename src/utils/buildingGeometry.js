/**
 * 3D 建筑轮廓编辑几何工具函数（EPSG:4326 经纬度坐标系）
 * 全部采用局部平面等距缩放（cos(lat)），确保在成都等中纬度地区绘制的矩形严格呈 90° 正交且面积准确。
 */

const EARTH_RADIUS_M = 6378137
const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

export const BUILDING_MIN_AREA_SQM = 4
export const BUILDING_MAX_AREA_SQM = 500000

function getLocalScale(refLatDeg) {
  const latRad = refLatDeg * DEG_TO_RAD
  return {
    mPerLng: Math.cos(latRad) * EARTH_RADIUS_M * DEG_TO_RAD,
    mPerLat: EARTH_RADIUS_M * DEG_TO_RAD
  }
}

function toLocalMeters(pt, originLng, originLat, scale) {
  return [
    (pt[0] - originLng) * scale.mPerLng,
    (pt[1] - originLat) * scale.mPerLat
  ]
}

function fromLocalMeters(xy, originLng, originLat, scale) {
  return [
    originLng + xy[0] / scale.mPerLng,
    originLat + xy[1] / scale.mPerLat
  ]
}

/**
 * 根据 3 个点构造定向矩形（开放顶点数组，长度 4）：
 *   p1 -> p2 确定第一条边的方向与长度；
 *   p3 在垂直于 p1->p2 方向上的投影距离确定矩形宽度。
 */
export function buildOrientedRectRing(p1, p2, p3) {
  if (!p1 || !p2 || !p3) return []
  const originLng = p1[0]
  const originLat = p1[1]
  const scale = getLocalScale(originLat)

  const a = [0, 0]
  const b = toLocalMeters(p2, originLng, originLat, scale)
  const c = toLocalMeters(p3, originLng, originLat, scale)

  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = Math.hypot(dx, dy)
  if (len < 0.2) return []

  // 左手法线单位向量
  const nx = -dy / len
  const ny = dx / len
  const widthProj = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny
  if (Math.abs(widthProj) < 0.2) return []

  const wx = nx * widthProj
  const wy = ny * widthProj

  const p4xy = [a[0] + wx, a[1] + wy]
  const p3xy = [b[0] + wx, b[1] + wy]

  const ring = [
    [originLng, originLat],
    [p2[0], p2[1]],
    fromLocalMeters(p3xy, originLng, originLat, scale),
    fromLocalMeters(p4xy, originLng, originLat, scale)
  ]

  // 统一逆时针方向，保持 GeoJSON RFC 7946 外环规范
  if (signedAreaLocal(ring, originLng, originLat, scale) < 0) {
    ring.reverse()
  }
  return ring
}

function signedAreaLocal(ring, originLng, originLat, scale) {
  if (!ring || ring.length < 3) return 0
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const p1 = toLocalMeters(ring[i], originLng, originLat, scale)
    const p2 = toLocalMeters(ring[(i + 1) % ring.length], originLng, originLat, scale)
    sum += p1[0] * p2[1] - p2[0] * p1[1]
  }
  return sum * 0.5
}

/**
 * 计算开放顶点环的面积（平方米）
 */
export function computeRingAreaSqm(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return 0
  const originLng = ring[0][0]
  const originLat = ring[0][1]
  const scale = getLocalScale(originLat)
  return Math.abs(signedAreaLocal(ring, originLng, originLat, scale))
}

function cross(o, a, b) {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
}

function onSegment(a, b, p) {
  const eps = 1e-11
  return (
    Math.min(a[0], b[0]) - eps <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) + eps &&
    Math.min(a[1], b[1]) - eps <= p[1] &&
    p[1] <= Math.max(a[1], b[1]) + eps
  )
}

function segmentsProperlyIntersect(a, b, c, d) {
  const eps = 1e-12
  const d1 = cross(a, b, c)
  const d2 = cross(a, b, d)
  const d3 = cross(c, d, a)
  const d4 = cross(c, d, b)

  if (
    ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) &&
    ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))
  ) {
    return true
  }
  if (Math.abs(d1) <= eps && onSegment(a, b, c)) return true
  if (Math.abs(d2) <= eps && onSegment(a, b, d)) return true
  if (Math.abs(d3) <= eps && onSegment(c, d, a)) return true
  if (Math.abs(d4) <= eps && onSegment(c, d, b)) return true
  return false
}

/**
 * 检测简单多边形外环是否存在自相交
 */
export function hasSelfIntersection(ring) {
  if (!Array.isArray(ring) || ring.length < 4) return false
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    for (let j = i + 1; j < n; j++) {
      // 跳过同一条边和相邻边（共享端点）
      if (i === j) continue
      if ((i + 1) % n === j || (j + 1) % n === i) continue
      const c = ring[j]
      const d = ring[(j + 1) % n]
      if (segmentsProperlyIntersect(a, b, c, d)) {
        return true
      }
    }
  }
  return false
}

function stripClosingPoint(coords) {
  if (!Array.isArray(coords) || coords.length === 0) return []
  const cleaned = coords.map((pt) => [Number(pt[0]), Number(pt[1])])
  if (cleaned.length >= 2) {
    const first = cleaned[0]
    const last = cleaned[cleaned.length - 1]
    if (Math.abs(first[0] - last[0]) < 1e-10 && Math.abs(first[1] - last[1]) < 1e-10) {
      cleaned.pop()
    }
  }
  return cleaned
}

/**
 * 解析 GeoJSON（JSON 字符串 / Feature / Polygon / MultiPolygon），
 * 提取主多边形外环（开放顶点数组）以及保留的孔洞/其余子多边形。
 */
export function extractEditableRing(rawGeoJson) {
  if (!rawGeoJson) return { ring: [], innerRings: [], extraPolygons: [] }
  const parsed = typeof rawGeoJson === 'string' ? JSON.parse(rawGeoJson) : rawGeoJson
  const geom = parsed && parsed.type === 'Feature' ? parsed.geometry : parsed
  if (!geom || !geom.type || !Array.isArray(geom.coordinates)) {
    return { ring: [], innerRings: [], extraPolygons: [] }
  }

  if (geom.type === 'Polygon') {
    const rings = geom.coordinates
    return {
      ring: stripClosingPoint(rings[0] || []),
      innerRings: rings.slice(1).map((r) => r.map((pt) => [Number(pt[0]), Number(pt[1])])),
      extraPolygons: []
    }
  }

  if (geom.type === 'MultiPolygon') {
    const polys = geom.coordinates
    if (!polys.length) return { ring: [], innerRings: [], extraPolygons: [] }
    // 选择面积最大的子多边形作为主编辑环
    let bestIdx = 0
    let bestArea = -1
    polys.forEach((poly, idx) => {
      const openRing = stripClosingPoint(poly && poly[0])
      const area = computeRingAreaSqm(openRing)
      if (area > bestArea) {
        bestArea = area
        bestIdx = idx
      }
    })
    const primary = polys[bestIdx] || []
    const extraPolygons = polys
      .filter((_, idx) => idx !== bestIdx)
      .map((poly) => poly.map((r) => r.map((pt) => [Number(pt[0]), Number(pt[1])])))
    return {
      ring: stripClosingPoint(primary[0] || []),
      innerRings: primary.slice(1).map((r) => r.map((pt) => [Number(pt[0]), Number(pt[1])])),
      extraPolygons
    }
  }

  return { ring: [], innerRings: [], extraPolygons: [] }
}

/**
 * 将开放顶点数组闭合为标准 GeoJSON Polygon / MultiPolygon
 */
export function buildGeoJsonFromRing(ring, innerRings = [], extraPolygons = []) {
  if (!Array.isArray(ring) || ring.length < 3) return null
  const closed = ring.map((pt) => [Number(pt[0]), Number(pt[1])])
  closed.push([closed[0][0], closed[0][1]])
  const primaryPoly = [closed, ...innerRings]

  if (extraPolygons && extraPolygons.length > 0) {
    return {
      type: 'MultiPolygon',
      coordinates: [primaryPoly, ...extraPolygons]
    }
  }
  return {
    type: 'Polygon',
    coordinates: primaryPoly
  }
}

/**
 * 整体平移顶点环
 */
export function translateRing(ring, dLng, dLat) {
  return ring.map((pt) => [pt[0] + dLng, pt[1] + dLat])
}

/**
 * 整体平移 MultiPolygon / 内环集合
 */
export function translateExtraRings(innerRings = [], extraPolygons = [], dLng, dLat) {
  return {
    innerRings: innerRings.map((r) => r.map((pt) => [pt[0] + dLng, pt[1] + dLat])),
    extraPolygons: extraPolygons.map((poly) =>
      poly.map((r) => r.map((pt) => [pt[0] + dLng, pt[1] + dLat]))
    )
  }
}

/**
 * 计算开放顶点环每条边的中点（用于拖拽插点）
 */
export function computeRingMidpoints(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return []
  const out = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    out.push({
      lng: (a[0] + b[0]) * 0.5,
      lat: (a[1] + b[1]) * 0.5,
      insertAfterIndex: i
    })
  }
  return out
}

/**
 * 估算两点间的地面距离（米）
 */
export function distanceMeters(a, b) {
  if (!a || !b) return 0
  const scale = getLocalScale((a[1] + b[1]) * 0.5)
  return Math.hypot((b[0] - a[0]) * scale.mPerLng, (b[1] - a[1]) * scale.mPerLat)
}

/**
 * 计算环的包围盒中心
 */
export function computeRingCentroid(ring) {
  if (!Array.isArray(ring) || ring.length === 0) return null
  let sumLng = 0
  let sumLat = 0
  ring.forEach((p) => {
    sumLng += p[0]
    sumLat += p[1]
  })
  return [sumLng / ring.length, sumLat / ring.length]
}

export { RAD_TO_DEG }
