<template>
  <div class="shader-page">
    <div id="cesiumContainer"></div>

    <!-- 左上统一信息堆叠栏：镜头信息 / 点击拾取 / 页面说明纵向排布，彻底消除展开碰撞 -->
    <div class="left-hud-stack">
      <section class="hud-card telemetry-card" :class="{ collapsed: isCollapsed }">
        <button
          type="button"
          class="hud-header"
          :aria-expanded="!isCollapsed"
          @click="toggleCollapse"
        >
          <span class="hud-title">镜头信息</span>
          <span v-if="isCollapsed" class="hud-inline-stat">{{ cameraInfo.height }} m</span>
          <IconChevronDown class="collapse-icon" :class="{ rotated: isCollapsed }" width="16" height="16" />
        </button>
        <transition name="slide-fade">
          <div v-show="!isCollapsed" class="telemetry-body">
            <div class="metric-row">
              <span class="metric-label">航向 Heading</span>
              <span class="metric-value">{{ cameraInfo.heading }}°</span>
            </div>
            <div class="metric-row">
              <span class="metric-label">俯仰 Pitch</span>
              <span class="metric-value">{{ cameraInfo.pitch }}°</span>
            </div>
            <div class="metric-row">
              <span class="metric-label">视角经度</span>
              <span class="metric-value">{{ cameraInfo.longitude }}°</span>
            </div>
            <div class="metric-row">
              <span class="metric-label">视角纬度</span>
              <span class="metric-value">{{ cameraInfo.latitude }}°</span>
            </div>
            <div class="metric-row">
              <span class="metric-label">视角高度</span>
              <span class="metric-value">{{ cameraInfo.height }} m</span>
            </div>
          </div>
        </transition>
      </section>

      <section class="hud-card telemetry-card" :class="{ collapsed: isClickCollapsed }">
        <button
          type="button"
          class="hud-header"
          :aria-expanded="!isClickCollapsed"
          @click="toggleClickCollapse"
        >
          <span class="hud-title">点击拾取</span>
          <span v-if="isClickCollapsed && clickInfo.longitude !== '--'" class="hud-inline-stat">
            {{ Number(clickInfo.longitude).toFixed(2) }}, {{ Number(clickInfo.latitude).toFixed(2) }}
          </span>
          <IconChevronDown class="collapse-icon" :class="{ rotated: isClickCollapsed }" width="16" height="16" />
        </button>
        <transition name="slide-fade">
          <div v-show="!isClickCollapsed" class="telemetry-body">
            <div class="metric-row">
              <span class="metric-label">经度 Lon</span>
              <span class="metric-value">{{ clickInfo.longitude }}</span>
            </div>
            <div class="metric-row">
              <span class="metric-label">纬度 Lat</span>
              <span class="metric-value">{{ clickInfo.latitude }}</span>
            </div>
          </div>
        </transition>
      </section>

      <section class="hud-card guide-card" :class="{ 'is-compact': !showPageInfo }">
        <button
          v-if="!showPageInfo"
          type="button"
          class="guide-trigger"
          title="展开页面说明"
          @click="showPageInfo = true"
        >
          <svg class="guide-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.4" />
            <path d="M8 7.2v3.6M8 4.8h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          </svg>
          <span>页面说明</span>
        </button>
        <div v-else class="guide-body">
          <div class="guide-header">
            <span class="hud-title">页面说明</span>
            <button
              type="button"
              class="guide-close-btn"
              title="收起说明"
              aria-label="收起页面说明"
              @click="showPageInfo = false"
            >
              <svg viewBox="0 0 16 16" fill="none" width="14" height="14" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              </svg>
            </button>
          </div>
          <ol class="guide-list">
            <li>展示多种 Cesium 自定义 Shader 渲染特效。</li>
            <li>支持扩散圆环、流动线条、轨迹球体、渐变几何体及大渡河 / 晏场河拟真水面。</li>
            <li>通过右侧抽屉叠加或关闭特效，开启时自动飞往最佳观测视角。</li>
            <li>左上卡片实时反馈相机姿态参数及地球表面点击坐标。</li>
          </ol>
        </div>
      </section>
    </div>

    <!-- 右侧 Shader 特效控制抽屉：避开 Cesium 右上角工具栏 -->
    <aside class="hud-card shader-controls" :class="{ collapsed: isControlCollapsed }">
      <button
        type="button"
        class="hud-header control-header"
        :aria-expanded="!isControlCollapsed"
        @click="toggleControlCollapse"
      >
        <span class="control-heading">
          <span class="hud-title">Shader 特效</span>
          <span v-if="activeEffects.length > 0" class="active-count">已启用 {{ activeEffects.length }}</span>
        </span>
        <IconChevronDown class="collapse-icon" :class="{ rotated: isControlCollapsed }" width="16" height="16" />
      </button>

      <transition name="slide-fade">
        <div v-show="!isControlCollapsed" class="control-panel-body">
          <div class="control-content">
            <div class="effect-group">
              <div class="group-title">扩散圆环</div>
              <div class="effect-list">
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('expandingRing1') }"
                  @click="toggleEffect('expandingRing1')"
                >
                  <span>静态圆环</span>
                  <span class="effect-state">{{ activeEffects.includes('expandingRing1') ? '已开' : '' }}</span>
                </button>
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('expandingRing2') }"
                  @click="toggleEffect('expandingRing2')"
                >
                  <span>动态扩散圆环</span>
                  <span class="effect-state">{{ activeEffects.includes('expandingRing2') ? '已开' : '' }}</span>
                </button>
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('groundRing') }"
                  @click="toggleEffect('groundRing')"
                >
                  <span>贴地扩散圆环</span>
                  <span class="effect-state">{{ activeEffects.includes('groundRing') ? '已开' : '' }}</span>
                </button>
              </div>
            </div>

            <div class="effect-group">
              <div class="group-title">流动线条</div>
              <div class="effect-list">
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('flowLine') }"
                  @click="toggleEffect('flowLine')"
                >
                  <span>红色流动线</span>
                  <span class="effect-state">{{ activeEffects.includes('flowLine') ? '已开' : '' }}</span>
                </button>
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('greenFlowLine') }"
                  @click="toggleEffect('greenFlowLine')"
                >
                  <span>绿线-底红流动</span>
                  <span class="effect-state">{{ activeEffects.includes('greenFlowLine') ? '已开' : '' }}</span>
                </button>
              </div>
            </div>

            <div class="effect-group">
              <div class="group-title">轨迹球体</div>
              <div class="effect-list">
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('trailEllipsoid') }"
                  @click="toggleEffect('trailEllipsoid')"
                >
                  <span>轨迹流动球体</span>
                  <span class="effect-state">{{ activeEffects.includes('trailEllipsoid') ? '已开' : '' }}</span>
                </button>
              </div>
            </div>

            <div class="effect-group">
              <div class="group-title">渐变几何体</div>
              <div class="effect-list">
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('gradientGeometry') }"
                  @click="toggleEffect('gradientGeometry')"
                >
                  <span>绿色渐变体</span>
                  <span class="effect-state">{{ activeEffects.includes('gradientGeometry') ? '已开' : '' }}</span>
                </button>
              </div>
            </div>

            <div class="effect-group">
              <div class="group-title">拟真河流</div>
              <div class="effect-list">
                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('realisticRiver') }"
                  @click="toggleEffect('realisticRiver')"
                >
                  <span>{{ riverLoading ? '流场烘焙中...' : '大渡河拟真水面' }}</span>
                  <span class="effect-state">{{ activeEffects.includes('realisticRiver') && !riverLoading ? '已开' : '' }}</span>
                </button>

                <div v-if="activeEffects.includes('realisticRiver')" class="river-subpanel">
                  <div class="river-control-block">
                    <div class="river-label">河流数据</div>
                    <div class="river-seg">
                      <button
                        type="button"
                        class="river-seg-btn"
                        :class="{ active: riverParams.dataset === 'single' }"
                        :disabled="riverLoading"
                        @click="handleRiverDatasetChange('single')"
                      >
                        单条河流
                      </button>
                      <button
                        type="button"
                        class="river-seg-btn"
                        :class="{ active: riverParams.dataset === 'multi' }"
                        :disabled="riverLoading"
                        @click="handleRiverDatasetChange('multi')"
                      >
                        多条河流
                      </button>
                    </div>
                  </div>

                  <div class="river-control-block">
                    <div class="river-label">水面模式</div>
                    <div class="river-seg">
                      <button
                        type="button"
                        class="river-seg-btn"
                        :class="{ active: riverParams.surfaceMode === 0 }"
                        @click="handleRiverSurfaceModeChange(0)"
                      >
                        贴图驱动
                      </button>
                      <button
                        type="button"
                        class="river-seg-btn"
                        :class="{ active: riverParams.surfaceMode === 1 }"
                        @click="handleRiverSurfaceModeChange(1)"
                      >
                        纯程序化
                      </button>
                    </div>
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>水流速度</span>
                      <span class="river-val">{{ riverParams.flowSpeed.toFixed(2) }}x</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="0"
                      max="3"
                      step="0.05"
                      :value="riverParams.flowSpeed"
                      @input="handleRiverParamInput('flowSpeed', $event)"
                    />
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>河宽倍率</span>
                      <span class="river-val">{{ riverParams.widthScale.toFixed(2) }}x</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="0.6"
                      max="2.2"
                      step="0.05"
                      :value="riverParams.widthScale"
                      @input="handleRiverParamInput('widthScale', $event)"
                    />
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>波纹强度</span>
                      <span class="river-val">{{ riverParams.waveStrength.toFixed(2) }}</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="0.2"
                      max="2"
                      step="0.05"
                      :value="riverParams.waveStrength"
                      @input="handleRiverParamInput('waveStrength', $event)"
                    />
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>岸线泡沫</span>
                      <span class="river-val">{{ riverParams.foamIntensity.toFixed(2) }}</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="0"
                      max="1.6"
                      step="0.05"
                      :value="riverParams.foamIntensity"
                      @input="handleRiverParamInput('foamIntensity', $event)"
                    />
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>水面透明</span>
                      <span class="river-val">{{ Math.round(riverParams.waterOpacity * 100) }}%</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="0.35"
                      max="1"
                      step="0.02"
                      :value="riverParams.waterOpacity"
                      @input="handleRiverParamInput('waterOpacity', $event)"
                    />
                  </div>

                  <button type="button" class="river-reset-btn" @click="resetRiverParams">
                    恢复默认参数
                  </button>
                </div>

                <button
                  type="button"
                  class="effect-btn"
                  :class="{ active: activeEffects.includes('yanchangRiver') }"
                  @click="toggleEffect('yanchangRiver')"
                >
                  <span>{{ yanchangLoading ? '流场烘焙中...' : '晏场河' }}</span>
                  <span class="effect-state">{{ activeEffects.includes('yanchangRiver') && !yanchangLoading ? '已开' : '' }}</span>
                </button>

                <div v-if="activeEffects.includes('yanchangRiver')" class="river-subpanel">
                  <div class="river-control-block">
                    <div class="river-label">渲染模式</div>
                    <div class="river-seg">
                      <button
                        type="button"
                        class="river-seg-btn"
                        :class="{ active: yanchangParams.renderMode === 0 }"
                        @click="handleYanchangRenderModeChange(0)"
                      >
                        双相位水面
                      </button>
                      <button
                        type="button"
                        class="river-seg-btn"
                        :class="{ active: yanchangParams.renderMode === 2 }"
                        @click="handleYanchangRenderModeChange(2)"
                      >
                        写实增强
                      </button>
                      <button
                        type="button"
                        class="river-seg-btn river-seg-btn-full"
                        :class="{ active: yanchangParams.renderMode === 1 }"
                        @click="handleYanchangRenderModeChange(1)"
                      >
                        流场方向调试
                      </button>
                    </div>
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>水流速度</span>
                      <span class="river-val">{{ yanchangParams.flowSpeed.toFixed(2) }}</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="0.1"
                      max="2.0"
                      step="0.05"
                      :value="yanchangParams.flowSpeed"
                      @input="handleYanchangParamInput('flowSpeed', $event)"
                    />
                  </div>

                  <div class="river-slider-row">
                    <div class="river-slider-head">
                      <span>波浪尺度</span>
                      <span class="river-val">{{ Math.round(yanchangParams.waveScale) }}m</span>
                    </div>
                    <input
                      class="river-range"
                      type="range"
                      min="12"
                      max="80"
                      step="2"
                      :value="yanchangParams.waveScale"
                      @input="handleYanchangParamInput('waveScale', $event)"
                    />
                  </div>

                  <button type="button" class="river-reset-btn" @click="resetYanchangParams">
                    恢复默认参数
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="control-footer">
            <button
              type="button"
              class="clear-btn"
              :disabled="activeEffects.length === 0"
              @click="clearAllEffects"
            >
              清除所有特效
            </button>
          </div>
        </div>
      </transition>
    </aside>

    <!-- 左下角可拖拽精细缩放条 -->
    <CesiumZoomControl :viewer="viewerInstance" />
  </div>
</template>

<script setup>
import { ref, shallowRef, reactive, onMounted, onUnmounted } from 'vue'
import IconChevronDown from '../../components/icons/IconChevronDown.vue'
import CesiumZoomControl from '@/components/CesiumZoomControl.vue'
import * as Cesium from 'cesium'
import { getTiandituToken } from '@/utils/tiandituToken.js'
import { createResilientWorldTerrain } from '@/utils/cesiumTerrain.js'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import {
  createCesiumRealisticRiverEffect,
  DEFAULT_REALISTIC_RIVER_PARAMS,
} from './realisticRiverEffect.js'
import {
  createCesiumYanchangRiverEffect,
  DEFAULT_YANCHANG_RIVER_PARAMS,
} from './yanchangRiverEffect.js'


const isControlCollapsed = ref(false)

const activeEffects = ref([])
const showPageInfo = ref(false)

const riverLoading = ref(false)
const riverParams = reactive({ ...DEFAULT_REALISTIC_RIVER_PARAMS })
const yanchangLoading = ref(false)
const yanchangParams = reactive({ ...DEFAULT_YANCHANG_RIVER_PARAMS })

let viewer = null
const viewerInstance = shallowRef(null)
let primitives = {}
let handler = null
let riverEffectController = null
let riverActivationToken = 0
let yanchangEffectController = null
let yanchangActivationToken = 0

// Camera and Click Info Refs
const isCollapsed = ref(true)
const isClickCollapsed = ref(true)
const cameraInfo = ref({
  heading: '0.00',
  pitch: '0.00',
  longitude: '0.00',
  latitude: '0.00',
  height: '0.00'
})
const clickInfo = ref({
  longitude: '--',
  latitude: '--'
})

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const toggleClickCollapse = () => {
  isClickCollapsed.value = !isClickCollapsed.value
}

// Update Camera Info
const updateCameraInfo = () => {
  if (!viewer) return
  const heading = Cesium.Math.toDegrees(viewer.camera.heading).toFixed(2)
  const pitch = Cesium.Math.toDegrees(viewer.camera.pitch).toFixed(2)
  const positionCartographic = Cesium.Cartographic.fromCartesian(viewer.camera.position)
  const longitude = Cesium.Math.toDegrees(positionCartographic.longitude).toFixed(2)
  const latitude = Cesium.Math.toDegrees(positionCartographic.latitude).toFixed(2)
  const height = positionCartographic.height.toFixed(2)

  cameraInfo.value = { heading, pitch, longitude, latitude, height }
}

const toggleControlCollapse = () => {
  isControlCollapsed.value = !isControlCollapsed.value
}

const addTiandituLayer = async () => {
  const token = window.TMAP_AUTHKEY || await getTiandituToken()
  const tiandituModel = new Cesium.ProviderViewModel({
    name: "天地图影像",
    tooltip: "天地图影像及中文标注数据",
    iconUrl: '/tdtLOGO.png',
    creationFunction: function () {
      const tk = window.TMAP_AUTHKEY || token || '73a87062ca36baaed0feebe7989f453a'
      const mapsources = []
      const yx = new Cesium.WebMapTileServiceImageryProvider({
        url: `https://t0.tianditu.gov.cn/img_w/wmts?service=wmts&request=GetTile&version=1.0.0&LAYER=img&tileMatrixSet=w&TileMatrix={TileMatrix}&TileRow={TileRow}&TileCol={TileCol}&style=default&format=tiles&tk=${tk}`,
        layer: "tdtBasicLayer",
        style: "default",
        format: "image/jpeg",
        tileMatrixSetID: "GoogleMapsCompatible",
        show: false
      })
      const zj = new Cesium.WebMapTileServiceImageryProvider({
        url: `https://t0.tianditu.gov.cn/cia_w/wmts?service=wmts&request=GetTile&version=1.0.0&LAYER=cia&tileMatrixSet=w&TileMatrix={TileMatrix}&TileRow={TileRow}&TileCol={TileCol}&style=default&format=tiles&tk=${tk}`,
        layer: "tiandituImgMarker",
        style: "default",
        format: "image/jpeg",
        tileMatrixSetID: "tiandituImgMarker",
        show: true,
        maximumLevel: 16
      })
      mapsources.push(yx, zj)
      return mapsources
    }
  })
  viewer.baseLayerPicker.viewModel.imageryProviderViewModels.push(tiandituModel)
}

const addToomapLayer = () => {
  const toomapModel = new Cesium.ProviderViewModel({
    name: "tooMap",
    tooltip: "tooMap",
    iconUrl: '/basemap-sc.png',
    creationFunction: function () {
      const mapsources = []
      const yx = new Cesium.WebMapTileServiceImageryProvider({
        url: "https://www.scgis.net/services/newtianditudom/WMTS?ak=2d2ff68e27AXNpzlye66b334f70181f1",
        layer: "defaultLayer",
        style: "default",
        format: "image/png",
        tileMatrixSetID: "GetTileMatrix",
        crs: "EPSG:4326",
        tileMatrixLabels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'],
        tilingScheme: new Cesium.GeographicTilingScheme(),
        minimumLevel: 1,
        maximumLevel: 18,
      })
      const zj = new Cesium.WebMapTileServiceImageryProvider({
        url: "https://www.scgis.net/services/newtianditudomdlg/WMTS?ak=2d2ff68e27AXNpzlye66b334f70181f1",
        layer: "defaultLayer",
        style: "default",
        format: "image/png",
        tileMatrixSetID: "GetTileMatrix",
        crs: "EPSG:4326",
        tileMatrixLabels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'],
        tilingScheme: new Cesium.GeographicTilingScheme(),
        minimumLevel: 1,
        maximumLevel: 18,
      })
      mapsources.push(yx, zj)
      return mapsources
    }
  })
  viewer.baseLayerPicker.viewModel.imageryProviderViewModels.push(toomapModel)
}

const initCesium = () => {
  Cesium.Ion.defaultAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI0MjczNDgzMy1hYzE1LTRjNWYtODZhMS01MjZkNWRiMDc2MmUiLCJpZCI6ODIxMzAsImlhdCI6MTY0NDU0ODc0M30.LpGXXWsbQXucV5MTeC2g8BCAQWiZp612gosWcK-7ocE"

  viewer = new Cesium.Viewer("cesiumContainer", {
    infoBox: false,
    animation: false,
    terrain: createResilientWorldTerrain(Cesium),
    geocoder: false,
    homeButton: true,
    sceneModePicker: false,
    baseLayerPicker: true,
    navigationHelpButton: false,
    timeline: false,
    fullscreenButton: false,
    skyAtmosphere: false,
  })

  // 监听相机变化
  viewer.camera.changed.addEventListener(updateCameraInfo)
  viewer.camera.moveEnd.addEventListener(updateCameraInfo)
  viewerInstance.value = viewer
  // 初始化时立即更新一次
  updateCameraInfo()

  // 处理点击事件获取经纬度
  handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas)
  handler.setInputAction((click) => {
    const cartesian = viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid)
    if (cartesian) {
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian)
      const longitude = Cesium.Math.toDegrees(cartographic.longitude).toFixed(6)
      const latitude = Cesium.Math.toDegrees(cartographic.latitude).toFixed(6)
      clickInfo.value = { longitude, latitude }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

  // Add custom map layers
  addTiandituLayer()
  addToomapLayer()

  // 注册自定义材质
  registerCustomMaterials()

  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(114, 25, 10000),
    duration: 0
  })
}

// Custom Material Property Class
class EllipsoidTrailMaterialProperty {
  constructor(options) {
    this._definitionChanged = new Cesium.Event();
    this._color = undefined;
    this._speed = undefined;
    this.color = options.color;
    this.speed = options.speed;
  }
  get isConstant() { return false; }
  get definitionChanged() { return this._definitionChanged; }
  getType(time) { return 'EllipsoidTrailMaterialType'; }
  getValue(time, result) {
    if (!Cesium.defined(result)) { result = {}; }
    result.color = Cesium.Property.getValueOrDefault(this._color, time, Cesium.Color.RED, result.color);
    result.speed = Cesium.Property.getValueOrDefault(this._speed, time, 10, result.speed);
    return result;
  }
  equals(other) {
    return this === other || (other instanceof EllipsoidTrailMaterialProperty && Cesium.Property.equals(this._color, other._color) && Cesium.Property.equals(this._speed, other._speed));
  }
}

Object.defineProperties(EllipsoidTrailMaterialProperty.prototype, {
  color: Cesium.createPropertyDescriptor("color"),
  speed: Cesium.createPropertyDescriptor("speed"),
});

// 注册自定义材质
const registerCustomMaterials = () => {
  if (!Cesium.Material._materialCache.getMaterial('EllipsoidTrailMaterialType')) {
    const EllipsoidTrailMaterialSource = `
      uniform vec4 color;
      uniform float speed;
      czm_material czm_getMaterial(czm_materialInput materialInput){
        czm_material material = czm_getDefaultMaterial(materialInput);
        vec2 st = materialInput.st;
        float time = fract(czm_frameNumber * speed / 10000.0);
        float alpha = abs(smoothstep(0.5,1.,fract( -st.t - time)));
        alpha += .1;
        material.alpha = alpha;
        material.diffuse = color.rgb;
        return material;
      }
    `;

    Cesium.Material._materialCache.addMaterial('EllipsoidTrailMaterialType', {
      fabric: {
        type: 'EllipsoidTrailMaterialType',
        uniforms: {
          color: new Cesium.Color(1.0, 0.0, 0.0, 1.0),
          speed: 10.0,
        },
        source: EllipsoidTrailMaterialSource,
      },
      translucent: function (material) { return true; },
    });
  }
}

// 创建静态圆环特效
const createExpandingRing1 = () => {
  const shaderSource = `
    czm_material czm_getMaterial(czm_materialInput materialInput){
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      float dist = distance(st, vec2(0.5));
      if(dist <= 0.5 && dist > 0.4){
        dist = smoothstep(0.2, 0.9, dist);
        material.diffuse = vec3(1.0 - dist, 0.0, 0.0);
        material.alpha = 1.0 - dist;
      } else {
        material.alpha = 0.0;
      }
      return material;
    }
  `

  const primitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.CircleGeometry({
        center: Cesium.Cartesian3.fromDegrees(113.997, 25, 1000),
        radius: 100.0,
        height: 1000,
      })
    }),
    appearance: new Cesium.MaterialAppearance({
      material: new Cesium.Material({
        translucent: false,
        fabric: {
          type: 'expandingRing1',
          uniforms: {
            color: new Cesium.Color(1, 0, 0, 1),
          },
          source: shaderSource
        }
      })
    })
  })

  viewer.scene.primitives.add(primitive)
  return primitive
}

// 创建动态扩散圆环
const createExpandingRing2 = () => {
  const shaderSource = `
    czm_material czm_getMaterial(czm_materialInput materialInput){
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      float dist = distance(st, vec2(0.5));
      float time = clamp(fract(czm_frameNumber / 500.0) * 0.5, 0.0, 0.5);
      float time2 = time + 0.01;
      float val = step(time, dist) * step(-time2, -dist);
      material.diffuse = vec3(val, 0.0, 0.0);
      material.alpha = val;
      return material;
    }
  `

  const primitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.CircleGeometry({
        center: Cesium.Cartesian3.fromDegrees(114, 25, 1000),
        radius: 100.0,
        height: 1000,
      })
    }),
    appearance: new Cesium.MaterialAppearance({
      material: new Cesium.Material({
        translucent: false,
        fabric: {
          type: 'expandingRing2',
          uniforms: {
            color: new Cesium.Color(1, 0, 0, 1),
          },
          source: shaderSource
        }
      })
    })
  })

  viewer.scene.primitives.add(primitive)
  return primitive
}

// 创建贴地扩散圆环
const createGroundRing = () => {
  const shaderSource = `
    czm_material czm_getMaterial(czm_materialInput materialInput){
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      float dist = distance(st, vec2(0.5));
      float time = clamp(fract(czm_frameNumber / 500.0) * 0.5, 0.0, 0.5);
      float time2 = time + 0.01;
      float val = step(time, dist) * step(-time2, -dist);
      material.diffuse = vec3(val, 0.0, 0.0);
      material.alpha = val;
      return material;
    }
  `

  const primitive = new Cesium.GroundPrimitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.CircleGeometry({
        center: Cesium.Cartesian3.fromDegrees(113.997, 24.99, 0),
        radius: 200.0,
      })
    }),
    appearance: new Cesium.MaterialAppearance({
      material: new Cesium.Material({
        translucent: true,
        fabric: {
          type: 'groundRing',
          uniforms: {
            color: new Cesium.Color(1, 0, 0, 1),
          },
          source: shaderSource
        }
      })
    })
  })

  viewer.scene.primitives.add(primitive)
  return primitive
}

// 创建流动线条特效
const createFlowLine = () => {
  const shaderSource = `
    uniform vec4 color;
    czm_material czm_getMaterial(czm_materialInput materialInput)
    {
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      float dist = st.s;
      float time = clamp(fract(czm_frameNumber / 500.0) * 0.5, 0.0, 0.5);
      float time2 = time + 0.01;
      float val = step(time, dist) * step(-time2, -dist);
      material.diffuse = vec3(val, 0.0, 0.0);
      material.alpha = val;
      return material;
    }
  `

  const myMaterial = new Cesium.Material({
    translucent: false,
    fabric: {
      type: 'flowLine',
      uniforms: {
        color: new Cesium.Color(1, 1, 0, 1),
      },
      source: shaderSource
    }
  })

  const primitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.PolylineGeometry({
        positions: Cesium.Cartesian3.fromDegreesArrayHeights([
          114.02, 25.02, 1000,
          114.05, 25.02, 1000
        ]),
        width: 10,
      })
    }),
    appearance: new Cesium.PolylineMaterialAppearance({
      material: myMaterial
    })
  })

  viewer.scene.primitives.add(primitive)
  return primitive
}

// 创建绿线流动特效
const createGreenFlowLine = () => {
  const shaderSource = `
    uniform vec4 color;
    uniform float lineWidth;

    czm_material czm_getMaterial(czm_materialInput materialInput) {
      vec4 outColor = color;
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      float time = fract(czm_frameNumber / 1000.0);
      float linePositionX = time;
      if(st.s > linePositionX - lineWidth / 2.0 && st.s < linePositionX + lineWidth / 2.0) {
        outColor.rgb = vec3(0.0, 1.0, 0.0);
      }
      material.diffuse = czm_gammaCorrect(outColor.rgb);
      material.alpha = outColor.a;
      return material;
    }
  `

  const myMaterial = new Cesium.Material({
    translucent: false,
    fabric: {
      type: 'greenFlowLine',
      uniforms: {
        color: new Cesium.Color(1, 0, 0, 1),
        lineWidth: 0.1
      },
      source: shaderSource
    }
  })

  const primitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.PolylineGeometry({
        positions: Cesium.Cartesian3.fromDegreesArrayHeights([
          114.02, 25.04, 1000,
          114.05, 25.04, 1000
        ]),
        width: 10,
      })
    }),
    appearance: new Cesium.PolylineMaterialAppearance({
      material: myMaterial
    })
  })

  viewer.scene.primitives.add(primitive)
  return primitive
}

// 创建轨迹球体特效
const createTrailEllipsoid = () => {
  const entity = viewer.entities.add({
    position: Cesium.Cartesian3.fromDegrees(113.97, 25, 1000),
    name: '轨迹球体',
    ellipsoid: {
      radii: new Cesium.Cartesian3(500.0, 500.0, 500.0),
      material: new EllipsoidTrailMaterialProperty({
        color: new Cesium.Color(1.0, 1.0, 0.0, 0.4),
        speed: 10.0
      })
    }
  })
  return entity
}

// 创建渐变几何体特效
const createGradientGeometry = () => {
  const shaderSource = `
    uniform vec4 color;
    uniform float gradationNumber;

    czm_material czm_getMaterial(czm_materialInput materialInput)
    {
      vec4 outColor = color;
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      outColor.a = fract(st.s * gradationNumber);
      material.diffuse = czm_gammaCorrect(outColor.rgb);
      material.alpha = outColor.a;
      return material;
    }
  `

  const myMaterial = new Cesium.Material({
    translucent: false,
    fabric: {
      type: 'gradientGeometry',
      uniforms: {
        color: new Cesium.Color(0, 1, 0, 1),
        gradationNumber: 4,
      },
      source: shaderSource
    }
  })

  const appearance = new Cesium.MaterialAppearance({
    material: myMaterial,
  })

  const polylineAppearance = new Cesium.PolylineMaterialAppearance({
    material: myMaterial
  })

  // 创建多边形
  const polygonPrimitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.PolygonGeometry({
        polygonHierarchy: new Cesium.PolygonHierarchy(Cesium.Cartesian3.fromDegreesArray([
          114, 25,
          114.01, 25,
          114.01, 25.01,
          114, 25.01,
        ])),
        height: 1000
      })
    }),
    appearance
  })

  // 创建立方体
  const boxPrimitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: Cesium.BoxGeometry.fromDimensions({
        dimensions: new Cesium.Cartesian3(1000, 1000, 1000)
      }),
      modelMatrix: Cesium.Transforms.eastNorthUpToFixedFrame(Cesium.Cartesian3.fromDegrees(114.005, 25.02, 1000))
    }),
    appearance
  })

  // 创建线条
  const polylinePrimitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.PolylineGeometry({
        positions: Cesium.Cartesian3.fromDegreesArrayHeights([
          114.02, 25.02, 1000,
          114.05, 25.02, 1000
        ]),
        width: 2,
      })
    }),
    appearance: polylineAppearance
  })

  // 创建球体
  const ellipsoidPrimitive = new Cesium.Primitive({
    geometryInstances: new Cesium.GeometryInstance({
      geometry: new Cesium.EllipsoidGeometry({
        radii: new Cesium.Cartesian3(1000, 1000, 1000),
      }),
      modelMatrix: Cesium.Transforms.eastNorthUpToFixedFrame(Cesium.Cartesian3.fromDegrees(114.03, 25.005, 1000))
    }),
    appearance
  })

  viewer.scene.primitives.add(polygonPrimitive)
  viewer.scene.primitives.add(boxPrimitive)
  viewer.scene.primitives.add(polylinePrimitive)
  viewer.scene.primitives.add(ellipsoidPrimitive)

  return [polygonPrimitive, boxPrimitive, polylinePrimitive, ellipsoidPrimitive]
}

// 激活大渡河拟真河流着色器（贴合 Cesium World Terrain）
const activateRealisticRiver = async () => {
  if (!viewer || viewer.isDestroyed()) return
  const token = ++riverActivationToken

  if (riverEffectController) {
    riverEffectController.dispose()
    riverEffectController = null
  }

  riverLoading.value = true
  const controller = createCesiumRealisticRiverEffect({
    Cesium,
    viewer,
    initialParams: { ...riverParams },
  })
  riverEffectController = controller
  controller.flyToConfluence(1.6)

  try {
    await controller.switchDataset(riverParams.dataset)
  } catch (err) {
    console.error('[ShaderMap] 拟真河流加载失败:', err)
  } finally {
    if (token === riverActivationToken) {
      riverLoading.value = false
    }
  }
}

const disposeRealisticRiver = () => {
  riverActivationToken++
  riverLoading.value = false
  if (riverEffectController) {
    riverEffectController.dispose()
    riverEffectController = null
  }
}

const handleRiverDatasetChange = async (datasetKey) => {
  if (riverParams.dataset === datasetKey || !riverEffectController) return
  const token = ++riverActivationToken
  riverParams.dataset = datasetKey
  riverLoading.value = true
  try {
    await riverEffectController.switchDataset(datasetKey)
  } catch (err) {
    console.error('[ShaderMap] 切换河流数据失败:', err)
  } finally {
    if (token === riverActivationToken) {
      riverLoading.value = false
    }
  }
}

const handleRiverSurfaceModeChange = (mode) => {
  riverParams.surfaceMode = mode
  if (riverEffectController) {
    riverEffectController.updateParams({ surfaceMode: mode })
  }
}

const handleRiverParamInput = (key, event) => {
  const value = Number.parseFloat(event.target.value)
  if (!Number.isFinite(value)) return
  riverParams[key] = value
  if (riverEffectController) {
    riverEffectController.updateParams({ [key]: value })
  }
}

const resetRiverParams = () => {
  const { dataset } = riverParams
  Object.assign(riverParams, {
    ...DEFAULT_REALISTIC_RIVER_PARAMS,
    dataset,
  })
  if (riverEffectController) {
    riverEffectController.updateParams({
      surfaceMode: riverParams.surfaceMode,
      flowSpeed: riverParams.flowSpeed,
      widthScale: riverParams.widthScale,
      waveStrength: riverParams.waveStrength,
      foamIntensity: riverParams.foamIntensity,
      waterOpacity: riverParams.waterOpacity,
    })
  }
}

// 激活晏场河 FlowMap 双相位水面特效
const activateYanchangRiver = async () => {
  if (!viewer || viewer.isDestroyed()) return
  const token = ++yanchangActivationToken

  if (yanchangEffectController) {
    yanchangEffectController.dispose()
    yanchangEffectController = null
  }

  yanchangLoading.value = true
  const controller = createCesiumYanchangRiverEffect({
    Cesium,
    viewer,
    initialParams: { ...yanchangParams },
  })
  yanchangEffectController = controller

  try {
    await controller.start()
  } catch (err) {
    console.error('[ShaderMap] 晏场河 FlowMap 水面加载失败:', err)
  } finally {
    if (token === yanchangActivationToken) {
      yanchangLoading.value = false
    }
  }
}

const disposeYanchangRiver = () => {
  yanchangActivationToken++
  yanchangLoading.value = false
  if (yanchangEffectController) {
    yanchangEffectController.dispose()
    yanchangEffectController = null
  }
}

const handleYanchangRenderModeChange = (mode) => {
  yanchangParams.renderMode = mode
  if (yanchangEffectController) {
    yanchangEffectController.updateParams({ renderMode: mode })
  }
}

const handleYanchangParamInput = (key, event) => {
  const value = Number.parseFloat(event.target.value)
  if (!Number.isFinite(value)) return
  yanchangParams[key] = value
  if (yanchangEffectController) {
    yanchangEffectController.updateParams({ [key]: value })
  }
}

const resetYanchangParams = () => {
  Object.assign(yanchangParams, { ...DEFAULT_YANCHANG_RIVER_PARAMS })
  if (yanchangEffectController) {
    yanchangEffectController.updateParams({
      renderMode: yanchangParams.renderMode,
      flowSpeed: yanchangParams.flowSpeed,
      waveScale: yanchangParams.waveScale,
    })
  }
}

// 切换特效
const toggleEffect = (effectName) => {
  if (activeEffects.value.includes(effectName)) {
    // 移除特效
    removeEffect(effectName)
    activeEffects.value = activeEffects.value.filter(e => e !== effectName)
  } else {
    // 添加特效
    addEffect(effectName)
    activeEffects.value.push(effectName)
  }
}

// 添加特效
const addEffect = (effectName) => {
  let flyToTarget = null

  switch (effectName) {
    case 'expandingRing1':
      primitives[effectName] = createExpandingRing1()
      flyToTarget = { lon: 113.997, lat: 25, height: 2000 }
      break
    case 'expandingRing2':
      primitives[effectName] = createExpandingRing2()
      flyToTarget = { lon: 114, lat: 25, height: 2000 }
      break
    case 'groundRing':
      primitives[effectName] = createGroundRing()
      flyToTarget = { lon: 113.997, lat: 24.99, height: 2000 }
      break
    case 'flowLine':
      primitives[effectName] = createFlowLine()
      flyToTarget = { lon: 114.035, lat: 25.02, height: 3000 }
      break
    case 'greenFlowLine':
      primitives[effectName] = createGreenFlowLine()
      flyToTarget = { lon: 114.035, lat: 25.04, height: 3000 }
      break
    case 'trailEllipsoid':
      primitives[effectName] = createTrailEllipsoid()
      flyToTarget = { lon: 113.97, lat: 25, height: 3000 }
      break
    case 'gradientGeometry':
      primitives[effectName] = createGradientGeometry()
      flyToTarget = { lon: 114.01, lat: 25.01, height: 5000 }
      break
    case 'realisticRiver':
      activateRealisticRiver()
      return
    case 'yanchangRiver':
      activateYanchangRiver()
      return
  }

  // 执行相机飞行
  if (flyToTarget && viewer) {
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(flyToTarget.lon, flyToTarget.lat, flyToTarget.height),
      duration: 1.5
    })
  }
}

// 移除特效
const removeEffect = (effectName) => {
  if (effectName === 'realisticRiver') {
    disposeRealisticRiver()
    return
  }
  if (effectName === 'yanchangRiver') {
    disposeYanchangRiver()
    return
  }
  const primitive = primitives[effectName]
  if (primitive) {
    if (Array.isArray(primitive)) {
      primitive.forEach(p => viewer.scene.primitives.remove(p))
    } else if (primitive instanceof Cesium.Entity) {
      viewer.entities.remove(primitive)
    } else {
      viewer.scene.primitives.remove(primitive)
    }
    delete primitives[effectName]
  }
}

// 清除所有特效
const clearAllEffects = () => {
  activeEffects.value.forEach(effectName => {
    removeEffect(effectName)
  })
  activeEffects.value = []
}

onMounted(() => {
  initCesium()
})

onUnmounted(() => {
  viewerInstance.value = null
  disposeRealisticRiver()
  disposeYanchangRiver()
  if (handler) {
    handler.destroy()
    handler = null
  }
  if (viewer) {
    viewer.destroy()
  }
})
</script>

<style scoped>
.shader-page {
  --sh-bg: linear-gradient(155deg, rgba(8, 28, 26, 0.92) 0%, rgba(5, 20, 24, 0.96) 100%);
  --sh-well-bg: rgba(3, 15, 14, 0.74);
  --sh-border: rgba(94, 206, 144, 0.24);
  --sh-border-subtle: rgba(94, 206, 144, 0.14);
  --sh-accent: #5ece90;
  --sh-accent-strong: #34d399;
  --sh-text: #edf7f3;
  --sh-text-secondary: #bed5cd;
  --sh-text-muted: #8aa89f;
  --sh-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  color: var(--sh-text);
}

#cesiumContainer {
  width: 100%;
  height: 100%;
}

:deep(.cesium-viewer-bottom) {
  display: none !important;
}

/* ---- 统一 Cesium 右上角原生工具栏与底图下拉面板 ---- */
:deep(.cesium-viewer-toolbar) {
  top: 12px;
  right: 16px;
  display: flex;
  gap: 6px;
}

:deep(.cesium-button.cesium-toolbar-button) {
  width: 34px;
  height: 34px;
  margin: 0;
  border-radius: 9px;
  background: rgba(8, 28, 26, 0.9) !important;
  border: 1px solid rgba(94, 206, 144, 0.28) !important;
  color: #dbeee6 !important;
  fill: #dbeee6 !important;
  box-shadow: 0 6px 18px rgba(0, 10, 9, 0.42);
  backdrop-filter: blur(12px);
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

:deep(.cesium-button.cesium-toolbar-button:hover) {
  background: rgba(16, 52, 45, 0.95) !important;
  border-color: rgba(94, 206, 144, 0.65) !important;
  color: #ffffff !important;
  fill: #ffffff !important;
  box-shadow: 0 6px 20px rgba(16, 185, 129, 0.22);
}

:deep(.cesium-baseLayerPicker-dropDown) {
  top: 42px;
  right: 0;
  background: rgba(6, 22, 24, 0.96);
  border: 1px solid rgba(94, 206, 144, 0.28);
  border-radius: 12px;
  box-shadow: 0 16px 36px rgba(0, 10, 9, 0.58);
  backdrop-filter: blur(14px);
}

:deep(.cesium-baseLayerPicker-sectionTitle) {
  color: #5ece90;
  border-bottom-color: rgba(94, 206, 144, 0.18);
}

:deep(.cesium-baseLayerPicker-itemLabel) {
  color: #d6ebe3;
}

:deep(.cesium-baseLayerPicker-selectedItem .cesium-baseLayerPicker-itemIcon) {
  border-color: #5ece90;
  box-shadow: 0 0 8px rgba(94, 206, 144, 0.45);
}

/* ---- 通用深邃翠绿玻璃容器 ---- */
.hud-card {
  background: var(--sh-bg);
  border: 1px solid var(--sh-border);
  border-radius: 12px;
  box-shadow:
    0 12px 32px rgba(0, 10, 9, 0.48),
    inset 0 1px 0 rgba(94, 206, 144, 0.08);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  overflow: hidden;
}

.hud-header {
  width: 100%;
  padding: 10px 13px;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  user-select: none;
  font-family: inherit;
  color: var(--sh-text);
  transition: background-color 0.16s ease;
}

.hud-header:hover {
  background: rgba(94, 206, 144, 0.08);
}

.hud-header:focus-visible,
.effect-btn:focus-visible,
.river-seg-btn:focus-visible,
.river-reset-btn:focus-visible,
.clear-btn:focus-visible,
.guide-trigger:focus-visible,
.guide-close-btn:focus-visible {
  outline: 2px solid var(--sh-accent);
  outline-offset: -2px;
}

.hud-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--sh-text);
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.hud-inline-stat {
  margin-left: auto;
  font-family: var(--sh-mono);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--sh-text-muted);
  white-space: nowrap;
}

.collapse-icon {
  flex-shrink: 0;
  color: var(--sh-text-muted);
  transition: transform 0.2s ease, color 0.16s ease;
}

.hud-header:hover .collapse-icon {
  color: var(--sh-accent);
}

.collapse-icon.rotated {
  transform: rotate(-90deg);
}

/* ---- 左上纵向 HUD 堆叠 ---- */
.left-hud-stack {
  position: absolute;
  top: 12px;
  left: 16px;
  width: 244px;
  z-index: 450;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  pointer-events: none;
}

.telemetry-card,
.guide-card {
  pointer-events: auto;
  width: 100%;
}

.guide-card.is-compact {
  width: auto;
}

.telemetry-body {
  padding: 4px 13px 10px;
  border-top: 1px solid var(--sh-border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.metric-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding: 2px 0;
}

.metric-label {
  font-size: 12px;
  color: var(--sh-text-muted);
  white-space: nowrap;
}

.metric-value {
  font-family: var(--sh-mono);
  font-size: 12.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--sh-text);
  text-align: right;
}

/* ---- 页面说明卡片 ---- */
.guide-trigger {
  height: 36px;
  padding: 0 12px;
  border: 0;
  background: transparent;
  color: var(--sh-text-secondary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.guide-trigger:hover {
  background: rgba(94, 206, 144, 0.1);
  color: var(--sh-text);
}

.guide-icon {
  width: 15px;
  height: 15px;
  color: var(--sh-accent);
  flex-shrink: 0;
}

.guide-body {
  padding: 10px 13px 12px;
}

.guide-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--sh-border-subtle);
}

.guide-close-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--sh-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.guide-close-btn:hover {
  background: rgba(94, 206, 144, 0.12);
  border-color: var(--sh-border-subtle);
  color: var(--sh-text);
}

.guide-list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--sh-text-secondary);
}

/* ---- 右侧 Shader 特效抽屉 ---- */
.shader-controls {
  position: absolute;
  top: 56px;
  right: 16px;
  width: 264px;
  max-height: calc(100% - 72px);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  transition: width 0.2s ease;
}

.shader-controls.collapsed {
  width: 168px;
}

.control-header {
  flex-shrink: 0;
}

.control-heading {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.active-count {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--sh-accent);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.control-panel-body {
  border-top: 1px solid var(--sh-border-subtle);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.control-content {
  padding: 12px 13px;
  max-height: calc(100vh - 180px);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.3) transparent;
}

.control-content::-webkit-scrollbar {
  width: 5px;
}

.control-content::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.28);
  border-radius: 999px;
}

.effect-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.group-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--sh-text-muted);
  letter-spacing: 0.03em;
}

.effect-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.effect-btn {
  width: 100%;
  min-height: 34px;
  padding: 7px 11px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.16);
  background: rgba(11, 34, 31, 0.62);
  color: var(--sh-text-secondary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.effect-btn:hover {
  background: rgba(18, 52, 46, 0.78);
  border-color: rgba(94, 206, 144, 0.42);
  color: var(--sh-text);
}

.effect-btn.active {
  background: rgba(52, 211, 153, 0.16);
  border-color: rgba(94, 206, 144, 0.68);
  color: #ecfdf5;
  font-weight: 600;
}

.effect-state {
  font-size: 11px;
  font-weight: 600;
  color: var(--sh-accent);
  flex-shrink: 0;
}

/* ---- 拟真河流参数子面板 ---- */
.river-subpanel {
  padding: 10px;
  background: var(--sh-well-bg);
  border: 1px solid rgba(94, 206, 144, 0.22);
  border-radius: 9px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.river-control-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.river-label {
  font-size: 11.5px;
  color: var(--sh-text-muted);
}

.river-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}

.river-seg-btn {
  padding: 5px 6px;
  font-family: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  color: var(--sh-text-secondary);
  background: rgba(12, 36, 33, 0.7);
  border: 1px solid rgba(94, 206, 144, 0.18);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.river-seg-btn:hover:not(:disabled) {
  background: rgba(20, 56, 49, 0.85);
  border-color: rgba(94, 206, 144, 0.42);
  color: var(--sh-text);
}

.river-seg-btn-full {
  grid-column: 1 / -1;
}

.river-seg-btn.active {
  background: rgba(94, 206, 144, 0.22);
  border-color: var(--sh-accent);
  color: #ecfdf5;
  font-weight: 600;
}

.river-seg-btn:disabled {
  opacity: 0.5;
  cursor: wait;
}

.river-slider-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.river-slider-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  color: var(--sh-text-secondary);
}

.river-val {
  font-family: var(--sh-mono);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  color: var(--sh-accent);
}

.river-range {
  width: 100%;
  height: 4px;
  margin: 2px 0;
  accent-color: var(--sh-accent);
  cursor: pointer;
}

.river-reset-btn {
  width: 100%;
  padding: 6px 8px;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--sh-text-secondary);
  background: rgba(12, 36, 33, 0.68);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.river-reset-btn:hover {
  background: rgba(94, 206, 144, 0.16);
  border-color: rgba(94, 206, 144, 0.52);
  color: var(--sh-text);
}

/* ---- 抽屉底部操作栏 ---- */
.control-footer {
  padding: 10px 13px;
  border-top: 1px solid var(--sh-border-subtle);
  flex-shrink: 0;
}

.clear-btn {
  width: 100%;
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.38);
  background: rgba(127, 29, 29, 0.28);
  color: #fecaca;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.clear-btn:hover:not(:disabled) {
  background: rgba(185, 28, 28, 0.42);
  border-color: rgba(252, 165, 165, 0.68);
  color: #fff1f2;
}

.clear-btn:disabled {
  background: rgba(10, 26, 25, 0.55);
  border-color: rgba(148, 163, 184, 0.14);
  color: rgba(154, 180, 172, 0.42);
  cursor: not-allowed;
}

.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.slide-fade-enter-from,
.slide-fade-leave-to {
  transform: translateY(-4px);
  opacity: 0;
}

@media (max-width: 768px) {
  .left-hud-stack {
    width: 204px;
  }

  .shader-controls {
    width: 232px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
  }
}
</style>
