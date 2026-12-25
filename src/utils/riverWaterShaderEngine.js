/**
 * ShaderCity — Toomap 全图清新动态水体 WebGL2 Shader 引擎
 *
 * 完整移植自 D:\FrontendPros\LocalPros\Pros\MapLibreGL\1224_TooMap_River_Shader\river_shader.html：
 *   1. PBF 单瓦片水系面 (GU5N3Y) 与中心线/锚点 (GU5N3Y/label) 局部坐标解析与 earcut 三角剖分
 *   2. 中心线去重、拓扑缝合、区域流域参考方向 + 多轴方向记忆矫正与切向平滑
 *   3. 精确欧氏距离变换 (EDT)、四连通域河湖分类、语义锚点投票、4px 近水膨胀隔离
 *   4. 动态视口 256×256 RGBA8 Flow Map 烘焙与 WebGL2 双相位循环平流渲染自定义图层
 */
import earcut from 'three/src/extras/lib/earcut.js'

// =====================================================================
// 1. 常量与水色预设
// =====================================================================
export const DEFAULT_CENTER = [104.089966, 30.642638] // 成都望江楼 / 锦江
export const DEFAULT_ZOOM = 15.5
export const MAP_MIN_ZOOM = 3
export const MAP_MAX_ZOOM = 21
export const SOURCE_MIN_ZOOM = 3
export const SOURCE_MAX_ZOOM = 15
export const SHADER_MIN_ZOOM = 14 // zoom >= 14 启用动态水体 Shader，以下由原生静态水系无缝承接
export const MAX_VIEWPORT_TILES = 64

// 全局波纹坐标锚点（z=15 瓦片单位）：确保平移和跨缩放层级时波纹绝不跳变
export const ANCHOR_Z15_X = 25858
export const ANCHOR_Z15_Y = 13452

export const FLOW_TEX_SIZE = 256
export const MAX_CACHED_TILES = 160

export const STATIC_WATER_LAYER_ID = '3WSH9Q/GU5N3Y/PF1YAW'
export const CUSTOM_RIVER_LAYER_ID = 'river-water-shader'

// 清新水色预设
export const WATER_PALETTES = {
  freshBlue: {
    deep: [0.51, 0.72, 0.91],    // #82B8E8 贴合 Toomap 浅蓝基调
    shallow: [0.69, 0.86, 0.97], // #B0DBF7 清透浅水
    crest: [0.87, 0.95, 1.00]    // #DEF2FF 柔和亮纹
  },
  jadeCyan: {
    deep: [0.34, 0.71, 0.76],    // #57B5C2 清润青绿
    shallow: [0.56, 0.85, 0.87], // #8FD9DE 浅滩玉青
    crest: [0.85, 0.97, 0.98]    // #D9F7FA 清亮涟漪
  },
  clearSky: {
    deep: [0.38, 0.65, 0.90],    // #61A6E6 晴空湛蓝
    shallow: [0.60, 0.82, 0.97], // #99D1F7 明亮天蓝
    crest: [0.90, 0.96, 1.00]    // #E6F5FF 晶莹波脊
  }
}

// 蓝调夜景匹配水色预设（与 apply3dSceneTheme 夜景模式协调）
export const WATER_PALETTES_NIGHT = {
  freshBlue: {
    deep: [0.04, 0.12, 0.24],
    shallow: [0.09, 0.23, 0.39],
    crest: [0.25, 0.54, 0.78]
  },
  jadeCyan: {
    deep: [0.03, 0.14, 0.19],
    shallow: [0.07, 0.26, 0.32],
    crest: [0.20, 0.56, 0.62]
  },
  clearSky: {
    deep: [0.04, 0.11, 0.26],
    shallow: [0.10, 0.24, 0.45],
    crest: [0.30, 0.58, 0.86]
  }
}

export const DEFAULT_SHADER_PARAMS = {
  enabled: true,
  active: true,
  theme: 'day',
  paused: false,
  reverseFlow: false,
  showFlowDebug: false,
  preset: 'freshBlue',
  speed: 1.0,
  scale: 1.0,
  specular: 0.85,
  flowStrength: 1.0,
  opacity: 1.0
}

// =====================================================================
// 2. 地理坐标工具
// =====================================================================
export function lngLatToTile(lng, lat, z) {
  const n = Math.pow(2, z)
  const x = Math.floor(((lng + 180.0) / 360.0) * n)
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat))
  const latRad = (clampedLat * Math.PI) / 180.0
  const y = Math.floor(((1.0 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2.0) * n)
  return {
    x: Math.max(0, Math.min(n - 1, x)),
    y: Math.max(0, Math.min(n - 1, y))
  }
}

export function tileToBoundingBox(z, x, y) {
  const n = Math.pow(2, z)
  const minLon = (x / n) * 360 - 180
  const maxLon = ((x + 1) / n) * 360 - 180
  const minLat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n))) * (180 / Math.PI)
  const maxLat = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * (180 / Math.PI)
  return [minLon, minLat, maxLon, maxLat]
}

// 视口窗口局部坐标 [u, v] -> 经纬度 [lon, lat]
export function winUvToLngLat(u, v, win) {
  const mx = win.originX + u * win.tileScale
  const my = win.originY + v * win.tileScale
  const lon = mx * 360 - 180
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * (180 / Math.PI)
  return [lon, lat]
}

// =====================================================================
// 3. PBF 单瓦片水系面 (GU5N3Y) 与中心线 (GU5N3Y/label) 局部坐标解析
// =====================================================================
function ringSignedArea(ring) {
  let sum = 0
  for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
    const p1 = ring[i]
    const p2 = ring[j]
    sum += (p2.x - p1.x) * (p1.y + p2.y)
  }
  return sum
}

function classifyRings(rings) {
  const len = rings.length
  if (len <= 1) return [rings]

  const polygons = []
  let polygon
  let ccw

  for (let i = 0; i < len; i++) {
    const area = ringSignedArea(rings[i])
    if (area === 0) continue
    if (ccw === undefined) ccw = area < 0

    if (ccw === (area < 0)) {
      if (polygon) polygons.push(polygon)
      polygon = [rings[i]]
    } else if (polygon) {
      polygon.push(rings[i])
    }
  }
  if (polygon) polygons.push(polygon)
  return polygons
}

const LAKE_NAME_RE = /[湖池塘泊湾潭]|水库/
const RIVER_NAME_RE = /[江河溪沟渠堰港涌]/
// 实测 toomapVectorMapStyle 与东湖瓦片：湖泊注记位于 _label_class {1,3,4}，河流位于 {0,2,5}
const LAKE_LABEL_CLASSES = new Set([1, 3, 4])
const RIVER_LABEL_CLASSES = new Set([0, 2, 5])

function extractLocalLabelDataFromTile(tile) {
  const labelLayer = tile.layers['GU5N3Y/label']
  if (!labelLayer) return { rawLines: [], waterAnchors: [] }

  const extent = labelLayer.extent || 4096
  const invExtent = 1.0 / extent
  const rawLines = []
  const waterAnchors = []

  for (let i = 0; i < labelLayer.length; i++) {
    const feature = labelLayer.feature(i)
    const props = feature.properties || {}
    const name = String(props._name || '')
    const lc = props._label_class

    const isLake = LAKE_NAME_RE.test(name) || LAKE_LABEL_CLASSES.has(lc)
    const isRiver = !isLake && (RIVER_NAME_RE.test(name) || RIVER_LABEL_CLASSES.has(lc))

    if (feature.type === 1 && (isLake || isRiver)) {
      const geom = feature.loadGeometry()
      for (let r = 0; r < geom.length; r++) {
        for (let k = 0; k < geom[r].length; k++) {
          waterAnchors.push({
            u: geom[r][k].x * invExtent,
            v: geom[r][k].y * invExtent,
            kind: isLake ? 'lake' : 'river',
            name
          })
        }
      }
      continue
    }

    if (feature.type !== 2) continue

    const geom = feature.loadGeometry()
    for (let r = 0; r < geom.length; r++) {
      const ring = geom[r]
      if (ring.length < 2) continue

      const pts = new Array(ring.length)
      let totalLen = 0
      for (let k = 0; k < ring.length; k++) {
        const u = ring[k].x * invExtent
        const v = ring[k].y * invExtent
        pts[k] = [u, v]
        if (k > 0) {
          totalLen += Math.hypot(u - pts[k - 1][0], v - pts[k - 1][1])
        }
      }

      if (isLake || isRiver) {
        const sampleCount = Math.min(6, pts.length)
        const kind = isLake ? 'lake' : 'river'
        for (let s = 0; s < sampleCount; s++) {
          const idx = sampleCount === 1
            ? 0
            : Math.round((s * (pts.length - 1)) / (sampleCount - 1))
          waterAnchors.push({
            u: pts[idx][0],
            v: pts[idx][1],
            kind,
            name
          })
        }
      }

      if (!isLake && totalLen >= 0.015) {
        rawLines.push({ name, pts })
      }
    }
  }

  return { rawLines, waterAnchors }
}

function extractLocalFlowLinesFromTile(tile) {
  const flowLayer = tile.layers['river_flow']
  if (!flowLayer) return []
  const extent = flowLayer.extent || 4096
  const invExtent = 1.0 / extent
  const flowLines = []

  for (let i = 0; i < flowLayer.length; i++) {
    const feature = flowLayer.feature(i)
    if (feature.type !== 2) continue
    const props = feature.properties || {}
    const name = String(props.name || props._name || '').trim()
    const geom = feature.loadGeometry()
    for (let r = 0; r < geom.length; r++) {
      const ring = geom[r]
      if (ring.length < 2) continue
      const pts = new Array(ring.length)
      for (let k = 0; k < ring.length; k++) {
        pts[k] = [ring[k].x * invExtent, ring[k].y * invExtent]
      }
      flowLines.push({ name, pts })
    }
  }
  return flowLines
}

/**
 * 将单张 PBF 解析为瓦片局部 [0, 1] 坐标的三角网、河流中心线、河湖语义锚点与 river_flow 参考线
 */
export function parseTileLocalWaterData(arrayBuffer) {
  if (!arrayBuffer || arrayBuffer.byteLength === 0) {
    return {
      vertices: new Float32Array(0),
      polygonCount: 0,
      triangleCount: 0,
      rawLines: [],
      waterAnchors: [],
      flowLines: []
    }
  }

  const lib = window.VectorTileLib
  if (!lib || !lib.VectorTile || !lib.Pbf) {
    throw new Error('VectorTileLib 未加载，无法解码 PBF 河流面')
  }

  const tile = new lib.VectorTile(new lib.Pbf(new Uint8Array(arrayBuffer)))
  const { rawLines, waterAnchors } = extractLocalLabelDataFromTile(tile)
  const flowLines = extractLocalFlowLinesFromTile(tile)
  const waterLayer = tile.layers['GU5N3Y']
  if (!waterLayer) {
    return {
      vertices: new Float32Array(0),
      polygonCount: 0,
      triangleCount: 0,
      rawLines,
      waterAnchors,
      flowLines
    }
  }

  const extent = waterLayer.extent || 4096
  const invExtent = 1.0 / extent
  const triangleCoords = []
  let polygonCount = 0

  for (let i = 0; i < waterLayer.length; i++) {
    const feature = waterLayer.feature(i)
    if (feature.type !== 3 || feature.properties._symbol !== 1) continue

    const rings = feature.loadGeometry()
    const polygons = classifyRings(rings)

    for (const poly of polygons) {
      if (!poly.length) continue

      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (const pt of poly[0]) {
        if (pt.x < minX) minX = pt.x
        if (pt.x > maxX) maxX = pt.x
        if (pt.y < minY) minY = pt.y
        if (pt.y > maxY) maxY = pt.y
      }
      if (maxX < 0 || minX > extent || maxY < 0 || minY > extent) {
        continue
      }

      const flatCoords = []
      const holeIndices = []

      for (let r = 0; r < poly.length; r++) {
        const ring = poly[r]
        let ringLen = ring.length
        if (ringLen > 1 && ring[0].x === ring[ringLen - 1].x && ring[0].y === ring[ringLen - 1].y) {
          ringLen -= 1
        }
        if (ringLen < 3) continue

        if (r > 0) {
          holeIndices.push(flatCoords.length / 2)
        }
        for (let k = 0; k < ringLen; k++) {
          flatCoords.push(ring[k].x * invExtent, ring[k].y * invExtent)
        }
      }

      if (flatCoords.length < 6) continue

      const indices = earcut(flatCoords, holeIndices.length ? holeIndices : null, 2)
      for (let t = 0; t < indices.length; t++) {
        const idx = indices[t] * 2
        triangleCoords.push(flatCoords[idx], flatCoords[idx + 1])
      }
      polygonCount++
    }
  }

  const vertices = new Float32Array(triangleCoords)
  return {
    vertices,
    polygonCount,
    triangleCount: vertices.length / 6,
    rawLines,
    waterAnchors,
    flowLines
  }
}

// =====================================================================
// 4. 中心线去重、拓扑缝合、方向矫正与视口 Flow Map + EDT 烘焙
// =====================================================================
// 四川四大水系宏观排水方向锚点（Web Mercator: +x 向东, +y 向南），IDW 插值
const REGIONAL_FLOW_ANCHORS = [
  { lon: 104.07, lat: 30.67, dir: [0.25, 0.97] },  // 成都平原：北偏西 -> 南偏东（兜底，避免东岸西南支流翻面）
  { lon: 105.00, lat: 28.85, dir: [0.88, -0.47] }, // 宜宾-泸州长江段：西南 -> 东北
  { lon: 107.30, lat: 31.10, dir: [-0.55, 0.84] }, // 达州-渠江流域：东北 -> 西南
  { lon: 101.72, lat: 26.58, dir: [0.86, 0.51] }   // 攀枝花金沙江：西北偏西 -> 东南偏东
]

function getRegionalFlowRefDir(lon, lat) {
  let sx = 0
  let sy = 0
  for (let i = 0; i < REGIONAL_FLOW_ANCHORS.length; i++) {
    const a = REGIONAL_FLOW_ANCHORS[i]
    const dlon = lon - a.lon
    const dlat = lat - a.lat
    const d2 = dlon * dlon + dlat * dlat
    if (d2 < 1e-6) {
      return a.dir
    }
    const w = 1.0 / d2
    sx += a.dir[0] * w
    sy += a.dir[1] * w
  }
  const mag = Math.hypot(sx, sy)
  return mag > 1e-6 ? [sx / mag, sy / mag] : [0.65, 0.76]
}

const MAX_DIR_CACHE_BUCKETS = 512
const PARALLEL_DOT_THRESHOLD = 0.75
const FLOW_REF_MAX_MATCH_DIST = 0.12 // 约 120 m（z=15 瓦片单位）

function buildFlowRefSegments(allFlowLines) {
  const segs = []
  if (!allFlowLines || allFlowLines.length === 0) return segs
  for (let i = 0; i < allFlowLines.length; i++) {
    const ln = allFlowLines[i]
    const pts = ln.pts
    if (!pts || pts.length < 2) continue
    const name = ln.name || ''
    for (let k = 0; k < pts.length - 1; k++) {
      const ax = pts[k][0]
      const ay = pts[k][1]
      const bx = pts[k + 1][0]
      const by = pts[k + 1][1]
      const dx = bx - ax
      const dy = by - ay
      const len = Math.hypot(dx, dy)
      if (len < 1e-5) continue
      segs.push({
        ax,
        ay,
        bx,
        by,
        tx: dx / len,
        ty: dy / len,
        len,
        name
      })
    }
  }
  return segs
}

function distToSegment(px, py, seg) {
  const dx = seg.bx - seg.ax
  const dy = seg.by - seg.ay
  const len2 = dx * dx + dy * dy
  if (len2 < 1e-12) return Math.hypot(px - seg.ax, py - seg.ay)
  let t = ((px - seg.ax) * dx + (py - seg.ay) * dy) / len2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  const cx = seg.ax + t * dx
  const cy = seg.ay + t * dy
  return Math.hypot(px - cx, py - cy)
}

/**
 * 创建会话级河名方向记忆缓存（随组件实例销毁，避免跨路由残留状态）
 */
export function createRiverDirCache() {
  return new Map()
}

export function buildCorrectedCenterlines(allRawLines, win, dirCache, allFlowLines = []) {
  const seen = new Set()
  const chains = []

  for (const item of allRawLines) {
    const pts = item.pts
    if (!pts || pts.length < 2) continue
    const a = pts[0]
    const b = pts[pts.length - 1]
    const k1 = `${item.name}|${a[0].toFixed(3)},${a[1].toFixed(3)}|${b[0].toFixed(3)},${b[1].toFixed(3)}|${pts.length}`
    const k2 = `${item.name}|${b[0].toFixed(3)},${b[1].toFixed(3)}|${a[0].toFixed(3)},${a[1].toFixed(3)}|${pts.length}`
    if (seen.has(k1) || seen.has(k2)) continue
    seen.add(k1)
    chains.push({ name: item.name, pts: pts.slice() })
  }

  const dist = (p1, p2) => Math.hypot(p1[0] - p2[0], p1[1] - p2[1])
  const EPS = 0.015
  let merged = true
  while (merged) {
    merged = false
    outer: for (let i = 0; i < chains.length; i++) {
      for (let j = i + 1; j < chains.length; j++) {
        if (chains[i].name !== chains[j].name) continue
        const A = chains[i].pts
        const B = chains[j].pts
        const a0 = A[0]
        const a1 = A[A.length - 1]
        const b0 = B[0]
        const b1 = B[B.length - 1]

        if (dist(a1, b0) < EPS) {
          chains[i].pts = A.concat(B.slice(1))
          chains.splice(j, 1)
          merged = true
          break outer
        }
        if (dist(a1, b1) < EPS) {
          chains[i].pts = A.concat(B.slice(0, -1).reverse())
          chains.splice(j, 1)
          merged = true
          break outer
        }
        if (dist(a0, b1) < EPS) {
          chains[i].pts = B.concat(A.slice(1))
          chains.splice(j, 1)
          merged = true
          break outer
        }
        if (dist(a0, b0) < EPS) {
          chains[i].pts = B.slice(1).reverse().concat(A)
          chains.splice(j, 1)
          merged = true
          break outer
        }
      }
    }
  }

  // 优先使用 PBF 内嵌 river_flow 真实上游->下游切线投票定正负号；未命中时回退区域 IDW + 平行门控缓存
  const flowSegs = buildFlowRefSegments(allFlowLines)
  const zoomScale = win ? Math.pow(2, win.z - 15) : 1
  const maxMatchDist = FLOW_REF_MAX_MATCH_DIST * zoomScale
  const crossNameMaxDist = 0.06 * zoomScale

  for (const chain of chains) {
    const pts = chain.pts
    const segCount = pts.length - 1
    if (segCount <= 0) continue

    if (flowSegs.length > 0) {
      const sampleCount = Math.min(9, segCount)
      let score = 0
      let sameNameMatches = 0
      let crossNameMatches = 0

      for (let s = 0; s < sampleCount; s++) {
        const k = sampleCount === 1
          ? Math.floor(segCount * 0.5)
          : Math.round((s * (segCount - 1)) / (sampleCount - 1))
        const ax = pts[k][0]
        const ay = pts[k][1]
        const bx = pts[k + 1][0]
        const by = pts[k + 1][1]
        const sdx = bx - ax
        const sdy = by - ay
        const slen = Math.hypot(sdx, sdy)
        if (slen < 1e-6) continue
        const tx = sdx / slen
        const ty = sdy / slen
        const mx = (ax + bx) * 0.5
        const my = (ay + by) * 0.5

        let bestSeg = null
        let bestDist = Infinity
        let bestEffDist = Infinity
        let bestSameName = false
        for (let j = 0; j < flowSegs.length; j++) {
          const fseg = flowSegs[j]
          const d = distToSegment(mx, my, fseg)
          if (d > maxMatchDist) continue
          const isSameName = Boolean(chain.name && fseg.name && chain.name === fseg.name)
          const effD = isSameName ? d * 0.5 : d
          if (effD < bestEffDist) {
            bestEffDist = effD
            bestDist = d
            bestSeg = fseg
            bestSameName = isSameName
          }
        }

        if (bestSeg) {
          const dot = tx * bestSeg.tx + ty * bestSeg.ty
          // 异名支流在汇入口处常与干流近乎垂直，须严格限制距离与共线度，避免误翻整条支流
          if (!bestSameName && (bestDist > crossNameMaxDist || Math.abs(dot) < 0.45)) {
            continue
          }
          const weight = (bestSameName ? 2.0 : 1.0) / (bestDist + 0.01)
          score += weight * dot
          if (bestSameName) {
            sameNameMatches++
          } else {
            crossNameMatches++
          }
        }
      }

      const acceptedMatch =
        sameNameMatches > 0 ||
        (crossNameMatches >= 2 && crossNameMatches / sampleCount >= 0.3)
      if (acceptedMatch && Math.abs(score) > 1e-3) {
        if (score < 0) {
          chain.pts.reverse()
        }
        chain.dirSource = 'river_flow'
        continue
      }
    }

    const start = chain.pts[0]
    const end = chain.pts[chain.pts.length - 1]
    const midU = (start[0] + end[0]) * 0.5
    const midV = (start[1] + end[1]) * 0.5
    let netX = end[0] - start[0]
    let netY = end[1] - start[1]
    const mag = Math.hypot(netX, netY)
    if (mag <= 1e-6) continue

    let ux = netX / mag
    let uy = netY / mag

    const scale15 = win ? Math.pow(2, 15 - win.z) : 1
    const midTileX = win ? (win.minX + midU) * scale15 : midU
    const midTileY = win ? (win.minY + midV) * scale15 : midV
    const bucketKey = (dirCache && chain.name)
      ? `${chain.name}@${Math.floor(midTileX / 8)},${Math.floor(midTileY / 8)}`
      : ''

    let bucketDirs = bucketKey ? dirCache.get(bucketKey) : null
    let refDir = null
    let matchedParallel = false
    if (bucketDirs) {
      let bestAbsDot = 0
      for (let i = 0; i < bucketDirs.length; i++) {
        const cDir = bucketDirs[i]
        const absDot = Math.abs(ux * cDir[0] + uy * cDir[1])
        if (absDot >= PARALLEL_DOT_THRESHOLD && absDot > bestAbsDot) {
          bestAbsDot = absDot
          refDir = cDir
          matchedParallel = true
        }
      }
    }

    if (!refDir) {
      if (win) {
        const [lon, lat] = winUvToLngLat(midU, midV, win)
        refDir = getRegionalFlowRefDir(lon, lat)
      } else {
        refDir = [0.25, 0.97]
      }
    }

    if (netX * refDir[0] + netY * refDir[1] < 0) {
      chain.pts.reverse()
      netX = -netX
      netY = -netY
      ux = -ux
      uy = -uy
    }

    chain.dirSource = 'fallback'

    if (dirCache && bucketKey && mag > 0.05 && !matchedParallel) {
      if (!bucketDirs) {
        if (dirCache.size >= MAX_DIR_CACHE_BUCKETS) {
          const oldestKey = dirCache.keys().next().value
          dirCache.delete(oldestKey)
        }
        bucketDirs = []
        dirCache.set(bucketKey, bucketDirs)
      }
      if (bucketDirs.length < 4) {
        bucketDirs.push([ux, uy])
      }
    }
  }

  return chains
}

export function buildSmoothedSegments(chains) {
  const allSegs = []

  for (const chain of chains) {
    const pts = chain.pts
    const segCount = pts.length - 1
    if (segCount <= 0) continue

    let tx = new Float64Array(segCount)
    let ty = new Float64Array(segCount)
    const axArr = new Float64Array(segCount)
    const ayArr = new Float64Array(segCount)
    const dxArr = new Float64Array(segCount)
    const dyArr = new Float64Array(segCount)
    const invLen2Arr = new Float64Array(segCount)
    const valid = new Uint8Array(segCount)

    for (let k = 0; k < segCount; k++) {
      const ax = pts[k][0]
      const ay = pts[k][1]
      const dx = pts[k + 1][0] - ax
      const dy = pts[k + 1][1] - ay
      const len2 = dx * dx + dy * dy
      axArr[k] = ax
      ayArr[k] = ay
      dxArr[k] = dx
      dyArr[k] = dy
      if (len2 > 1e-10) {
        const invLen = 1.0 / Math.sqrt(len2)
        tx[k] = dx * invLen
        ty[k] = dy * invLen
        invLen2Arr[k] = 1.0 / len2
        valid[k] = 1
      }
    }

    for (let pass = 0; pass < 2; pass++) {
      const ntx = new Float64Array(segCount)
      const nty = new Float64Array(segCount)
      for (let k = 0; k < segCount; k++) {
        if (!valid[k]) continue
        let sx = tx[k] * 0.5
        let sy = ty[k] * 0.5
        if (k > 0 && valid[k - 1]) {
          sx += tx[k - 1] * 0.25
          sy += ty[k - 1] * 0.25
        }
        if (k + 1 < segCount && valid[k + 1]) {
          sx += tx[k + 1] * 0.25
          sy += ty[k + 1] * 0.25
        }
        const mag = Math.hypot(sx, sy)
        if (mag > 1e-6) {
          ntx[k] = sx / mag
          nty[k] = sy / mag
        } else {
          ntx[k] = tx[k]
          nty[k] = ty[k]
        }
      }
      tx = ntx
      ty = nty
    }

    for (let k = 0; k < segCount; k++) {
      if (!valid[k]) continue
      allSegs.push({
        ax: axArr[k],
        ay: ayArr[k],
        dx: dxArr[k],
        dy: dyArr[k],
        invLen2: invLen2Arr[k],
        tx: tx[k],
        ty: ty[k]
      })
    }
  }

  return allSegs
}

// Felzenszwalb-Huttenlocher 1D 抛物线下包络精确欧氏距离变换 (EDT)
function edt1d(f, n, out, v, z) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity

  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }

  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    const d = q - v[k]
    out[q] = d * d + f[v[k]]
  }
}

function computeEuclideanDistSq(mask, size, targetValue) {
  const INF = 1e9
  const total = size * size
  const tmp = new Float32Array(total)
  const distSq = new Float32Array(total)
  const f = new Float32Array(size)
  const out = new Float32Array(size)
  const v = new Int32Array(size)
  const z = new Float32Array(size + 1)

  for (let y = 0; y < size; y++) {
    const rowOff = y * size
    for (let x = 0; x < size; x++) {
      f[x] = mask[rowOff + x] === targetValue ? 0.0 : INF
    }
    edt1d(f, size, out, v, z)
    for (let x = 0; x < size; x++) {
      tmp[rowOff + x] = out[x]
    }
  }

  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      f[y] = tmp[y * size + x]
    }
    edt1d(f, size, out, v, z)
    for (let y = 0; y < size; y++) {
      distSq[y * size + x] = out[y]
    }
  }

  return distSq
}

function smoothstepJS(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function labelWaterComponents(waterMask, bankDistSq, size) {
  const total = size * size
  const compId = new Int32Array(total)
  const queue = new Int32Array(total)
  const components = [null]

  for (let start = 0; start < total; start++) {
    if (waterMask[start] !== 1 || compId[start] !== 0) continue

    const cid = components.length
    let head = 0
    let tail = 0
    queue[tail++] = start
    compId[start] = cid

    let areaPx = 0
    let perimPx = 0
    let maxBankDistSq = 0
    let touchesBorder = false

    while (head < tail) {
      const idx = queue[head++]
      const iy = (idx / size) | 0
      const ix = idx - iy * size

      areaPx++
      if (bankDistSq[idx] > maxBankDistSq) {
        maxBankDistSq = bankDistSq[idx]
      }
      if (ix === 0 || ix === size - 1 || iy === 0 || iy === size - 1) {
        touchesBorder = true
      }

      if (ix > 0) {
        const ni = idx - 1
        if (waterMask[ni] === 1) {
          if (compId[ni] === 0) {
            compId[ni] = cid
            queue[tail++] = ni
          }
        } else {
          perimPx++
        }
      } else {
        perimPx++
      }
      if (ix < size - 1) {
        const ni = idx + 1
        if (waterMask[ni] === 1) {
          if (compId[ni] === 0) {
            compId[ni] = cid
            queue[tail++] = ni
          }
        } else {
          perimPx++
        }
      } else {
        perimPx++
      }
      if (iy > 0) {
        const ni = idx - size
        if (waterMask[ni] === 1) {
          if (compId[ni] === 0) {
            compId[ni] = cid
            queue[tail++] = ni
          }
        } else {
          perimPx++
        }
      } else {
        perimPx++
      }
      if (iy < size - 1) {
        const ni = idx + size
        if (waterMask[ni] === 1) {
          if (compId[ni] === 0) {
            compId[ni] = cid
            queue[tail++] = ni
          }
        } else {
          perimPx++
        }
      } else {
        perimPx++
      }
    }

    components.push({
      id: cid,
      areaPx,
      perimPx,
      maxBankDistSq,
      touchesBorder,
      lakeVotes: 0,
      riverVotes: 0
    })
  }

  return { compId, components }
}

function classifyWaterComponents(compId, components, waterAnchors, size, win) {
  const uToPx = size / win.cols
  const vToPx = size / win.rows
  const pxToU = win.cols / size

  if (waterAnchors && waterAnchors.length > 0) {
    for (let i = 0; i < waterAnchors.length; i++) {
      const anchor = waterAnchors[i]
      const ax = Math.floor(anchor.u * uToPx)
      const ay = Math.floor(anchor.v * vToPx)
      if (ax < 0 || ax >= size || ay < 0 || ay >= size) continue

      let cid = compId[ay * size + ax]
      if (cid === 0) {
        let bestD2 = Infinity
        for (let dy = -5; dy <= 5; dy++) {
          const ny = ay + dy
          if (ny < 0 || ny >= size) continue
          for (let dx = -5; dx <= 5; dx++) {
            const nx = ax + dx
            if (nx < 0 || nx >= size) continue
            const cand = compId[ny * size + nx]
            if (cand > 0) {
              const d2 = dx * dx + dy * dy
              if (d2 < bestD2) {
                bestD2 = d2
                cid = cand
              }
            }
          }
        }
      }

      if (cid > 0 && components[cid]) {
        if (anchor.kind === 'lake') {
          components[cid].lakeVotes++
        } else if (anchor.kind === 'river') {
          components[cid].riverVotes++
        }
      }
    }
  }

  const compIsRiver = new Uint8Array(components.length)
  let lakeComponents = 0
  let riverComponents = 0

  for (let cid = 1; cid < components.length; cid++) {
    const c = components[cid]
    let isRiver = 1

    if (c.lakeVotes > 0 && c.riverVotes === 0) {
      isRiver = 0
    } else if (c.riverVotes > 0 && c.lakeVotes === 0) {
      isRiver = 1
    } else if (c.lakeVotes > 0 && c.riverVotes > 0) {
      isRiver = 1
    } else {
      const maxHalfWZ15 = Math.sqrt(c.maxBankDistSq) * pxToU * win.waveScale
      const compactness = c.perimPx > 0
        ? (4.0 * Math.PI * c.areaPx) / (c.perimPx * c.perimPx)
        : 0
      isRiver = (!c.touchesBorder || compactness > 0.28 || maxHalfWZ15 > 0.085) ? 0 : 1
    }

    compIsRiver[cid] = isRiver
    if (isRiver === 1) riverComponents++
    else lakeComponents++
  }

  return { compIsRiver, lakeComponents, riverComponents }
}

function propagateComponentsToDilation(compId, distToWaterSq, size) {
  const total = size * size
  const propagated = new Int32Array(compId)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0

  for (let i = 0; i < total; i++) {
    if (propagated[i] > 0) {
      queue[tail++] = i
    }
  }

  while (head < tail) {
    const idx = queue[head++]
    const cid = propagated[idx]
    const iy = (idx / size) | 0
    const ix = idx - iy * size

    if (ix > 0) {
      const ni = idx - 1
      if (propagated[ni] === 0 && distToWaterSq[ni] <= 16.0) {
        propagated[ni] = cid
        queue[tail++] = ni
      }
    }
    if (ix < size - 1) {
      const ni = idx + 1
      if (propagated[ni] === 0 && distToWaterSq[ni] <= 16.0) {
        propagated[ni] = cid
        queue[tail++] = ni
      }
    }
    if (iy > 0) {
      const ni = idx - size
      if (propagated[ni] === 0 && distToWaterSq[ni] <= 16.0) {
        propagated[ni] = cid
        queue[tail++] = ni
      }
    }
    if (iy < size - 1) {
      const ni = idx + size
      if (propagated[ni] === 0 && distToWaterSq[ni] <= 16.0) {
        propagated[ni] = cid
        queue[tail++] = ni
      }
    }
  }

  return propagated
}

/**
 * 烘焙当前视口滚动的 256×256 RGBA8 流场与距岸距离纹理（含河湖连通域隔离）
 */
export function bakeFlowAndBankTexture(tileEntries, smoothedSegments, waterAnchors, size, win) {
  const t0 = performance.now()
  if (!tileEntries.length || win.cols <= 0 || win.rows <= 0) {
    return {
      data: new Uint8Array([128, 255, 0, 128]),
      width: 1,
      height: 1,
      stats: {
        size: 1,
        activeWaterTexels: 0,
        riverTexels: 0,
        lakeTexels: 0,
        riverComponents: 0,
        lakeComponents: 0,
        bakeMs: 0
      }
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })

  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()

  const uToPx = size / win.cols
  const vToPx = size / win.rows
  for (const entry of tileEntries) {
    const verts = entry.vertices
    for (let i = 0; i < verts.length; i += 6) {
      ctx.moveTo(verts[i] * uToPx, verts[i + 1] * vToPx)
      ctx.lineTo(verts[i + 2] * uToPx, verts[i + 3] * vToPx)
      ctx.lineTo(verts[i + 4] * uToPx, verts[i + 5] * vToPx)
      ctx.closePath()
    }
  }
  ctx.fill()

  const imgData = ctx.getImageData(0, 0, size, size).data
  const total = size * size
  const waterMask = new Uint8Array(total)
  for (let i = 0; i < total; i++) {
    waterMask[i] = imgData[i * 4] > 127 ? 1 : 0
  }

  const bankDistSq = computeEuclideanDistSq(waterMask, size, 0)
  const distToWaterSq = computeEuclideanDistSq(waterMask, size, 1)

  const { compId, components } = labelWaterComponents(waterMask, bankDistSq, size)
  const { compIsRiver, lakeComponents, riverComponents } = classifyWaterComponents(
    compId,
    components,
    waterAnchors,
    size,
    win
  )
  const propagatedComp = propagateComponentsToDilation(compId, distToWaterSq, size)

  const rgba = new Uint8Array(total * 4)
  const segCount = smoothedSegments.length
  const pxToU = win.cols / size
  const pxToV = win.rows / size
  const invWaveScale = 1.0 / win.waveScale
  const bandDelta = 0.045 * invWaveScale
  const idwEps2 = (0.0004 * invWaveScale) * invWaveScale
  const bankNormFactor = (pxToU * win.waveScale) / 0.045

  let activeWaterTexels = 0
  let riverTexels = 0
  let lakeTexels = 0

  const sAx = new Float32Array(segCount)
  const sAy = new Float32Array(segCount)
  const sDx = new Float32Array(segCount)
  const sDy = new Float32Array(segCount)
  const sInvL2 = new Float32Array(segCount)
  const sTx = new Float32Array(segCount)
  const sTy = new Float32Array(segCount)
  for (let s = 0; s < segCount; s++) {
    const seg = smoothedSegments[s]
    sAx[s] = seg.ax
    sAy[s] = seg.ay
    sDx[s] = seg.dx
    sDy[s] = seg.dy
    sInvL2[s] = seg.invLen2
    sTx[s] = seg.tx
    sTy[s] = seg.ty
  }

  const distBuf = new Float32Array(segCount)

  for (let iy = 0; iy < size; iy++) {
    const v = (iy + 0.5) * pxToV
    const rowOff = iy * size

    for (let ix = 0; ix < size; ix++) {
      const idx = rowOff + ix
      const o = idx * 4

      if (distToWaterSq[idx] > 16.0) {
        rgba[o] = 128
        rgba[o + 1] = 128
        rgba[o + 2] = 0
        rgba[o + 3] = 0
        continue
      }

      const isWater = waterMask[idx] === 1
      if (isWater) activeWaterTexels++

      const cid = propagatedComp[idx]
      const isRiverComp = cid > 0 && compIsRiver[cid] === 1

      let fx = 0.0
      let fy = 1.0
      let riverMask = 0.0

      if (!isRiverComp) {
        if (isWater) lakeTexels++
      } else if (segCount > 0) {
        const u = (ix + 0.5) * pxToU
        let dMin = Infinity
        for (let s = 0; s < segCount; s++) {
          const dx = sDx[s]
          const dy = sDy[s]
          let proj = ((u - sAx[s]) * dx + (v - sAy[s]) * dy) * sInvL2[s]
          if (proj < 0.0) proj = 0.0
          else if (proj > 1.0) proj = 1.0
          const px = sAx[s] + proj * dx - u
          const py = sAy[s] + proj * dy - v
          const d2 = px * px + py * py
          distBuf[s] = d2
          if (d2 < dMin) dMin = d2
        }

        const minDist = Math.sqrt(dMin)
        const bandDist = minDist + bandDelta
        const bandDist2 = bandDist * bandDist

        let sx = 0.0
        let sy = 0.0
        for (let s = 0; s < segCount; s++) {
          const d2 = distBuf[s]
          if (d2 <= bandDist2) {
            const w = 1.0 / (d2 + idwEps2)
            sx += sTx[s] * w
            sy += sTy[s] * w
          }
        }

        const mag = Math.hypot(sx, sy)
        if (mag > 1e-6) {
          fx = sx / mag
          fy = sy / mag
        }

        riverMask = 1.0 - smoothstepJS(0.075, 0.14, minDist * win.waveScale)
        if (isWater) {
          const localHalfWZ15 = Math.sqrt(bankDistSq[idx]) * pxToU * win.waveScale
          riverMask *= 1.0 - smoothstepJS(0.09, 0.15, localHalfWZ15)
        }

        if (isWater) {
          if (riverMask > 0.5) riverTexels++
          else lakeTexels++
        }
      }

      const bankDist = isWater
        ? Math.min(1.0, Math.sqrt(bankDistSq[idx]) * bankNormFactor)
        : 0.0

      rgba[o] = Math.max(0, Math.min(255, Math.round((fx * 0.5 + 0.5) * 255)))
      rgba[o + 1] = Math.max(0, Math.min(255, Math.round((fy * 0.5 + 0.5) * 255)))
      rgba[o + 2] = Math.max(0, Math.min(255, Math.round(riverMask * 255)))
      rgba[o + 3] = Math.max(0, Math.min(255, Math.round(bankDist * 255)))
    }
  }

  const elapsedMs = performance.now() - t0
  return {
    data: rgba,
    width: size,
    height: size,
    stats: {
      size,
      activeWaterTexels,
      riverTexels,
      lakeTexels,
      riverComponents,
      lakeComponents,
      bakeMs: Math.round(elapsedMs * 10) / 10
    }
  }
}

// =====================================================================
// 5. WebGL2 清新动态水体 Shader
// =====================================================================
const RIVER_VERTEX_SHADER = `#version 300 es
  in vec2 a_grid_uv;

  uniform mat4 u_tile_matrix;
  out vec2 v_grid_uv;

  void main() {
    v_grid_uv = a_grid_uv;
    gl_Position = u_tile_matrix * vec4(a_grid_uv, 0.0, 1.0);
  }
`

const RIVER_FRAGMENT_SHADER = `#version 300 es
  precision highp float;

  in vec2 v_grid_uv;

  uniform float u_time;
  uniform float u_zoom;
  uniform float u_speed;
  uniform float u_scale;
  uniform float u_specular;
  uniform float u_flow_strength;
  uniform float u_flow_sign;
  uniform float u_opacity;
  uniform vec2 u_win_size;
  uniform vec2 u_wave_offset;
  uniform float u_wave_scale;
  uniform vec4 u_clip_rect;
  uniform sampler2D u_flow_map;
  uniform vec3 u_deep_color;
  uniform vec3 u_shallow_color;
  uniform vec3 u_crest_color;

  out vec4 fragColor;

  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

  float snoise(vec2 v) {
    const vec4 C = vec4(
      0.211324865405187,
      0.366025403784439,
     -0.577350269189626,
      0.024390243902439
    );
    vec2 i  = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod289(i);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
    m = m * m;
    m = m * m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float waveField(vec2 uv, float midWeight, float detailWeight) {
    float s = u_scale;
    float w1 = snoise(uv * (18.0 * s));
    float w2 = snoise(rot2(0.58) * uv * (29.0 * s) + vec2(3.1, -1.7));
    float w3 = snoise(rot2(-0.74) * uv * (46.0 * s) + vec2(-2.4, 4.3));

    float h = w1 * 0.54 + w2 * 0.34 + w3 * 0.14 * midWeight;

    if (detailWeight > 0.01) {
      float w4 = snoise(rot2(1.06) * uv * (86.0 * s) + vec2(5.2, 2.8));
      h += w4 * 0.12 * detailWeight;
    }

    return h;
  }

  vec3 waveHeightAndGrad(vec2 uv, float d, float midWeight, float detailWeight) {
    float hC = waveField(uv, midWeight, detailWeight);
    float hR = waveField(uv + vec2(d, 0.0), midWeight, detailWeight);
    float hL = waveField(uv - vec2(d, 0.0), midWeight, detailWeight);
    float hD = waveField(uv + vec2(0.0, d), midWeight, detailWeight);
    float hU = waveField(uv - vec2(0.0, d), midWeight, detailWeight);
    return vec3(hC, (hR - hL) / (2.0 * d), (hD - hU) / (2.0 * d));
  }

  void main() {
    float maxEdgeX = u_win_size.x - 0.001;
    float maxEdgeY = u_win_size.y - 0.001;
    bool outX = (v_grid_uv.x < u_clip_rect.x) ||
                (u_clip_rect.z < maxEdgeX ? v_grid_uv.x >= u_clip_rect.z : v_grid_uv.x > u_clip_rect.z);
    bool outY = (v_grid_uv.y < u_clip_rect.y) ||
                (u_clip_rect.w < maxEdgeY ? v_grid_uv.y >= u_clip_rect.w : v_grid_uv.y > u_clip_rect.w);
    if (outX || outY) {
      discard;
    }

    vec2 flowTexUv = clamp(v_grid_uv / u_win_size, 0.0, 1.0);
    vec4 flowData = texture(u_flow_map, flowTexUv);
    vec2 rawDir = flowData.rg * 2.0 - 1.0;
    float dirLen = length(rawDir);
    vec2 flowDir = (dirLen > 0.02) ? (rawDir / dirLen) : vec2(0.0, 1.0);
    flowDir *= u_flow_sign;

    float riverMask = flowData.b;
    float bankDist = flowData.a;
    float speedProfile = mix(0.55, 1.0, smoothstep(0.0, 0.55, bankDist));
    vec2 flowVec = flowDir * (riverMask * speedProfile * u_flow_strength);

    vec2 waveUv = u_wave_offset + v_grid_uv * u_wave_scale;

    float midWeight = smoothstep(12.2, 14.4, u_zoom);
    float detailWeight = smoothstep(15.8, 18.2, u_zoom);
    float safeScale = max(u_scale, 0.35);
    float d = mix(0.0026, 0.0010, detailWeight) / safeScale;

    float cycleNoise = snoise(waveUv * 2.4) * 0.22;
    float cycleT = u_time * u_speed * 0.32 + cycleNoise;
    float phase0 = fract(cycleT);
    float phase1 = fract(cycleT + 0.5);
    float blend = abs(2.0 * phase0 - 1.0);
    float w0 = 1.0 - blend;
    float w1 = blend;
    float normGain = inversesqrt(max(w0 * w0 + w1 * w1, 0.25));
    float flowDist = 0.095 / safeScale;

    float calmWeight = 1.0 - riverMask;
    float ambT = u_time * u_speed;
    vec2 ambientShift0 = vec2(cos(ambT * 0.13 + 0.4), sin(ambT * 0.11 - 0.2)) * (0.010 / safeScale) * calmWeight;
    vec2 ambientShift1 = vec2(cos(ambT * 0.10 + 2.5), sin(ambT * 0.14 + 1.1)) * (0.010 / safeScale) * calmWeight;

    vec2 uv0 = waveUv - flowVec * ((phase0 - 0.5) * flowDist) + ambientShift0;
    vec2 uv1 = waveUv - flowVec * ((phase1 - 0.5) * flowDist) + ambientShift1;

    vec3 hg0 = waveHeightAndGrad(uv0, d, midWeight, detailWeight);
    vec3 hg1 = waveHeightAndGrad(uv1, d, midWeight, detailWeight);
    vec3 hg = (hg0 * w0 + hg1 * w1) * normGain;

    float hC = hg.x;
    vec2 grad = hg.yz;
    float normalGain = (0.0068 * mix(0.32, 1.0, riverMask)) / safeScale;
    vec3 N = normalize(vec3(-grad * normalGain, 1.0));

    float tBroad = u_time * u_speed;
    float broad = snoise(waveUv * 4.2 + vec2(tBroad * 0.04, -tBroad * 0.025)) * 0.5 + 0.5;
    float crestFactor = smoothstep(-0.62, 0.68, hC);

    float depthMix = mix(0.22, 0.92, smoothstep(0.0, 0.8, bankDist));
    float riverLightMix = clamp(crestFactor * 0.58 + broad * 0.22 + (1.0 - depthMix) * 0.28, 0.0, 1.0);
    vec3 riverBaseCol = mix(u_deep_color, u_shallow_color, riverLightMix);

    float lakeDepthT = smoothstep(0.0, 0.85, bankDist) * 0.58;
    float lakeRippleT = clamp(lakeDepthT + (1.0 - crestFactor) * 0.14 + (1.0 - broad) * 0.12, 0.0, 1.0);
    vec3 lakeBaseCol = mix(u_shallow_color, u_deep_color, lakeRippleT);

    vec3 baseCol = mix(lakeBaseCol, riverBaseCol, riverMask);

    vec3 L = normalize(vec3(-0.44, -0.54, 0.72));
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H = normalize(L + V);

    float diff = clamp(dot(N, L), 0.0, 1.0);
    float diffGain = mix(0.96 + 0.06 * diff, 0.93 + 0.12 * diff, riverMask);
    baseCol *= diffGain;

    float ridge = smoothstep(0.30, 0.86, hC) * (0.65 + 0.35 * diff);
    float ridgeWeight = mix(0.07, 0.30, riverMask);
    baseCol = mix(baseCol, u_crest_color, ridge * ridgeWeight);

    float ndoth = max(dot(N, H), 0.0);
    float specBroad = pow(ndoth, 16.0) * 0.14 * mix(0.42, 1.0, riverMask);
    float specSharp = pow(ndoth, 88.0) * 0.62 * mix(0.22, 1.0, riverMask);
    vec3 glintCol = vec3(0.96, 0.99, 1.0);

    vec3 finalCol = baseCol + glintCol * (specBroad + specSharp) * u_specular;

    float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.2);
    finalCol = mix(finalCol, vec3(0.90, 0.96, 1.0), fresnel * mix(0.14, 0.22, riverMask));

    finalCol = clamp(finalCol, 0.0, 1.0);
    fragColor = vec4(finalCol * u_opacity, u_opacity);
  }
`

const tileMatrixFloat32 = new Float32Array(16)
function computeTileMatrix(baseMatrix, originX, originY, scale) {
  for (let row = 0; row < 4; row++) {
    const m0 = baseMatrix[row]
    const m1 = baseMatrix[4 + row]
    const m2 = baseMatrix[8 + row]
    const m3 = baseMatrix[12 + row]

    tileMatrixFloat32[row] = m0 * scale
    tileMatrixFloat32[4 + row] = m1 * scale
    tileMatrixFloat32[8 + row] = m2
    tileMatrixFloat32[12 + row] = m0 * originX + m1 * originY + m3
  }
  return tileMatrixFloat32
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader)
    gl.deleteShader(shader)
    throw new Error(`Shader 编译失败: ${info}`)
  }
  return shader
}

// =====================================================================
// 6. MapLibre CustomLayer：动态视口河流面合批渲染层
// =====================================================================
export function createRiverWaterLayer(shaderState) {
  let glCtx = null
  let mapInstance = null
  let program = null
  let vao = null
  let vbo = null
  let flowTexture = null
  let activeWin = null
  let drawRanges = []
  let pendingScene = null
  let lastScene = null
  let uniforms = {}
  let animTime = 0
  let lastFrameMs = performance.now()

  function uploadViewportScene(win, tileEntries, flowTexData) {
    activeWin = win
    lastScene = win ? { win, tileEntries, flowTexData } : null

    if (!glCtx || !vbo || !flowTexture) {
      pendingScene = { win, tileEntries, flowTexData }
      return
    }

    if (!win || !tileEntries || tileEntries.length === 0) {
      drawRanges = []
      pendingScene = null
      if (mapInstance) mapInstance.triggerRepaint()
      return
    }

    let totalFloats = 0
    for (const entry of tileEntries) {
      if (entry && entry.vertices && entry.vertices.length > 0) {
        totalFloats += entry.vertices.length
      }
    }

    const packed = new Float32Array(totalFloats)
    const nextRanges = []
    let floatOffset = 0
    let vertexOffset = 0

    for (const entry of tileEntries) {
      if (!entry || !entry.vertices || entry.vertices.length === 0) continue
      const verts = entry.vertices
      const vCount = verts.length / 2
      packed.set(verts, floatOffset)
      nextRanges.push({
        offset: vertexOffset,
        count: vCount,
        clipRect: new Float32Array([entry.gx, entry.gy, entry.gx + 1, entry.gy + 1])
      })
      floatOffset += verts.length
      vertexOffset += vCount
    }

    glCtx.bindBuffer(glCtx.ARRAY_BUFFER, vbo)
    glCtx.bufferData(glCtx.ARRAY_BUFFER, packed, glCtx.DYNAMIC_DRAW)
    glCtx.bindBuffer(glCtx.ARRAY_BUFFER, null)
    drawRanges = nextRanges

    if (flowTexData) {
      glCtx.bindTexture(glCtx.TEXTURE_2D, flowTexture)
      glCtx.pixelStorei(glCtx.UNPACK_FLIP_Y_WEBGL, false)
      glCtx.pixelStorei(glCtx.UNPACK_ALIGNMENT, 1)
      glCtx.texImage2D(
        glCtx.TEXTURE_2D,
        0,
        glCtx.RGBA,
        flowTexData.width,
        flowTexData.height,
        0,
        glCtx.RGBA,
        glCtx.UNSIGNED_BYTE,
        flowTexData.data
      )
      glCtx.bindTexture(glCtx.TEXTURE_2D, null)
    }

    pendingScene = null
    if (mapInstance) {
      mapInstance.triggerRepaint()
    }
  }

  return {
    id: CUSTOM_RIVER_LAYER_ID,
    type: 'custom',
    renderingMode: '2d',

    setViewportScene(win, tileEntries, flowTexData) {
      uploadViewportScene(win, tileEntries, flowTexData)
    },

    reuploadScene() {
      if (lastScene) {
        uploadViewportScene(lastScene.win, lastScene.tileEntries, lastScene.flowTexData)
      }
    },

    onAdd(map, gl) {
      mapInstance = map
      glCtx = gl
      lastFrameMs = performance.now()

      const vs = compileShader(gl, gl.VERTEX_SHADER, RIVER_VERTEX_SHADER)
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, RIVER_FRAGMENT_SHADER)

      program = gl.createProgram()
      gl.attachShader(program, vs)
      gl.attachShader(program, fs)
      gl.linkProgram(program)

      gl.deleteShader(vs)
      gl.deleteShader(fs)

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`Program 链接失败: ${gl.getProgramInfoLog(program)}`)
      }

      const aGridUv = gl.getAttribLocation(program, 'a_grid_uv')
      uniforms = {
        tileMatrix: gl.getUniformLocation(program, 'u_tile_matrix'),
        time: gl.getUniformLocation(program, 'u_time'),
        zoom: gl.getUniformLocation(program, 'u_zoom'),
        speed: gl.getUniformLocation(program, 'u_speed'),
        scale: gl.getUniformLocation(program, 'u_scale'),
        specular: gl.getUniformLocation(program, 'u_specular'),
        flowStrength: gl.getUniformLocation(program, 'u_flow_strength'),
        flowSign: gl.getUniformLocation(program, 'u_flow_sign'),
        opacity: gl.getUniformLocation(program, 'u_opacity'),
        winSize: gl.getUniformLocation(program, 'u_win_size'),
        waveOffset: gl.getUniformLocation(program, 'u_wave_offset'),
        waveScale: gl.getUniformLocation(program, 'u_wave_scale'),
        clipRect: gl.getUniformLocation(program, 'u_clip_rect'),
        flowMap: gl.getUniformLocation(program, 'u_flow_map'),
        deepColor: gl.getUniformLocation(program, 'u_deep_color'),
        shallowColor: gl.getUniformLocation(program, 'u_shallow_color'),
        crestColor: gl.getUniformLocation(program, 'u_crest_color')
      }

      vao = gl.createVertexArray()
      vbo = gl.createBuffer()

      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
      gl.enableVertexAttribArray(aGridUv)
      gl.vertexAttribPointer(aGridUv, 2, gl.FLOAT, false, 0, 0)
      gl.bindVertexArray(null)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)

      flowTexture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, flowTexture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([128, 255, 0, 128])
      )
      gl.bindTexture(gl.TEXTURE_2D, null)

      if (pendingScene) {
        uploadViewportScene(pendingScene.win, pendingScene.tileEntries, pendingScene.flowTexData)
      } else if (lastScene) {
        uploadViewportScene(lastScene.win, lastScene.tileEntries, lastScene.flowTexData)
      }
    },

    render(gl, matrix) {
      const now = performance.now()
      const dt = Math.min((now - lastFrameMs) / 1000.0, 0.1)
      lastFrameMs = now

      if (shaderState.active === false) {
        return
      }

      const curZoom = mapInstance ? mapInstance.getZoom() : DEFAULT_ZOOM
      if (
        !shaderState.enabled ||
        !activeWin ||
        drawRanges.length === 0 ||
        !program ||
        curZoom < SHADER_MIN_ZOOM
      ) {
        return
      }

      if (!shaderState.paused) {
        animTime += dt
      }

      const baseMatrix = (Array.isArray(matrix) || ArrayBuffer.isView(matrix))
        ? matrix
        : matrix.defaultProjectionData.mainMatrix
      const tileMat = computeTileMatrix(
        baseMatrix,
        activeWin.originX,
        activeWin.originY,
        activeWin.tileScale
      )
      const isNight = shaderState.theme === 'night'
      const paletteSet = isNight ? WATER_PALETTES_NIGHT : WATER_PALETTES
      const palette = paletteSet[shaderState.preset] || paletteSet.freshBlue
      const effectiveSpecular = shaderState.specular * (isNight ? 0.65 : 1.0)

      gl.useProgram(program)
      gl.bindVertexArray(vao)

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, flowTexture)
      gl.uniform1i(uniforms.flowMap, 0)

      gl.uniformMatrix4fv(uniforms.tileMatrix, false, tileMat)
      gl.uniform1f(uniforms.time, animTime)
      gl.uniform1f(uniforms.zoom, curZoom)
      gl.uniform1f(uniforms.speed, shaderState.speed)
      gl.uniform1f(uniforms.scale, shaderState.scale)
      gl.uniform1f(uniforms.specular, effectiveSpecular)
      gl.uniform1f(uniforms.flowStrength, shaderState.flowStrength)
      gl.uniform1f(uniforms.flowSign, shaderState.reverseFlow ? -1.0 : 1.0)
      gl.uniform1f(uniforms.opacity, shaderState.opacity)
      gl.uniform2f(uniforms.winSize, activeWin.cols, activeWin.rows)
      gl.uniform2f(uniforms.waveOffset, activeWin.waveOffsetX, activeWin.waveOffsetY)
      gl.uniform1f(uniforms.waveScale, activeWin.waveScale)
      gl.uniform3fv(uniforms.deepColor, palette.deep)
      gl.uniform3fv(uniforms.shallowColor, palette.shallow)
      gl.uniform3fv(uniforms.crestColor, palette.crest)

      gl.disable(gl.DEPTH_TEST)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

      for (let i = 0; i < drawRanges.length; i++) {
        const range = drawRanges[i]
        gl.uniform4fv(uniforms.clipRect, range.clipRect)
        gl.drawArrays(gl.TRIANGLES, range.offset, range.count)
      }

      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.bindVertexArray(null)

      if (!shaderState.paused && mapInstance) {
        mapInstance.triggerRepaint()
      }
    },

    onRemove(map, gl) {
      if (flowTexture) gl.deleteTexture(flowTexture)
      if (vbo) gl.deleteBuffer(vbo)
      if (vao) gl.deleteVertexArray(vao)
      if (program) gl.deleteProgram(program)
      flowTexture = null
      vbo = null
      vao = null
      program = null
      glCtx = null
      mapInstance = null
    }
  }
}

export function registerFlowArrowIcon(targetMap) {
  if (targetMap.hasImage('river-flow-arrow')) return
  const sz = 40
  const c = document.createElement('canvas')
  c.width = sz
  c.height = sz
  const ctx = c.getContext('2d')
  ctx.translate(sz / 2, sz / 2)
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.lineTo(10, 8)
  ctx.lineTo(0, 3)
  ctx.lineTo(-10, 8)
  ctx.closePath()
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = 2.6
  ctx.strokeStyle = '#0f766e'
  ctx.stroke()
  const imgData = ctx.getImageData(0, 0, sz, sz)
  targetMap.addImage('river-flow-arrow', {
    width: sz,
    height: sz,
    data: imgData.data
  }, { pixelRatio: 2 })
}
