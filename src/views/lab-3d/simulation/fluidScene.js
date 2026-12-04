/**
 * 浅水方程（SWE）自然流体模拟场景
 *
 * 架构与优化要点：
 * 1. GPGPU 三通道（通量 / 水深 / 地形浸湿）全部使用 NearestFilter + 浮点能力自适应，
 *    各自预建独立轻场景，彻底消除每帧 scene.clear()/add() 场景图开销；
 * 2. 固定时间步累加器确保 60Hz/120Hz/144Hz 屏幕流速一致，并兼容软件 WebGL 节流；
 * 3. 水面与地形统一世界空间太阳光照与 ACES Filmic sRGB 色彩管线；
 * 4. 支持多点累积注水与「注水 / 浏览」模式切换，并提供紧凑可折叠实时参数面板；
 * 5. dispose() 完整释放几何体、材质、贴图、渲染目标、控制器、事件监听与控件 DOM。
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
    createFluxShader,
    createWaterShader,
    createWetnessShader,
    createTerrainMaterial,
    createWaterRenderMaterial,
    createGPGPUMaterial
} from '@/assets/shaders/FluidShaders.js'
import { loadDem, loadDomTexture } from './terrainLoader.js'

const TERRAIN_SIZE = 10
const HEIGHT_SCALE = 1.0
const SUN_DIR = new THREE.Vector3(0.55, 0.82, 0.45).normalize()
const CONTROL_STYLE_ID = 'fungis-fluid-hud-style'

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
        .fluid-hud {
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
        .fluid-hud.is-collapsed {
            width: auto;
        }
        .fluid-hud-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 9px 12px;
            background: rgba(30, 41, 59, 0.72);
            border-bottom: 1px solid rgba(148, 163, 184, 0.16);
            cursor: pointer;
        }
        .fluid-hud.is-collapsed .fluid-hud-header {
            border-bottom: none;
        }
        .fluid-hud-title {
            font-size: 12.5px;
            font-weight: 600;
            letter-spacing: 0.02em;
            color: #f1f5f9;
            white-space: nowrap;
        }
        .fluid-hud-toggle {
            background: transparent;
            border: none;
            color: #94a3b8;
            font-size: 11px;
            cursor: pointer;
            padding: 2px 4px;
            line-height: 1;
        }
        .fluid-hud-toggle:hover {
            color: #38bdf8;
        }
        .fluid-hud-body {
            padding: 11px 12px 12px;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .fluid-hud.is-collapsed .fluid-hud-body {
            display: none;
        }
        .fluid-seg {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 3px;
            padding: 3px;
            border-radius: 8px;
            background: rgba(2, 6, 23, 0.6);
            border: 1px solid rgba(148, 163, 184, 0.16);
        }
        .fluid-seg-btn {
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
        .fluid-seg-btn:hover {
            color: #e2e8f0;
        }
        .fluid-seg-btn.active {
            background: rgba(56, 189, 248, 0.18);
            color: #38bdf8;
            font-weight: 600;
            box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.35);
        }
        .fluid-sliders {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .fluid-field {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }
        .fluid-field-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            color: #cbd5e1;
            font-size: 11.5px;
        }
        .fluid-field-val {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-variant-numeric: tabular-nums;
            font-size: 11px;
            color: #38bdf8;
        }
        .fluid-range {
            width: 100%;
            height: 4px;
            margin: 0;
            accent-color: #38bdf8;
            cursor: pointer;
        }
        .fluid-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 6px;
            padding-top: 2px;
        }
        .fluid-btn {
            border: 1px solid rgba(148, 163, 184, 0.24);
            border-radius: 7px;
            padding: 6px 8px;
            background: rgba(30, 41, 59, 0.78);
            color: #e2e8f0;
            font-size: 11.5px;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }
        .fluid-btn:hover {
            background: rgba(51, 65, 85, 0.9);
            border-color: rgba(148, 163, 184, 0.42);
        }
        .fluid-btn.is-active {
            background: rgba(56, 189, 248, 0.18);
            border-color: rgba(56, 189, 248, 0.45);
            color: #7dd3fc;
        }
        .fluid-btn.is-danger:hover {
            background: rgba(239, 68, 68, 0.18);
            border-color: rgba(248, 113, 113, 0.45);
            color: #fca5a5;
        }
        .fluid-hint {
            font-size: 11px;
            line-height: 1.45;
            color: #94a3b8;
            padding-top: 2px;
            border-top: 1px solid rgba(148, 163, 184, 0.12);
        }
    `
    document.head.appendChild(style)
}

export const create = ({ host, setLoading }) => {
    const isSoftwareGl = detectSoftwareWebGL()

    let scene, camera, renderer, controls
    let frameId = 0
    let fenceTimerId = 0
    let simHeightData
    let tiffWidth = 0
    let tiffHeight = 0
    let terrainAspect = 1.0

    let rtWater = []
    let rtFlux = []
    let rtWet = []
    let currentBuffer = 0

    let gpgpuCamera, gpgpuQuad
    let fluxScene, waterScene, wetScene
    let fluxMat, waterMat, wetMat
    let fluxUniforms, waterUniforms, wetUniforms

    let terrainGeo, waterGeo
    let terrainMat, waterRenderMat
    let heightTexture, simHeightTexture, domTexture
    let terrainMesh, waterSurface

    let hudEl = null
    let disposed = false
    let contextLost = false
    let isPaused = false
    let interactionMode = 'inject' // 'inject' | 'orbit'

    const clock = new THREE.Clock()
    let simAccumulator = 0
    const FIXED_STEP = 1 / 300 // 等效 60fps 下每帧 5 个物理子步

    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    const injectUV = new THREE.Vector2()
    const slopeVec = new THREE.Vector2()
    const clearColorZero = new THREE.Color(0, 0, 0)
    const sceneBgColor = new THREE.Color(0x0b1622)
    let isInjecting = false

    const params = {
        gravity: 15.0,
        pipeArea: 0.35,
        pipeLength: 0.8,
        dt: 0.005,
        damping: 0.994,
        injectAmount: 2.8,
        injectRadius: 0.016,
        evaporation: 0.0,
        waveStrength: 0.65,
        foamIntensity: 0.75,
        clarity: 0.85
    }

    const syncUniformsFromParams = () => {
        if (fluxUniforms) {
            fluxUniforms.uGravity.value = params.gravity
            fluxUniforms.uPipeArea.value = params.pipeArea
            fluxUniforms.uPipeLength.value = params.pipeLength
            fluxUniforms.uDt.value = params.dt
            fluxUniforms.uDamping.value = params.damping
        }
        if (waterUniforms) {
            waterUniforms.uDt.value = params.dt
            waterUniforms.uPipeLength.value = params.pipeLength
            waterUniforms.uInjectRadius.value = params.injectRadius
            waterUniforms.uInjectAmount.value = params.injectAmount
            waterUniforms.uEvaporation.value = 1.0 - params.evaporation
        }
        if (waterRenderMat) {
            waterRenderMat.uniforms.uWaveStrength.value = params.waveStrength
            waterRenderMat.uniforms.uFoamIntensity.value = params.foamIntensity
            waterRenderMat.uniforms.uClarity.value = params.clarity
        }
    }

    const initScene = () => {
        scene = new THREE.Scene()
        scene.background = sceneBgColor.clone()
        scene.fog = new THREE.FogExp2(0x0b1622, 0.022)

        const width = host.clientWidth || window.innerWidth
        const height = host.clientHeight || window.innerHeight
        camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 500)
        camera.position.set(4.5, 4.4, 4.8)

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
        controls.maxPolarAngle = Math.PI * 0.485
        controls.minDistance = 1.5
        controls.maxDistance = 30

        // 统一冷暖灯光环境（与自定义世界空间着色器保持一致）
        scene.add(new THREE.HemisphereLight(0x8ec5ff, 0x26322b, 0.45))
        const dirLight = new THREE.DirectionalLight(0xfff4df, 0.95)
        dirLight.position.copy(SUN_DIR).multiplyScalar(15)
        scene.add(dirLight)

        gpgpuCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
        gpgpuQuad = new THREE.PlaneGeometry(2, 2)
        fluxScene = new THREE.Scene()
        waterScene = new THREE.Scene()
        wetScene = new THREE.Scene()
    }

    const detectSimTextureCapabilities = () => {
        const gl = renderer.getContext()
        const isWebGL2 = renderer.capabilities.isWebGL2
        const supportsFloatFbo = isWebGL2
            ? Boolean(gl.getExtension('EXT_color_buffer_float'))
            : Boolean(gl.getExtension('WEBGL_color_buffer_float') && gl.getExtension('OES_texture_float'))
        const supportsFloatLinear = Boolean(gl.getExtension('OES_texture_float_linear'))
        return {
            simType: supportsFloatFbo ? THREE.FloatType : THREE.HalfFloatType,
            supportsFloatLinear
        }
    }

    const createSimRenderTarget = (simType) => new THREE.WebGLRenderTarget(tiffWidth, tiffHeight, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        format: THREE.RGBAFormat,
        type: simType,
        depthBuffer: false,
        stencilBuffer: false,
        generateMipmaps: false
    })

    const applyTerrainHeight = (geo, heightData) => {
        const posAttr = geo.attributes.position.array
        for (let i = 0; i < heightData.length; i++) {
            posAttr[i * 3 + 2] = heightData[i] * HEIGHT_SCALE
        }
        geo.computeVertexNormals()
    }

    const bindDisplayTextures = () => {
        if (!waterRenderMat || !terrainMat || !rtWater.length) return
        const waterTex = rtWater[currentBuffer].texture
        const fluxTex = rtFlux[currentBuffer].texture
        const wetTex = rtWet[currentBuffer].texture

        waterRenderMat.uniforms.uWaterTex.value = waterTex
        waterRenderMat.uniforms.uFluxTex.value = fluxTex
        terrainMat.uniforms.uWaterTex.value = waterTex
        terrainMat.uniforms.uWetTex.value = wetTex
    }

    const clearRenderTargets = () => {
        if (!renderer || !rtWater.length) return
        const prevClearColor = renderer.getClearColor(new THREE.Color())
        const prevClearAlpha = renderer.getClearAlpha()

        renderer.setClearColor(clearColorZero, 0)
        ;[...rtWater, ...rtFlux, ...rtWet].forEach((rt) => {
            renderer.setRenderTarget(rt)
            renderer.clear()
        })
        renderer.setRenderTarget(null)
        renderer.setClearColor(prevClearColor, prevClearAlpha)
    }

    const resetSimulation = () => {
        currentBuffer = 0
        clearRenderTargets()
        bindDisplayTextures()
    }

    const createControlPanel = () => {
        ensureControlStyles()
        const panel = document.createElement('div')
        panel.className = 'fluid-hud'
        panel.innerHTML = `
            <div class="fluid-hud-header" data-role="header">
                <span class="fluid-hud-title">流体模拟参数</span>
                <button type="button" class="fluid-hud-toggle" data-role="collapse" title="展开/收起">收起</button>
            </div>
            <div class="fluid-hud-body">
                <div class="fluid-seg" role="group" aria-label="交互模式">
                    <button type="button" class="fluid-seg-btn active" data-mode="inject">注水模式</button>
                    <button type="button" class="fluid-seg-btn" data-mode="orbit">视角浏览</button>
                </div>
                <div class="fluid-sliders">
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>注水流量</span><span class="fluid-field-val" data-val="injectAmount">${params.injectAmount.toFixed(1)}</span></span>
                        <input class="fluid-range" type="range" data-param="injectAmount" min="0.5" max="8.0" step="0.1" value="${params.injectAmount}" />
                    </label>
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>注水半径</span><span class="fluid-field-val" data-val="injectRadius">${params.injectRadius.toFixed(3)}</span></span>
                        <input class="fluid-range" type="range" data-param="injectRadius" min="0.006" max="0.045" step="0.001" value="${params.injectRadius}" />
                    </label>
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>重力流速</span><span class="fluid-field-val" data-val="gravity">${params.gravity.toFixed(1)}</span></span>
                        <input class="fluid-range" type="range" data-param="gravity" min="4.0" max="30.0" step="0.5" value="${params.gravity}" />
                    </label>
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>粘性阻尼</span><span class="fluid-field-val" data-val="damping">${params.damping.toFixed(3)}</span></span>
                        <input class="fluid-range" type="range" data-param="damping" min="0.960" max="0.998" step="0.001" value="${params.damping}" />
                    </label>
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>蒸发速率</span><span class="fluid-field-val" data-val="evaporation">${(params.evaporation * 1000).toFixed(2)}‰</span></span>
                        <input class="fluid-range" type="range" data-param="evaporation" min="0" max="0.002" step="0.0001" value="${params.evaporation}" />
                    </label>
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>水体波纹</span><span class="fluid-field-val" data-val="waveStrength">${params.waveStrength.toFixed(2)}</span></span>
                        <input class="fluid-range" type="range" data-param="waveStrength" min="0.0" max="1.5" step="0.05" value="${params.waveStrength}" />
                    </label>
                    <label class="fluid-field">
                        <span class="fluid-field-head"><span>岸线泡沫</span><span class="fluid-field-val" data-val="foamIntensity">${params.foamIntensity.toFixed(2)}</span></span>
                        <input class="fluid-range" type="range" data-param="foamIntensity" min="0.0" max="1.5" step="0.05" value="${params.foamIntensity}" />
                    </label>
                </div>
                <div class="fluid-actions">
                    <button type="button" class="fluid-btn" data-action="pause">暂停演进</button>
                    <button type="button" class="fluid-btn is-danger" data-action="reset">清空水体</button>
                </div>
                <div class="fluid-hint">左键按住地形可多点累积注水；右键拖动平移、滚轮缩放，切换浏览模式可自由旋转。</div>
            </div>
        `

        const collapseBtn = panel.querySelector('[data-role="collapse"]')
        const headerEl = panel.querySelector('[data-role="header"]')
        headerEl.addEventListener('click', () => {
            const collapsed = panel.classList.toggle('is-collapsed')
            collapseBtn.textContent = collapsed ? '展开' : '收起'
        })

        const modeButtons = panel.querySelectorAll('[data-mode]')
        modeButtons.forEach((btn) => {
            btn.addEventListener('click', () => {
                interactionMode = btn.dataset.mode
                modeButtons.forEach((b) => b.classList.toggle('active', b === btn))
                if (interactionMode !== 'inject') {
                    stopInjecting()
                }
            })
        })

        const formatValue = (key, v) => {
            if (key === 'evaporation') return `${(v * 1000).toFixed(2)}‰`
            if (key === 'injectRadius' || key === 'damping') return v.toFixed(3)
            if (key === 'waveStrength' || key === 'foamIntensity') return v.toFixed(2)
            return v.toFixed(1)
        }

        panel.querySelectorAll('.fluid-range').forEach((input) => {
            input.addEventListener('input', () => {
                const key = input.dataset.param
                const val = parseFloat(input.value)
                params[key] = val
                const valEl = panel.querySelector(`[data-val="${key}"]`)
                if (valEl) valEl.textContent = formatValue(key, val)
                syncUniformsFromParams()
            })
        })

        const pauseBtn = panel.querySelector('[data-action="pause"]')
        pauseBtn.addEventListener('click', () => {
            isPaused = !isPaused
            pauseBtn.textContent = isPaused ? '继续演进' : '暂停演进'
            pauseBtn.classList.toggle('is-active', isPaused)
            if (!isPaused) clock.getDelta()
        })

        const resetBtn = panel.querySelector('[data-action="reset"]')
        resetBtn.addEventListener('click', () => {
            resetSimulation()
        })

        // 防止面板内事件冒泡影响 Three.js 画布
        panel.addEventListener('pointerdown', (e) => e.stopPropagation())
        panel.addEventListener('mousedown', (e) => e.stopPropagation())
        panel.addEventListener('wheel', (e) => e.stopPropagation())

        host.appendChild(panel)
        hudEl = panel
    }

    const loadData = async () => {
        try {
            const dem = await loadDem()
            if (disposed) return
            tiffWidth = dem.width
            tiffHeight = dem.height
            terrainAspect = tiffHeight / tiffWidth
            const heightData = dem.heightData

            domTexture = await loadDomTexture()
            if (disposed) {
                domTexture.dispose()
                return
            }
            domTexture.colorSpace = THREE.SRGBColorSpace
            domTexture.wrapS = THREE.ClampToEdgeWrapping
            domTexture.wrapT = THREE.ClampToEdgeWrapping
            domTexture.anisotropy = renderer.capabilities.getMaxAnisotropy()
            domTexture.needsUpdate = true

            const { simType, supportsFloatLinear } = detectSimTextureCapabilities()

            const heightDataRGBA = new Float32Array(tiffWidth * tiffHeight * 4)
            for (let i = 0; i < heightData.length; i++) {
                heightDataRGBA[i * 4] = heightData[i]
            }

            heightTexture = new THREE.DataTexture(heightDataRGBA, tiffWidth, tiffHeight, THREE.RGBAFormat, THREE.FloatType)
            heightTexture.wrapS = THREE.ClampToEdgeWrapping
            heightTexture.wrapT = THREE.ClampToEdgeWrapping
            heightTexture.minFilter = supportsFloatLinear ? THREE.LinearFilter : THREE.NearestFilter
            heightTexture.magFilter = supportsFloatLinear ? THREE.LinearFilter : THREE.NearestFilter
            heightTexture.needsUpdate = true

            simHeightData = new Float32Array(heightDataRGBA)
            simHeightTexture = new THREE.DataTexture(simHeightData, tiffWidth, tiffHeight, THREE.RGBAFormat, THREE.FloatType)
            simHeightTexture.wrapS = THREE.ClampToEdgeWrapping
            simHeightTexture.wrapT = THREE.ClampToEdgeWrapping
            simHeightTexture.minFilter = THREE.NearestFilter
            simHeightTexture.magFilter = THREE.NearestFilter
            simHeightTexture.needsUpdate = true

            rtWater = [createSimRenderTarget(simType), createSimRenderTarget(simType)]
            rtFlux = [createSimRenderTarget(simType), createSimRenderTarget(simType)]
            rtWet = [createSimRenderTarget(simType), createSimRenderTarget(simType)]
            clearRenderTargets()

            // 1. 地形网格与世界空间湿润着色器
            terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE * terrainAspect, tiffWidth - 1, tiffHeight - 1)
            applyTerrainHeight(terrainGeo, heightData)

            terrainMat = createTerrainMaterial()
            terrainMat.uniforms.uTerrainTex.value = domTexture
            terrainMat.uniforms.uHasTerrainTex.value = 1.0
            terrainMat.uniforms.uResolution.value.set(tiffWidth, tiffHeight)
            terrainMat.uniforms.uLightDir.value.copy(SUN_DIR)

            terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
            terrainMesh.rotation.x = -Math.PI / 2
            scene.add(terrainMesh)

            // 2. 三个独立预建 GPGPU 场景（共享同一全屏 Quad，零每帧增删）
            const fluxShader = createFluxShader()
            fluxUniforms = {
                uWaterTex: { value: null },
                uHeightTex: { value: simHeightTexture },
                uFluxTex: { value: null },
                uResolution: { value: new THREE.Vector2(tiffWidth, tiffHeight) },
                uDt: { value: params.dt },
                uGravity: { value: params.gravity },
                uPipeArea: { value: params.pipeArea },
                uPipeLength: { value: params.pipeLength },
                uDamping: { value: params.damping }
            }
            fluxMat = createGPGPUMaterial(fluxShader, fluxUniforms)
            fluxScene.add(new THREE.Mesh(gpgpuQuad, fluxMat))

            const waterShader = createWaterShader()
            waterUniforms = {
                uWaterTex: { value: null },
                uFluxTex: { value: null },
                uResolution: { value: new THREE.Vector2(tiffWidth, tiffHeight) },
                uTerrainAspect: { value: terrainAspect },
                uDt: { value: params.dt },
                uPipeLength: { value: params.pipeLength },
                uEvaporation: { value: 1.0 - params.evaporation },
                uInjectActive: { value: false },
                uInjectPos: { value: new THREE.Vector2(-1, -1) },
                uInjectRadius: { value: params.injectRadius },
                uInjectAmount: { value: params.injectAmount },
                uSlopeDir: { value: new THREE.Vector2(0, 0) }
            }
            waterMat = createGPGPUMaterial(waterShader, waterUniforms)
            waterScene.add(new THREE.Mesh(gpgpuQuad, waterMat))

            const wetShader = createWetnessShader()
            wetUniforms = {
                uWetTex: { value: null },
                uWaterTex: { value: null },
                uWetRate: { value: 0.22 },
                uDryRate: { value: 0.00018 }
            }
            wetMat = createGPGPUMaterial(wetShader, wetUniforms)
            wetScene.add(new THREE.Mesh(gpgpuQuad, wetMat))

            // 3. 清澈自然水体渲染网格（2x DEM 细分 + polygonOffset 防穿插）
            waterGeo = new THREE.PlaneGeometry(
                TERRAIN_SIZE,
                TERRAIN_SIZE * terrainAspect,
                tiffWidth * 2 - 1,
                tiffHeight * 2 - 1
            )
            waterRenderMat = createWaterRenderMaterial()
            waterRenderMat.uniforms.uHeightTex.value = heightTexture
            waterRenderMat.uniforms.uDomTex.value = domTexture
            waterRenderMat.uniforms.uHasDomTex.value = 1.0
            waterRenderMat.uniforms.uHeightScale.value = HEIGHT_SCALE
            waterRenderMat.uniforms.uTerrainSize.value = TERRAIN_SIZE
            waterRenderMat.uniforms.uTerrainAspect.value = terrainAspect
            waterRenderMat.uniforms.uResolution.value.set(tiffWidth, tiffHeight)
            waterRenderMat.uniforms.uLightDir.value.copy(SUN_DIR)
            waterRenderMat.uniforms.uMaxDepth.value = 0.055
            syncUniformsFromParams()

            waterSurface = new THREE.Mesh(waterGeo, waterRenderMat)
            waterSurface.rotation.x = -Math.PI / 2
            waterSurface.renderOrder = 2
            scene.add(waterSurface)

            bindDisplayTextures()
            createControlPanel()
            if (!isSoftwareGl) {
                renderer.compile(scene, camera)
            }
            clock.start()
            setLoading(false)
            scheduleNextFrame()
        } catch (error) {
            console.error('流体场景数据加载失败:', error)
            setLoading(false)
        }
    }

    // 纵横比校准的下坡方向梯度计算（复用 slopeVec 避免鼠移 GC）
    const calculateSlopeDirection = (u, v, out) => {
        const ix = Math.floor(u * tiffWidth)
        const iy = Math.floor(v * tiffHeight)

        const getHeight = (x, y) => {
            const cx = Math.max(0, Math.min(tiffWidth - 1, x))
            const cy = Math.max(0, Math.min(tiffHeight - 1, y))
            return simHeightData[(cy * tiffWidth + cx) * 4]
        }

        const hR = getHeight(ix + 1, iy)
        const hL = getHeight(ix - 1, iy)
        const hT = getHeight(ix, iy + 1)
        const hB = getHeight(ix, iy - 1)

        const worldDx = TERRAIN_SIZE / tiffWidth
        const worldDy = (TERRAIN_SIZE * terrainAspect) / tiffHeight
        const gradX = -(hR - hL) / (2 * worldDx)
        const gradY = -(hT - hB) / (2 * worldDy)

        const len = Math.hypot(gradX, gradY)
        if (len > 1e-6) {
            out.set(gradX / len, gradY / len)
        } else {
            out.set(0, 0)
        }
        return out
    }

    const simulationStep = () => {
        const curr = currentBuffer
        const next = 1 - curr

        // Pass 1: 管道通量
        fluxUniforms.uWaterTex.value = rtWater[curr].texture
        fluxUniforms.uFluxTex.value = rtFlux[curr].texture
        renderer.setRenderTarget(rtFlux[next])
        renderer.render(fluxScene, gpgpuCamera)

        // Pass 2: 质量守恒水深 + 多点累积注水
        waterUniforms.uWaterTex.value = rtWater[curr].texture
        waterUniforms.uFluxTex.value = rtFlux[next].texture
        renderer.setRenderTarget(rtWater[next])
        renderer.render(waterScene, gpgpuCamera)

        // Pass 3: 地形浸湿/风干场
        wetUniforms.uWetTex.value = rtWet[curr].texture
        wetUniforms.uWaterTex.value = rtWater[next].texture
        renderer.setRenderTarget(rtWet[next])
        renderer.render(wetScene, gpgpuCamera)

        currentBuffer = next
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
        if (disposed || contextLost || !waterRenderMat) return

        const delta = Math.min(clock.getDelta(), 0.05)

        if (!isPaused) {
            waterRenderMat.uniforms.uTime.value += delta
            simAccumulator += delta
            const maxSubSteps = isSoftwareGl ? 3 : 8
            let steps = 0
            while (simAccumulator >= FIXED_STEP && steps < maxSubSteps) {
                simulationStep()
                simAccumulator -= FIXED_STEP
                steps++
            }
            if (steps > 0) {
                bindDisplayTextures()
            }
            if (simAccumulator > FIXED_STEP * maxSubSteps) {
                simAccumulator = 0
            }
        }

        controls.update()
        renderer.setRenderTarget(null)
        renderer.render(scene, camera)

        scheduleNextFrame()
    }

    const updateInjectionFromEvent = (event) => {
        const rect = renderer.domElement.getBoundingClientRect()
        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

        raycaster.setFromCamera(mouse, camera)
        const intersects = raycaster.intersectObject(terrainMesh)
        if (intersects.length > 0 && waterUniforms) {
            const uv = intersects[0].uv
            const dataV = 1.0 - uv.y
            injectUV.set(uv.x, dataV)
            waterUniforms.uInjectPos.value.copy(injectUV)
            waterUniforms.uSlopeDir.value.copy(calculateSlopeDirection(uv.x, dataV, slopeVec))
            return true
        }
        return false
    }

    const stopInjecting = () => {
        if (!isInjecting) return
        isInjecting = false
        if (waterUniforms) {
            waterUniforms.uInjectActive.value = false
        }
        if (controls) {
            controls.enabled = true
        }
    }

    const onPointerDown = (event) => {
        if (!renderer || !terrainMesh || interactionMode !== 'inject') return
        // 仅响应主键且未按 Alt/Shift（按住修饰键时可临时旋转视角）
        if (event.button !== 0 || event.altKey || event.shiftKey) return

        if (updateInjectionFromEvent(event)) {
            // 多点累积注水：不再清空已有水体，并在 capture 阶段锁定相机避免注水时误旋转
            isInjecting = true
            waterUniforms.uInjectActive.value = true
            if (controls) controls.enabled = false
        }
    }

    const onPointerMove = (event) => {
        if (!isInjecting || !renderer || !terrainMesh) return
        updateInjectionFromEvent(event)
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

        window.removeEventListener('pointerup', stopInjecting)
        window.removeEventListener('pointercancel', stopInjecting)
        if (renderer && renderer.domElement) {
            const domEl = renderer.domElement
            domEl.removeEventListener('pointerdown', onPointerDown, true)
            domEl.removeEventListener('pointermove', onPointerMove)
            domEl.removeEventListener('pointerleave', stopInjecting)
            domEl.removeEventListener('webglcontextlost', onContextLost)
            domEl.removeEventListener('webglcontextrestored', onContextRestored)
        }

        if (hudEl) {
            hudEl.remove()
            hudEl = null
        }

        if (controls) {
            controls.dispose()
            controls = null
        }

        ;[terrainGeo, waterGeo, gpgpuQuad].forEach((g) => g && g.dispose())
        ;[terrainMat, waterRenderMat, fluxMat, waterMat, wetMat].forEach((m) => m && m.dispose())
        ;[heightTexture, simHeightTexture, domTexture].forEach((t) => t && t.dispose())
        ;[...rtWater, ...rtFlux, ...rtWet].forEach((rt) => rt && rt.dispose())

        if (renderer) {
            renderer.dispose()
            renderer.forceContextLoss()
            renderer = null
        }
    }

    initScene()
    renderer.domElement.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointerup', stopInjecting)
    window.addEventListener('pointercancel', stopInjecting)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerleave', stopInjecting)
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored)
    loadData()

    return { resize, dispose }
}