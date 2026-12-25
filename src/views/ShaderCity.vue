<template>
  <!-- ShaderCity 桌面浏览器版：完整继承 /mobile?desktop=1 双引擎能力，并集成 Toomap 动态水系 Shader -->
  <div ref="pageRef" class="shader-city-page" :class="{ 'is-3d-mode': is3D, 'is-night-3d': is3D && isNight3D }">
    <div v-show="!is3D" ref="mapContainer" class="city-map"></div>

    <!-- 3D 地图容器（MapLibre GL）：与 Leaflet 容器互斥显示，实例常驻不销毁 -->
    <div v-show="is3D" ref="glContainer" class="city-map gl-map"></div>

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
              <span class="water-meta-text">GU5N3Y · {{ meshStatsText }}</span>
              <button type="button" class="water-fly-btn" @click="flyToJinjiang">定位锦江</button>
            </div>
          </div>
        </aside>
      </transition>
    </div>

    <!-- 3D 模式下显示当前缩放级别（右上角，圆形） -->
    <div v-if="is3D" class="zoom-badge" title="当前缩放级别">{{ zoomText }}</div>

    <!-- 底部居中 3D 着色器元素坞站（道路 / 水系 / 建筑）及弹出效果标签面板 -->
    <div
      v-if="is3D && !is3DLoading && !(isEditingBuilding && selectedBuilding)"
      ref="shaderDockRef"
      class="shader-dock-wrap"
    >
      <!-- 弹出式 Shader 效果标签抽屉 -->
      <transition name="shader-popover-rise">
        <section
          v-if="activeDockCategory"
          class="shader-popover"
          :aria-label="activeDockCategory.title + '着色器效果选择'"
        >
          <header class="shader-popover-head">
            <div class="shader-popover-heading">
              <span class="shader-popover-title">{{ activeDockCategory.title }}</span>
              <span class="shader-popover-sep" aria-hidden="true">·</span>
              <span class="shader-popover-hint">{{ activeDockCategory.hint }}</span>
            </div>
            <div class="shader-popover-actions">
              <button
                v-if="activeDockCategory.key === 'water'"
                type="button"
                class="shader-popover-link"
                @click="openWaterDetailPanel"
              >精细调参</button>
              <button
                type="button"
                class="shader-popover-close"
                title="收起效果面板"
                aria-label="收起效果面板"
                @click="closeShaderDock"
              >✕</button>
            </div>
          </header>

          <div class="shader-tag-grid">
            <button
              v-for="tag in activeDockCategory.tags"
              :key="tag.id"
              type="button"
              class="shader-tag-card"
              :class="{ active: isShaderTagActive(activeDockCategory.key, tag.id) }"
              :disabled="isSavingBuilding"
              :aria-pressed="isShaderTagActive(activeDockCategory.key, tag.id)"
              @click="applyShaderTag(activeDockCategory.key, tag.id)"
            >
              <span class="shader-tag-thumb" :class="tag.fallbackClass">
                <img
                  v-if="!brokenImgKeys[tag.imgKey]"
                  :src="tag.img"
                  :alt="tag.label"
                  class="shader-tag-img"
                  :class="tag.imgClass"
                  referrerPolicy="no-referrer"
                  @error="markShaderImgBroken(tag.imgKey)"
                />
                <span class="shader-tag-scrim" aria-hidden="true"></span>
                <span
                  v-if="isShaderTagActive(activeDockCategory.key, tag.id)"
                  class="shader-tag-check"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M3.2 8.4 6.5 11.6 12.8 4.8" />
                  </svg>
                </span>
              </span>
              <span class="shader-tag-meta">
                <span class="shader-tag-name">{{ tag.label }}</span>
                <span class="shader-tag-desc">{{ tag.desc }}</span>
              </span>
            </button>
          </div>
        </section>
      </transition>

      <!-- 底部居中三元素入口：道路 / 水系 / 建筑 -->
      <nav class="shader-dock-bar" aria-label="城市三维着色器元素">
        <button
          v-for="cat in shaderDockCategories"
          :key="cat.key"
          type="button"
          class="shader-dock-item"
          :class="{
            open: activeShaderDock === cat.key,
            'has-shader': cat.isShaderActive
          }"
          :disabled="isSavingBuilding"
          :aria-expanded="activeShaderDock === cat.key"
          :title="cat.title + ' · 当前：' + cat.activeLabel + '（点击展开着色器效果）'"
          @click="toggleShaderDockCategory(cat.key)"
        >
          <span class="shader-dock-thumb" :class="cat.fallbackClass">
            <img
              v-if="!brokenImgKeys[cat.imgKey]"
              :src="cat.defaultImg"
              :alt="cat.title"
              class="shader-dock-img"
              referrerPolicy="no-referrer"
              @error="markShaderImgBroken(cat.imgKey)"
            />
            <span class="shader-dock-scrim" aria-hidden="true"></span>
            <span class="shader-dock-chevron" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 10 8 6l4 4" />
              </svg>
            </span>
            <span class="shader-dock-overlay">
              <span class="shader-dock-title">{{ cat.title }}</span>
              <span class="shader-dock-state">{{ cat.activeLabel }}</span>
            </span>
          </span>
        </button>
      </nav>
    </div>

    <!-- 3D 日间 / 蓝调夜景切换：位于建筑编辑按钮正上方 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn theme-btn"
      :class="{ active: isNight3D }"
      :disabled="isSavingBuilding"
      :title="isNight3D ? '切换到现代写实日间' : '切换到蓝调夜景'"
      :aria-label="isNight3D ? '切换到现代写实日间' : '切换到蓝调夜景'"
      :aria-pressed="isNight3D"
      @click="toggle3DTheme"
    >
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
      :title="is3D ? '切换到 2D 地图' : '切换到 3D 地图'"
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
      :title="isEditingBuilding ? '关闭建筑编辑' : '开启建筑编辑'"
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

    <!-- 底图切换：矢量 <-> 影像（仅 2D 模式显示） -->
    <button
      v-if="!is3D"
      type="button"
      class="layer-btn"
      :title="isSatellite ? '切换到矢量底图' : '切换到影像底图'"
      :aria-label="isSatellite ? '切换到矢量底图' : '切换到影像底图'"
      @click="toggleBaseLayer"
    >
      <svg v-if="!isSatellite" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 7 9 3 4.5 7.5l4 4" />
        <path d="M17 11l4 4-4.5 4.5-4-4" />
        <path d="M7.5 11.5l5 5L18 11l-5-5z" />
        <path d="M16 8l3-3" />
        <path d="M9 21a6 6 0 0 0-6-6" />
        <path d="M9 16a1 1 0 0 0-1-1" />
      </svg>
      <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 18.5 9 8l4 6.5 2.5-3.5 5 7.5" />
        <circle cx="9" cy="8" r="1.3" />
        <circle cx="15.5" cy="11" r="1.3" />
      </svg>
    </button>

    <!-- 定位按钮：获取当前位置并居中显示 -->
    <button
      type="button"
      class="locate-btn"
      :class="{ locating: isLocating }"
      title="定位到当前位置"
      aria-label="定位到当前位置"
      @click="locateToCurrentPosition"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.2v2.6M12 19.2v2.6M2.2 12h2.6M19.2 12h2.6" />
      </svg>
    </button>

    <!-- 轻提示（定位失败、开关切换等） -->
    <div v-if="locateError" class="locate-tip">{{ locateError }}</div>

    <!-- 点击定位后的坐标显示 -->
    <div v-if="locatedPoint && !is3D" class="coord-badge">
      <span class="coord-row">经度 {{ locatedPoint.lngText }}</span>
      <span class="coord-row">纬度 {{ locatedPoint.latText }}</span>
    </div>

    <!-- 3D 建筑编辑浮层（桌面端居中偏下卡片） -->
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
            title="关闭"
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
                title="减少 1 层"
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
                title="增加 1 层"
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
  registerBuildingFacadeImages,
  apply3dSceneTheme,
  applyBuildingRenderMode,
  describeBuildingStyleByFloors,
  ROAD_FLOW_LAYER_ID,
  createRoadFlowShaderLayer
} from '@/utils/map3d'
import { ROAD_FLOW_STYLES } from '@/utils/roadFlowShaderLayer'
import roadDefaultImg from '@/assets/images/shader_road_default_1798203191691.jpg'
import roadFlowImg from '@/assets/images/shader_road_flow_1798203192460.jpg'
import waterDefaultImg from '@/assets/images/shader_water_default_1798203192114.jpg'
import waterRippleImg from '@/assets/images/shader_water_ripple_1798203191831.jpg'
import buildingModelImg from '@/assets/images/shader_building_model_1798203193929.jpg'
import buildingFacadeImg from '@/assets/images/shader_building_facade_1798203194541.jpg'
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

// 初始定位：成都市，zoom 10（与 /mobile?desktop=1 保持一致）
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
const glContainer = ref(null)
const is3D = ref(false)
const is3DLoading = ref(false)
const zoomLevel = ref(INIT_ZOOM)
const zoomText = computed(() => zoomLevel.value.toFixed(1))
const locatedPoint = ref(null)
const isLocating = ref(false)
const locateError = ref('')
const isSatellite = ref(false)

// 3D 场景视觉主题：day（现代写实日间）| night（蓝调夜景）
const sceneTheme = ref(BUILDING_THEMES.DAY)
const isNight3D = computed(() => sceneTheme.value === BUILDING_THEMES.NIGHT)
// 3D 主要道路 Shader 流光默认开启及当前风格
const isRoadFlowEnabled = ref(true)
const roadFlowStyle = ref(ROAD_FLOW_STYLES.CLASSIC)
// 3D 建筑三态渲染模式：uniform（原始统一高度 10m，默认）| height（真实高度白模）| shader（楼层立面 Shader）
const buildingMode = ref(BUILDING_RENDER_MODES.UNIFORM)
const isBuildingShaderEnabled = computed(() => buildingMode.value === BUILDING_RENDER_MODES.SHADER)
const buildingModeMeta = computed(() => {
  if (buildingMode.value === BUILDING_RENDER_MODES.SHADER) {
    return {
      label: '楼层立面',
      nextHint: '切换至原始统一高度（10m）',
      modeClass: 'mode-shader active'
    }
  }
  if (buildingMode.value === BUILDING_RENDER_MODES.UNIFORM) {
    return {
      label: '原始体块',
      nextHint: '切换至真实高度白模',
      modeClass: 'mode-uniform'
    }
  }
  return {
    label: '真实白模',
    nextHint: '切换至楼层立面 Shader',
    modeClass: 'mode-height'
  }
})

// 底部三元素着色器坞站状态（road | water | building | null）
const shaderDockRef = ref(null)
const activeShaderDock = ref(null)
const brokenImgKeys = reactive({})

const markShaderImgBroken = (key) => {
  if (key) brokenImgKeys[key] = true
}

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

const roadActiveLabel = computed(() => {
  if (!isRoadFlowEnabled.value) return '原始道路'
  if (roadFlowStyle.value === ROAD_FLOW_STYLES.CRIMSON) return '晚高峰焰流'
  if (roadFlowStyle.value === ROAD_FLOW_STYLES.EMERALD) return '翡翠光脉'
  return '金青流光'
})

const waterActiveLabel = computed(() => {
  if (!shaderState.enabled) return '静态水系'
  const found = presetOptions.find((item) => item.key === shaderState.preset)
  return found ? found.label : '清新浅蓝'
})

const shaderDockCategories = computed(() => [
  {
    key: 'road',
    title: '道路',
    hint: '选择城市主干路网实时流光着色器',
    defaultImg: roadDefaultImg,
    imgKey: 'dock-road',
    fallbackClass: 'fallback-road',
    activeLabel: roadActiveLabel.value,
    isShaderActive: isRoadFlowEnabled.value,
    tags: [
      {
        id: 'off',
        label: '原始道路',
        desc: '关闭流光 · 矢量路网',
        img: roadDefaultImg,
        imgKey: 'tag-road-off',
        imgClass: '',
        fallbackClass: 'fallback-road'
      },
      {
        id: ROAD_FLOW_STYLES.CLASSIC,
        label: '金青流光',
        desc: '双向多车道 · 精雕边轨',
        img: roadFlowImg,
        imgKey: 'tag-road-classic',
        imgClass: '',
        fallbackClass: 'fallback-road-flow'
      },
      {
        id: ROAD_FLOW_STYLES.CRIMSON,
        label: '晚高峰焰流',
        desc: '耀金车头 · 赤红尾灯热浪',
        img: roadFlowImg,
        imgKey: 'tag-road-crimson',
        imgClass: 'tone-road-crimson',
        fallbackClass: 'fallback-road-crimson'
      },
      {
        id: ROAD_FLOW_STYLES.EMERALD,
        label: '翡翠光脉',
        desc: '光纤脉冲 · 雷达波扫描',
        img: roadFlowImg,
        imgKey: 'tag-road-emerald',
        imgClass: 'tone-road-emerald',
        fallbackClass: 'fallback-road-emerald'
      }
    ]
  },
  {
    key: 'water',
    title: '水系',
    hint: '放大至 14 级以上激活流体波纹着色器',
    defaultImg: waterDefaultImg,
    imgKey: 'dock-water',
    fallbackClass: 'fallback-water',
    activeLabel: waterActiveLabel.value,
    isShaderActive: shaderState.enabled,
    tags: [
      {
        id: 'off',
        label: '静态水系',
        desc: '原生平面水体底图',
        img: waterDefaultImg,
        imgKey: 'tag-water-off',
        imgClass: '',
        fallbackClass: 'fallback-water'
      },
      {
        id: 'freshBlue',
        label: '清新浅蓝',
        desc: '清透流波 · 自然日色',
        img: waterRippleImg,
        imgKey: 'tag-water-fresh',
        imgClass: 'tone-water-fresh',
        fallbackClass: 'fallback-water-fresh'
      },
      {
        id: 'jadeCyan',
        label: '翡翠碧波',
        desc: '玉青水色 · 柔光涟漪',
        img: waterRippleImg,
        imgKey: 'tag-water-jade',
        imgClass: 'tone-water-jade',
        fallbackClass: 'fallback-water-jade'
      },
      {
        id: 'clearSky',
        label: '晴空湛蓝',
        desc: '湛蓝波脊 · 晶莹高光',
        img: waterRippleImg,
        imgKey: 'tag-water-sky',
        imgClass: 'tone-water-sky',
        fallbackClass: 'fallback-water-sky'
      }
    ]
  },
  {
    key: 'building',
    title: '建筑',
    hint: '放大至 15 级以上切换三维建筑着色方案',
    defaultImg: buildingModelImg,
    imgKey: 'dock-building',
    fallbackClass: 'fallback-building',
    activeLabel: buildingModeMeta.value.label,
    isShaderActive: buildingMode.value !== BUILDING_RENDER_MODES.UNIFORM,
    tags: [
      {
        id: BUILDING_RENDER_MODES.UNIFORM,
        label: '原始体块',
        desc: '统一 10m 建筑素模',
        img: buildingModelImg,
        imgKey: 'tag-building-uniform',
        imgClass: 'tone-building-uniform',
        fallbackClass: 'fallback-building'
      },
      {
        id: BUILDING_RENDER_MODES.HEIGHT,
        label: '真实白模',
        desc: '实测层高 · 立体体块',
        img: buildingModelImg,
        imgKey: 'tag-building-height',
        imgClass: 'tone-building-height',
        fallbackClass: 'fallback-building-height'
      },
      {
        id: BUILDING_RENDER_MODES.SHADER,
        label: '楼层立面',
        desc: '五档层数 · 窗格幕墙',
        img: buildingFacadeImg,
        imgKey: 'tag-building-shader',
        imgClass: '',
        fallbackClass: 'fallback-building-facade'
      }
    ]
  }
])

const activeDockCategory = computed(() =>
  shaderDockCategories.value.find((item) => item.key === activeShaderDock.value) || null
)

// 3D 建筑点选与层数编辑状态
const selectedBuilding = ref(null)
const selectedBuildingId = ref(null)
const isSavingBuilding = ref(false)
const isEditingBuilding = ref(false)
const selectedBuildingStyleLabel = computed(() =>
  selectedBuilding.value ? describeBuildingStyleByFloors(selectedBuilding.value.floors) : ''
)

let map = null
let glMap = null
let roadFlowLayer = null
let riverWaterLayer = null
let dirCache = null
let locateMarker = null
let locateMarker3d = null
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

// 底图图层实例
let vecLayer = null
let cvaLayer = null
let imgLayer = null
let ciaLayer = null

// =====================================================================
// 水系切片协议、LRU 缓存与动态流场烘焙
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
        console.error('[ShaderCity] 水系解析失败:', key, err)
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

// =====================================================================
// 原 /mobile?desktop=1 完整双引擎交互逻辑（桌面浏览器适配）
// =====================================================================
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

const setBuildingRenderMode = (nextMode) => {
  if (!is3D.value || isSavingBuilding.value) return
  buildingMode.value = nextMode
  if (glMap) {
    if (nextMode === BUILDING_RENDER_MODES.SHADER) {
      registerBuildingFacadeImages(glMap)
    }
    applyBuildingRenderMode(glMap, buildingMode.value, sceneTheme.value, {
      buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
      floorsProp: BUILDING_FLOORS_PROP,
      heightProp: BUILDING_HEIGHT_PROP,
      defaultHeight: DEFAULT_BUILDING_HEIGHT,
      uniformHeight: UNIFORM_BUILDING_HEIGHT
    })
    glMap.triggerRepaint()
  }
  showLocateError(`建筑渲染：${buildingModeMeta.value.label}`)
}

const toggleShaderDockCategory = (key) => {
  if (!is3D.value || isSavingBuilding.value) return
  activeShaderDock.value = activeShaderDock.value === key ? null : key
}

const closeShaderDock = () => {
  activeShaderDock.value = null
}

const openWaterDetailPanel = () => {
  isWaterPanelOpen.value = true
  activeShaderDock.value = null
}

const isShaderTagActive = (categoryKey, tagId) => {
  if (categoryKey === 'road') {
    if (tagId === 'off') return !isRoadFlowEnabled.value
    return isRoadFlowEnabled.value && roadFlowStyle.value === tagId
  }
  if (categoryKey === 'water') {
    if (tagId === 'off') return !shaderState.enabled
    return shaderState.enabled && shaderState.preset === tagId
  }
  if (categoryKey === 'building') {
    return buildingMode.value === tagId
  }
  return false
}

const applyShaderTag = (categoryKey, tagId) => {
  if (!is3D.value || isSavingBuilding.value) return

  if (categoryKey === 'road') {
    if (tagId === 'off') {
      isRoadFlowEnabled.value = false
      if (roadFlowLayer) roadFlowLayer.setEnabled(false)
      showLocateError('道路渲染：原始道路')
    } else {
      roadFlowStyle.value = tagId
      isRoadFlowEnabled.value = true
      if (roadFlowLayer) {
        roadFlowLayer.setStyle(tagId)
        roadFlowLayer.setEnabled(true)
      }
      showLocateError(`道路着色器：${roadActiveLabel.value}`)
    }
    return
  }

  if (categoryKey === 'water') {
    if (tagId === 'off') {
      shaderState.enabled = false
      triggerGlRepaint()
      showLocateError('水系渲染：静态水系')
    } else {
      shaderState.preset = tagId
      shaderState.enabled = true
      triggerGlRepaint()
      showLocateError(`水系着色器：${waterActiveLabel.value}`)
    }
    return
  }

  if (categoryKey === 'building') {
    setBuildingRenderMode(tagId)
  }
}

const handleDocumentPointerDown = (evt) => {
  if (!activeShaderDock.value) return
  if (shaderDockRef.value && shaderDockRef.value.contains(evt.target)) return
  activeShaderDock.value = null
}

const handleDocumentKeyDown = (evt) => {
  if (evt.key === 'Escape' && activeShaderDock.value) {
    activeShaderDock.value = null
  }
}

const handleBuildingClick = (e) => {
  if (!isEditingBuilding.value || isSavingBuilding.value || !e.features || !e.features.length) return
  const feature = e.features[0]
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

const handleFloorInput = () => {
  if (isSavingBuilding.value || !selectedBuilding.value) return
  let val = parseInt(selectedBuilding.value.floors, 10)
  if (isNaN(val) || val < 1) val = 1
  if (val > 150) val = 150
  selectedBuilding.value.floors = val
  selectedBuilding.value.height = parseFloat((val * 3.0).toFixed(1))
}

const changeFloors = (delta) => {
  if (isSavingBuilding.value || !selectedBuilding.value) return
  const next = Math.max(1, Math.min(150, (selectedBuilding.value.floors || 1) + delta))
  selectedBuilding.value.floors = next
  selectedBuilding.value.height = parseFloat((next * 3.0).toFixed(1))
}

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

    if (!selectedBuilding.value || selectedBuilding.value.gid !== gid || selectedBuildingId.value !== buildingId) {
      showLocateError('保存成功，但当前选中建筑已切换')
      return
    }

    building.height_src = 'edited'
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

const buildTdtUrl = (layer) => {
  return (
    `https://t{s}.tianditu.gov.cn/${layer}_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0` +
    `&LAYER=${layer}&STYLE=default&TILEMATRIXSET=c` +
    `&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${TDT_TK}`
  )
}

const createTdtLayer = (layer) => {
  return L.tileLayer(buildTdtUrl(layer), {
    subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    zoomOffset: 1
  })
}

const handleResize = () => {
  if (map) map.invalidateSize({ animate: false })
  if (glMap) glMap.resize()
}

const formatCoord = (value) => value.toFixed(6)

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

const showLocateError = (message) => {
  locateError.value = message
  if (errorTimer) clearTimeout(errorTimer)
  errorTimer = setTimeout(() => {
    locateError.value = ''
  }, 2600)
}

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

      map.setView(latlng, Math.max(map.getZoom(), 15))
      updateLocateMarker(latlng)

      if (glMap) {
        glMap.easeTo({
          center: [longitude, latitude],
          zoom: Math.min(Math.max(glMap.getZoom(), 14), TILE_3D_MAXZOOM)
        })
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

const toggleBaseLayer = () => {
  if (!map) return
  isSatellite.value = !isSatellite.value

  if (isSatellite.value) {
    if (map.hasLayer(vecLayer)) map.removeLayer(vecLayer)
    if (map.hasLayer(cvaLayer)) map.removeLayer(cvaLayer)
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

const enter3D = async () => {
  if (!glContainer.value) return

  const center = map ? map.getCenter() : L.latLng(CHENGDU_CENTER)
  const zoom = Math.min(map ? map.getZoom() : INIT_ZOOM, TILE_3D_MAXZOOM)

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
    console.log('[ShaderCity 3D] 瓦片源:', describeTile3dSource())
    if (hiddenIconLayers.length) {
      console.log('[ShaderCity 3D] 已隐藏纯图标图层（本地无 sprite）:', hiddenIconLayers.join(', '))
    }

    dirCache = createRiverDirCache()
    riverWaterLayer = createRiverWaterLayer(shaderState)

    glMap = new maplibregl.Map({
      container: glContainer.value,
      style,
      center: [center.lng, center.lat],
      zoom,
      pitch: 50,
      bearing: -12,
      minZoom: TILE_3D_MINZOOM,
      maxZoom: TILE_3D_MAXZOOM,
      maxPitch: 60,
      attributionControl: false,
      localIdeographFontFamily: false,
      antialias: true,
      dragRotate: true,
      pitchWithRotate: true,
      touchPitch: true
    })

    const mountRoadFlowLayer = () => {
      if (!glMap) return
      if (!roadFlowLayer) {
        roadFlowLayer = createRoadFlowShaderLayer({
          map: glMap,
          expresswayLayerIds: majorRoadLayers.expresswayLayerIds,
          arterialLayerIds: majorRoadLayers.arterialLayerIds,
          initialTheme: sceneTheme.value,
          initialStyle: roadFlowStyle.value,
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
        roadFlowLayer.setStyle(roadFlowStyle.value)
        roadFlowLayer.setEnabled(isRoadFlowEnabled.value)
        roadFlowLayer.setActive(is3D.value)
      }
      await probeTileServiceOnce()
      if (!isDisposed) {
        rebuildViewportRiverScene()
      }
    })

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

    if (zoom < BUILDING_MIN_ZOOM) {
      showLocateError('放大到 14 级体验水系 Shader，15 级查看 3D 建筑')
    }

    zoomLevel.value = glMap.getZoom()
    wasInShaderZoom = zoomLevel.value >= SHADER_MIN_ZOOM
    glMap.on('zoom', handleZoomChange)
    glMap.on('moveend', scheduleViewportRebuild)
    glMap.on('zoomend', scheduleViewportRebuild)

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

    glMap.on('click', (e) => {
      if (!isEditingBuilding.value || !glMap) return
      const activeLayers = DYNAMIC_BUILDING_PICKABLE_LAYER_IDS.filter((id) => glMap.getLayer(id))
      if (!activeLayers.length) return
      const features = glMap.queryRenderedFeatures(e.point, { layers: activeLayers })
      if (!features || !features.length) {
        closeBuildingEdit()
      }
    })

    let tileSourceWarned = false
    glMap.on('error', (e) => {
      if (tileSourceWarned) return
      const msg = (e && e.error && e.error.message) || ''
      const src = describeTile3dSource()
      const failedUrl = e && e.sourceId === DYNAMIC_BUILDING_SOURCE_ID ? src.dynamicBuildingUrl : src.url

      if (msg.includes('404') || msg.includes('Failed to fetch')) {
        tileSourceWarned = true
        console.warn('[ShaderCity 3D] 瓦片请求失败（404/网络）。当前源:', failedUrl)
        return
      }

      if (/Unimplemented type|not valid|Failed to parse|Could not parse/i.test(msg)) {
        tileSourceWarned = true
        console.error(
          '[ShaderCity 3D] 瓦片源返回的不是 MVT 数据。\n' +
          '  当前源: ' + failedUrl + '\n' +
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

  if (locatedPoint.value) {
    updateLocateMarker3d(locatedPoint.value.lng, locatedPoint.value.lat)
  }
}

const exit3D = () => {
  closeBuildingEdit()
  isEditingBuilding.value = false
  isWaterPanelOpen.value = false
  activeShaderDock.value = null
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
    console.error('[ShaderCity 3D] 初始化失败:', err)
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
    zoomControl: false,
    attributionControl: false
  })

  vecLayer = createTdtLayer('vec').addTo(map)
  cvaLayer = createTdtLayer('cva').addTo(map)
  map.on('click', handleMapClick)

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
  document.addEventListener('pointerdown', handleDocumentPointerDown)
  window.addEventListener('keydown', handleDocumentKeyDown)
})

onBeforeUnmount(() => {
  isDisposed = true
  shaderState.active = false
  window.removeEventListener('resize', handleResize)
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  window.removeEventListener('keydown', handleDocumentKeyDown)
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
.shader-city-page {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #e8eef3;
}

.city-map {
  width: 100%;
  height: 100%;
}

.gl-map {
  background-color: #e8eef3;
}

/* ---------- 左上角水体参数折叠触发器与面板 ---------- */
.water-panel-anchor {
  position: absolute;
  top: 16px;
  left: 16px;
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

/* ---------- 右侧悬浮工具按钮栈（浏览器端无 safe-area 偏移） ---------- */
.mode-btn,
.layer-btn,
.locate-btn {
  position: absolute;
  right: 16px;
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
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.24);
  cursor: pointer;
  transition: color 0.2s, background-color 0.2s, box-shadow 0.2s, transform 0.14s;
}

.mode-btn:hover:not([disabled]),
.layer-btn:hover:not([disabled]),
.locate-btn:hover:not([disabled]) {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
}

.mode-btn:active:not([disabled]),
.layer-btn:active:not([disabled]),
.locate-btn:active:not([disabled]) {
  transform: scale(0.94);
}

.mode-btn {
  bottom: 68px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.mode-btn[disabled],
.layer-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

.layer-btn {
  bottom: 120px;
}

.edit-btn {
  bottom: 120px;
}

.edit-btn.active {
  color: #2563eb;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 2px #2563eb;
}

.theme-btn {
  bottom: 172px;
}

.locate-btn {
  bottom: 16px;
}

.locate-btn.locating {
  color: #3b82f6;
  animation: locate-pulse 1s ease-in-out infinite;
}

@keyframes locate-pulse {
  0%, 100% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 0 rgba(59, 130, 246, 0.5); }
  50% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 10px rgba(59, 130, 246, 0); }
}

/* ---------- 底部居中 3D 着色器三元素坞站与弹出效果标签 ---------- */
.shader-dock-wrap {
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  z-index: 1005;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: calc(100% - 148px);
  pointer-events: none;
  user-select: none;
}

.shader-dock-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(15, 23, 42, 0.09);
  box-shadow: 0 12px 30px -6px rgba(15, 23, 42, 0.22);
  pointer-events: auto;
}

.shader-dock-item {
  position: relative;
  display: block;
  width: 118px;
  height: 70px;
  padding: 0;
  border: 1.5px solid rgba(15, 23, 42, 0.08);
  border-radius: 10px;
  background: #0f172a;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s ease, box-shadow 0.18s ease;
}

.shader-dock-item:hover:not([disabled]) {
  transform: translateY(-2px);
  border-color: rgba(15, 23, 42, 0.26);
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.18);
}

.shader-dock-item:focus-visible {
  outline: 2px solid #0284c7;
  outline-offset: 2px;
}

.shader-dock-item.has-shader {
  border-color: rgba(2, 132, 199, 0.62);
}

.shader-dock-item.open {
  border-color: #0284c7;
  box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.22), 0 10px 20px rgba(15, 23, 42, 0.22);
  transform: translateY(-2px);
}

.shader-dock-item[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

.shader-dock-thumb {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
}

.shader-dock-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
}

.shader-dock-item:hover .shader-dock-img,
.shader-dock-item.open .shader-dock-img {
  transform: scale(1.06);
}

.shader-dock-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to top,
    rgba(7, 13, 24, 0.88) 0%,
    rgba(7, 13, 24, 0.42) 52%,
    rgba(7, 13, 24, 0.08) 100%
  );
  pointer-events: none;
}

.shader-dock-chevron {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: rgba(7, 13, 24, 0.46);
  color: rgba(248, 250, 252, 0.9);
  transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.18s ease;
}

.shader-dock-item.open .shader-dock-chevron {
  transform: rotate(180deg);
  background: rgba(2, 132, 199, 0.88);
  color: #ffffff;
}

.shader-dock-overlay {
  position: absolute;
  left: 9px;
  right: 9px;
  bottom: 7px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  text-align: left;
  pointer-events: none;
}

.shader-dock-title {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.02em;
  color: #ffffff;
  white-space: nowrap;
}

.shader-dock-state {
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.2;
  color: rgba(226, 232, 240, 0.88);
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 弹出效果标签抽屉 */
.shader-popover {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(15, 23, 42, 0.1);
  box-shadow: 0 18px 40px -8px rgba(15, 23, 42, 0.26);
  max-width: 100%;
}

.shader-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 2px;
}

.shader-popover-heading {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.shader-popover-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  flex-shrink: 0;
}

.shader-popover-sep {
  color: #94a3b8;
  font-size: 12px;
}

.shader-popover-hint {
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.shader-popover-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.shader-popover-link {
  border: none;
  background: transparent;
  padding: 4px 6px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #0284c7;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.shader-popover-link:hover {
  background: rgba(2, 132, 199, 0.1);
  color: #0369a1;
}

.shader-popover-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.06);
  color: #475569;
  font-size: 11px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.shader-popover-close:hover {
  background: rgba(15, 23, 42, 0.12);
  color: #0f172a;
}

.shader-tag-grid {
  display: flex;
  align-items: stretch;
  gap: 10px;
  overflow-x: auto;
  scrollbar-width: thin;
}

.shader-tag-card {
  display: flex;
  flex-direction: column;
  width: 132px;
  flex-shrink: 0;
  padding: 0;
  border-radius: 10px;
  border: 1.5px solid rgba(15, 23, 42, 0.09);
  background: #f8fafc;
  overflow: hidden;
  cursor: pointer;
  text-align: left;
  transition: transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.shader-tag-card:hover:not([disabled]) {
  transform: translateY(-2px);
  border-color: rgba(2, 132, 199, 0.45);
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.12);
}

.shader-tag-card:focus-visible {
  outline: 2px solid #0284c7;
  outline-offset: 2px;
}

.shader-tag-card.active {
  border-color: #0284c7;
  background: #f0f9ff;
  box-shadow: 0 0 0 1px rgba(2, 132, 199, 0.25), 0 8px 18px rgba(2, 132, 199, 0.16);
}

.shader-tag-thumb {
  position: relative;
  display: block;
  width: 100%;
  height: 82px;
  overflow: hidden;
  background: #1e293b;
}

.shader-tag-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.26s cubic-bezier(0.16, 1, 0.3, 1);
}

.shader-tag-card:hover .shader-tag-img {
  transform: scale(1.06);
}

.shader-tag-img.tone-road-crimson {
  filter: hue-rotate(-36deg) saturate(1.36) contrast(1.08);
}

.shader-tag-img.tone-road-emerald {
  filter: hue-rotate(116deg) saturate(1.18) brightness(1.04);
}

.shader-tag-img.tone-water-fresh {
  filter: saturate(0.96) brightness(1.05);
}

.shader-tag-img.tone-water-jade {
  filter: hue-rotate(-20deg) saturate(1.24);
}

.shader-tag-img.tone-water-sky {
  filter: hue-rotate(16deg) saturate(1.26) contrast(1.05);
}

.shader-tag-img.tone-building-uniform {
  object-position: 18% 82%;
  transform: scale(1.24);
  filter: saturate(0.75) brightness(1.03);
}

.shader-tag-card:hover .shader-tag-img.tone-building-uniform {
  transform: scale(1.3);
}

.shader-tag-img.tone-building-height {
  object-position: 62% 34%;
  filter: contrast(1.06);
}

.shader-tag-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(15, 23, 42, 0.22) 0%, transparent 45%);
  pointer-events: none;
}

.shader-tag-check {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: #0284c7;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(2, 132, 199, 0.45);
}

.shader-tag-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px 8px;
}

.shader-tag-name {
  font-size: 12.5px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
  white-space: nowrap;
}

.shader-tag-desc {
  font-size: 10.5px;
  color: #64748b;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.shader-tag-card.active .shader-tag-name {
  color: #0369a1;
}

/* 图片加载兜底渐变（Zero-Broken-Image） */
.fallback-road {
  background: linear-gradient(135deg, #475569 0%, #1e293b 100%);
}
.fallback-road-flow {
  background: linear-gradient(135deg, #0f172a 0%, #b45309 55%, #0284c7 100%);
}
.fallback-road-crimson {
  background: linear-gradient(135deg, #1f1018 0%, #be123c 60%, #d97706 100%);
}
.fallback-road-emerald {
  background: linear-gradient(135deg, #042f2e 0%, #059669 60%, #0891b2 100%);
}
.fallback-water {
  background: linear-gradient(135deg, #bae6fd 0%, #7dd3fc 100%);
}
.fallback-water-fresh {
  background: linear-gradient(135deg, #38bdf8 0%, #7dd3fc 100%);
}
.fallback-water-jade {
  background: linear-gradient(135deg, #14b8a6 0%, #5eead4 100%);
}
.fallback-water-sky {
  background: linear-gradient(135deg, #2563eb 0%, #60a5fa 100%);
}
.fallback-building {
  background: linear-gradient(135deg, #cbd5e1 0%, #94a3b8 100%);
}
.fallback-building-height {
  background: linear-gradient(135deg, #e2e8f0 0%, #64748b 100%);
}
.fallback-building-facade {
  background: linear-gradient(135deg, #334155 0%, #64748b 50%, #b45309 100%);
}

.shader-popover-rise-enter-active,
.shader-popover-rise-leave-active {
  transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.shader-popover-rise-enter-from,
.shader-popover-rise-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .shader-dock-item,
  .shader-dock-img,
  .shader-tag-card,
  .shader-tag-img,
  .shader-popover-rise-enter-active,
  .shader-popover-rise-leave-active {
    transition: none;
  }
}

/* 3D 缩放级别徽章（右上角） */
.zoom-badge {
  position: absolute;
  top: 16px;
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
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.24);
  pointer-events: none;
}

/* 轻提示（位于右侧按钮栈上方） */
.locate-tip {
  position: absolute;
  right: 16px;
  bottom: 172px;
  z-index: 1000;
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.88);
  color: #f8fafc;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.24);
}

.is-3d-mode .locate-tip {
  bottom: 228px;
}

/* 点击定位后的坐标显示 */
.coord-badge {
  position: absolute;
  left: calc((100% - 76px) / 2);
  bottom: 16px;
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.84);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.32);
  color: #f8fafc;
  font-size: 12px;
  font-family: 'JetBrains Mono', 'Courier New', Courier, monospace;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.coord-row {
  line-height: 1.2;
}

.coord-row + .coord-row {
  padding-left: 8px;
  border-left: 1px solid rgba(255, 255, 255, 0.25);
}

/* 定位点标记（2D Leaflet 与 3D MapLibre 共用） */
.city-map :deep(.locate-dot-icon) {
  background: transparent;
  border: none;
}

.city-map :deep(.locate-dot) {
  position: relative;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ef4444;
  border: 2px solid #ffffff;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.9);
  box-sizing: border-box;
  animation: locate-dot-pulse 1.6s ease-out infinite;
}

@keyframes locate-dot-pulse {
  0%   { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 0 rgba(239, 68, 68, 0.6); }
  70%  { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 14px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 0 rgba(239, 68, 68, 0); }
}

.city-map:focus,
.city-map :deep(.leaflet-container:focus) {
  outline: none;
}

/* 3D 建筑编辑卡片（桌面浏览器尺寸适配） */
.building-card {
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  width: 360px;
  max-width: calc(100% - 104px);
  z-index: 1010;
  padding: 16px 18px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 14px 32px -6px rgba(0, 0, 0, 0.25);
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
  font-size: 14.5px;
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

.close-card-btn:hover {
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
  font-family: 'JetBrains Mono', 'Courier New', Courier, monospace;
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
  width: 38px;
  height: 38px;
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

.step-btn:hover:not([disabled]) {
  background: #f1f5f9;
}

.step-btn:active:not([disabled]) {
  transform: scale(0.94);
}

.step-btn[disabled] {
  opacity: 0.4;
  cursor: not-allowed;
}

.floor-input {
  width: 64px;
  height: 38px;
  text-align: center;
  font-size: 17px;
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
  height: 40px;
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

.save-btn:hover:not([disabled]) {
  background: #1d4ed8;
}

.save-btn:active:not([disabled]) {
  transform: scale(0.98);
}

.save-btn[disabled] {
  opacity: 0.6;
  cursor: not-allowed;
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  transform: translate(-50%, 24px);
  opacity: 0;
}

/* ========================================================================== *
 * 深邃翠绿暗夜 3D 模式自适应暗色悬浮控件与参数面板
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

.is-night-3d .shader-dock-bar,
.is-night-3d .shader-popover {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(5, 20, 24, 0.97) 100%);
  border-color: rgba(94, 206, 144, 0.24);
  box-shadow: 0 16px 38px rgba(0, 10, 9, 0.68);
}

.is-night-3d .shader-dock-item {
  border-color: rgba(94, 206, 144, 0.22);
}

.is-night-3d .shader-dock-item.has-shader {
  border-color: rgba(94, 206, 144, 0.62);
}

.is-night-3d .shader-dock-item.open {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.28), 0 10px 24px rgba(0, 10, 9, 0.6);
}

.is-night-3d .shader-dock-item.open .shader-dock-chevron {
  background: #34d399;
  color: #031712;
}

.is-night-3d .shader-popover-title {
  color: #edf7f3;
}

.is-night-3d .shader-popover-sep {
  color: #4f7368;
}

.is-night-3d .shader-popover-hint {
  color: #90afa5;
}

.is-night-3d .shader-popover-link {
  color: #6ee7b7;
}

.is-night-3d .shader-popover-link:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #a7f3d0;
}

.is-night-3d .shader-popover-close {
  background: rgba(11, 35, 33, 0.78);
  color: #bed5cd;
}

.is-night-3d .shader-popover-close:hover {
  background: rgba(94, 206, 144, 0.18);
  color: #edf7f3;
}

.is-night-3d .shader-tag-card {
  background: rgba(5, 22, 21, 0.88);
  border-color: rgba(94, 206, 144, 0.2);
}

.is-night-3d .shader-tag-card:hover:not([disabled]) {
  border-color: rgba(94, 206, 144, 0.52);
  box-shadow: 0 8px 20px rgba(0, 10, 9, 0.5);
}

.is-night-3d .shader-tag-card.active {
  border-color: #5ece90;
  background: rgba(12, 48, 40, 0.92);
  box-shadow: 0 0 0 1px rgba(94, 206, 144, 0.32), 0 10px 22px rgba(0, 10, 9, 0.56);
}

.is-night-3d .shader-tag-check {
  background: #34d399;
  color: #031712;
  box-shadow: 0 2px 6px rgba(52, 211, 153, 0.45);
}

.is-night-3d .shader-tag-name {
  color: #edf7f3;
}

.is-night-3d .shader-tag-card.active .shader-tag-name {
  color: #6ee7b7;
}

.is-night-3d .shader-tag-desc {
  color: #90afa5;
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

.is-night-3d .close-card-btn:hover {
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

.is-night-3d .step-btn:hover:not([disabled]) {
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

.is-night-3d .save-btn:hover:not([disabled]) {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
}
</style>
