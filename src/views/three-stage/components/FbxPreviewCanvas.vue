<template>
  <div ref="hostRef" class="fbx-preview-canvas">
    <div v-if="!parsed" class="preview-empty">
      请选择 .fbx 或 .glb 文件以预览 3D 骨架与动画
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

import { captureCanvasToThumbnail } from '../core/thumbnailImageUtils.js'

const props = defineProps({
  parsed: { type: Object, default: null },
  clipIndex: { type: Number, default: 0 },
  isPlaying: { type: Boolean, default: true }
})

const emit = defineEmits(['preview-ready'])

const hostRef = ref(null)

let renderer = null
let scene = null
let camera = null
let controls = null
let pmremGenerator = null
let envRT = null
let clock = null
let animId = 0
let readyRafId = 0
let resizeObserver = null
let currentGroup = null
let currentMixer = null
let currentSkeletonHelper = null
let gridHelper = null
let studioFloorGeo = null
let studioFloorMat = null
let studioFloorMesh = null
let contextLostHandler = null
let disposed = false

function disposeObj(obj) {
  if (!obj) return
  obj.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose?.()
      const mats = Array.isArray(child.material) ? child.material : [child.material]
      mats.forEach((m) => m?.dispose?.())
    }
  })
}

function clearPreviewModel() {
  if (readyRafId) {
    cancelAnimationFrame(readyRafId)
    readyRafId = 0
  }
  if (currentMixer) {
    currentMixer.stopAllAction()
    currentMixer = null
  }
  if (currentSkeletonHelper && scene) {
    scene.remove(currentSkeletonHelper)
    currentSkeletonHelper.dispose?.()
    currentSkeletonHelper = null
  }
  if (currentGroup && scene) {
    scene.remove(currentGroup)
    disposeObj(currentGroup)
    currentGroup = null
  }
}

let mountSeq = 0

function mountPreview() {
  if (!scene || !camera || !controls) return
  clearPreviewModel()
  if (!props.parsed?.createPreviewClone) return

  const currentSeq = ++mountSeq
  const { model, clips } = props.parsed.createPreviewClone()
  model.updateMatrixWorld(true)
  model.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.update()
    }
    if (obj.isMesh) {
      obj.visible = true
      obj.frustumCulled = false
    }
  })

  const box = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3()
  const center = new THREE.Vector3()
  box.getSize(size)
  const maxDim = Math.max(size.x, size.y, size.z)

  if (maxDim > 0 && Number.isFinite(maxDim)) {
    const scale = 1.75 / (size.y > 0.05 ? size.y : maxDim)
    model.scale.multiplyScalar(scale)
  }
  model.updateMatrixWorld(true)
  box.setFromObject(model)
  box.getCenter(center)
  box.getSize(size)
  model.position.set(-center.x, -box.min.y, -center.z)
  model.updateMatrixWorld(true)

  scene.add(model)
  currentGroup = model

  // If animation-only skeleton with no mesh, show SkeletonHelper
  if (!props.parsed.hasModel) {
    currentSkeletonHelper = new THREE.SkeletonHelper(model)
    if (currentSkeletonHelper.material) {
      currentSkeletonHelper.material.color?.setHex?.(0x5ece90)
    }
    scene.add(currentSkeletonHelper)
  }

  if (clips && clips.length > 0) {
    currentMixer = new THREE.AnimationMixer(model)
    const clip = clips[props.clipIndex] || clips[0]
    if (clip) {
      const action = currentMixer.clipAction(clip)
      action.reset()
      action.setLoop(THREE.LoopRepeat, Infinity)
      action.play()
      currentMixer.update(0)
    }
  }

  // Compute adaptive studio camera framing from actual normalized model dimensions
  const modelHeight = Number.isFinite(size.y) && size.y > 0.05 ? size.y : 1.75
  const horizSpan = Math.max(
    Number.isFinite(size.x) ? size.x : 0.8,
    Number.isFinite(size.z) ? size.z * 0.9 : 0.8,
    0.75
  )
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
  const tanHalfH = tanHalfV * Math.max(camera.aspect || 1, 0.5)
  const targetY = Math.max(0.5, modelHeight * 0.51)
  const distY = (modelHeight * 0.5 * 1.24) / tanHalfV
  const distX = (horizSpan * 0.5 * 1.32) / tanHalfH
  const dist = Math.max(distY, distX, 2.6)
  const az = THREE.MathUtils.degToRad(18)
  const el = THREE.MathUtils.degToRad(8)

  camera.position.set(
    Math.sin(az) * Math.cos(el) * dist,
    targetY + Math.sin(el) * dist,
    Math.cos(az) * Math.cos(el) * dist
  )
  controls.target.set(0, targetY, 0)
  controls.update()

  if (props.parsed.hasModel) {
    const waitTex =
      typeof props.parsed.waitForTextures === 'function'
        ? props.parsed.waitForTextures().catch(() => {})
        : Promise.resolve()

    waitTex.then(() => {
      if (disposed || currentSeq !== mountSeq || !currentGroup) return
      readyRafId = requestAnimationFrame(() => {
        if (disposed || currentSeq !== mountSeq || !currentGroup) return
        readyRafId = requestAnimationFrame(() => {
          readyRafId = 0
          if (!disposed && currentSeq === mountSeq && currentGroup && renderer && scene && camera) {
            renderer.render(scene, camera)
            emit('preview-ready')
          }
        })
      })
    })
  }
}

async function captureThumbnail() {
  if (disposed || !renderer || !scene || !camera || !currentGroup) {
    throw new Error('3D 预览尚未加载完成，请稍后重试')
  }
  const prevGridVisible = gridHelper ? gridHelper.visible : true
  const prevBg = scene.background
  try {
    if (gridHelper) gridHelper.visible = false
    if (studioFloorMesh) studioFloorMesh.visible = true
    scene.background = new THREE.Color(0x071513)
    controls?.update()
    renderer.render(scene, camera)
    return await captureCanvasToThumbnail(renderer.domElement)
  } finally {
    if (gridHelper) gridHelper.visible = prevGridVisible
    scene.background = prevBg
    if (!disposed) {
      renderer.render(scene, camera)
    }
  }
}

defineExpose({ captureThumbnail })

function animate() {
  if (disposed || !renderer || !scene || !camera) return
  const dt = Math.min(clock.getDelta(), 0.05)
  if (currentMixer && props.isPlaying) {
    currentMixer.update(dt)
  }
  controls?.update()
  renderer.render(scene, camera)
  animId = requestAnimationFrame(animate)
}

let resizeRafId = 0

function handleResize() {
  const el = hostRef.value
  if (!el || !renderer || !camera) return
  const w = Math.max(1, el.clientWidth)
  const h = Math.max(1, el.clientHeight)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h, false)
}

function scheduleResize() {
  if (resizeRafId) cancelAnimationFrame(resizeRafId)
  resizeRafId = requestAnimationFrame(() => {
    resizeRafId = 0
    if (!disposed) handleResize()
  })
}

onMounted(() => {
  const el = hostRef.value
  if (!el) return

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x071614)

  const w = Math.max(1, el.clientWidth)
  const h = Math.max(1, el.clientHeight)
  camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 50)
  camera.position.set(0.75, 1.35, 3.15)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(w, h, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  el.appendChild(renderer.domElement)

  contextLostHandler = (e) => {
    e.preventDefault()
  }
  renderer.domElement.addEventListener('webglcontextlost', contextLostHandler, false)

  pmremGenerator = new THREE.PMREMGenerator(renderer)
  envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRT.texture

  scene.add(new THREE.HemisphereLight(0xeafff7, 0x0d2621, 1.2))
  const dir = new THREE.DirectionalLight(0xfff5e8, 1.95)
  dir.position.set(3, 6, 4)
  scene.add(dir)

  const rim = new THREE.DirectionalLight(0xa7f3d0, 1.0)
  rim.position.set(-2.5, 3.2, -3.5)
  scene.add(rim)

  studioFloorGeo = new THREE.CircleGeometry(1.15, 40)
  studioFloorGeo.rotateX(-Math.PI / 2)
  studioFloorMat = new THREE.MeshStandardMaterial({
    color: 0x0e2521,
    roughness: 0.9,
    metalness: 0.05
  })
  studioFloorMesh = new THREE.Mesh(studioFloorGeo, studioFloorMat)
  studioFloorMesh.position.y = -0.002
  scene.add(studioFloorMesh)

  gridHelper = new THREE.GridHelper(6, 12, 0x34d399, 0x163831)
  scene.add(gridHelper)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.target.set(0, 0.9, 0)
  controls.update()

  resizeObserver = new ResizeObserver(scheduleResize)
  resizeObserver.observe(el)

  clock = new THREE.Clock()
  mountPreview()
  animate()
})

watch(
  () => [props.parsed, props.clipIndex],
  () => mountPreview()
)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animId)
  cancelAnimationFrame(readyRafId)
  cancelAnimationFrame(resizeRafId)
  resizeObserver?.disconnect()
  clearPreviewModel()
  if (renderer?.domElement && contextLostHandler) {
    renderer.domElement.removeEventListener('webglcontextlost', contextLostHandler, false)
  }
  studioFloorGeo?.dispose()
  studioFloorMat?.dispose()
  controls?.dispose()
  envRT?.dispose()
  pmremGenerator?.dispose()
  renderer?.dispose()
  if (renderer?.domElement?.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement)
  }
})
</script>

<style scoped>
.fbx-preview-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 260px;
  border-radius: 10px;
  overflow: hidden;
  background: #071614;
  border: 1px solid rgba(94, 206, 144, 0.18);
}

.preview-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  text-align: center;
  color: #6b8f86;
  font-size: 12.5px;
  pointer-events: none;
}
</style>
