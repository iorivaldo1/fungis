/**
 * 浅水方程（SWE）流体模拟场景（原 ThreeJS/FluidSimulation.vue 的脚本部分）
 *
 * 三个 GPGPU pass（通量 → 水深 → 污染）与双缓冲交换逻辑原样保留；只把容器、加载状态、
 * 尺寸同步和销毁交给外壳，地形/影像取数改走共享的 terrainLoader。
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import {
    createFluxShader,
    createWaterShader,
    createWaterRenderMaterial,
    createGPGPUMaterial,
    createPollutionShader
} from '@/assets/shaders/FluidShaders.js'
import { loadDem, loadDomTexture } from './terrainLoader.js'

const TERRAIN_SIZE = 10
const HEIGHT_SCALE = 1.0

export const create = ({ host, setLoading }) => {
    let scene, camera, renderer, controls
    let animationId
    let simHeightData
    let tiffWidth, tiffHeight

    let rtWater, rtFlux, rtPollution
    let currentBuffer = 0
    let gpgpuScene, gpgpuCamera, gpgpuQuad
    let fluxMesh, waterMesh, pollutionMesh
    let fluxUniforms, waterUniforms, pollutionUniforms
    let waterRenderMat, terrainMat
    let terrainMesh
    let disposed = false

    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    let isInjecting = false
    const injectUV = new THREE.Vector2()

    const params = {
        gravity: 15.0,
        pipeArea: 0.35,
        pipeLength: 0.8,
        dt: 0.005,
        injectAmount: 2.6,
        injectRadius: 0.01,
        evaporation: 0.0000
    }

    const initScene = () => {
        scene = new THREE.Scene()
        scene.background = new THREE.Color(0x050a10)

        const width = host.clientWidth || window.innerWidth
        const height = host.clientHeight || window.innerHeight
        camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000)
        camera.position.set(4, 4, 4)

        renderer = new THREE.WebGLRenderer({ antialias: true })
        renderer.setSize(width, height)
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        host.appendChild(renderer.domElement)

        controls = new OrbitControls(camera, renderer.domElement)
        controls.enableDamping = true
        controls.dampingFactor = 0.05

        scene.add(new THREE.AmbientLight(0xffffff, 0.4))
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)
        dirLight.position.set(5, 10, 5)
        scene.add(dirLight)

        gpgpuScene = new THREE.Scene()
        gpgpuCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
        gpgpuQuad = new THREE.PlaneGeometry(2, 2)
    }

    const createRenderTarget = (useLinear = false) => new THREE.WebGLRenderTarget(tiffWidth, tiffHeight, {
        minFilter: useLinear ? THREE.LinearFilter : THREE.NearestFilter,
        magFilter: useLinear ? THREE.LinearFilter : THREE.NearestFilter,
        format: THREE.RGBAFormat,
        type: THREE.FloatType,
        depthBuffer: false,
        stencilBuffer: false
    })

    const applyTerrainHeight = (geo, heightData) => {
        const posAttr = geo.attributes.position.array
        for (let i = 0; i < heightData.length; i++) {
            posAttr[i * 3 + 2] = heightData[i] * HEIGHT_SCALE
        }
        geo.computeVertexNormals()
    }

    const loadData = async () => {
        try {
            const dem = await loadDem()
            tiffWidth = dem.width
            tiffHeight = dem.height
            const heightData = dem.heightData
            const domTexture = await loadDomTexture()

            // 高程贴图：水面渲染用线性采样的 RGBA 版本
            const heightDataRGBA = new Float32Array(tiffWidth * tiffHeight * 4)
            for (let i = 0; i < heightData.length; i++) {
                heightDataRGBA[i * 4] = heightData[i]
            }
            const heightTexture = new THREE.DataTexture(heightDataRGBA, tiffWidth, tiffHeight, THREE.RGBAFormat, THREE.FloatType)
            heightTexture.needsUpdate = true
            heightTexture.minFilter = THREE.LinearFilter
            heightTexture.magFilter = THREE.LinearFilter

            // 计算用最近邻贴图 + 坡向查表用的数据副本
            simHeightData = new Float32Array(tiffWidth * tiffHeight * 4)
            simHeightData.set(heightDataRGBA)
            const simHeightTexture = new THREE.DataTexture(simHeightData, tiffWidth, tiffHeight, THREE.RGBAFormat, THREE.FloatType)
            simHeightTexture.needsUpdate = true
            simHeightTexture.minFilter = THREE.NearestFilter
            simHeightTexture.magFilter = THREE.NearestFilter

            rtWater = [createRenderTarget(true), createRenderTarget(true)]
            rtFlux = [createRenderTarget(false), createRenderTarget(false)]
            rtPollution = [createRenderTarget(true), createRenderTarget(true)]

            renderer.setClearColor(new THREE.Color(0, 0, 0), 0)
            ;[...rtWater, ...rtFlux, ...rtPollution].forEach((rt) => {
                renderer.setRenderTarget(rt)
                renderer.clear()
            })
            renderer.setRenderTarget(null)

            const terrainAspect = tiffHeight / tiffWidth
            const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE * terrainAspect, tiffWidth - 1, tiffHeight - 1)

            terrainMat = new THREE.ShaderMaterial({
                uniforms: {
                    uPollutionTex: { value: rtPollution[0].texture },
                    uWaterTex: { value: rtWater[0].texture },
                    uTerrainTex: { value: domTexture },
                    uHasTerrainTex: { value: 1.0 },
                    uTerrainColor: { value: new THREE.Color(0x3a5f3a) },
                    uPollutionColor: { value: new THREE.Color(0x8b4513) },
                    uLightDir: { value: new THREE.Vector3(0.5, 0.8, 0.5) },
                    uAmbient: { value: 0.4 },
                    uDiffuse: { value: 0.6 }
                },
                vertexShader: `
                    varying vec3 vNormal;
                    varying vec2 vUv;

                    void main() {
                        vNormal = normalize(normalMatrix * normal);
                        vUv = uv;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform sampler2D uPollutionTex;
                    uniform sampler2D uWaterTex;
                    uniform sampler2D uTerrainTex;
                    uniform float uHasTerrainTex;
                    uniform vec3 uTerrainColor;
                    uniform vec3 uPollutionColor;
                    uniform vec3 uLightDir;
                    uniform float uAmbient;
                    uniform float uDiffuse;

                    varying vec3 vNormal;
                    varying vec2 vUv;

                    void main() {
                        vec2 flippedUV = vec2(vUv.x, 1.0 - vUv.y);

                        vec3 baseColor = uTerrainColor;
                        if (uHasTerrainTex > 0.5) {
                            baseColor = texture2D(uTerrainTex, flippedUV).rgb;
                        }

                        float pollutionAmount = texture2D(uPollutionTex, flippedUV).r;
                        float pollutionStrength = smoothstep(0.002, 0.15, pollutionAmount);

                        vec3 finalColor = mix(baseColor, uPollutionColor, pollutionStrength * 0.7);

                        vec3 lightDir = normalize(uLightDir);
                        float diff = max(dot(vNormal, lightDir), 0.0);
                        vec3 color = finalColor * (uAmbient + uDiffuse * diff);

                        gl_FragColor = vec4(color, 1.0);
                    }
                `
            })

            applyTerrainHeight(terrainGeo, heightData)

            terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
            terrainMesh.rotation.x = -Math.PI / 2
            scene.add(terrainMesh)

            const fluxShader = createFluxShader()
            fluxUniforms = {
                uWaterTex: { value: null },
                uHeightTex: { value: simHeightTexture },
                uFluxTex: { value: null },
                uResolution: { value: new THREE.Vector2(tiffWidth, tiffHeight) },
                uDt: { value: params.dt },
                uGravity: { value: params.gravity },
                uPipeArea: { value: params.pipeArea },
                uPipeLength: { value: params.pipeLength }
            }
            fluxMesh = new THREE.Mesh(gpgpuQuad, createGPGPUMaterial(fluxShader, fluxUniforms))

            const waterShader = createWaterShader()
            waterUniforms = {
                uWaterTex: { value: null },
                uFluxTex: { value: null },
                uHeightTex: { value: simHeightTexture },
                uResolution: { value: new THREE.Vector2(tiffWidth, tiffHeight) },
                uDt: { value: params.dt },
                uPipeLength: { value: params.pipeLength },
                uInjectActive: { value: false },
                uInjectPos: { value: new THREE.Vector2(-1, -1) },
                uInjectRadius: { value: params.injectRadius },
                uInjectAmount: { value: params.injectAmount },
                uEvaporation: { value: 1.0 - params.evaporation },
                uSlopeDir: { value: new THREE.Vector2(0, 0) }
            }
            waterMesh = new THREE.Mesh(gpgpuQuad.clone(), createGPGPUMaterial(waterShader, waterUniforms))

            const pollutionShader = createPollutionShader()
            pollutionUniforms = {
                uPollutionTex: { value: null },
                uWaterTex: { value: null },
                uPollutionRate: { value: 0.3 },
                uDecayRate: { value: 0.00001 }
            }
            pollutionMesh = new THREE.Mesh(gpgpuQuad.clone(), createGPGPUMaterial(pollutionShader, pollutionUniforms))

            const waterGeo = new THREE.PlaneGeometry(
                TERRAIN_SIZE,
                TERRAIN_SIZE * terrainAspect,
                tiffWidth * 2 - 1,
                tiffHeight * 2 - 1
            )
            waterRenderMat = createWaterRenderMaterial()
            waterRenderMat.uniforms.uHeightTex.value = heightTexture
            waterRenderMat.uniforms.uHeightScale.value = HEIGHT_SCALE
            waterRenderMat.uniforms.uMaxDepth.value = 0.05
            waterRenderMat.uniforms.uResolution.value.set(tiffWidth, tiffHeight)
            waterRenderMat.uniforms.uTerrainSize.value = TERRAIN_SIZE

            const dirLightObj = scene.children.find((c) => c.isDirectionalLight)
            if (dirLightObj) waterRenderMat.uniforms.uLightDir.value.copy(dirLightObj.position).normalize()
            waterRenderMat.uniforms.uSpecularColor.value.setHex(0xffffff)
            waterRenderMat.uniforms.uShininess.value = 100.0

            const waterSurface = new THREE.Mesh(waterGeo, waterRenderMat)
            waterSurface.rotation.x = -Math.PI / 2
            waterSurface.position.y = 0.001
            scene.add(waterSurface)

            setLoading(false)
            animate()
        } catch (error) {
            console.error('流体场景数据加载失败:', error)
            setLoading(false)
        }
    }

    const calculateSlopeDirection = (u, v) => {
        const texelX = 1 / tiffWidth
        const texelY = 1 / tiffHeight

        const ix = Math.floor(u * tiffWidth)
        const iy = Math.floor(v * tiffHeight)

        const getHeight = (x, y) => {
            x = Math.max(0, Math.min(tiffWidth - 1, x))
            y = Math.max(0, Math.min(tiffHeight - 1, y))
            return simHeightData[(y * tiffWidth + x) * 4]
        }

        const hC = getHeight(ix, iy)
        const hR = getHeight(ix + 1, iy)
        const hL = getHeight(ix - 1, iy)
        const hT = getHeight(ix, iy + 1)
        const hB = getHeight(ix, iy - 1)

        const gradX = -(hR - hL) * texelX
        const gradY = -(hT - hB) * texelY

        const len = Math.sqrt(gradX * gradX + gradY * gradY)
        if (len > 1e-6) {
            return new THREE.Vector2(gradX / len, gradY / len)
        }
        return new THREE.Vector2(0, 0)
    }

    const resetSimulation = () => {
        renderer.setClearColor(new THREE.Color(0, 0, 0), 0)
        rtWater.forEach((rt) => { renderer.setRenderTarget(rt); renderer.clear() })
        rtFlux.forEach((rt) => { renderer.setRenderTarget(rt); renderer.clear() })
        rtPollution.forEach((rt) => { renderer.setRenderTarget(rt); renderer.clear() })
        renderer.setRenderTarget(null)
    }

    const simulationStep = () => {
        const curr = currentBuffer
        const next = 1 - curr

        gpgpuScene.clear()

        gpgpuScene.add(fluxMesh)
        fluxUniforms.uWaterTex.value = rtWater[curr].texture
        fluxUniforms.uFluxTex.value = rtFlux[curr].texture
        renderer.setRenderTarget(rtFlux[next])
        renderer.render(gpgpuScene, gpgpuCamera)

        gpgpuScene.clear()
        gpgpuScene.add(waterMesh)
        waterUniforms.uWaterTex.value = rtWater[curr].texture
        waterUniforms.uFluxTex.value = rtFlux[next].texture
        renderer.setRenderTarget(rtWater[next])
        renderer.render(gpgpuScene, gpgpuCamera)

        gpgpuScene.clear()
        gpgpuScene.add(pollutionMesh)
        pollutionUniforms.uPollutionTex.value = rtPollution[curr].texture
        pollutionUniforms.uWaterTex.value = rtWater[next].texture
        renderer.setRenderTarget(rtPollution[next])
        renderer.render(gpgpuScene, gpgpuCamera)

        currentBuffer = next

        waterRenderMat.uniforms.uWaterTex.value = rtWater[currentBuffer].texture
        terrainMat.uniforms.uPollutionTex.value = rtPollution[currentBuffer].texture
        terrainMat.uniforms.uWaterTex.value = rtWater[currentBuffer].texture
    }

    const animate = () => {
        animationId = requestAnimationFrame(animate)
        if (disposed || !waterRenderMat) return

        const subSteps = 5
        for (let i = 0; i < subSteps; i++) {
            simulationStep()
        }

        controls.update()
        renderer.setRenderTarget(null)
        renderer.render(scene, camera)
    }

    const onMouseDown = (event) => {
        if (!renderer || !terrainMesh) return
        const rect = renderer.domElement.getBoundingClientRect()
        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

        raycaster.setFromCamera(mouse, camera)
        const intersects = raycaster.intersectObject(terrainMesh)

        if (intersects.length > 0 && waterUniforms) {
            resetSimulation()
            const uv = intersects[0].uv
            injectUV.set(uv.x, 1.0 - uv.y)

            waterUniforms.uSlopeDir.value.copy(calculateSlopeDirection(uv.x, 1.0 - uv.y))

            isInjecting = true
            waterUniforms.uInjectActive.value = true
            waterUniforms.uInjectPos.value.copy(injectUV)
        }
    }

    const onMouseUp = () => {
        isInjecting = false
        if (waterUniforms) {
            waterUniforms.uInjectActive.value = false
        }
    }

    const onMouseMove = (event) => {
        if (!isInjecting || !renderer || !terrainMesh) return

        const rect = renderer.domElement.getBoundingClientRect()
        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

        raycaster.setFromCamera(mouse, camera)
        const intersects = raycaster.intersectObject(terrainMesh)

        if (intersects.length > 0 && waterUniforms) {
            const uv = intersects[0].uv
            injectUV.set(uv.x, 1.0 - uv.y)
            waterUniforms.uInjectPos.value.copy(injectUV)
            waterUniforms.uSlopeDir.value.copy(calculateSlopeDirection(uv.x, 1.0 - uv.y))
        }
    }

    const resize = (width, height) => {
        if (!renderer || !camera || !width || !height) return
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        renderer.setSize(width, height)
    }

    const dispose = () => {
        disposed = true
        if (animationId) cancelAnimationFrame(animationId)
        animationId = null
        window.removeEventListener('mouseup', onMouseUp)
        if (renderer) {
            renderer.domElement.removeEventListener('mousedown', onMouseDown)
            renderer.domElement.removeEventListener('mousemove', onMouseMove)
            renderer.domElement.removeEventListener('mouseleave', onMouseUp)
            renderer.dispose()
        }
        ;[...(rtWater || []), ...(rtFlux || []), ...(rtPollution || [])].forEach((rt) => rt && rt.dispose())
    }

    initScene()
    renderer.domElement.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mouseup', onMouseUp)
    renderer.domElement.addEventListener('mousemove', onMouseMove)
    renderer.domElement.addEventListener('mouseleave', onMouseUp)
    loadData()

    return { resize, dispose }
}