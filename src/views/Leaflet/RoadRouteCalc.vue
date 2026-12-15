<template>
  <div class="leaflet-container" :class="{ 'picking-cursor': pickingMode !== null }">
    <!-- 纯净全屏地图容器 -->
    <div id="map" ref="mapContainer"></div>

    <!-- 路径规划控制面板（RoadRouteControlPanel） -->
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
    />

    <!-- 实时 Zoom 状态显示 DOM 节点 -->
    <div id="zoomIndicator" class="zoom-badge">
      <span class="zoom-label">Zoom Level</span>
      <span class="zoom-num">{{ zoomValue }}</span>
    </div>

    <!-- 路网加载/异常反馈条 -->
    <div v-if="networksLoading || rangeLoading || rangeError" class="road-status-toast" :class="{ 'is-error': !!rangeError }">
      <span v-if="!rangeError" class="status-spinner"></span>
      <span>{{ rangeError || (networksLoading ? '正在获取路网配置...' : '正在加载路网图层...') }}</span>
      <button
        v-if="rangeError"
        type="button"
        class="status-retry-btn"
        @click="retryLoadRoads"
      >
        重试
      </button>
    </div>

    <!-- 路网管理弹窗 -->
    <NetworkManageModal
      v-model:open="showManageModal"
      v-model:networks="editableNetworks"
      @upload="openUploadFromManage"
      @save="saveNetworkName"
      @delete="deleteNetwork"
    />

    <!-- 上传 SHP 文件夹构建路网弹窗 -->
    <ShpUploadModal
      v-model:open="showUploadModal"
      :is-uploading="isUploading"
      :upload-msg="uploadMsg"
      @submit="submitUpload"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useMapAdapter } from '@/composables/map/useMapAdapter.js'
import { useRoadNetwork } from '@/composables/roadRoute/useRoadNetwork.js'
import { useRoutePlan } from '@/composables/roadRoute/useRoutePlan.js'
import { getTiandituToken } from '@/utils/tiandituToken.js'
import RoadRouteControlPanel from '@/components/road-route/RoadRouteControlPanel.vue'
import NetworkManageModal from '@/components/road-route/NetworkManageModal.vue'
import ShpUploadModal from '@/components/road-route/ShpUploadModal.vue'

/**
 * pgRouting 路网算路页。
 *
 * UI 已拆到 components/road-route/（三个子组件），脚本按域拆到 composables/roadRoute/：
 * - useRoadNetwork：路网列表、背景图层显隐、路网管理 CRUD、SHP 上传
 * - useRoutePlan：起终点与地图选点、pin、路径图层、plan 请求与结果卡
 * 本页只保留「地图装配 + 生命周期」这段必须与 useMapAdapter 同时序的代码。
 */
const mapContainer = ref(null)
const zoomValue = ref('--')
const chkShowBaseMap = ref(true)

let map = null
// 本页在共享 Leaflet 实例里的图层作用域：map 实为 scope.wrap(rawMap) 的代理壳
// persist：与 A* 页同口径，租约归零不销毁，跨路由往返复用同一份实例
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
  networksLoading,
  rangeLoading,
  rangeError,
  selectedNetworkId,
  chkShowRoads,
  showManageModal,
  showUploadModal,
  isUploading,
  uploadMsg,
  fetchRoadNetworks,
  onNetworkChange,
  loadRoadNetworkRange,
  toggleRoadNetworkVisibility,
  redrawRoadLayer,
  abortPendingRange,
  openManageModal,
  openUploadFromManage,
  saveNetworkName,
  deleteNetwork,
  submitUpload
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
  // 修正 Leaflet 默认 icon 路径问题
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

  // 目标四川区域地图范围 [106.66214, 31.77465, 106.87585, 31.96320]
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
      // 与 A* 页对齐：共享实例的渲染器口径由首建方决定，索性两页统一用 SVG
      preferCanvas: false
    }
  }).map)
  // 首次挂载即把本页图层组挂入共享地图实例，避免依赖 onActivated 时序
  mapScope.show()

  const initialTk = window.TMAP_AUTHKEY || '439681263a168a3cb87a19c93b209ecb'

  // 1. 天地图矢量底图 (vec_w) 及注记 (cva_w)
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
  if (chkShowBaseMap.value) {
    baseMapGroup.addTo(map)
  }

  getTiandituToken().then((freshTk) => {
    if (!freshTk || freshTk === initialTk || !vecLayer || !cvaLayer) return
    vecLayer.setUrl(buildTiandituUrl('vec', freshTk))
    cvaLayer.setUrl(buildTiandituUrl('cva', freshTk))
  }).catch(() => {})

  updateZoomDisplay()
  map.on('zoom zoomend move', updateZoomDisplay)
  map.on('zoomend', refreshArrows)
  map.on('click', handleMapClick)

  scheduleMapResize()
  fetchRoadNetworks()
})

onActivated(() => {
  mapAdapter.attach(mapContainer.value)
  mapScope.show()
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

#map {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #041311;
}

.picking-cursor #map {
  cursor: crosshair !important;
}

.road-status-toast {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 10px;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(6, 22, 26, 0.96) 100%);
  border: 1px solid rgba(94, 206, 144, 0.28);
  color: #edf7f3;
  font-size: 12.5px;
  box-shadow: 0 8px 24px rgba(0, 10, 9, 0.52);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.road-status-toast.is-error {
  border-color: rgba(248, 113, 113, 0.45);
  color: #fecaca;
}

.status-spinner {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 2px solid rgba(94, 206, 144, 0.25);
  border-top-color: #5ece90;
  animation: road-spin 0.8s linear infinite;
}

.status-retry-btn {
  margin-left: 4px;
  padding: 2px 9px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.45);
  background: rgba(94, 206, 144, 0.16);
  color: #edf7f3;
  font-size: 12px;
  cursor: pointer;
}

.status-retry-btn:hover {
  background: rgba(94, 206, 144, 0.28);
}

@keyframes road-spin {
  to {
    transform: rotate(360deg);
  }
}

/* 实时 Zoom 悬浮显示 DOM 控件 */
.zoom-badge {
  position: absolute;
  bottom: 20px;
  left: 20px;
  z-index: 1000;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.92) 0%, rgba(6, 22, 26, 0.94) 100%);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 10px;
  padding: 6px 14px;
  color: #edf7f3;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 8px 24px rgba(0, 10, 9, 0.48), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  pointer-events: none;
  user-select: none;
}

.zoom-label {
  font-size: 11px;
  color: #90afa5;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-weight: 600;
}

.zoom-num {
  font-weight: 700;
  color: #5ece90;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 14.5px;
}

/* 标注 Pin 样式 */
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

/* 弹窗与面板类样式已随组件迁到 components/road-route/（scoped 不穿透，各自带副本） */
</style>