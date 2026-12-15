<template>
  <div class="maplibre-container">
    <!-- 纯净全屏地图容器 -->
    <div id="map" ref="mapContainerRef"></div>

    <!-- 左上角独立 Zoom 缩放状态显示 -->
    <div id="zoomIndicator" class="zoom-badge-topleft">
      <span class="zoom-label">ZOOM</span>
      <span id="zoomValue" class="zoom-num">{{ zoomText }}</span>
    </div>

    <!-- OSM 瓦片查询：按钮 + 状态提示 + 右下角坐标胶囊 -->
    <button type="button" class="osm-tile-query-btn" :class="{ active: tileQueryEnabled }"
      :title="tileQueryEnabled ? '瓦片查询已开启（点击地图查询，再次点击关闭）' : '点击开启瓦片查询'"
      @click="toggleTileQuery">
      <svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none"
        stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <line x1="3" y1="9" x2="21" y2="9"></line>
        <line x1="3" y1="15" x2="21" y2="15"></line>
        <line x1="9" y1="3" x2="9" y2="21"></line>
        <line x1="15" y1="3" x2="15" y2="21"></line>
      </svg>
      <span>瓦片查询</span>
      <span class="osm-status-dot"></span>
    </button>
    <div class="osm-query-hint" v-show="tileQueryEnabled">{{ tileQueryHint }}</div>
    <div class="osm-coord-pill" v-html="coordText"></div>

    <!-- 悬浮动画演进控制栏 -->
    <div id="animateCtrlBar" class="animate-ctrl-bar" :style="{ display: animUi.visible ? 'flex' : 'none' }">
      <div class="anim-bar-header">
        <div class="anim-bar-title-group">
          <span class="anim-title">A* 堆动画演进</span>
          <span id="animStateBadge" class="anim-badge" :class="animUi.badgeCls">{{ animUi.badgeText }}</span>
        </div>
        <div class="anim-bar-stats">
          <span>步骤: <b id="animStepCur" style="color:#fbbf24;">{{ animUi.stepCur }}</b> / <span id="animStepTotal">{{ animUi.stepTotal }}</span></span>
          <span class="anim-stat-sep">|</span>
          <span>节点: <span id="animNodeInfo" style="color:#5ece90; font-family:'JetBrains Mono', ui-monospace, monospace;">{{ animUi.nodeInfoText }}</span></span>
          <button type="button" id="btnCloseAnimBar" class="anim-close-btn" title="关闭动画" @click="closeAnimBar">&times;</button>
        </div>
      </div>
      <div class="anim-progress-track">
        <div id="animProgressBar" class="anim-progress-fill" :style="{ width: animUi.progress + '%' }"></div>
      </div>
      <div class="anim-bar-body">
        <div class="anim-ctrl-group">
          <button type="button" id="btnAnimFirst" class="anim-ctrl-btn" title="跳转到第1步" @click="firstStep">第一步</button>
          <button type="button" id="btnAnimPrev" class="anim-ctrl-btn" title="上一步" @click="prevAnim">上一步</button>
          <button type="button" id="btnAnimPlayPause" class="anim-ctrl-btn" title="暂停/播放" @click="togglePlay">{{ animUi.playLabel }}</button>
          <button type="button" id="btnAnimNext" class="anim-ctrl-btn" title="下一步" @click="nextAnim">下一步</button>
          <button type="button" id="btnAnimLast" class="anim-ctrl-btn" title="跳转到最后一步" @click="lastStep">最后一步</button>
          <button type="button" id="btnAnimReplay" class="anim-ctrl-btn" title="从头重播" @click="replay">重播</button>
          <button type="button" id="btnAnimStop" class="anim-ctrl-btn btn-anim-stop" title="清除动画" @click="stopAnim">清除</button>
        </div>
        <div class="anim-speed-group">
          <span>速度:</span>
          <input type="range" id="animSpeedRange" min="0" max="150" step="5" :value="animUi.speedMs" @input="onSpeedInput">
          <span id="animSpeedVal" class="anim-speed-badge">{{ animUi.speedMs }}ms</span>
        </div>
        <div class="anim-legend-group">
          <span class="legend-item"><span class="legend-red-dot"></span> 当前出堆</span>
          <span class="legend-item"><span class="legend-blue-dot"></span> 已出堆顶点</span>
          <span class="legend-item"><span class="legend-green-line"></span> 已出堆绿边</span>
          <span class="legend-item"><span class="legend-gold-line"></span> 待拓展金边</span>
          <span class="legend-item"><span class="legend-cyan-line"></span> 最优路径</span>
        </div>
      </div>
    </div>

    <!-- 左侧浮动智能导航指引抽屉面板：步骤卡与按钮态由组件渲染 -->
    <NavDrawer :ui="navUi"
      @close="closeDrawer"
      @prev="prevStep"
      @curr="currStep"
      @next="nextStep"
      @go-step="goStep"
      @fit="fitRoute" />

    <!-- 路径规划控制面板：模式/选点/坐标/多点集合与结果卡由组件渲染，事件逐层回抛 -->
    <RoutePlanPanel
      :visible="routePanelVisible"
      :ui="routeUi"
      :network-ui="networkUi"
      :result-ui="routeResultUi"
      :anim-ui="animUi"
      :route-levels="routeLevels"
      v-model:selected-network-id="selectedNetworkId"
      :has-start="routeHasStart"
      :has-end="routeHasEnd"
      :start-text="routeStartText"
      :end-text="routeEndText"
      :show-single-start="routeShowSingleStart"
      :show-single-end="routeShowSingleEnd"
      :show-multi-orig="routeShowMultiOrig"
      :show-multi-dest="routeShowMultiDest"
      :plan-label="routePlanLabel"
      :route-visible="routeVisible"
      :pick-label="routePickLabel"
      :continuous-label="routeContinuousLabel"
      @close="closeRoutePanel"
      @select-level="selectLevel"
      @open-manage="openManage"
      @select-paradigm="selectRouteParadigm"
      @toggle-pick="toggleRoutePick"
      @swap-waypoints="swapWaypoints"
      @coord-input="onCoordInput"
      @clear-coords="clearRouteCoords"
      @toggle-continuous="toggleRouteContinuous"
      @clear-origs="clearRouteOrigs"
      @clear-dests="clearRouteDests"
      @remove-orig="removeRouteOrig"
      @remove-dest="removeRouteDest"
      @plan="planRoute"
      @animate="startAnimation"
      @reset="resetRoute"
      @route-visible-change="onRouteVisibleChange"
      @open-nav="openDrawer"
      @focus-route="focusRouteResult" />

    <!-- ==================== fungis 浮动弹出控制面板集合 (统一网格与暗黑玻璃态) ==================== -->
    <!-- 1. 点击查询面板 -->
    <ClickInfoPanel :panel-style="panelStyle" v-model:enabled="clickInfoEnabled"
      :info="clickInfo" @close="closePanel" />

    <!-- 2. 坐标定位面板 -->
    <LocatePanel :panel-style="panelStyle" :form="locateForm" :view="locateView"
      @close="closePanel" @clear="clearLocateForm" @do-locate="doLocate" />

    <!-- 3. 定位结果表格面板 -->
    <LocationTablePanel :panel-style="panelStyle" :records="locationList" @close="closePanel"
      @toggle="toggleLocationVisible" @focus="focusLocation" @remove="removeLocation"
      @clear-all="clearAllLocations" />

    <!-- 4. SHP 矢量数据面板 -->
    <VectorUploadPanel :panel-style="panelStyle" panel-id="panelShpPanel" icon="shp"
      title="SHP 矢量图层管理" drop-box-id="shpDropBox" list-id="shpLayerList"
      file-btn-id="btnTriggerShpFile" folder-btn-id="btnTriggerShpFolder" clear-btn-id="btnClearAllShp"
      file-btn-text="选择 .shp / .zip" hint-text="或将 .shp / .dbf / .zip 文件或文件夹拖拽至此处"
      :layers="shpLayers" :dragging="shpDragging" @close="closePanel"
      @trigger-file="triggerShpFile" @trigger-folder="triggerShpFolder"
      @drag-over="onShpDragOver" @drag-leave="onShpDragLeave" @drop="onShpDrop"
      @toggle="setVectorLayerVisible" @focus="focusVectorLayer" @remove="removeVectorLayer"
      @label="setVectorLayerLabel" @clear="clearVectorLayers('shp')" />

    <!-- 5. JSON / GeoJSON 数据面板 -->
    <VectorUploadPanel :panel-style="panelStyle" panel-id="panelJsonPanel" icon="json"
      title="JSON / GeoJSON 图层管理" drop-box-id="jsonDropBox" list-id="jsonLayerList"
      file-btn-id="btnTriggerJsonFile" folder-btn-id="btnTriggerJsonFolder" clear-btn-id="btnClearAllJson"
      file-btn-text="选择 .json / .geojson" hint-text="或将 GeoJSON/JSON 文件或文件夹拖拽至此处"
      :layers="jsonLayers" :dragging="jsonDragging" @close="closePanel"
      @trigger-file="triggerJsonFile" @trigger-folder="triggerJsonFolder"
      @drag-over="onJsonDragOver" @drag-leave="onJsonDragLeave" @drop="onJsonDrop"
      @toggle="setVectorLayerVisible" @focus="focusVectorLayer" @remove="removeVectorLayer"
      @label="setVectorLayerLabel" @clear="clearVectorLayers('json')" />

    <!-- 6. 空间几何量算面板 -->
    <MeasurePanel :panel-style="panelStyle" :active-tool="measureActiveTool" :tip="measureTip"
      @close="closePanel" @toggle="toggleMeasure" @clear="clearMeasure" />

    <!-- 7. 照片预览全屏浮层 -->
    <PhotoPreview :visible="photoPreviewVisible" :preview="photoPreview" @close="closePhotoPreview" />

    <!-- 隐藏的文件选择器 -->
    <input ref="photoFileInputEl" type="file" id="photoFileInputGeneral" style="display: none;"
      accept="image/*" multiple @change="onPhotoFileChange">
    <input ref="legacyShpFileInput" type="file" id="shpFileInput" style="display: none;"
      accept=".shp,.dbf,.prj,.shx,.cpg,.zip" multiple @change="onShpFileChange">
    <input ref="legacyShpFolderInput" type="file" id="shpFolderInputGeneral" style="display: none;"
      webkitdirectory directory multiple @change="onShpFileChange">
    <input ref="legacyJsonFileInput" type="file" id="jsonFileInput" style="display: none;"
      accept=".json,.geojson,.topojson" multiple @change="onJsonFileChange">
    <input ref="legacyJsonFolderInput" type="file" id="jsonFolderInputGeneral" style="display: none;"
      webkitdirectory directory multiple @change="onJsonFileChange">

    <!-- 底部浮动控件：底图控制条复用 OSM 4 套风格，其余入口与旗舰版一致 -->
    <MapBottomDock :active-panel-id="activePanelId" :location-count="locationList.length"
      :current-locating="currentLocating" :layer-visible="layerVisible" :roads-visible="roadsVisible"
      :route-panel-visible="routePanelVisible" :base-map-visible="baseMapVisible"
      :pbf-theme="osmTheme" :pbf-themes="osmThemes" @toggle-panel="togglePanel"
      @open-photo-picker="openPhotoPicker" @locate-current="locateCurrent"
      @toggle-layer="toggleLayerPanel" @close-layer="closeLayerPanel" @roads-change="onRoadsChange"
      @toggle-route-panel="toggleRoutePanel" @base-map-change="onBaseMapChange" @set-theme="switchOsmTheme" />

    <!-- 三个弹窗已抽为纯展示组件：状态来自 composables 快照，动作回抛页面处理 -->
    <NetworkManageModal :ui="manageUi" :levels="manageLevels" @close="closeManage"
      @select-level="selectManageLevel" @save="saveNetworkName" @recompile="recompileNetwork"
      @remove="removeNetwork" @open-upload="openShpUpload" @open-xzq="openXzq" />
    <XzqBuildModal :ui="xzqUi" :hint="xzqHint" :hint-end="xzqHintEnd" @close="closeXzq"
      @select-level="selectXzqLevel" @search="setXzqKeyword" @select-item="selectXzqItem"
      @scroll="onXzqScroll" @submit="submitXzqBuild" />
    <ShpUploadModal :ui="uploadUi" @close="closeShpUpload" @switch-mode="switchUploadMode"
      @files-change="onShpFilesChange" @form-change="setUploadForm" @submit="submitUploadShp" />
  </div>
</template>

<script setup>
/**
 * OSM + MapLibre GL 工作台
 *
 * 页面构成：
 *   1. 底图：四川省 OSM 切片（/tiles_osm_sichuan/{z}/{x}/{y}.pbf，z0-15），4 套风格可切换；
 *   2. 瓦片查询：点击地图高亮外包框并显示行列号与本地瓦片路径（移植自 0928 预览页）；
 *   3. 业务功能：与「矢量切片与路网旗舰版」共用同一批 composable / 纯展示组件，
 *      包含点击拾取、坐标定位、定位台账、SHP/JSON 图层、几何量算、照片 EXIF、
 *      PGRB 路径规划、路网管理、行政区建网、SHP 上传与 A* 堆动画。
 *
 * 与旗舰页的差异仅在底图与主题：旗舰页由 SMGI 样式表驱动（含 smgi:// 协议），
 * 本页由 osmStyle.js 生成样式，主题按钮切换的是 OSM 风格而非 SMGI 主题。
 */
import { ref, onMounted, onUnmounted } from 'vue'
import { getRouteShaderStyle, getPinShaderStyle } from '@/utils/mapConfig.js'
import { useFungisPanels } from '@/composables/maplibre/useFungisPanels.js'
import { useClickInfo } from '@/composables/maplibre/useClickInfo.js'
import { useLocateForm } from '@/composables/maplibre/useLocateForm.js'
import { useLocationTable } from '@/composables/maplibre/useLocationTable.js'
import { useCurrentLocation } from '@/composables/maplibre/useCurrentLocation.js'
import { useVectorLayers } from '@/composables/maplibre/useVectorLayers.js'
import { useLayerUpload } from '@/composables/maplibre/useLayerUpload.js'
import { useMeasure } from '@/composables/maplibre/useMeasure.js'
import { usePhotoLocator } from '@/composables/maplibre/usePhotoLocator.js'
import { useRoutePanel } from '@/composables/maplibre/useRoutePanel.js'
import { useRouteResult } from '@/composables/maplibre/useRouteResult.js'
import { useRouteNav } from '@/composables/maplibre/useRouteNav.js'
import { useRouteNetwork } from '@/composables/maplibre/useRouteNetwork.js'
import { useNetworkManage } from '@/composables/maplibre/useNetworkManage.js'
import { useXzqModal } from '@/composables/maplibre/useXzqModal.js'
import { useShpUpload } from '@/composables/maplibre/useShpUpload.js'
import { useOsmTileQuery } from '@/composables/maplibre/useOsmTileQuery.js'
import { createOSMStyle, OSM_THEME_OPTIONS } from '@/views/maplibre-osm/osmStyle.js'
import { STATIC_ASSET_ORIGIN } from '@/utils/map3d.js'
import MapBottomDock from '@/components/maplibre/MapBottomDock.vue'
import RoutePlanPanel from '@/components/maplibre/RoutePlanPanel.vue'
import NavDrawer from '@/components/maplibre/NavDrawer.vue'
import ClickInfoPanel from '@/components/maplibre/ClickInfoPanel.vue'
import LocatePanel from '@/components/maplibre/LocatePanel.vue'
import LocationTablePanel from '@/components/maplibre/LocationTablePanel.vue'
import VectorUploadPanel from '@/components/maplibre/VectorUploadPanel.vue'
import MeasurePanel from '@/components/maplibre/MeasurePanel.vue'
import PhotoPreview from '@/components/maplibre/PhotoPreview.vue'
import NetworkManageModal from '@/components/maplibre/NetworkManageModal.vue'
import XzqBuildModal from '@/components/maplibre/XzqBuildModal.vue'
import ShpUploadModal from '@/components/maplibre/ShpUploadModal.vue'

// OSM 切片源：本地开发走同源 vite proxy → nginx 8088（D:/OSM_SC_PBF/tiles_sichuan_1015），
// 云端沙盒直连远端静态源避免大量并发切片/字体经过本地代理引发 socket hang up，线上同源直出
const OSM_TILE_URL = `${STATIC_ASSET_ORIGIN}/tiles_osm_sichuan/{z}/{x}/{y}.pbf`
const OSM_GLYPHS_URL = `${STATIC_ASSET_ORIGIN}/toomap_fonts/{fontstack}/{range}.pbf`
const OSM_SOURCE_NAME = 'sichuan_osm'
const OSM_INITIAL_CENTER = [104.0668, 30.5728] // 成都
const OSM_INITIAL_ZOOM = 14

const mapContainerRef = ref(null)
let mapInstance = null
let resizeHandler = null
let resizeRaf = null
let middleMouseDownHandler = null
let mouseMoveHandler = null
let mouseUpHandler = null

// 路径规划面板：首次展开时才初始化 PgrbRouteManager
let routeManagerInited = false
let legacyBaseApiUrl = ''

const { activePanelId, togglePanel, closePanel, openPanel, panelStyle } = useFungisPanels()
const {
  enabled: clickInfoEnabled,
  info: clickInfo,
  bind: bindClickInfo
} = useClickInfo({
  getMap: () => mapInstance,
  onPicked: () => openPanel('#panelClickInfo')
})

// 坐标定位表单与定位台账
const {
  records: locationList,
  add: addLocation,
  toggleVisible: toggleLocationVisible,
  focus: focusLocation,
  remove: removeLocation,
  clearAll: clearAllLocations
} = useLocationTable({ getMap: () => mapInstance })
const {
  form: locateForm,
  view: locateView,
  doLocate,
  clearForm: clearLocateForm
} = useLocateForm({ onLocate: addLocation })
const {
  locating: currentLocating,
  locate: locateCurrent,
  dispose: disposeCurrentLocation
} = useCurrentLocation({ getMap: () => mapInstance })

// SHP / JSON 矢量图层
const {
  shpLayers,
  jsonLayers,
  add: addVectorLayer,
  remove: removeVectorLayer,
  clearAll: clearVectorLayers,
  setVisible: setVectorLayerVisible,
  focus: focusVectorLayer,
  setLabelField: setVectorLayerLabel,
  dispose: disposeVectorLayers
} = useVectorLayers({ getMap: () => mapInstance })

const legacyShpFileInput = ref(null)
const legacyShpFolderInput = ref(null)
const legacyJsonFileInput = ref(null)
const legacyJsonFolderInput = ref(null)

const {
  dragging: shpDragging,
  triggerFile: triggerShpFile,
  triggerFolder: triggerShpFolder,
  onFileChange: onShpFileChange,
  onDragOver: onShpDragOver,
  onDragLeave: onShpDragLeave,
  onDrop: onShpDrop
} = useLayerUpload({
  kind: 'shp',
  fileInput: legacyShpFileInput,
  folderInput: legacyShpFolderInput,
  onLoaded: (geojson, name) => addVectorLayer('shp', geojson, name)
})

const {
  dragging: jsonDragging,
  triggerFile: triggerJsonFile,
  triggerFolder: triggerJsonFolder,
  onFileChange: onJsonFileChange,
  onDragOver: onJsonDragOver,
  onDragLeave: onJsonDragLeave,
  onDrop: onJsonDrop
} = useLayerUpload({
  kind: 'json',
  fileInput: legacyJsonFileInput,
  folderInput: legacyJsonFolderInput,
  onLoaded: (geojson, name) => addVectorLayer('json', geojson, name)
})

// 空间几何量算
const {
  activeTool: measureActiveTool,
  tip: measureTip,
  bind: bindMeasure,
  toggle: toggleMeasure,
  clear: clearMeasure,
  stop: stopMeasure,
  dispose: disposeMeasure
} = useMeasure({ getMap: () => mapInstance })

// 照片 EXIF GPS 定位
const photoFileInputEl = ref(null)
const {
  previewVisible: photoPreviewVisible,
  preview: photoPreview,
  openPicker: openPhotoPicker,
  onFileChange: onPhotoFileChange,
  closePreview: closePhotoPreview,
  dispose: disposePhotoLocator
} = usePhotoLocator({ getMap: () => mapInstance, fileInput: photoFileInputEl })

// 路径规划面板
const {
  ui: routeUi,
  attach: attachRoutePanel,
  detach: detachRoutePanel,
  hasStart: routeHasStart,
  hasEnd: routeHasEnd,
  startText: routeStartText,
  endText: routeEndText,
  showSingleStart: routeShowSingleStart,
  showSingleEnd: routeShowSingleEnd,
  showMultiDest: routeShowMultiDest,
  showMultiOrig: routeShowMultiOrig,
  pickLabel: routePickLabel,
  continuousLabel: routeContinuousLabel,
  selectParadigm: selectRouteParadigm,
  togglePick: toggleRoutePick,
  toggleContinuous: toggleRouteContinuous,
  clearDests: clearRouteDests,
  clearOrigs: clearRouteOrigs,
  removeDest: removeRouteDest,
  removeOrig: removeRouteOrig,
  setCoord: setRouteCoord,
  clearCoords: clearRouteCoords,
  swapWaypoints
} = useRoutePanel()

function onCoordInput(key, event) {
  setRouteCoord(key, event.target.value)
}

// 规划结果卡
const {
  resultUi: routeResultUi,
  attach: attachRouteResult,
  detach: detachRouteResult,
  plan: planRoute,
  reset: resetRoute,
  focus: focusRouteResult,
  planLabel: routePlanLabel
} = useRouteResult()

// 导航抽屉 + A* 堆演进动画控制条 + 路线显隐
const {
  navUi,
  animUi,
  routeVisible,
  attach: attachRouteNav,
  detach: detachRouteNav,
  openDrawer,
  closeDrawer,
  fitRoute,
  prevStep,
  nextStep,
  currStep,
  goStep,
  startAnimation,
  closeAnimBar,
  togglePlay,
  firstStep,
  prevAnim,
  nextAnim,
  lastStep,
  replay,
  stopAnim,
  onSpeedInput,
  onRouteVisibleChange
} = useRouteNav()

// 路网级别胶囊 + 路网下拉 + 图层控制面板
const {
  networkUi,
  layerVisible,
  roadsVisible,
  routeLevels,
  selectedNetworkId,
  attach: attachRouteNetwork,
  detach: detachRouteNetwork,
  selectLevel,
  toggleLayerPanel,
  closeLayerPanel,
  onRoadsChange
} = useRouteNetwork()

// 路网管理弹窗
const {
  manageUi,
  manageLevels,
  attach: attachNetworkManage,
  detach: detachNetworkManage,
  openManage,
  closeManage,
  selectManageLevel,
  saveNetworkName,
  recompileNetwork,
  removeNetwork
} = useNetworkManage()

// 行政区建网弹窗
const {
  xzqUi,
  xzqHint,
  xzqHintEnd,
  attach: attachXzqModal,
  detach: detachXzqModal,
  openXzq,
  closeXzq,
  setXzqKeyword,
  selectXzqLevel,
  selectXzqItem,
  submitXzqBuild,
  onXzqScroll
} = useXzqModal()

// 上传 SHP 弹窗
const {
  uploadUi,
  attach: attachShpUpload,
  detach: detachShpUpload,
  openShpUpload,
  closeShpUpload,
  switchUploadMode,
  onShpFilesChange,
  setUploadForm,
  submitUploadShp
} = useShpUpload()

// OSM 底图风格（底图控制条主题按钮）与底图显隐
const osmTheme = ref('dark')
const osmThemes = OSM_THEME_OPTIONS
const baseMapVisible = ref(true)

// 俯仰/坐标胶囊
const coordText = ref('经度: -- | 纬度: -- | 层级: -- | 俯仰: --')

const routePanelVisible = ref(false)
const zoomText = ref('--')

// 瓦片查询：开关、提示与高亮图层由 composable 持有
const {
  enabled: tileQueryEnabled,
  hint: tileQueryHint,
  toggle: toggleTileQuery,
  bind: bindOsmTileQuery,
  onStyleLoaded: onOsmStyleLoaded,
  dispose: disposeOsmTileQuery
} = useOsmTileQuery({
  getMap: () => mapInstance,
  tilePrefix: 'tiles_osm_sichuan',
  maxDataZoom: 15
})

// 底图显隐：真值仍由 WmtsRoadManager 持有（白名单机制同样适用于 OSM 图层）
function onBaseMapChange(event) {
  if (!event || !event.target) return
  baseMapVisible.value = !!event.target.checked
  if (window.WmtsRoadManager && typeof window.WmtsRoadManager.setBaseMapVisible === 'function') {
    window.WmtsRoadManager.setBaseMapVisible(baseMapVisible.value)
  }
}

function buildOsmStyle(themeKey) {
  return createOSMStyle(themeKey, {
    tileUrl: OSM_TILE_URL,
    glyphsUrl: OSM_GLYPHS_URL,
    sourceName: OSM_SOURCE_NAME
  })
}

// 切换 OSM 风格：setStyle 后恢复 WMTS 图层、PGRB 业务图层与瓦片查询高亮
function switchOsmTheme(theme) {
  if (!theme || !mapInstance || osmTheme.value === theme) return
  osmTheme.value = theme
  const targetMap = mapInstance
  targetMap.setStyle(buildOsmStyle(theme))
  targetMap.once('style.load', () => {
    addAllDecodedImagesToMap(targetMap)
    if (window.WmtsRoadManager) {
      try {
        window.WmtsRoadManager.ensureLayer()
        if (typeof window.WmtsRoadManager.applyBaseMapVisibility === 'function') {
          window.WmtsRoadManager.applyBaseMapVisibility()
        }
      } catch (e) {}
    }
    if (window.PgrbRouteManager && window.PgrbRouteManager.isInitialized) {
      try {
        window.PgrbRouteManager.registerArrowIcon()
        window.PgrbRouteManager.setupAppSourcesAndLayers()
        window.PgrbRouteManager.restoreActiveVisuals()
      } catch (e) {}
    }
    onOsmStyleLoaded()
  })
}

// 右下角坐标胶囊：与参考页一致，展示经纬度、层级与俯仰
function bindCoordPill(targetMap) {
  const update = () => {
    const center = targetMap.getCenter()
    coordText.value = `经度: <b>${center.lng.toFixed(4)}</b> | 纬度: <b>${center.lat.toFixed(4)}</b>`
      + ` | 层级: <b>${targetMap.getZoom().toFixed(1)}</b> | 俯仰: <b>${targetMap.getPitch().toFixed(0)}°</b>`
  }
  targetMap.on('move', update)
  targetMap.on('zoom', update)
  update()
}

// 量算进行中优先退出量算，否则收起当前面板
function onGlobalKeydown(e) {
  if (e.key !== 'Escape') return
  if (measureActiveTool.value) {
    stopMeasure()
    return
  }
  closePanel()
}

// 路径规划面板首次展开时懒初始化管理器
function toggleRoutePanel() {
  if (!routeManagerInited) {
    routeManagerInited = true
    if (window.PgrbRouteManager && mapInstance) {
      try {
        window.PgrbRouteManager.init(mapInstance, {
          geoserverUrl: legacyBaseApiUrl,
          apiBaseUrl: legacyBaseApiUrl
        })
        getRouteShaderStyle().then((style) => {
          if (window.PgrbRouteManager && typeof window.PgrbRouteManager.setRouteShaderStyle === 'function') {
            window.PgrbRouteManager.setRouteShaderStyle(style)
          }
        })
        getPinShaderStyle().then((style) => {
          if (window.PgrbRouteManager && typeof window.PgrbRouteManager.setPinShaderStyle === 'function') {
            window.PgrbRouteManager.setPinShaderStyle(style)
          }
        })
        attachRoutePanel()
        attachRouteResult()
        attachRouteNav()
      } catch (err) {
        // 管理器初始化失败（如样式尚未就绪）不应阻断面板展开，避免首点无响应
        console.warn('[MapLibreOSM] PgrbRouteManager 初始化失败:', err)
      }
    }
    routePanelVisible.value = true
    return
  }
  routePanelVisible.value = !routePanelVisible.value
}

function closeRoutePanel() {
  routePanelVisible.value = false
}

// 资源按需动态加载器
const loadCss = (href) => {
  return new Promise((resolve) => {
    if (document.querySelector(`link[href="${href}"]`)) {
      return resolve()
    }
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.onload = resolve
    link.onerror = resolve
    document.head.appendChild(link)
  })
}

const loadScript = (src) => {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      return resolve()
    }
    const script = document.createElement('script')
    script.src = src
    script.async = false
    script.onload = () => resolve()
    script.onerror = (e) => reject(new Error(`加载脚本失败: ${src}`))
    document.head.appendChild(script)
  })
}

// 预加载所有雪碧图 SVG 图标 (通过 Canvas 转为 ImageData 栅格像素，规避 MapLibre 不支持直接使用 SVG DOM 报错)
const decodedImagesMap = new Map()

function preloadAllIcons() {
  if (!window.SPRITE_ICONS || !Array.isArray(window.SPRITE_ICONS.data)) {
    return Promise.resolve()
  }
  const promises = window.SPRITE_ICONS.data.map(item => {
    if (!item.name || !item.content) return null
    return new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width || 32
          const height = img.naturalHeight || img.height || 32
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          const imageData = ctx.getImageData(0, 0, width, height)
          decodedImagesMap.set(item.name, imageData)
        } catch (e) {
          decodedImagesMap.set(item.name, img)
        }
        resolve()
      }
      img.onerror = () => resolve()
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(item.content)
    })
  }).filter(Boolean)

  return Promise.all(promises)
}

function addAllDecodedImagesToMap(targetMap) {
  if (!targetMap) return
  decodedImagesMap.forEach((img, name) => {
    if (!targetMap.hasImage(name)) {
      try {
        targetMap.addImage(name, img, { pixelRatio: 2 })
      } catch (e) { }
    }
  })
}

onMounted(async () => {
  try {
    // 1. 注入 CSS 样式表（OSM 瓦片查询浮层样式单独一份，类名 osm- 前缀）
    await Promise.all([
      loadCss('/Public/lib/maplibre-gl/maplibre-gl.css'),
      loadCss('/Public/lib/maplibre-gl/pgrb_route_ui.css'),
      loadCss('/Public/lib/maplibre-gl/fungis_maplibre_tools.css'),
      loadCss('/Public/lib/maplibre-gl/osm_tile_query.css')
    ])

    // 2. 依次按依赖顺序加载 JS 库（OSM 底图不需要 smgi_styles.js）
    const scriptList = [
      '/Public/js/proj4.js',
      '/Public/js/coordTransUtills.js',
      '/Public/js/shp.min.js',
      '/Public/js/turf.min.js',
      '/Public/js/exif.js',
      '/Public/js/boundary_route_decode.js',
      '/Public/lib/maplibre-gl/maplibre-gl.js',
      '/Public/lib/maplibre-gl/sprite_icons.js',
      '/Public/js/mlgl_shader.js',
      '/Public/js/pgrb_route_manager.js'
    ]

    for (const src of scriptList) {
      await loadScript(src)
    }

    // 3. 地图初始化配置
    const isHttps = window.location.protocol === 'https:'
    const currentHost = window.location.hostname || 'localhost'

    window.addAllDecodedImagesToMap = addAllDecodedImagesToMap

    await preloadAllIcons()

    const map = new window.maplibregl.Map({
      container: mapContainerRef.value || 'map',
      style: buildOsmStyle(osmTheme.value),
      center: OSM_INITIAL_CENTER,
      zoom: OSM_INITIAL_ZOOM,
      bearing: -15,
      pitch: 50,
      minZoom: 3,
      maxZoom: 18,
      maxPitch: 85,
      antialias: true,
      refreshExpiredTiles: false,
      trackResize: false,
      dragRotate: true,
      // 字体统一走 /toomap_fonts 切片，中文不再依赖浏览器本地字形
      localIdeographFontFamily: false,
      attributionControl: false,
      transformRequest: (url) => {
        // MapLibre 4.x 在 Web Worker 内发起瓦片/字形请求，Worker 没有 document base，
        // 相对路径会直接抛 "Failed to parse URL"（表现为底色空白、无任何请求），故统一转绝对地址
        let target = url
        if (target && !/^[a-z][a-z0-9+.-]*:/i.test(target)) {
          try {
            target = new URL(target, window.location.href).toString()
          } catch (err) {
            // 保底沿用原地址
          }
        }
        // PGRB 管理器自带图层使用 'Open Sans Bold' 字体栈，统一改写到真实存在的字体切片，
        // 避免 404 造成路线标签文字不渲染
        if (target && target.includes('/toomap_fonts/')) {
          const tail = target.split('/toomap_fonts/')[1] || ''
          const range = tail.split('/').pop()
          let fontname = ''
          try {
            fontname = decodeURIComponent(tail.split('/')[0] || '')
          } catch (err) {
            fontname = tail.split('/')[0] || ''
          }
          if (range && fontname && fontname !== 'Noto Sans Regular') {
            return { url: `${STATIC_ASSET_ORIGIN}/toomap_fonts/Noto%20Sans%20Regular/${range}` }
          }
        }
        return { url: target }
      }
    })

    mapInstance = map

    // 瓦片/字形解析失败时不静默：线上缺 nginx location 时 SPA 会返回 index.html，
    // MapLibre 只在 worker 里报错，页面表现为“只有底色的空白地图”
    // 按错误文案去重，避免一次视野内几十块烂图刷屏
    const reportedErrors = new Set()
    map.on('error', (e) => {
      const msg = (e && e.error && e.error.message) || String((e && e.error) || e)
      if (reportedErrors.has(msg)) return
      reportedErrors.add(msg)
      console.warn('[MapLibreOSM] 地图错误:', msg, e && e.error)
    })

    // 坐标胶囊不依赖 style 加载，建图后立即绑定，保证层级/俯仰始终可用
    bindCoordPill(map)

    map.on('styleimagemissing', (e) => {
      const iconName = e.id
      const img = decodedImagesMap.get(iconName)
      if (img && !map.hasImage(iconName)) {
        try {
          map.addImage(iconName, img, { pixelRatio: 2 })
        } catch (err) { }
      }
    })

    map.addControl(new window.maplibregl.NavigationControl({ showCompass: true }), 'top-right')
    map.addControl(new window.maplibregl.FullscreenControl(), 'top-right')

    // 鼠标滚轮中键 3D 控制 (Bearing & Pitch)
    const canvas = map.getCanvas()
    let isMiddleMouseDown = false
    let startX = 0, startY = 0, startBearing = 0, startPitch = 0

    middleMouseDownHandler = (e) => {
      if (e.button === 1) {
        e.preventDefault()
        isMiddleMouseDown = true
        startX = e.clientX
        startY = e.clientY
        startBearing = map.getBearing()
        startPitch = map.getPitch()
        canvas.style.cursor = 'move'
      }
    }

    mouseMoveHandler = (e) => {
      if (!isMiddleMouseDown) return
      const deltaX = e.clientX - startX
      const deltaY = e.clientY - startY
      const bearing = startBearing + deltaX * 0.4
      const pitch = Math.min(85, Math.max(0, startPitch - deltaY * 0.4))
      map.setBearing(bearing)
      map.setPitch(pitch)
    }

    mouseUpHandler = (e) => {
      if (e.button === 1 && isMiddleMouseDown) {
        isMiddleMouseDown = false
        canvas.style.cursor = ''
      }
    }

    canvas.addEventListener('mousedown', middleMouseDownHandler)
    window.addEventListener('mousemove', mouseMoveHandler)
    window.addEventListener('mouseup', mouseUpHandler)

    // 响应 App.vue 侧边栏与窗口尺寸自适应
    resizeHandler = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf)
      resizeRaf = requestAnimationFrame(() => {
        if (map) {
          map.resize()
        }
      })
    }
    window.addEventListener('resize', resizeHandler)

    // 地图初次就绪：装配图标、WMTS 背景道路、业务面板桥接与瓦片查询
    map.once('load', () => {
      addAllDecodedImagesToMap(map)

      // 实时更新左上角 Zoom Level
      const updateZoomDisplay = () => {
        zoomText.value = map.getZoom().toFixed(1)
      }
      map.on('zoom', updateZoomDisplay)
      updateZoomDisplay()

      // 1. WMTS 背景道路切片与图层控制（默认关闭，不影响 OSM 底图）
      const baseApiUrl = isHttps ? '' : (currentHost === 'localhost' ? '' : `http://${currentHost}:8080`)
      legacyBaseApiUrl = baseApiUrl
      if (window.WmtsRoadManager) {
        window.WmtsRoadManager.init(map, { geoserverUrl: baseApiUrl, apiBaseUrl: baseApiUrl })
        baseMapVisible.value = window.WmtsRoadManager.baseMapVisible !== false
      }
      attachRouteNetwork()
      attachNetworkManage()
      attachXzqModal()
      attachShpUpload()

      // 2. 路径规划面板在首次展开时懒初始化

      // 地图实例就绪后挂接量算、点击拾取、瓦片查询与全局 Esc
      bindMeasure()
      bindClickInfo()
      bindOsmTileQuery()
      window.addEventListener('keydown', onGlobalKeydown)
    })
  } catch (error) {
    console.error('MapLibreOSM 初始化失败:', error)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  detachRoutePanel()
  detachRouteResult()
  detachRouteNav()
  detachRouteNetwork()
  detachNetworkManage()
  detachXzqModal()
  detachShpUpload()
  disposeCurrentLocation()
  disposeVectorLayers()
  disposeMeasure()
  disposePhotoLocator()
  disposeOsmTileQuery()
  if (resizeRaf) {
    cancelAnimationFrame(resizeRaf)
    resizeRaf = null
  }
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
    resizeHandler = null
  }
  if (mouseMoveHandler) {
    window.removeEventListener('mousemove', mouseMoveHandler)
    mouseMoveHandler = null
  }
  if (mouseUpHandler) {
    window.removeEventListener('mouseup', mouseUpHandler)
    mouseUpHandler = null
  }
  if (mapInstance) {
    try {
      const canvas = mapInstance.getCanvas()
      if (canvas && middleMouseDownHandler) {
        canvas.removeEventListener('mousedown', middleMouseDownHandler)
      }
      mapInstance.remove()
    } catch (e) {
      console.warn('MapLibre 实例清理异常:', e)
    }
    mapInstance = null
  }
})
</script>

<style scoped>
.maplibre-container {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background-color: #041311;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

#map {
  width: 100%;
  height: 100%;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #041311;
}
</style>
