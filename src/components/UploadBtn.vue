<template>
  <div class="upload-btn-wrapper" :class="{ 'is-dock': variant === 'dock' }">
    <!-- 隐藏的照片选择文件输入框 -->
    <input
      ref="fileInputRef"
      type="file"
      class="hidden-file-input"
      :accept="accept"
      multiple
      @change="handleFileChange"
    />

    <!-- 照片预览锚点浮窗：正上方贴合标记点，支持自由拖动与四边/四角等比拉伸 -->
    <Teleport to="body">
      <div
        v-if="previewActive && activePhoto"
        ref="previewCardRef"
        v-show="isDetached || anchorVisible"
        class="photo-popover"
        :class="[
          `is-${popupLayout.placement}`,
          {
            'is-resizing': isResizing,
            'is-dragging': isDragging,
            'is-detached': isDetached
          }
        ]"
        :style="popupStyle"
        role="dialog"
        :aria-label="activePhoto.fileName"
        @pointerdown="startDrag"
        @mousedown.stop
        @wheel.stop
      >
        <!-- 四边与四角直接拉伸热区（无多余控制把手，等比缩放） -->
        <div class="resize-edge resize-n" @pointerdown.stop="startResize('n', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-edge resize-s" @pointerdown.stop="startResize('s', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-edge resize-e" @pointerdown.stop="startResize('e', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-edge resize-w" @pointerdown.stop="startResize('w', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-corner resize-nw" @pointerdown.stop="startResize('nw', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-corner resize-ne" @pointerdown.stop="startResize('ne', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-corner resize-sw" @pointerdown.stop="startResize('sw', $event)" @dblclick.stop="resetPopupSize" />
        <div class="resize-corner resize-se" @pointerdown.stop="startResize('se', $event)" @dblclick.stop="resetPopupSize" />

        <!-- 头部元信息区（仅保留文件名与地理坐标） -->
        <div class="popover-header">
          <div class="popover-meta">
            <div class="popover-title" :title="activePhoto.fileName">
              {{ activePhoto.fileName }}
            </div>
            <div class="popover-coords" :title="formattedSecondaryCoord ? `${formattedPrimaryCoord} · ${formattedSecondaryCoord}` : formattedPrimaryCoord">
              <span class="coord-value">{{ formattedPrimaryCoord }}</span>
              <template v-if="formattedSecondaryCoord">
                <span class="coord-sep" aria-hidden="true">·</span>
                <span class="coord-value is-secondary">{{ formattedSecondaryCoord }}</span>
              </template>
            </div>
          </div>

          <button
            type="button"
            class="popover-pin-btn"
            :class="{ 'is-pinned': isPinned }"
            @pointerdown.stop
            @click.stop="togglePin"
            :title="isPinned ? '取消固定（点击地图关闭）' : '固定显示（点击地图不关闭）'"
            :aria-label="isPinned ? '取消固定显示' : '固定显示'"
            :aria-pressed="isPinned"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="pin-icon">
              <path d="M12 17v5" />
              <path
                d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"
                :fill="isPinned ? 'currentColor' : 'none'"
                :fill-opacity="isPinned ? 0.25 : 0"
              />
            </svg>
          </button>
        </div>

        <!-- 固定原始宽高比的照片展示区（随边缘/边角拉伸无黑边等比缩放） -->
        <div class="popover-media" :style="mediaBoxStyle">
          <img
            :src="activePhoto.src"
            class="popover-img"
            :alt="activePhoto.fileName"
            referrerpolicy="no-referrer"
            draggable="false"
            @load="handleImageLoad"
          />
        </div>

        <!-- 未拖动时指向标记点的居中三角指示器 -->
        <span
          v-if="!isDetached"
          class="popover-arrow"
          :style="{ left: `${popupLayout.caretLeft}px` }"
          aria-hidden="true"
        />
      </div>
    </Teleport>

    <!-- 照片操作气泡菜单（加载 / 清空） -->
    <Teleport to="body">
      <div
        v-if="actionMenuOpen"
        ref="actionMenuRef"
        class="photo-action-menu"
        :class="`is-${actionMenuSide}`"
        :style="actionMenuStyle"
        role="menu"
        aria-label="照片定位操作"
        @mousedown.stop
        @pointerdown.stop
      >
        <button
          type="button"
          class="photo-action-btn is-load"
          role="menuitem"
          @click="handleMenuLoad"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span>加载</span>
        </button>

        <button
          type="button"
          class="photo-action-btn is-clear"
          role="menuitem"
          :disabled="photoCount === 0"
          :title="photoCount === 0 ? '暂无已加载的照片' : `清空全部 ${photoCount} 张照片`"
          @click="handleMenuClear"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
          <span>{{ photoCount > 0 ? `清空(${photoCount})` : '清空' }}</span>
        </button>
      </div>
    </Teleport>

    <!-- 工具坞嵌入按钮（点击弹出 加载 / 清空 操作菜单） -->
    <button
      v-if="variant === 'dock'"
      ref="triggerBtnRef"
      type="button"
      class="dock-btn"
      :class="{ active: previewActive || actionMenuOpen }"
      :title="title"
      :aria-expanded="actionMenuOpen"
      aria-haspopup="menu"
      @click.stop="toggleActionMenu"
    >
      <span class="dock-active-bar" aria-hidden="true"></span>
      <span class="dock-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="10" r="1.5" />
          <path d="m21 15-4.5-4.5L8 19" />
        </svg>
      </span>
      <span class="dock-label">{{ label }}</span>
      <span v-if="photoCount > 0" class="dock-badge">{{ photoCount > 99 ? '99+' : photoCount }}</span>
    </button>

    <!-- 浮动打开照片按钮（兼容非工作台页面） -->
    <button
      v-else
      id="uploadBtn"
      ref="triggerBtnRef"
      class="upload-btn"
      :class="{ active: actionMenuOpen }"
      :style="buttonStyle"
      :aria-expanded="actionMenuOpen"
      aria-haspopup="menu"
      @click.stop="toggleActionMenu"
      :title="title"
      type="button"
    >
      <IconPhoto width="24" height="24" />
    </button>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import exifr from 'exifr'
import L from 'leaflet'
import IconPhoto from '@/components/icons/IconPhoto.vue'
import { wgs84ToGcj02, gcj02ToBd09 } from '@/utils/baiduUtils.js'
import { patchCesiumTerrainClampCache } from '@/utils/cesiumTerrain.js'

// 按需获取 Cesium，避免 Leaflet/百度/天地图页面在动态导入时被迫拉取 11MB+ 的 cesium.js
let cesiumApi = typeof window !== 'undefined' ? window.Cesium || null : null
let cesiumLoadPromise = null
const loadCesiumApi = async () => {
  if (cesiumApi) return cesiumApi
  if (typeof window !== 'undefined' && window.Cesium) {
    cesiumApi = window.Cesium
    return cesiumApi
  }
  if (!cesiumLoadPromise) {
    cesiumLoadPromise = import('cesium').then((mod) => {
      cesiumApi = mod?.default || mod
      return cesiumApi
    })
  }
  return cesiumLoadPromise
}
const getCesiumApi = () => cesiumApi || (typeof window !== 'undefined' ? window.Cesium || null : null)

const props = defineProps({
  map: {
    type: [Object, Function],
    default: null
  },
  viewer: {
    type: [Object, Function],
    default: null
  },
  getMap: {
    type: Function,
    default: null
  },
  mapType: {
    type: String,
    default: 'auto' // 'auto' | 'cesium' | 'leaflet' | 'baidu' | 'tianditu'
  },
  crs: {
    type: String,
    default: 'auto' // 'auto' | 'wgs84' | 'bd09'
  },
  bottom: {
    type: [Number, String],
    default: 30
  },
  right: {
    type: [Number, String],
    default: 100
  },
  title: {
    type: String,
    default: '打开照片定位'
  },
  accept: {
    type: String,
    default: '.jpg,.jpeg,.png'
  },
  variant: {
    type: String,
    default: 'floating', // 'floating' | 'dock'
    validator: (v) => ['floating', 'dock'].includes(v)
  },
  label: {
    type: String,
    default: '照片'
  }
})

const emit = defineEmits(['photos-loaded', 'photo-click', 'preview-change'])

const DEFAULT_CARD_WIDTH = 340
const DEFAULT_ASPECT_RATIO = 4 / 3
const MIN_CARD_WIDTH = 220
const MIN_CARD_HEIGHT = 180
const CHROME_WIDTH = 22 // 左右内边距 20px + 左右边框 2px
const CHROME_HEIGHT = 68 // 上下内边距 20px + 头部 38px + 间距 8px + 上下边框 2px
const ANCHOR_GAP = 14

const fileInputRef = ref(null)
const previewCardRef = ref(null)
const previewActive = ref(false)
const activePhoto = ref(null)
const currentPhotoId = ref(null)
const photoCount = ref(0)

// 锚点屏幕坐标与容器边界（实时跟随 3D/2D 地图移动缩放）
const anchorVisible = ref(true)
const anchorPos = reactive({ x: 0, y: 0 })
const containerBounds = reactive({
  left: 0,
  top: 0,
  right: typeof window !== 'undefined' ? window.innerWidth : 1440,
  bottom: typeof window !== 'undefined' ? window.innerHeight : 900
})

// 弹窗尺寸、固定宽高比与自由拖动状态
const cardWidth = ref(DEFAULT_CARD_WIDTH)
const hasManualResize = ref(false)
const naturalAspect = ref(null)
const isResizing = ref(false)
const isDragging = ref(false)
const isDetached = ref(false)
const isPinned = ref(false)
const detachedPos = reactive({ x: 0, y: 0 })

let photosData = {}
let cesiumHandler = null
let leafletLayerGroup = null
let baiduMarkers = []
let tiandituMarkers = []
let cesiumEntityIds = []
let trackingCleanup = null
let activeResizeSession = null
let activeDragSession = null

let scratchWinPos = null
let lastMarkerClickAt = 0

const buttonStyle = computed(() => {
  const b = typeof props.bottom === 'number' ? `${props.bottom}px` : props.bottom
  const r = typeof props.right === 'number' ? `${props.right}px` : props.right
  return { bottom: b, right: r }
})

const effectiveAspect = computed(() => {
  const asp = naturalAspect.value
  return asp && Number.isFinite(asp) && asp > 0 ? asp : DEFAULT_ASPECT_RATIO
})

const mediaBoxStyle = computed(() => ({
  aspectRatio: `${effectiveAspect.value}`
}))

const formattedPrimaryCoord = computed(() => {
  const photo = activePhoto.value
  if (!photo) return ''
  const lngStr = `${Math.abs(photo.longitude).toFixed(6)}°${photo.longitude >= 0 ? 'E' : 'W'}`
  const latStr = `${Math.abs(photo.latitude).toFixed(6)}°${photo.latitude >= 0 ? 'N' : 'S'}`
  if (photo.bdLng !== null && photo.bdLat !== null) {
    return `WGS84 ${lngStr}, ${latStr}`
  }
  return `${lngStr}, ${latStr}`
})

const formattedSecondaryCoord = computed(() => {
  const photo = activePhoto.value
  if (!photo || photo.bdLng === null || photo.bdLat === null) return ''
  return `BD09 ${photo.bdLng.toFixed(6)}, ${photo.bdLat.toFixed(6)}`
})

const getMaxCardWidth = () => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440
  const avail = Math.max(containerBounds.right - containerBounds.left - 24, MIN_CARD_WIDTH)
  return Math.min(960, vw - 24, avail)
}

const getMaxCardHeight = () => {
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900
  const avail = Math.max(containerBounds.bottom - containerBounds.top - 24, MIN_CARD_HEIGHT)
  return Math.min(800, vh - 24, avail)
}

const calcCardHeight = (width, aspect = effectiveAspect.value) => {
  const mediaW = Math.max(width - CHROME_WIDTH, 120)
  return Math.round(mediaW / aspect) + CHROME_HEIGHT
}

const getWidthLimits = (aspect = effectiveAspect.value) => {
  const maxWByWidth = getMaxCardWidth()
  const maxH = getMaxCardHeight()
  const maxWByHeight = Math.floor((maxH - CHROME_HEIGHT) * aspect + CHROME_WIDTH)
  const maxW = Math.max(MIN_CARD_WIDTH, Math.min(maxWByWidth, maxWByHeight))
  const minWByHeight = Math.ceil((MIN_CARD_HEIGHT - CHROME_HEIGHT) * aspect + CHROME_WIDTH)
  const minW = Math.min(maxW, Math.max(MIN_CARD_WIDTH, minWByHeight))
  return { minW, maxW }
}

// 计算贴合在点正上方（或拖动后自由停放）的最终屏幕位置与等比尺寸
const popupLayout = computed(() => {
  const pad = 10
  const aspect = effectiveAspect.value
  const { minW, maxW } = getWidthLimits(aspect)
  const w = Math.min(Math.max(cardWidth.value, minW), maxW)
  const h = calcCardHeight(w, aspect)

  const minLeft = containerBounds.left + pad
  const maxLeft = Math.max(minLeft, containerBounds.right - w - pad)
  const minTop = containerBounds.top + pad
  const maxTop = Math.max(minTop, containerBounds.bottom - h - pad)

  if (isDetached.value) {
    const left = Math.min(Math.max(detachedPos.x, minLeft), maxLeft)
    const top = Math.min(Math.max(detachedPos.y, minTop), maxTop)
    return { left, top, width: w, height: h, caretLeft: w / 2, placement: 'top' }
  }

  const rawLeft = anchorPos.x - w / 2
  const left = Math.min(Math.max(rawLeft, minLeft), maxLeft)
  const caretLeft = Math.min(Math.max(anchorPos.x - left, 18), w - 18)

  const aboveTop = anchorPos.y - ANCHOR_GAP - h
  const belowTop = anchorPos.y + ANCHOR_GAP

  let placement = 'top'
  let top = aboveTop

  // 当点贴近地图最顶部且下方空间足够时，平滑翻到点正下方避免被裁切
  if (aboveTop < minTop && belowTop + h <= containerBounds.bottom - pad) {
    placement = 'bottom'
    top = belowTop
  } else {
    top = Math.min(Math.max(aboveTop, minTop), maxTop)
  }

  return { left, top, width: w, height: h, caretLeft, placement }
})

const popupStyle = computed(() => ({
  left: `${Math.round(popupLayout.value.left)}px`,
  top: `${Math.round(popupLayout.value.top)}px`,
  width: `${Math.round(popupLayout.value.width)}px`
}))

const resolveMap = () => {
  if (typeof props.getMap === 'function') return props.getMap()
  const m = props.map || props.viewer
  if (typeof m === 'function') return m()
  if (m && typeof m === 'object' && 'value' in m) return m.value
  return m
}

const detectMapType = (m) => {
  if (props.mapType && props.mapType !== 'auto') return props.mapType
  if (!m) return null
  if (m.camera && m.entities) return 'cesium'
  if (m.flyTo && m.addLayer) return 'leaflet'
  if (m.centerAndZoom && m.addOverlay && (window.BMap || window.BMapGL)) return 'baidu'
  if (m.centerAndZoom && m.addOverLay && window.T) return 'tianditu'
  return null
}

const wgs84ToBd09 = (lng, lat) => {
  const [gcjLng, gcjLat] = wgs84ToGcj02(lng, lat)
  return gcj02ToBd09(gcjLng, gcjLat)
}

const getMapContainerRect = (m, mapType) => {
  let el = null
  if (mapType === 'cesium') {
    el = m?.canvas || m?.container
  } else if (mapType === 'leaflet' && typeof m?.getContainer === 'function') {
    el = m.getContainer()
  } else if ((mapType === 'baidu' || mapType === 'tianditu') && typeof m?.getContainer === 'function') {
    el = m.getContainer()
  }

  if (el && typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      return rect
    }
  }
  return {
    left: 0,
    top: 0,
    right: window.innerWidth,
    bottom: window.innerHeight,
    width: window.innerWidth,
    height: window.innerHeight
  }
}

const updateContainerBounds = (rect) => {
  containerBounds.left = rect.left
  containerBounds.top = rect.top
  containerBounds.right = rect.right
  containerBounds.bottom = rect.bottom
}

const stopAnchorTracking = () => {
  if (trackingCleanup) {
    trackingCleanup()
    trackingCleanup = null
  }
}

/** 计算标记点在当前屏幕中的精确像素位置，保证弹窗严格位于点正上方 */
const updateAnchorScreenPosition = (m, mapType, photo, fallbackClientPos = null) => {
  if (!m || !photo) return
  const rect = getMapContainerRect(m, mapType)
  updateContainerBounds(rect)

  if (mapType === 'cesium') {
    const Cesium = getCesiumApi()
    if (!Cesium || !m.scene || m.isDestroyed?.()) {
      anchorVisible.value = false
      return
    }
    if (!scratchWinPos) {
      scratchWinPos = new Cesium.Cartesian2()
    }

    const carto = Cesium.Cartographic.fromDegrees(photo.longitude, photo.latitude)
    const liveGlobeHeight = m.scene.globe?.getHeight(carto)
    let worldPos = null

    if (Number.isFinite(liveGlobeHeight)) {
      worldPos = Cesium.Cartesian3.fromDegrees(photo.longitude, photo.latitude, liveGlobeHeight)
    } else {
      const entity = m.entities?.getById?.(photo.id)
      const entityPos = entity?.position?.getValue?.(m.clock?.currentTime)
      worldPos = entityPos || Cesium.Cartesian3.fromDegrees(photo.longitude, photo.latitude, photo.elevation ?? 0)
    }

    // 检查点是否已转到地球背面（地平线遮挡）
    const ellipsoid = m.scene.globe?.ellipsoid || Cesium.Ellipsoid.WGS84
    const occluder = new Cesium.EllipsoidalOccluder(ellipsoid, m.camera.positionWC)
    if (!occluder.isPointVisible(worldPos)) {
      anchorVisible.value = false
      return
    }

    const winPos = Cesium.SceneTransforms.worldToWindowCoordinates(m.scene, worldPos, scratchWinPos)
    if (!Cesium.defined(winPos) || !Number.isFinite(winPos.x) || !Number.isFinite(winPos.y)) {
      if (fallbackClientPos) {
        anchorPos.x = fallbackClientPos.x
        anchorPos.y = fallbackClientPos.y
        anchorVisible.value = true
      } else {
        anchorVisible.value = false
      }
      return
    }

    const inCanvas =
      winPos.x >= -40 &&
      winPos.x <= rect.width + 40 &&
      winPos.y >= -40 &&
      winPos.y <= rect.height + 40

    anchorPos.x = rect.left + winPos.x
    anchorPos.y = rect.top + winPos.y
    anchorVisible.value = inCanvas
    return
  }

  if (mapType === 'leaflet' && typeof m.latLngToContainerPoint === 'function') {
    const pt = m.latLngToContainerPoint([photo.latitude, photo.longitude])
    anchorPos.x = rect.left + pt.x
    anchorPos.y = rect.top + pt.y
    anchorVisible.value = pt.x >= -40 && pt.x <= rect.width + 40 && pt.y >= -40 && pt.y <= rect.height + 40
    return
  }

  if (mapType === 'baidu' && typeof m.pointToPixel === 'function') {
    const BMap = window.BMap || window.BMapGL
    const pt = m.pointToPixel(new BMap.Point(photo.displayLng ?? photo.longitude, photo.displayLat ?? photo.latitude))
    if (pt) {
      anchorPos.x = rect.left + pt.x
      anchorPos.y = rect.top + pt.y
      anchorVisible.value = true
      return
    }
  }

  if (mapType === 'tianditu' && typeof m.lngLatToContainerPoint === 'function') {
    const pt = m.lngLatToContainerPoint(new window.T.LngLat(photo.longitude, photo.latitude))
    if (pt) {
      anchorPos.x = rect.left + pt.x
      anchorPos.y = rect.top + pt.y
      anchorVisible.value = true
      return
    }
  }

  if (fallbackClientPos) {
    anchorPos.x = fallbackClientPos.x
    anchorPos.y = fallbackClientPos.y
    anchorVisible.value = true
  } else {
    anchorPos.x = rect.left + rect.width / 2
    anchorPos.y = rect.top + rect.height / 2
    anchorVisible.value = true
  }
}

const startAnchorTracking = (m, mapType, photo, fallbackClientPos = null) => {
  stopAnchorTracking()
  updateAnchorScreenPosition(m, mapType, photo, fallbackClientPos)

  if (!m) return

  if (mapType === 'cesium' && m.scene?.postRender) {
    const onPostRender = () => {
      if (!previewActive.value || !activePhoto.value) return
      updateAnchorScreenPosition(m, 'cesium', activePhoto.value)
    }
    const removeListener = m.scene.postRender.addEventListener(onPostRender)
    trackingCleanup = () => {
      if (typeof removeListener === 'function') removeListener()
    }
  } else if (mapType === 'leaflet' && typeof m.on === 'function') {
    const onMapMove = () => {
      if (!previewActive.value || !activePhoto.value) return
      updateAnchorScreenPosition(m, 'leaflet', activePhoto.value)
    }
    const onMapClick = () => {
      if (Date.now() - lastMarkerClickAt < 120) return
      if (previewActive.value && !isPinned.value) closePreview()
    }
    m.on('move zoom viewreset resize', onMapMove)
    m.on('click', onMapClick)
    trackingCleanup = () => {
      m.off('move zoom viewreset resize', onMapMove)
      m.off('click', onMapClick)
    }
  } else if ((mapType === 'baidu' || mapType === 'tianditu') && typeof m.addEventListener === 'function') {
    const onMapMove = () => {
      if (!previewActive.value || !activePhoto.value) return
      updateAnchorScreenPosition(m, mapType, activePhoto.value)
    }
    const onMapClick = (e) => {
      if (Date.now() - lastMarkerClickAt < 120) return
      if (e?.overlay) return
      if (previewActive.value && !isPinned.value) closePreview()
    }
    m.addEventListener('moving', onMapMove)
    m.addEventListener('moveend', onMapMove)
    m.addEventListener('zoomend', onMapMove)
    m.addEventListener('click', onMapClick)
    trackingCleanup = () => {
      if (typeof m.removeEventListener === 'function') {
        m.removeEventListener('moving', onMapMove)
        m.removeEventListener('moveend', onMapMove)
        m.removeEventListener('zoomend', onMapMove)
        m.removeEventListener('click', onMapClick)
      }
    }
  }
}

const applyFittedSize = (aspect) => {
  const asp = aspect && Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_ASPECT_RATIO
  const { minW, maxW } = getWidthLimits(asp)
  // 竖图适度收窄默认宽度，避免初始打开占据过高画面
  const preferredW = asp < 1 ? Math.round(280 * asp + CHROME_WIDTH) : DEFAULT_CARD_WIDTH
  cardWidth.value = Math.min(Math.max(preferredW, minW), maxW)
}

const handleImageLoad = (event) => {
  const img = event?.target
  if (!img || !img.naturalWidth || !img.naturalHeight) return
  const aspect = img.naturalWidth / img.naturalHeight
  naturalAspect.value = aspect
  if (!hasManualResize.value) {
    applyFittedSize(aspect)
  }
}

const resetPopupSize = () => {
  hasManualResize.value = false
  applyFittedSize(naturalAspect.value)
}

const stopActiveDrag = () => {
  if (!activeDragSession) return
  window.removeEventListener('pointermove', activeDragSession.onMove)
  window.removeEventListener('pointerup', activeDragSession.onUp)
  window.removeEventListener('pointercancel', activeDragSession.onUp)
  activeDragSession = null
  isDragging.value = false
}

const startDrag = (event) => {
  if (event.button !== 0) return
  const target = event.target
  if (target?.closest?.('.popover-pin-btn, .resize-edge, .resize-corner')) return

  event.preventDefault()
  event.stopPropagation()
  stopActiveResize()
  stopActiveDrag()

  const startX = event.clientX
  const startY = event.clientY
  const startLeft = popupLayout.value.left
  const startTop = popupLayout.value.top
  const cardW = popupLayout.value.width
  const cardH = popupLayout.value.height
  const pad = 10
  let moved = false

  isDragging.value = true

  const onMove = (moveEvent) => {
    const dx = moveEvent.clientX - startX
    const dy = moveEvent.clientY - startY
    if (!moved && Math.hypot(dx, dy) < 2) return
    moved = true

    isDetached.value = true
    const minLeft = containerBounds.left + pad
    const maxLeft = Math.max(minLeft, containerBounds.right - cardW - pad)
    const minTop = containerBounds.top + pad
    const maxTop = Math.max(minTop, containerBounds.bottom - cardH - pad)

    detachedPos.x = Math.min(Math.max(startLeft + dx, minLeft), maxLeft)
    detachedPos.y = Math.min(Math.max(startTop + dy, minTop), maxTop)
  }

  const onUp = () => {
    stopActiveDrag()
  }

  activeDragSession = { onMove, onUp }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}

const stopActiveResize = () => {
  if (!activeResizeSession) return
  window.removeEventListener('pointermove', activeResizeSession.onMove)
  window.removeEventListener('pointerup', activeResizeSession.onUp)
  window.removeEventListener('pointercancel', activeResizeSession.onUp)
  activeResizeSession = null
  isResizing.value = false
}

const startResize = (direction, event) => {
  if (event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()
  stopActiveDrag()
  stopActiveResize()

  const aspect = effectiveAspect.value
  const { minW, maxW } = getWidthLimits(aspect)
  const startX = event.clientX
  const startY = event.clientY
  const startW = popupLayout.value.width
  const startH = popupLayout.value.height
  const startLeft = popupLayout.value.left
  const startTop = popupLayout.value.top
  const startRight = startLeft + startW
  const startBottom = startTop + startH
  const startCenterX = startLeft + startW / 2
  const wasDetached = isDetached.value
  const hFactor = wasDetached ? 1 : 2

  const hasE = direction.includes('e')
  const hasW = direction.includes('w')
  const hasN = direction.includes('n')
  const hasS = direction.includes('s')

  isResizing.value = true
  hasManualResize.value = true

  const onMove = (moveEvent) => {
    const dx = moveEvent.clientX - startX
    const dy = moveEvent.clientY - startY

    const dwX = hasE ? dx * hFactor : (hasW ? -dx * hFactor : null)
    const dhY = hasS ? dy : (hasN ? -dy : null)
    const dwY = dhY !== null ? dhY * aspect : null

    // 固定照片原始宽高比：单边拖拽按对应轴换算，四角拖拽取主导方向平滑等比缩放
    let dw = 0
    if (dwX !== null && dwY !== null) {
      dw = Math.abs(dwX) >= Math.abs(dwY) ? dwX : dwY
    } else if (dwX !== null) {
      dw = dwX
    } else if (dwY !== null) {
      dw = dwY
    }

    const nextW = Math.min(Math.max(Math.round(startW + dw), minW), maxW)
    const nextH = calcCardHeight(nextW, aspect)
    cardWidth.value = nextW

    if (wasDetached) {
      const pad = 10
      const minLeft = containerBounds.left + pad
      const maxLeft = Math.max(minLeft, containerBounds.right - nextW - pad)
      const minTop = containerBounds.top + pad
      const maxTop = Math.max(minTop, containerBounds.bottom - nextH - pad)

      let nextLeft = startLeft
      if (hasW) {
        nextLeft = startRight - nextW
      } else if (!hasE) {
        nextLeft = startCenterX - nextW / 2
      }

      let nextTop = startTop
      if (hasN) {
        nextTop = startBottom - nextH
      }

      detachedPos.x = Math.min(Math.max(nextLeft, minLeft), maxLeft)
      detachedPos.y = Math.min(Math.max(nextTop, minTop), maxTop)
    }
  }

  const onUp = () => {
    stopActiveResize()
  }

  activeResizeSession = { onMove, onUp }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}

const triggerBtnRef = ref(null)
const actionMenuRef = ref(null)
const actionMenuOpen = ref(false)
const actionMenuSide = ref('left')
const actionMenuPos = reactive({ top: 0, left: 0, right: 0 })

const actionMenuStyle = computed(() => {
  if (actionMenuSide.value === 'left') {
    return {
      top: `${actionMenuPos.top}px`,
      right: `${actionMenuPos.right}px`
    }
  }
  return {
    top: `${actionMenuPos.top}px`,
    left: `${actionMenuPos.left}px`
  }
})

const updateActionMenuPosition = () => {
  const btn = triggerBtnRef.value
  if (!btn) return
  const rect = btn.getBoundingClientRect()
  const vw = window.innerWidth || 1280
  const vh = window.innerHeight || 800
  const menuHalfH = 22
  const centerY = Math.min(vh - menuHalfH - 12, Math.max(menuHalfH + 12, rect.top + rect.height / 2))

  if (rect.left + rect.width / 2 > vw / 2) {
    actionMenuSide.value = 'left'
    actionMenuPos.top = Math.round(centerY)
    actionMenuPos.right = Math.round(vw - rect.left + 10)
  } else {
    actionMenuSide.value = 'right'
    actionMenuPos.top = Math.round(centerY)
    actionMenuPos.left = Math.round(rect.right + 10)
  }
}

const closeActionMenu = () => {
  actionMenuOpen.value = false
}

const toggleActionMenu = () => {
  if (actionMenuOpen.value) {
    closeActionMenu()
    return
  }
  updateActionMenuPosition()
  actionMenuOpen.value = true
}

const triggerFileInput = () => {
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
    fileInputRef.value.click()
  }
}

const handleMenuLoad = () => {
  closeActionMenu()
  triggerFileInput()
}

const handleMenuClear = () => {
  closeActionMenu()
  closePreview()
  clearMapPhotos()
  photosData = {}
  photoCount.value = 0
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
  emit('photos-loaded', [])
}

const handleOutsidePointerDown = (e) => {
  if (!actionMenuOpen.value) return
  const target = e.target
  if (actionMenuRef.value?.contains(target) || triggerBtnRef.value?.contains(target)) {
    return
  }
  closeActionMenu()
}

const handleMenuKeydown = (e) => {
  if (e.key === 'Escape' && actionMenuOpen.value) {
    closeActionMenu()
  }
}

const togglePin = () => {
  isPinned.value = !isPinned.value
}

const closePreview = () => {
  stopActiveDrag()
  stopActiveResize()
  stopAnchorTracking()
  previewActive.value = false
  activePhoto.value = null
  currentPhotoId.value = null
  isDetached.value = false
  isPinned.value = false
  emit('preview-change', { active: false, photo: null })
}

const showPreview = (photo, bdLng = null, bdLat = null, fallbackClientPos = null) => {
  if (currentPhotoId.value === photo.id && previewActive.value) {
    closePreview()
    return
  }

  const normalizedPhoto = {
    ...photo,
    bdLng: bdLng !== null ? bdLng : (photo.bdLng ?? null),
    bdLat: bdLat !== null ? bdLat : (photo.bdLat ?? null)
  }

  stopActiveDrag()
  stopActiveResize()
  currentPhotoId.value = normalizedPhoto.id
  activePhoto.value = normalizedPhoto
  hasManualResize.value = false
  naturalAspect.value = null
  isDetached.value = false
  isPinned.value = false
  previewActive.value = true

  const m = resolveMap()
  const currentMapType = detectMapType(m)
  startAnchorTracking(m, currentMapType, normalizedPhoto, fallbackClientPos)

  // 点击查看照片时才按需采样一次精确海拔，避免批量上传时并发采样抢占地形瓦片带宽
  if (currentMapType === 'cesium' && !photo._elevationSampled) {
    const Cesium = getCesiumApi()
    const terrainProvider = m?.terrainProvider || m?.scene?.terrainProvider
    if (Cesium && terrainProvider && typeof terrainProvider.availability !== 'undefined') {
      photo._elevationSampled = true
      const carto = Cesium.Cartographic.fromDegrees(photo.longitude, photo.latitude)
      Cesium.sampleTerrainMostDetailed(terrainProvider, [carto])
        .then((updated) => {
          const h = updated[0]?.height
          if (Number.isFinite(h)) {
            photo.elevation = h
            if (photosData[photo.id]) photosData[photo.id].elevation = h
            if (activePhoto.value?.id === photo.id) {
              activePhoto.value = { ...activePhoto.value, elevation: h }
            }
          }
        })
        .catch(() => {
          photo._elevationSampled = false
        })
    }
  }

  emit('preview-change', { active: true, photo: normalizedPhoto })
}

const clearMapPhotos = () => {
  const m = resolveMap()
  if (!m) return

  const currentMapType = detectMapType(m)

  if (currentMapType === 'cesium') {
    cesiumEntityIds.forEach((id) => {
      try {
        m.entities.removeById(id)
      } catch (_) {}
    })
    cesiumEntityIds = []
  } else if (currentMapType === 'leaflet') {
    if (leafletLayerGroup) {
      leafletLayerGroup.clearLayers()
    }
  } else if (currentMapType === 'baidu') {
    baiduMarkers.forEach((marker) => {
      try {
        m.removeOverlay(marker)
      } catch (_) {}
    })
    baiduMarkers = []
  } else if (currentMapType === 'tianditu') {
    tiandituMarkers.forEach((marker) => {
      try {
        m.removeOverLay(marker)
      } catch (_) {}
    })
    tiandituMarkers = []
  }
}

const initCesiumClickHandler = (viewer) => {
  if (cesiumHandler) {
    cesiumHandler.destroy()
    cesiumHandler = null
  }
  const Cesium = getCesiumApi()
  if (!Cesium || !viewer || !viewer.canvas) return

  // 禁用 Cesium 默认双击红点锁定 trackedEntity（避免双击后地图无法平移、只能绕点旋转）
  viewer.cesiumWidget?.screenSpaceEventHandler?.removeInputAction(
    Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK
  )
  if (viewer.trackedEntity) {
    viewer.trackedEntity = undefined
  }

  cesiumHandler = new Cesium.ScreenSpaceEventHandler(viewer.canvas)
  cesiumHandler.setInputAction((click) => {
    const pickedObject = viewer.scene.pick(click.position)
    const entity = Cesium.defined(pickedObject) ? pickedObject.id : null
    const photoId = entity && (entity.id || entity._id)

    if (photoId && photosData[photoId]) {
      const photo = photosData[photoId]
      const rect = viewer.canvas.getBoundingClientRect()
      const clickClientPos = {
        x: rect.left + click.position.x,
        y: rect.top + click.position.y
      }
      showPreview(photo, null, null, clickClientPos)
      emit('photo-click', photo)
      return
    }

    // 点击地面或其它非照片实体时，若未处于固定状态则直接关闭预览框
    if (previewActive.value && !isPinned.value) {
      closePreview()
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

const handleFileChange = async (event) => {
  closePreview()
  clearMapPhotos()
  photosData = {}
  photoCount.value = 0

  const files = event.target.files
  if (!files || files.length === 0) return

  const m = resolveMap()
  const currentMapType = detectMapType(m)
  const isBaiduCrs = props.crs === 'bd09' || currentMapType === 'baidu'

  if (currentMapType === 'cesium' && m) {
    const Cesium = await loadCesiumApi()
    patchCesiumTerrainClampCache(Cesium, m)
    initCesiumClickHandler(m)
  }

  let processedCount = 0
  const loadedPhotos = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i]

    try {
      const exifData = await exifr.parse(file, {
        gps: true,
        xmp: false,
        icc: false,
        iptc: false
      })

      if (!exifData || !exifData.latitude || !exifData.longitude) {
        console.warn(`图片 ${file.name} 没有 GPS 信息，已跳过`)
        processedCount++
        continue
      }

      const jd = exifData.longitude
      const wd = exifData.latitude

      const fileReader = new FileReader()
      fileReader.onload = (fileEvent) => {
        const photoId = `photo_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`

        let displayLng = jd
        let displayLat = wd
        let bdLng = null
        let bdLat = null

        if (isBaiduCrs) {
          const [bLng, bLat] = wgs84ToBd09(jd, wd)
          bdLng = bLng
          bdLat = bLat
          displayLng = bLng
          displayLat = bLat
        }

        const photo = {
          id: photoId,
          src: fileEvent.target.result,
          fileName: file.name,
          longitude: jd,
          latitude: wd,
          elevation: 0,
          displayLng,
          displayLat,
          bdLng,
          bdLat
        }

        photosData[photoId] = photo
        loadedPhotos.push(photo)
        photoCount.value = loadedPhotos.length

        // 渲染到对应地图
        if (m) {
          if (currentMapType === 'cesium') {
            const Cesium = getCesiumApi()
            if (!Cesium) return
            cesiumEntityIds.push(photoId)
            const carto = Cesium.Cartographic.fromDegrees(jd, wd)
            const globeHeight = m.scene?.globe?.getHeight(carto) ?? 0
            photo.elevation = Number.isFinite(globeHeight) ? globeHeight : 0

            // CLAMP_TO_GROUND / CLAMP_TO_TERRAIN 时 position 高度必须为 0：
            // 不再在上传阶段逐张触发 sampleTerrainMostDetailed（批量上传会抢占地形瓦片加载带宽），
            // 改在点击照片预览时按需懒采样海拔；同时配 scaleByDistance 远小近大以增强落地感。
            const heightRef =
              Cesium.HeightReference.CLAMP_TO_TERRAIN ?? Cesium.HeightReference.CLAMP_TO_GROUND
            m.entities.add({
              id: photoId,
              position: Cesium.Cartesian3.fromDegrees(jd, wd, 0),
              point: {
                color: Cesium.Color.FIREBRICK,
                pixelSize: 9,
                outlineColor: Cesium.Color.WHITE,
                outlineWidth: 2,
                heightReference: heightRef,
                scaleByDistance: new Cesium.NearFarScalar(500, 1.15, 120000, 0.55)
              }
            })
          } else if (currentMapType === 'leaflet') {
            if (!leafletLayerGroup) {
              leafletLayerGroup = L.featureGroup().addTo(m)
            }
            const marker = L.circleMarker([wd, jd], {
              radius: 8,
              fillColor: '#b22222',
              color: '#ffffff',
              weight: 2.5,
              fillOpacity: 0.95
            })
            marker.bindTooltip(file.name, { direction: 'top', offset: [0, -8] })
            marker.on('click', (e) => {
              lastMarkerClickAt = Date.now()
              if (e && L?.DomEvent?.stopPropagation) L.DomEvent.stopPropagation(e)
              showPreview(photo)
              emit('photo-click', photo)
            })
            marker.addTo(leafletLayerGroup)
          } else if (currentMapType === 'baidu') {
            const BMap = window.BMap || window.BMapGL
            const pt = new BMap.Point(displayLng, displayLat)
            let marker
            if (typeof window.BMAP_SYMBOL_CIRCLE !== 'undefined') {
              const symbol = new BMap.Symbol(window.BMAP_SYMBOL_CIRCLE, {
                scale: 7,
                fillColor: '#b22222',
                fillOpacity: 1,
                strokeColor: '#ffffff',
                strokeWeight: 2
              })
              marker = new BMap.Marker(pt, { icon: symbol })
            } else {
              marker = new BMap.Marker(pt)
            }
            marker.setTitle(file.name)
            marker.addEventListener('click', () => {
              lastMarkerClickAt = Date.now()
              showPreview(photo, bdLng, bdLat)
              emit('photo-click', photo)
            })
            m.addOverlay(marker)
            baiduMarkers.push(marker)
          } else if (currentMapType === 'tianditu') {
            const pt = new window.T.LngLat(jd, wd)
            const marker = new window.T.Marker(pt)
            marker.addEventListener('click', () => {
              lastMarkerClickAt = Date.now()
              showPreview(photo)
              emit('photo-click', photo)
            })
            m.addOverLay(marker)
            tiandituMarkers.push(marker)
          }
        }

        processedCount++

        if (processedCount === files.length) {
          emit('photos-loaded', loadedPhotos)
          focusOnPhotos(m, currentMapType, loadedPhotos)
        }
      }

      fileReader.readAsDataURL(file)
    } catch (err) {
      console.warn(`读取图片 ${file.name} EXIF 失败:`, err)
      processedCount++
      if (processedCount === files.length && loadedPhotos.length > 0) {
        emit('photos-loaded', loadedPhotos)
        focusOnPhotos(m, currentMapType, loadedPhotos)
      }
    }
  }
}

const focusOnPhotos = (m, currentMapType, photos) => {
  if (!m || !photos || photos.length === 0) return

  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  let minDisplayLng = Infinity
  let maxDisplayLng = -Infinity
  let minDisplayLat = Infinity
  let maxDisplayLat = -Infinity

  photos.forEach((p) => {
    const lng = Number(p.longitude)
    const lat = Number(p.latitude)
    if (!isNaN(lng) && !isNaN(lat)) {
      if (lng < minLng) minLng = lng
      if (lng > maxLng) maxLng = lng
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }

    const dlng = Number(p.displayLng ?? p.longitude)
    const dlat = Number(p.displayLat ?? p.latitude)
    if (!isNaN(dlng) && !isNaN(dlat)) {
      if (dlng < minDisplayLng) minDisplayLng = dlng
      if (dlng > maxDisplayLng) maxDisplayLng = dlng
      if (dlat < minDisplayLat) minDisplayLat = dlat
      if (dlat > maxDisplayLat) maxDisplayLat = dlat
    }
  })

  if (minLng === Infinity || minLat === Infinity) return

  if (currentMapType === 'cesium') {
    const Cesium = getCesiumApi()
    if (!Cesium) return
    const spanLng = maxLng - minLng
    const spanLat = maxLat - minLat
    const isSingle = spanLng < 0.0001 && spanLat < 0.0001

    const padLng = isSingle ? 0.006 : Math.max(spanLng * 0.25, 0.003)
    const padLat = isSingle ? 0.006 : Math.max(spanLat * 0.25, 0.003)

    const rect = Cesium.Rectangle.fromDegrees(
      minLng - padLng,
      minLat - padLat,
      maxLng + padLng,
      maxLat + padLat
    )

    m.camera.flyTo({
      destination: rect,
      duration: 1.2
    })
  } else if (currentMapType === 'leaflet') {
    if (leafletLayerGroup && leafletLayerGroup.getLayers().length > 0) {
      m.fitBounds(leafletLayerGroup.getBounds().pad(0.25), { maxZoom: 16 })
    } else {
      const bounds = L.latLngBounds([[minLat, minLng], [maxLat, maxLng]])
      m.fitBounds(bounds.pad(0.25), { maxZoom: 16 })
    }
  } else if (currentMapType === 'baidu') {
    const BMap = window.BMap || window.BMapGL
    if (photos.length === 1 || (minDisplayLng === maxDisplayLng && minDisplayLat === maxDisplayLat)) {
      m.centerAndZoom(new BMap.Point(minDisplayLng, minDisplayLat), 15)
    } else {
      const bPoints = photos.map(p => new BMap.Point(p.displayLng, p.displayLat))
      const view = m.getViewport(bPoints, { margins: [40, 40, 40, 40] })
      m.centerAndZoom(view.center, view.zoom)
    }
  } else if (currentMapType === 'tianditu') {
    if (photos.length === 1 || (minLng === maxLng && minLat === maxLat)) {
      m.centerAndZoom(new window.T.LngLat(minLng, minLat), 15)
    } else {
      const tPoints = photos.map(p => new window.T.LngLat(p.longitude, p.latitude))
      const view = m.getViewport(tPoints)
      m.centerAndZoom(view.center, view.zoom)
    }
  }
}

const handleWindowResize = () => {
  if (actionMenuOpen.value) {
    updateActionMenuPosition()
  }
  if (!previewActive.value || !activePhoto.value) return
  const m = resolveMap()
  const currentMapType = detectMapType(m)
  updateAnchorScreenPosition(m, currentMapType, activePhoto.value)
}

onMounted(() => {
  window.addEventListener('resize', handleWindowResize)
  window.addEventListener('pointerdown', handleOutsidePointerDown)
  window.addEventListener('keydown', handleMenuKeydown)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleWindowResize)
  window.removeEventListener('pointerdown', handleOutsidePointerDown)
  window.removeEventListener('keydown', handleMenuKeydown)
  stopActiveDrag()
  stopActiveResize()
  stopAnchorTracking()
  if (cesiumHandler) {
    cesiumHandler.destroy()
    cesiumHandler = null
  }
  clearMapPhotos()
})
</script>

<style scoped>
.upload-btn-wrapper.is-dock {
  display: contents;
}

.hidden-file-input {
  display: none;
}

.upload-btn {
  position: absolute;
  width: 56px;
  height: 56px;
  background: linear-gradient(160deg, rgba(6, 25, 23, 0.94) 0%, rgba(8, 31, 29, 0.95) 100%);
  border: 1.5px solid rgba(94, 206, 144, 0.36);
  border-radius: 50%;
  cursor: pointer;
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 24px rgba(0, 12, 10, 0.45);
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  color: #5ece90;
  padding: 0;
}

.upload-btn:hover {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border-color: #a7f3d0;
  color: #031712;
  transform: scale(1.06);
}

.upload-btn svg {
  width: 24px;
  height: 24px;
}

/* 锚点式照片预览浮窗（深邃翠绿暗夜风，支持自由拖动与等比拉伸） */
.photo-popover {
  position: fixed;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  padding: 10px;
  gap: 8px;
  box-sizing: border-box;
  border-radius: 14px;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.95) 0%, rgba(6, 22, 26, 0.97) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(94, 206, 144, 0.20);
  box-shadow: 0 20px 48px rgba(0, 10, 9, 0.64), inset 0 1px 0 rgba(164, 236, 198, 0.06);
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  cursor: grab;
  animation: popover-enter 160ms cubic-bezier(0.16, 1, 0.3, 1);
  will-change: left, top, width;
}

.photo-popover.is-dragging {
  cursor: grabbing;
  user-select: none;
  border-color: rgba(94, 206, 144, 0.42);
}

.photo-popover.is-resizing {
  user-select: none;
  border-color: rgba(94, 206, 144, 0.52);
}

@keyframes popover-enter {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.popover-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 2px 0 4px;
  flex-shrink: 0;
}

.popover-meta {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.popover-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  color: #edf7f3;
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.popover-coords {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  line-height: 16px;
  color: #5ece90;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.coord-sep {
  color: rgba(144, 175, 165, 0.5);
  flex-shrink: 0;
}

.coord-value {
  overflow: hidden;
  text-overflow: ellipsis;
}

.coord-value.is-secondary {
  color: #90afa5;
}

.popover-pin-btn {
  position: relative;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  margin-top: -1px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #90afa5;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.16s ease, background-color 0.16s ease, border-color 0.16s ease;
}

.popover-pin-btn .pin-icon {
  transform: rotate(45deg);
  transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

.popover-pin-btn:hover {
  color: #edf7f3;
  background: rgba(94, 206, 144, 0.14);
}

.popover-pin-btn.is-pinned {
  color: #5ece90;
  background: rgba(94, 206, 144, 0.16);
  border-color: rgba(94, 206, 144, 0.38);
}

.popover-pin-btn.is-pinned .pin-icon {
  transform: rotate(0deg);
}

.popover-pin-btn:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 1px;
}

.popover-media {
  position: relative;
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
  background: #03100e;
  box-shadow: 0 0 0 1px rgba(94, 206, 144, 0.14);
}

.popover-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  user-select: none;
  pointer-events: none;
}

/* 四边与四角透明拉伸热区（直接贴合 DOM 边缘与边角操作） */
.resize-edge {
  position: absolute;
  z-index: 4;
}

.resize-n {
  top: -5px;
  left: 12px;
  right: 12px;
  height: 10px;
  cursor: ns-resize;
}

.resize-s {
  bottom: -5px;
  left: 12px;
  right: 12px;
  height: 10px;
  cursor: ns-resize;
}

.resize-e {
  top: 12px;
  right: -5px;
  bottom: 12px;
  width: 10px;
  cursor: ew-resize;
}

.resize-w {
  top: 12px;
  left: -5px;
  bottom: 12px;
  width: 10px;
  cursor: ew-resize;
}

.resize-corner {
  position: absolute;
  width: 14px;
  height: 14px;
  z-index: 6;
}

.resize-nw {
  top: -6px;
  left: -6px;
  cursor: nwse-resize;
}

.resize-ne {
  top: -6px;
  right: -6px;
  cursor: nesw-resize;
}

.resize-sw {
  bottom: -6px;
  left: -6px;
  cursor: nesw-resize;
}

.resize-se {
  bottom: -6px;
  right: -6px;
  cursor: nwse-resize;
}

/* 锚点三角指示器 */
.popover-arrow {
  position: absolute;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  background: rgba(7, 24, 24, 0.96);
  transform: rotate(45deg);
  pointer-events: none;
}

.photo-popover.is-top .popover-arrow {
  bottom: -7px;
  border-right: 1px solid rgba(94, 206, 144, 0.20);
  border-bottom: 1px solid rgba(94, 206, 144, 0.20);
}

.photo-popover.is-bottom .popover-arrow {
  top: -7px;
  border-left: 1px solid rgba(94, 206, 144, 0.20);
  border-top: 1px solid rgba(94, 206, 144, 0.20);
}

@media (prefers-reduced-motion: reduce) {
  .photo-popover,
  .photo-action-menu {
    animation: none;
  }
}

/* 照片操作弹出菜单（加载 / 清空） */
.photo-action-menu {
  position: fixed;
  z-index: 1250;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px;
  border-radius: 10px;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.96) 0%, rgba(6, 22, 26, 0.98) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(94, 206, 144, 0.24);
  box-shadow: 0 14px 32px rgba(0, 10, 9, 0.62), inset 0 1px 0 rgba(164, 236, 198, 0.08);
  transform: translateY(-50%);
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  animation: action-menu-enter 140ms cubic-bezier(0.16, 1, 0.3, 1);
}

.photo-action-menu::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 9px;
  height: 9px;
  background: rgba(7, 25, 25, 0.97);
  transform: translateY(-50%) rotate(45deg);
  pointer-events: none;
}

.photo-action-menu.is-left::after {
  right: -5px;
  border-top: 1px solid rgba(94, 206, 144, 0.24);
  border-right: 1px solid rgba(94, 206, 144, 0.24);
}

.photo-action-menu.is-right::after {
  left: -5px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.24);
  border-left: 1px solid rgba(94, 206, 144, 0.24);
}

@keyframes action-menu-enter {
  from {
    opacity: 0;
    transform: translateY(-50%) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(-50%) scale(1);
  }
}

.photo-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.04);
  color: #e4f3ed;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.photo-action-btn.is-load {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.92) 0%, rgba(0, 102, 76, 0.78) 100%);
  border-color: rgba(94, 206, 144, 0.34);
  color: #5ece90;
}

.photo-action-btn.is-load:hover {
  background: linear-gradient(160deg, rgba(0, 96, 72, 0.96) 0%, rgba(16, 130, 96, 0.88) 100%);
  border-color: rgba(167, 243, 208, 0.55);
  color: #a7f3d0;
}

.photo-action-btn.is-clear {
  border-color: rgba(255, 255, 255, 0.10);
  color: #d1e3dc;
}

.photo-action-btn.is-clear:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fca5a5;
}

.photo-action-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}
</style>
