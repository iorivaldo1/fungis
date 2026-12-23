<template>
  <div
    v-if="effectiveShowUi"
    class="cesium-zoom-control"
    :class="{ 'is-dragging': isDragging, 'is-fine': isFineMode, 'is-disabled': !isReady }"
    role="group"
    aria-label="三维地图缩放控制"
    @pointerdown.stop
    @mousedown.stop
    @dblclick.stop
    @wheel.prevent.stop="onControlWheel"
  >
    <!-- 左侧实时 Zoom 等级读数 -->
    <div class="zoom-readout" title="等效 Web 墨卡托缩放级别">
      <span class="zoom-tag">ZOOM</span>
      <span class="zoom-val">{{ formattedZoom }}</span>
    </div>

    <span class="zoom-sep" aria-hidden="true"></span>

    <!-- 缩小微步进按钮（支持单击微调 / Shift 超微调 / 长按平滑连续缩放） -->
    <button
      type="button"
      class="zoom-step-btn"
      :disabled="!isReady || currentZoom <= minZoom + 0.005"
      title="缩小 0.25 级（按住连续缩放，Shift+点击 0.1 级微调）"
      aria-label="缩小视角"
      @pointerdown="onStepPointerDown(-1, $event)"
      @pointerup="stopHoldStep"
      @pointercancel="stopHoldStep"
      @pointerleave="stopHoldStep"
      @blur="stopHoldStep"
      @click="onStepKeyboardClick(-1, $event)"
    >
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
        <path d="M3.5 8h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    </button>

    <!-- 可拖拽连续对数缩放轨道（按住 Shift 自动切换 5x 精细慢速微调） -->
    <div
      ref="trackRef"
      class="zoom-track-hit"
      role="slider"
      :tabindex="isReady ? 0 : -1"
      aria-label="地图缩放级别滑块"
      :aria-valuemin="minZoom"
      :aria-valuemax="maxZoom"
      :aria-valuenow="Number(currentZoom.toFixed(2))"
      :aria-valuetext="`${formattedZoom} 级，视距 ${formattedDistance}`"
      :aria-disabled="!isReady"
      title="拖拽平滑缩放 · 按住 Shift 5倍精细微调 · 悬停滚轮微步进"
      @pointerdown="onTrackPointerDown"
      @pointermove="onTrackPointerMove"
      @pointerup="onTrackPointerUp"
      @pointercancel="onTrackPointerUp"
      @lostpointercapture="onTrackPointerUp"
      @keydown="onSliderKeydown"
    >
      <div class="zoom-rail">
        <div class="zoom-rail-fill" :style="{ width: `${progressPercent}%` }"></div>
        <span
          v-for="tick in scaleTicks"
          :key="tick.zoom"
          class="zoom-tick"
          :style="{ left: `${tick.percent}%` }"
          aria-hidden="true"
        ></span>
      </div>
      <div class="zoom-thumb" :style="{ left: `${progressPercent}%` }" aria-hidden="true">
        <span class="zoom-thumb-core"></span>
      </div>
    </div>

    <!-- 放大微步进按钮 -->
    <button
      type="button"
      class="zoom-step-btn"
      :disabled="!isReady || currentZoom >= maxZoom - 0.005"
      title="放大 0.25 级（按住连续缩放，Shift+点击 0.1 级微调）"
      aria-label="放大视角"
      @pointerdown="onStepPointerDown(1, $event)"
      @pointerup="stopHoldStep"
      @pointercancel="stopHoldStep"
      @pointerleave="stopHoldStep"
      @blur="stopHoldStep"
      @click="onStepKeyboardClick(1, $event)"
    >
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
        <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    </button>

    <span class="zoom-sep" aria-hidden="true"></span>

    <!-- 右侧实时三维视距 / 微调状态读数 -->
    <div class="zoom-distance" :title="isFineMode ? '当前处于 Shift 精细微调模式' : '当前相机到视窗中心地表的三维视距'">
      <span v-if="isFineMode" class="fine-pill">微调</span>
      <span v-else class="dist-val">{{ formattedDistance }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import * as Cesium from 'cesium'
import { cesiumWheelPrefs } from '@/composables/useCesiumWheelPrefs.js'

const EARTH_EQUATOR_MPP = 156543.03392

const props = defineProps({
  // Cesium.Viewer 实例（支持 shallowRef 异步挂载）
  viewer: {
    type: Object,
    default: null
  },
  // 是否显示左下角缩放条 UI（未显式传入时跟随共享设置 cesiumWheelPrefs.showZoomBar）
  showUi: {
    type: Boolean,
    default: undefined
  },
  minZoom: {
    type: Number,
    default: 2
  },
  maxZoom: {
    type: Number,
    default: 21.5
  },
  // 单击 +/- 的默认步进（比原生滚轮精细约 4~5 倍）
  step: {
    type: Number,
    default: 0.25
  },
  // 在缩放条上悬停滚动滚轮时的微步进
  wheelStep: {
    type: Number,
    default: 0.15
  },
  // 是否同时柔化 Cesium 画布默认滚轮步进（原默认 zoomFactor=5.0 跨度过大）
  tuneCanvasWheel: {
    type: Boolean,
    default: true
  },
  canvasZoomFactor: {
    type: Number,
    default: undefined
  },
  canvasInertiaZoom: {
    type: Number,
    default: undefined
  }
})

const effectiveShowUi = computed(() =>
  props.showUi !== undefined ? props.showUi : cesiumWheelPrefs.showZoomBar
)
const effectiveZoomFactor = computed(() =>
  props.canvasZoomFactor !== undefined ? props.canvasZoomFactor : cesiumWheelPrefs.zoomFactor
)
const effectiveInertiaZoom = computed(() =>
  props.canvasInertiaZoom !== undefined ? props.canvasInertiaZoom : cesiumWheelPrefs.inertiaZoom
)

const trackRef = ref(null)
const isReady = ref(false)
const currentZoom = ref(10)
const currentDistance = ref(100000)
const isDragging = ref(false)
const isFineMode = ref(false)

const clamp = (val, min, max) => Math.min(max, Math.max(min, val))

const progressPercent = computed(() => {
  const span = Math.max(props.maxZoom - props.minZoom, 0.001)
  return clamp(((currentZoom.value - props.minZoom) / span) * 100, 0, 100)
})

const formattedZoom = computed(() => currentZoom.value.toFixed(2))

const formattedDistance = computed(() => {
  const d = currentDistance.value
  if (!Number.isFinite(d) || d <= 0) return '--'
  if (d >= 1000000) return `${(d / 1000).toFixed(0)} km`
  if (d >= 10000) return `${(d / 1000).toFixed(1)} km`
  if (d >= 1000) return `${(d / 1000).toFixed(2)} km`
  return `${Math.round(d)} m`
})

const scaleTicks = computed(() => {
  const span = Math.max(props.maxZoom - props.minZoom, 0.001)
  const candidates = [5, 10, 15, 20]
  return candidates
    .filter(z => z > props.minZoom + 0.5 && z < props.maxZoom - 0.5)
    .map(z => ({
      zoom: z,
      percent: ((z - props.minZoom) / span) * 100
    }))
})

function isViewerAlive(v) {
  return Boolean(v && typeof v.isDestroyed === 'function' && !v.isDestroyed() && v.scene && v.camera)
}

function getCameraFovy(camera) {
  const fovy = camera?.frustum?.fovy
  return Number.isFinite(fovy) && fovy > 0 ? fovy : Cesium.Math.toRadians(60)
}

/**
 * 三维视距（米）<-> 等效 Web 墨卡托 Zoom 双向严格逆映射
 * 与 CesiumMap.vue 中 zoomToCameraHeight 公式完全一致，保证各二维/三维页面 Zoom 标尺统一
 */
function distanceToZoom(distance, latRad, viewportHeight, fovy) {
  const safeCos = Math.max(Math.cos(latRad || 0), 0.15)
  const safeDist = Math.max(distance, 1)
  const halfTan = Math.tan(fovy * 0.5)
  const metersAtZoom0 = (EARTH_EQUATOR_MPP * safeCos * viewportHeight) / (2 * halfTan)
  return clamp(Math.log2(metersAtZoom0 / safeDist), props.minZoom, props.maxZoom)
}

function zoomToDistance(zoom, latRad, viewportHeight, fovy) {
  const z = clamp(zoom, props.minZoom, props.maxZoom)
  const safeCos = Math.max(Math.cos(latRad || 0), 0.15)
  const halfTan = Math.tan(fovy * 0.5)
  const metersAtZoom0 = (EARTH_EQUATOR_MPP * safeCos * viewportHeight) / (2 * halfTan)
  return metersAtZoom0 / Math.pow(2, z)
}

// 复用临时笛卡尔对象，避免拖拽 60fps 过程产生高频 GC
const scratchCenterPx = new Cesium.Cartesian2()
const scratchSurfaceNormal = new Cesium.Cartesian3()
const scratchOffset = new Cesium.Cartesian3()
const scratchScaled = new Cesium.Cartesian3()
const scratchDest = new Cesium.Cartesian3()

/**
 * 捕获当前相机的三维缩放锚点上下文：
 * - 俯视或倾斜视角（如河流/山体斜视）下锁定屏幕中心视线与地表的交点，
 *   沿视线向量推拉距离，确保倾斜观察时画面中心目标点零漂移；
 * - 仰视天空或极近水平掠射时平滑回退为垂直离地高度调节。
 */
function captureZoomContext(v) {
  if (!isViewerAlive(v)) return null
  const { scene, camera } = v
  const globe = scene.globe
  const ellipsoid = globe?.ellipsoid || Cesium.Ellipsoid.WGS84
  const canvas = scene.canvas
  const viewportWidth = canvas?.clientWidth || 1200
  const viewportHeight = canvas?.clientHeight || 900
  const fovy = getCameraFovy(camera)

  const camPosWC = Cesium.Cartesian3.clone(camera.positionWC)
  const camCarto = Cesium.Cartographic.fromCartesian(camPosWC, ellipsoid)
  if (!camCarto) return null

  const rawGround = globe ? globe.getHeight(camCarto) : 0
  const groundAtCam = Number.isFinite(rawGround) ? rawGround : 0
  const heightAboveGround = Math.max(camCarto.height - groundAtCam, 1)

  if (scene.mode === Cesium.SceneMode.SCENE3D) {
    ellipsoid.geodeticSurfaceNormal(camPosWC, scratchSurfaceNormal)
    const dotNormal = Cesium.Cartesian3.dot(camera.directionWC, scratchSurfaceNormal)

    // 视线朝向地平线以下至少约 6° 时拾取视窗中心锚点
    if (dotNormal < -0.1) {
      scratchCenterPx.x = viewportWidth * 0.5
      scratchCenterPx.y = viewportHeight * 0.5
      let anchor = null
      const ray = camera.getPickRay(scratchCenterPx)
      if (ray && globe) {
        anchor = globe.pick(ray, scene) || null
      }
      if (!anchor && globe) {
        anchor = camera.pickEllipsoid(scratchCenterPx, ellipsoid) || null
      }

      if (anchor) {
        Cesium.Cartesian3.subtract(camPosWC, anchor, scratchOffset)
        const dist = Cesium.Cartesian3.magnitude(scratchOffset)
        const maxReasonableSlant = Math.max(heightAboveGround * 15, 80000)

        if (Number.isFinite(dist) && dist > 0.5 && dist <= maxReasonableSlant) {
          const awayDir = Cesium.Cartesian3.normalize(scratchOffset, new Cesium.Cartesian3())
          const anchorCarto = Cesium.Cartographic.fromCartesian(anchor, ellipsoid)
          const latRad = anchorCarto ? anchorCarto.latitude : camCarto.latitude
          return {
            mode: 'ray',
            anchor: Cesium.Cartesian3.clone(anchor),
            awayDir,
            directionWC: Cesium.Cartesian3.clone(camera.directionWC),
            upWC: Cesium.Cartesian3.clone(camera.upWC),
            latRad,
            viewportHeight,
            fovy,
            distance: dist,
            zoom: distanceToZoom(dist, latRad, viewportHeight, fovy)
          }
        }
      }
    }
  }

  return {
    mode: 'vertical',
    longitude: camCarto.longitude,
    latitude: camCarto.latitude,
    groundHeight: groundAtCam,
    heading: camera.heading,
    pitch: camera.pitch,
    roll: camera.roll,
    latRad: camCarto.latitude,
    viewportHeight,
    fovy,
    distance: heightAboveGround,
    zoom: distanceToZoom(heightAboveGround, camCarto.latitude, viewportHeight, fovy)
  }
}

function applyZoomWithContext(v, targetZoom, ctx) {
  if (!isViewerAlive(v) || !ctx) return
  const clampedZoom = clamp(targetZoom, props.minZoom, props.maxZoom)
  const controller = v.scene.screenSpaceCameraController
  const minClearance = Math.max(controller?.minimumZoomDistance || 1, 3)

  const targetDist = Math.max(
    zoomToDistance(clampedZoom, ctx.latRad, ctx.viewportHeight, ctx.fovy),
    minClearance
  )

  v.camera.cancelFlight?.()

  const globe = v.scene.globe
  const ellipsoid = globe?.ellipsoid || Cesium.Ellipsoid.WGS84

  if (ctx.mode === 'ray') {
    Cesium.Cartesian3.multiplyByScalar(ctx.awayDir, targetDist, scratchScaled)
    let dest = Cesium.Cartesian3.add(ctx.anchor, scratchScaled, scratchDest)

    // 防止低俯仰角推近时相机穿入起伏地形以下
    const destCarto = Cesium.Cartographic.fromCartesian(dest, ellipsoid)
    if (destCarto && globe) {
      const gh = globe.getHeight(destCarto)
      if (Number.isFinite(gh) && destCarto.height < gh + minClearance) {
        dest = Cesium.Cartesian3.fromRadians(
          destCarto.longitude,
          destCarto.latitude,
          gh + minClearance,
          ellipsoid,
          scratchDest
        )
      }
    }

    v.camera.setView({
      destination: dest,
      orientation: {
        direction: ctx.directionWC,
        up: ctx.upWC
      },
      endTransform: Cesium.Matrix4.IDENTITY
    })
  } else {
    const dest = Cesium.Cartesian3.fromRadians(
      ctx.longitude,
      ctx.latitude,
      ctx.groundHeight + targetDist,
      ellipsoid,
      scratchDest
    )
    v.camera.setView({
      destination: dest,
      orientation: {
        heading: ctx.heading,
        pitch: ctx.pitch,
        roll: ctx.roll
      },
      endTransform: Cesium.Matrix4.IDENTITY
    })
  }

  currentZoom.value = clampedZoom
  currentDistance.value = targetDist
  v.scene.requestRender?.()
}

function syncFromCamera() {
  if (isDragging.value || holdRafId) return
  const v = props.viewer
  const ctx = captureZoomContext(v)
  if (!ctx) return
  currentZoom.value = ctx.zoom
  currentDistance.value = ctx.distance
}

// ---------- 轨道指针拖拽（支持直接抓滑块无跳变 + 点击轨道直达 + Shift 5倍慢速微调） ----------
let activeDragCtx = null
let activePointerId = null
let lastDragX = 0
let workingZoom = 10

function onTrackPointerDown(e) {
  if (!isReady.value || (e.pointerType === 'mouse' && e.button !== 0)) return
  const v = props.viewer
  const trackEl = trackRef.value
  if (!isViewerAlive(v) || !trackEl) return

  stopHoldStep()
  const ctx = captureZoomContext(v)
  if (!ctx) return

  const rect = trackEl.getBoundingClientRect()
  const width = Math.max(rect.width, 1)
  const span = props.maxZoom - props.minZoom
  const thumbX = rect.left + ((ctx.zoom - props.minZoom) / span) * width

  isDragging.value = true
  isFineMode.value = Boolean(e.shiftKey)
  activeDragCtx = ctx
  activePointerId = e.pointerId
  lastDragX = e.clientX

  // 点击点距滑块中心超过 11px 时视为点击轨道跳转，抓在滑块上则保持当前位置零抖动起拖
  if (Math.abs(e.clientX - thumbX) > 11) {
    const ratio = clamp((e.clientX - rect.left) / width, 0, 1)
    workingZoom = props.minZoom + ratio * span
    applyZoomWithContext(v, workingZoom, activeDragCtx)
  } else {
    workingZoom = ctx.zoom
    currentZoom.value = ctx.zoom
    currentDistance.value = ctx.distance
  }

  try {
    trackEl.setPointerCapture(e.pointerId)
  } catch {
    // 忽略部分合成事件不支持 pointerCapture 的异常
  }
  trackEl.focus({ preventScroll: true })
}

function onTrackPointerMove(e) {
  if (!isDragging.value || e.pointerId !== activePointerId) return
  const v = props.viewer
  const trackEl = trackRef.value
  if (!isViewerAlive(v) || !trackEl || !activeDragCtx) return

  const dx = e.clientX - lastDragX
  lastDragX = e.clientX
  isFineMode.value = Boolean(e.shiftKey)
  if (dx === 0) return

  const width = Math.max(trackEl.getBoundingClientRect().width, 1)
  const span = props.maxZoom - props.minZoom
  // 增量累加：中途按下或松开 Shift 切换精细度时平滑变速，绝不发生位置回弹跳变
  const sensitivity = e.shiftKey ? 0.2 : 1.0
  workingZoom = clamp(workingZoom + (dx / width) * span * sensitivity, props.minZoom, props.maxZoom)
  applyZoomWithContext(v, workingZoom, activeDragCtx)
}

function onTrackPointerUp(e) {
  if (!isDragging.value) return
  if (e && activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) {
    return
  }
  const trackEl = trackRef.value
  if (trackEl && activePointerId !== null) {
    try {
      if (trackEl.hasPointerCapture?.(activePointerId)) {
        trackEl.releasePointerCapture(activePointerId)
      }
    } catch {
      // ignore
    }
  }
  isDragging.value = false
  isFineMode.value = false
  activeDragCtx = null
  activePointerId = null
  syncFromCamera()
}

// ---------- +/- 按钮微步进与长按连续推进 ----------
let holdTimerId = null
let holdRafId = null
let holdCtx = null
let holdLastTs = 0
let holdDir = 0
let holdZoom = 10
let holdShift = false

function stepByDelta(deltaZoom) {
  const v = props.viewer
  if (!isViewerAlive(v)) return
  const ctx = captureZoomContext(v)
  if (!ctx) return
  applyZoomWithContext(v, ctx.zoom + deltaZoom, ctx)
}

function onStepPointerDown(dir, e) {
  if (!isReady.value || (e.pointerType === 'mouse' && e.button !== 0)) return
  stopHoldStep()
  const v = props.viewer
  if (!isViewerAlive(v)) return

  holdShift = Boolean(e.shiftKey)
  isFineMode.value = holdShift
  const singleStep = holdShift ? 0.1 : props.step
  const ctx = captureZoomContext(v)
  if (!ctx) return

  holdDir = dir
  holdCtx = ctx
  holdZoom = clamp(ctx.zoom + dir * singleStep, props.minZoom, props.maxZoom)
  applyZoomWithContext(v, holdZoom, holdCtx)

  holdTimerId = window.setTimeout(() => {
    holdTimerId = null
    holdLastTs = performance.now()
    const tick = (now) => {
      if (!holdCtx || !isViewerAlive(props.viewer)) {
        stopHoldStep()
        return
      }
      const dt = Math.min((now - holdLastTs) / 1000, 0.08)
      holdLastTs = now
      const speed = holdShift ? 0.55 : 1.85 // 每秒推进的 Zoom 级数
      holdZoom = clamp(holdZoom + holdDir * speed * dt, props.minZoom, props.maxZoom)
      applyZoomWithContext(props.viewer, holdZoom, holdCtx)

      if ((holdDir < 0 && holdZoom <= props.minZoom) || (holdDir > 0 && holdZoom >= props.maxZoom)) {
        stopHoldStep()
        return
      }
      holdRafId = window.requestAnimationFrame(tick)
    }
    holdRafId = window.requestAnimationFrame(tick)
  }, 250)
}

function stopHoldStep() {
  const wasHolding = Boolean(holdTimerId || holdRafId)
  if (holdTimerId) {
    clearTimeout(holdTimerId)
    holdTimerId = null
  }
  if (holdRafId) {
    cancelAnimationFrame(holdRafId)
    holdRafId = null
  }
  holdCtx = null
  if (!isDragging.value) {
    isFineMode.value = false
  }
  if (wasHolding) {
    syncFromCamera()
  }
}

function onStepKeyboardClick(dir, e) {
  // 仅响应键盘回车/空格触发的 click（指针点击已在 pointerdown 即时执行）
  if (e.detail !== 0 || !isReady.value) return
  const stepVal = e.shiftKey ? 0.1 : props.step
  stepByDelta(dir * stepVal)
}

// ---------- 控件悬停滚轮微步进与键盘无障碍操作 ----------
function onControlWheel(e) {
  if (!isReady.value) return
  const dy = e.deltaY
  if (!dy) return
  const dir = dy < 0 ? 1 : -1
  const delta = e.shiftKey ? 0.05 : props.wheelStep
  isFineMode.value = Boolean(e.shiftKey)
  stepByDelta(dir * delta)
  if (!isDragging.value && !e.shiftKey) {
    isFineMode.value = false
  }
}

function onSliderKeydown(e) {
  if (!isReady.value) return
  const fine = e.shiftKey ? 0.08 : props.step
  let next = null
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    next = currentZoom.value + fine
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    next = currentZoom.value - fine
  } else if (e.key === 'PageUp') {
    next = currentZoom.value + 1
  } else if (e.key === 'PageDown') {
    next = currentZoom.value - 1
  } else if (e.key === 'Home') {
    next = props.minZoom
  } else if (e.key === 'End') {
    next = props.maxZoom
  }
  if (next !== null) {
    e.preventDefault()
    const v = props.viewer
    const ctx = captureZoomContext(v)
    if (ctx) {
      applyZoomWithContext(v, next, ctx)
    }
  }
}

// ---------- Cesium Viewer 生命周期绑定与解绑 ----------
let detachViewerListeners = null
let initSyncRaf = null

function attachViewer(v) {
  if (detachViewerListeners) {
    detachViewerListeners()
    detachViewerListeners = null
  }
  if (initSyncRaf) {
    cancelAnimationFrame(initSyncRaf)
    initSyncRaf = null
  }

  if (!isViewerAlive(v)) {
    isReady.value = false
    return
  }

  isReady.value = true
  const { camera, scene } = v
  const controller = scene.screenSpaceCameraController

  // 柔化画布默认滚轮缩放步进（默认 zoomFactor=5.0 + inertiaZoom=0.8 单格跳变过大）
  let prevZoomFactor = null
  let prevInertiaZoom = null
  if (props.tuneCanvasWheel && controller) {
    prevZoomFactor = controller.zoomFactor
    prevInertiaZoom = controller.inertiaZoom
    controller.zoomFactor = effectiveZoomFactor.value
    controller.inertiaZoom = effectiveInertiaZoom.value
  }

  let prevPercentageChanged = null
  let onCameraUpdate = null
  if (effectiveShowUi.value) {
    // 提高 camera.changed 触发灵敏度（Cesium 默认 0.5 即变化 50% 才触发，微调时读数不刷新）
    prevPercentageChanged = camera.percentageChanged
    camera.percentageChanged = Math.min(prevPercentageChanged ?? 0.5, 0.01)

    onCameraUpdate = () => syncFromCamera()
    camera.changed.addEventListener(onCameraUpdate)
    camera.moveEnd.addEventListener(onCameraUpdate)

    syncFromCamera()
    initSyncRaf = window.requestAnimationFrame(() => {
      initSyncRaf = null
      syncFromCamera()
    })
  }

  detachViewerListeners = () => {
    if (isViewerAlive(v)) {
      if (onCameraUpdate) {
        v.camera.changed.removeEventListener(onCameraUpdate)
        v.camera.moveEnd.removeEventListener(onCameraUpdate)
      }
      if (prevPercentageChanged !== null) {
        v.camera.percentageChanged = prevPercentageChanged
      }
      if (props.tuneCanvasWheel && v.scene.screenSpaceCameraController) {
        if (prevZoomFactor !== null) v.scene.screenSpaceCameraController.zoomFactor = prevZoomFactor
        if (prevInertiaZoom !== null) v.scene.screenSpaceCameraController.inertiaZoom = prevInertiaZoom
      }
    }
  }
}

watch(
  () => [props.viewer, effectiveShowUi.value],
  ([v]) => attachViewer(v),
  { immediate: true }
)

// 滑块实时调节滚轮参数时原地更新 Cesium 控制器，无需解绑/重绑监听
watch(
  [effectiveZoomFactor, effectiveInertiaZoom],
  ([zf, iz]) => {
    const v = props.viewer
    if (!props.tuneCanvasWheel || !isViewerAlive(v)) return
    const controller = v.scene.screenSpaceCameraController
    if (!controller) return
    controller.zoomFactor = zf
    controller.inertiaZoom = iz
  }
)

onBeforeUnmount(() => {
  stopHoldStep()
  if (initSyncRaf) {
    cancelAnimationFrame(initSyncRaf)
    initSyncRaf = null
  }
  if (detachViewerListeners) {
    detachViewerListeners()
    detachViewerListeners = null
  }
})
</script>

<style scoped>
.cesium-zoom-control {
  --cz-bg: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(6, 22, 26, 0.96) 100%);
  --cz-border: rgba(94, 206, 144, 0.24);
  --cz-border-active: rgba(94, 206, 144, 0.56);
  --cz-accent: #5ece90;
  --cz-accent-strong: #34d399;
  --cz-text: #edf7f3;
  --cz-text-muted: #90afa5;
  --cz-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  position: absolute;
  left: 18px;
  bottom: 18px;
  z-index: 460;
  height: 40px;
  padding: 0 12px;
  border-radius: 11px;
  background: var(--cz-bg);
  border: 1px solid var(--cz-border);
  box-shadow:
    0 10px 28px rgba(0, 10, 9, 0.54),
    inset 0 1px 0 rgba(94, 206, 144, 0.08);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--cz-text);
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  user-select: none;
  pointer-events: auto;
  max-width: calc(100% - 36px);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.cesium-zoom-control:hover,
.cesium-zoom-control.is-dragging {
  border-color: var(--cz-border-active);
}

.cesium-zoom-control.is-dragging {
  box-shadow:
    0 12px 32px rgba(0, 10, 9, 0.64),
    0 0 0 2px rgba(94, 206, 144, 0.16);
}

.cesium-zoom-control.is-disabled {
  opacity: 0.55;
  pointer-events: none;
}

.zoom-readout {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  flex-shrink: 0;
}

.zoom-tag {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--cz-text-muted);
}

.zoom-val {
  font-family: var(--cz-mono);
  font-variant-numeric: tabular-nums;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--cz-accent);
  min-width: 40px;
  text-align: right;
}

.zoom-sep {
  width: 1px;
  height: 16px;
  background: rgba(94, 206, 144, 0.16);
  flex-shrink: 0;
}

.zoom-step-btn {
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 7px;
  border: 1px solid rgba(94, 206, 144, 0.18);
  background: rgba(11, 35, 33, 0.72);
  color: #cfe5dd;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  touch-action: none;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.1s ease;
}

.zoom-step-btn:hover:not(:disabled) {
  background: rgba(94, 206, 144, 0.16);
  border-color: rgba(94, 206, 144, 0.48);
  color: #ffffff;
}

.zoom-step-btn:active:not(:disabled) {
  transform: scale(0.94);
  background: rgba(94, 206, 144, 0.24);
  color: var(--cz-accent);
}

.zoom-step-btn:focus-visible {
  outline: 2px solid var(--cz-accent);
  outline-offset: 1px;
}

.zoom-step-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* 轨道热区高度拉满至 28px，轻松点按与拖拽 */
.zoom-track-hit {
  position: relative;
  width: 164px;
  height: 28px;
  display: flex;
  align-items: center;
  cursor: grab;
  touch-action: none;
  outline: none;
  flex-shrink: 1;
  min-width: 96px;
}

.cesium-zoom-control.is-dragging .zoom-track-hit {
  cursor: grabbing;
}

.zoom-track-hit:focus-visible .zoom-rail {
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.38);
}

.zoom-rail {
  position: relative;
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(3, 15, 14, 0.88);
  border: 1px solid rgba(94, 206, 144, 0.2);
  overflow: hidden;
}

.zoom-rail-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #10b981 0%, #5ece90 100%);
}

.zoom-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(237, 247, 243, 0.22);
  pointer-events: none;
}

.zoom-thumb {
  position: absolute;
  top: 50%;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #061817;
  border: 2px solid var(--cz-accent);
  box-shadow: 0 2px 6px rgba(0, 10, 9, 0.65);
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  transition: transform 0.12s ease, box-shadow 0.12s ease, border-color 0.12s ease;
}

.zoom-thumb-core {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--cz-accent);
}

.zoom-track-hit:hover .zoom-thumb,
.cesium-zoom-control.is-dragging .zoom-thumb {
  transform: translate(-50%, -50%) scale(1.14);
  border-color: #86efac;
  box-shadow: 0 0 0 4px rgba(94, 206, 144, 0.2), 0 2px 8px rgba(0, 10, 9, 0.7);
}

.zoom-distance {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 58px;
  flex-shrink: 0;
}

.dist-val {
  font-family: var(--cz-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 500;
  color: #bed5cd;
  white-space: nowrap;
}

.fine-pill {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(94, 206, 144, 0.2);
  border: 1px solid rgba(94, 206, 144, 0.48);
  color: #86efac;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .cesium-zoom-control {
    left: 12px;
    bottom: 12px;
    padding: 0 9px;
    gap: 6px;
  }

  .zoom-track-hit {
    width: 116px;
  }

  .zoom-distance {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cesium-zoom-control,
  .zoom-step-btn,
  .zoom-thumb {
    transition: none;
  }
}
</style>
