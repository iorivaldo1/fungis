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

const props = defineProps({
  parsed: { type: Object, default: null },
  clipIndex: { type: Number, default: 0 },
  isPlaying: { type: Boolean, default: true }
})

const hostRef = ref(null)

let renderer = null
let scene = null
let camera = null
let controls = null
let pmremGenerator = null
let envRT = null
let clock = null
let animId = 0
let resizeObserver = null
let currentGroup = null
let currentMixer = null
let currentSkeletonHelper = null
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

function mountPreview() {
  if (!scene || !camera || !controls) return
  clearPreviewModel()
  if (!props.parsed?.createPreviewClone) return

  const { model, clips } = props.parsed.createPreviewClone()
  model.updateMatrixWorld(true)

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
    }
  }

  camera.position.set(0, 1.45, 3.4)
  controls.target.set(0, 0.9, 0)
  controls.update()
}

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
  camera.position.set(0, 1.45, 3.4)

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

  pmremGenerator = new THREE.PMREMGenerator(renderer)
  envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRT.texture

  scene.add(new THREE.HemisphereLight(0xeafff7, 0x0d2621, 1.2))
  const dir = new THREE.DirectionalLight(0xffffff, 1.8)
  dir.position.set(3, 6, 4)
  scene.add(dir)

  const grid = new THREE.GridHelper(6, 12, 0x34d399, 0x163831)
  scene.add(grid)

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
  cancelAnimationFrame(resizeRafId)
  resizeObserver?.disconnect()
  clearPreviewModel()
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
