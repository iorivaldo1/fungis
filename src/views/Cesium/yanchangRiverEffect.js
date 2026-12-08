/**
 * 晏场河 FlowMap 双相位水面 Shader 特效模块（1:1 还原自 1204_Cesium_Shader_Pro）
 *
 * 核心能力：
 * 1. 纯前端原生 DataView 解析本地 WGS84 坐标系 Shapefile（含外环与河心洲内环孔洞）并内存缓存；
 * 2. 等待异步地形就绪后，按原仓库算法抽样并 2 遍邻域平滑河道高程（兼容 WorldTerrain 与 ArcGIS 地形），
 *    再抬高 0.8m 构建 Cesium.Primitive + MaterialAppearance（flat: true, translucent: true, closed: false）；
 * 3. 基于平滑后的全河道顶点高差识别上下游，生成 512×512 无缝平铺切线空间法线贴图与 1024×1024 FlowMap 贴图；
 * 4. 严格 1:1 还原原仓库双相位水面 GLSL 着色器与默认纹理过滤，支持双相位水面 / 流场方向调试与实时调参；
 * 5. 在 preRender 中持续补算固定午后时刻（2026-06-15T06:30:00Z）的地固太阳方向，不修改全局时钟与地球光照。
 */

const YANCHANG_SHP_URL = '/data/shp/yanchang_river.shp'
const AFTERNOON_SUN_ISO = '2026-06-15T06:30:00Z'

export const DEFAULT_YANCHANG_RIVER_PARAMS = {
  renderMode: 0, // 0: FlowMap 双相位水面, 2: 写实增强水面, 1: 流场方向调试
  flowSpeed: 0.55, // 流速倍率 (0.1 - 2.0)
  waveScale: 32, // 波浪物理尺度米数 (12 - 80)
}

let cachedShpDataPromise = null
let cachedNormalMapUrl = null
let cachedRiverAssets = null

// ---------- 1. 纯前端 ESRI Shapefile 多边形解析（含外环/孔洞识别） ----------
function parseShpPolygons(arrayBuffer) {
  const view = new DataView(arrayBuffer)
  if (view.byteLength < 100) {
    throw new Error('Invalid shapefile: file too short')
  }

  const fileCode = view.getInt32(0, false)
  if (fileCode !== 9994) {
    throw new Error(`Invalid shapefile header code: ${fileCode}`)
  }

  const bbox = {
    xmin: view.getFloat64(36, true),
    ymin: view.getFloat64(44, true),
    xmax: view.getFloat64(52, true),
    ymax: view.getFloat64(60, true),
  }

  const polygons = []
  let offset = 100

  while (offset + 8 <= view.byteLength) {
    const contentLengthBytes = view.getInt32(offset + 4, false) * 2
    const recordStart = offset + 8
    if (recordStart + contentLengthBytes > view.byteLength) break

    const shapeType = view.getInt32(recordStart, true)
    if (shapeType === 5 || shapeType === 15 || shapeType === 25) {
      const numParts = view.getInt32(recordStart + 36, true)
      const numPoints = view.getInt32(recordStart + 40, true)
      const partsOffset = recordStart + 44
      const pointsOffset = partsOffset + numParts * 4

      const partStarts = []
      for (let i = 0; i < numParts; i++) {
        partStarts.push(view.getInt32(partsOffset + i * 4, true))
      }

      const rings = []
      for (let p = 0; p < numParts; p++) {
        const startIdx = partStarts[p]
        const endIdx = p + 1 < numParts ? partStarts[p + 1] : numPoints
        const ring = []
        let signedArea = 0

        for (let i = startIdx; i < endIdx; i++) {
          const x = view.getFloat64(pointsOffset + i * 16, true)
          const y = view.getFloat64(pointsOffset + i * 16 + 8, true)
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue
          ring.push([x, y])
          if (ring.length > 1) {
            const [px, py] = ring[ring.length - 2]
            signedArea += px * y - x * py
          }
        }

        if (ring.length >= 3) {
          // Shapefile 规范：外环顺时针（signedArea < 0），内孔洞逆时针（signedArea > 0）
          rings.push({ coords: ring, isHole: signedArea > 0 })
        }
      }

      let currentOuter = null
      for (const ring of rings) {
        if (!ring.isHole || !currentOuter) {
          currentOuter = { outer: ring.coords, holes: [] }
          polygons.push(currentOuter)
        } else {
          currentOuter.holes.push(ring.coords)
        }
      }
    }

    offset = recordStart + contentLengthBytes
  }

  return { bbox, polygons }
}

function loadYanchangShpData() {
  if (!cachedShpDataPromise) {
    cachedShpDataPromise = fetch(YANCHANG_SHP_URL)
      .then((resp) => {
        if (!resp.ok) {
          throw new Error(`Failed to fetch Yanchang River shapefile: HTTP ${resp.status}`)
        }
        return resp.arrayBuffer()
      })
      .then((buffer) => parseShpPolygons(buffer))
      .catch((err) => {
        cachedShpDataPromise = null
        throw err
      })
  }
  return cachedShpDataPromise
}

// ---------- 2. 生成无缝平铺切线空间水面法线贴图（512×512） ----------
function getOrCreateTileableWaterNormalMap(size = 512) {
  if (cachedNormalMapUrl) return cachedNormalMapUrl

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const imgData = ctx.createImageData(size, size)
  const data = imgData.data

  // 整数频率正余弦波叠加，保证 UV 在 [0, 1] 边界处完全无缝衔接
  const waves = [
    { fx: 1, fy: 2, amp: 0.42, phase: 0.3 },
    { fx: -2, fy: 1, amp: 0.38, phase: 1.7 },
    { fx: 3, fy: 2, amp: 0.28, phase: 2.5 },
    { fx: -2, fy: 4, amp: 0.24, phase: 0.9 },
    { fx: 4, fy: -3, amp: 0.20, phase: 4.1 },
    { fx: 5, fy: 3, amp: 0.16, phase: 1.2 },
    { fx: -4, fy: 6, amp: 0.13, phase: 3.4 },
    { fx: 6, fy: -5, amp: 0.11, phase: 5.2 },
    { fx: 7, fy: 4, amp: 0.09, phase: 2.1 },
    { fx: -6, fy: 8, amp: 0.075, phase: 0.6 },
    { fx: 9, fy: -7, amp: 0.06, phase: 3.9 },
    { fx: -9, fy: -6, amp: 0.052, phase: 1.8 },
    { fx: 11, fy: 5, amp: 0.042, phase: 4.7 },
    { fx: -8, fy: 12, amp: 0.036, phase: 2.9 },
    { fx: 13, fy: -10, amp: 0.028, phase: 0.4 },
    { fx: 15, fy: 9, amp: 0.022, phase: 5.6 },
    { fx: -14, fy: 13, amp: 0.018, phase: 3.1 },
    { fx: 18, fy: -15, amp: 0.014, phase: 1.5 },
  ]

  const TWO_PI = Math.PI * 2
  const normalStrength = 0.075

  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      let dhdu = 0
      let dhdv = 0
      for (let k = 0; k < waves.length; k++) {
        const w = waves[k]
        const theta = TWO_PI * (w.fx * u + w.fy * v) + w.phase
        const c = Math.cos(theta) * w.amp
        dhdu += c * TWO_PI * w.fx
        dhdv += c * TWO_PI * w.fy
      }
      const nx = -dhdu * normalStrength
      const ny = -dhdv * normalStrength
      const nz = 1.0
      const invLen = 1.0 / Math.hypot(nx, ny, nz)
      const idx = (y * size + x) * 4
      data[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255)
      data[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255)
      data[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255)
      data[idx + 3] = 255
    }
  }

  ctx.putImageData(imgData, 0, 0)
  cachedNormalMapUrl = canvas.toDataURL('image/png')
  return cachedNormalMapUrl
}

// ---------- 3. 烘焙 1024×1024 河道流场贴图 FlowMap（RG: 流向, B: Manning 流速, A: 岸线距离） ----------
function bakeRiverFlowMap(enuPolygons, bounds, upSeedENU, downSeedENU, size = 1024) {
  const total = size * size
  const waterMask = new Uint8Array(total)

  const mapX = (east) => ((east - bounds.minE) / bounds.spanE) * (size - 1)
  // Canvas Y=0 对应北端 (maxN)，与 WebGL flipY=true 采样坐标系一致
  const mapY = (north) => (1.0 - (north - bounds.minN) / bounds.spanN) * (size - 1)

  // 扫描线奇偶规则栅格化多边形及其内部孔洞
  for (const poly of enuPolygons) {
    const ringsPx = [poly.outer, ...poly.holes].map((ring) =>
      ring.map((p) => [mapX(p.east), mapY(p.north)])
    )
    for (let py = 0; py < size; py++) {
      const scanY = py + 0.5
      const xs = []
      for (const ring of ringsPx) {
        const len = ring.length
        for (let i = 0, j = len - 1; i < len; j = i++) {
          const [x1, y1] = ring[i]
          const [x2, y2] = ring[j]
          if ((y1 <= scanY && y2 > scanY) || (y2 <= scanY && y1 > scanY)) {
            xs.push(x1 + ((scanY - y1) / (y2 - y1)) * (x2 - x1))
          }
        }
      }
      if (xs.length < 2) continue
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xStart = Math.max(0, Math.ceil(xs[k] - 0.5))
        const xEnd = Math.min(size - 1, Math.floor(xs[k + 1] - 0.5))
        const rowOffset = py * size
        for (let px = xStart; px <= xEnd; px++) {
          waterMask[rowOffset + px] = 1
        }
      }
    }
  }

  // 2-Pass Chamfer 距离变换：计算每个水体像素到最近河岸的距离（像素）
  const INF = 1e6
  const distPx = new Float32Array(total)
  for (let i = 0; i < total; i++) {
    distPx[i] = waterMask[i] ? INF : 0
  }
  const SQRT2 = 1.41421356
  for (let y = 0; y < size; y++) {
    const row = y * size
    for (let x = 0; x < size; x++) {
      const idx = row + x
      let d = distPx[idx]
      if (d === 0) continue
      if (x > 0) d = Math.min(d, distPx[idx - 1] + 1)
      if (y > 0) {
        d = Math.min(d, distPx[idx - size] + 1)
        if (x > 0) d = Math.min(d, distPx[idx - size - 1] + SQRT2)
        if (x < size - 1) d = Math.min(d, distPx[idx - size + 1] + SQRT2)
      }
      distPx[idx] = d
    }
  }
  for (let y = size - 1; y >= 0; y--) {
    const row = y * size
    for (let x = size - 1; x >= 0; x--) {
      const idx = row + x
      let d = distPx[idx]
      if (d === 0) continue
      if (x < size - 1) d = Math.min(d, distPx[idx + 1] + 1)
      if (y < size - 1) {
        d = Math.min(d, distPx[idx + size] + 1)
        if (x < size - 1) d = Math.min(d, distPx[idx + size + 1] + SQRT2)
        if (x > 0) d = Math.min(d, distPx[idx + size - 1] + SQRT2)
      }
      distPx[idx] = d
    }
  }

  // 1px 连通性膨胀：防止极窄河段在栅格化下断开，确保流场沿全河道连通
  const connMask = new Uint8Array(waterMask)
  for (let y = 1; y < size - 1; y++) {
    const row = y * size
    for (let x = 1; x < size - 1; x++) {
      const idx = row + x
      if (waterMask[idx]) continue
      if (
        waterMask[idx - 1] || waterMask[idx + 1] ||
        waterMask[idx - size] || waterMask[idx + size] ||
        waterMask[idx - size - 1] || waterMask[idx - size + 1] ||
        waterMask[idx + size - 1] || waterMask[idx + size + 1]
      ) {
        connMask[idx] = 1
      }
    }
  }

  const waterIndices = []
  for (let i = 0; i < total; i++) {
    if (connMask[i]) waterIndices.push(i)
  }

  const upPx = [mapX(upSeedENU.east), mapY(upSeedENU.north)]
  const downPx = [mapX(downSeedENU.east), mapY(downSeedENU.north)]

  const collectSeedCluster = (targetPx) => {
    const seeds = []
    let bestIdx = -1
    let bestD2 = Infinity
    for (let k = 0; k < waterIndices.length; k++) {
      const idx = waterIndices[k]
      const px = idx % size
      const py = (idx / size) | 0
      const d2 = (px - targetPx[0]) ** 2 + (py - targetPx[1]) ** 2
      if (d2 < bestD2) {
        bestD2 = d2
        bestIdx = idx
      }
      if (d2 <= 100) seeds.push(idx)
    }
    if (seeds.length === 0 && bestIdx >= 0) seeds.push(bestIdx)
    return seeds
  }

  const upSeeds = collectSeedCluster(upPx)
  const downSeeds = collectSeedCluster(downPx)

  const runGeodesicBFS = (seeds) => {
    const dist = new Int32Array(total).fill(-1)
    const queue = new Int32Array(waterIndices.length)
    let head = 0
    let tail = 0
    for (const s of seeds) {
      if (dist[s] === -1) {
        dist[s] = 0
        queue[tail++] = s
      }
    }
    const dirs = [-1, 1, -size, size]
    while (head < tail) {
      const cur = queue[head++]
      const dNext = dist[cur] + 1
      const cx = cur % size
      const cy = (cur / size) | 0
      for (let i = 0; i < 4; i++) {
        if (i === 0 && cx === 0) continue
        if (i === 1 && cx === size - 1) continue
        if (i === 2 && cy === 0) continue
        if (i === 3 && cy === size - 1) continue
        const nb = cur + dirs[i]
        if (connMask[nb] && dist[nb] === -1) {
          dist[nb] = dNext
          queue[tail++] = nb
        }
      }
    }
    return dist
  }

  const distUp = runGeodesicBFS(upSeeds)
  const distDown = runGeodesicBFS(downSeeds)

  // 初始化全河道势场 φ ∈ [0, 1]（上游为 0，下游为 1）
  const phi = new Float32Array(total)
  const pinned = new Uint8Array(total)
  for (const s of upSeeds) pinned[s] = 1
  for (const s of downSeeds) pinned[s] = 1

  const mainDirX = downPx[0] - upPx[0]
  const mainDirY = downPx[1] - upPx[1]
  const mainLen2 = mainDirX * mainDirX + mainDirY * mainDirY || 1

  for (let k = 0; k < waterIndices.length; k++) {
    const idx = waterIndices[k]
    const du = distUp[idx]
    const dd = distDown[idx]
    if (du >= 0 && dd >= 0) {
      phi[idx] = du + dd > 0 ? du / (du + dd) : 0
    } else {
      const px = idx % size
      const py = (idx / size) | 0
      phi[idx] = Math.min(
        1,
        Math.max(0, ((px - upPx[0]) * mainDirX + (py - upPx[1]) * mainDirY) / mainLen2)
      )
    }
  }

  // 45 次局部 Laplace 调和势场平滑（河岸 Neumann 边界，使流线顺滑贴合弯道）
  const phiNext = new Float32Array(phi)
  for (let iter = 0; iter < 45; iter++) {
    for (let k = 0; k < waterIndices.length; k++) {
      const idx = waterIndices[k]
      if (pinned[idx]) continue
      const cx = idx % size
      const cy = (idx / size) | 0
      let sum = 0
      let cnt = 0
      if (cx > 0 && connMask[idx - 1]) { sum += phi[idx - 1]; cnt++ }
      if (cx < size - 1 && connMask[idx + 1]) { sum += phi[idx + 1]; cnt++ }
      if (cy > 0 && connMask[idx - size]) { sum += phi[idx - size]; cnt++ }
      if (cy < size - 1 && connMask[idx + size]) { sum += phi[idx + size]; cnt++ }
      if (cnt > 0) phiNext[idx] = sum / cnt
    }
    for (let k = 0; k < waterIndices.length; k++) {
      const idx = waterIndices[k]
      phi[idx] = phiNext[idx]
    }
  }

  // 计算势场梯度作为流向 (fx, fy)，并平滑 + 向岸外扩 3 像素防止边缘滤波死区
  const flowX = new Float32Array(total)
  const flowY = new Float32Array(total)
  const hasFlow = new Uint8Array(total)
  const fallbackLen = Math.hypot(mainDirX, mainDirY) || 1
  const fbX = mainDirX / fallbackLen
  const fbY = -mainDirY / fallbackLen

  for (let k = 0; k < waterIndices.length; k++) {
    const idx = waterIndices[k]
    const cx = idx % size
    const cy = (idx / size) | 0
    const hasL = cx > 0 && connMask[idx - 1]
    const hasR = cx < size - 1 && connMask[idx + 1]
    const hasU = cy > 0 && connMask[idx - size]
    const hasD = cy < size - 1 && connMask[idx + size]

    let gx = 0
    let gyCanvas = 0
    if (hasL && hasR) gx = (phi[idx + 1] - phi[idx - 1]) * 0.5
    else if (hasR) gx = phi[idx + 1] - phi[idx]
    else if (hasL) gx = phi[idx] - phi[idx - 1]

    if (hasU && hasD) gyCanvas = (phi[idx + size] - phi[idx - size]) * 0.5
    else if (hasD) gyCanvas = phi[idx + size] - phi[idx]
    else if (hasU) gyCanvas = phi[idx] - phi[idx - size]

    // Canvas +y 向下对应 ENU -North，因此 ENU fy = -gyCanvas
    let fx = gx
    let fy = -gyCanvas
    const len = Math.hypot(fx, fy)
    if (len > 1e-6) {
      fx /= len
      fy /= len
    } else {
      fx = fbX
      fy = fbY
    }
    flowX[idx] = fx
    flowY[idx] = fy
    hasFlow[idx] = 1
  }

  const tmpX = new Float32Array(flowX)
  const tmpY = new Float32Array(flowY)
  for (let pass = 0; pass < 3; pass++) {
    const nextHas = new Uint8Array(hasFlow)
    for (let y = 1; y < size - 1; y++) {
      const row = y * size
      for (let x = 1; x < size - 1; x++) {
        const idx = row + x
        let sx = 0
        let sy = 0
        let cnt = 0
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nb = idx + dy * size + dx
            if (hasFlow[nb]) {
              sx += flowX[nb]
              sy += flowY[nb]
              cnt++
            }
          }
        }
        if (cnt > 0) {
          const l = Math.hypot(sx, sy) || 1
          tmpX[idx] = sx / l
          tmpY[idx] = sy / l
          nextHas[idx] = 1
        }
      }
    }
    flowX.set(tmpX)
    flowY.set(tmpY)
    hasFlow.set(nextHas)
  }

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const imgData = ctx.createImageData(size, size)
  const data = imgData.data
  const meterPerPx = Math.max(bounds.spanE, bounds.spanN) / size
  const maxFeatherMeters = 42.0

  for (let i = 0; i < total; i++) {
    const pxIdx = i * 4
    const fx = hasFlow[i] ? flowX[i] : fbX
    const fy = hasFlow[i] ? flowY[i] : fbY
    const distMeters = distPx[i] * meterPerPx
    const shoreNorm = Math.min(1.0, distMeters / maxFeatherMeters)
    // Manning 流速剖面：河心更快，贴近河岸受阻变慢
    const speedNorm = waterMask[i] ? 0.3 + 0.7 * Math.sqrt(shoreNorm) : 0.3
    data[pxIdx] = Math.round((fx * 0.5 + 0.5) * 255)
    data[pxIdx + 1] = Math.round((fy * 0.5 + 0.5) * 255)
    data[pxIdx + 2] = Math.round(speedNorm * 255)
    // 避免 alpha=0 被 Canvas2D 预乘清零 RGB 流向通道，岸外保留 1 保证边缘双线性插值准确
    data[pxIdx + 3] = Math.max(1, Math.round(shoreNorm * 255))
  }

  ctx.putImageData(imgData, 0, 0)
  return canvas.toDataURL('image/png')
}

// ---------- 4. 等待异步地形就绪 + 抽样平滑高程采集（兼容 WorldTerrain 与 ArcGIS 地形） ----------
function waitForTerrainProvider(Cesium, viewer, timeoutMs = 4500) {
  const current = viewer?.terrainProvider || viewer?.scene?.terrainProvider
  if (current && !(current instanceof Cesium.EllipsoidTerrainProvider)) {
    return Promise.resolve(current)
  }

  const changedEvent = viewer?.scene?.terrainProviderChanged
  if (!changedEvent || typeof changedEvent.addEventListener !== 'function') {
    return Promise.resolve(current || null)
  }

  return new Promise((resolve) => {
    let settled = false
    let removeListener = null
    const finish = (provider) => {
      if (settled) return
      settled = true
      if (typeof removeListener === 'function') {
        try {
          removeListener()
        } catch {
          // 忽略移除异常
        }
      }
      clearTimeout(timer)
      resolve(provider)
    }

    removeListener = changedEvent.addEventListener((provider) => {
      if (provider && !(provider instanceof Cesium.EllipsoidTerrainProvider)) {
        finish(provider)
      }
    })

    const timer = setTimeout(() => {
      const latest = viewer?.isDestroyed?.()
        ? null
        : viewer?.terrainProvider || viewer?.scene?.terrainProvider || null
      finish(latest)
    }, timeoutMs)
  })
}

async function sampleCartographicsCompat(Cesium, viewer, terrainProvider, cartos) {
  if (!terrainProvider || terrainProvider instanceof Cesium.EllipsoidTerrainProvider) {
    return false
  }

  for (let i = 0; i < cartos.length; i++) {
    cartos[i].height = undefined
  }

  let anyValid = false

  if (terrainProvider.availability) {
    try {
      await Cesium.sampleTerrainMostDetailed(terrainProvider, cartos)
      for (let i = 0; i < cartos.length; i++) {
        if (Number.isFinite(cartos[i].height)) anyValid = true
      }
      if (anyValid) return true
    } catch {
      // 若 mostDetailed 失败则自动降级到按级采样
    }
  }

  const maxLod =
    Number.isFinite(terrainProvider._lodCount) && terrainProvider._lodCount > 0
      ? Math.min(13, terrainProvider._lodCount - 1)
      : 13
  const levels = [maxLod, maxLod - 1, maxLod - 2, maxLod - 3].filter(
    (lvl, idx, arr) => lvl >= 8 && arr.indexOf(lvl) === idx
  )

  let pending = cartos
  for (const level of levels) {
    if (pending.length === 0) break
    try {
      await Cesium.sampleTerrain(terrainProvider, level, pending)
    } catch {
      continue
    }
    const nextPending = []
    for (let i = 0; i < pending.length; i++) {
      if (Number.isFinite(pending[i].height)) {
        anyValid = true
      } else {
        nextPending.push(pending[i])
      }
    }
    pending = nextPending
  }

  // 兜底用当前已加载地球瓦片高度填补个别缺失点
  const globe = viewer?.isDestroyed?.() ? null : viewer?.scene?.globe
  if (globe) {
    for (let i = 0; i < cartos.length; i++) {
      if (!Number.isFinite(cartos[i].height)) {
        const gh = globe.getHeight(cartos[i])
        if (Number.isFinite(gh)) {
          cartos[i].height = gh
          anyValid = true
        }
      }
    }
  }

  return anyValid
}

async function sampleSmoothedRiverHeights(Cesium, viewer, terrainProvider, allCartoRings) {
  const sampledPts = []
  const ringMeta = []
  for (const ring of allCartoRings) {
    const n = ring.length
    const step = Math.max(1, Math.floor(n / 120))
    const sampleIndices = []
    for (let i = 0; i < n; i += step) {
      sampleIndices.push(i)
      sampledPts.push(Cesium.Cartographic.clone(ring[i]))
    }
    if (sampleIndices[sampleIndices.length - 1] !== n - 1) {
      sampleIndices.push(n - 1)
      sampledPts.push(Cesium.Cartographic.clone(ring[n - 1]))
    }
    ringMeta.push({ ring, sampleIndices, startOffset: sampledPts.length - sampleIndices.length })
  }

  const sampledOk = await sampleCartographicsCompat(Cesium, viewer, terrainProvider, sampledPts)
  if (!sampledOk) {
    return false
  }

  for (const meta of ringMeta) {
    const { ring, sampleIndices, startOffset } = meta
    for (let s = 0; s < sampleIndices.length - 1; s++) {
      const idx0 = sampleIndices[s]
      const idx1 = sampleIndices[s + 1]
      const h0 = Number.isFinite(sampledPts[startOffset + s].height)
        ? sampledPts[startOffset + s].height
        : 0
      const h1 = Number.isFinite(sampledPts[startOffset + s + 1].height)
        ? sampledPts[startOffset + s + 1].height
        : h0
      const span = idx1 - idx0 || 1
      for (let i = idx0; i <= idx1; i++) {
        ring[i].height = h0 + ((i - idx0) / span) * (h1 - h0)
      }
    }

    // 2 遍轻量邻域平滑，避免局部陡岸地形毛刺
    const n = ring.length
    for (let pass = 0; pass < 2; pass++) {
      const copyH = ring.map((c) => c.height)
      for (let i = 0; i < n; i++) {
        const prev = copyH[(i - 1 + n) % n]
        const curr = copyH[i]
        const next = copyH[(i + 1) % n]
        ring[i].height = prev * 0.25 + curr * 0.5 + next * 0.25
      }
    }
  }

  return true
}

// ---------- 5. 构建 Cesium FlowMap + 双相位法线自定义水体 Material（1:1 原仓库含写实增强模式） ----------
function resolveModeUniforms(params) {
  const mode = Number(params.renderMode ?? (params.debugMode ? 1 : 0))
  return {
    debugMode: mode === 1 ? 1.0 : 0.0,
    enhancedMode: mode === 2 ? 1.0 : 0.0,
  }
}

function createRiverFlowMaterial({
  Cesium,
  flowMapUrl,
  normalMapUrl,
  flowBounds,
  initialParams,
}) {
  const initialMode = resolveModeUniforms(initialParams)
  return new Cesium.Material({
    fabric: {
      type: 'YanchangRiverFlowMapDualPhase',
      uniforms: {
        u_flowMap: flowMapUrl,
        u_normalMap: normalMapUrl,
        u_flowBounds: flowBounds,
        u_enuCenterEC: new Cesium.Cartesian3(),
        u_enuEastEC: new Cesium.Cartesian3(1, 0, 0),
        u_enuNorthEC: new Cesium.Cartesian3(0, 1, 0),
        u_enuUpEC: new Cesium.Cartesian3(0, 0, 1),
        u_sunDirENU: new Cesium.Cartesian3(0.45, -0.55, 0.70),
        u_time: 0.0,
        u_flowSpeed: initialParams.flowSpeed,
        u_waveScale: initialParams.waveScale,
        u_flowDistortion: 1.45,
        u_waveStrength: 1.35,
        u_debugMode: initialMode.debugMode,
        u_enhancedMode: initialMode.enhancedMode,
      },
      source: `
        vec4 sampleRepeat(sampler2D tex, vec2 uv, vec2 gradUV) {
          #if __VERSION__ >= 300
            return textureGrad(tex, fract(uv), dFdx(gradUV), dFdy(gradUV));
          #else
            return texture2D(tex, fract(uv));
          #endif
        }

        // ACES 近似色调映射，避免高光与反射叠加过曝失真
        vec3 acesToneMap(vec3 x) {
          return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        }

        czm_material czm_getMaterial(czm_materialInput materialInput) {
          czm_material material = czm_getDefaultMaterial(materialInput);

          // 将视空间片元坐标高精度转换为河流局部 ENU 米制坐标
          vec3 posEC = -materialInput.positionToEyeEC;
          vec3 relEC = posEC - u_enuCenterEC;
          vec3 posENU = vec3(
            dot(relEC, u_enuEastEC),
            dot(relEC, u_enuNorthEC),
            dot(relEC, u_enuUpEC)
          );

          vec2 flowUV = clamp((posENU.xy - u_flowBounds.xy) / u_flowBounds.zw, 0.001, 0.999);
          #if __VERSION__ >= 300
            vec4 flowSample = texture(u_flowMap, flowUV);
          #else
            vec4 flowSample = texture2D(u_flowMap, flowUV);
          #endif

          vec2 rawDir = flowSample.rg * 2.0 - 1.0;
          float dirLen = length(rawDir);
          vec2 flowDir = dirLen > 0.01 ? (rawDir / dirLen) : vec2(0.0, -1.0);
          float speedFactor = flowSample.b;
          float shoreDist = flowSample.a;

          // 流场可视化调试模式（RG流向颜色 + 顺流动画条纹 + 岸线距离）
          if (u_debugMode > 0.5) {
            float stripe = 0.5 + 0.5 * sin(dot(posENU.xy, flowDir) * 0.25 - u_time * u_flowSpeed * 10.0);
            vec3 dirColor = vec3(flowDir * 0.5 + 0.5, speedFactor);
            material.diffuse = vec3(0.0);
            material.emission = mix(dirColor, vec3(1.0), stripe * 0.28) * (0.45 + 0.55 * shoreDist);
            material.alpha = 0.92;
            return material;
          }

          // 物理米制坐标 UV
          vec2 baseUV = posENU.xy / u_waveScale;

          // 使用低频平滑噪声偏移双相位周期，消除 0.5 周期脉冲感
          vec2 jitterUV = baseUV * 0.13;
          float phaseJitter = sampleRepeat(u_normalMap, jitterUV, jitterUV).r * 0.22;
          float cycle = u_time * u_flowSpeed + phaseJitter;
          float phase0 = fract(cycle);
          float phase1 = fract(cycle + 0.5);
          float flowBlend = abs(phase0 * 2.0 - 1.0);

          vec2 flowVec = flowDir * (0.35 + 0.65 * speedFactor) * u_flowDistortion;

          // 升级1：时间维独立微波动（使用空间常向量匀速平移，避免空间变化向量乘时间导致 UV 拉伸）
          vec2 drift = u_enhancedMode > 0.5 ? vec2(u_time * 0.012, -u_time * 0.016) : vec2(0.0);
          vec2 driftFine = u_enhancedMode > 0.5 ? vec2(-u_time * 0.018, u_time * 0.013) : vec2(0.0);

          // 第一层：主河道涌动波纹（双相位法线采样，使用连续 baseUV 计算梯度避免相位跳变撕裂）
          vec3 n0 = sampleRepeat(u_normalMap, baseUV - flowVec * phase0 + drift, baseUV).xyz * 2.0 - 1.0;
          vec3 n1 = sampleRepeat(u_normalMap, baseUV - flowVec * phase1 + drift, baseUV).xyz * 2.0 - 1.0;
          vec3 normalMain = mix(n0, n1, flowBlend);

          // 第二层：高频细碎水纹（不同尺度与轻微偏置，增强细节层次）
          vec2 fineUV = posENU.xy / (u_waveScale * 0.45) + vec2(0.37, 0.71);
          vec3 fn0 = sampleRepeat(u_normalMap, fineUV - flowVec * 1.45 * phase0 + driftFine, fineUV).xyz * 2.0 - 1.0;
          vec3 fn1 = sampleRepeat(u_normalMap, fineUV - flowVec * 1.45 * phase1 + driftFine, fineUV).xyz * 2.0 - 1.0;
          vec3 normalFine = mix(fn0, fn1, flowBlend);

          // 远距高频衰减抗锯齿
          float camDist = length(materialInput.positionToEyeEC);
          float detailFade = 1.0 - smoothstep(700.0, 5500.0, camDist);

          vec2 slopeXY = (normalMain.xy * 0.72 + normalFine.xy * 0.48 * detailFade) * u_waveStrength;
          vec3 normalENU = normalize(vec3(slopeXY.x, slopeXY.y, 1.0));

          // 相机视角向量（ENU）
          vec3 viewDirEC = normalize(materialInput.positionToEyeEC);
          vec3 viewDirENU = normalize(vec3(
            dot(viewDirEC, u_enuEastEC),
            dot(viewDirEC, u_enuNorthEC),
            dot(viewDirEC, u_enuUpEC)
          ));

          // 菲涅尔反射系数
          float NdotV = max(dot(normalENU, viewDirENU), 0.001);
          float fresnel = 0.03 + 0.97 * pow(1.0 - NdotV, 4.5);

          // 天空与山体环境反射近似
          vec3 reflDir = reflect(-viewDirENU, normalENU);
          float skyGrad = clamp(reflDir.z * 0.5 + 0.5, 0.0, 1.0);
          vec3 horizonCol = vec3(0.58, 0.72, 0.84);
          vec3 zenithCol = vec3(0.16, 0.36, 0.64);
          vec3 skyReflection = mix(horizonCol, zenithCol, pow(skyGrad, 0.75));

          vec3 sunDir = normalize(u_sunDirENU);
          vec3 halfVec = normalize(sunDir + viewDirENU);
          float NdotH = max(dot(normalENU, halfVec), 0.0);
          float NdotL = max(dot(normalENU, sunDir), 0.0);

          vec3 finalColor;
          float outAlpha;

          if (u_enhancedMode > 0.5) {
            // 增强模式使用略微柔和的法线坡度，避免窄波峰过度折返发黑
            vec2 enhSlope = slopeXY * 0.78;
            vec3 enhNormal = normalize(vec3(enhSlope.x, enhSlope.y, 1.0));
            float eNdotV = max(dot(enhNormal, viewDirENU), 0.001);
            float eNdotL = max(dot(enhNormal, sunDir), 0.0);
            float eNdotH = max(dot(enhNormal, halfVec), 0.0);
            float oneMinusNV = clamp(1.0 - eNdotV, 0.0, 1.0);
            float eFresnel = 0.02 + 0.98 * (oneMinusNV * oneMinusNV * oneMinusNV * oneMinusNV * oneMinusNV);

            // 天空与山谷微环境反射（安全保护 pow 底数避免 0^p 产生 NaN）
            vec3 eReflDir = reflect(-viewDirENU, enhNormal);
            float eSkyGrad = clamp(eReflDir.z, 0.001, 1.0);
            vec3 enhSky = mix(vec3(0.56, 0.69, 0.80), vec3(0.14, 0.34, 0.62), pow(eSkyGrad, 0.65));

            // 升级2：完整 Cook-Torrance GGX 微面元高光（含 Smith-GGX 几何项与远距粗糙度防闪烁）
            float roughness = clamp(mix(0.24, 0.13, speedFactor) + (1.0 - detailFade) * 0.14, 0.12, 0.38);
            float a = roughness * roughness;
            float a2 = a * a;
            float denom = eNdotH * eNdotH * (a2 - 1.0) + 1.0;
            float ggxD = a2 / (3.14159265 * denom * denom + 1e-6);
            float k = (roughness + 1.0) * (roughness + 1.0) * 0.125;
            float gV = eNdotV / (eNdotV * (1.0 - k) + k);
            float gL = eNdotL / (eNdotL * (1.0 - k) + k);
            float oneMinusVH = clamp(1.0 - max(dot(viewDirENU, halfVec), 0.0), 0.0, 1.0);
            float fresnelH = 0.02 + 0.98 * (oneMinusVH * oneMinusVH * oneMinusVH * oneMinusVH * oneMinusVH);
            float specVal = (ggxD * gV * gL * fresnelH) / max(4.0 * eNdotV, 0.001);
            // 柔和压限高光能量，兼顾耀斑锐度与自然拖尾
            specVal = (specVal * 0.85) / (1.0 + specVal * 0.35);
            vec3 sunSpecular = vec3(1.0, 0.96, 0.88) * specVal;

            // 升级3：Beer-Lambert 水体吸收（基础水深保底，避免窄河段透出大面积泥黄色）
            float safeShore = max(shoreDist, 0.001);
            float waterDepth = 0.55 + pow(safeShore, 0.75) * 4.5;
            vec3 transmittance = exp(-vec3(0.58, 0.24, 0.15) * waterDepth);
            vec3 bottomColor = vec3(0.16, 0.30, 0.27);
            vec3 deepScatter = vec3(0.03, 0.17, 0.27) * (0.76 + 0.32 * eNdotL);
            vec3 waterBody = bottomColor * transmittance + deepScatter * (1.0 - transmittance * 0.75);

            // 升级5：克制波谷微 AO + 迎光波峰次表面散射（SSS，用连乘避免 pow(0, p) NaN）
            float troughAO = mix(0.84, 1.0, smoothstep(0.45, 0.92, enhNormal.z));
            waterBody *= troughAO;
            float slopeMag = length(enhSlope);
            float crestBand = smoothstep(0.48, 0.88, slopeMag);
            float backDot = max(dot(viewDirENU, normalize(-sunDir + enhNormal * 0.35)), 0.0);
            float backLight = backDot * backDot * backDot;
            waterBody += vec3(0.08, 0.42, 0.38) * backLight * (0.18 + 0.35 * crestBand) * (0.35 + 0.65 * eNdotL);

            // 升级4：碎斑泡沫（双相位同步滚动 + 高频错位破碎，用 mix 混合避免过曝泛白）
            vec2 foamBaseUV = posENU.xy / (u_waveScale * 0.55);
            float fP0 = sampleRepeat(u_normalMap, foamBaseUV - flowVec * 0.65 * phase0 + drift, foamBaseUV).r;
            float fP1 = sampleRepeat(u_normalMap, foamBaseUV - flowVec * 0.65 * phase1 + drift, foamBaseUV).r;
            float fDetail = sampleRepeat(u_normalMap, fineUV * 1.1 + driftFine, fineUV).g;
            float foamBreakup = clamp(mix(fP0, fP1, flowBlend) * 0.6 + fDetail * 0.4, 0.0, 1.0);

            float shoreFoamMask = (1.0 - smoothstep(0.0, 0.14, shoreDist)) * smoothstep(0.44, 0.74, foamBreakup);
            float crestFoamMask = smoothstep(0.62, 1.02, slopeMag) * smoothstep(0.54, 0.82, foamBreakup) * detailFade;
            float foamAmt = clamp(shoreFoamMask * 0.48 + crestFoamMask * 0.32, 0.0, 0.55);
            vec3 foamColor = vec3(0.84, 0.91, 0.94) * (0.72 + 0.28 * eNdotL);

            vec3 shadedWater = mix(waterBody, enhSky, clamp(eFresnel * 0.78, 0.05, 0.82));
            shadedWater = mix(shadedWater, foamColor, foamAmt) + sunSpecular;
            finalColor = acesToneMap(shadedWater * 1.15);
            outAlpha = mix(0.32, 0.95, smoothstep(0.0, 0.24, shoreDist));
          } else {
            // 原方案保持不变：双波瓣 Blinn-Phong 高光
            float specTight = pow(NdotH, 240.0) * 1.35;
            float specBroad = pow(NdotH, 32.0) * 0.22;
            vec3 sunSpecular = vec3(1.0, 0.96, 0.88) * (specTight + specBroad);

            // 原方案保持不变：浅岸-深槽线性渐变水体 + 波峰/岸边泡沫
            vec3 shallowColor = vec3(0.14, 0.43, 0.46);
            vec3 deepColor = vec3(0.04, 0.20, 0.33);
            vec3 waterBody = mix(shallowColor, deepColor, smoothstep(0.05, 0.85, shoreDist));
            waterBody *= (0.72 + 0.38 * NdotL);

            float crestFactor = smoothstep(0.22, 0.52, length(slopeXY)) * (1.0 - shoreDist * 0.65);
            float shoreFoam = (1.0 - smoothstep(0.0, 0.16, shoreDist)) * 0.25 * (0.5 + 0.5 * normalFine.x);
            vec3 foamColor = vec3(0.86, 0.93, 0.96) * clamp(crestFactor * 0.35 + shoreFoam, 0.0, 0.45);

            finalColor = mix(waterBody, skyReflection, clamp(fresnel * 0.82, 0.0, 0.85)) + sunSpecular + foamColor;
            outAlpha = mix(0.28, 0.94, smoothstep(0.0, 0.26, shoreDist));
          }

          material.diffuse = vec3(0.0);
          material.emission = finalColor;
          material.alpha = outAlpha;
          return material;
        }
      `,
    },
    translucent: true,
  })
}

function ringCoordsToCartographics(Cesium, coords) {
  return coords.map(([lon, lat]) => Cesium.Cartographic.fromDegrees(lon, lat))
}

/**
 * 构建并缓存晏场河全顶点抽样平滑高程、局部 ENU 坐标系、FlowMap 与无缝法线贴图（1:1 原仓库逻辑）
 */
async function ensureYanchangRiverAssets(Cesium, viewer) {
  if (cachedRiverAssets?.usePerPositionHeight) {
    return cachedRiverAssets
  }

  const { bbox, polygons } = await loadYanchangShpData()

  const polyCartoRings = polygons.map((poly) => ({
    outer: ringCoordsToCartographics(Cesium, poly.outer),
    holes: poly.holes.map((h) => ringCoordsToCartographics(Cesium, h)),
  }))

  const allCartoRings = []
  for (const p of polyCartoRings) {
    allCartoRings.push(p.outer, ...p.holes)
  }

  const terrainProvider = await waitForTerrainProvider(Cesium, viewer)
  let usePerPositionHeight = false
  try {
    usePerPositionHeight = await sampleSmoothedRiverHeights(
      Cesium,
      viewer,
      terrainProvider,
      allCartoRings
    )
  } catch (err) {
    console.warn('[YanchangRiver] 地形高程抽样失败，回退至 0 高程:', err)
  }

  // 建立河流中心局部 ENU 坐标系（用于 FlowMap 烘焙与着色器精确米制对齐）
  const centerLon = (bbox.xmin + bbox.xmax) * 0.5
  const centerLat = (bbox.ymin + bbox.ymax) * 0.5
  const centerCartesian = Cesium.Cartesian3.fromDegrees(centerLon, centerLat, 0)
  const enuToFixed = Cesium.Transforms.eastNorthUpToFixedFrame(centerCartesian)
  const fixedToEnu = Cesium.Matrix4.inverse(enuToFixed, new Cesium.Matrix4())
  const enuEastWC = Cesium.Matrix4.getColumn(enuToFixed, 0, new Cesium.Cartesian3())
  const enuNorthWC = Cesium.Matrix4.getColumn(enuToFixed, 1, new Cesium.Cartesian3())
  const enuUpWC = Cesium.Matrix4.getColumn(enuToFixed, 2, new Cesium.Cartesian3())

  let minE = Infinity
  let maxE = -Infinity
  let minN = Infinity
  let maxN = -Infinity
  let highestPt = null
  let lowestPt = null
  let maxH = -Infinity
  let minH = Infinity
  const enuScratch = new Cesium.Cartesian3()

  const cartoToEnu2D = (c) => {
    const wc = Cesium.Cartesian3.fromRadians(c.longitude, c.latitude, 0)
    Cesium.Matrix4.multiplyByPoint(fixedToEnu, wc, enuScratch)
    const east = enuScratch.x
    const north = enuScratch.y
    if (east < minE) minE = east
    if (east > maxE) maxE = east
    if (north < minN) minN = north
    if (north > maxN) maxN = north
    const h = c.height || 0
    if (h > maxH) {
      maxH = h
      highestPt = { east, north }
    }
    if (h < minH) {
      minH = h
      lowestPt = { east, north }
    }
    return { east, north }
  }

  const enuPolygons = polyCartoRings.map((p) => ({
    outer: p.outer.map(cartoToEnu2D),
    holes: p.holes.map((h) => h.map(cartoToEnu2D)),
  }))

  // 给 FlowMap 边界留 2% 边缘余量
  const padE = (maxE - minE) * 0.02
  const padN = (maxN - minN) * 0.02
  const bounds = {
    minE: minE - padE,
    maxE: maxE + padE,
    minN: minN - padN,
    maxN: maxN + padN,
    spanE: maxE - minE + padE * 2,
    spanN: maxN - minN + padN * 2,
  }

  // 无高程时回退为西北高 -> 东南低
  if (!usePerPositionHeight || Math.abs(maxH - minH) < 1.0) {
    highestPt = { east: minE, north: maxN }
    lowestPt = { east: maxE, north: minN }
  }

  const normalMapUrl = getOrCreateTileableWaterNormalMap(512)
  const flowMapUrl = bakeRiverFlowMap(enuPolygons, bounds, highestPt, lowestPt, 1024)

  const builtAssets = {
    bbox,
    polyCartoRings,
    usePerPositionHeight,
    centerCartesian,
    fixedToEnu,
    enuEastWC,
    enuNorthWC,
    enuUpWC,
    bounds,
    normalMapUrl,
    flowMapUrl,
  }

  // 仅当真实地形高程采样成功时持久化缓存；若当时地形尚未就绪，下次开启自动重试采样
  if (usePerPositionHeight) {
    cachedRiverAssets = builtAssets
  }
  return builtAssets
}

/**
 * 创建可嵌入 ShaderMap.vue 的「晏场河」FlowMap 双相位水面控制器（1:1 还原原仓库 Primitive 抽样高程方案）
 */
export function createCesiumYanchangRiverEffect({ Cesium, viewer, initialParams = {} }) {
  const params = {
    ...DEFAULT_YANCHANG_RIVER_PARAMS,
    ...initialParams,
  }

  let disposed = false
  let riverPrimitive = null
  let flowMaterial = null
  let assets = null
  let removePreRenderListener = null

  const removeCurrentPrimitive = () => {
    if (!riverPrimitive) return
    try {
      if (viewer && !viewer.isDestroyed()) {
        viewer.scene.primitives.remove(riverPrimitive)
      } else if (typeof riverPrimitive.isDestroyed === 'function' && !riverPrimitive.isDestroyed()) {
        riverPrimitive.destroy()
      }
    } catch {
      // 忽略销毁阶段异常
    }
    riverPrimitive = null
  }

  const flyToRiver = (bbox = assets?.bbox, duration = 1.6) => {
    if (disposed || !viewer || viewer.isDestroyed() || !bbox) return
    const padLon = Math.max((bbox.xmax - bbox.xmin) * 0.35, 0.002)
    const padLat = Math.max((bbox.ymax - bbox.ymin) * 0.35, 0.002)
    viewer.camera.flyTo({
      destination: Cesium.Rectangle.fromDegrees(
        bbox.xmin - padLon,
        bbox.ymin - padLat,
        bbox.xmax + padLon,
        bbox.ymax + padLat
      ),
      duration,
    })
  }

  const start = async () => {
    if (disposed || !viewer || viewer.isDestroyed()) return

    // 先快速获取包围盒并飞抵流域，让地形瓦片同步加载
    const shpData = await loadYanchangShpData()
    if (disposed || !viewer || viewer.isDestroyed()) return
    flyToRiver(shpData.bbox, 1.6)

    // 抽样平滑高程 + 烘焙 / 读取缓存的 FlowMap 与无缝法线贴图
    assets = await ensureYanchangRiverAssets(Cesium, viewer)
    if (disposed || !viewer || viewer.isDestroyed()) return

    flowMaterial = createRiverFlowMaterial({
      Cesium,
      flowMapUrl: assets.flowMapUrl,
      normalMapUrl: assets.normalMapUrl,
      flowBounds: new Cesium.Cartesian4(
        assets.bounds.minE,
        assets.bounds.minN,
        assets.bounds.spanE,
        assets.bounds.spanN
      ),
      initialParams: params,
    })

    const toWorldPositions = (ring) =>
      ring.map((c) => {
        const height = assets.usePerPositionHeight ? (c.height || 0) + 0.8 : 0
        return Cesium.Cartesian3.fromRadians(c.longitude, c.latitude, height)
      })

    const geometryInstances = assets.polyCartoRings.map((p, index) => {
      const outerPositions = toWorldPositions(p.outer)
      const holes = p.holes.map((hole) => new Cesium.PolygonHierarchy(toWorldPositions(hole)))
      return new Cesium.GeometryInstance({
        id: `yanchang_river_${index}`,
        geometry: new Cesium.PolygonGeometry({
          polygonHierarchy: new Cesium.PolygonHierarchy(outerPositions, holes),
          perPositionHeight: assets.usePerPositionHeight,
          vertexFormat: Cesium.MaterialAppearance.MaterialSupport.BASIC.vertexFormat,
        }),
      })
    })

    riverPrimitive = new Cesium.Primitive({
      geometryInstances,
      appearance: new Cesium.MaterialAppearance({
        material: flowMaterial,
        flat: true,
        translucent: true,
        closed: false,
        // 仅在晏场河水面图元上关闭深度测试：当前页面启用了 BaseLayerPicker，
        // Cesium 会隐式开启全局 globe.depthTestAgainstTerrain，导致局部 DEM 起伏切穿平滑水面；
        // 局部关闭 depthTest 可与原项目连续河道效果一致，且不影响全局深度测试与页面其他特效。
        renderState: {
          depthTest: {
            enabled: false,
          },
        },
      }),
      asynchronous: true,
    })

    viewer.scene.primitives.add(riverPrimitive)

    // 每帧同步时间、视空间 ENU 基向量，并在 IAU2006 矩阵加载完成后锁定固定午后太阳方向（不修改全局时钟与光照）
    const startTime = performance.now()
    const fixedSunTime = Cesium.JulianDate.fromIso8601(AFTERNOON_SUN_ISO)
    const sunDirWCScratch = new Cesium.Cartesian3()
    const sunDirENUScratch = new Cesium.Cartesian3()
    const icrfToFixedScratch = new Cesium.Matrix3()
    let sunDirLockedWithIcrf = false

    const syncUniforms = () => {
      if (disposed || !flowMaterial || !viewer || viewer.isDestroyed()) return
      const uniforms = flowMaterial.uniforms
      uniforms.u_time = (performance.now() - startTime) * 0.001
      const viewMatrix = viewer.scene.camera.viewMatrix
      Cesium.Matrix4.multiplyByPoint(viewMatrix, assets.centerCartesian, uniforms.u_enuCenterEC)
      Cesium.Matrix4.multiplyByPointAsVector(viewMatrix, assets.enuEastWC, uniforms.u_enuEastEC)
      Cesium.Matrix4.multiplyByPointAsVector(viewMatrix, assets.enuNorthWC, uniforms.u_enuNorthEC)
      Cesium.Matrix4.multiplyByPointAsVector(viewMatrix, assets.enuUpWC, uniforms.u_enuUpEC)

      if (!sunDirLockedWithIcrf) {
        Cesium.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(
          fixedSunTime,
          sunDirWCScratch
        )
        const icrfToFixed = Cesium.Transforms.computeIcrfToFixedMatrix(
          fixedSunTime,
          icrfToFixedScratch
        )
        if (icrfToFixed) {
          Cesium.Matrix3.multiplyByVector(icrfToFixed, sunDirWCScratch, sunDirWCScratch)
          sunDirLockedWithIcrf = true
        }
        Cesium.Cartesian3.normalize(sunDirWCScratch, sunDirWCScratch)
        Cesium.Matrix4.multiplyByPointAsVector(assets.fixedToEnu, sunDirWCScratch, sunDirENUScratch)
        if (sunDirENUScratch.z < 0.25) sunDirENUScratch.z = 0.45
        Cesium.Cartesian3.normalize(sunDirENUScratch, uniforms.u_sunDirENU)
      }
    }

    syncUniforms()
    removePreRenderListener = viewer.scene.preRender.addEventListener(syncUniforms)
    viewer.scene.requestRender?.()
  }

  const updateParams = (patch = {}) => {
    Object.assign(params, patch)
    if (flowMaterial?.uniforms) {
      if (patch.renderMode !== undefined || patch.debugMode !== undefined) {
        const modeUniforms = resolveModeUniforms(params)
        flowMaterial.uniforms.u_debugMode = modeUniforms.debugMode
        flowMaterial.uniforms.u_enhancedMode = modeUniforms.enhancedMode
      }
      if (patch.flowSpeed !== undefined) {
        flowMaterial.uniforms.u_flowSpeed = Number(patch.flowSpeed)
      }
      if (patch.waveScale !== undefined) {
        flowMaterial.uniforms.u_waveScale = Number(patch.waveScale)
      }
      viewer?.scene?.requestRender?.()
    }
  }

  const dispose = () => {
    disposed = true
    if (typeof removePreRenderListener === 'function') {
      try {
        removePreRenderListener()
      } catch {
        // 忽略移除异常
      }
      removePreRenderListener = null
    }
    removeCurrentPrimitive()
    flowMaterial = null
    assets = null
  }

  return {
    start,
    flyToRiver,
    updateParams,
    dispose,
  }
}
