<template>
  <div class="leaflet-container" :class="{ 'picking-cursor': pickingMode !== null }">
    <!-- 纯净全屏地图容器（使用唯一 ID，避免与 KeepAlive 下的 A* 页冲突） -->
    <div id="pgrouting-map" class="route-map-canvas" ref="mapContainer"></div>

    <!-- 路径规划控制面板 -->
    <RoadRouteControlPanel
      v-model:selected-network-id="selectedNetworkId"
      v-model:start-lng="startLng"
      v-model:start-lat="startLat"
      v-model:end-lng="endLng"
      v-model:end-lat="endLat"
      v-model:chk-show-base-map="chkShowBaseMap"
      v-model:chk-show-roads="chkShowRoads"
      v-model:chk-directed="chkDirected"
      :networks-loading="networksLoading"
      :networks-list="networksList"
      :selected-network="selectedNetwork"
      :picking-mode="pickingMode"
      :is-planning="isPlanning"
      :show-result-card="showResultCard"
      :res-status="resStatus"
      :res-status-color="resStatusColor"
      :res-distance="resDistance"
      :res-nodes="resNodes"
      @manage="openManageModal"
      @network-change="onNetworkChange"
      @pick="togglePickMode"
      @update-markers="updateMarkers"
      @toggle-basemap="toggleBaseMap"
      @toggle-roads="toggleRoadNetworkVisibility"
      @plan="planRoute"
      @reset="resetRoute"
      @compare-astar="sendPointsToAStar"
    />

    <!-- 左下角统一缩放状态条 -->
    <div class="routing-bottom-left">
      <ZoomBadge :value="zoomValue" />
    </div>

    <!-- 路网加载 / 截断提醒 / 异常反馈条 -->
    <div
      v-if="networksLoading || rangeLoading || rangeError || truncationWarning || coverageNotice"
      class="road-status-toast"
      :class="{
        'is-error': !!rangeError,
        'is-warning': !rangeError && !networksLoading && !rangeLoading && (!!truncationWarning || !!coverageNotice)
      }"
      role="status"
    >
      <span v-if="!rangeError && (networksLoading || rangeLoading)" class="status-spinner"></span>
      <span>{{ statusToastText }}</span>
      <button
        v-if="rangeError"
        type="button"
        class="status-retry-btn"
        @click="retryLoadRoads"
      >
        重试
      </button>
      <button
        v-else-if="!networksLoading && !rangeLoading && (truncationWarning || coverageNotice)"
        type="button"
        class="status-dismiss-btn"
        aria-label="关闭提示"
        @click="dismissRoadNotice"
      >
        知道了
      </button>
    </div>

    <!-- 路网管理弹窗 -->
    <NetworkManageModal
      v-model:open="showManageModal"
      v-model:networks="editableNetworks"
      :pending-delete-id="pendingDeleteNetworkId"
      :notice="manageNotice"
      @upload="openUploadFromManage"
      @save="saveNetworkName"
      @request-delete="requestDeleteNetwork"
      @confirm-delete="confirmDeleteNetwork"
      @cancel-delete="cancelDeleteNetwork"
      @dismiss-notice="clearManageNotice"
    />

    <!-- 上传 SHP 文件夹构建路网弹窗 -->
    <ShpUploadModal
      v-model:open="showUploadModal"
      :is-uploading="isUploading"
      :pending-prj-confirm="pendingPrjConfirm"
      :upload-msg="uploadMsg"
      @submit="submitUpload"
      @confirm-prj="confirmPrjUpload"
      @cancel-prj="cancelPrjUpload"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'
import { useRouter } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useMapAdapter } from '@/composables/map/useMapAdapter.js'
import { useRoadNetwork } from '@/composables/roadRoute/useRoadNetwork.js'
import { useRoutePlan } from '@/composables/roadRoute/useRoutePlan.js'
import { getTiandituToken } from '@/utils/tiandituToken.js'
import ZoomBadge from '@/components/routing/ZoomBadge.vue'
import RoadRouteControlPanel from '@/components/road-route/RoadRouteControlPanel.vue'
import NetworkManageModal from '@/components/road-route/NetworkManageModal.vue'
import ShpUploadModal from '@/components/road-route/ShpUploadModal.vue'
import {
  consumeRoutePointsForEngine,
  publishRoutePointsForEngine
} from '@/composables/routing/useSharedRoutePoints.js'

const router = useRouter()

/**
 * pgRouting 路网算路页（WMTS 切片 + PGRB 边界光效版）。
 *
 * UI 拆至 components/road-route/，业务逻辑拆至 composables/roadRoute/：
 * - useRoadNetwork：全部路网列表与元数据补齐、WMTS 切片与边界光效、内联管理 CRUD 与 SHP 上传
 * - useRoutePlan：起终点与地图选点、pin、路径图层、plan 请求与结果卡
 */
const mapContainer = ref(null)
const zoomValue = ref('--')
const chkShowBaseMap = ref(true)

let map = null
const mapAdapter = useMapAdapter({ engine: 'leaflet', deps: { L }, persist: true })
const mapScope = mapAdapter.createScope()
let vecLayer = null
let cvaLayer = null
let baseMapGroup = null
let resizeRafId = null

const getMap = () => map

const {
  networksList,
  editableNetworks,
  selectedNetwork,
  networksLoading,
  rangeLoading,
  rangeError,
  truncationWarning,
  coverageNotice,
  selectedNetworkId,
  chkShowRoads,
  showManageModal,
  showUploadModal,
  isUploading,
  pendingDeleteNetworkId,
  pendingPrjConfirm,
  uploadMsg,
  manageNotice,
  initRoadTileLayer,
  fetchRoadNetworks,
  onNetworkChange,
  loadRoadNetworkRange,
  toggleRoadNetworkVisibility,
  redrawRoadLayer,
  abortPendingRange,
  dismissRoadNotice,
  openManageModal,
  openUploadFromManage,
  clearManageNotice,
  saveNetworkName,
  requestDeleteNetwork,
  cancelDeleteNetwork,
  confirmDeleteNetwork,
  submitUpload,
  confirmPrjUpload,
  cancelPrjUpload,
  disposeRoadLayers
} = useRoadNetwork({ getMap, onNetworkSwitch: () => resetRoute() })

const getNetworkId = () => selectedNetworkId.value

const {
  startLng,
  startLat,
  endLng,
  endLat,
  chkDirected,
  pickingMode,
  isPlanning,
  showResultCard,
  resStatus,
  resStatusColor,
  resDistance,
  resNodes,
  updateMarkers,
  togglePickMode,
  handleMapClick,
  refreshArrows,
  resetRoute,
  planRoute
} = useRoutePlan({ getMap, getNetworkId })

const statusToastText = computed(() => {
  if (rangeError.value) return rangeError.value
  if (networksLoading.value) return '正在获取路网配置...'
  if (rangeLoading.value) return '正在加载路网元数据与边界...'
  if (truncationWarning.value) return truncationWarning.value
  if (coverageNotice.value) return coverageNotice.value
  return ''
})

function updateZoomDisplay() {
  if (!map) return
  const z = map.getZoom()
  zoomValue.value = Number.isInteger(z) ? z : z.toFixed(1)
}

function buildTiandituUrl(layer, tk) {
  return `https://t{s}.tianditu.gov.cn/${layer}_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=default&TILEMATRIXSET=w&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${tk}`
}

function scheduleMapResize() {
  if (resizeRafId) cancelAnimationFrame(resizeRafId)
  resizeRafId = requestAnimationFrame(() => {
    resizeRafId = null
    mapAdapter.resize()
    redrawRoadLayer()
  })
}

function retryLoadRoads() {
  if (selectedNetworkId.value) {
    loadRoadNetworkRange(selectedNetworkId.value)
  } else {
    fetchRoadNetworks()
  }
}

function toggleBaseMap() {
  if (!map || !baseMapGroup) return
  if (chkShowBaseMap.value) {
    if (!map.hasLayer(baseMapGroup)) {
      map.addLayer(baseMapGroup)
    }
  } else {
    if (map.hasLayer(baseMapGroup)) {
      map.removeLayer(baseMapGroup)
    }
  }
}

onMounted(() => {
  if (L.Icon?.Default?.prototype && '_getIconUrl' in L.Icon.Default.prototype) {
    try {
      delete L.Icon.Default.prototype._getIconUrl
    } catch {
      // 忽略只读原型环境
    }
  }
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: '/Public/lib/leaflet/images/marker-icon-2x.png',
    iconUrl: '/Public/lib/leaflet/images/marker-icon.png',
    shadowUrl: '/Public/lib/leaflet/images/marker-shadow.png'
  })

  const targetBounds = L.latLngBounds(
    [26.04, 97.34],
    [34.16, 108.55]
  )
  const safeBounds = targetBounds.pad(0.3)

  map = mapScope.wrap(mapAdapter.acquire(mapContainer.value, {
    initialView: { center: [30.632, 104.114], zoom: 13 },
    options: {
      minZoom: 6,
      maxZoom: 18,
      maxBounds: safeBounds,
      maxBoundsViscosity: 1.0,
      zoomControl: true,
      attributionControl: false,
      preferCanvas: false
    }
  }).map)
  mapScope.show()

  const initialTk = window.TMAP_AUTHKEY || ''

  vecLayer = L.tileLayer(buildTiandituUrl('vec', initialTk), {
    subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
    minZoom: 1,
    maxZoom: 18,
    attribution: '天地图'
  })

  cvaLayer = L.tileLayer(buildTiandituUrl('cva', initialTk), {
    subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
    minZoom: 1,
    maxZoom: 18
  })

  baseMapGroup = L.layerGroup([vecLayer, cvaLayer])
  if (chkShowBaseMap.value && initialTk) {
    baseMapGroup.addTo(map)
  }

  getTiandituToken().then((freshTk) => {
    if (!freshTk || !vecLayer || !cvaLayer || !map) return
    if (freshTk !== initialTk) {
      vecLayer.setUrl(buildTiandituUrl('vec', freshTk))
      cvaLayer.setUrl(buildTiandituUrl('cva', freshTk))
    }
    if (chkShowBaseMap.value && !map.hasLayer(baseMapGroup)) {
      baseMapGroup.addTo(map)
    }
  }).catch(() => {})

  initRoadTileLayer()

  updateZoomDisplay()
  map.on('zoom zoomend move', updateZoomDisplay)
  map.on('zoomend', refreshArrows)
  map.on('click', handleMapClick)

  applySharedPoints()
  scheduleMapResize()
  fetchRoadNetworks()
})

function sendPointsToAStar() {
  publishRoutePointsForEngine('astar', {
    startLng: startLng.value,
    startLat: startLat.value,
    endLng: endLng.value,
    endLat: endLat.value
  })
  router.replace({ path: '/algo/routing', query: { tab: 'astar' } })
}

function applySharedPoints() {
  const incoming = consumeRoutePointsForEngine('pgrouting')
  if (!incoming) return
  if (incoming.startLng !== '') startLng.value = incoming.startLng
  if (incoming.startLat !== '') startLat.value = incoming.startLat
  if (incoming.endLng !== '') endLng.value = incoming.endLng
  if (incoming.endLat !== '') endLat.value = incoming.endLat
  updateMarkers()
}

onActivated(() => {
  mapAdapter.attach(mapContainer.value)
  mapScope.show()
  if (map && baseMapGroup) {
    if (chkShowBaseMap.value && !map.hasLayer(baseMapGroup)) {
      baseMapGroup.addTo(map)
    } else if (!chkShowBaseMap.value && map.hasLayer(baseMapGroup)) {
      map.removeLayer(baseMapGroup)
    }
  }
  toggleRoadNetworkVisibility()
  updateZoomDisplay()
  applySharedPoints()
  scheduleMapResize()
})

onDeactivated(() => {
  mapScope.hide()
  mapAdapter.detach(mapContainer.value)
})

onUnmounted(() => {
  if (resizeRafId) {
    cancelAnimationFrame(resizeRafId)
    resizeRafId = null
  }
  abortPendingRange()
  disposeRoadLayers()
  mapAdapter.release()
  map = null
})
</script>

<style scoped>
.leaflet-container {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background-color: #041311;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.route-map-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #041311;
}

.picking-cursor .route-map-canvas {
  cursor: crosshair !important;
}

.road-status-toast {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  max-width: min(680px, calc(100% - 40px));
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 10px;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(6, 22, 26, 0.96) 100%);
  border: 1px solid rgba(94, 206, 144, 0.28);
  color: #edf7f3;
  font-size: 12.5px;
  line-height: 1.4;
  box-shadow: 0 8px 24px rgba(0, 10, 9, 0.52);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.road-status-toast.is-warning {
  border-color: rgba(245, 158, 11, 0.48);
  color: #fde68a;
}

.road-status-toast.is-error {
  border-color: rgba(248, 113, 113, 0.45);
  color: #fecaca;
}

.status-spinner {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid rgba(94, 206, 144, 0.25);
  border-top-color: #5ece90;
  animation: road-spin 0.8s linear infinite;
}

.status-retry-btn,
.status-dismiss-btn {
  margin-left: 4px;
  flex-shrink: 0;
  padding: 2px 9px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.45);
  background: rgba(94, 206, 144, 0.16);
  color: #edf7f3;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.road-status-toast.is-warning .status-dismiss-btn {
  border-color: rgba(245, 158, 11, 0.5);
  background: rgba(245, 158, 11, 0.14);
  color: #fef3c7;
}

.status-retry-btn:hover {
  background: rgba(94, 206, 144, 0.28);
}

.status-dismiss-btn:hover {
  background: rgba(245, 158, 11, 0.28);
}

@keyframes road-spin {
  to {
    transform: rotate(360deg);
  }
}

.routing-bottom-left {
  position: absolute;
  bottom: 20px;
  left: 20px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 768px) {
  .routing-bottom-left {
    left: 12px;
    top: 62px;
    bottom: auto;
  }
}

:deep(.pin-start) {
  width: 20px;
  height: 20px;
  background: #10b981;
  border: 3px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.9);
}

:deep(.pin-end) {
  width: 20px;
  height: 20px;
  background: #ef4444;
  border: 3px solid #ffffff;
  border-radius: 50%;
  box-shadow: 0 0 14px rgba(239, 68, 68, 0.9);
}
</style>