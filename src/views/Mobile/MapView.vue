<template>
  <!-- 移动端专用地图页：全屏铺满，无侧边栏、无任何业务 UI（已同步 ShaderCity 动态水系 Shader 能力） -->
  <div ref="pageRef" class="mobile-map-page" :class="{ 'is-3d-mode': is3D, 'is-night-3d': is3D && isNight3D }">
    <div v-show="!is3D" ref="mapContainer" class="mobile-map"></div>

    <!-- 3D 地图容器（MapLibre GL）：与 Leaflet 容器互斥显示，实例常驻不销毁 -->
    <div v-show="is3D" ref="glContainer" class="mobile-map gl-map"></div>

    <!-- 3D 左上角水体 Shader 参数触发胶囊（默认折叠，不遮挡画布） -->
    <div v-if="is3D && !is3DLoading" class="water-panel-anchor">
      <button
        type="button"
        class="water-panel-trigger"
        :class="{ active: isWaterPanelOpen }"
        :title="isWaterPanelOpen ? '收起水体参数面板' : '展开水体着色器参数面板'"
        @click="isWaterPanelOpen = !isWaterPanelOpen"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M2 12c2.2-2.6 4.8-2.6 7 0s4.8 2.6 7 0 4-2.1 6-1" />
          <path d="M2 17c2.2-2.6 4.8-2.6 7 0s4.8 2.6 7 0 4-2.1 6-1" />
        </svg>
        <span>水体参数</span>
        <span class="water-status-dot" :class="riverTileStatus"></span>
      </button>

      <transition name="panel-drop">
        <aside v-show="isWaterPanelOpen" class="water-panel" aria-label="水系 Shader 参数面板">
          <div class="water-panel-header">
            <div class="water-panel-title-group">
              <span class="water-panel-title">清新动态水体</span>
              <span class="water-stage-tag">z≥14 · 实测流场</span>
            </div>
            <button
              type="button"
              class="water-panel-close"
              title="收起面板"
              aria-label="收起面板"
              @click="isWaterPanelOpen = false"
            >✕</button>
          </div>

          <div class="water-panel-body">
            <div class="water-service-row">
              <span class="water-status-dot" :class="riverTileStatus"></span>
              <span class="water-service-text">{{ riverTileStatusText }}</span>
            </div>

            <div class="water-switch-grid">
              <label class="water-check-item">
                <input v-model="shaderState.enabled" type="checkbox" @change="onWaterToggleChange" />
                <span>动态水体</span>
              </label>
              <label class="water-check-item">
                <input v-model="shaderState.paused" type="checkbox" @change="onPauseChange" />
                <span>暂停动画</span>
              </label>
              <label class="water-check-item" title="将所有河道流向整体反转 180°">
                <input v-model="shaderState.reverseFlow" type="checkbox" @change="onReverseFlowChange" />
                <span>流向反转</span>
              </label>
              <label class="water-check-item" title="叠加显示矫正后的中心线与流向箭头">
                <input v-model="shaderState.showFlowDebug" type="checkbox" @change="syncFlowDebugVisibility" />
                <span>中心线流向</span>
              </label>
              <label class="water-check-item" title="显示或隐藏当前视口动态水体瓦片网格">
                <input v-model="showTileBounds" type="checkbox" @change="onBoundsToggle" />
                <span>瓦片网格</span>
              </label>
              <button type="button" class="water-mini-btn" @click="resetRiverParams">恢复默认</button>
            </div>

            <div class="water-preset-row">
              <button
                v-for="item in presetOptions"
                :key="item.key"
                type="button"
                class="water-preset-btn"
                :class="{ active: shaderState.preset === item.key }"
                @click="selectWaterPreset(item.key)"
              >
                <span class="water-preset-dot" :style="{ background: item.color }"></span>
                <span>{{ item.label }}</span>
              </button>
            </div>

            <div class="water-sliders">
              <div class="water-slider-group">
                <div class="water-slider-head">
                  <span>水流速度</span>
                  <span class="water-slider-val">{{ shaderState.speed.toFixed(2) }}</span>
                </div>
                <input v-model.number="shaderState.speed" type="range" min="0.1" max="3.0" step="0.05" @input="triggerGlRepaint" />
              </div>

              <div class="water-slider-group">
                <div class="water-slider-head">
                  <span>波纹尺度</span>
                  <span class="water-slider-val">{{ shaderState.scale.toFixed(2) }}</span>
                </div>
                <input v-model.number="shaderState.scale" type="range" min="0.4" max="2.5" step="0.05" @input="triggerGlRepaint" />
              </div>

              <div class="water-slider-group">
                <div class="water-slider-head">
                  <span>波光高光</span>
                  <span class="water-slider-val">{{ shaderState.specular.toFixed(2) }}</span>
                </div>
                <input v-model.number="shaderState.specular" type="range" min="0.0" max="2.0" step="0.05" @input="triggerGlRepaint" />
              </div>

              <div class="water-slider-group">
                <div class="water-slider-head">
                  <span>流场强度</span>
                  <span class="water-slider-val">{{ shaderState.flowStrength.toFixed(2) }}</span>
                </div>
                <input v-model.number="shaderState.flowStrength" type="range" min="0.2" max="2.0" step="0.05" @input="triggerGlRepaint" />
              </div>
            </div>

            <div class="water-panel-footer">
              <span class="water-meta-text">water · {{ meshStatsText }}</span>
              <button type="button" class="water-fly-btn" @click="flyToJinjiang">定位锦江</button>
            </div>
          </div>
        </aside>
      </transition>
    </div>

    <!-- 3D 模式下显示当前缩放级别（右上角，圆形） -->
    <div v-if="is3D" class="zoom-badge" title="当前缩放级别">{{ zoomText }}</div>

    <!-- 3D 建筑三态渲染切换（原始统一高度 10m -> 真实高度白模 -> 楼层立面 Shader）：位于水系 Shader 开关正上方 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn building-shader-btn"
      :class="buildingModeMeta.modeClass"
      :disabled="isSavingBuilding"
      :title="'建筑渲染：' + buildingModeMeta.label + '（点击' + buildingModeMeta.nextHint + '）'"
      :aria-label="'建筑渲染：' + buildingModeMeta.label + '，点击' + buildingModeMeta.nextHint"
      :aria-pressed="buildingMode !== BUILDING_RENDER_MODES.UNIFORM"
      @click="cycleBuildingRenderMode"
    >
      <!-- 原始统一高度（10m）：等高平顶素模 -->
      <svg
        v-if="buildingMode === BUILDING_RENDER_MODES.UNIFORM"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M3 10h18" stroke-dasharray="2 2" />
        <rect x="4" y="10" width="7" height="10" rx="1" />
        <rect x="13" y="10" width="7" height="10" rx="1" />
      </svg>
      <!-- 真实高度白模：高低错落纯素体块 -->
      <svg
        v-else-if="buildingMode === BUILDING_RENDER_MODES.HEIGHT"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="4" width="9" height="17" rx="1" />
        <path d="M13 11h6a1 1 0 0 1 1 1v9h-7" />
      </svg>
      <!-- 楼层立面 Shader：带窗格分层纹理 -->
      <svg
        v-else
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="4" y="3" width="10" height="18" rx="1" />
        <path d="M14 9h5a1 1 0 0 1 1 1v11H14" />
        <path d="M7.5 7h3M7.5 11h3M7.5 15h3M17 13h1M17 17h1" />
      </svg>
    </button>

    <!-- 3D 水系动态 Shader 开关：位于道路流光开关正上方 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn river-shader-btn"
      :class="{ active: shaderState.enabled }"
      :disabled="isSavingBuilding"
      :title="shaderState.enabled ? '关闭水系动态着色器' : '开启水系动态着色器'"
      :aria-label="shaderState.enabled ? '关闭水系动态着色器' : '开启水系动态着色器'"
      :aria-pressed="shaderState.enabled"
      @click="toggleRiverShader"
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M2 8c2.2-2.4 4.8-2.4 7 0s4.8 2.4 7 0 4-1.9 6-1" />
        <path d="M2 13c2.2-2.4 4.8-2.4 7 0s4.8 2.4 7 0 4-1.9 6-1" />
        <path d="M2 18c2.2-2.4 4.8-2.4 7 0s4.8 2.4 7 0 4-1.9 6-1" />
      </svg>
    </button>

    <!-- 3D 道路流光开关：位于日夜切换按钮正上方 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn road-flow-btn"
      :class="{ active: isRoadFlowEnabled }"
      :disabled="isSavingBuilding"
      :title="isRoadFlowEnabled ? '关闭道路流光' : '开启道路流光'"
      :aria-label="isRoadFlowEnabled ? '关闭道路流光' : '开启道路流光'"
      :aria-pressed="isRoadFlowEnabled"
      @click="toggleRoadFlow"
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 19c2.5-6 5-9.5 8-14" />
        <path d="M12 19c2.5-6 5-9.5 8-14" />
        <path d="M8.5 18.5 10 15" />
        <path d="M11.6 11.5 13 8.5" />
        <circle cx="15.2" cy="5.2" r="1.4" fill="currentColor" stroke="none" />
      </svg>
    </button>

    <!-- 3D 日间 / 蓝调夜景切换：位于建筑编辑按钮正上方 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn theme-btn"
      :class="{ active: isNight3D }"
      :disabled="isSavingBuilding"
      :aria-label="isNight3D ? '切换到现代写实日间' : '切换到蓝调夜景'"
      :aria-pressed="isNight3D"
      @click="toggle3DTheme"
    >
      <!-- 蓝调夜景中显示太阳图标（点击切回日间） -->
      <svg
        v-if="isNight3D"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
      <!-- 日间模式中显示新月图标（点击进入蓝调夜景） -->
      <svg
        v-else
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    </button>

    <!-- 2D / 3D 切换：进入 3D 后按钮文字变为 2D -->
    <button
      type="button"
      class="mode-btn"
      :disabled="is3DLoading || isSavingBuilding"
      :aria-label="is3D ? '切换到 2D 地图' : '切换到 3D 地图'"
      @click="toggle3D"
    >{{ is3DLoading ? '···' : (is3D ? '2D' : '3D') }}</button>

    <!-- 建筑编辑开关：仅在启用后响应建筑点击 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn edit-btn"
      :class="{ active: isEditingBuilding }"
      :disabled="isSavingBuilding"
      :aria-label="isEditingBuilding ? '关闭建筑编辑' : '开启建筑编辑'"
      :aria-pressed="isEditingBuilding"
      @click="toggleBuildingEdit"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </svg>
    </button>

    <!-- 底图切换：矢量 <-> 影像（纯图标，无文字）；3D 模式只展示矢量要素，故隐藏 -->
    <button
      v-if="!is3D"
      type="button"
      class="layer-btn"
      :aria-label="isSatellite ? '切换到矢量底图A' : '切换到影像底图'"
      @click="toggleBaseLayer"
    >
      <!-- 卫星图标：代表影像底图 -->
      <svg v-if="!isSatellite" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 7 9 3 4.5 7.5l4 4" />
        <path d="M17 11l4 4-4.5 4.5-4-4" />
        <path d="M7.5 11.5l5 5L18 11l-5-5z" />
        <path d="M16 8l3-3" />
        <path d="M9 21a6 6 0 0 0-6-6" />
        <path d="M9 16a1 1 0 0 0-1-1" />
      </svg>
      <!-- 线条图标：代表矢量底图 -->
      <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 18.5 9 8l4 6.5 2.5-3.5 5 7.5" />
        <circle cx="9" cy="8" r="1.3" />
        <circle cx="15.5" cy="11" r="1.3" />
      </svg>
    </button>

    <!-- 定位按钮：获取设备当前位置并居中显示 -->
    <button
      type="button"
      class="locate-btn"
      :class="{ locating: isLocating }"
      aria-label="定位到当前位置"
      @click="locateToCurrentPosition"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.2v2.6M12 19.2v2.6M2.2 12h2.6M19.2 12h2.6" />
      </svg>
    </button>

    <!-- 定位失败 / 不支持时的轻提示 -->
    <div v-if="locateError" class="locate-tip">{{ locateError }}</div>

    <!-- 定位结果：坐标保留 6 位小数 -->
    <div v-if="locatedPoint && !is3D" class="coord-badge">
      <span class="coord-row">经度 {{ locatedPoint.lngText }}</span>
      <span class="coord-row">纬度 {{ locatedPoint.latText }}</span>
    </div>

    <!-- 3D 建筑编辑浮层：点选建筑后从底部弹出 -->
    <transition name="drawer-slide">
      <div v-if="is3D && isEditingBuilding && selectedBuilding" class="building-card">
        <div class="card-header">
          <div class="card-title">
            <span class="card-title-icon">🏢</span>
            <span>建筑高度与层数编辑</span>
          </div>
          <button
            type="button"
            class="close-card-btn"
            aria-label="关闭"
            :disabled="isSavingBuilding"
            @click="closeBuildingEdit"
          >✕</button>
        </div>

        <div class="card-body">
          <div class="info-row">
            <span class="info-label">建筑编号</span>
            <span class="info-val font-mono">{{ selectedBuilding.gid }}</span>
          </div>

          <div class="info-row">
            <span class="info-label">数据来源</span>
            <span class="badge" :class="selectedBuilding.height_src === 'edited' ? 'badge-edited' : 'badge-baked'">
              {{ selectedBuilding.height_src === 'edited' ? '用户已修改' : '原始预估' }}
            </span>
          </div>

          <div class="info-row">
            <span class="info-label">立面风格</span>
            <span class="info-val">{{ selectedBuildingStyleLabel }}</span>
          </div>

          <div class="floor-edit-section">
            <div class="floor-edit-label">设定建筑总层数</div>
            <div class="floor-stepper">
              <button
                type="button"
                class="step-btn"
                :disabled="isSavingBuilding || selectedBuilding.floors <= 1"
                @click="changeFloors(-1)"
              >−</button>
              <input
                v-model.number="selectedBuilding.floors"
                type="number"
                min="1"
                max="150"
                class="floor-input"
                :disabled="isSavingBuilding"
                @input="handleFloorInput"
              />
              <span class="floor-unit">层</span>
              <button
                type="button"
                class="step-btn"
                :disabled="isSavingBuilding || selectedBuilding.floors >= 150"
                @click="changeFloors(1)"
              >+</button>
            </div>
            <div class="height-calc-tip">
              换算总高：<strong class="height-val">{{ selectedBuilding.height }}</strong> 米（标准 3.0 米/层）
            </div>
          </div>
        </div>

        <div class="card-footer">
          <button
            type="button"
            class="save-btn"
            :disabled="isSavingBuilding"
            @click="saveBuildingFloors"
          >
            {{ isSavingBuilding ? '正在保存...' : '确认修改并保存' }}
          </button>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  loadMaplibre,
  build3dStyle,
  buildMainThreadTile3dUrl,
  describeTile3dSource,
  TILE_3D_MINZOOM,
  TILE_3D_MAXZOOM,
  BUILDING_MIN_ZOOM,
  BUILDING_HEIGHT_PROP,
  BUILDING_FLOORS_PROP,
  DEFAULT_BUILDING_HEIGHT,
  DYNAMIC_BUILDING_SOURCE_ID,
  DYNAMIC_BUILDING_LAYER_NAME,
  DYNAMIC_BUILDING_LAYER_ID,
  DYNAMIC_BUILDING_PICKABLE_LAYER_IDS,
  BUILDING_SHADOW_LAYER_ID,
  BUILDING_HIGHLIGHT_LAYER_ID,
  BUILDING_THEMES,
  BUILDING_RENDER_MODES,
  UNIFORM_BUILDING_HEIGHT,
  getNextBuildingRenderMode,
  registerBuildingFacadeImages,
  apply3dSceneTheme,
  applyBuildingRenderMode,
  describeBuildingStyleByFloors,
  ROAD_FLOW_LAYER_ID,
  createRoadFlowShaderLayer
} from '@/utils/map3d'
import {
  DEFAULT_CENTER as RIVER_DEFAULT_CENTER,
  DEFAULT_ZOOM as RIVER_DEFAULT_ZOOM,
  SOURCE_MAX_ZOOM as RIVER_SOURCE_MAX_ZOOM,
  SHADER_MIN_ZOOM,
  MAX_VIEWPORT_TILES,
  ANCHOR_Z15_X,
  ANCHOR_Z15_Y,
  FLOW_TEX_SIZE,
  MAX_CACHED_TILES,
  STATIC_WATER_LAYER_ID,
  DEFAULT_SHADER_PARAMS,
  lngLatToTile,
  tileToBoundingBox,
  winUvToLngLat,
  parseTileLocalWaterData,
  createRiverDirCache,
  buildCorrectedCenterlines,
  buildSmoothedSegments,
  bakeFlowAndBankTexture,
  createRiverWaterLayer,
  registerFlowArrowIcon
} from '@/utils/riverWaterShaderEngine'

// 天地图开发者令牌（与国家天地图服务共用）
const TDT_TK = '73a87062ca36baaed0feebe7989f453a'

// 初始定位：成都市，zoom 10
const CHENGDU_CENTER = [30.572815, 104.066801]
const INIT_ZOOM = 10
const MIN_ZOOM = 3
const MAX_ZOOM = 17

const VECTOR_TILE_BUNDLE_SRC = '/Public/js/vector-tile.bundle.min.js'
const RIVER_PROTOCOL_NAME = 'toomap-river'
const RIVER_TILE_URL_PATTERN = `${RIVER_PROTOCOL_NAME}://tile/{z}/{x}/{y}.pbf`

const presetOptions = [
  { key: 'freshBlue', label: '清新浅蓝', color: '#8ec5f0' },
  { key: 'jadeCyan', label: '翡翠碧波', color: '#6cc9c4' },
  { key: 'clearSky', label: '晴空湛蓝', color: '#6eaef0' }
]

const pageRef = ref(null)
const mapContainer = ref(null)
// 3D 画布容器（MapLibre GL）
const glContainer = ref(null)
// 当前是否处于 3D 模式
const is3D = ref(false)
// 3D 首次加载资源时的 loading 态
const is3DLoading = ref(false)
// 3D 当前缩放级别（右上角徽章展示，保留 1 位小数）
const zoomLevel = ref(INIT_ZOOM)
const zoomText = computed(() => zoomLevel.value.toFixed(1))
// 当前定位点（经纬度 + 6 位小数字符串）
const locatedPoint = ref(null)
// 是否正在获取设备定位（用于按钮动画/防重复点击）
const isLocating = ref(false)
// 定位失败提示文案
const locateError = ref('')
// 当前底图是否为影像（true = img/cia，false = vec/cva）
const isSatellite = ref(false)

// 3D 场景视觉主题：day（现代写实日间）| night（蓝调夜景）
const sceneTheme = ref(BUILDING_THEMES.DAY)
const isNight3D = computed(() => sceneTheme.value === BUILDING_THEMES.NIGHT)
// 3D 主要道路 Shader 流光默认开启，支持右侧悬浮按钮一键启停
const isRoadFlowEnabled = ref(true)
// 3D 建筑三态渲染模式：uniform（原始统一高度 10m，默认）| height（真实高度白模）| shader（楼层立面 Shader）
const buildingMode = ref(BUILDING_RENDER_MODES.UNIFORM)
const isBuildingShaderEnabled = computed(() => buildingMode.value === BUILDING_RENDER_MODES.SHADER)
const buildingModeMeta = computed(() => {
  if (buildingMode.value === BUILDING_RENDER_MODES.SHADER) {
    return {
      label: '楼层立面 Shader',
      nextHint: '切换至原始统一高度（10m）',
      modeClass: 'mode-shader active'
    }
  }
  if (buildingMode.value === BUILDING_RENDER_MODES.UNIFORM) {
    return {
      label: '原始统一高度（10m）',
      nextHint: '切换至真实高度白模',
      modeClass: 'mode-uniform'
    }
  }
  return {
    label: '真实高度白模',
    nextHint: '切换至楼层立面 Shader',
    modeClass: 'mode-height'
  }
})

// 水系动态 Shader 参数（默认开启，参数面板默认折叠）
const shaderState = reactive({
  ...DEFAULT_SHADER_PARAMS,
  active: false,
  theme: BUILDING_THEMES.DAY
})
const isWaterPanelOpen = ref(false)
const showTileBounds = ref(false)
const riverTileStatus = ref('warn') // 'loaded' | 'warn' | 'error'
const riverTileStatusText = ref('探测切片服务...')
const meshStatsText = ref('等待进入 3D')

// 3D 建筑点选与层数编辑状态
const selectedBuilding = ref(null)
const selectedBuildingId = ref(null)
const isSavingBuilding = ref(false)
// 建筑编辑默认关闭，点击编辑图标后才开放建筑拾取
const isEditingBuilding = ref(false)
// 当前选中建筑按层数档位映射的渲染风格名称（编辑层数时实时联动）
const selectedBuildingStyleLabel = computed(() =>
  selectedBuilding.value ? describeBuildingStyleByFloors(selectedBuilding.value.floors) : ''
)

// 同步建筑高亮包覆层过滤器（未选中时置空，零额外渲染开销）
const syncSelectedHighlightFilter = (featureId) => {
  if (!glMap || !glMap.getLayer(BUILDING_HIGHLIGHT_LAYER_ID)) return
  try {
    if (featureId === null || featureId === undefined) {
      glMap.setFilter(BUILDING_HIGHLIGHT_LAYER_ID, ['==', ['id'], -1])
    } else {
      const numericId = Number(featureId)
      glMap.setFilter(
        BUILDING_HIGHLIGHT_LAYER_ID,
        ['==', ['id'], Number.isNaN(numericId) ? featureId : numericId]
      )
    }
  } catch (err) {}
}

// 切换 3D 日间 / 蓝调夜景双模式
const toggle3DTheme = () => {
  if (!is3D.value || isSavingBuilding.value) return
  const nextTheme = isNight3D.value ? BUILDING_THEMES.DAY : BUILDING_THEMES.NIGHT
  sceneTheme.value = nextTheme
  shaderState.theme = nextTheme
  if (glMap) {
    apply3dSceneTheme(glMap, nextTheme, {
      buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
      floorsProp: BUILDING_FLOORS_PROP,
      heightProp: BUILDING_HEIGHT_PROP,
      buildingMode: buildingMode.value
    })
    glMap.triggerRepaint()
  }
  if (roadFlowLayer) {
    roadFlowLayer.setTheme(nextTheme)
  }
  showLocateError(nextTheme === BUILDING_THEMES.NIGHT ? '已切换至蓝调夜景' : '已切换至写实日间')
}

// 循环切换 3D 建筑渲染模式：真实高度白模 -> 楼层立面 Shader -> 原始统一高度(10m)
const cycleBuildingRenderMode = () => {
  if (!is3D.value || isSavingBuilding.value) return
  buildingMode.value = getNextBuildingRenderMode(buildingMode.value)
  if (glMap) {
    applyBuildingRenderMode(glMap, buildingMode.value, sceneTheme.value, {
      buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
      floorsProp: BUILDING_FLOORS_PROP,
      heightProp: BUILDING_HEIGHT_PROP,
      defaultHeight: DEFAULT_BUILDING_HEIGHT,
      uniformHeight: UNIFORM_BUILDING_HEIGHT
    })
    glMap.triggerRepaint()
  }
  showLocateError(`建筑模式：${buildingModeMeta.value.label}`)
}

// 启停 3D 主要道路 WebGL Shader 流光
const toggleRoadFlow = () => {
  if (!is3D.value || isSavingBuilding.value) return
  isRoadFlowEnabled.value = !isRoadFlowEnabled.value
  if (roadFlowLayer) {
    roadFlowLayer.setEnabled(isRoadFlowEnabled.value)
  }
  showLocateError(isRoadFlowEnabled.value ? '已开启道路流光' : '已关闭道路流光')
}

// 建筑点击拾取处理
const handleBuildingClick = (e) => {
  if (!isEditingBuilding.value || isSavingBuilding.value || !e.features || !e.features.length) return
  const feature = e.features[0]
  // PostGIS MVT 生成切片时已将 gid 指定为要素 id
  const rawId = feature.id != null ? feature.id : (feature.properties && feature.properties.gid)
  if (!rawId) return

  const gid = String(rawId)
  const props = feature.properties || {}
  const featState =
    glMap && feature.id != null
      ? glMap.getFeatureState({
          source: DYNAMIC_BUILDING_SOURCE_ID,
          sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
          id: feature.id
        })
      : null
  const currentHeight = parseFloat(featState?.height ?? props.height) || DEFAULT_BUILDING_HEIGHT
  const currentFloors =
    parseInt(featState?.floors ?? props.floors, 10) || Math.max(1, Math.round(currentHeight / 3))

  // 取消上一个建筑的选中高亮
  if (selectedBuildingId.value !== null && glMap) {
    try {
      glMap.setFeatureState(
        { source: DYNAMIC_BUILDING_SOURCE_ID, sourceLayer: DYNAMIC_BUILDING_LAYER_NAME, id: selectedBuildingId.value },
        { selected: false }
      )
    } catch (err) {}
  }

  selectedBuildingId.value = feature.id != null ? feature.id : gid
  selectedBuilding.value = {
    gid,
    height: currentHeight,
    floors: currentFloors,
    height_src: featState?.floors != null ? 'edited' : (props.height_src || 'baked')
  }

  // 设置当前建筑高亮为选中色（轮廓 + 立体包覆高亮层）
  if (glMap) {
    try {
      glMap.setFeatureState(
        { source: DYNAMIC_BUILDING_SOURCE_ID, sourceLayer: DYNAMIC_BUILDING_LAYER_NAME, id: selectedBuildingId.value },
        { selected: true }
      )
    } catch (err) {}
    syncSelectedHighlightFilter(selectedBuildingId.value)
  }
}

// 开启 / 关闭建筑编辑；关闭时清除当前选中状态与高亮
const toggleBuildingEdit = () => {
  if (!is3D.value || isSavingBuilding.value) return

  isEditingBuilding.value = !isEditingBuilding.value
  closeBuildingEdit()
  if (glMap) glMap.getCanvas().style.cursor = ''

  if (isEditingBuilding.value) {
    if (buildingMode.value === BUILDING_RENDER_MODES.UNIFORM) {
      buildingMode.value = BUILDING_RENDER_MODES.HEIGHT
      if (glMap) {
        applyBuildingRenderMode(glMap, buildingMode.value, sceneTheme.value, {
          buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
          floorsProp: BUILDING_FLOORS_PROP,
          heightProp: BUILDING_HEIGHT_PROP,
          defaultHeight: DEFAULT_BUILDING_HEIGHT,
          uniformHeight: UNIFORM_BUILDING_HEIGHT
        })
        glMap.triggerRepaint()
      }
      showLocateError('已自动切回真实高度模式，请点击建筑编辑高度与层数')
    } else {
      showLocateError('请点击建筑编辑高度与层数')
    }
  }
}

// 层数输入联动计算高度
const handleFloorInput = () => {
  if (isSavingBuilding.value || !selectedBuilding.value) return
  let val = parseInt(selectedBuilding.value.floors, 10)
  if (isNaN(val) || val < 1) val = 1
  if (val > 150) val = 150
  selectedBuilding.value.floors = val
  selectedBuilding.value.height = parseFloat((val * 3.0).toFixed(1))
}

// 增减层数按钮
const changeFloors = (delta) => {
  if (isSavingBuilding.value || !selectedBuilding.value) return
  const next = Math.max(1, Math.min(150, (selectedBuilding.value.floors || 1) + delta))
  selectedBuilding.value.floors = next
  selectedBuilding.value.height = parseFloat((next * 3.0).toFixed(1))
}

// 关闭建筑编辑卡片
const closeBuildingEdit = () => {
  if (isSavingBuilding.value) return
  if (selectedBuildingId.value !== null && glMap) {
    try {
      glMap.setFeatureState(
        { source: DYNAMIC_BUILDING_SOURCE_ID, sourceLayer: DYNAMIC_BUILDING_LAYER_NAME, id: selectedBuildingId.value },
        { selected: false }
      )
    } catch (err) {}
  }
  syncSelectedHighlightFilter(null)
  selectedBuildingId.value = null
  selectedBuilding.value = null
}

// 保存修改后的层数与高度
const saveBuildingFloors = async () => {
  if (!selectedBuilding.value || isSavingBuilding.value) return
  const building = selectedBuilding.value
  const buildingId = selectedBuildingId.value
  const { gid, floors, height } = building
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 20000)

  isSavingBuilding.value = true
  try {
    const res = await fetch('/get_geo_pg/building/floors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gid, floors, height }),
      signal: controller.signal
    })
    const rawText = await res.text()
    let data = null
    if (rawText && rawText.trim()) {
      try {
        data = JSON.parse(rawText)
      } catch {
        data = null
      }
    }
    if (!res.ok || !data || data.code !== 200) {
      showLocateError((data && data.msg) || `保存失败 (HTTP ${res.status})`)
      return
    }

    // 请求期间已切换目标时，只确认服务端保存结果，不污染当前建筑状态。
    if (!selectedBuilding.value || selectedBuilding.value.gid !== gid || selectedBuildingId.value !== buildingId) {
      showLocateError('保存成功，但当前选中建筑已切换')
      return
    }

    building.height_src = 'edited'
    // 立即通过 feature-state 同步拔高与层数档位，实现立面和屋顶风格实时切换。
    if (glMap) {
      try {
        glMap.setFeatureState(
          { source: DYNAMIC_BUILDING_SOURCE_ID, sourceLayer: DYNAMIC_BUILDING_LAYER_NAME, id: buildingId },
          { height, floors, selected: true }
        )
      } catch (err) {}
    }
    showLocateError('保存成功！刷新后仍生效')
  } catch (err) {
    if (err.name === 'AbortError') {
      showLocateError('保存超时，请稍后重试')
    } else {
      showLocateError('网络错误，保存失败')
    }
  } finally {
    clearTimeout(timeoutId)
    isSavingBuilding.value = false
  }
}
let map = null
// MapLibre GL 实例：首次进 3D 时创建，之后常驻复用（避免反复重建 WebGL 上下文）
let glMap = null
// 3D 主要道路 Shader 流光自定义图层实例
let roadFlowLayer = null
// 水系动态 Shader 自定义图层与方向缓存
let riverWaterLayer = null
let dirCache = null
let locateMarker = null
// 3D 定位点（MapLibre Marker）：与 2D 共用 .locate-dot 结构，动画样式完全复用
let locateMarker3d = null
// loadMaplibre() 的模块级引用：updateLocateMarker3d 需要在 enter3D 之外构造 Marker
let maplibreglLib = null
let errorTimer = null
let resizeObserver = null
let isDisposed = false

// 水系流场视口状态与 LRU 缓存
let currentCenterlines = []
let currentWindow = null
let rebuildTimer = null
let lastSceneSignature = ''
let serviceProbePromise = null
let tileServiceOnline = false
let wasInShaderZoom = false

const rawBufferCache = new Map()
const parsedTileCache = new Map()
const parsingPromises = new Map()

// =====================================================================
// 水系切片协议、LRU 缓存与动态流场烘焙（同步自 ShaderCity）
// =====================================================================
function lruGet(cache, key) {
  if (!cache.has(key)) return undefined
  const val = cache.get(key)
  cache.delete(key)
  cache.set(key, val)
  return val
}

function lruSet(cache, key, val) {
  if (cache.has(key)) cache.delete(key)
  cache.set(key, val)
  while (cache.size > MAX_CACHED_TILES) {
    const oldestKey = cache.keys().next().value
    cache.delete(oldestKey)
  }
}

function setRiverTileStatus(state, text) {
  riverTileStatus.value = state
  riverTileStatusText.value = text
}

function getPrimaryTileUrl(z, x, y) {
  const url = buildMainThreadTile3dUrl(z, x, y)
  const qIdx = url.indexOf('?')
  const path = qIdx >= 0 ? url.slice(0, qIdx) : url
  const query = qIdx >= 0 ? url.slice(qIdx) : ''
  return path.endsWith('.pbf') ? url : `${path}.pbf${query}`
}

function isValidPbfResponse(res, buffer) {
  if (!res || res.status !== 200 || !buffer || buffer.byteLength === 0) {
    return false
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase()
  if (ct.includes('text/html') || ct.includes('application/json')) {
    return false
  }
  const firstByte = new Uint8Array(buffer, 0, 1)[0]
  if (firstByte === 0x3c) {
    const head = new TextDecoder('utf-8', { fatal: false })
      .decode(buffer.slice(0, Math.min(32, buffer.byteLength)))
      .trimStart()
      .toLowerCase()
    if (head.startsWith('<!doctype') || head.startsWith('<html')) {
      return false
    }
  }
  return true
}

function loadVectorTileBundle() {
  if (window.VectorTileLib && window.VectorTileLib.VectorTile && window.VectorTileLib.Pbf) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${VECTOR_TILE_BUNDLE_SRC}"]`)
    if (existing) {
      if (window.VectorTileLib) {
        resolve()
        return
      }
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('VectorTileLib 加载失败')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = VECTOR_TILE_BUNDLE_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      reject(new Error('VectorTileLib 加载失败'))
    }
    document.head.appendChild(script)
  })
}

function probeTileServiceOnce() {
  if (tileServiceOnline) {
    return Promise.resolve(true)
  }
  if (!serviceProbePromise) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    const probePromise = fetch(getPrimaryTileUrl(15, 25858, 13452), {
      method: 'GET',
      credentials: 'same-origin',
      signal: controller.signal
    })
      .then(async (res) => {
        clearTimeout(timer)
        if (res.status !== 200) {
          tileServiceOnline = false
          if (serviceProbePromise === probePromise) serviceProbePromise = null
          return false
        }
        const buf = await res.arrayBuffer()
        const ok = isValidPbfResponse(res, buf)
        tileServiceOnline = ok
        if (ok) {
          lruSet(rawBufferCache, '15/25858/13452', Promise.resolve(buf))
        } else if (serviceProbePromise === probePromise) {
          serviceProbePromise = null
        }
        return ok
      })
      .catch(() => {
        clearTimeout(timer)
        tileServiceOnline = false
        if (serviceProbePromise === probePromise) serviceProbePromise = null
        return false
      })
    serviceProbePromise = probePromise
  }
  return serviceProbePromise
}

function fetchTileArrayBuffer(z, x, y) {
  const key = `${z}/${x}/${y}`
  const cached = lruGet(rawBufferCache, key)
  if (cached) return cached

  let promise
  promise = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 12000)
    try {
      const res = await fetch(getPrimaryTileUrl(z, x, y), {
        method: 'GET',
        credentials: 'same-origin',
        signal: controller.signal
      })
      clearTimeout(timer)
      if (res.status === 204 || res.status === 404) {
        return new ArrayBuffer(0)
      }
      if (res.status === 200) {
        const buf = await res.arrayBuffer()
        if (isValidPbfResponse(res, buf)) {
          if (!tileServiceOnline) {
            tileServiceOnline = true
            serviceProbePromise = Promise.resolve(true)
          }
          return buf
        }
      }
    } catch (e) {
      clearTimeout(timer)
    }
    // 瞬时网络异常或非 PBF 响应不写入缓存，避免污染后续平移/缩放重试
    if (rawBufferCache.get(key) === promise) {
      rawBufferCache.delete(key)
    }
    return new ArrayBuffer(0)
  })()

  lruSet(rawBufferCache, key, promise)
  return promise
}

function getVisibleTileWindow() {
  if (!glMap) return null
  const zoom = glMap.getZoom()
  if (zoom < SHADER_MIN_ZOOM) return null

  const z = Math.min(RIVER_SOURCE_MAX_ZOOM, Math.max(SHADER_MIN_ZOOM, Math.floor(zoom)))
  const bounds = glMap.getBounds()
  const nw = lngLatToTile(bounds.getWest(), bounds.getNorth(), z)
  const se = lngLatToTile(bounds.getEast(), bounds.getSouth(), z)

  let minX = Math.min(nw.x, se.x)
  let maxX = Math.max(nw.x, se.x)
  let minY = Math.min(nw.y, se.y)
  let maxY = Math.max(nw.y, se.y)

  const n = Math.pow(2, z)
  if ((maxX - minX + 1) * (maxY - minY + 1) > MAX_VIEWPORT_TILES) {
    const c = glMap.getCenter()
    const ct = lngLatToTile(c.lng, c.lat, z)
    minX = Math.max(0, ct.x - 3)
    maxX = Math.min(n - 1, ct.x + 4)
    minY = Math.max(0, ct.y - 3)
    maxY = Math.min(n - 1, ct.y + 4)
  }

  const cols = maxX - minX + 1
  const rows = maxY - minY + 1
  const waveScale = Math.pow(2, 15 - z)

  return {
    z,
    minX,
    maxX,
    minY,
    maxY,
    cols,
    rows,
    originX: minX / n,
    originY: minY / n,
    tileScale: 1.0 / n,
    waveScale,
    waveOffsetX: minX * waveScale - ANCHOR_Z15_X,
    waveOffsetY: minY * waveScale - ANCHOR_Z15_Y
  }
}

function isTileInActiveWindow(z, x, y) {
  if (!currentWindow) return false
  return (
    z === currentWindow.z &&
    x >= currentWindow.minX &&
    x <= currentWindow.maxX &&
    y >= currentWindow.minY &&
    y <= currentWindow.maxY
  )
}

function ensureTileParsed(z, x, y) {
  const key = `${z}/${x}/${y}`
  const existing = lruGet(parsedTileCache, key)
  if (existing) {
    return Promise.resolve(existing)
  }
  if (parsingPromises.has(key)) {
    return parsingPromises.get(key)
  }

  const p = fetchTileArrayBuffer(z, x, y)
    .then((buf) => {
      if (isDisposed) return null
      // 若原始拉取因瞬时异常被逐出缓存，则不把空结果固化进 parsedTileCache，留待下次重试
      if (!rawBufferCache.has(key)) {
        parsingPromises.delete(key)
        return null
      }
      let parsed
      try {
        parsed = parseTileLocalWaterData(buf)
      } catch (err) {
        console.error('[MobileMap] 水系解析失败:', key, err)
        parsed = {
          vertices: new Float32Array(0),
          polygonCount: 0,
          triangleCount: 0,
          rawLines: [],
          waterAnchors: [],
          flowLines: []
        }
      }
      lruSet(parsedTileCache, key, parsed)
      parsingPromises.delete(key)
      if (isTileInActiveWindow(z, x, y)) {
        scheduleViewportRebuild()
      }
      return parsed
    })
    .catch(() => {
      parsingPromises.delete(key)
    })

  parsingPromises.set(key, p)
  return p
}

function scheduleViewportRebuild() {
  if (isDisposed) return
  if (rebuildTimer) clearTimeout(rebuildTimer)
  rebuildTimer = setTimeout(() => {
    rebuildTimer = null
    rebuildViewportRiverScene()
  }, 120)
}

function updateViewportGridOverlay(win) {
  if (!glMap || !glMap.isStyleLoaded()) return
  const src = glMap.getSource('viewport-tile-grid-source')
  if (!src) return

  if (!win) {
    src.setData({ type: 'FeatureCollection', features: [] })
    return
  }

  const features = []
  for (let y = win.minY; y <= win.maxY; y++) {
    for (let x = win.minX; x <= win.maxX; x++) {
      const [minLon, minLat, maxLon, maxLat] = tileToBoundingBox(win.z, x, y)
      features.push({
        type: 'Feature',
        properties: { tile: `${win.z}/${x}/${y}` },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [minLon, minLat],
            [maxLon, minLat],
            [maxLon, maxLat],
            [minLon, maxLat],
            [minLon, minLat]
          ]]
        }
      })
    }
  }
  src.setData({ type: 'FeatureCollection', features })
}

function updateFlowDebugOverlay(chains, win) {
  if (!glMap || !glMap.isStyleLoaded()) return
  const lineSrc = glMap.getSource('debug-centerlines-source')
  const arrowSrc = glMap.getSource('debug-arrows-source')
  if (!lineSrc || !arrowSrc) return

  if (!win || !chains || chains.length === 0) {
    lineSrc.setData({ type: 'FeatureCollection', features: [] })
    arrowSrc.setData({ type: 'FeatureCollection', features: [] })
    return
  }

  const sign = shaderState.reverseFlow ? -1 : 1
  const lineFeatures = []
  const arrowFeatures = []
  const step = 0.14 / win.waveScale
  const startOffset = 0.05 / win.waveScale

  for (const chain of chains) {
    const pts = chain.pts
    if (!pts || pts.length < 2) continue

    lineFeatures.push({
      type: 'Feature',
      properties: { name: chain.name },
      geometry: {
        type: 'LineString',
        coordinates: pts.map((p) => winUvToLngLat(p[0], p[1], win))
      }
    })

    let nextDist = startOffset
    let accum = 0
    for (let k = 1; k < pts.length; k++) {
      const ax = pts[k - 1][0]
      const ay = pts[k - 1][1]
      const dx = pts[k][0] - ax
      const dy = pts[k][1] - ay
      const segLen = Math.hypot(dx, dy)
      if (segLen < 1e-6) continue

      while (accum + segLen >= nextDist) {
        const frac = (nextDist - accum) / segLen
        const u = ax + dx * frac
        const v = ay + dy * frac
        const fx = dx * sign
        const fy = dy * sign
        const bearing = (Math.atan2(fx, -fy) * 180) / Math.PI
        arrowFeatures.push({
          type: 'Feature',
          properties: { name: chain.name, bearing },
          geometry: {
            type: 'Point',
            coordinates: winUvToLngLat(u, v, win)
          }
        })
        nextDist += step
      }
      accum += segLen
    }
  }

  lineSrc.setData({ type: 'FeatureCollection', features: lineFeatures })
  arrowSrc.setData({ type: 'FeatureCollection', features: arrowFeatures })
}

function rebuildViewportRiverScene() {
  if (!glMap || isDisposed || !riverWaterLayer) return

  const win = getVisibleTileWindow()
  currentWindow = win
  window.riverActiveWindow = win

  if (!win) {
    lastSceneSignature = 'LOW_ZOOM'
    currentCenterlines = []
    riverWaterLayer.setViewportScene(null, [], null)
    updateFlowDebugOverlay([], null)
    updateViewportGridOverlay(null)
    meshStatsText.value = '静态模式 (z < 14)'
    if (tileServiceOnline) {
      setRiverTileStatus('loaded', 'Zoom < 14 · 原生静态水系')
    } else if (serviceProbePromise) {
      setRiverTileStatus('loading', 'Zoom < 14 · 正在连接切片服务…')
    } else {
      setRiverTileStatus('warn', 'Zoom < 14 · 切片服务暂未响应')
    }
    return
  }

  const totalInWin = win.cols * win.rows
  let loadedInWin = 0
  let flowTileCount = 0
  let totalPolys = 0
  const entries = []
  const allRawLines = []
  const allFlowLines = []
  const allWaterAnchors = []
  const loadedParts = []

  for (let y = win.minY; y <= win.maxY; y++) {
    for (let x = win.minX; x <= win.maxX; x++) {
      const key = `${win.z}/${x}/${y}`
      const parsed = lruGet(parsedTileCache, key)
      if (!parsed) {
        ensureTileParsed(win.z, x, y)
        continue
      }

      loadedInWin++
      loadedParts.push(key)
      totalPolys += parsed.polygonCount

      const gx = x - win.minX
      const gy = y - win.minY

      if (parsed.vertices.length > 0) {
        const shifted = new Float32Array(parsed.vertices.length)
        for (let i = 0; i < parsed.vertices.length; i += 2) {
          shifted[i] = gx + parsed.vertices[i]
          shifted[i + 1] = gy + parsed.vertices[i + 1]
        }
        entries.push({ gx, gy, vertices: shifted })
      }

      if (parsed.rawLines && parsed.rawLines.length > 0) {
        for (let i = 0; i < parsed.rawLines.length; i++) {
          const ln = parsed.rawLines[i]
          const shiftedPts = new Array(ln.pts.length)
          for (let k = 0; k < ln.pts.length; k++) {
            shiftedPts[k] = [gx + ln.pts[k][0], gy + ln.pts[k][1]]
          }
          allRawLines.push({ name: ln.name, pts: shiftedPts })
        }
      }

      if (parsed.flowLines && parsed.flowLines.length > 0) {
        flowTileCount++
        for (let i = 0; i < parsed.flowLines.length; i++) {
          const ln = parsed.flowLines[i]
          const shiftedPts = new Array(ln.pts.length)
          for (let k = 0; k < ln.pts.length; k++) {
            shiftedPts[k] = [gx + ln.pts[k][0], gy + ln.pts[k][1]]
          }
          allFlowLines.push({ name: ln.name, pts: shiftedPts })
        }
      }

      if (parsed.waterAnchors && parsed.waterAnchors.length > 0) {
        for (let i = 0; i < parsed.waterAnchors.length; i++) {
          const a = parsed.waterAnchors[i]
          allWaterAnchors.push({
            u: gx + a.u,
            v: gy + a.v,
            kind: a.kind,
            name: a.name
          })
        }
      }
    }
  }

  const sig = `${win.z}:${win.minX},${win.minY}-${win.maxX},${win.maxY}|${loadedParts.join(',')}`
  if (sig === lastSceneSignature) {
    return
  }
  lastSceneSignature = sig

  currentCenterlines = buildCorrectedCenterlines(allRawLines, win, dirCache, allFlowLines)
  const flowMatchedCount = currentCenterlines.filter((c) => c.dirSource === 'river_flow').length
  const smoothedSegs = buildSmoothedSegments(currentCenterlines)
  const baked = bakeFlowAndBankTexture(
    entries,
    smoothedSegs,
    allWaterAnchors,
    FLOW_TEX_SIZE,
    win
  )

  riverWaterLayer.setViewportScene(win, entries, baked)
  updateFlowDebugOverlay(currentCenterlines, win)
  updateViewportGridOverlay(win)

  window.riverCenterlines = currentCenterlines
  window.riverFlowStats = baked.stats
  window.riverFlowTileCount = flowTileCount

  const flowTag = flowMatchedCount > 0 ? ` (${flowMatchedCount} 实测)` : ''
  if (baked.stats.lakeComponents > 0) {
    meshStatsText.value = `z${win.z} · ${currentCenterlines.length} 河链${flowTag} / ${baked.stats.lakeComponents} 湖泊`
  } else {
    meshStatsText.value = `z${win.z} · ${totalPolys} 面 / ${currentCenterlines.length} 河链${flowTag}`
  }

  if (tileServiceOnline) {
    setRiverTileStatus('loaded', `视口 ${loadedInWin}/${totalInWin} 瓦片`)
  } else if (loadedInWin < totalInWin) {
    setRiverTileStatus('loading', `正在加载视口瓦片 (${loadedInWin}/${totalInWin})…`)
  } else {
    setRiverTileStatus('warn', '切片服务暂未响应')
  }
}

function mountRiverOverlayLayers() {
  if (!glMap || !riverWaterLayer) return

  // 将动态水体置于原生静态水系正上方、桥梁/道路/建筑之下
  if (!glMap.getLayer(riverWaterLayer.id)) {
    const layers = (glMap.getStyle() && glMap.getStyle().layers) || []
    const staticWaterIdx = layers.findIndex((l) => l.id === STATIC_WATER_LAYER_ID)
    const beforeId = (staticWaterIdx >= 0 && staticWaterIdx + 1 < layers.length)
      ? layers[staticWaterIdx + 1].id
      : undefined
    glMap.addLayer(riverWaterLayer, beforeId)
  }

  // 动态视口瓦片网格叠加层
  if (!glMap.getSource('viewport-tile-grid-source')) {
    glMap.addSource('viewport-tile-grid-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    })
  }
  if (!glMap.getLayer('viewport-tile-grid')) {
    glMap.addLayer({
      id: 'viewport-tile-grid',
      type: 'line',
      source: 'viewport-tile-grid-source',
      layout: {
        visibility: showTileBounds.value ? 'visible' : 'none'
      },
      paint: {
        'line-color': '#10b981',
        'line-width': 1.25,
        'line-dasharray': [3, 3],
        'line-opacity': 0.65
      }
    })
  }

  // 中心线流向调试叠加层
  registerFlowArrowIcon(glMap)
  if (!glMap.getSource('debug-centerlines-source')) {
    glMap.addSource('debug-centerlines-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    })
  }
  if (!glMap.getSource('debug-arrows-source')) {
    glMap.addSource('debug-arrows-source', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    })
  }

  const debugVisibility = shaderState.showFlowDebug ? 'visible' : 'none'
  if (!glMap.getLayer('debug-centerlines-layer')) {
    glMap.addLayer({
      id: 'debug-centerlines-layer',
      type: 'line',
      source: 'debug-centerlines-source',
      layout: {
        visibility: debugVisibility,
        'line-cap': 'round',
        'line-join': 'round'
      },
      paint: {
        'line-color': '#0f766e',
        'line-width': 2.2,
        'line-opacity': 0.85
      }
    })
  }
  if (!glMap.getLayer('debug-arrows-layer')) {
    glMap.addLayer({
      id: 'debug-arrows-layer',
      type: 'symbol',
      source: 'debug-arrows-source',
      layout: {
        visibility: debugVisibility,
        'icon-image': 'river-flow-arrow',
        'icon-size': 0.65,
        'icon-rotate': ['get', 'bearing'],
        'icon-rotation-alignment': 'map',
        'icon-allow-overlap': true,
        'icon-ignore-placement': true
      }
    })
  }
}

function triggerGlRepaint() {
  if (glMap) glMap.triggerRepaint()
}

function onWaterToggleChange() {
  triggerGlRepaint()
  showLocateError(shaderState.enabled ? '已开启水系动态着色器' : '已关闭水系动态着色器')
}

function toggleRiverShader() {
  if (!is3D.value || isSavingBuilding.value) return
  shaderState.enabled = !shaderState.enabled
  triggerGlRepaint()
  showLocateError(shaderState.enabled ? '已开启水系动态着色器' : '已关闭水系动态着色器')
}

function onPauseChange() {
  if (!shaderState.paused) {
    triggerGlRepaint()
  }
}

function onReverseFlowChange() {
  if (currentCenterlines.length > 0 && currentWindow) {
    updateFlowDebugOverlay(currentCenterlines, currentWindow)
  }
  triggerGlRepaint()
}

function onBoundsToggle() {
  if (glMap && glMap.getLayer('viewport-tile-grid')) {
    glMap.setLayoutProperty(
      'viewport-tile-grid',
      'visibility',
      showTileBounds.value ? 'visible' : 'none'
    )
  }
}

function syncFlowDebugVisibility() {
  if (!glMap) return
  const visibility = shaderState.showFlowDebug ? 'visible' : 'none'
  ;['debug-centerlines-layer', 'debug-arrows-layer'].forEach((layerId) => {
    if (glMap.getLayer(layerId)) {
      glMap.setLayoutProperty(layerId, 'visibility', visibility)
    }
  })
}

function selectWaterPreset(key) {
  shaderState.preset = key
  triggerGlRepaint()
}

function resetRiverParams() {
  const keepActive = shaderState.active
  const keepTheme = shaderState.theme
  Object.assign(shaderState, DEFAULT_SHADER_PARAMS, {
    active: keepActive,
    theme: keepTheme
  })
  showTileBounds.value = false
  onBoundsToggle()
  syncFlowDebugVisibility()
  if (currentCenterlines.length > 0 && currentWindow) {
    updateFlowDebugOverlay(currentCenterlines, currentWindow)
  }
  triggerGlRepaint()
  showLocateError('已恢复默认水体参数')
}

function flyToJinjiang() {
  if (!glMap) return
  glMap.flyTo({
    center: RIVER_DEFAULT_CENTER,
    zoom: RIVER_DEFAULT_ZOOM,
    pitch: 50,
    bearing: -12,
    duration: 900
  })
}

// 底图图层实例：矢量底图+注记 / 影像底图+注记
let vecLayer = null
let cvaLayer = null
let imgLayer = null
let ciaLayer = null

/**
 * 构造天地图经纬度版（_c）WMTS 瓦片地址
 * 说明：天地图 c 矩阵集第 1 级即为全球 2 列瓦片，
 *       Leaflet 在 L.CRS.EPSG4326 下 zoom 0 同样是 2 列瓦片，
 *       因此需要 zoomOffset = 1 让层级对齐。
 */
const buildTdtUrl = (layer) => {
  return (
    `https://t{s}.tianditu.gov.cn/${layer}_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0` +
    `&LAYER=${layer}&STYLE=default&TILEMATRIXSET=c` +
    `&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${TDT_TK}`
  )
}

// 创建天地图瓦片图层：vec = 矢量底图，cva = 矢量注记
const createTdtLayer = (layer) => {
  return L.tileLayer(buildTdtUrl(layer), {
    subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    zoomOffset: 1
  })
}

// 移动端横竖屏切换 / 地址栏收放后需要重新计算画布尺寸
const handleResize = () => {
  if (map) map.invalidateSize({ animate: false })
  if (glMap) glMap.resize()
}

// 坐标统一格式化为 6 位小数
const formatCoord = (value) => value.toFixed(6)

// 维护定位点标记（首次创建，后续复用，避免点击时反复增删图层）
const updateLocateMarker = (latlng) => {
  if (!locateMarker) {
    locateMarker = L.marker(latlng, {
      icon: L.divIcon({
        className: 'locate-dot-icon',
        html: '<div class="locate-dot"></div>',
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      }),
      interactive: false,
      keyboard: false
    }).addTo(map)
  } else {
    locateMarker.setLatLng(latlng)
  }
}

// 3D 定位点：用 MapLibre Marker 承载与 2D 相同的 .locate-dot 节点
const updateLocateMarker3d = (lng, lat) => {
  if (!glMap || !maplibreglLib) return

  if (!locateMarker3d) {
    const el = document.createElement('div')
    el.className = 'locate-dot-icon'
    el.innerHTML = '<div class="locate-dot"></div>'
    locateMarker3d = new maplibreglLib.Marker({ element: el, anchor: 'center' })
      .setLngLat([lng, lat])
      .addTo(glMap)
  } else {
    locateMarker3d.setLngLat([lng, lat])
  }
}

// 点击地图定位：视角居中到该点（保持当前缩放级别）并展示 6 位小数坐标
const handleMapClick = (e) => {
  if (!map) return

  const latlng = e.latlng
  map.setView(latlng, map.getZoom())
  updateLocateMarker(latlng)

  locatedPoint.value = {
    lng: latlng.lng,
    lat: latlng.lat,
    lngText: formatCoord(latlng.lng),
    latText: formatCoord(latlng.lat)
  }
}

// 轻提示（定位失败等），2.6s 后自动消失
const showLocateError = (message) => {
  locateError.value = message
  if (errorTimer) clearTimeout(errorTimer)
  errorTimer = setTimeout(() => {
    locateError.value = ''
  }, 2600)
}

// 定位按钮：获取设备 GPS 当前位置，居中并展示坐标
const locateToCurrentPosition = () => {
  if (isLocating.value) return

  if (!navigator.geolocation) {
    showLocateError('当前浏览器不支持定位')
    return
  }

  isLocating.value = true
  navigator.geolocation.getCurrentPosition(
    (position) => {
      isLocating.value = false
      if (!map) return

      const { latitude, longitude } = position.coords
      const latlng = L.latLng(latitude, longitude)

      // 定位到当前位置：过小的缩放级别放大到 15 级，便于看清周边
      map.setView(latlng, Math.max(map.getZoom(), 15))
      updateLocateMarker(latlng)

      // 3D 模式下同步平移画布，保证两套视图中心一致
      if (glMap) {
        glMap.easeTo({
          center: [longitude, latitude],
          zoom: Math.min(Math.max(glMap.getZoom(), 14), TILE_3D_MAXZOOM)
        })
        // 3D 画布上同样落一个闪烁红点
        updateLocateMarker3d(longitude, latitude)
      }

      locatedPoint.value = {
        lng: longitude,
        lat: latitude,
        lngText: formatCoord(longitude),
        latText: formatCoord(latitude)
      }
    },
    (error) => {
      isLocating.value = false
      const errorMap = {
        1: '定位权限被拒绝',
        2: '无法获取位置信息',
        3: '定位超时，请重试'
      }
      showLocateError(errorMap[error.code] || '定位失败')
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  )
}

// 切换底图：矢量（vec + cva） <-> 影像（img + cia）
const toggleBaseLayer = () => {
  if (!map) return

  isSatellite.value = !isSatellite.value

  if (isSatellite.value) {
    if (map.hasLayer(vecLayer)) map.removeLayer(vecLayer)
    if (map.hasLayer(cvaLayer)) map.removeLayer(cvaLayer)

    // 影像图层首次切换时才创建，避免首屏多余瓦片请求
    if (!imgLayer) imgLayer = createTdtLayer('img')
    if (!ciaLayer) ciaLayer = createTdtLayer('cia')

    imgLayer.addTo(map)
    ciaLayer.addTo(map)
  } else {
    if (imgLayer && map.hasLayer(imgLayer)) map.removeLayer(imgLayer)
    if (ciaLayer && map.hasLayer(ciaLayer)) map.removeLayer(ciaLayer)

    vecLayer.addTo(map)
    cvaLayer.addTo(map)
  }
}

// 3D 缩放变化 → 同步右上角徽章并联动水系 Shader 视口重建
const handleZoomChange = () => {
  if (!glMap) return
  zoomLevel.value = glMap.getZoom()
  const inShaderZoom = zoomLevel.value >= SHADER_MIN_ZOOM
  if (inShaderZoom !== wasInShaderZoom) {
    wasInShaderZoom = inShaderZoom
    scheduleViewportRebuild()
    if (!inShaderZoom) {
      glMap.triggerRepaint()
    }
  }
}

/**
 * 进入 3D：首次调用按需加载 maplibre-gl 与矢量样式，之后只切换显隐
 *
 * 坐标系说明：Leaflet 用 EPSG:4326、MapLibre 用 Web Mercator，但两者同一 z 级的
 * 世界宽度都是 512 × 2^z 像素，所以 center / zoom 可以 1:1 直接搬，无需换算。
 */
const enter3D = async () => {
  if (!glContainer.value) return

  const center = map ? map.getCenter() : L.latLng(CHENGDU_CENTER)
  const zoom = Math.min(map ? map.getZoom() : INIT_ZOOM, TILE_3D_MAXZOOM)

  // 必须先让容器可见再建图，否则画布尺寸为 0
  is3D.value = true
  shaderState.active = true
  shaderState.theme = sceneTheme.value
  await nextTick()

  if (!glMap) {
    const [maplibregl] = await Promise.all([loadMaplibre(), loadVectorTileBundle()])
    if (isDisposed || !glContainer.value) return
    maplibreglLib = maplibregl

    // 安全注册自定义协议：toomap-river://tile/{z}/{x}/{y}.pbf
    try {
      maplibregl.removeProtocol(RIVER_PROTOCOL_NAME)
    } catch (e) {}
    maplibregl.addProtocol(RIVER_PROTOCOL_NAME, async (params) => {
      const match = params.url.match(/toomap-river:\/\/tile\/(\d+)\/(\d+)\/(\d+)\.pbf/)
      if (!match) {
        return { data: new ArrayBuffer(0) }
      }
      const z = parseInt(match[1], 10)
      const x = parseInt(match[2], 10)
      const y = parseInt(match[3], 10)

      try {
        const buf = await fetchTileArrayBuffer(z, x, y)
        if (z >= SHADER_MIN_ZOOM && z <= RIVER_SOURCE_MAX_ZOOM) {
          ensureTileParsed(z, x, y)
        }
        return { data: buf.slice(0) }
      } catch (err) {
        return { data: new ArrayBuffer(0) }
      }
    })

    const { style, hiddenIconLayers, majorRoadLayers } = build3dStyle({
      theme: BUILDING_THEMES.DAY,
      tileUrl: RIVER_TILE_URL_PATTERN,
      buildingMode: buildingMode.value
    })
    console.log('[3D] 瓦片源:', describeTile3dSource())
    if (hiddenIconLayers.length) {
      console.log('[3D] 已隐藏纯图标图层（本地无 sprite）:', hiddenIconLayers.join(', '))
    }

    dirCache = createRiverDirCache()
    riverWaterLayer = createRiverWaterLayer(shaderState)

    glMap = new maplibregl.Map({
      container: glContainer.value,
      style,
      center: [center.lng, center.lat],
      zoom,
      // 切到 3D 就直接给俯仰角，否则用户看到的仍是一张平的矢量图
      pitch: 50,
      bearing: -12,
      minZoom: TILE_3D_MINZOOM,
      maxZoom: TILE_3D_MAXZOOM,
      maxPitch: 60,
      attributionControl: false,
      // 关闭内置的 CJK 本地渲染，中文/英文统一从项目内的字体切片取，与模板页一致
      localIdeographFontFamily: false,
      antialias: true,
      dragRotate: true,
      pitchWithRotate: true,
      touchPitch: true
    })

    // 挂载主要道路 Shader 流光层：插入 3D 建筑阴影之前，保证高楼自然遮挡后方光带
    const mountRoadFlowLayer = () => {
      if (!glMap) return
      if (!roadFlowLayer) {
        roadFlowLayer = createRoadFlowShaderLayer({
          map: glMap,
          expresswayLayerIds: majorRoadLayers.expresswayLayerIds,
          arterialLayerIds: majorRoadLayers.arterialLayerIds,
          initialTheme: sceneTheme.value,
          initialEnabled: isRoadFlowEnabled.value,
          initialActive: is3D.value
        })
      }
      if (!glMap.getLayer(ROAD_FLOW_LAYER_ID)) {
        const beforeId = glMap.getLayer(BUILDING_SHADOW_LAYER_ID)
          ? BUILDING_SHADOW_LAYER_ID
          : (glMap.getLayer(DYNAMIC_BUILDING_LAYER_ID) ? DYNAMIC_BUILDING_LAYER_ID : undefined)
        glMap.addLayer(roadFlowLayer, beforeId)
      }
    }

    // 同步注入 22 套程序化建筑立面纹理（白模 + 5 档层数风格 × 日夜），确保首帧无缺图警告与闪烁
    if (isBuildingShaderEnabled.value) {
      registerBuildingFacadeImages(glMap)
    }
    glMap.on('styleimagemissing', () => {
      if (isBuildingShaderEnabled.value) {
        registerBuildingFacadeImages(glMap)
      }
    })
    glMap.on('load', async () => {
      if (isDisposed || !glMap) return
      apply3dSceneTheme(glMap, sceneTheme.value, {
        buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
        floorsProp: BUILDING_FLOORS_PROP,
        heightProp: BUILDING_HEIGHT_PROP,
        buildingMode: buildingMode.value
      })
      mountRiverOverlayLayers()
      mountRoadFlowLayer()
      if (roadFlowLayer) {
        roadFlowLayer.setTheme(sceneTheme.value)
        roadFlowLayer.setEnabled(isRoadFlowEnabled.value)
        roadFlowLayer.setActive(is3D.value)
      }
      await probeTileServiceOnce()
      if (!isDisposed) {
        rebuildViewportRiverScene()
      }
    })

    // WebGL 上下文异常兜底与恢复后重注立面图集、水系 Shader 与道路流光着色器
    const glCanvas = glMap.getCanvas()
    if (glCanvas) {
      glCanvas.addEventListener('webglcontextlost', (evt) => {
        evt.preventDefault()
      })
      glCanvas.addEventListener('webglcontextrestored', () => {
        if (!glMap) return
        if (isBuildingShaderEnabled.value) {
          registerBuildingFacadeImages(glMap)
        }
        apply3dSceneTheme(glMap, sceneTheme.value, {
          buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
          floorsProp: BUILDING_FLOORS_PROP,
          heightProp: BUILDING_HEIGHT_PROP,
          buildingMode: buildingMode.value
        })
        mountRiverOverlayLayers()
        if (riverWaterLayer && typeof riverWaterLayer.reuploadScene === 'function') {
          riverWaterLayer.reuploadScene()
        }
        mountRoadFlowLayer()
        if (roadFlowLayer) {
          const restoredGl = glMap.painter && glMap.painter.context && glMap.painter.context.gl
          roadFlowLayer.handleContextRestored(restoredGl)
        }
      })
    }

    // 建筑体块（building）只存在于 z15，低于该级别 3D 视图里只有绿地/水体
    if (zoom < BUILDING_MIN_ZOOM) {
      showLocateError('放大到 14 级体验水系 Shader，15 级查看 3D 建筑')
    }

    zoomLevel.value = glMap.getZoom()
    wasInShaderZoom = zoomLevel.value >= SHADER_MIN_ZOOM
    glMap.on('zoom', handleZoomChange)
    glMap.on('moveend', scheduleViewportRebuild)
    glMap.on('zoomend', scheduleViewportRebuild)

    // 注册 3D 建筑主体 + 屋顶盖板统一点击拾取与手势反馈
    const handleBuildingEnter = () => {
      if (isEditingBuilding.value && glMap) glMap.getCanvas().style.cursor = 'pointer'
    }
    const handleBuildingLeave = () => {
      if (glMap) glMap.getCanvas().style.cursor = ''
    }
    DYNAMIC_BUILDING_PICKABLE_LAYER_IDS.forEach((layerId) => {
      glMap.on('click', layerId, handleBuildingClick)
      glMap.on('mouseenter', layerId, handleBuildingEnter)
      glMap.on('mouseleave', layerId, handleBuildingLeave)
    })

    // 点击非建筑空白处关闭编辑卡片并取消高亮
    glMap.on('click', (e) => {
      if (!isEditingBuilding.value || !glMap) return
      const activeLayers = DYNAMIC_BUILDING_PICKABLE_LAYER_IDS.filter((id) => glMap.getLayer(id))
      if (!activeLayers.length) return
      const features = glMap.queryRenderedFeatures(e.point, { layers: activeLayers })
      if (!features || !features.length) {
        closeBuildingEdit()
      }
    })

    // 瓦片源配错时给出明确线索，避免只看到白屏
    let tileSourceWarned = false
    glMap.on('error', (e) => {
      if (tileSourceWarned) return
      const msg = (e && e.error && e.error.message) || ''
      const src = describeTile3dSource()
      const failedUrl = e && e.sourceId === DYNAMIC_BUILDING_SOURCE_ID ? src.dynamicBuildingUrl : src.url

      if (msg.includes('404') || msg.includes('Failed to fetch')) {
        tileSourceWarned = true
        console.warn('[3D] 瓦片请求失败（404/网络）。当前源:', failedUrl)
        return
      }

      // 返回内容不是 MVT：典型场景是代理未就绪或返回了 HTML 兜底页，
      // MapLibre 解析失败但不报 UI 错误
      if (/Unimplemented type|not valid|Failed to parse|Could not parse/i.test(msg)) {
        tileSourceWarned = true
        console.error(
          '[3D] 瓦片源返回的不是 MVT 数据。\n' +
          '  当前源: ' + failedUrl + '\n' +
          '  自查: curl -I "<瓦片URL>"，Content-Type 应为 application/x-protobuf；\n' +
          '        若返回 text/html（约 4~5KB），说明后端没就绪或请求被认证页拦截。\n' +
          '  原始错误: ' + msg
        )
      }
    })

    window.riverMap = glMap
    window.riverShaderState = shaderState
    window.riverActiveWindow = currentWindow
    window.riverCenterlines = currentCenterlines
  } else {
    glMap.resize()
    glMap.jumpTo({ center: [center.lng, center.lat], zoom })
    zoomLevel.value = zoom
    wasInShaderZoom = zoom >= SHADER_MIN_ZOOM
    if (roadFlowLayer) {
      roadFlowLayer.setActive(true)
      roadFlowLayer.refreshRoads()
    }
    scheduleViewportRebuild()
    glMap.triggerRepaint()
  }

  // 从 2D 带过来的定位点：3D 侧补一个同款闪烁红点，避免切换后标记凭空消失
  if (locatedPoint.value) {
    updateLocateMarker3d(locatedPoint.value.lng, locatedPoint.value.lat)
  }
}

/** 退出 3D：把 3D 视图的中心与层级同步回 Leaflet */
const exit3D = () => {
  closeBuildingEdit()
  isEditingBuilding.value = false
  isWaterPanelOpen.value = false
  shaderState.active = false
  if (roadFlowLayer) roadFlowLayer.setActive(false)
  if (glMap) glMap.getCanvas().style.cursor = ''
  const center = glMap ? glMap.getCenter() : null
  const zoom = glMap ? glMap.getZoom() : null

  is3D.value = false
  nextTick(() => {
    if (!map) return
    if (center && typeof zoom === 'number') {
      map.setView(
        [center.lat, center.lng],
        Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM),
        { animate: false }
      )
    }
    map.invalidateSize({ animate: false })
  })
}

// 2D / 3D 切换按钮
const toggle3D = async () => {
  if (is3DLoading.value) return

  if (is3D.value) {
    exit3D()
    return
  }

  is3DLoading.value = true
  try {
    await enter3D()
  } catch (err) {
    console.error('[3D] 初始化失败:', err)
    shaderState.active = false
    if (roadFlowLayer) {
      roadFlowLayer.dispose()
      roadFlowLayer = null
    }
    if (glMap) {
      glMap.remove()
      glMap = null
    }
    is3D.value = false
    showLocateError('3D 底图加载失败，已保持 2D')
  } finally {
    is3DLoading.value = false
  }
}

onMounted(() => {
  if (!mapContainer.value) return

  map = L.map(mapContainer.value, {
    crs: L.CRS.EPSG4326,
    center: CHENGDU_CENTER,
    zoom: INIT_ZOOM,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    zoomControl: false,        // 移动端手势缩放，不放置控件
    attributionControl: false // 暂不展示版权信息控件
  })

  vecLayer = createTdtLayer('vec').addTo(map)
  cvaLayer = createTdtLayer('cva').addTo(map)

  // 点击地图触发定位
  map.on('click', handleMapClick)

  // 首帧布局完成后校正一次尺寸，避免容器高度计算偏差导致瓦片缺失
  map.whenReady(() => {
    handleResize()
  })
  requestAnimationFrame(handleResize)

  if (pageRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      handleResize()
    })
    resizeObserver.observe(pageRef.value)
  }

  window.addEventListener('resize', handleResize)
  window.addEventListener('orientationchange', handleResize)
})

onBeforeUnmount(() => {
  isDisposed = true
  shaderState.active = false
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('orientationchange', handleResize)
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (errorTimer) {
    clearTimeout(errorTimer)
    errorTimer = null
  }
  if (rebuildTimer) {
    clearTimeout(rebuildTimer)
    rebuildTimer = null
  }
  if (roadFlowLayer) {
    roadFlowLayer.dispose()
    roadFlowLayer = null
  }
  if (glMap) {
    try {
      glMap.remove()
    } catch (e) {}
    glMap = null
  }
  if (window.maplibregl && typeof window.maplibregl.removeProtocol === 'function') {
    try {
      window.maplibregl.removeProtocol(RIVER_PROTOCOL_NAME)
    } catch (e) {}
  }
  if (map) {
    map.remove()
    map = null
  }
  rawBufferCache.clear()
  parsedTileCache.clear()
  parsingPromises.clear()
  if (dirCache) {
    dirCache.clear()
    dirCache = null
  }
  riverWaterLayer = null
  currentCenterlines = []
  currentWindow = null
  delete window.riverMap
  delete window.riverShaderState
  delete window.riverActiveWindow
  delete window.riverCenterlines
  delete window.riverFlowStats
  delete window.riverFlowTileCount
})
</script>

<style scoped>
.mobile-map-page {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #e8eef3;
  -webkit-tap-highlight-color: transparent;
}

.mobile-map {
  width: 100%;
  height: 100%;
}

/* 3D 画布：底色与 2D 页一致，避免切换瞬间闪白 */
.gl-map {
  background-color: #e8eef3;
}

/* ---------- 左上角水体参数折叠触发器与面板（兼容移动端 safe-area） ---------- */
.water-panel-anchor {
  position: absolute;
  top: calc(16px + env(safe-area-inset-top, 0px));
  left: calc(16px + env(safe-area-inset-left, 0px));
  z-index: 1000;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.water-panel-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 13px;
  border-radius: 18px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #0f172a;
  font-size: 12.5px;
  font-weight: 600;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.18s, background-color 0.18s, border-color 0.18s, box-shadow 0.18s;
}

.water-panel-trigger:hover {
  color: #0284c7;
  border-color: rgba(2, 132, 199, 0.35);
}

.water-panel-trigger.active {
  color: #0284c7;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2), 0 0 0 2px rgba(2, 132, 199, 0.45);
}

.water-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #f59e0b;
  box-shadow: 0 0 6px rgba(245, 158, 11, 0.65);
}

.water-status-dot.loaded {
  background: #10b981;
  box-shadow: 0 0 6px rgba(16, 185, 129, 0.7);
}

.water-status-dot.error {
  background: #ef4444;
  box-shadow: 0 0 6px rgba(239, 68, 68, 0.7);
}

.water-panel {
  width: 288px;
  max-width: calc(100vw - 96px);
  max-height: calc(100dvh - 104px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 12px 30px -6px rgba(15, 23, 42, 0.24);
  color: #1e293b;
  overflow: hidden;
  user-select: none;
}

.water-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px 10px 14px;
  border-bottom: 1px solid #e2e8f0;
  background: linear-gradient(135deg, rgba(224, 242, 254, 0.72), rgba(240, 253, 250, 0.72));
  flex-shrink: 0;
}

.water-panel-title-group {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.water-panel-title {
  font-size: 13px;
  font-weight: 700;
  color: #0369a1;
  white-space: nowrap;
}

.water-stage-tag {
  font-size: 10px;
  font-weight: 600;
  color: #0284c7;
  background: rgba(2, 132, 199, 0.12);
  padding: 1px 6px;
  border-radius: 999px;
  white-space: nowrap;
}

.water-panel-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.06);
  color: #64748b;
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.16s, color 0.16s;
}

.water-panel-close:hover {
  background: rgba(15, 23, 42, 0.12);
  color: #0f172a;
}

.water-panel-body {
  padding: 11px 13px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.water-service-row {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  color: #475569;
  padding: 5px 8px;
  border-radius: 7px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.water-service-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.water-switch-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.water-check-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 7px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 11.5px;
  font-weight: 500;
  color: #334155;
  cursor: pointer;
  transition: border-color 0.15s;
}

.water-check-item:hover {
  border-color: rgba(2, 132, 199, 0.4);
}

.water-check-item input[type='checkbox'] {
  width: 13px;
  height: 13px;
  margin: 0;
  accent-color: #0284c7;
  cursor: pointer;
}

.water-mini-btn {
  padding: 5px 8px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.water-mini-btn:hover {
  border-color: #0284c7;
  color: #0284c7;
  background: #f0f9ff;
}

.water-preset-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}

.water-preset-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  padding: 0 4px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s, color 0.15s, background-color 0.15s;
}

.water-preset-btn:hover {
  border-color: #0284c7;
  color: #0284c7;
}

.water-preset-btn.active {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0369a1;
}

.water-preset-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1px solid rgba(15, 23, 42, 0.14);
  flex-shrink: 0;
}

.water-sliders {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.water-slider-group {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.water-slider-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  color: #475569;
}

.water-slider-val {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  font-weight: 700;
  color: #0f172a;
}

.water-slider-group input[type='range'] {
  width: 100%;
  height: 4px;
  accent-color: #0284c7;
  cursor: pointer;
}

.water-panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #e2e8f0;
}

.water-meta-text {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.water-fly-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(2, 132, 199, 0.35);
  background: #f0f9ff;
  color: #0369a1;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.water-fly-btn:hover {
  background: #0284c7;
  color: #ffffff;
}

.panel-drop-enter-active,
.panel-drop-leave-active {
  transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.panel-drop-enter-from,
.panel-drop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 600px) {
  .water-panel {
    width: min(280px, calc(100vw - 88px));
  }
}

/* 2D / 3D 切换按钮（右侧竖排中间，白底圆形，文字 3D / 2D） */
.mode-btn {
  position: absolute;
  right: 16px;
  bottom: calc(68px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.5px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.mode-btn:active {
  transform: scale(0.94);
}

/* 3D 缩放级别徽章（右上角，白底黑字，不拦截触摸） */
.zoom-badge {
  position: absolute;
  top: calc(16px + env(safe-area-inset-top, 0px));
  right: 16px;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  pointer-events: none;
}

.mode-btn[disabled] {
  opacity: 0.6;
}

/* 底图切换按钮（右侧竖排最上，与定位按钮同尺寸圆形，仅图标） */
.layer-btn {
  position: absolute;
  right: 16px;
  bottom: calc(120px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.layer-btn:active {
  transform: scale(0.94);
}

/* 建筑编辑按钮：位于 2D / 3D 切换按钮上方，启用时以蓝色描边提示 */
.edit-btn {
  bottom: calc(120px + env(safe-area-inset-bottom, 0px));
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.1s;
}

.edit-btn.active {
  color: #2563eb;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 2px #2563eb;
}

.edit-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 3D 日间 / 蓝调夜景切换按钮：位于建筑编辑按钮正上方，44×44px 触控热区 */
.theme-btn {
  bottom: calc(172px + env(safe-area-inset-bottom, 0px));
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.1s;
}

.theme-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 3D 主要道路流光开关按钮：位于日夜切换按钮正上方，44×44px 触控热区 */
.road-flow-btn {
  bottom: calc(224px + env(safe-area-inset-bottom, 0px));
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.1s;
}

.road-flow-btn.active {
  color: #d97706;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 2px #f59e0b;
}

.road-flow-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 3D 水系动态 Shader 开关按钮：位于道路流光按钮正上方，44×44px 触控热区 */
.river-shader-btn {
  bottom: calc(276px + env(safe-area-inset-bottom, 0px));
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.1s;
}

.river-shader-btn.active {
  color: #0284c7;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 2px #0ea5e9;
}

.river-shader-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 3D 建筑三态渲染切换按钮（真实高度白模 / 楼层立面 Shader / 原始统一高度 10m）：位于水系 Shader 按钮正上方，44×44px 触控热区 */
.building-shader-btn {
  bottom: calc(328px + env(safe-area-inset-bottom, 0px));
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.1s;
}

.building-shader-btn.mode-uniform {
  color: #64748b;
}

.building-shader-btn.mode-height {
  color: #0284c7;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22), 0 0 0 2px #38bdf8;
}

.building-shader-btn.mode-shader,
.building-shader-btn.active {
  color: #7c3aed;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 2px #8b5cf6;
}

.building-shader-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 影像模式下也保持白底，仅图标切换为线条 */

/* 定位按钮（右下角准星） */
.locate-btn {
  position: absolute;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.1s;
}

.locate-btn:active {
  transform: scale(0.94);
}

.locate-btn.locating {
  color: #3b82f6;
  animation: locate-pulse 1s ease-in-out infinite;
}

@keyframes locate-pulse {
  0%, 100% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 0 rgba(59, 130, 246, 0.5); }
  50% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 10px rgba(59, 130, 246, 0); }
}

/* 定位与轻提示（按钮上方；3D 模式下上移避让日夜切换按钮） */
.locate-tip {
  position: absolute;
  right: 16px;
  bottom: calc(172px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.86);
  color: #f8fafc;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: none;
}

.is-3d-mode .locate-tip {
  bottom: calc(380px + env(safe-area-inset-bottom, 0px));
}

/* 点击定位后的坐标显示（单行、底部悬浮，不拦截地图手势） */
.coord-badge {
  position: absolute;
  /* 右侧预留 76px（按钮 44px + 右距 16px + 间隔 16px），避免与右侧按钮重叠 */
  left: calc((100% - 76px) / 2);
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.82);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  color: #f8fafc;
  font-size: 12px;
  font-family: 'Courier New', Courier, monospace;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.coord-row {
  line-height: 1.2;
}

/* 经度与纬度之间的分隔线 */
.coord-row + .coord-row {
  padding-left: 8px;
  border-left: 1px solid rgba(255, 255, 255, 0.25);
}

/* 定位点标记（2D 的 Leaflet divIcon 与 3D 的 MapLibre Marker 共用同一套 DOM/样式） */
.mobile-map :deep(.locate-dot-icon) {
  background: transparent;
  border: none;
}

.mobile-map :deep(.locate-dot) {
  position: relative;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ef4444;
  border: 2px solid #ffffff;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.9);
  box-sizing: border-box;
  /* 向外扩散的光环，形成“闪烁”提示 */
  animation: locate-dot-pulse 1.6s ease-out infinite;
}

@keyframes locate-dot-pulse {
  0%   { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 0 rgba(239, 68, 68, 0.6); }
  70%  { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 14px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 0 rgba(239, 68, 68, 0); }
}

/* 去掉 Leaflet 默认的聚焦描边，保持页面干净 */
.mobile-map:focus,
.mobile-map :deep(.leaflet-container:focus) {
  outline: none;
}

/* 3D 建筑编辑卡片（移动端精致抽屉） */
.building-card {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  max-width: 420px;
  margin: 0 auto;
  z-index: 1010;
  padding: 16px 18px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(226, 232, 240, 0.8);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.25), 0 8px 10px -6px rgba(0, 0, 0, 0.15);
  color: #1e293b;
  user-select: none;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f1f5f9;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.card-title-icon {
  font-size: 16px;
}

.close-card-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #f1f5f9;
  color: #64748b;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
}

.close-card-btn:active {
  background: #e2e8f0;
  color: #0f172a;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}

.info-label {
  color: #64748b;
}

.info-val {
  color: #334155;
  font-size: 13px;
}

.font-mono {
  font-family: 'Courier New', Courier, monospace;
}

.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
}

.badge-baked {
  background: #f1f5f9;
  color: #475569;
}

.badge-edited {
  background: #dbeafe;
  color: #1d4ed8;
}

.floor-edit-section {
  margin-top: 4px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #edf2f7;
}

.floor-edit-label {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  margin-bottom: 8px;
}

.floor-stepper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.step-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 20px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  transition: transform 0.1s, background-color 0.1s;
}

.step-btn:active:not([disabled]) {
  transform: scale(0.92);
  background: #f1f5f9;
}

.step-btn[disabled] {
  opacity: 0.4;
  cursor: not-allowed;
}

.floor-input {
  width: 64px;
  height: 40px;
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  outline: none;
}

.floor-input:focus {
  border-color: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
}

.floor-unit {
  font-size: 14px;
  font-weight: 600;
  color: #64748b;
  margin-left: -4px;
}

.height-calc-tip {
  margin-top: 8px;
  text-align: center;
  font-size: 12px;
  color: #64748b;
}

.height-val {
  color: #2563eb;
  font-size: 14px;
}

.card-footer {
  margin-top: 14px;
}

.save-btn {
  width: 100%;
  height: 42px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);
  transition: background-color 0.15s, transform 0.1s;
}

.save-btn:active:not([disabled]) {
  transform: scale(0.98);
  background: #1d4ed8;
}

.save-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 底部滑入滑出动画 */
.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  transform: translateY(24px);
  opacity: 0;
}

/* ========================================================================== *
 * 深邃翠绿暗夜 3D 模式自适应暗色悬浮控件与编辑抽屉
 * ========================================================================== */
.is-night-3d,
.is-night-3d .gl-map {
  background-color: #041311;
}

.is-night-3d .zoom-badge,
.is-night-3d .mode-btn,
.is-night-3d .layer-btn,
.is-night-3d .locate-btn,
.is-night-3d .water-panel-trigger {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.92) 0%, rgba(6, 22, 26, 0.95) 100%);
  color: #edf7f3;
  border: 1px solid rgba(94, 206, 144, 0.24);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 8px 22px rgba(0, 10, 9, 0.56);
}

.is-night-3d .water-panel-trigger:hover,
.is-night-3d .water-panel-trigger.active {
  color: #6ee7b7;
  border-color: rgba(94, 206, 144, 0.6);
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.55), 0 0 0 1px rgba(94, 206, 144, 0.42);
}

.is-night-3d .water-panel {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.95) 0%, rgba(6, 22, 26, 0.97) 100%);
  border-color: rgba(94, 206, 144, 0.24);
  box-shadow: 0 16px 38px rgba(0, 10, 9, 0.68);
  color: #edf7f3;
}

.is-night-3d .water-panel-header {
  background: rgba(4, 18, 17, 0.72);
  border-bottom-color: rgba(94, 206, 144, 0.16);
}

.is-night-3d .water-panel-title {
  color: #edf7f3;
}

.is-night-3d .water-stage-tag {
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(94, 206, 144, 0.3);
}

.is-night-3d .water-panel-close {
  background: rgba(11, 35, 33, 0.78);
  color: #bed5cd;
}

.is-night-3d .water-panel-close:hover {
  background: rgba(94, 206, 144, 0.16);
  color: #edf7f3;
}

.is-night-3d .water-service-row,
.is-night-3d .water-check-item {
  background: rgba(4, 18, 17, 0.65);
  border-color: rgba(94, 206, 144, 0.18);
  color: #bed5cd;
}

.is-night-3d .water-check-item input[type='checkbox'] {
  accent-color: #34d399;
}

.is-night-3d .water-mini-btn,
.is-night-3d .water-preset-btn {
  background: rgba(11, 35, 33, 0.74);
  border-color: rgba(94, 206, 144, 0.24);
  color: #bed5cd;
}

.is-night-3d .water-mini-btn:hover,
.is-night-3d .water-preset-btn:hover {
  border-color: rgba(94, 206, 144, 0.5);
  color: #edf7f3;
}

.is-night-3d .water-preset-btn.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.9) 0%, rgba(0, 102, 76, 0.72) 100%);
  border-color: rgba(94, 206, 144, 0.52);
  color: #6ee7b7;
}

.is-night-3d .water-slider-head,
.is-night-3d .water-meta-text {
  color: #90afa5;
}

.is-night-3d .water-slider-val {
  color: #5ece90;
}

.is-night-3d .water-slider-group input[type='range'] {
  accent-color: #34d399;
}

.is-night-3d .water-panel-footer {
  border-top-color: rgba(94, 206, 144, 0.16);
}

.is-night-3d .water-fly-btn {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(94, 206, 144, 0.42);
  color: #6ee7b7;
}

.is-night-3d .water-fly-btn:hover {
  background: #10b981;
  color: #031712;
}

.is-night-3d .theme-btn.active {
  color: #fbbf24;
  border-color: rgba(251, 191, 36, 0.45);
}

.is-night-3d .river-shader-btn.active {
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.55), 0 0 0 2px rgba(56, 189, 248, 0.42);
}

.is-night-3d .building-shader-btn.mode-uniform {
  color: #94a3b8;
}

.is-night-3d .building-shader-btn.mode-height {
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.55), 0 0 0 2px rgba(56, 189, 248, 0.42);
}

.is-night-3d .building-shader-btn.mode-shader,
.is-night-3d .building-shader-btn.active {
  color: #a78bfa;
  border-color: rgba(167, 139, 250, 0.65);
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.55), 0 0 0 2px rgba(167, 139, 250, 0.42);
}

.is-night-3d .road-flow-btn.active {
  color: #5ece90;
  border-color: rgba(94, 206, 144, 0.65);
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.55), 0 0 0 2px rgba(94, 206, 144, 0.42);
}

.is-night-3d .edit-btn.active {
  color: #5ece90;
  border-color: rgba(94, 206, 144, 0.7);
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.55), 0 0 0 2px rgba(94, 206, 144, 0.48);
}

.is-night-3d .locate-tip {
  background: rgba(6, 24, 23, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.24);
}

.is-night-3d .building-card {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.95) 0%, rgba(6, 22, 26, 0.97) 100%);
  border-color: rgba(94, 206, 144, 0.24);
  box-shadow: 0 14px 34px rgba(0, 10, 9, 0.68);
  color: #edf7f3;
}

.is-night-3d .card-header {
  border-bottom-color: rgba(94, 206, 144, 0.16);
}

.is-night-3d .card-title,
.is-night-3d .info-val {
  color: #edf7f3;
}

.is-night-3d .info-label,
.is-night-3d .floor-edit-label,
.is-night-3d .floor-unit,
.is-night-3d .height-calc-tip {
  color: #90afa5;
}

.is-night-3d .close-card-btn {
  background: rgba(11, 35, 33, 0.78);
  color: #bed5cd;
}

.is-night-3d .close-card-btn:active {
  background: rgba(94, 206, 144, 0.16);
  color: #edf7f3;
}

.is-night-3d .badge-baked {
  background: rgba(11, 35, 33, 0.8);
  color: #bed5cd;
}

.is-night-3d .badge-edited {
  background: rgba(16, 185, 129, 0.22);
  color: #5ece90;
}

.is-night-3d .floor-edit-section {
  background: rgba(4, 18, 17, 0.72);
  border-color: rgba(94, 206, 144, 0.18);
}

.is-night-3d .step-btn,
.is-night-3d .floor-input {
  background: rgba(4, 18, 17, 0.88);
  border-color: rgba(94, 206, 144, 0.28);
  color: #edf7f3;
}

.is-night-3d .step-btn:active:not([disabled]) {
  background: rgba(94, 206, 144, 0.16);
}

.is-night-3d .height-val {
  color: #5ece90;
}

.is-night-3d .save-btn {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  color: #031712;
  font-weight: 700;
  box-shadow: 0 4px 14px rgba(52, 211, 153, 0.32);
}

.is-night-3d .save-btn:active:not([disabled]) {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
}
</style>
