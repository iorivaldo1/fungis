/**
 * GPGPU 粒子流场场景（原 ThreeJS/ParticleSim1.vue 的脚本部分）
 *
 * 迁入合并页后只做三件事：容器改由外壳注入（host）、加载状态回抛给外壳（setLoading）、
 * 生命周期改为 create() / resize() / dispose() 显式管理。物理管线（位置/速度双缓冲、
 * 痕迹 RT 淡出、DOM 线框切换）与原页逐行一致。
 *
 * 与原型的两处差异：
 *   1. 鼠标监听挂到 canvas 上（原型挂在 window），否则点切换按钮也会在地形上发射粒子；
 *   2. initSimulation 里启动 RAF 前先取消旧的（原型每次改粒子数都会再起一条循环，
 *      越点越快且无法回收）。
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import GUI from 'lil-gui'
import {
    createPosShader,
    createRenderMat,
    createVelShader,
    createTrailParticleMaterial,
    createFadeMaterial,
    createTerrainWireframeMaterial
} from '@/assets/shaders/ParticleShader.js'
import { loadDem, loadDomTexture, createHeightTexture } from './terrainLoader.js'

export const create = ({ host, setLoading }) => {
    let scene, camera, renderer, controls, animationId
    let rtPosCurr, rtPosNext, rtVelCurr, rtVelNext, simScene, simCamera, simQuad, posShader, velShader, renderMat
    let rtTrailCurr, rtTrailNext, trailScene, trailCamera, fadeQuad, trailParticles, trailParticleMat, fadeMat, terrainMat
    const clock = new THREE.Clock()
    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    const lastIntersect = new THREE.Vector3()
    let spawnRequest = false
    let gui
    let texSize = 23
    let PARTICLE_COUNT = texSize * texSize
    let disposed = false

    const params = {
        range: 0.2,
        particleCount: 23,
        keepTrail: true,
        showTexture: true
    }

    const initScene = () => {
        scene = new THREE.Scene()
        const width = host.clientWidth || window.innerWidth
        const height = host.clientHeight || window.innerHeight
        camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000)
        camera.position.set(5, 5, 5)

        renderer = new THREE.WebGLRenderer({ antialias: true })
        renderer.setSize(width, height)
        host.appendChild(renderer.domElement)

        controls = new OrbitControls(camera, renderer.domElement)

        scene.add(new THREE.AmbientLight(0x404040))
    }

    const loadTerrain = async () => {
        try {
            const dem = await loadDem()
            const { width, height, heightData } = dem
            const heightTexture = createHeightTexture(heightData, width, height)
            const domTexture = await loadDomTexture()

            const terrainAspect = height / width
            const planeSize = 10
            const terrainGeo = new THREE.PlaneGeometry(planeSize, planeSize * terrainAspect, width - 1, height - 1)
            const posAttr = terrainGeo.attributes.position.array
            for (let i = 0; i < heightData.length; i++) {
                posAttr[i * 3 + 2] = heightData[i] * 2.0
            }
            terrainGeo.computeVertexNormals()

            terrainMat = createTerrainWireframeMaterial(heightTexture, terrainAspect, domTexture)
            const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
            terrainMesh.rotation.x = -Math.PI / 2
            terrainMesh.name = 'Terrain'
            scene.add(terrainMesh)

            const dirLight = new THREE.DirectionalLight(0xffffff, 0.8)
            dirLight.position.set(5, 10, 5)
            scene.add(dirLight)

            initSimulation(heightTexture, width, height, terrainAspect, domTexture)
            initGUI(heightTexture, width, height, terrainAspect, domTexture)
            setLoading(false)
        } catch (error) {
            console.error('粒子场景地形加载失败:', error)
            setLoading(false)
        }
    }

    const initSimulation = (heightTexture, width, height, terrainAspect, domTexture, size = 23) => {
        if (disposed) return
        texSize = size
        PARTICLE_COUNT = texSize * texSize

        const existingParticles = scene.getObjectByName('Particles')
        if (existingParticles) {
            scene.remove(existingParticles)
            existingParticles.geometry.dispose()
            existingParticles.material.dispose()
        }

        const renderTargetOptions = {
            format: THREE.RGBAFormat,
            type: THREE.FloatType,
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter
        }

        if (rtPosCurr) rtPosCurr.dispose()
        if (rtPosNext) rtPosNext.dispose()
        if (rtVelCurr) rtVelCurr.dispose()
        if (rtVelNext) rtVelNext.dispose()

        rtPosCurr = new THREE.WebGLRenderTarget(texSize, texSize, renderTargetOptions)
        rtPosNext = new THREE.WebGLRenderTarget(texSize, texSize, renderTargetOptions)
        rtVelCurr = new THREE.WebGLRenderTarget(texSize, texSize, renderTargetOptions)
        rtVelNext = new THREE.WebGLRenderTarget(texSize, texSize, renderTargetOptions)

        const trailSize = 1024
        if (rtTrailCurr) rtTrailCurr.dispose()
        if (rtTrailNext) rtTrailNext.dispose()
        rtTrailCurr = new THREE.WebGLRenderTarget(trailSize, trailSize, renderTargetOptions)
        rtTrailNext = new THREE.WebGLRenderTarget(trailSize, trailSize, renderTargetOptions)

        renderer.setRenderTarget(rtTrailCurr)
        renderer.clear()
        renderer.setRenderTarget(rtTrailNext)
        renderer.clear()
        renderer.setRenderTarget(null)

        const initialPos = new Float32Array(PARTICLE_COUNT * 4)
        const initialVel = new Float32Array(PARTICLE_COUNT * 4)

        for (let i = 0; i < PARTICLE_COUNT; i++) {
            initialPos[i * 4] = 999.0
            initialPos[i * 4 + 1] = 0.0
            initialPos[i * 4 + 2] = 0.0
            initialPos[i * 4 + 3] = 1.0

            initialVel[i * 4] = 0.0
            initialVel[i * 4 + 1] = 0.0
            initialVel[i * 4 + 2] = 0.0
            initialVel[i * 4 + 3] = 1.0
        }

        const posInitTex = new THREE.DataTexture(initialPos, texSize, texSize, THREE.RGBAFormat, THREE.FloatType)
        posInitTex.needsUpdate = true
        const velInitTex = new THREE.DataTexture(initialVel, texSize, texSize, THREE.RGBAFormat, THREE.FloatType)
        velInitTex.needsUpdate = true

        if (!simScene) {
            simScene = new THREE.Scene()
            simCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
            simQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
            simScene.add(simQuad)
        }

        if (!trailScene) {
            trailScene = new THREE.Scene()
            const h = 5.0 * terrainAspect
            trailCamera = new THREE.OrthographicCamera(-5, 5, h, -h, 0.1, 100)
            trailCamera.position.set(0, 10, 0)
            trailCamera.lookAt(0, 0, 0)

            fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
            fadeQuad.rotation.x = -Math.PI / 2
            fadeQuad.position.y = 0.05
            trailScene.add(fadeQuad)
        }

        const initShader = new THREE.ShaderMaterial({
            uniforms: { tDiffuse: { value: null } },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position, 1.0); }',
            fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }'
        })

        simQuad.material = initShader

        initShader.uniforms.tDiffuse.value = posInitTex
        renderer.setRenderTarget(rtPosCurr)
        renderer.render(simScene, simCamera)

        initShader.uniforms.tDiffuse.value = velInitTex
        renderer.setRenderTarget(rtVelCurr)
        renderer.render(simScene, simCamera)
        renderer.setRenderTarget(null)

        const texelStep = 2.0
        const texelSize = new THREE.Vector2(texelStep / width, texelStep / height)

        velShader = createVelShader(heightTexture, terrainAspect, texelSize)
        posShader = createPosShader(terrainAspect)
        if (params.range) posShader.uniforms.uRange.value = params.range

        renderMat = createRenderMat(heightTexture, terrainAspect)
        trailParticleMat = createTrailParticleMaterial(terrainAspect)
        fadeMat = createFadeMaterial()
        fadeQuad.material = fadeMat

        if (trailParticles) {
            trailScene.remove(trailParticles)
            trailParticles.geometry.dispose()
        }
        trailParticles = new THREE.Points(new THREE.PlaneGeometry(1, 1, texSize - 1, texSize - 1), trailParticleMat)
        trailParticles.frustumCulled = false
        trailScene.add(trailParticles)

        const particles = new THREE.Points(new THREE.PlaneGeometry(1, 1, texSize - 1, texSize - 1), renderMat)
        particles.frustumCulled = false
        particles.name = 'Particles'
        scene.add(particles)

        if (terrainMat) {
            terrainMat.uniforms.tTrail.value = rtTrailNext.texture
            if (domTexture) {
                terrainMat.uniforms.tDom.value = domTexture
                terrainMat.uniforms.uShowTexture.value = params.showTexture ? 1.0 : 0.0
                terrainMat.wireframe = !params.showTexture
            }
        }

        startLoop()
    }

    const initGUI = (heightTexture, width, height, terrainAspect, domTexture) => {
        if (gui) gui.destroy()
        gui = new GUI()

        gui.domElement.style.position = 'absolute'
        gui.domElement.style.top = '2px'
        gui.domElement.style.right = '2px'
        host.appendChild(gui.domElement)

        gui.add(params, 'range', 0.01, 5.0).name('发射范围').onChange((v) => {
            if (posShader) posShader.uniforms.uRange.value = v
        })

        gui.add(params, 'particleCount', 2, 1024, 1).name('粒子数量(Sqrt)').onFinishChange((v) => {
            initSimulation(heightTexture, width, height, terrainAspect, domTexture, parseInt(v))
        })

        gui.add(params, 'keepTrail').name('显示痕迹')

        gui.add(params, 'showTexture').name('显示DOM贴图').onChange((v) => {
            if (terrainMat) {
                if (terrainMat.uniforms) {
                    terrainMat.uniforms.uShowTexture.value = v ? 1.0 : 0.0
                }
                terrainMat.wireframe = !v
                terrainMat.needsUpdate = true
            }
        })
    }

    const onMouseDown = (e) => {
        if (!renderer || !camera) return
        const rect = renderer.domElement.getBoundingClientRect()
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

        raycaster.setFromCamera(mouse, camera)

        const terrain = scene.getObjectByName('Terrain')
        if (terrain) {
            const intersects = raycaster.intersectObject(terrain)
            if (intersects.length > 0) {
                lastIntersect.copy(intersects[0].point)
                spawnRequest = true
            }
        }
    }

    const animate = () => {
        animationId = requestAnimationFrame(animate)
        if (disposed) return

        if (!posShader || !renderMat || !velShader) return

        const dt = clock.getDelta()
        const time = clock.elapsedTime
        const delta = Math.min(dt, 0.1)

        // --- 1. 更新速度 ---
        simQuad.material = velShader
        velShader.uniforms.tPos.value = rtPosCurr.texture
        velShader.uniforms.tVel.value = rtVelCurr.texture
        velShader.uniforms.uSpawn.value = spawnRequest
        velShader.uniforms.uTime.value = time
        velShader.uniforms.uDelta.value = delta

        renderer.setRenderTarget(rtVelNext)
        renderer.render(simScene, simCamera)

        // --- 2. 痕迹 ---
        if (!params.keepTrail || spawnRequest) {
            renderer.setRenderTarget(rtTrailCurr)
            renderer.clear()
            renderer.setRenderTarget(rtTrailNext)
            renderer.clear()
        } else {
            fadeQuad.visible = true
            trailParticles.visible = false
            fadeMat.uniforms.tTrail.value = rtTrailNext.texture
            fadeMat.uniforms.uFade.value = 1.0

            renderer.setRenderTarget(rtTrailCurr)
            renderer.render(trailScene, trailCamera)

            trailParticleMat.uniforms.tPos.value = rtPosCurr.texture
            fadeQuad.visible = false
            trailParticles.visible = true

            renderer.autoClear = false
            renderer.render(trailScene, trailCamera)
            renderer.autoClear = true
        }

        const tempTrail = rtTrailCurr
        rtTrailCurr = rtTrailNext
        rtTrailNext = tempTrail

        if (terrainMat && terrainMat.uniforms.tTrail.value !== rtTrailNext.texture) {
            terrainMat.uniforms.tTrail.value = rtTrailNext.texture
        }

        // --- 3. 更新位置 ---
        simQuad.material = posShader
        posShader.uniforms.tPos.value = rtPosCurr.texture
        posShader.uniforms.tVel.value = rtVelNext.texture
        posShader.uniforms.uMousePos.value.copy(lastIntersect)
        posShader.uniforms.uSpawn.value = spawnRequest
        posShader.uniforms.uTime.value = time
        posShader.uniforms.uDelta.value = delta

        renderer.setRenderTarget(rtPosNext)
        renderer.render(simScene, simCamera)
        renderer.setRenderTarget(null)

        spawnRequest = false

        let temp = rtPosCurr
        rtPosCurr = rtPosNext
        rtPosNext = temp

        temp = rtVelCurr
        rtVelCurr = rtVelNext
        rtVelNext = temp

        // --- 4. 出图 ---
        renderMat.uniforms.tPos.value = rtPosCurr.texture
        controls.update()
        renderer.render(scene, camera)
    }

    /* 先断掉旧循环再起新的：改粒子数会重入 initSimulation，原页在这里会叠出多条 RAF */
    const startLoop = () => {
        if (animationId) cancelAnimationFrame(animationId)
        animate()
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
        if (gui) {
            gui.destroy()
            gui = null
        }
        if (renderer) {
            renderer.domElement.removeEventListener('mousedown', onMouseDown)
            renderer.dispose()
            renderer.forceContextLoss()
        }
        ;[rtPosCurr, rtPosNext, rtVelCurr, rtVelNext, rtTrailCurr, rtTrailNext].forEach((rt) => rt && rt.dispose())
    }

    initScene()
    renderer.domElement.addEventListener('mousedown', onMouseDown)
    loadTerrain()

    return { resize, dispose }
}