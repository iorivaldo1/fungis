/**
 * 河流拟真双模式与多河道无缝交汇模拟场景
 *
 * 优化与特性：
 * 1. 兼容 ArcGIS `paths`（单条大渡河）与标准 GeoJSON `LineString` / `MultiLineString`（多条干支流水系），
 *    在控制面板中提供「单条河流 / 多条河流」实时切换（不打断当前视角，双缓存零等待）；
 * 2. 按河流等级（level）与流量（flow）自动分级映射河宽、水深与流速，并识别交汇端点消除支流端帽缺口；
 * 3. 双 Float32 数据贴图烘焙：
 *    - riverHeightTexture: R=软融合水面高程, G=平滑联合归一化跨河比, B=河道水深尺度, A=有效端帽距离
 *    - riverFlowTexture:   R=平滑流向 X, G=平滑流向 Z, B=局部流速倍率, A=交汇混合度 confluenceFactor
 * 4. 水面采用世界空间双相位 Flow-Mapping（贴图驱动 / 纯程序化 GLSL 双模式无缝支持交汇口）；
 * 5. 地形默认带 DOM 影像光照与自适应干支流河宽的湿岸带，支持一键切线框，并具备完整 GPU 显存释放。
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { riverVS, riverFS, createRiverTerrainMaterial } from '@/assets/shaders/RiverShader.js'
import { loadDem, loadDomTexture, createHeightTexture } from './terrainLoader.js'

const SUN_DIR = new THREE.Vector3(0.55, 0.82, 0.45).normalize()
const CONTROL_STYLE_ID = 'fungis-river-hud-style'

const RIVER_DATASETS = {
    single: {
        url: '/json/river.json',
        label: '单条河流',
        defaultHalfWidth: 30.0,
        defaultDepth: 0.02
    },
    multi: {
        url: '/json/rivers.json',
        label: '多条河流',
        defaultHalfWidth: 30.0,
        defaultDepth: 0.02
    }
}

const smoothstep = (edge0, edge1, x) => {
    const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1)
    return t * t * (3 - 2 * t)
}

// 多项式平滑最小值（smin）：让交汇口处两条河道的岸线自然圆角过渡，消除硬拐角
const sminPoly = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k
    return Math.min(a, b) - h * h * k * 0.25
}

const detectSoftwareWebGL = () => {
    try {
        const probeCanvas = document.createElement('canvas')
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl')
        if (!gl) return true
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        const rendererStr = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr)
    } catch {
        return false
    }
}

const ensureControlStyles = () => {
    if (document.getElementById(CONTROL_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = CONTROL_STYLE_ID
    style.textContent = `
        .river-hud {
            position: absolute;
            top: 18px;
            right: 18px;
            z-index: 460;
            width: 248px;
            border-radius: 12px;
            background: rgba(15, 23, 42, 0.94);
            border: 1px solid rgba(148, 163, 184, 0.22);
            box-shadow: 0 14px 36px rgba(2, 6, 23, 0.55);
            color: #e2e8f0;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 12px;
            overflow: hidden;
            user-select: none;
            pointer-events: auto;
        }
        .river-hud.is-collapsed {
            width: auto;
        }
        .river-hud-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 9px 12px;
            background: rgba(30, 41, 59, 0.72);
            border-bottom: 1px solid rgba(148, 163, 184, 0.16);
            cursor: pointer;
        }
        .river-hud.is-collapsed .river-hud-header {
            border-bottom: none;
        }
        .river-hud-title {
            font-size: 12.5px;
            font-weight: 600;
            letter-spacing: 0.02em;
            color: #f1f5f9;
            white-space: nowrap;
        }
        .river-hud-toggle {
            background: transparent;
            border: none;
            color: #94a3b8;
            font-size: 11px;
            cursor: pointer;
            padding: 2px 4px;
            line-height: 1;
        }
        .river-hud-toggle:hover {
            color: #38bdf8;
        }
        .river-hud-body {
            padding: 11px 12px 12px;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .river-hud.is-collapsed .river-hud-body {
            display: none;
        }
        .river-group {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }
        .river-group-label {
            font-size: 11px;
            font-weight: 600;
            color: #94a3b8;
            letter-spacing: 0.03em;
        }
        .river-seg {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 3px;
            padding: 3px;
            border-radius: 8px;
            background: rgba(2, 6, 23, 0.6);
            border: 1px solid rgba(148, 163, 184, 0.16);
        }
        .river-seg-btn {
            border: none;
            border-radius: 6px;
            padding: 6px 8px;
            background: transparent;
            color: #94a3b8;
            font-size: 11.5px;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 0.15s ease, color 0.15s ease;
        }
        .river-seg-btn:hover {
            color: #e2e8f0;
        }
        .river-seg-btn:disabled {
            opacity: 0.6;
            cursor: wait;
        }
        .river-seg-btn.active {
            background: rgba(56, 189, 248, 0.18);
            color: #38bdf8;
            font-weight: 600;
            box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.35);
        }
        .river-sliders {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .river-field {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }
        .river-field-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            color: #cbd5e1;
            font-size: 11.5px;
        }
        .river-field-val {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-variant-numeric: tabular-nums;
            font-size: 11px;
            color: #38bdf8;
        }
        .river-range {
            width: 100%;
            height: 4px;
            margin: 0;
            accent-color: #38bdf8;
            cursor: pointer;
        }
        .river-reset-btn {
            width: 100%;
            border: 1px solid rgba(148, 163, 184, 0.24);
            border-radius: 7px;
            padding: 6px 8px;
            background: rgba(30, 41, 59, 0.78);
            color: #e2e8f0;
            font-size: 11.5px;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 0.15s ease, border-color 0.15s ease;
        }
        .river-reset-btn:hover {
            background: rgba(51, 65, 85, 0.9);
            border-color: rgba(148, 163, 184, 0.42);
        }
    `
    document.head.appendChild(style)
}

/**
 * 兼容提取 ArcGIS paths 与 GeoJSON LineString / MultiLineString 折线坐标
 */
const extractFeaturePaths = (feature) => {
    const geom = feature && feature.geometry
    if (!geom) return []
    if (Array.isArray(geom.paths)) {
        return geom.paths.filter((p) => Array.isArray(p) && p.length >= 2)
    }
    if (geom.type === 'LineString' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
        return [geom.coordinates]
    }
    if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
        return geom.coordinates.filter((p) => Array.isArray(p) && p.length >= 2)
    }
    return []
}

/**
 * 依据河道等级（level）与流量（flow）计算干支流差异化河宽、水深、流速与汇流主导权重
 */
const computeRiverChannelProfile = (feature, defaultHalfWidth, defaultDepth) => {
    const props = feature && (feature.properties || feature.attributes)
    const rawFlow = props && props.flow !== undefined && props.flow !== null && props.flow !== ''
        ? Number.parseFloat(props.flow)
        : Number.NaN
    const rawLevel = props && props.level !== undefined && props.level !== null && props.level !== ''
        ? Number.parseInt(props.level, 10)
        : Number.NaN

    // 无等级与流量属性时（例如原有单条 river.json），保持原河道基准尺寸
    if (!Number.isFinite(rawFlow) && !Number.isFinite(rawLevel)) {
        return {
            halfWidth: defaultHalfWidth,
            depth: defaultDepth,
            depthScale: 1.0,
            speedScale: 1.0,
            flowWeight: 1.0
        }
    }

    let flowVal = rawFlow
    if (!Number.isFinite(flowVal)) {
        // 缺少 flow 时按河道等级兜底估算
        if (rawLevel <= 3) flowVal = 1200
        else if (rawLevel === 4) flowVal = 20
        else flowVal = 3
    }

    // 对数平滑归一化到 [0, 1]：兼顾 0.65 ~ 1545 的宽动态范围，同时保证细支流不断线
    const logMin = Math.log10(1.0)
    const logMax = Math.log10(1600.0)
    const t = Math.min(Math.max((Math.log10(Math.max(flowVal, 0.3) + 0.7) - logMin) / (logMax - logMin), 0), 1)

    const halfWidth = 10.5 + t * 21.5            // 细沟 ~11.4px, 中型支流 ~21px, 大渡河干流 ~32px
    const depth = 0.009 + t * 0.013              // 浅沟 0.009 ~ 干流 0.022
    const depthScale = depth / defaultDepth      // 用于片元光学吸收与阈值自适应
    const speedScale = 0.86 + t * 0.28           // 支流轻快、干流澎湃
    const flowWeight = 0.32 + t * 1.68           // 汇合区干流对支流的裹挟偏转权重

    return { halfWidth, depth, depthScale, speedScale, flowWeight }
}

/**
 * 双线性采样 DEM 连续高程（消除整数像素取整导致的河面微小锯齿）
 */
const sampleDemHeight = (heightData, demWidth, demHeight, texX, texZ) => {
    const x0 = Math.min(Math.max(Math.floor(texX), 0), demWidth - 1)
    const z0 = Math.min(Math.max(Math.floor(texZ), 0), demHeight - 1)
    const x1 = Math.min(x0 + 1, demWidth - 1)
    const z1 = Math.min(z0 + 1, demHeight - 1)
    const fx = texX - x0
    const fz = texZ - z0
    const h00 = heightData[z0 * demWidth + x0] || 0
    const h10 = heightData[z0 * demWidth + x1] || 0
    const h01 = heightData[z1 * demWidth + x0] || 0
    const h11 = heightData[z1 * demWidth + x1] || 0
    const top = h00 * (1 - fx) + h10 * fx
    const bot = h01 * (1 - fx) + h11 * fx
    return top * (1 - fz) + bot * fz
}

export const create = ({ host, setLoading, hud }) => {
    const isSoftwareGl = detectSoftwareWebGL()

    let scene, camera, renderer, controls
    let frameId = 0
    let fenceTimerId = 0
    let terrainGeo, riverGeo
    let terrainMat, riverMat
    let heightTexture, domTexture
    let waterNormalMapTex, foamMapTex, waterSpecularMapTex
    let hudEl = null

    let demContext = null
    let switchToken = 0
    const riverTextureCache = {
        single: null,
        multi: null
    }

    let disposed = false
    let contextLost = false
    const clock = new THREE.Clock()

    const defaultRenderParams = {
        surfaceMode: 0,      // 0: 贴图驱动, 1: 纯程序化 GLSL
        wireframe: false,    // false: DOM 实体地形, true: 网格线框
        flowSpeed: 1.0,
        waterLevelOffset: 0.0,
        waveStrength: 1.0,
        foamIntensity: 0.85
    }
    const params = {
        dataset: 'single',   // 默认单条河流，切换不打断当前视角
        ...defaultRenderParams
    }

    const syncUniforms = () => {
        if (riverMat) {
            riverMat.uniforms.uSurfaceMode.value = params.surfaceMode
            riverMat.uniforms.uWaterLevelOffset.value = params.waterLevelOffset
            riverMat.uniforms.uWaveStrength.value = params.waveStrength
            riverMat.uniforms.uFoamIntensity.value = params.foamIntensity
            riverMat.uniforms.uWireframeTerrain.value = params.wireframe ? 1.0 : 0.0
        }
        if (terrainMat) {
            terrainMat.wireframe = params.wireframe
            terrainMat.uniforms.uWireframeMode.value = params.wireframe ? 1.0 : 0.0
            terrainMat.uniforms.uWaterLevelOffset.value = params.waterLevelOffset
        }
    }

    const applyRiverTextures = (bundle) => {
        if (!bundle) return
        if (riverMat) {
            riverMat.uniforms.riverHeightMap.value = bundle.heightTexture
            riverMat.uniforms.riverFlowMap.value = bundle.flowTexture
        }
        if (terrainMat) {
            terrainMat.uniforms.uRiverHeightMap.value = bundle.heightTexture
        }
    }

    const initScene = () => {
        scene = new THREE.Scene()
        scene.background = new THREE.Color(0x0b1622)
        scene.fog = new THREE.FogExp2(0x0b1622, 0.024)

        const width = host.clientWidth || window.innerWidth
        const height = host.clientHeight || window.innerHeight
        camera = new THREE.PerspectiveCamera(56, width / height, 0.05, 500)
        camera.position.set(-0.39, 1.21, 4.18)

        renderer = new THREE.WebGLRenderer({
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance'
        })
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.06
        renderer.setSize(width, height)
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2))
        host.appendChild(renderer.domElement)

        controls = new OrbitControls(camera, renderer.domElement)
        controls.enableDamping = !isSoftwareGl
        controls.dampingFactor = 0.06
        controls.maxPolarAngle = Math.PI * 0.49
        controls.minDistance = 0.5
        controls.maxDistance = 30
        controls.target.set(-1.36, -0.07, 2.32)
        controls.update()

        scene.add(new THREE.HemisphereLight(0x8ec5ff, 0x26322b, 0.45))
        const directionalLight = new THREE.DirectionalLight(0xfff4df, 0.95)
        directionalLight.position.copy(SUN_DIR).multiplyScalar(15)
        scene.add(directionalLight)

        hud.visible = true
    }

    /**
     * 烘焙多河道双数据贴图（支持交汇处高程软融合、平滑 2D 流场、去端帽裁切与交汇混合度计算）
     */
    const bakeRiverTextures = async (datasetKey) => {
        if (riverTextureCache[datasetKey]) {
            return riverTextureCache[datasetKey]
        }
        const cfg = RIVER_DATASETS[datasetKey]
        if (!cfg || !demContext) return null

        const { geoExtent, heightData, demWidth, demHeight } = demContext
        const { defaultHalfWidth, defaultDepth } = cfg
        const marginRatio = 1.28

        const heightTexData = new Float32Array(demWidth * demHeight * 4)
        const flowTexData = new Float32Array(demWidth * demHeight * 4)

        for (let i = 0; i < demWidth * demHeight; i++) {
            const i4 = i * 4
            heightTexData[i4] = -1.0
            heightTexData[i4 + 1] = 999.0
            heightTexData[i4 + 2] = 1.0
            heightTexData[i4 + 3] = 999.0

            flowTexData[i4] = 0.0
            flowTexData[i4 + 1] = 1.0
            flowTexData[i4 + 2] = 1.0
            flowTexData[i4 + 3] = 0.0
        }

        try {
            const response = await fetch(cfg.url)
            if (!response.ok) throw new Error(`河道数据加载失败 (${cfg.url}): HTTP ${response.status}`)
            const data = await response.json()
            if (disposed) return null

            const invLonRange = 1 / (geoExtent.maxLon - geoExtent.minLon)
            const invLatRange = 1 / (geoExtent.maxLat - geoExtent.minLat)

            // 1. 解析每条河道折线、计算分级参数与平滑顶点切向
            const rivers = []
            if (data.features && Array.isArray(data.features)) {
                data.features.forEach((feature) => {
                    const paths = extractFeaturePaths(feature)
                    if (!paths.length) return
                    const profile = computeRiverChannelProfile(feature, defaultHalfWidth, defaultDepth)

                    paths.forEach((path) => {
                        const points = []
                        for (let i = 0; i < path.length; i++) {
                            const [lon, lat] = path[i]
                            const normalizedX = (lon - geoExtent.minLon) * invLonRange
                            const normalizedZ = (lat - geoExtent.minLat) * invLatRange
                            const texX = Math.min(Math.max(normalizedX, 0), 1) * (demWidth - 1)
                            const texZ = Math.min(Math.max(1 - normalizedZ, 0), 1) * (demHeight - 1)

                            // 去重极近重叠点，避免零长度线段破坏法向/切向
                            if (points.length > 0) {
                                const prev = points[points.length - 1]
                                if (Math.hypot(texX - prev.x, texZ - prev.z) < 1e-4) continue
                            }

                            const terrainHeight = sampleDemHeight(heightData, demWidth, demHeight, texX, texZ)
                            points.push({
                                x: texX,
                                z: texZ,
                                terrainHeight,
                                waterHeight: terrainHeight + profile.depth,
                                tx: 0,
                                tz: 1,
                                cumLen: 0
                            })
                        }

                        if (points.length < 2) return

                        // 计算沿程累计长度与平滑顶点单位切向（消除弯道处的折线流向折角）
                        let totalLen = 0
                        for (let i = 0; i < points.length; i++) {
                            if (i > 0) {
                                totalLen += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z)
                                points[i].cumLen = totalLen
                            }
                            let sx = 0
                            let sz = 0
                            if (i > 0) {
                                const dx = points[i].x - points[i - 1].x
                                const dz = points[i].z - points[i - 1].z
                                const l = Math.hypot(dx, dz) || 1
                                sx += dx / l
                                sz += dz / l
                            }
                            if (i < points.length - 1) {
                                const dx = points[i + 1].x - points[i].x
                                const dz = points[i + 1].z - points[i].z
                                const l = Math.hypot(dx, dz) || 1
                                sx += dx / l
                                sz += dz / l
                            }
                            const sl = Math.hypot(sx, sz)
                            points[i].tx = sl > 1e-5 ? sx / sl : 0
                            points[i].tz = sl > 1e-5 ? sz / sl : 1
                        }

                        rivers.push({
                            id: rivers.length,
                            points,
                            totalLen,
                            ...profile,
                            startIsConfluence: false,
                            endIsConfluence: false
                        })
                    })
                })
            }

            // 2. 自动识别交汇端点：抑制汇入口端帽误裁切，并将支流末段水面平顺衔接至受纳干流高程
            const findNearestOnOtherRivers = (pt, selfId) => {
                let bestDistSq = Infinity
                let bestWaterH = pt.waterHeight
                let bestRiver = null

                for (let ri = 0; ri < rivers.length; ri++) {
                    const other = rivers[ri]
                    if (other.id === selfId) continue
                    const pts = other.points
                    for (let i = 0; i < pts.length - 1; i++) {
                        const a = pts[i]
                        const b = pts[i + 1]
                        const dx = b.x - a.x
                        const dz = b.z - a.z
                        const lenSq = dx * dx + dz * dz
                        let t = lenSq > 1e-8 ? ((pt.x - a.x) * dx + (pt.z - a.z) * dz) / lenSq : 0
                        if (t < 0) t = 0
                        else if (t > 1) t = 1
                        const cx = a.x + t * dx
                        const cz = a.z + t * dz
                        const dSq = (pt.x - cx) * (pt.x - cx) + (pt.z - cz) * (pt.z - cz)
                        if (dSq < bestDistSq) {
                            bestDistSq = dSq
                            bestWaterH = a.waterHeight + t * (b.waterHeight - a.waterHeight)
                            bestRiver = other
                        }
                    }
                }
                return { dist: Math.sqrt(bestDistSq), waterHeight: bestWaterH, river: bestRiver }
            }

            if (rivers.length > 1) {
                for (let ri = 0; ri < rivers.length; ri++) {
                    const river = rivers[ri]
                    const startPt = river.points[0]
                    const endPt = river.points[river.points.length - 1]

                    const endHit = findNearestOnOtherRivers(endPt, river.id)
                    if (endHit.river && endHit.dist <= endHit.river.halfWidth * 1.45) {
                        river.endIsConfluence = true
                        // 在汇入干流前约 2.8 倍受纳河道半宽的过渡段内，将支流水面平顺对齐干流液面，消除垂直台阶
                        const rampLen = Math.max(endHit.river.halfWidth * 2.8, 36)
                        const targetDelta = endHit.waterHeight - endPt.waterHeight
                        for (let i = river.points.length - 1; i >= 0; i--) {
                            const distFromMouth = river.totalLen - river.points[i].cumLen
                            if (distFromMouth > rampLen) break
                            const w = smoothstep(rampLen, 0, distFromMouth)
                            river.points[i].waterHeight += targetDelta * w
                        }
                    }

                    const startHit = findNearestOnOtherRivers(startPt, river.id)
                    if (startHit.river && startHit.dist <= startHit.river.halfWidth * 1.45) {
                        river.startIsConfluence = true
                    }
                }
            }

            // 3. 构建全部河道线段并按空间均匀网格分桶
            const segments = []
            for (let ri = 0; ri < rivers.length; ri++) {
                const river = rivers[ri]
                const pts = river.points
                const searchRadius = river.halfWidth * marginRatio

                for (let i = 0; i < pts.length - 1; i++) {
                    const p1 = pts[i]
                    const p2 = pts[i + 1]
                    const dx = p2.x - p1.x
                    const dz = p2.z - p1.z
                    const length = Math.hypot(dx, dz)
                    if (length < 1e-6) continue

                    segments.push({
                        riverId: river.id,
                        halfWidth: river.halfWidth,
                        searchRadiusSq: searchRadius * searchRadius,
                        p1,
                        p2,
                        dx,
                        dz,
                        length,
                        lengthSq: length * length,
                        minX: Math.min(p1.x, p2.x) - searchRadius,
                        maxX: Math.max(p1.x, p2.x) + searchRadius,
                        minZ: Math.min(p1.z, p2.z) - searchRadius,
                        maxZ: Math.max(p1.z, p2.z) + searchRadius,
                        isFreeStart: i === 0 && !river.startIsConfluence,
                        isFreeEnd: i === pts.length - 2 && !river.endIsConfluence
                    })
                }
            }

            const cellSize = 24
            const grid = new Map()
            for (let si = 0; si < segments.length; si++) {
                const seg = segments[si]
                const cxMin = Math.floor(seg.minX / cellSize)
                const cxMax = Math.floor(seg.maxX / cellSize)
                const czMin = Math.floor(seg.minZ / cellSize)
                const czMax = Math.floor(seg.maxZ / cellSize)
                for (let cz = czMin; cz <= czMax; cz++) {
                    for (let cx = cxMin; cx <= cxMax; cx++) {
                        const key = cz * 100000 + cx
                        let bucket = grid.get(key)
                        if (!bucket) {
                            bucket = []
                            grid.set(key, bucket)
                        }
                        bucket.push(si)
                    }
                }
            }

            // 4. 逐像素按河道 ID 聚合最近投影并执行交汇区软融合
            const riverCount = rivers.length
            const bestDistSq = new Float32Array(riverCount)
            const bestWaterH = new Float32Array(riverCount)
            const bestDirX = new Float32Array(riverCount)
            const bestDirZ = new Float32Array(riverCount)
            const bestCap = new Float32Array(riverCount)
            const activeIds = new Int32Array(riverCount)

            for (let z = 0; z < demHeight; z++) {
                const cellZ = Math.floor(z / cellSize)
                for (let x = 0; x < demWidth; x++) {
                    const cellX = Math.floor(x / cellSize)
                    const bucket = grid.get(cellZ * 100000 + cellX)
                    if (!bucket) continue

                    for (let r = 0; r < riverCount; r++) {
                        bestDistSq[r] = Infinity
                        bestCap[r] = 999.0
                    }

                    for (let bi = 0; bi < bucket.length; bi++) {
                        const seg = segments[bucket[bi]]
                        if (x < seg.minX || x > seg.maxX || z < seg.minZ || z > seg.maxZ) continue

                        const tUnclamped = ((x - seg.p1.x) * seg.dx + (z - seg.p1.z) * seg.dz) / seg.lengthSq
                        let t = tUnclamped
                        if (t < 0) t = 0
                        else if (t > 1) t = 1

                        const closestX = seg.p1.x + t * seg.dx
                        const closestZ = seg.p1.z + t * seg.dz
                        const dSq = (x - closestX) * (x - closestX) + (z - closestZ) * (z - closestZ)
                        if (dSq > seg.searchRadiusSq) continue

                        let capDist = 0
                        if (seg.isFreeStart && tUnclamped < 0) {
                            capDist = -tUnclamped * seg.length
                        } else if (seg.isFreeEnd && tUnclamped > 1) {
                            capDist = (tUnclamped - 1) * seg.length
                        }

                        const rid = seg.riverId
                        const eps = 1e-5
                        if (dSq < bestDistSq[rid] - eps) {
                            bestDistSq[rid] = dSq
                            bestWaterH[rid] = seg.p1.waterHeight + t * (seg.p2.waterHeight - seg.p1.waterHeight)
                            // 沿线段插值平滑顶点切向，使弯道流场 C1 连续
                            const tx = seg.p1.tx * (1 - t) + seg.p2.tx * t
                            const tz = seg.p1.tz * (1 - t) + seg.p2.tz * t
                            const tl = Math.hypot(tx, tz)
                            bestDirX[rid] = tl > 1e-5 ? tx / tl : seg.dx / seg.length
                            bestDirZ[rid] = tl > 1e-5 ? tz / tl : seg.dz / seg.length
                            bestCap[rid] = capDist
                        } else if (Math.abs(dSq - bestDistSq[rid]) <= eps) {
                            bestCap[rid] = Math.min(bestCap[rid], capDist)
                        }
                    }

                    let activeCount = 0
                    for (let r = 0; r < riverCount; r++) {
                        if (bestDistSq[r] < Infinity) {
                            activeIds[activeCount++] = r
                        }
                    }
                    if (activeCount === 0) continue

                    const idx4 = (z * demWidth + x) * 4

                    if (activeCount === 1) {
                        const rid = activeIds[0]
                        const river = rivers[rid]
                        const distRatio = Math.sqrt(bestDistSq[rid]) / river.halfWidth

                        heightTexData[idx4] = bestWaterH[rid]
                        heightTexData[idx4 + 1] = distRatio
                        heightTexData[idx4 + 2] = river.depthScale
                        heightTexData[idx4 + 3] = bestCap[rid]

                        flowTexData[idx4] = bestDirX[rid]
                        flowTexData[idx4 + 1] = bestDirZ[rid]
                        flowTexData[idx4 + 2] = river.speedScale
                        flowTexData[idx4 + 3] = 0.0
                    } else {
                        // 多河道交汇区软融合：平滑高程、圆角岸线联合、流量加权 2D 流场与交汇混合度
                        let heightWeightSum = 0
                        let blendedWaterH = 0
                        let blendedDepthScale = 0
                        let blendedSpeed = 0

                        let flowWeightSum = 0
                        let flowSumX = 0
                        let flowSumZ = 0

                        let unionRatio = 999.0
                        let minCap = 999.0

                        // 记录主次两条最显著河道，用于精确计算交汇混合度与流向夹角剪切
                        let top1Presence = 0
                        let top2Presence = 0
                        let top1Rid = activeIds[0]
                        let top2Rid = activeIds[1]

                        for (let ai = 0; ai < activeCount; ai++) {
                            const rid = activeIds[ai]
                            const river = rivers[rid]
                            const ratio = Math.sqrt(bestDistSq[rid]) / river.halfWidth
                            const cap = bestCap[rid]
                            const capAtten = 1.0 - smoothstep(0.0, 2.0, cap)
                            const presence = smoothstep(marginRatio, 0.28, ratio) * capAtten
                            const proxW = Math.exp(-3.2 * ratio * ratio) * (0.04 + presence)

                            blendedWaterH += proxW * bestWaterH[rid]
                            blendedDepthScale += proxW * river.depthScale
                            blendedSpeed += proxW * river.speedScale
                            heightWeightSum += proxW

                            const fw = proxW * river.flowWeight
                            flowSumX += fw * bestDirX[rid]
                            flowSumZ += fw * bestDirZ[rid]
                            flowWeightSum += fw

                            unionRatio = ai === 0 ? ratio : sminPoly(unionRatio, ratio, 0.18)
                            if (cap < minCap) minCap = cap

                            if (presence > top1Presence) {
                                top2Presence = top1Presence
                                top2Rid = top1Rid
                                top1Presence = presence
                                top1Rid = rid
                            } else if (presence > top2Presence) {
                                top2Presence = presence
                                top2Rid = rid
                            }
                        }

                        const invH = heightWeightSum > 1e-6 ? 1 / heightWeightSum : 1
                        const flowLen = Math.hypot(flowSumX, flowSumZ)
                        const finalDirX = flowLen > 1e-5 ? flowSumX / flowLen : bestDirX[top1Rid]
                        const finalDirZ = flowLen > 1e-5 ? flowSumZ / flowLen : bestDirZ[top1Rid]

                        // 交汇混合度：受次主导河道重叠强度与两条河流汇合夹角共同调制
                        const overlap = top1Presence > 1e-4
                            ? Math.min(top2Presence / top1Presence, 1.0) * smoothstep(1.06, 0.22, unionRatio)
                            : 0.0
                        const dirDot = bestDirX[top1Rid] * bestDirX[top2Rid] + bestDirZ[top1Rid] * bestDirZ[top2Rid]
                        const angleShear = 0.35 + 0.65 * Math.min(Math.max((1.0 - dirDot) * 0.5, 0.0), 1.0)
                        const confluenceFactor = Math.min(Math.max(overlap * angleShear * 1.18, 0.0), 1.0)

                        heightTexData[idx4] = blendedWaterH * invH
                        heightTexData[idx4 + 1] = Math.max(unionRatio, 0.0)
                        heightTexData[idx4 + 2] = blendedDepthScale * invH
                        heightTexData[idx4 + 3] = minCap

                        flowTexData[idx4] = finalDirX
                        flowTexData[idx4 + 1] = finalDirZ
                        flowTexData[idx4 + 2] = (flowWeightSum > 1e-6 ? blendedSpeed * invH : 1.0) * (1.0 + confluenceFactor * 0.12)
                        flowTexData[idx4 + 3] = confluenceFactor
                    }
                }
            }

            // 均采用 NearestFilter：兼顾跨设备浮点纹理兼容，且由着色器执行带有效掩码的双线性插值
            const createFloatDataTex = (buf) => {
                const tex = new THREE.DataTexture(buf, demWidth, demHeight, THREE.RGBAFormat, THREE.FloatType)
                tex.wrapS = THREE.ClampToEdgeWrapping
                tex.wrapT = THREE.ClampToEdgeWrapping
                tex.minFilter = THREE.NearestFilter
                tex.magFilter = THREE.NearestFilter
                tex.generateMipmaps = false
                tex.needsUpdate = true
                return tex
            }

            const bundle = {
                heightTexture: createFloatDataTex(heightTexData),
                flowTexture: createFloatDataTex(flowTexData)
            }
            riverTextureCache[datasetKey] = bundle
            return bundle
        } catch (error) {
            console.error(`生成河流纹理失败 (${datasetKey}):`, error)
            return null
        }
    }

    const createControlPanel = () => {
        ensureControlStyles()
        const panel = document.createElement('div')
        panel.className = 'river-hud'
        panel.innerHTML = `
            <div class="river-hud-header" data-role="header">
                <span class="river-hud-title">河流渲染控制</span>
                <button type="button" class="river-hud-toggle" data-role="collapse" title="展开/收起">收起</button>
            </div>
            <div class="river-hud-body">
                <div class="river-group">
                    <span class="river-group-label">河流数据</span>
                    <div class="river-seg" role="group" aria-label="河流数据">
                        <button type="button" class="river-seg-btn active" data-dataset="single">单条河流</button>
                        <button type="button" class="river-seg-btn" data-dataset="multi">多条河流</button>
                    </div>
                </div>
                <div class="river-group">
                    <span class="river-group-label">水面细节模式</span>
                    <div class="river-seg" role="group" aria-label="水面细节模式">
                        <button type="button" class="river-seg-btn active" data-surface="0">贴图驱动</button>
                        <button type="button" class="river-seg-btn" data-surface="1">纯程序化</button>
                    </div>
                </div>
                <div class="river-group">
                    <span class="river-group-label">周边地形显示</span>
                    <div class="river-seg" role="group" aria-label="周边地形显示">
                        <button type="button" class="river-seg-btn active" data-terrain="solid">DOM 实体</button>
                        <button type="button" class="river-seg-btn" data-terrain="wireframe">网格线框</button>
                    </div>
                </div>
                <div class="river-sliders">
                    <label class="river-field">
                        <span class="river-field-head"><span>水流速度</span><span class="river-field-val" data-val="flowSpeed">${params.flowSpeed.toFixed(2)}x</span></span>
                        <input class="river-range" type="range" data-param="flowSpeed" min="0.0" max="3.0" step="0.05" value="${params.flowSpeed}" />
                    </label>
                    <label class="river-field">
                        <span class="river-field-head"><span>水位偏移</span><span class="river-field-val" data-val="waterLevelOffset">${params.waterLevelOffset.toFixed(3)}</span></span>
                        <input class="river-range" type="range" data-param="waterLevelOffset" min="-0.015" max="0.030" step="0.001" value="${params.waterLevelOffset}" />
                    </label>
                    <label class="river-field">
                        <span class="river-field-head"><span>波纹强度</span><span class="river-field-val" data-val="waveStrength">${params.waveStrength.toFixed(2)}</span></span>
                        <input class="river-range" type="range" data-param="waveStrength" min="0.2" max="2.0" step="0.05" value="${params.waveStrength}" />
                    </label>
                    <label class="river-field">
                        <span class="river-field-head"><span>岸线泡沫</span><span class="river-field-val" data-val="foamIntensity">${params.foamIntensity.toFixed(2)}</span></span>
                        <input class="river-range" type="range" data-param="foamIntensity" min="0.0" max="1.6" step="0.05" value="${params.foamIntensity}" />
                    </label>
                </div>
                <button type="button" class="river-reset-btn" data-action="reset">恢复默认参数</button>
            </div>
        `

        const collapseBtn = panel.querySelector('[data-role="collapse"]')
        panel.querySelector('[data-role="header"]').addEventListener('click', () => {
            const collapsed = panel.classList.toggle('is-collapsed')
            collapseBtn.textContent = collapsed ? '展开' : '收起'
        })

        const datasetBtns = panel.querySelectorAll('[data-dataset]')
        const syncDatasetButtons = (activeKey, loadingKey = null) => {
            datasetBtns.forEach((btn) => {
                const key = btn.dataset.dataset
                btn.classList.toggle('active', key === activeKey)
                btn.disabled = loadingKey !== null
                btn.textContent = key === loadingKey ? '加载中...' : RIVER_DATASETS[key].label
            })
        }

        datasetBtns.forEach((btn) => {
            btn.addEventListener('click', async () => {
                const nextKey = btn.dataset.dataset
                if (!nextKey || nextKey === params.dataset) return

                const token = ++switchToken
                const isCached = Boolean(riverTextureCache[nextKey])
                if (!isCached) {
                    syncDatasetButtons(params.dataset, nextKey)
                }

                const bundle = await bakeRiverTextures(nextKey)
                if (disposed || token !== switchToken) return

                if (bundle) {
                    params.dataset = nextKey
                    applyRiverTextures(bundle)
                }
                syncDatasetButtons(params.dataset, null)
            })
        })

        const surfaceBtns = panel.querySelectorAll('[data-surface]')
        surfaceBtns.forEach((btn) => {
            btn.classList.toggle('active', Number(btn.dataset.surface) === params.surfaceMode)
            btn.addEventListener('click', () => {
                params.surfaceMode = Number(btn.dataset.surface)
                surfaceBtns.forEach((b) => b.classList.toggle('active', b === btn))
                syncUniforms()
            })
        })

        const terrainBtns = panel.querySelectorAll('[data-terrain]')
        terrainBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                params.wireframe = btn.dataset.terrain === 'wireframe'
                terrainBtns.forEach((b) => b.classList.toggle('active', b === btn))
                syncUniforms()
            })
        })

        const formatVal = (key, v) => {
            if (key === 'flowSpeed') return `${v.toFixed(2)}x`
            if (key === 'waterLevelOffset') return `${v >= 0 ? '+' : ''}${v.toFixed(3)}`
            return v.toFixed(2)
        }

        const sliderInputs = panel.querySelectorAll('.river-range')
        sliderInputs.forEach((input) => {
            input.addEventListener('input', () => {
                const key = input.dataset.param
                const val = parseFloat(input.value)
                params[key] = val
                const valEl = panel.querySelector(`[data-val="${key}"]`)
                if (valEl) valEl.textContent = formatVal(key, val)
                syncUniforms()
            })
        })

        panel.querySelector('[data-action="reset"]').addEventListener('click', () => {
            Object.assign(params, defaultRenderParams)
            if (!waterNormalMapTex || !foamMapTex || !waterSpecularMapTex) {
                params.surfaceMode = 1
            }
            surfaceBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.surface) === params.surfaceMode))
            terrainBtns.forEach((b) => b.classList.toggle('active', (b.dataset.terrain === 'wireframe') === params.wireframe))
            sliderInputs.forEach((input) => {
                const key = input.dataset.param
                input.value = String(params[key])
                const valEl = panel.querySelector(`[data-val="${key}"]`)
                if (valEl) valEl.textContent = formatVal(key, params[key])
            })
            syncUniforms()
        })

        panel.addEventListener('pointerdown', (e) => e.stopPropagation())
        panel.addEventListener('mousedown', (e) => e.stopPropagation())
        panel.addEventListener('wheel', (e) => e.stopPropagation())

        host.appendChild(panel)
        hudEl = panel
    }

    const loadDataAndBuild = async () => {
        try {
            const textureLoader = new THREE.TextureLoader()
            const maxAniso = renderer.capabilities.getMaxAnisotropy()
            const loadTexture = (url, isColorSRGB = false) => new Promise((resolve) => {
                textureLoader.load(
                    url,
                    (tex) => {
                        tex.wrapS = THREE.RepeatWrapping
                        tex.wrapT = THREE.RepeatWrapping
                        tex.minFilter = THREE.LinearMipmapLinearFilter
                        tex.magFilter = THREE.LinearFilter
                        tex.anisotropy = maxAniso
                        tex.generateMipmaps = true
                        if (isColorSRGB) tex.colorSpace = THREE.SRGBColorSpace
                        tex.needsUpdate = true
                        resolve(tex)
                    },
                    undefined,
                    (err) => {
                        console.warn(`纹理加载失败 (${url}):`, err)
                        resolve(null)
                    }
                )
            })

            const [normalTex, foamTex, specTex, dem, loadedDomTex] = await Promise.all([
                loadTexture('/images/WaterNormal.jpg', false),
                loadTexture('/images/foam.jpg', true),
                loadTexture('/images/WaterSpecular.jpg', false),
                loadDem(),
                loadDomTexture().catch((err) => {
                    console.warn('DOM 影像加载失败，将使用高程着色回退:', err)
                    return null
                })
            ])

            if (disposed) {
                ;[normalTex, foamTex, specTex, loadedDomTex].forEach((t) => t && t.dispose())
                return
            }

            waterNormalMapTex = normalTex
            foamMapTex = foamTex
            waterSpecularMapTex = specTex
            domTexture = loadedDomTex

            if (domTexture) {
                domTexture.colorSpace = THREE.SRGBColorSpace
                domTexture.wrapS = THREE.ClampToEdgeWrapping
                domTexture.wrapT = THREE.ClampToEdgeWrapping
                domTexture.anisotropy = maxAniso
                domTexture.needsUpdate = true
            }

            const { width: demWidth, height: demHeight, heightData, bbox } = dem
            const gl = renderer.getContext()
            const supportsFloatLinear = Boolean(gl.getExtension('OES_texture_float_linear'))
            heightTexture = createHeightTexture(heightData, demWidth, demHeight, {
                linear: supportsFloatLinear,
                clampEdge: true
            })

            const planeWidth = 10
            const planeHeight = (planeWidth * demHeight) / demWidth
            const geoExtent = {
                minLon: bbox[0],
                maxLon: bbox[2],
                minLat: bbox[1],
                maxLat: bbox[3]
            }

            demContext = { geoExtent, heightData, demWidth, demHeight }

            const initialBundle = await bakeRiverTextures(params.dataset)
            if (disposed) {
                if (initialBundle) {
                    initialBundle.heightTexture.dispose()
                    initialBundle.flowTexture.dispose()
                }
                return
            }

            // 1. 实体 DOM 光照山体地形（直接写入高程并计算世界法线，支持一键切网格线框）
            terrainGeo = new THREE.PlaneGeometry(planeWidth, planeHeight, demWidth - 1, demHeight - 1)
            const posAttr = terrainGeo.attributes.position.array
            for (let i = 0; i < heightData.length; i++) {
                posAttr[i * 3 + 2] = heightData[i]
            }
            terrainGeo.computeVertexNormals()

            terrainMat = createRiverTerrainMaterial()
            terrainMat.uniforms.uTerrainTex.value = domTexture
            terrainMat.uniforms.uHasTerrainTex.value = domTexture ? 1.0 : 0.0
            terrainMat.uniforms.uHeightMap.value = heightTexture
            terrainMat.uniforms.uRiverHeightMap.value = initialBundle ? initialBundle.heightTexture : null
            terrainMat.uniforms.uRiverTexSize.value.set(demWidth, demHeight)
            terrainMat.uniforms.uLightDir.value.copy(SUN_DIR)

            const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
            terrainMesh.rotation.x = -Math.PI / 2
            scene.add(terrainMesh)

            // 2. 双模式多河道拟真水面网格（启用 transparent + polygonOffset 消除岸线硬切与 Z-fighting）
            riverGeo = new THREE.PlaneGeometry(planeWidth, planeHeight, demWidth - 1, demHeight - 1)
            riverMat = new THREE.ShaderMaterial({
                uniforms: {
                    heightMap: { value: heightTexture },
                    riverHeightMap: { value: initialBundle ? initialBundle.heightTexture : null },
                    riverFlowMap: { value: initialBundle ? initialBundle.flowTexture : null },
                    waterNormalMap: { value: waterNormalMapTex },
                    foamMap: { value: foamMapTex },
                    waterSpecularMap: { value: waterSpecularMapTex },
                    uDomTex: { value: domTexture },
                    uHasDomTex: { value: domTexture ? 1.0 : 0.0 },
                    u_time: { value: 0 },
                    uWaterLevelOffset: { value: params.waterLevelOffset },
                    uSurfaceMode: { value: params.surfaceMode },
                    uFoamIntensity: { value: params.foamIntensity },
                    uWaveStrength: { value: params.waveStrength },
                    uWireframeTerrain: { value: 0.0 },
                    texelSize: { value: new THREE.Vector2(1.0 / demWidth, 1.0 / demHeight) },
                    riverTexSize: { value: new THREE.Vector2(demWidth, demHeight) },
                    uPlaneSize: { value: new THREE.Vector2(planeWidth, planeHeight) },
                    uLightDir: { value: SUN_DIR.clone() },
                    uSunColor: { value: new THREE.Color(0xfff6e5) },
                    uSkyZenith: { value: new THREE.Color(0x63a1dc) },
                    uSkyHorizon: { value: new THREE.Color(0xd8eeff) },
                    uShallowColor: { value: new THREE.Color(0x4bc5d2) },
                    uDeepColor: { value: new THREE.Color(0x09395a) }
                },
                vertexShader: riverVS,
                fragmentShader: riverFS,
                transparent: true,
                depthWrite: false,
                side: THREE.FrontSide,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -2
            })

            const riverMesh = new THREE.Mesh(riverGeo, riverMat)
            riverMesh.rotation.x = -Math.PI / 2
            riverMesh.renderOrder = 2
            scene.add(riverMesh)

            // 如果贴图意外缺失则自动切到纯程序化模式，保证永不黑屏
            if (!waterNormalMapTex || !foamMapTex || !waterSpecularMapTex) {
                params.surfaceMode = 1
            }
            syncUniforms()
            createControlPanel()
            if (!isSoftwareGl) {
                renderer.compile(scene, camera)
            }
            clock.start()
            setLoading(false)
            scheduleNextFrame()
        } catch (error) {
            console.error('河流场景加载失败:', error)
            setLoading(false)
        }
    }

    const afterDraw = (cb) => {
        const gl = renderer.getContext()
        if (typeof gl.fenceSync === 'function') {
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
            gl.flush()
            const poll = () => {
                if (disposed) {
                    if (sync) gl.deleteSync(sync)
                    return
                }
                const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS)
                if (state === gl.UNSIGNALED) {
                    fenceTimerId = window.setTimeout(poll, 5)
                } else {
                    if (sync) gl.deleteSync(sync)
                    fenceTimerId = window.setTimeout(cb, 80)
                }
            }
            fenceTimerId = window.setTimeout(poll, 5)
        } else {
            fenceTimerId = window.setTimeout(cb, 80)
        }
    }

    const scheduleNextFrame = () => {
        if (disposed) return
        if (isSoftwareGl) {
            afterDraw(animate)
        } else {
            frameId = requestAnimationFrame(animate)
        }
    }

    const animate = () => {
        if (disposed || contextLost) return

        const delta = Math.min(clock.getDelta(), 0.05)
        if (riverMat) {
            riverMat.uniforms.u_time.value += delta * params.flowSpeed
        }

        if (controls) {
            controls.update()
            hud.target.x = controls.target.x.toFixed(2)
            hud.target.y = controls.target.y.toFixed(2)
            hud.target.z = controls.target.z.toFixed(2)
        }

        if (camera) {
            hud.pos.x = camera.position.x.toFixed(2)
            hud.pos.y = camera.position.y.toFixed(2)
            hud.pos.z = camera.position.z.toFixed(2)
        }

        if (renderer && scene && camera) {
            renderer.render(scene, camera)
        }

        scheduleNextFrame()
    }

    const onContextLost = (event) => {
        event.preventDefault()
        contextLost = true
    }

    const onContextRestored = () => {
        contextLost = false
        clock.getDelta()
        scheduleNextFrame()
    }

    const resize = (width, height) => {
        if (!renderer || !camera || !width || !height) return
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        renderer.setSize(width, height)
    }

    const dispose = () => {
        disposed = true
        if (frameId) {
            cancelAnimationFrame(frameId)
            frameId = 0
        }
        if (fenceTimerId) {
            clearTimeout(fenceTimerId)
            fenceTimerId = 0
        }
        hud.visible = false

        if (renderer && renderer.domElement) {
            renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
            renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored)
        }

        if (hudEl) {
            hudEl.remove()
            hudEl = null
        }

        if (controls) {
            controls.dispose()
            controls = null
        }

        ;[terrainGeo, riverGeo].forEach((g) => g && g.dispose())
        ;[terrainMat, riverMat].forEach((m) => m && m.dispose())
        ;[
            heightTexture,
            domTexture,
            waterNormalMapTex,
            foamMapTex,
            waterSpecularMapTex
        ].forEach((t) => t && t.dispose())

        Object.keys(riverTextureCache).forEach((key) => {
            const entry = riverTextureCache[key]
            if (entry) {
                if (entry.heightTexture) entry.heightTexture.dispose()
                if (entry.flowTexture) entry.flowTexture.dispose()
                riverTextureCache[key] = null
            }
        })

        if (renderer) {
            renderer.dispose()
            renderer.forceContextLoss()
            renderer = null
        }
    }

    initScene()
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored)
    loadDataAndBuild()

    return { resize, dispose }
}