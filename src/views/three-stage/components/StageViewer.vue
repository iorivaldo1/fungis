<template>
  <div
    ref="containerRef"
    class="stage-viewer"
    :class="{ 'is-drag-over': isExternalDragOver }"
    @dragover.prevent="handleDragOver"
    @dragleave="handleDragLeave"
    @drop.prevent="handleDrop"
  >
    <div v-if="isExternalDragOver" class="drop-hint-banner">
      释放以将角色放置到绿色标记位置
    </div>

    <div v-if="loadingCount > 0" class="stage-loading-pill">
      <span class="stage-spinner" />
      <span>{{ loadingMessage || '正在加载 3D 资源...' }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
import { loadGlbBinaryWithCache } from '../core/assetCatalog.js'
import {
  captureRestHipsHeight,
  measureAnimationRigHipsHeight,
  retargetClipForModel
} from '../core/animationRetarget.js'
import { sanitizeMeshMaterialGroups } from '../core/fbxSplitter.js'

const STAGE_SIZE = 24
const STAGE_HALF = STAGE_SIZE / 2
const TARGET_MODEL_HEIGHT = 1.78
const DEFAULT_CAM_POS = new THREE.Vector3(0, 2.35, 5.4)
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 0.95, 0)

const props = defineProps({
  instances: { type: Array, default: () => [] },
  models: { type: Array, default: () => [] },
  animations: { type: Array, default: () => [] },
  selectedInstanceId: { type: String, default: null },
  globalIsPlaying: { type: Boolean, default: true },
  activeCombo: { type: Object, default: null },
  leftClearance: { type: Number, default: 20 }
})

const emit = defineEmits([
  'select-instance',
  'move-instance',
  'drop-model',
  'anchor-change',
  'camera-change',
  'download-progress',
  'combo-step-change',
  'combo-complete',
  'stage-error'
])

const containerRef = ref(null)
const isExternalDragOver = ref(false)
const loadingCount = ref(0)
const loadingMessage = ref('')

// Pre-allocated math helpers (zero per-frame GC)
const HIT_PROXY_LAYER = 1
const HOVER_THROTTLE_MS = 48
const _ndc = new THREE.Vector2()
const _raycaster = new THREE.Raycaster()
_raycaster.layers.set(HIT_PROXY_LAYER)
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const _hitPoint = new THREE.Vector3()
const _anchorWorld = new THREE.Vector3()
const _box = new THREE.Box3()
const _size = new THREE.Vector3()
const _center = new THREE.Vector3()
const _camOffset = new THREE.Vector3()
const _spherical = new THREE.Spherical()
const _pickProxies = []
const _pickHits = []

// Scene resources
let renderer = null
let scene = null
let camera = null
let controls = null
let pmremGenerator = null
let envRenderTarget = null
let skyboxTexture = null
let clock = null
let isSoftwareGl = false
let disposed = false
let animFrameId = 0
let afterDrawTimer = 0

// Shared meshes / markers
let dropMarkerGroup = null
let selectionRingGroup = null
let stageGroup = null
let hitProxyGeo = null
let hitProxyMat = null

// Parsed GLB template caches (in-memory for current session)
const gltfLoader = new GLTFLoader()
const modelTemplateCache = new Map() // url -> Promise<{ scene, restHipsHeight, baseGroundY, proxySize, headHeight }>
const animTemplateCache = new Map() // url -> Promise<{ clip, sourceHipsHeight }>
const activeDownloads = new Map() // taskId -> { id, label, loaded, total, phase }

// Live stage entities: instanceId -> runtime record
const runtimeInstances = new Map()

// Pointer interaction state
const dragState = {
  mode: 'none', // 'none' | 'candidate' | 'dragging'
  instanceId: null,
  pointerId: null,
  downX: 0,
  downY: 0,
  offsetX: 0,
  offsetZ: 0
}

let isOrbiting = false
let cachedCanvasRect = null
let lastCursor = 'grab'
let hoverRafId = 0
let hoverTimerId = 0
let lastHoverCheckTime = 0
let pendingHoverX = 0
let pendingHoverY = 0
let hasPendingHover = false

let lastCameraEmitTime = 0
let lastAnchorKey = ''
let resizeObserver = null

function createCheckerboardTexture() {
  const size = 512
  const cells = 8
  const cell = size / cells
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#112824' : '#0b1b18'
      ctx.fillRect(x * cell, y * cell, cell, cell)
    }
  }

  ctx.strokeStyle = 'rgba(94, 206, 144, 0.08)'
  ctx.lineWidth = 1
  for (let i = 0; i <= cells; i++) {
    const p = i * cell + 0.5
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, size)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, p)
    ctx.lineTo(size, p)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 6)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function buildStageEnvironment() {
  stageGroup = new THREE.Group()

  const floorTex = createCheckerboardTexture()
  const floorGeo = new THREE.PlaneGeometry(STAGE_SIZE, STAGE_SIZE)
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.78,
    metalness: 0.14
  })
  const floorMesh = new THREE.Mesh(floorGeo, floorMat)
  floorMesh.rotation.x = -Math.PI / 2
  floorMesh.receiveShadow = !isSoftwareGl
  stageGroup.add(floorMesh)

  // Thin emerald border perimeter around the 24x24 stage
  const borderPts = [
    new THREE.Vector3(-STAGE_HALF, 0.008, -STAGE_HALF),
    new THREE.Vector3(STAGE_HALF, 0.008, -STAGE_HALF),
    new THREE.Vector3(STAGE_HALF, 0.008, STAGE_HALF),
    new THREE.Vector3(-STAGE_HALF, 0.008, STAGE_HALF),
    new THREE.Vector3(-STAGE_HALF, 0.008, -STAGE_HALF)
  ]
  const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts)
  const borderMat = new THREE.LineBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.42
  })
  const borderLine = new THREE.Line(borderGeo, borderMat)
  stageGroup.add(borderLine)

  // Center subtle calibration ring
  const centerRingGeo = new THREE.RingGeometry(0.95, 0.99, 64)
  const centerRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  const centerRing = new THREE.Mesh(centerRingGeo, centerRingMat)
  centerRing.rotation.x = -Math.PI / 2
  centerRing.position.y = 0.004
  stageGroup.add(centerRing)

  // Plinth skirt beneath floor for grounded depth
  const skirtGeo = new THREE.BoxGeometry(STAGE_SIZE + 0.16, 0.36, STAGE_SIZE + 0.16)
  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x061412,
    roughness: 0.85,
    metalness: 0.2
  })
  const skirt = new THREE.Mesh(skirtGeo, skirtMat)
  skirt.position.y = -0.185
  stageGroup.add(skirt)

  scene.add(stageGroup)

  // Selection ring under active character
  selectionRingGroup = new THREE.Group()
  selectionRingGroup.visible = false
  const selOuter = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.65, 56),
    new THREE.MeshBasicMaterial({
      color: 0x5ece90,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  )
  selOuter.rotation.x = -Math.PI / 2
  selOuter.position.y = 0.012
  const selDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 48),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  )
  selDisc.rotation.x = -Math.PI / 2
  selDisc.position.y = 0.01
  selectionRingGroup.add(selOuter, selDisc)
  scene.add(selectionRingGroup)

  // External drag-and-drop placement marker
  dropMarkerGroup = new THREE.Group()
  dropMarkerGroup.visible = false
  const dropRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.52, 48),
    new THREE.MeshBasicMaterial({
      color: 0x5ece90,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  )
  dropRing.rotation.x = -Math.PI / 2
  dropRing.position.y = 0.018
  const dropCrossA = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.03),
    new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  )
  dropCrossA.rotation.x = -Math.PI / 2
  dropCrossA.position.y = 0.02
  const dropCrossB = dropCrossA.clone()
  dropCrossB.rotation.z = Math.PI / 2
  dropMarkerGroup.add(dropRing, dropCrossA, dropCrossB)
  scene.add(dropMarkerGroup)
}

function parseGlbBuffer(buffer) {
  return new Promise((resolve, reject) => {
    gltfLoader.parse(buffer, '', resolve, reject)
  })
}

function emitActiveDownloads() {
  emit(
    'download-progress',
    Array.from(activeDownloads.values(), (task) => ({ ...task }))
  )
}

function updateDownloadTask(id, label, loaded, total, phase = 'downloading') {
  activeDownloads.set(id, {
    id,
    label,
    loaded: loaded || 0,
    total: total || 0,
    phase
  })
  emitActiveDownloads()
}

function finishDownloadTask(id) {
  if (activeDownloads.delete(id)) {
    emitActiveDownloads()
  }
}

async function fetchModelTemplate(modelAsset) {
  const cacheKey = modelAsset.url
  if (modelTemplateCache.has(cacheKey)) {
    return modelTemplateCache.get(cacheKey)
  }

  const taskId = `model:${cacheKey}`
  const taskLabel = `模型 · ${modelAsset.name}`

  const promise = (async () => {
    loadingCount.value += 1
    loadingMessage.value = `正在加载模型 ${modelAsset.name}...`
    updateDownloadTask(taskId, taskLabel, 0, modelAsset.sizeBytes || 0, 'downloading')
    try {
      const { buffer } = await loadGlbBinaryWithCache(modelAsset, {
        onProgress: (p) => {
          updateDownloadTask(
            taskId,
            taskLabel,
            p?.loadedBytes || 0,
            p?.totalBytes || modelAsset.sizeBytes || 0,
            'downloading'
          )
        }
      })
      const finalBytes = buffer?.byteLength || modelAsset.sizeBytes || 0
      updateDownloadTask(taskId, taskLabel, finalBytes, finalBytes, 'parsing')
      const gltf = await parseGlbBuffer(buffer)
      const root = gltf.scene
      const meshCount = sanitizeMeshMaterialGroups(root)
      if (meshCount === 0) {
        root.clear()
        throw new Error(
          `模型「${modelAsset.name}」不包含有效网格数据（历史导出损坏），请重新导入原始 FBX / GLB 覆盖`
        )
      }
      root.updateMatrixWorld(true)
      root.traverse((obj) => {
        if (obj.isSkinnedMesh && obj.skeleton) {
          obj.skeleton.update()
        }
      })

      // Normalize height and feet position on template once
      _box.setFromObject(root)
      _box.getSize(_size)
      const maxDim = Math.max(_size.x, _size.y, _size.z)
      if (maxDim > 0 && Number.isFinite(maxDim)) {
        const height = _size.y > 0.05 ? _size.y : maxDim
        const scale = TARGET_MODEL_HEIGHT / height
        root.scale.multiplyScalar(scale)
      }
      root.updateMatrixWorld(true)
      _box.setFromObject(root)
      _box.getSize(_size)
      _box.getCenter(_center)
      root.position.set(-_center.x, -_box.min.y, -_center.z)
      root.updateMatrixWorld(true)

      const proxyWidth = Number.isFinite(_size.x)
        ? THREE.MathUtils.clamp(_size.x * 1.04, 0.58, 2.4)
        : 0.78
      const proxyHeight = Number.isFinite(_size.y)
        ? THREE.MathUtils.clamp(_size.y * 1.02, 1.0, 2.8)
        : TARGET_MODEL_HEIGHT
      const proxyDepth = Number.isFinite(_size.z)
        ? THREE.MathUtils.clamp(_size.z * 1.08, 0.5, 2.4)
        : 0.62
      const headHeight = Number.isFinite(_size.y)
        ? Math.max(1.4, _size.y + 0.16)
        : 1.94

      const restHipsHeight = captureRestHipsHeight(root)
      return {
        scene: root,
        restHipsHeight,
        baseGroundY: root.position.y,
        proxySize: [proxyWidth, proxyHeight, proxyDepth],
        headHeight
      }
    } catch (err) {
      modelTemplateCache.delete(cacheKey)
      throw err
    } finally {
      loadingCount.value = Math.max(0, loadingCount.value - 1)
      finishDownloadTask(taskId)
    }
  })()

  modelTemplateCache.set(cacheKey, promise)
  return promise
}

async function fetchAnimationTemplate(animAsset) {
  const cacheKey = animAsset.url
  if (animTemplateCache.has(cacheKey)) {
    return animTemplateCache.get(cacheKey)
  }

  const taskId = `anim:${cacheKey}`
  const taskLabel = `动作 · ${animAsset.name}`

  const promise = (async () => {
    loadingCount.value += 1
    loadingMessage.value = `正在加载动作 ${animAsset.name}...`
    updateDownloadTask(taskId, taskLabel, 0, animAsset.sizeBytes || 0, 'downloading')
    try {
      const { buffer } = await loadGlbBinaryWithCache(animAsset, {
        onProgress: (p) => {
          updateDownloadTask(
            taskId,
            taskLabel,
            p?.loadedBytes || 0,
            p?.totalBytes || animAsset.sizeBytes || 0,
            'downloading'
          )
        }
      })
      const finalBytes = buffer?.byteLength || animAsset.sizeBytes || 0
      updateDownloadTask(taskId, taskLabel, finalBytes, finalBytes, 'parsing')
      const gltf = await parseGlbBuffer(buffer)
      const clip = gltf.animations?.[0] || null
      if (!clip) {
        throw new Error(`动作文件「${animAsset.name}」不包含动画轨道`)
      }
      let sourceModelName = ''
      let userDataHipsHeight = 0
      if (gltf.scene) {
        const candidates = [gltf.scene, ...(gltf.scene.children || [])]
        for (const node of candidates) {
          if (!sourceModelName && node?.userData?.sourceModelName) {
            sourceModelName = String(node.userData.sourceModelName)
          }
          if (
            userDataHipsHeight <= 1e-4 &&
            typeof node?.userData?.restHipsHeight === 'number' &&
            Number.isFinite(node.userData.restHipsHeight) &&
            node.userData.restHipsHeight > 1e-4
          ) {
            userDataHipsHeight = node.userData.restHipsHeight
          }
        }
      }
      const measuredHips = gltf.scene ? measureAnimationRigHipsHeight(gltf.scene) : 0
      const sourceHipsHeight = measuredHips > 1e-4 ? measuredHips : userDataHipsHeight
      return { clip, sourceHipsHeight, sourceModelName }
    } catch (err) {
      animTemplateCache.delete(cacheKey)
      throw err
    } finally {
      loadingCount.value = Math.max(0, loadingCount.value - 1)
      finishDownloadTask(taskId)
    }
  })()

  animTemplateCache.set(cacheKey, promise)
  return promise
}

function disposeObject3D(obj) {
  if (!obj) return
  obj.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose?.()
      const mats = Array.isArray(child.material) ? child.material : [child.material]
      mats.forEach((m) => {
        if (!m) return
        m.map?.dispose?.()
        m.normalMap?.dispose?.()
        m.roughnessMap?.dispose?.()
        m.metalnessMap?.dispose?.()
        m.emissiveMap?.dispose?.()
        m.aoMap?.dispose?.()
        m.dispose?.()
      })
    }
  })
}

function computePosedMinY(modelRoot) {
  modelRoot.updateMatrixWorld(true)
  let minY = Infinity
  const tempBox = new THREE.Box3()
  const v = new THREE.Vector3()

  modelRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.update()
      if (typeof obj.computeBoundingBox === 'function') {
        obj.computeBoundingBox()
        if (obj.boundingBox && !obj.boundingBox.isEmpty()) {
          tempBox.copy(obj.boundingBox).applyMatrix4(obj.matrixWorld)
          if (tempBox.min.y < minY) minY = tempBox.min.y
        }
      }
    } else if (obj.geometry) {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox()
      if (obj.geometry.boundingBox && !obj.geometry.boundingBox.isEmpty()) {
        tempBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld)
        if (tempBox.min.y < minY) minY = tempBox.min.y
      }
    }
  })

  // Fallback to skeleton bone lowest point if SkinnedMesh bounding box wasn't finite
  if (!Number.isFinite(minY)) {
    modelRoot.traverse((obj) => {
      if (obj.isBone) {
        obj.getWorldPosition(v)
        if (v.y < minY) minY = v.y
      }
    })
  }
  return minY
}

function alignAnimatedFeetToGround(runtime) {
  if (!runtime || !runtime.modelRoot || !runtime.mixer) return
  // Reset back to rest ground offset first so shifts never accumulate
  runtime.modelRoot.position.y = runtime.baseGroundY
  runtime.mixer.update(0.001)
  runtime.container.updateMatrixWorld(true)

  const posedMinY = computePosedMinY(runtime.modelRoot)
  if (!Number.isFinite(posedMinY)) return

  // Correct half-submerged or floating skeletons from Mixamo/FBX root offsets
  if (posedMinY < -0.06 || posedMinY > 0.28) {
    const deltaY = THREE.MathUtils.clamp(-posedMinY, -1.35, 1.35)
    runtime.modelRoot.position.y = runtime.baseGroundY + deltaY
    runtime.container.updateMatrixWorld(true)
  }
}

function clearComboListener(runtime) {
  if (runtime?.mixer && runtime.comboFinishedHandler) {
    runtime.mixer.removeEventListener('finished', runtime.comboFinishedHandler)
    runtime.comboFinishedHandler = null
  }
}

async function applySingleAnimation(runtime, animationId, requestToken) {
  if (!runtime || !runtime.mixer || !runtime.modelRoot) return
  clearComboListener(runtime)
  runtime.comboToken = null

  if (!animationId) {
    if (runtime.currentAction) {
      runtime.currentAction.fadeOut(0.22)
      runtime.currentAction = null
    }
    runtime.mixer.stopAllAction()
    runtime.modelRoot.position.y = runtime.baseGroundY
    runtime.appliedAnimationId = null
    return
  }

  const animAsset = props.animations.find((a) => a.id === animationId)
  if (!animAsset) return

  try {
    const { clip, sourceHipsHeight, sourceModelName } = await fetchAnimationTemplate(animAsset)
    if (disposed || runtime.animRequestToken !== requestToken) return

    const retargeted = retargetClipForModel(
      clip,
      runtime.modelRoot,
      runtime.modelName,
      {
        restHipsHeight: sourceHipsHeight,
        sourceModelName,
        targetRestHipsHeight: runtime.restHipsHeight
      }
    )

    const nextAction = runtime.mixer.clipAction(retargeted)
    nextAction.reset()
    nextAction.setLoop(THREE.LoopRepeat, Infinity)
    nextAction.clampWhenFinished = false
    nextAction.enabled = true
    nextAction.setEffectiveWeight(1)
    nextAction.play()

    if (runtime.currentAction && runtime.currentAction !== nextAction) {
      runtime.currentAction.crossFadeTo(nextAction, 0.28, false)
    }

    runtime.currentAction = nextAction
    runtime.appliedAnimationId = animationId
    runtime.pendingAnimationId = animationId
    alignAnimatedFeetToGround(runtime)
  } catch (err) {
    if (runtime.animRequestToken === requestToken) {
      runtime.pendingAnimationId = runtime.appliedAnimationId
    }
    emit('stage-error', err?.message || `加载动作失败：${animAsset.name}`)
  }
}

async function playComboStep(runtime, combo, stepIndex, requestToken) {
  if (!runtime || !runtime.mixer || !runtime.modelRoot) return
  const step = combo.steps[stepIndex]
  if (!step) return

  const animAsset = props.animations.find((a) => a.id === step.animationId)
  if (!animAsset) {
    emit('stage-error', `连招动作缺失：${step.animationName}`)
    return
  }

  try {
    const { clip, sourceHipsHeight, sourceModelName } = await fetchAnimationTemplate(animAsset)
    if (disposed || runtime.comboToken !== requestToken) return

    const retargeted = retargetClipForModel(
      clip,
      runtime.modelRoot,
      runtime.modelName,
      {
        restHipsHeight: sourceHipsHeight,
        sourceModelName,
        targetRestHipsHeight: runtime.restHipsHeight
      }
    )

    const nextAction = runtime.mixer.clipAction(retargeted)
    nextAction.reset()
    nextAction.setLoop(THREE.LoopOnce, 1)
    nextAction.clampWhenFinished = true
    nextAction.enabled = true
    nextAction.setEffectiveWeight(1)
    nextAction.play()

    if (runtime.currentAction && runtime.currentAction !== nextAction) {
      runtime.currentAction.crossFadeTo(nextAction, 0.25, false)
    }
    runtime.currentAction = nextAction
    runtime.appliedAnimationId = step.animationId
    alignAnimatedFeetToGround(runtime)

    emit('combo-step-change', {
      instanceId: runtime.id,
      stepIndex,
      total: combo.steps.length,
      animationName: step.animationName
    })

    clearComboListener(runtime)
    const onFinished = (ev) => {
      if (ev.action !== nextAction) return
      clearComboListener(runtime)
      if (disposed || runtime.comboToken !== requestToken) return

      const nextIndex = stepIndex + 1
      if (nextIndex < combo.steps.length) {
        playComboStep(runtime, combo, nextIndex, requestToken)
      } else if (combo.loop) {
        playComboStep(runtime, combo, 0, requestToken)
      } else {
        emit('combo-complete', runtime.id)
      }
    }
    runtime.comboFinishedHandler = onFinished
    runtime.mixer.addEventListener('finished', onFinished)
  } catch (err) {
    emit('stage-error', err?.message || `连招播放失败：${step.animationName}`)
  }
}

async function mountModelForRuntime(runtime, instanceData, requestToken) {
  const modelAsset = props.models.find((m) => m.id === instanceData.modelId)
  if (!modelAsset) return

  try {
    const template = await fetchModelTemplate(modelAsset)
    if (disposed || runtime.modelRequestToken !== requestToken) return

    // Detach previous cloned model without disposing shared template geometry/textures
    if (runtime.modelRoot) {
      clearComboListener(runtime)
      runtime.mixer?.stopAllAction()
      runtime.container.remove(runtime.modelRoot)
      runtime.modelRoot = null
      runtime.mixer = null
      runtime.currentAction = null
    }

    const cloned = SkeletonUtils.clone(template.scene)
    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = !isSoftwareGl
        obj.receiveShadow = !isSoftwareGl
        obj.frustumCulled = false
        obj.userData.instanceId = runtime.id
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
          mats.forEach((mat) => {
            if ('envMapIntensity' in mat) mat.envMapIntensity = 1.15
          })
        }
      }
    })

    runtime.container.add(cloned)
    runtime.modelRoot = cloned
    runtime.modelId = modelAsset.id
    runtime.pendingModelId = modelAsset.id
    runtime.modelName = modelAsset.name
    runtime.restHipsHeight = template.restHipsHeight
    runtime.baseGroundY = template.baseGroundY
    runtime.mixer = new THREE.AnimationMixer(cloned)
    runtime.appliedAnimationId = undefined
    runtime.pendingAnimationId = undefined

    // Fit lightweight Layer-1 hit proxy and popover anchor height to normalized local bounds
    const [proxyW, proxyH, proxyD] = template.proxySize || [0.78, TARGET_MODEL_HEIGHT, 0.62]
    if (runtime.hitProxy) {
      runtime.hitProxy.scale.set(proxyW, proxyH, proxyD)
      runtime.hitProxy.position.set(0, proxyH * 0.5, 0)
    }
    runtime.headHeight = template.headHeight || 1.94

    // Apply combo or single animation
    if (props.activeCombo && props.activeCombo.instanceId === runtime.id && props.activeCombo.steps?.length) {
      const cToken = props.activeCombo.runToken
      runtime.comboToken = cToken
      playComboStep(runtime, props.activeCombo, 0, cToken)
    } else {
      runtime.animRequestToken += 1
      runtime.pendingAnimationId = instanceData.animationId
      applySingleAnimation(runtime, instanceData.animationId, runtime.animRequestToken)
    }
  } catch (err) {
    if (runtime.modelRequestToken === requestToken) {
      runtime.pendingModelId = runtime.modelId
    }
    emit('stage-error', err?.message || `加载模型失败：${modelAsset.name}`)
  }
}

function syncInstances() {
  if (!scene) return
  const nextIds = new Set(props.instances.map((i) => i.id))

  // Remove deleted instances (do not dispose shared template geometry/textures)
  for (const [id, runtime] of runtimeInstances.entries()) {
    if (!nextIds.has(id)) {
      clearComboListener(runtime)
      runtime.mixer?.stopAllAction()
      scene.remove(runtime.container)
      runtimeInstances.delete(id)
    }
  }

  // Add or update instances
  for (const inst of props.instances) {
    let runtime = runtimeInstances.get(inst.id)
    if (!runtime) {
      const container = new THREE.Group()
      container.position.set(inst.position[0], 0, inst.position[2])
      container.rotation.y = inst.rotationY || 0

      // Lightweight 12-triangle proxy box on Layer 1 for zero-cost raycasting
      const hitProxy = createHitProxy(inst.id)
      container.add(hitProxy)
      scene.add(container)

      runtime = {
        id: inst.id,
        container,
        hitProxy,
        modelRoot: null,
        mixer: null,
        currentAction: null,
        modelId: null,
        pendingModelId: null,
        modelName: '',
        restHipsHeight: null,
        baseGroundY: 0,
        headHeight: 1.9,
        appliedAnimationId: undefined,
        pendingAnimationId: undefined,
        targetRotationY: inst.rotationY || 0,
        isPlaying: inst.isPlaying !== false,
        modelRequestToken: 0,
        animRequestToken: 0,
        comboToken: null,
        comboFinishedHandler: null
      }
      runtimeInstances.set(inst.id, runtime)
    }

    // Update position (unless currently dragging this instance)
    if (!(dragState.mode === 'dragging' && dragState.instanceId === inst.id)) {
      runtime.container.position.set(inst.position[0], 0, inst.position[2])
    }
    runtime.targetRotationY = inst.rotationY || 0
    runtime.isPlaying = inst.isPlaying !== false

    if (runtime.pendingModelId !== inst.modelId) {
      runtime.pendingModelId = inst.modelId
      runtime.modelRequestToken += 1
      mountModelForRuntime(runtime, inst, runtime.modelRequestToken)
    } else if (runtime.modelRoot) {
      const isComboOwner =
        props.activeCombo &&
        props.activeCombo.instanceId === inst.id &&
        props.activeCombo.steps?.length > 0
      if (!isComboOwner && runtime.pendingAnimationId !== inst.animationId) {
        runtime.pendingAnimationId = inst.animationId
        runtime.animRequestToken += 1
        applySingleAnimation(runtime, inst.animationId, runtime.animRequestToken)
      }
    }
  }
}

function syncActiveCombo() {
  const combo = props.activeCombo
  for (const [id, runtime] of runtimeInstances.entries()) {
    if (combo && combo.instanceId === id && combo.steps?.length > 0) {
      if (runtime.comboToken !== combo.runToken && runtime.modelRoot) {
        runtime.comboToken = combo.runToken
        playComboStep(runtime, combo, 0, combo.runToken)
      }
    } else if (runtime.comboToken !== null) {
      clearComboListener(runtime)
      runtime.comboToken = null
      const instData = props.instances.find((i) => i.id === id)
      if (instData && runtime.modelRoot) {
        runtime.animRequestToken += 1
        applySingleAnimation(runtime, instData.animationId, runtime.animRequestToken)
      }
    }
  }
}

function createHitProxy(instanceId) {
  if (!hitProxyGeo) {
    hitProxyGeo = new THREE.BoxGeometry(1, 1, 1)
  }
  if (!hitProxyMat) {
    hitProxyMat = new THREE.MeshBasicMaterial({ visible: false })
  }
  const proxy = new THREE.Mesh(hitProxyGeo, hitProxyMat)
  proxy.name = `hit-proxy-${instanceId}`
  proxy.layers.set(HIT_PROXY_LAYER)
  proxy.castShadow = false
  proxy.receiveShadow = false
  proxy.scale.set(0.78, TARGET_MODEL_HEIGHT, 0.62)
  proxy.position.set(0, TARGET_MODEL_HEIGHT * 0.5, 0)
  proxy.userData.instanceId = instanceId
  return proxy
}

function refreshCanvasRect() {
  const dom = renderer?.domElement
  cachedCanvasRect = dom ? dom.getBoundingClientRect() : null
  return cachedCanvasRect
}

function getCanvasRect(forceRefresh = false) {
  if (forceRefresh || !cachedCanvasRect || cachedCanvasRect.width <= 0 || cachedCanvasRect.height <= 0) {
    return refreshCanvasRect()
  }
  return cachedCanvasRect
}

function setCanvasCursor(nextCursor) {
  if (!renderer?.domElement || lastCursor === nextCursor) return
  lastCursor = nextCursor
  renderer.domElement.style.cursor = nextCursor
}

function cancelPendingHover() {
  hasPendingHover = false
  if (hoverRafId) {
    cancelAnimationFrame(hoverRafId)
    hoverRafId = 0
  }
  if (hoverTimerId) {
    clearTimeout(hoverTimerId)
    hoverTimerId = 0
  }
}

function flushHoverPick(now) {
  hoverRafId = 0
  if (disposed || !hasPendingHover || dragState.mode !== 'none' || isOrbiting) {
    hasPendingHover = false
    return
  }
  const elapsed = now - lastHoverCheckTime
  if (elapsed < HOVER_THROTTLE_MS) {
    if (!hoverTimerId) {
      hoverTimerId = window.setTimeout(() => {
        hoverTimerId = 0
        if (!disposed && hasPendingHover && !hoverRafId) {
          hoverRafId = requestAnimationFrame(flushHoverPick)
        }
      }, Math.max(8, Math.ceil(HOVER_THROTTLE_MS - elapsed)))
    }
    return
  }
  lastHoverCheckTime = now
  hasPendingHover = false
  const hovered = pickInstanceAt(pendingHoverX, pendingHoverY, false)
  setCanvasCursor(hovered ? 'pointer' : 'grab')
}

function clientToGroundPoint(clientX, clientY, outVec, forceRect = false) {
  if (!camera) return false
  const rect = getCanvasRect(forceRect)
  if (!rect || rect.width <= 0 || rect.height <= 0) return false
  _ndc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  )
  _raycaster.setFromCamera(_ndc, camera)
  const hit = _raycaster.ray.intersectPlane(_groundPlane, outVec)
  if (!hit) return false
  const limit = STAGE_HALF - 0.6
  outVec.x = THREE.MathUtils.clamp(outVec.x, -limit, limit)
  outVec.z = THREE.MathUtils.clamp(outVec.z, -limit, limit)
  outVec.y = 0
  return true
}

function pickInstanceAt(clientX, clientY, forceRect = false) {
  if (!camera) return null
  const rect = getCanvasRect(forceRect)
  if (!rect || rect.width <= 0 || rect.height <= 0) return null
  _ndc.set(
    ((clientX - rect.left) / rect.width) * 2 - 1,
    -((clientY - rect.top) / rect.height) * 2 + 1
  )
  _raycaster.setFromCamera(_ndc, camera)

  _pickProxies.length = 0
  for (const runtime of runtimeInstances.values()) {
    if (runtime.modelRoot && runtime.hitProxy) {
      _pickProxies.push(runtime.hitProxy)
    }
  }
  if (!_pickProxies.length) return null

  _pickHits.length = 0
  _raycaster.intersectObjects(_pickProxies, false, _pickHits)
  if (!_pickHits.length) return null
  return _pickHits[0].object?.userData?.instanceId || null
}

function handleControlsStart() {
  isOrbiting = true
  cancelPendingHover()
}

function handleControlsEnd() {
  isOrbiting = false
}

function handlePointerEnter() {
  refreshCanvasRect()
}

function handlePointerLeave() {
  cancelPendingHover()
  if (dragState.mode === 'none') {
    setCanvasCursor('grab')
  }
}

function handlePointerDown(e) {
  if (e.button !== 0) return
  cancelPendingHover()
  const pickedId = pickInstanceAt(e.clientX, e.clientY, true)
  if (!pickedId) {
    if (props.selectedInstanceId) {
      emit('select-instance', null)
    }
    return
  }

  const runtime = runtimeInstances.get(pickedId)
  if (!runtime) return

  dragState.mode = 'candidate'
  dragState.instanceId = pickedId
  dragState.pointerId = e.pointerId
  dragState.downX = e.clientX
  dragState.downY = e.clientY

  if (clientToGroundPoint(e.clientX, e.clientY, _hitPoint)) {
    dragState.offsetX = runtime.container.position.x - _hitPoint.x
    dragState.offsetZ = runtime.container.position.z - _hitPoint.z
  } else {
    dragState.offsetX = 0
    dragState.offsetZ = 0
  }

  if (controls) controls.enabled = false
  renderer?.domElement?.setPointerCapture?.(e.pointerId)
}

function handlePointerMove(e) {
  if (dragState.mode === 'none' || e.pointerId !== dragState.pointerId) {
    // Throttled lightweight hover check (skipped during camera orbit or active button press)
    if (dragState.mode === 'none' && !isOrbiting && e.buttons === 0 && renderer?.domElement) {
      pendingHoverX = e.clientX
      pendingHoverY = e.clientY
      hasPendingHover = true
      if (!hoverRafId) {
        hoverRafId = requestAnimationFrame(flushHoverPick)
      }
    }
    return
  }

  const dist = Math.hypot(e.clientX - dragState.downX, e.clientY - dragState.downY)
  if (dragState.mode === 'candidate' && dist > 6) {
    dragState.mode = 'dragging'
    setCanvasCursor('grabbing')
  }

  if (dragState.mode === 'dragging') {
    const runtime = runtimeInstances.get(dragState.instanceId)
    if (runtime && clientToGroundPoint(e.clientX, e.clientY, _hitPoint)) {
      const limit = STAGE_HALF - 0.6
      const nx = THREE.MathUtils.clamp(_hitPoint.x + dragState.offsetX, -limit, limit)
      const nz = THREE.MathUtils.clamp(_hitPoint.z + dragState.offsetZ, -limit, limit)
      runtime.container.position.set(nx, 0, nz)
    }
  }
}

function handlePointerUp(e) {
  if (dragState.mode === 'none' || e.pointerId !== dragState.pointerId) return
  const wasDragging = dragState.mode === 'dragging'
  const instId = dragState.instanceId

  dragState.mode = 'none'
  dragState.instanceId = null
  dragState.pointerId = null
  if (controls) controls.enabled = true
  renderer?.domElement?.releasePointerCapture?.(e.pointerId)
  setCanvasCursor('grab')

  if (wasDragging) {
    const runtime = runtimeInstances.get(instId)
    if (runtime) {
      emit('move-instance', {
        id: instId,
        position: [runtime.container.position.x, 0, runtime.container.position.z]
      })
    }
  } else if (instId) {
    emit('select-instance', instId)
  }
}

function handleDragOver(e) {
  isExternalDragOver.value = true
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  if (dropMarkerGroup && clientToGroundPoint(e.clientX, e.clientY, _hitPoint)) {
    dropMarkerGroup.visible = true
    dropMarkerGroup.position.set(_hitPoint.x, 0, _hitPoint.z)
  }
}

function handleDragLeave(e) {
  const el = containerRef.value
  if (el && e.relatedTarget && el.contains(e.relatedTarget)) return
  isExternalDragOver.value = false
  if (dropMarkerGroup) dropMarkerGroup.visible = false
}

function handleDrop(e) {
  isExternalDragOver.value = false
  if (dropMarkerGroup) dropMarkerGroup.visible = false
  const modelId =
    e.dataTransfer?.getData('application/x-fungis-model-id') ||
    e.dataTransfer?.getData('text/plain')
  if (!modelId) return
  const pos = [0, 0, 0]
  if (clientToGroundPoint(e.clientX, e.clientY, _hitPoint)) {
    pos[0] = _hitPoint.x
    pos[2] = _hitPoint.z
  }
  emit('drop-model', { modelId, position: pos })
}

function updateSelectedAnchorAndRing() {
  const selectedId = props.selectedInstanceId
  const runtime = selectedId ? runtimeInstances.get(selectedId) : null

  if (!runtime || !camera || !renderer) {
    if (selectionRingGroup) selectionRingGroup.visible = false
    if (lastAnchorKey !== 'null') {
      lastAnchorKey = 'null'
      emit('anchor-change', null)
    }
    return
  }

  if (selectionRingGroup) {
    selectionRingGroup.visible = true
    selectionRingGroup.position.set(
      runtime.container.position.x,
      0,
      runtime.container.position.z
    )
  }

  const el = containerRef.value
  if (!el) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (w <= 0 || h <= 0) return

  _anchorWorld.set(
    runtime.container.position.x,
    runtime.headHeight,
    runtime.container.position.z
  )
  _anchorWorld.project(camera)

  if (_anchorWorld.z > 1) {
    if (lastAnchorKey !== 'null') {
      lastAnchorKey = 'null'
      emit('anchor-change', null)
    }
    return
  }

  const rawX = (_anchorWorld.x * 0.5 + 0.5) * w
  const rawY = (-_anchorWorld.y * 0.5 + 0.5) * h

  // Clamp cleanly so popover never collides with open left drawer, top badges, or bottom dock
  const minX = Math.max(150, props.leftClearance + 132)
  const maxX = Math.max(minX + 10, w - 160)
  const x = Math.round(THREE.MathUtils.clamp(rawX, minX, maxX))
  const y = Math.round(THREE.MathUtils.clamp(rawY, 94, h - 122))

  const key = `${x},${y}`
  if (key !== lastAnchorKey) {
    lastAnchorKey = key
    emit('anchor-change', { x, y })
  }
}

function emitCameraTelemetry(force = false) {
  if (!camera || !controls) return
  const now = performance.now()
  if (!force && now - lastCameraEmitTime < 120) return
  lastCameraEmitTime = now

  _camOffset.subVectors(camera.position, controls.target)
  _spherical.setFromVector3(_camOffset)

  emit('camera-change', {
    position: [
      Number(camera.position.x.toFixed(2)),
      Number(camera.position.y.toFixed(2)),
      Number(camera.position.z.toFixed(2))
    ],
    target: [
      Number(controls.target.x.toFixed(2)),
      Number(controls.target.y.toFixed(2)),
      Number(controls.target.z.toFixed(2))
    ],
    distance: Number(_camOffset.length().toFixed(2)),
    fov: Number(camera.fov.toFixed(1)),
    polarDeg: Number(THREE.MathUtils.radToDeg(_spherical.phi).toFixed(1)),
    azimuthDeg: Number(THREE.MathUtils.radToDeg(_spherical.theta).toFixed(1)),
    near: camera.near,
    far: camera.far,
    aspect: Number(camera.aspect.toFixed(2))
  })
}

function resetCamera() {
  if (!camera || !controls) return
  camera.position.copy(DEFAULT_CAM_POS)
  controls.target.copy(DEFAULT_CAM_TARGET)
  controls.update()
  emitCameraTelemetry(true)
}

function scheduleNextFrame(tickFn) {
  if (disposed) return
  if (!isSoftwareGl) {
    animFrameId = requestAnimationFrame(tickFn)
    return
  }
  const gl = renderer?.getContext?.()
  if (gl && typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync)
        return
      }
      const status = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        if (sync) gl.deleteSync(sync)
        afterDrawTimer = window.setTimeout(() => {
          if (!disposed) animFrameId = requestAnimationFrame(tickFn)
        }, 70)
      } else {
        afterDrawTimer = window.setTimeout(poll, 35)
      }
    }
    afterDrawTimer = window.setTimeout(poll, 35)
  } else {
    afterDrawTimer = window.setTimeout(() => {
      if (!disposed) animFrameId = requestAnimationFrame(tickFn)
    }, 80)
  }
}

function animate() {
  if (disposed || !renderer || !scene || !camera) return

  const dt = Math.min(clock.getDelta(), 0.05)

  for (const runtime of runtimeInstances.values()) {
    // Smooth Y-rotation damping
    const diff = runtime.targetRotationY - runtime.container.rotation.y
    if (Math.abs(diff) > 0.0008) {
      runtime.container.rotation.y += diff * Math.min(1, dt * 11)
    } else {
      runtime.container.rotation.y = runtime.targetRotationY
    }

    if (runtime.mixer && props.globalIsPlaying && runtime.isPlaying) {
      runtime.mixer.update(dt)
    }
  }

  controls?.update()
  updateSelectedAnchorAndRing()
  renderer.render(scene, camera)
  scheduleNextFrame(animate)
}

let resizeRafId = 0

function handleResize() {
  const el = containerRef.value
  if (!el || !renderer || !camera) return
  const w = Math.max(1, el.clientWidth)
  const h = Math.max(1, el.clientHeight)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h, false)
  refreshCanvasRect()
  emitCameraTelemetry(true)
}

function scheduleResize() {
  if (resizeRafId) cancelAnimationFrame(resizeRafId)
  resizeRafId = requestAnimationFrame(() => {
    resizeRafId = 0
    if (!disposed) handleResize()
  })
}

onMounted(() => {
  const el = containerRef.value
  if (!el) return

  // Detect software WebGL
  try {
    const probeCanvas = document.createElement('canvas')
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl')
    const dbg = probeGl?.getExtension('WEBGL_debug_renderer_info')
    const glRenderer = dbg ? probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '' : ''
    isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(glRenderer)
  } catch {
    isSoftwareGl = false
  }

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x061210)
  scene.fog = new THREE.FogExp2(0x061210, 0.032)

  // Equirectangular skybox background (warm dusk horizon)
  const skyLoader = new THREE.TextureLoader()
  skyLoader.load(
    '/assets/aistudio/bg1_41904657.jpeg',
    (tex) => {
      if (disposed || !scene) {
        tex.dispose()
        return
      }
      tex.mapping = THREE.EquirectangularReflectionMapping
      tex.colorSpace = THREE.SRGBColorSpace
      skyboxTexture = tex
      scene.background = tex
      scene.backgroundIntensity = 0.92
      scene.backgroundRotation.y = -Math.PI * 0.7
      scene.fog = new THREE.FogExp2(0x7e87af, 0.016)
    },
    undefined,
    () => {
      // Fallback retains dark studio background color
    }
  )

  const w = Math.max(1, el.clientWidth)
  const h = Math.max(1, el.clientHeight)
  camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 120)
  camera.position.copy(DEFAULT_CAM_POS)

  renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance'
  })
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(w, h, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = !isSoftwareGl
  if (!isSoftwareGl) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
  }
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  renderer.domElement.style.cursor = 'grab'
  el.appendChild(renderer.domElement)

  // PMREM RoomEnvironment for crisp PBR shading
  pmremGenerator = new THREE.PMREMGenerator(renderer)
  envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRenderTarget.texture

  // 3-point lighting tailored to dark-emerald studio
  const hemiLight = new THREE.HemisphereLight(0xeafff7, 0x0d2621, 1.25)
  scene.add(hemiLight)

  const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.0)
  keyLight.position.set(4.5, 8.5, 5.2)
  if (!isSoftwareGl) {
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 26
    const d = 10
    keyLight.shadow.camera.left = -d
    keyLight.shadow.camera.right = d
    keyLight.shadow.camera.top = d
    keyLight.shadow.camera.bottom = -d
    keyLight.shadow.bias = -0.0005
  }
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(0x6ee7b7, 0.85)
  rimLight.position.set(-5.2, 4.2, -5.0)
  scene.add(rimLight)

  const fillLight = new THREE.DirectionalLight(0xcbe8ff, 0.45)
  fillLight.position.set(-3.5, 2.4, 4.2)
  scene.add(fillLight)

  buildStageEnvironment()

  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(DEFAULT_CAM_TARGET)
  controls.enableDamping = !isSoftwareGl
  controls.dampingFactor = 0.07
  controls.minDistance = 1.6
  controls.maxDistance = 22
  controls.maxPolarAngle = Math.PI / 2 - 0.03
  controls.update()
  controls.addEventListener('change', () => emitCameraTelemetry(false))
  controls.addEventListener('start', handleControlsStart)
  controls.addEventListener('end', handleControlsEnd)

  refreshCanvasRect()
  renderer.domElement.addEventListener('pointerdown', handlePointerDown)
  renderer.domElement.addEventListener('pointermove', handlePointerMove)
  renderer.domElement.addEventListener('pointerup', handlePointerUp)
  renderer.domElement.addEventListener('pointercancel', handlePointerUp)
  renderer.domElement.addEventListener('pointerenter', handlePointerEnter)
  renderer.domElement.addEventListener('pointerleave', handlePointerLeave)

  resizeObserver = new ResizeObserver(scheduleResize)
  resizeObserver.observe(el)

  clock = new THREE.Clock()
  syncInstances()
  emitCameraTelemetry(true)
  animate()
})

watch(
  () => [props.instances, props.models, props.animations],
  () => syncInstances(),
  { deep: true }
)

watch(
  () => props.activeCombo,
  () => syncActiveCombo(),
  { deep: true }
)

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(animFrameId)
  cancelAnimationFrame(resizeRafId)
  cancelPendingHover()
  clearTimeout(afterDrawTimer)
  resizeObserver?.disconnect()

  if (controls) {
    controls.removeEventListener('start', handleControlsStart)
    controls.removeEventListener('end', handleControlsEnd)
  }

  if (renderer?.domElement) {
    renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
    renderer.domElement.removeEventListener('pointermove', handlePointerMove)
    renderer.domElement.removeEventListener('pointerup', handlePointerUp)
    renderer.domElement.removeEventListener('pointercancel', handlePointerUp)
    renderer.domElement.removeEventListener('pointerenter', handlePointerEnter)
    renderer.domElement.removeEventListener('pointerleave', handlePointerLeave)
  }

  for (const runtime of runtimeInstances.values()) {
    clearComboListener(runtime)
    runtime.mixer?.stopAllAction()
  }
  runtimeInstances.clear()

  for (const p of modelTemplateCache.values()) {
    p.then((tpl) => disposeObject3D(tpl?.scene)).catch(() => {})
  }
  modelTemplateCache.clear()
  animTemplateCache.clear()
  activeDownloads.clear()

  hitProxyGeo?.dispose()
  hitProxyGeo = null
  hitProxyMat?.dispose()
  hitProxyMat = null

  disposeObject3D(stageGroup)
  disposeObject3D(selectionRingGroup)
  disposeObject3D(dropMarkerGroup)

  controls?.dispose()
  skyboxTexture?.dispose()
  skyboxTexture = null
  envRenderTarget?.dispose()
  pmremGenerator?.dispose()
  renderer?.dispose()
  if (renderer?.domElement?.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement)
  }
})

defineExpose({ resetCamera })
</script>

<style scoped>
.stage-viewer {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #061210;
  user-select: none;
}

.stage-viewer.is-drag-over::after {
  content: '';
  position: absolute;
  inset: 8px;
  border: 1.5px dashed rgba(94, 206, 144, 0.65);
  border-radius: 14px;
  pointer-events: none;
  z-index: 6;
}

.drop-hint-banner {
  position: absolute;
  top: 66px;
  left: 50%;
  transform: translateX(-50%);
  padding: 7px 16px;
  border-radius: 999px;
  background: rgba(7, 29, 25, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.55);
  color: #a7f3d0;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.02em;
  pointer-events: none;
  z-index: 15;
}

.stage-loading-pill {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.35);
  color: #d1fae5;
  font-size: 12px;
  pointer-events: none;
  z-index: 18;
}

.stage-spinner {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgba(94, 206, 144, 0.25);
  border-top-color: #5ece90;
  animation: stage-spin 0.8s linear infinite;
}

@keyframes stage-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
