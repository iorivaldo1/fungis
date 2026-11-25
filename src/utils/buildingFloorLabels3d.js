import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import floorFontData from '@/assets/fonts/msyh_bold_floors.typeface.json'
import {
  BUILDING_MIN_ZOOM,
  DYNAMIC_BUILDING_LAYER_ID,
  DYNAMIC_BUILDING_LAYER_NAME,
  DYNAMIC_BUILDING_SOURCE_ID
} from '@/utils/map3d'

export const FLOOR_LABELS_LAYER_ID = 'mobile-3d-building-floor-labels'

const DEFAULT_HEIGHT_M = 10
const METERS_PER_FLOOR = 3
const ROOF_OFFSET_M = 1.8
const BASE_FONT_SIZE_M = 9.0
const BASE_DEPTH_M = 0.7
const EDGE_THRESHOLD_DEG = 40
const BASE_LINE_WIDTH_PX = 1.85
const MIN_FOOTPRINT_AREA_M2 = 24
const MAX_VISIBLE_LABELS = 260

const font = new FontLoader().parse(floorFontData)

/* ========================================================================== *
 * 多边形几何辅助：计算切片片段面积与屋顶内部视觉中心（Polylabel）
 * 目的：
 *   1. MVT 切片会把跨瓦片边界的建筑切碎，按面积选主片段可避免同一栋楼标出多个数字；
 *   2. 凹多边形（L 型 / U 型 / 回字形）用 Polylabel 求最大内接圆心，保证文字稳稳落在屋顶内。
 * ========================================================================== */

function ringSignedArea(ring) {
  let area = 0
  for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
    area += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1])
  }
  return area * 0.5
}

function pointToSegDistSq(px, py, ax, ay, bx, by) {
  let x = ax
  let y = ay
  let dx = bx - ax
  let dy = by - ay
  if (dx !== 0 || dy !== 0) {
    const t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
    if (t > 1) {
      x = bx
      y = by
    } else if (t > 0) {
      x += dx * t
      y += dy * t
    }
  }
  dx = px - x
  dy = py - y
  return dx * dx + dy * dy
}

function pointToPolygonSignedDist(x, y, rings) {
  let inside = false
  let minDistSq = Infinity

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]
    for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
      const a = ring[i]
      const b = ring[j]
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
        inside = !inside
      }
      const dSq = pointToSegDistSq(x, y, a[0], a[1], b[0], b[1])
      if (dSq < minDistSq) minDistSq = dSq
    }
  }
  return (inside ? 1 : -1) * Math.sqrt(minDistSq)
}

function getPolygonCentroidCell(rings) {
  let area = 0
  let x = 0
  let y = 0
  const outer = rings[0]
  for (let i = 0, len = outer.length, j = len - 1; i < len; j = i++) {
    const a = outer[i]
    const b = outer[j]
    const f = a[0] * b[1] - b[0] * a[1]
    x += (a[0] + b[0]) * f
    y += (a[1] + b[1]) * f
    area += f * 3
  }
  if (area === 0) {
    const p = outer[0] || [0, 0]
    return { x: p[0], y: p[1], h: 0, d: pointToPolygonSignedDist(p[0], p[1], rings), max: 0 }
  }
  const cx = x / area
  const cy = y / area
  return { x: cx, y: cy, h: 0, d: pointToPolygonSignedDist(cx, cy, rings), max: 0 }
}

function findRoofAnchor(geometry) {
  if (!geometry || !geometry.coordinates) return null

  let rings = null
  if (geometry.type === 'Polygon') {
    rings = geometry.coordinates
  } else if (geometry.type === 'MultiPolygon') {
    let bestArea = -1
    for (let i = 0; i < geometry.coordinates.length; i++) {
      const poly = geometry.coordinates[i]
      if (!poly || !poly[0] || poly[0].length < 3) continue
      const a = Math.abs(ringSignedArea(poly[0]))
      if (a > bestArea) {
        bestArea = a
        rings = poly
      }
    }
  }

  if (!rings || !rings[0] || rings[0].length < 3) return null

  const outer = rings[0]
  const areaDeg2 = Math.abs(ringSignedArea(outer))

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < outer.length; i++) {
    const p = outer[i]
    if (p[0] < minX) minX = p[0]
    if (p[1] < minY) minY = p[1]
    if (p[0] > maxX) maxX = p[0]
    if (p[1] > maxY) maxY = p[1]
  }

  const width = maxX - minX
  const height = maxY - minY
  const cellSize = Math.min(width, height)
  if (cellSize === 0) return null

  // 快速路径：若重心已经在多边形内且距边界足够远，直接采用，省去网格细分
  let best = getPolygonCentroidCell(rings)
  const precision = cellSize * 0.08
  if (best.d <= cellSize * 0.12) {
    const h = cellSize * 0.5
    const queue = []
    const SQRT2 = Math.SQRT2
    const makeCell = (x, y, half) => {
      const d = pointToPolygonSignedDist(x, y, rings)
      return { x, y, h: half, d, max: d + half * SQRT2 }
    }

    for (let x = minX; x < maxX; x += cellSize) {
      for (let y = minY; y < maxY; y += cellSize) {
        queue.push(makeCell(x + h, y + h, h))
      }
    }

    const bboxCenter = makeCell(minX + width * 0.5, minY + height * 0.5, 0)
    if (bboxCenter.d > best.d) best = bboxCenter

    let iters = 0
    while (queue.length > 0 && iters < 48) {
      iters++
      let maxIdx = 0
      for (let i = 1; i < queue.length; i++) {
        if (queue[i].max > queue[maxIdx].max) maxIdx = i
      }
      const cell = queue[maxIdx]
      queue[maxIdx] = queue[queue.length - 1]
      queue.pop()

      if (cell.d > best.d) best = cell
      if (cell.max - best.d <= precision) continue

      const half = cell.h * 0.5
      queue.push(makeCell(cell.x - half, cell.y - half, half))
      queue.push(makeCell(cell.x + half, cell.y - half, half))
      queue.push(makeCell(cell.x - half, cell.y + half, half))
      queue.push(makeCell(cell.x + half, cell.y + half, half))
    }
  }

  const cosLat = Math.max(0.2, Math.cos((best.y * Math.PI) / 180))
  const mPerDegLat = 111320
  const mPerDegLng = mPerDegLat * cosLat
  const areaM2 = areaDeg2 * mPerDegLat * mPerDegLng
  const radiusM = Math.max(0, best.d * mPerDegLng)

  return { lng: best.x, lat: best.y, areaDeg2, areaM2, radiusM }
}

/* ========================================================================== *
 * 3D 透明玻璃字芯 + 边缘发光 Shader 材质
 * ========================================================================== */

function createGlassBodyMaterial({ coreColor, edgeColor }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreColor) },
      uEdgeColor: { value: new THREE.Color(edgeColor) },
      uViewDir: { value: new THREE.Vector3(0, 1, 0.8).normalize() },
      uOpacity: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying float vHeightNorm;

      void main() {
        mat3 normMat = mat3(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz);
        vWorldNormal = normalize(normMat * normal);
        vHeightNorm = clamp(position.z / ${BASE_FONT_SIZE_M.toFixed(2)}, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      uniform vec3 uViewDir;
      uniform float uOpacity;

      varying vec3 vWorldNormal;
      varying float vHeightNorm;

      void main() {
        vec3 n = normalize(vWorldNormal);
        float ndotv = abs(dot(n, normalize(uViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 1.85);

        vec3 color = mix(uCoreColor, uEdgeColor, clamp(fresnel * 0.85 + vHeightNorm * 0.35, 0.0, 1.0));
        float alpha = mix(0.16, 0.46, fresnel) * uOpacity;

        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide
  })
}

/**
 * 基于 LineMaterial 的单 Pass 边缘发光材质：
 * 利用 LineSegments2 自带的横向/端点距离场 (vUv.x, vUv.y)，
 * 在同一条宽线内同时渲染出「外层柔光晕 + 内层高亮棱芯」。
 */
function createGlowingEdgeMaterial({ haloColor, coreColor, linewidthPx }) {
  const mat = new LineMaterial({
    color: haloColor,
    linewidth: linewidthPx,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    depthTest: true,
    worldUnits: false
  })

  mat.userData.uHaloColor = { value: new THREE.Color(haloColor) }
  mat.userData.uCoreColor = { value: new THREE.Color(coreColor) }
  mat.userData.uGlobalOpacity = { value: 1.0 }

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHaloColor = mat.userData.uHaloColor
    shader.uniforms.uCoreColor = mat.userData.uCoreColor
    shader.uniforms.uGlobalOpacity = mat.userData.uGlobalOpacity

    shader.fragmentShader =
      `
      uniform vec3 uHaloColor;
      uniform vec3 uCoreColor;
      uniform float uGlobalOpacity;
      ` +
      shader.fragmentShader.replace(
        'gl_FragColor = vec4( diffuseColor.rgb, alpha );',
        `
        float edgeX = vUv.x;
        float edgeY = (abs(vUv.y) > 1.0) ? (vUv.y > 0.0 ? vUv.y - 1.0 : vUv.y + 1.0) : 0.0;
        float dist = sqrt(edgeX * edgeX + edgeY * edgeY);
        if (dist > 1.0) discard;

        float core = 1.0 - smoothstep(0.18, 0.44, dist);
        float halo = exp(-dist * dist * 4.0) * (1.0 - smoothstep(0.75, 1.0, dist));

        vec3 glowRgb = mix(uHaloColor, uCoreColor, core);
        float glowAlpha = clamp(halo * 0.85 + core * 0.98, 0.0, 1.0) * alpha * uGlobalOpacity;
        gl_FragColor = vec4(glowRgb, glowAlpha);
        `
      )
  }
  mat.customProgramCacheKey = () => 'building-floor-glow-edge-v1'

  return mat
}

/* ========================================================================== *
 * 几何体缓存池与 Three.js CustomLayer 工厂
 * ========================================================================== */

export function createBuildingFloorLabelsLayer(options = {}) {
  const layerId = options.id || FLOOR_LABELS_LAYER_ID

  const geometryCache = new Map()

  const getCachedLabelGeometries = (label) => {
    if (geometryCache.has(label)) return geometryCache.get(label)

    const bodyGeo = new TextGeometry(label, {
      font,
      size: BASE_FONT_SIZE_M,
      depth: BASE_DEPTH_M,
      curveSegments: 5,
      bevelEnabled: false
    })

    // 居中 X/Z，底部贴合 Y=0，再绕 X 轴立起，使 MapLibre 世界空间中 +Z 朝上
    bodyGeo.computeBoundingBox()
    const bb = bodyGeo.boundingBox
    const cx = (bb.min.x + bb.max.x) * 0.5
    const cz = (bb.min.z + bb.max.z) * 0.5
    bodyGeo.translate(-cx, -bb.min.y, -cz)
    bodyGeo.rotateX(Math.PI * 0.5)
    bodyGeo.computeBoundingBox()
    bodyGeo.computeBoundingSphere()

    const widthM = bb.max.x - bb.min.x

    const rawEdges = new THREE.EdgesGeometry(bodyGeo, EDGE_THRESHOLD_DEG)
    const lineGeo = new LineSegmentsGeometry().fromEdgesGeometry(rawEdges)
    rawEdges.dispose()

    const entry = { bodyGeo, lineGeo, widthM }
    geometryCache.set(label, entry)
    return entry
  }

  // 普通建筑（浅灰蓝白膜屋顶上的电光青蓝透明发光字）
  const normalBodyMat = createGlassBodyMaterial({
    coreColor: 0x0369a1,
    edgeColor: 0x38bdf8
  })
  const normalEdgeMat = createGlowingEdgeMaterial({
    haloColor: 0x0284c7,
    coreColor: 0xe0f2fe,
    linewidthPx: BASE_LINE_WIDTH_PX
  })

  // 选中态建筑（与 #2563eb 选中建筑体形成对比的暖金发光字）
  const selectedBodyMat = createGlassBodyMaterial({
    coreColor: 0xd97706,
    edgeColor: 0xfde047
  })
  const selectedEdgeMat = createGlowingEdgeMaterial({
    haloColor: 0xf59e0b,
    coreColor: 0xfef9c3,
    linewidthPx: BASE_LINE_WIDTH_PX * 1.15
  })

  let map = null
  let renderer = null
  let scene = null
  let camera = null
  let maplibreglRef = null

  let selectedId = null
  const buildingOverrides = new Map()
  let activeBuildings = []
  const labelNodePool = []

  // 复用临时矩阵对象，避免每帧分配内存
  const originMatrix = new THREE.Matrix4()
  const projMatrix64 = new THREE.Matrix4()
  const originScaleVec = new THREE.Vector3()

  let syncTimer = null
  let disposed = false
  let lastViewportW = 0
  let lastViewportH = 0
  let lastDpr = 0

  const getOrCreateLabelNode = (index) => {
    if (index < labelNodePool.length) return labelNodePool[index]

    const group = new THREE.Group()
    const bodyMesh = new THREE.Mesh(undefined, normalBodyMat)
    const edgeLines = new LineSegments2(undefined, normalEdgeMat)

    bodyMesh.frustumCulled = false
    edgeLines.frustumCulled = false
    bodyMesh.renderOrder = 1
    edgeLines.renderOrder = 2

    group.add(bodyMesh, edgeLines)
    group.userData = { bodyMesh, edgeLines }
    scene.add(group)
    labelNodePool.push(group)
    return group
  }

  const syncSceneNodes = () => {
    if (!scene || !maplibreglRef) return

    for (let i = 0; i < activeBuildings.length; i++) {
      const b = activeBuildings[i]
      const node = getOrCreateLabelNode(i)
      const { bodyMesh, edgeLines } = node.userData
      const { bodyGeo, lineGeo, widthM } = getCachedLabelGeometries(b.label)

      if (bodyMesh.geometry !== bodyGeo) bodyMesh.geometry = bodyGeo
      if (edgeLines.geometry !== lineGeo) edgeLines.geometry = lineGeo

      const isSelected =
        selectedId !== null && (b.featureId === selectedId || b.gid === String(selectedId))

      bodyMesh.material = isSelected ? selectedBodyMat : normalBodyMat
      edgeLines.material = isSelected ? selectedEdgeMat : normalEdgeMat

      const mc = maplibreglRef.MercatorCoordinate.fromLngLat([b.lng, b.lat], b.height + ROOF_OFFSET_M)
      const meterScale = mc.meterInMercatorCoordinateUnits()

      let sizeFactor = 1.0
      if (b.radiusM > 0 && widthM > 0) {
        const maxAllowedWidth = Math.max(10.0, b.radiusM * 2.5)
        if (widthM > maxAllowedWidth) {
          sizeFactor = Math.max(0.55, maxAllowedWidth / widthM)
        }
      }
      if (isSelected) sizeFactor = Math.max(sizeFactor, 1.15)

      b.mcX = mc.x
      b.mcY = mc.y
      b.mcZ = mc.z
      b.meterScale = meterScale
      b.sizeFactor = sizeFactor
      node.visible = true
    }

    for (let i = activeBuildings.length; i < labelNodePool.length; i++) {
      labelNodePool[i].visible = false
    }
  }

  const syncBuildings = () => {
    if (disposed || !map) return

    if (map.getZoom() < BUILDING_MIN_ZOOM) {
      if (activeBuildings.length > 0) {
        activeBuildings = []
        syncSceneNodes()
      }
      return
    }

    let features
    try {
      if (!map.getLayer(DYNAMIC_BUILDING_LAYER_ID)) return
      features = map.queryRenderedFeatures({ layers: [DYNAMIC_BUILDING_LAYER_ID] })
    } catch (err) {
      return
    }

    const deduped = new Map()
    for (let i = 0; i < features.length; i++) {
      const f = features[i]
      const props = f.properties || {}
      const rawId = f.id != null ? f.id : props.gid
      if (rawId == null) continue

      const gid = String(props.gid != null ? props.gid : rawId)
      const anchor = findRoofAnchor(f.geometry)
      if (!anchor || anchor.areaM2 < MIN_FOOTPRINT_AREA_M2) continue

      // 同一建筑跨瓦片时，只保留在视口中占比最大的多边形片段
      const prev = deduped.get(gid)
      if (prev && prev.areaDeg2 >= anchor.areaDeg2) continue

      let state = null
      if (f.id != null) {
        try {
          state = map.getFeatureState({
            source: DYNAMIC_BUILDING_SOURCE_ID,
            sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
            id: f.id
          })
        } catch (err) {
          state = null
        }
      }

      const override = buildingOverrides.get(gid)
      const height =
        (override && override.height) ||
        (state && typeof state.height === 'number' ? state.height : null) ||
        parseFloat(props.height) ||
        DEFAULT_HEIGHT_M

      const floors =
        (override && override.floors) ||
        (state && typeof state.floors === 'number' ? state.floors : null) ||
        parseInt(props.floors, 10) ||
        Math.max(1, Math.round(height / METERS_PER_FLOOR))

      deduped.set(gid, {
        gid,
        featureId: f.id != null ? f.id : gid,
        lng: anchor.lng,
        lat: anchor.lat,
        areaDeg2: anchor.areaDeg2,
        radiusM: anchor.radiusM,
        height,
        floors,
        label: `${floors}层`,
        mcX: 0,
        mcY: 0,
        mcZ: 0,
        meterScale: 1,
        sizeFactor: 1
      })
    }

    let list = Array.from(deduped.values())
    if (list.length > MAX_VISIBLE_LABELS) {
      const center = map.getCenter()
      list.sort((a, b) => {
        const da = (a.lng - center.lng) ** 2 + (a.lat - center.lat) ** 2
        const db = (b.lng - center.lng) ** 2 + (b.lat - center.lat) ** 2
        return da - db
      })
      list = list.slice(0, MAX_VISIBLE_LABELS)
    }

    activeBuildings = list
    syncSceneNodes()
    map.triggerRepaint()
  }

  const scheduleSync = () => {
    if (disposed || syncTimer !== null) return
    syncTimer = setTimeout(() => {
      syncTimer = null
      syncBuildings()
    }, 120)
  }

  const handleSourceData = (e) => {
    if (e && e.sourceId === DYNAMIC_BUILDING_SOURCE_ID && e.isSourceLoaded) {
      scheduleSync()
    }
  }

  const handleImmediateSync = () => {
    if (syncTimer !== null) {
      clearTimeout(syncTimer)
      syncTimer = null
    }
    syncBuildings()
  }

  const layer = {
    id: layerId,
    type: 'custom',
    renderingMode: '3d',

    onAdd(glMap, gl) {
      map = glMap
      maplibreglRef = window.maplibregl

      scene = new THREE.Scene()
      camera = new THREE.Camera()
      camera.matrixAutoUpdate = false
      camera.matrixWorldInverse.identity()

      renderer = new THREE.WebGLRenderer({
        canvas: glMap.getCanvas(),
        context: gl,
        antialias: true
      })
      renderer.autoClear = false

      glMap.on('move', scheduleSync)
      glMap.on('moveend', handleImmediateSync)
      glMap.on('zoomend', handleImmediateSync)
      glMap.on('sourcedata', handleSourceData)
      glMap.on('idle', handleImmediateSync)
      glMap.on('resize', handleImmediateSync)

      handleImmediateSync()
    },

    render(gl, matrix) {
      if (disposed || !map || !renderer || !scene || !camera || !maplibreglRef) return
      if (activeBuildings.length === 0) return

      const zoom = map.getZoom()
      if (zoom < BUILDING_MIN_ZOOM) return

      const canvas = map.getCanvas()
      const drawW = canvas.width
      const drawH = canvas.height
      const cssW = canvas.clientWidth || drawW
      const dpr = drawW / cssW

      if (drawW !== lastViewportW || drawH !== lastViewportH || dpr !== lastDpr) {
        lastViewportW = drawW
        lastViewportH = drawH
        lastDpr = dpr
        renderer.setPixelRatio(1)
        renderer.setSize(drawW, drawH, false)
        normalEdgeMat.linewidth = BASE_LINE_WIDTH_PX * dpr
        selectedEdgeMat.linewidth = BASE_LINE_WIDTH_PX * 1.15 * dpr
      }

      const fade = THREE.MathUtils.clamp((zoom - BUILDING_MIN_ZOOM) / 0.35, 0.3, 1.0)
      normalBodyMat.uniforms.uOpacity.value = fade
      selectedBodyMat.uniforms.uOpacity.value = fade
      normalEdgeMat.userData.uGlobalOpacity.value = fade
      selectedEdgeMat.userData.uGlobalOpacity.value = fade

      const bearingRad = THREE.MathUtils.degToRad(map.getBearing())
      const pitchRad = THREE.MathUtils.degToRad(map.getPitch())
      const sinPitch = Math.sin(pitchRad)
      const cosPitch = Math.cos(pitchRad)
      const viewX = -Math.sin(bearingRad) * sinPitch
      const viewY = Math.cos(bearingRad) * sinPitch
      const viewZ = cosPitch
      normalBodyMat.uniforms.uViewDir.value.set(viewX, viewY, viewZ).normalize()
      selectedBodyMat.uniforms.uViewDir.value.set(viewX, viewY, viewZ).normalize()

      // 关键精度修正：
      // 归一化墨卡托坐标 (~0.78) 经 Float32 上传后 ULP ≈ 6e-8 (~2 米)，会直接把文字顶点拉成乱码块。
      // 这里在 JS 64 位双精度下先将投影矩阵平移缩放到「视口中心局部米制坐标系」，
      // 使得每个建筑标签的坐标与缩放均落在 [-1000, +1000] 米量级，Float32 精度优于 0.1 毫米。
      const center = map.getCenter()
      const originMc = maplibreglRef.MercatorCoordinate.fromLngLat([center.lng, center.lat], 0)
      const originMeterScale = originMc.meterInMercatorCoordinateUnits()

      originMatrix.makeTranslation(originMc.x, originMc.y, 0)
      originMatrix.scale(originScaleVec.set(originMeterScale, originMeterScale, originMeterScale))
      projMatrix64.fromArray(matrix).multiply(originMatrix)

      camera.projectionMatrix.copy(projMatrix64)
      camera.matrixWorldInverse.identity()

      for (let i = 0; i < activeBuildings.length; i++) {
        const b = activeBuildings[i]
        const node = labelNodePool[i]
        const dx = (b.mcX - originMc.x) / originMeterScale
        const dy = (b.mcY - originMc.y) / originMeterScale
        const dz = b.mcZ / originMeterScale
        const relScale = (b.meterScale / originMeterScale) * b.sizeFactor

        node.position.set(dx, dy, dz)
        node.scale.setScalar(relScale)
        node.rotation.set(0, 0, bearingRad)
      }

      renderer.resetState()
      renderer.render(scene, camera)
    },

    onRemove(glMap) {
      cleanup(glMap)
    }
  }

  function cleanup(targetMap) {
    if (disposed) return
    disposed = true

    if (syncTimer !== null) {
      clearTimeout(syncTimer)
      syncTimer = null
    }

    const m = targetMap || map
    if (m) {
      m.off('move', scheduleSync)
      m.off('moveend', handleImmediateSync)
      m.off('zoomend', handleImmediateSync)
      m.off('sourcedata', handleSourceData)
      m.off('idle', handleImmediateSync)
      m.off('resize', handleImmediateSync)
    }

    geometryCache.forEach(({ bodyGeo, lineGeo }) => {
      bodyGeo.dispose()
      lineGeo.dispose()
    })
    geometryCache.clear()

    normalBodyMat.dispose()
    normalEdgeMat.dispose()
    selectedBodyMat.dispose()
    selectedEdgeMat.dispose()

    labelNodePool.length = 0
    activeBuildings = []
    buildingOverrides.clear()

    if (renderer) {
      renderer.dispose()
      renderer = null
    }
    scene = null
    camera = null
    map = null
  }

  return {
    layer,
    setSelectedBuilding(id) {
      selectedId = id != null ? id : null
      if (!disposed && map) {
        syncSceneNodes()
        map.triggerRepaint()
      }
    },
    updateBuildingOverride(gid, data) {
      if (!gid || !data) return
      buildingOverrides.set(String(gid), {
        floors: data.floors,
        height: data.height
      })
      if (!disposed && map) {
        handleImmediateSync()
      }
    },
    syncNow: handleImmediateSync,
    dispose() {
      cleanup(map)
    }
  }
}
