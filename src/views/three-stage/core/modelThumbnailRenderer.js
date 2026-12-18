import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { loadGlbBinaryWithCache } from './assetCatalog.js'
import {
  THUMB_TARGET_HEIGHT,
  THUMB_TARGET_WIDTH,
  dataUrlToBlob
} from './thumbnailImageUtils.js'
import { sanitizeMeshMaterialGroups } from './fbxSplitter.js'

const THUMB_WIDTH = THUMB_TARGET_WIDTH
const THUMB_HEIGHT = THUMB_TARGET_HEIGHT
const TARGET_HEIGHT = 1.8

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement('canvas')
    const gl = probeCanvas.getContext('webgl2')
    if (!gl) return true
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER
    const gpu = String(gl.getParameter(param) || '')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
  } catch {
    return true
  }
}

function createContactShadowTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.48
    )
    grad.addColorStop(0, 'rgba(2, 10, 8, 0.62)')
    grad.addColorStop(0.55, 'rgba(2, 10, 8, 0.24)')
    grad.addColorStop(1, 'rgba(2, 10, 8, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose()
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of materials) {
        if (!mat) continue
        mat.map?.dispose()
        mat.normalMap?.dispose()
        mat.roughnessMap?.dispose()
        mat.metalnessMap?.dispose()
        mat.aoMap?.dispose()
        mat.emissiveMap?.dispose()
        mat.alphaMap?.dispose()
        mat.bumpMap?.dispose()
        mat.dispose()
      }
    }
  })
}

function normalizeAndMeasure(model) {
  model.position.set(0, 0, 0)
  model.rotation.set(0, 0, 0)
  model.scale.set(1, 1, 1)
  model.updateMatrixWorld(true)
  model.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.update()
    }
  })

  const box = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3(1, TARGET_HEIGHT, 1)
  box.getSize(size)

  if (!box.isEmpty() && Number.isFinite(box.min.y) && size.y > 1e-3) {
    const scale = TARGET_HEIGHT / size.y
    model.scale.multiplyScalar(scale)
    model.updateMatrixWorld(true)

    const scaledBox = new THREE.Box3().setFromObject(model)
    if (!scaledBox.isEmpty() && Number.isFinite(scaledBox.min.y)) {
      const center = new THREE.Vector3()
      scaledBox.getCenter(center)
      model.position.x -= center.x
      model.position.z -= center.z
      model.position.y -= scaledBox.min.y
      model.updateMatrixWorld(true)
      scaledBox.getSize(size)
    }
  }

  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.frustumCulled = false
    }
  })

  return size
}

export function createModelThumbnailSession() {
  const isSoftwareGl = detectSoftwareWebGL()
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(THUMB_WIDTH, THUMB_HEIGHT, false)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x071513)

  const pmremGenerator = new THREE.PMREMGenerator(renderer)
  const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envTarget.texture
  pmremGenerator.dispose()

  const hemiLight = new THREE.HemisphereLight(0xdcfce7, 0x102420, 1.0)
  scene.add(hemiLight)

  const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.25)
  keyLight.position.set(2.6, 5.2, 4.0)
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(0xa7f3d0, 1.35)
  rimLight.position.set(-2.4, 3.2, -3.8)
  scene.add(rimLight)

  const floorGeo = new THREE.CircleGeometry(1.15, 40)
  floorGeo.rotateX(-Math.PI / 2)
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0e2521,
    roughness: 0.9,
    metalness: 0.05
  })
  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  scene.add(floorMesh)

  const shadowTex = createContactShadowTexture()
  const shadowGeo = new THREE.PlaneGeometry(1.45, 1.45)
  shadowGeo.rotateX(-Math.PI / 2)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat)
  shadowPlane.position.y = 0.004
  scene.add(shadowPlane)

  const aspect = THUMB_WIDTH / THUMB_HEIGHT
  const fovDeg = 34
  const camera = new THREE.PerspectiveCamera(fovDeg, aspect, 0.05, 50)

  const loader = new GLTFLoader()
  let disposed = false

  const renderThumbnail = async (model, signal, onProgress) => {
    if (disposed || signal?.aborted) {
      throw new DOMException('缩略图渲染已取消', 'AbortError')
    }

    onProgress?.({ stage: 'downloading', percent: 0 })
    const { buffer } = await loadGlbBinaryWithCache(model, {
      signal,
      onProgress: (p) => {
        onProgress?.({
          stage: 'downloading',
          percent: p?.percent ?? null,
          loadedBytes: p?.loadedBytes ?? 0,
          totalBytes: p?.totalBytes ?? null
        })
      }
    })
    if (disposed || signal?.aborted) {
      throw new DOMException('缩略图渲染已取消', 'AbortError')
    }

    onProgress?.({ stage: 'rendering', percent: null })
    const gltf = await loader.parseAsync(buffer, '')
    if (disposed || signal?.aborted) {
      disposeObject3D(gltf.scene)
      throw new DOMException('缩略图渲染已取消', 'AbortError')
    }

    const root = gltf.scene
    const meshCount = sanitizeMeshMaterialGroups(root)
    if (meshCount === 0) {
      disposeObject3D(root)
      throw new Error(
        `模型「${model.name}」不包含有效网格数据，请重新导入原始 FBX / GLB`
      )
    }
    const size = normalizeAndMeasure(root)
    scene.add(root)

    try {
      const tanHalfV = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
      const tanHalfH = tanHalfV * aspect
      const targetY = Math.max(0.5, size.y * 0.51)
      const distY = (size.y * 0.5 * 1.2) / tanHalfV
      const horizSpan = Math.max(size.x, size.z * 0.9, 0.7)
      const distX = (horizSpan * 0.5 * 1.26) / tanHalfH
      const dist = Math.max(distY, distX, 2.5)

      const az = THREE.MathUtils.degToRad(20)
      const el = THREE.MathUtils.degToRad(7)
      camera.position.set(
        Math.sin(az) * Math.cos(el) * dist,
        targetY + Math.sin(el) * dist,
        Math.cos(az) * Math.cos(el) * dist
      )
      camera.lookAt(0, targetY, 0)
      camera.updateProjectionMatrix()

      renderer.render(scene, camera)

      let dataUrl = renderer.domElement.toDataURL('image/webp', 0.86)
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = renderer.domElement.toDataURL('image/png')
      }
      return dataUrl
    } finally {
      scene.remove(root)
      disposeObject3D(root)
    }
  }

  const renderThumbnailAsset = async (model, signal, onProgress) => {
    const dataUrl = await renderThumbnail(model, signal, onProgress)
    const blob = dataUrlToBlob(dataUrl)
    return {
      dataUrl,
      blob,
      mimeType: blob.type || 'image/webp',
      sizeBytes: blob.size
    }
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    envTarget.dispose()
    floorGeo.dispose()
    floorMat.dispose()
    shadowTex.dispose()
    shadowGeo.dispose()
    shadowMat.dispose()
    renderer.dispose()
    const gl = renderer.getContext()
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }

  return { renderThumbnail, renderThumbnailAsset, dispose }
}
