<template>
  <div class="leaflet-container" :class="{ 'picking-cursor': pickingMode !== null || isContinuousPicking }">
    <!-- 纯净全屏地图容器（使用唯一 ID，避免与 KeepAlive 下的 pgRouting 页冲突） -->
    <div id="astar-route-map" class="route-map-canvas" ref="mapContainer"></div>

    <!-- 悬浮动画演进控制栏（已抽到 components/routing/HeapAnimPlayer.vue） -->
    <HeapAnimPlayer
      :visible="showAnimBar"
      :step-index="animStepIndex"
      :total-steps="animTotalSteps"
      :badge-text="animBadgeText"
      :badge-class="animBadgeClass"
      :node-info-text="animNodeInfoText"
      :running="isAnimRunning"
      :paused="isAnimPaused"
      :speed-ms="animSpeedMs"
      @first="jumpFirstAnimStep"
      @prev="prevAnimStep"
      @toggle="togglePlayPauseAnim"
      @next="nextAnimStep"
      @last="jumpLastAnimStep"
      @replay="replayAnimation"
      @clear="clearAnimateLayers"
      @speed-change="onAnimSpeedChange"
    />

    <!-- 左下角统一工具坞：缩放级别 + 定位 + 照片上传（自适应停靠，不再硬编码 right 偏移） -->
    <div class="routing-bottom-left">
      <ZoomBadge :value="zoomValue" />
      <div class="routing-dock-tools">
        <LocationBtn :map="mapInstance" map-type="leaflet" variant="dock" label="定位" />
        <UploadBtn :map="mapInstance" map-type="leaflet" variant="dock" label="照片" />
      </div>
    </div>

    <!-- 左侧浮动智能导航指引抽屉（分步指引视图已抽到 components/routing/NavStepDrawer.vue） -->
    <NavStepDrawer
      :open="isNavDrawerOpen"
      :subtitle="navTripSubtitle"
      :progress-text="navStepProgressText"
      :loading="isNavLoading"
      :steps="navDrawerSteps"
      :current-index="currentNavStepIdx"
      @close="closeNavDrawer"
      @prev="prevNavStep"
      @curr="currNavStep"
      @next="nextNavStep"
      @fit-route="fitCurrentRouteBounds"
    />

    <!-- 路径规划控制面板（已抽到 components/routing/RouteControlPanel.vue） -->
    <RouteControlPanel
      v-model:selectedLevelFilter="selectedLevelFilter"
      v-model:selectedNetworkId="selectedNetworkId"
      v-model:startLng="startLng"
      v-model:startLat="startLat"
      v-model:endLng="endLng"
      v-model:endLat="endLat"
      v-model:chkShowRoute="chkShowRoute"
      v-model:chkShowBaseMap="chkShowBaseMap"
      v-model:chkShowRoads="chkShowRoads"
      :current-paradigm="currentParadigm"
      :paradigm-badge-text="paradigmBadgeText"
      :paradigm-badge-class="paradigmBadgeClass"
      :networks-loading="networksLoading"
      :filtered-networks-list="filteredNetworksList"
      :picking-mode="pickingMode"
      :is-continuous-picking="isContinuousPicking"
      :multi-orig-points="multiOrigPoints"
      :multi-dest-points="multiDestPoints"
      :is-planning="isPlanning"
      :is-analyzing="isAnalyzing"
      :show-result-card="showResultCard"
      :res-status="resStatus"
      :res-status-color="resStatusColor"
      :res-distance="resDistance"
      :res-nodes="resNodes"
      :res-multi-count="resMultiCount"
      :res-multi-extremes="resMultiExtremes"
      :multi-route-list-items="multiRouteListItems"
      :selected-route-idx="selectedRouteIdx"
      :current-route-data="currentRouteData"
      @open-manage="openManageModal"
      @level-change="onLevelFilterChange"
      @network-change="onNetworkChange"
      @switch-paradigm="switchParadigm"
      @toggle-pick="togglePickMode"
      @update-markers="updateMarkers"
      @toggle-continuous="toggleContinuousPicking"
      @clear-origins="clearOrigPoints"
      @remove-origin="removeOrigPoint"
      @clear-dests="clearDestPoints"
      @remove-dest="removeDestPoint"
      @toggle-route-visibility="updateRouteVisibility"
      @toggle-base-map="toggleBaseMap"
      @toggle-road-layer="toggleRoadLayer"
      @plan="planRoute"
      @reset="resetRoute"
      @analyze="handleAnimateRoute"
      @focus-route="focusRoute"
      @open-nav-guide="openAndTriggerNavGuide"
      @compare-pgrouting="sendPointsToPgRouting"
    />

    <!-- 路网管理 Modal（已抽到 components/routing/NetworkManageModal.vue） -->
    <NetworkManageModal
      v-model:visible="showManageModal"
      v-model:manageLevelFilter="manageLevelFilter"
      :overlay-click="handleOverlayClick"
      :mousedown-guard="onOverlayMouseDown"
      :editable-networks="editableNetworks"
      :filtered-editable-networks="filteredEditableNetworks"
      :count-by-level="countByLevel"
      :get-network-level="getNetworkLevel"
      @save="saveNetworkName"
      @recompile="recompileNetwork"
      @delete="deleteNetwork"
      @close="showManageModal = false"
      @open-upload="openUploadFromManage"
      @open-xzq="openXzqFromManage"
    />

    <!-- 行政区划相交新建路网 Modal（已抽到 components/routing/XzqBuildModal.vue） -->
    <XzqBuildModal
      v-model:visible="showXzqModal"
      v-model:xzqSearchKeyword="xzqSearchKeyword"
      :overlay-click="handleOverlayClick"
      :mousedown-guard="onOverlayMouseDown"
      :xzq-levels="xzqLevels"
      :current-level="currentLevel"
      :current-level-existing-count="currentLevelExistingCount"
      :xzq-fields="xzqFields"
      :xzq-list="xzqList"
      :xzq-list-loading="xzqListLoading"
      :is-xzq-loading-more="isXzqLoadingMore"
      :xzq-has-more="xzqHasMore"
      :xzq-total="xzqTotal"
      :selected-xzq-item="selectedXzqItem"
      :xzq-msg="xzqMsg"
      :get-xzq-item-full-name="getXzqItemFullName"
      :is-xzq-building="isXzqBuilding"
      :is-build-finished-success="isBuildFinishedSuccess"
      :is-build-failed="isBuildFailed"
      :xzq-build-target-name="xzqBuildTargetName"
      :xzq-build-elapsed-sec="xzqBuildElapsedSec"
      :xzq-build-current-step="xzqBuildCurrentStep"
      :xzq-build-stage-title="xzqBuildStageTitle"
      :xzq-build-stage-detail="xzqBuildStageDetail"
      :xzq-build-percent="xzqBuildPercent"
      :xzq-build-steps="xzqBuildSteps"
      :build-success-countdown="buildSuccessCountdown"
      @close="showXzqModal = false"
      @switch-level="switchXzqLevel"
      @select-item="onSelectXzqItem"
      @scroll="handleXzqScroll"
      @submit="submitXzqBuild"
      @enter-network="confirmEnterBuiltNetwork"
      @retry="resetAndRetryBuild"
    />

    <!-- 上传 SHP 新建路网 Modal（已抽到 components/routing/ShpUploadModal.vue） -->
    <ShpUploadModal
      v-model:visible="showUploadModal"
      v-model:uploadMode="uploadMode"
      v-model:uploadNetId="uploadNetId"
      v-model:uploadNetName="uploadNetName"
      v-model:uploadEncoding="uploadEncoding"
      :overlay-click="handleOverlayClick"
      :mousedown-guard="onOverlayMouseDown"
      :shp-files-summary="shpFilesSummary"
      :upload-msg="uploadMsg"
      :is-uploading-shp="isUploadingShp"
      :upload-submit-text="uploadSubmitText"
      @close="showUploadModal = false"
      @switch-mode="switchUploadMode"
      @files-change="handleShpFilesChange"
      @submit="submitShpUpload"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, shallowRef, onMounted, onUnmounted, onActivated, onDeactivated, markRaw } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useRouter } from 'vue-router'
import UploadBtn from '@/components/UploadBtn.vue'
import { useMapAdapter } from '@/composables/map/useMapAdapter.js'
import { getTiandituToken } from '@/utils/tiandituToken.js'
import LocationBtn from '@/components/LocationBtn.vue'
import ZoomBadge from '@/components/routing/ZoomBadge.vue'
import NavStepDrawer from '@/components/routing/NavStepDrawer.vue'
import HeapAnimPlayer from '@/components/routing/HeapAnimPlayer.vue'
import RouteControlPanel from '@/components/routing/RouteControlPanel.vue'
import NetworkManageModal from '@/components/routing/NetworkManageModal.vue'
import XzqBuildModal from '@/components/routing/XzqBuildModal.vue'
import ShpUploadModal from '@/components/routing/ShpUploadModal.vue'
import {
  consumeRoutePointsForEngine,
  publishRoutePointsForEngine
} from '@/composables/routing/useSharedRoutePoints.js'
import { useMapCamera } from '@/composables/routing/useMapCamera'
import { useNavGuide } from '@/composables/routing/useNavGuide'
import { useRouteAnimation } from '@/composables/routing/useRouteAnimation'
import { useNetworkBuild } from '@/composables/routing/useNetworkBuild'
import { useRoadNetworkData } from '@/composables/routing/useRoadNetworkData'
import { useRouteRendering } from '@/composables/routing/useRouteRendering'
import { useMapPicking } from '@/composables/routing/useMapPicking'
import { useNetworkManage } from '@/composables/routing/useNetworkManage'
import { useRoutePlan } from '@/composables/routing/useRoutePlan'
import { useBoundaryGuard } from '@/composables/routing/useBoundaryGuard'
import { useLayerVisibility } from '@/composables/routing/useLayerVisibility'
import { useNetworkHelpers } from '@/composables/routing/useNetworkHelpers'

const router = useRouter()
const mapContainer = ref(null)
const mapInstance = shallowRef(null)

const selectedLevelFilter = ref('county') // 'city' | 'county' | 'town' | 'village' | 'shp'
const selectedNetworkId = ref('')
const networksList = ref([])
const editableNetworks = ref([])
const networksLoading = ref(true)

const currentParadigm = ref('1_to_1') // '1_to_1' | '1_to_n' | 'n_to_1'
const multiDestPoints = ref([]) // [{ id, lng, lat, color, marker }]
const multiOrigPoints = ref([]) // [{ id, lng, lat, color, marker }]
const isContinuousPicking = ref(false) // false | 'dests' | 'origins'

const startLng = ref('')
const startLat = ref('')
const endLng = ref('')
const endLat = ref('')

const chkShowRoute = ref(true)
const chkShowBaseMap = ref(true)
const chkShowRoads = ref(true)

const pickingMode = ref(null) // 'start' | 'end' | null
const isPlanning = ref(false)

const showResultCard = ref(false)
const resStatus = ref('未运行')
const resStatusColor = ref('#38bdf8')
const resDistance = ref('-- km')
const resNodes = ref('-- -> --')

const resMultiCount = ref('0 条')
const resMultiExtremes = ref('-- / --')
const multiRouteListItems = ref([])
const selectedRouteIdx = ref(null)

const showManageModal = ref(false)
const manageLevelFilter = ref('county') // 'city' | 'county' | 'town' | 'village' | 'shp' | 'all'
const showXzqModal = ref(false)

// 遮罩层点击关闭防护：防止在弹窗内拖拽划选文字至遮罩层松开时误触关闭（闪退）
let isMouseDownOnOverlay = false

function onOverlayMouseDown(e) {
  isMouseDownOnOverlay = e.target === e.currentTarget
}

function handleOverlayClick(closeCallback, e) {
  if (isMouseDownOnOverlay && e.target === e.currentTarget) {
    closeCallback()
  }
  isMouseDownOnOverlay = false
}

// 上传 SHP 状态 (支持按文件夹与多文件两种方案)
const showUploadModal = ref(false)
const uploadMode = ref('folder') // 'folder' | 'files'
// shpFolderInputRef / shpFilesInputRef 已随弹窗迁入 components/routing/ShpUploadModal.vue
const uploadNetId = ref('')
const uploadNetName = ref('')
const uploadEncoding = ref('GBK')
const isUploadingShp = ref(false)
const uploadSubmitText = ref('⏳ 处理中...')
const uploadMsg = reactive({
  show: false,
  color: '#38bdf8',
  text: ''
})
const shpFilesSummary = reactive({
  show: false,
  color: '#38bdf8',
  text: ''
})
let detectedShpFile = null
let detectedMatchedFiles = []

const xzqLevels = ref([])
const currentLevel = ref('town')
const xzqFields = ref([])
const xzqList = ref([])
const xzqSearchKeyword = ref('')
const xzqListLoading = ref(false)
const isXzqLoadingMore = ref(false)
const selectedXzqItem = ref(null)
const isXzqBuilding = ref(false)
const xzqPage = ref(1)
const xzqPageSize = ref(100)
const xzqTotal = ref(0)
const xzqHasMore = ref(false)
const xzqMsg = reactive({
  show: false,
  text: '',
  color: ''
})

const xzqBuildSteps = [
  { key: 'intersect', name: '空间相交' },
  { key: 'insert', name: '批量入库' },
  { key: 'node', name: '分层打散' },
  { key: 'topo', name: '立体拓扑' },
  { key: 'cost', name: '代价权值' },
  { key: 'register', name: '索引注册' }
]

let map = null
// 本页在共享 Leaflet 实例里的图层作用域：map 实为 scope.wrap(rawMap) 的代理壳
// persist：租约归零也不销毁，离开 /algo/routing 再回来复用同一份实例（与天地图 / Cesium 水系口径一致）
const mapAdapter = useMapAdapter({ engine: 'leaflet', deps: { L }, persist: true })
const mapScope = mapAdapter.createScope()
let rawMap = null
let vecLayer = null
let cvaLayer = null
let baseMapGroup = null
let wmtsRoadLayer = null
// 起终点标记与图标见 composables/routing/useMapPicking.js
// 路线渲染图层句柄与当前路线坐标见 composables/routing/useRouteRendering.js
let xzqHighlightLayer = null

// A* 动画演进图层与状态见 composables/routing/useRouteAnimation.js

// animProgressPercent / animSpeedBadgeText 已随控制栏迁入 components/routing/HeapAnimPlayer.vue

// 当前路线数据（父页与导航指引共享）：{ coordinates, totalDistance, guideCache, ... }
const currentRouteData = ref(null)

// 其余导航指引状态（抽屉开关、指引缓存、高亮图层）见 composables/routing/useNavGuide.js

// 当前路网元数据与边界由 useRoadNetworkData 内部维护，通过 getNetworkMeta/getNetworkBoundary 读取

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || ''
const routeDataManageApiBase = `${apiBaseUrl}/get_geo_pg/geo/route/data-manage`
const xzqApiBase = `${apiBaseUrl}/get_geo_pg/geo/route/xzq`
const pgrbApiBase = `${apiBaseUrl}/get_geo_pg/geo/route/pgrb`

function buildTiandituUrl(layer, token) {
  return `https://t{s}.tianditu.gov.cn/${layer}_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=default&TILEMATRIXSET=w&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${token}`
}

const ROUTE_PALETTE = [
  '#38bdf8', '#f59e0b', '#10b981', '#ec4899', '#a855f7',
  '#06b6d4', '#84cc16', '#f97316', '#e11d48', '#14b8a6',
  '#8b5cf6', '#eab308'
]

// 标记图标（起终点 / 连续选点序号）见 composables/routing/useMapPicking.js

const paradigmBadgeText = computed(() => {
  if (currentParadigm.value === '1_to_n') return '1 对 N'
  if (currentParadigm.value === 'n_to_1') return 'N 对 1'
  return '1 对 1'
})

const paradigmBadgeClass = computed(() => {
  if (currentParadigm.value === '1_to_n') return 'badge-1ton'
  if (currentParadigm.value === 'n_to_1') return 'badge-nto1'
  return 'badge-3d'
})

const filteredNetworksList = computed(() => {
  if (!Array.isArray(networksList.value)) return []
  return networksList.value.filter(net => getNetworkLevel(net) === selectedLevelFilter.value)
})

const filteredEditableNetworks = computed(() => {
  if (!Array.isArray(editableNetworks.value)) return []
  if (manageLevelFilter.value === 'all') return editableNetworks.value
  return editableNetworks.value.filter(net => getNetworkLevel(net) === manageLevelFilter.value)
})

// 已抽离到 composables/routing/ 的职责索引：
//   useBoundaryGuard    边界几何判定、当前路网边界校验与越界气泡提示
//   useLayerVisibility  底图 / 道路瓦片显隐开关
//   useMapCamera        缩放徽章、pane 初始化、飞行定位与路线视野适配
//   useMapPicking       起终点标记同步、单点与连续选点、范式切换、多选点增删
//   useNavGuide         导航指引生成、路段高亮、步骤切换与键盘翻页
//   useNetworkBuild     行政区划建网管线（进度模拟、落盘轮询、倒计时与重试）
//   useNetworkHelpers   区划全名拼接、级别判定、已建集合、搜索防抖与滚动加载
//   useNetworkManage    弹窗开关、路网 CRUD、SHP 上传建网与区划列表加载
//   useRoadNetworkData  路网列表拉取与全名补全、级别过滤、元数据与边界流加载
//   useRouteAnimation   A* 动画演进：帧序构建、逐帧渲染、播放控制
//   useRoutePlan        1:1 / 1:N / N:1 三种范式的自检、请求与状态推进
//   useRouteRendering   单/多路线绘制与清理、图层显隐与聚焦、方向箭头

function resetRoute() {
  resetPickingMode()
  stopContinuousPicking()
  startLng.value = ''
  startLat.value = ''
  endLng.value = ''
  endLat.value = ''
  updateMarkers()
  clearDestPoints()
  clearOrigPoints()
  clearSingleRouteLayers()
  clearMultiRoutes()
  clearAnimateLayers()
  clearNavHighlight()
  clearNavGuideContent()
  closeNavDrawer(true)
  currentRouteData.value = null
  currentNavGuideCache.value = null

  showResultCard.value = false
  resStatus.value = '已重置'
  resStatusColor.value = '#38bdf8'
}

// 动画演进引擎：帧序构建 / 逐帧渲染 / 播放控制 / 结果回写见 composables/routing/useRouteAnimation.js

// 弹窗开关、路网改名/重编译/删除、SHP 上传建网与区划列表加载见 composables/routing/useNetworkManage.js

// 地图相机 / 视野 / pane：缩放徽章、飞行定位、路线视野适配均由 useMapCamera 维护
const { zoomValue, updateZoomDisplay, ensureMapPanes, flyMapToBounds, flyMapToCenter, fitCurrentRouteBounds } = useMapCamera({
  getMap: () => map,
  routeDataRef: currentRouteData
})

// 区划/路网通用工具：全名拼接、级别判定、已建集合与搜索防抖由 useNetworkHelpers 维护
const {
  getXzqItemFullName, getNetworkLevel, countByLevel,
  getExistingXzqIdSet, getExistingXzqNameSet, currentLevelExistingCount, handleXzqScroll
} = useNetworkHelpers({
  networksList,
  editableNetworks,
  currentLevel,
  xzqSearchKeyword,
  xzqHasMore,
  isXzqLoadingMore,
  xzqListLoading,
  xzqPage,
  loadXzqList: (level, append) => loadXzqList(level, append)
})

// 路网数据：列表拉取、全名补全、元数据与边界流加载由 useRoadNetworkData 维护
const {
  getNetworkMeta, getNetworkBoundary,
  loadRoadNetworkRange, getXzqListByLevel, enrichNetworksWithFullName,
  fetchRoadNetworks, onLevelFilterChange, onNetworkChange
} = useRoadNetworkData({
  getMap: () => map,
  networksList,
  editableNetworks,
  networksLoading,
  selectedNetworkId,
  selectedLevelFilter,
  filteredNetworksList,
  getNetworkLevel,
  getXzqHighlightLayer: () => xzqHighlightLayer,
  setXzqHighlightLayer: (layer) => { xzqHighlightLayer = layer },
  resetRoute,
  flyMapToBounds,
  flyMapToCenter,
  pgrbApiBase,
  routeDataManageApiBase,
  xzqApiBase
})

// 边界守卫：几何判定、边界校验与越界气泡由 useBoundaryGuard 维护
const { isPointInCurrentBoundary, showBoundaryWarningPopup } = useBoundaryGuard({
  getMap: () => map,
  getNetworkBoundary,
  getNetworkMeta
})

// 图层显隐：底图与道路瓦片开关由 useLayerVisibility 维护
const { toggleBaseMap, toggleRoadLayer } = useLayerVisibility({
  getMap: () => map,
  getBaseMapGroup: () => baseMapGroup,
  getWmtsRoadLayer: () => wmtsRoadLayer,
  chkShowBaseMap,
  chkShowRoads
})

// 建网异步管线：进度与逻辑由 useNetworkBuild 维护
const {
  xzqBuildTargetName, xzqBuildPercent, xzqBuildCurrentStep,
  xzqBuildStageTitle, xzqBuildStageDetail, xzqBuildElapsedSec,
  isBuildFinishedSuccess, buildSuccessCountdown, isBuildFailed, pendingBuiltNetId,
  clearBuildTimers, confirmEnterBuiltNetwork, resetAndRetryBuild, submitXzqBuild
} = useNetworkBuild({
  selectedXzqItem,
  currentLevel,
  networksList,
  getXzqItemFullName,
  getNetworkLevel,
  xzqMsg,
  isXzqBuilding,
  showXzqModal,
  fetchRoadNetworks,
  xzqApiBase,
  pgrbApiBase,
  routeDataManageApiBase
})

// 导航指引：状态与逻辑由 useNavGuide 维护
const {
  isNavDrawerOpen, isNavLoading, navTripSubtitle, navStepProgressText,
  currentNavGuideCache, currentNavStepIdx, navDrawerSteps,
  openNavDrawer, closeNavDrawer, openAndTriggerNavGuide, clearNavHighlight, clearNavGuideContent,
  triggerNavigationGuide, updateNavGuideInfo, highlightNavStep, goToNavStep,
  prevNavStep, currNavStep, nextNavStep, onNavKeyDown
} = useNavGuide({
  getMap: () => map,
  ensureMapPanes,
  routeDataRef: currentRouteData,
  getRouteCoords: () => getRouteCoords(),
  selectedNetworkId,
  routeDataManageApiBase
})

// 路线渲染：图层绘制、清理、显隐与聚焦由 useRouteRendering 维护
const {
  getRouteCoords, renderRouteArrows, updateRouteVisibility,
  clearSingleRouteLayers, clearMultiRoutes,
  renderRouteResult, renderMultiRoutesResult, focusRoute
} = useRouteRendering({
  getMap: () => map,
  chkShowRoute,
  startLng,
  startLat,
  endLng,
  endLat,
  currentRouteData,
  ensureMapPanes,
  triggerNavigationGuide,
  clearNavHighlight,
  clearNavGuideContent,
  isNavDrawerOpen,
  isPlanning,
  resStatus,
  resStatusColor,
  resDistance,
  resNodes,
  resMultiCount,
  resMultiExtremes,
  multiRouteListItems,
  selectedRouteIdx,
  ROUTE_PALETTE
})

// 地图选点：标注同步、单点拾取与连续多点拾取由 useMapPicking 维护
const {
  updateMarkers, togglePickMode, resetPickingMode, switchParadigm,
  toggleContinuousPicking, stopContinuousPicking,
  removeDestPoint, clearDestPoints, removeOrigPoint, clearOrigPoints, handleMapClick
} = useMapPicking({
  getMap: () => map,
  startLng,
  startLat,
  endLng,
  endLat,
  pickingMode,
  isContinuousPicking,
  multiDestPoints,
  multiOrigPoints,
  currentParadigm,
  ROUTE_PALETTE,
  isPointInCurrentBoundary,
  showBoundaryWarningPopup,
  clearMultiRoutes,
  showResultCard,
  resetRoute
})

// 路网管理：弹窗开关、路网 CRUD、SHP 上传与区划列表由 useNetworkManage 维护
const {
  openManageModal, openXzqFromManage, openUploadModal, openUploadFromManage,
  switchUploadMode, handleShpFilesChange, submitShpUpload,
  saveNetworkName, recompileNetwork, deleteNetwork,
  initXzqLevels, switchXzqLevel, loadXzqList, onSelectXzqItem
} = useNetworkManage({
  getMap: () => map,
  networksList,
  editableNetworks,
  selectedLevelFilter,
  showManageModal,
  manageLevelFilter,
  showXzqModal,
  xzqLevels,
  currentLevel,
  xzqFields,
  xzqList,
  xzqSearchKeyword,
  xzqListLoading,
  isXzqLoadingMore,
  selectedXzqItem,
  xzqPage,
  xzqPageSize,
  xzqTotal,
  xzqHasMore,
  xzqMsg,
  showUploadModal,
  uploadMode,
  uploadNetId,
  uploadNetName,
  uploadEncoding,
  isUploadingShp,
  uploadSubmitText,
  uploadMsg,
  shpFilesSummary,
  getXzqItemFullName,
  getNetworkLevel,
  getExistingXzqIdSet,
  getExistingXzqNameSet,
  fetchRoadNetworks,
  flyMapToBounds,
  getXzqHighlightLayer: () => xzqHighlightLayer,
  setXzqHighlightLayer: (layer) => { xzqHighlightLayer = layer },
  pgrbApiBase,
  routeDataManageApiBase,
  xzqApiBase
})

// A* 动画演进：状态与逻辑由 useRouteAnimation 维护
const {
  showAnimBar, animStepIndex, animTotalSteps, isAnimRunning, isAnimPaused,
  animSpeedMs, animBadgeText, animBadgeClass, animNodeInfoText, isAnalyzing,
  initAnimationLayers, destroyAnimationLayers, clearAnimateLayers, handleAnimateRoute, startAnimation,
  jumpFirstAnimStep, prevAnimStep, nextAnimStep, jumpLastAnimStep,
  replayAnimation, togglePlayPauseAnim, onAnimSpeedInput, onAnimSpeedChange
} = useRouteAnimation({
  getMap: () => map,
  currentParadigm,
  selectedNetworkId,
  startLng, startLat, endLng, endLat,
  showResultCard, resStatus, resStatusColor, resDistance, resNodes,
  isPointInCurrentBoundary,
  showBoundaryWarningPopup,
  clearSingleRouteLayers,
  clearMultiRoutes,
  clearNavHighlight,
  clearNavGuideContent,
  closeNavDrawer,
  pgrbApiBase
})

// 路径规划编排：1:1 / 1:N / N:1 三种范式的请求与状态推进由 useRoutePlan 维护
const { planRoute } = useRoutePlan({
  pgrbApiBase,
  selectedNetworkId,
  currentParadigm,
  startLng, startLat, endLng, endLat,
  multiDestPoints, multiOrigPoints,
  showResultCard, resStatus, resStatusColor, resDistance, resNodes, isPlanning,
  currentRouteData, currentNavGuideCache,
  isPointInCurrentBoundary, showBoundaryWarningPopup,
  resetPickingMode, stopContinuousPicking,
  clearSingleRouteLayers, clearMultiRoutes, renderMultiRoutesResult, renderRouteResult,
  clearAnimateLayers, clearNavHighlight, clearNavGuideContent, closeNavDrawer
})

onMounted(() => {
  const targetBounds = L.latLngBounds(
    [26.04, 97.34],
    [34.16, 108.55]
  )
  const safeBounds = targetBounds.pad(0.3)

  // 共享实例：实例、宿主 div、相机快照都由 adapter / scope 持有，本页只拿代理壳
  rawMap = mapAdapter.acquire(mapContainer.value, {
    initialView: { center: [30.632, 104.114], zoom: 17 },
    options: {
      minZoom: 6,
      maxZoom: 18,
      maxBounds: safeBounds,
      maxBoundsViscosity: 1.0,
      zoomControl: true,
      attributionControl: false,
      preferCanvas: false
    }
  }).map
  map = mapScope.wrap(rawMap)

  mapInstance.value = map
  ensureMapPanes()

  // 1. 天地图底图（统一走动态令牌刷新逻辑）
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

  // A* 动画专用 Canvas 渲染器与独立图层组
  initAnimationLayers()

  // 2. WMTS 背景瓦片
  const wmtsTileUrl = `${apiBaseUrl || 'http://localhost:8080'}/geoserver/gwc/service/wmts?` +
    'Request=GetTile&Service=WMTS&Version=1.0.0' +
    '&LAYER=basemap:sc_road&STYLE=&Format=image%2Fpng' +
    '&TILEMATRIXSET=EPSG%3A900913&TILEMATRIX=EPSG%3A900913%3A{z}' +
    '&TILEROW={y}&TILECOL={x}'

  wmtsRoadLayer = L.tileLayer(wmtsTileUrl, {
    minZoom: 1,
    maxZoom: 18,
    opacity: 0.85,
    zIndex: 300
  })

  if (chkShowRoads.value) {
    wmtsRoadLayer.addTo(map)
  }

  updateZoomDisplay()
  map.on('zoom zoomend move', updateZoomDisplay)
  map.on('click', handleMapClick)
  map.on('zoomend', () => {
    if (getRouteCoords() && getRouteCoords().length > 1) {
      renderRouteArrows(getRouteCoords(), map)
    }
  })

  applySharedPoints()
  fetchRoadNetworks()
  window.addEventListener('keydown', onNavKeyDown)
})

function sendPointsToPgRouting() {
  publishRoutePointsForEngine('pgrouting', {
    startLng: startLng.value,
    startLat: startLat.value,
    endLng: endLng.value,
    endLat: endLat.value
  })
  router.replace({ path: '/algo/routing', query: { tab: 'pgrouting' } })
}

function applySharedPoints() {
  const incoming = consumeRoutePointsForEngine('astar')
  if (!incoming) return
  if (incoming.startLng !== '') startLng.value = incoming.startLng
  if (incoming.startLat !== '') startLat.value = incoming.startLat
  if (incoming.endLng !== '') endLng.value = incoming.endLng
  if (incoming.endLat !== '') endLat.value = incoming.endLat
  if (currentParadigm.value !== '1_to_1') {
    switchParadigm('1_to_1')
  }
  updateMarkers()
}

onActivated(() => {
  // 切回本 tab：把共享实例的宿主 div 换挂回本页，并恢复本页相机与图层
  mapAdapter.attach(mapContainer.value)
  mapAdapter.resize()
  mapScope.show()
  if (map && baseMapGroup) {
    if (chkShowBaseMap.value && !map.hasLayer(baseMapGroup)) {
      baseMapGroup.addTo(map)
    } else if (!chkShowBaseMap.value && map.hasLayer(baseMapGroup)) {
      map.removeLayer(baseMapGroup)
    }
  }
  updateZoomDisplay()
  applySharedPoints()
})

onDeactivated(() => {
  // 离开本 tab：相机快照 + 本页图层整组摘除，实例留给下一个 tab
  mapScope.hide()
  mapAdapter.detach(mapContainer.value)
})

onUnmounted(() => {
  clearAnimateLayers()
  destroyAnimationLayers()
  clearBuildTimers()
  window.removeEventListener('keydown', onNavKeyDown)
  clearNavHighlight()
  mapAdapter.release()
  map = null
  rawMap = null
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
  width: 100%;
  height: 100%;
  background-color: #041311;
}

.picking-cursor {
  cursor: crosshair !important;
}

/* 面板 / 抽屉 / 结果卡片 / 动画控制栏 / 三个路网弹窗样式均已迁至 components/routing/ */

.routing-bottom-left {
  position: absolute;
  bottom: 20px;
  left: 20px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
}

.routing-dock-tools {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px;
  border-radius: 10px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.22);
  box-shadow: 0 8px 24px rgba(0, 10, 9, 0.45);
}

@media (max-width: 768px) {
  .routing-bottom-left {
    left: 12px;
    top: 62px;
    bottom: auto;
  }
}
</style>

<style>
/* 全局覆盖 Leaflet 3D 模型透明交互热区、悬浮编号标签与 Popup 样式 */
.pin-3d-hit-target {
  background: transparent;
  border: none;
  cursor: grab;
}

.pin-3d-hit-target:active {
  cursor: grabbing;
}

.pin-3d-hit-area {
  display: block;
  width: 100%;
  height: 100%;
}

.pin-3d-multi-hit {
  background: transparent;
  border: none;
}

.pin-3d-multi-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.pin-3d-floating-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 18px;
  padding: 0 5px;
  margin-top: -12px;
  border-radius: 4px;
  background: rgba(6, 24, 23, 0.92);
  border: 1px solid var(--pin-accent, #5ece90);
  color: #edf7f3;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.02em;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(0, 10, 9, 0.6);
  pointer-events: none;
}

.leaflet-popup.boundary-warning-popup {
  margin-bottom: 6px;
}

.leaflet-popup.boundary-warning-popup .leaflet-popup-content-wrapper {
  background: rgba(6, 24, 23, 0.95);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(248, 113, 113, 0.45);
  box-shadow: 0 10px 25px -5px rgba(239, 68, 68, 0.3), 0 8px 14px -6px rgba(0, 10, 9, 0.65);
  border-radius: 30px;
  padding: 0;
  overflow: hidden;
}

.leaflet-popup.boundary-warning-popup .leaflet-popup-content {
  margin: 6px 14px 6px 10px;
  line-height: 1.4;
}

.leaflet-popup.boundary-warning-popup .leaflet-popup-tip-container {
  width: 18px;
  height: 10px;
  margin-left: -9px;
  overflow: visible;
}

.leaflet-popup.boundary-warning-popup .leaflet-popup-tip {
  background: rgba(6, 24, 23, 0.95);
  border-right: 1px solid rgba(248, 113, 113, 0.45);
  border-bottom: 1px solid rgba(248, 113, 113, 0.45);
  box-shadow: none;
  width: 8px;
  height: 8px;
  padding: 0;
  margin: -4px auto 0;
  transform: rotate(45deg);
}

.route-interactive-line,
path.route-interactive-line,
.leaflet-interactive {
  cursor: pointer !important;
  pointer-events: auto !important;
  outline: none !important;
  -webkit-tap-highlight-color: transparent !important;
}

.route-interactive-line:focus,
path.route-interactive-line:focus,
.leaflet-interactive:focus {
  outline: none !important;
}

/* 当前步骤光流动画与高亮样式 */
@keyframes navFlowPulse {
  from {
    stroke-dashoffset: 26;
  }

  to {
    stroke-dashoffset: 0;
  }
}

.nav-step-flow-pulse {
  animation: navFlowPulse 0.85s linear infinite !important;
}

/* 转向决策点动态雷达波信标 */
.nav-pulse-beacon-container {
  background: transparent !important;
  border: none !important;
}

.nav-pulse-beacon {
  position: relative;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-pulse-ripple {
  position: absolute;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: rgba(245, 158, 11, 0.45);
  animation: navPulseRippleAnim 1.6s ease-out infinite;
  pointer-events: none;
}

.nav-pulse-dot {
  position: relative;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: radial-gradient(circle, #fef08a 0%, #f59e0b 60%, #d97706 100%);
  border: 2.5px solid #ffffff;
  box-shadow: 0 0 12px rgba(245, 158, 11, 0.95), 0 2px 6px rgba(0, 0, 0, 0.65);
  pointer-events: none;
}

@keyframes navPulseRippleAnim {
  0% {
    transform: scale(0.45);
    opacity: 1;
  }

  100% {
    transform: scale(1.9);
    opacity: 0;
  }
}

/* 动画分析专用操作按钮 */
.btn-animate-action {
  width: 100%;
  background: linear-gradient(135deg, #d97706 0%, #f59e0b 100%);
  border: 1px solid #fbbf24;
  color: #ffffff;
  font-weight: 700;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.45);
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.btn-animate-action:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(245, 158, 11, 0.7);
  background: linear-gradient(135deg, #b45309 0%, #d97706 100%);
}

.btn-animate-action:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
  background: linear-gradient(135deg, #475569 0%, #64748b 100%);
  border-color: #64748b;
  color: #94a3b8;
}
/* 动画控制栏样式已随组件迁出：见 components/routing/HeapAnimPlayer.vue */

:deep(.leaflet-overlay-pane canvas) {
  will-change: transform;
  pointer-events: none;
}
</style>
