<template>
  <MapWorkspaceShell :tools="dockTools">
    <!-- 面板插槽：右侧工具坞互斥展开，同一时刻只显示一个 -->
    <template #panel-camera>
      <div class="hud-panel">
        <div class="hud-section">
          <div class="hud-section-head">
            <span class="hud-section-title">实时镜头遥测</span>
          </div>
          <div class="hud-kv-list">
            <div v-for="row in cameraRows" :key="row.key" class="hud-kv-row">
              <span class="hud-kv-label">{{ row.label }}</span>
              <div class="hud-kv-right">
                <span class="hud-kv-value">{{ row.value }}</span>
                <button
                  type="button"
                  class="hud-copy-btn"
                  :class="{ copied: copiedCamKey === row.key }"
                  :title="copiedCamKey === row.key ? '已复制' : `复制${row.label}`"
                  @click="copyCameraRow(row)"
                >
                  <svg v-if="copiedCamKey === row.key" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <svg v-else viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="hud-btn cam-copy-all"
          :class="{ 'is-copied': copiedCamKey === '__all__' }"
          @click="copyAllCamera"
        >
          <span>{{ copiedCamKey === '__all__' ? '已复制全部镜头参数' : '复制全部镜头参数' }}</span>
        </button>
      </div>
    </template>

    <template #panel-click>
        <ClickInfoPanel
          :point="clickPoint"
          v-model:checked="isClickChecked"
          @change="handleClickCheckedChange"
          crs="wgs84"
          theme="dark"
        />
    </template>

    <template #panel-layer>
      <div class="hud-panel layer-hud-compact">
        <div class="hud-section layer-compact-section">
          <div class="hud-section-head">
            <span class="hud-section-title">三维专题图层</span>
          </div>

          <div class="layer-compact-list">
            <label class="layer-row" :class="{ 'is-active': showYaRiver }">
              <span class="layer-row-label">雅安河流</span>
              <span class="hud-switch sm">
                <input type="checkbox" v-model="showYaRiver" @change="toggleYaRiver" />
                <span class="hud-switch-track"></span>
              </span>
            </label>

            <label class="layer-row" :class="{ 'is-active': showScPeak }">
              <span class="layer-row-label">四川山峰</span>
              <span class="hud-switch sm">
                <input type="checkbox" v-model="showScPeak" @change="toggleScPeak" />
                <span class="hud-switch-track"></span>
              </span>
            </label>

            <div class="layer-group-block" :class="{ 'is-active': showScXzq }">
              <label class="layer-row">
                <span class="layer-row-label">四川行政区</span>
                <span class="hud-switch sm">
                  <input type="checkbox" v-model="showScXzq" @change="toggleScXzq" />
                  <span class="hud-switch-track"></span>
                </span>
              </label>

              <div v-if="showScXzq" class="xzq-controls">
                <div class="hud-segmented sm" role="radiogroup" aria-label="行政区显示级别">
                  <button
                    v-for="item in SC_XZQ_MODES"
                    :key="item.value"
                    type="button"
                    class="hud-seg-btn"
                    role="radio"
                    :aria-checked="scXzqMode === item.value"
                    :aria-disabled="!isScXzqModeAvailable(item)"
                    :title="getScXzqTabTitle(item)"
                    :class="{
                      active: scXzqMode === item.value,
                      'is-available': isScXzqModeAvailable(item),
                      'is-unavailable': !isScXzqModeAvailable(item)
                    }"
                    @click="selectScXzqMode(item.value)"
                  >
                    {{ item.label }}
                  </button>
                </div>

                <div class="xzq-opacity-row">
                  <span class="xzq-opacity-label">透明度</span>
                  <input
                    v-model.number="scXzqOpacity"
                    type="range"
                    class="xzq-opacity-slider"
                    min="0.15"
                    max="1"
                    step="0.05"
                    aria-label="行政区图层透明度"
                    @input="applyScXzqOpacity"
                  />
                  <span class="xzq-opacity-value">{{ Math.round(scXzqOpacity * 100) }}%</span>
                </div>

                <div
                  v-if="scXzqModeHint"
                  class="xzq-mode-hint"
                  :class="{ 'is-warn': isScXzqSelectedUnavailable }"
                >
                  {{ scXzqModeHint }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #panel-locate>
        <LocatePanel theme="dark" @locate="handleLocate" @clear="handleClear" />
    </template>

    <template #panel-shp>
        <ShpPanel 
          theme="dark"
          default-crs="wgs84"
          @add-layer="handleShpAddLayer" 
          @toggle-layer="handleShpToggleLayer" 
          @delete-layer="handleShpDeleteLayer" 
          @focus-layer="handleShpFocusLayer" 
          @focus-feature="handleShpFocusFeature"
          @toggle-label-field="handleShpToggleLabelField"
          @change-layer-style="rebuildShpLayer"
          @clear-all="handleShpClearAll" 
        />
    </template>

    <template #panel-json>
        <JsonPanel 
          theme="dark"
          default-crs="wgs84"
          @add-layer="handleJsonAddLayer" 
          @toggle-layer="handleJsonToggleLayer" 
          @delete-layer="handleJsonDeleteLayer" 
          @focus-layer="handleJsonFocusLayer" 
          @focus-feature="handleJsonFocusFeature"
          @toggle-label-field="handleJsonToggleLabelField"
          @clear-all="handleJsonClearAll" 
        />
    </template>

    <template #panel-points>
        <LocationTablePanel 
          theme="dark"
          :points="locationList" 
          @toggle-visible="handleToggleVisible"
          @delete-item="handleDeleteItem"
          @focus-item="handleFocusItem"
          @clear-all="handleClear"
        />
    </template>

    <template #panel-dmal>
      <div class="hud-panel">
        <div v-if="dmalResults.length === 0" class="hud-empty">
          暂无范围查询结果。
        </div>
        <div v-else class="hud-section">
          <div class="hud-section-head">
            <span class="hud-section-title">管理范围线结果</span>
            <span class="dmal-count">{{ dmalResults.length }} 条</span>
          </div>
          <div class="dmal-list hud-scroll">
            <label v-for="item in dmalResults" :key="item.id" class="hud-switch-row is-plain">
              <div class="hud-switch-meta">
                <span class="hud-switch-label" :title="item.name">{{ item.name }}</span>
              </div>
              <span class="hud-switch sm">
                <input type="checkbox" v-model="item.show" @change="toggleDmalEntity(item)" />
                <span class="hud-switch-track"></span>
              </span>
            </label>
          </div>
        </div>
      </div>
    </template>

    <template #panel-settings>
      <div class="hud-panel zoom-settings-hud">
        <div class="hud-section">
          <div class="hud-section-head">
            <span class="hud-section-title">滚轮缩放灵敏度</span>
            <button type="button" class="settings-reset-link" @click="resetCesiumWheelPrefs">恢复默认</button>
          </div>

          <div class="hud-segmented sm" role="radiogroup" aria-label="滚轮缩放预设">
            <button
              v-for="preset in CESIUM_WHEEL_PRESETS"
              :key="preset.key"
              type="button"
              class="hud-seg-btn"
              role="radio"
              :aria-checked="isWheelPresetActive(preset)"
              :class="{ active: isWheelPresetActive(preset) }"
              @click="applyCesiumWheelPreset(preset)"
            >
              {{ preset.label }}
            </button>
          </div>

          <div class="settings-slider-group">
            <div class="settings-slider-head">
              <label for="cesiumZoomFactorInput">滚轮步进系数</label>
              <span class="settings-slider-val">{{ cesiumWheelPrefs.zoomFactor.toFixed(1) }}</span>
            </div>
            <div class="settings-slider-row">
              <input
                id="cesiumZoomFactorInput"
                v-model.number="cesiumWheelPrefs.zoomFactor"
                type="range"
                class="hud-slider"
                min="0.4"
                max="6.0"
                step="0.1"
              />
            </div>
            <div class="settings-slider-hint">越小越精细（Cesium 原生默认 5.0）</div>
          </div>

          <div class="settings-slider-group">
            <div class="settings-slider-head">
              <label for="cesiumInertiaZoomInput">缩放惯性衰减</label>
              <span class="settings-slider-val">{{ cesiumWheelPrefs.inertiaZoom.toFixed(2) }}</span>
            </div>
            <div class="settings-slider-row">
              <input
                id="cesiumInertiaZoomInput"
                v-model.number="cesiumWheelPrefs.inertiaZoom"
                type="range"
                class="hud-slider"
                min="0"
                max="0.95"
                step="0.05"
              />
            </div>
            <div class="settings-slider-hint">0 为无惯性即停（原生默认 0.80）</div>
          </div>
        </div>

        <div class="hud-section">
          <div class="hud-section-head">
            <span class="hud-section-title">辅助控件</span>
          </div>
          <label class="layer-row" :class="{ 'is-active': cesiumWheelPrefs.showZoomBar }">
            <span class="layer-row-label">左下角拖拽缩放条</span>
            <span class="hud-switch sm">
              <input type="checkbox" v-model="cesiumWheelPrefs.showZoomBar" />
              <span class="hud-switch-track"></span>
            </span>
          </label>
        </div>
      </div>
    </template>
    
    <template #dock-actions>
      <UploadBtn variant="dock" :map="viewerInstance" />
      <LocationBtn variant="dock" :map="viewerInstance" />
    </template>
    
    <!-- 地图舞台：引擎容器 -->
    <div class="cesium-page">
      <div id="cesiumContainer">
        <div v-show="dmalToolVisible" class="dmal-tool-popup"
          :style="{ left: dmalToolPos.x + 'px', top: dmalToolPos.y + 'px' }">
          <div class="dmal-tool-header">
            <span>查询附近管理范围线</span>
            <div class="close-btn" @click="dmalToolVisible = false">×</div>
          </div>
          <div class="dmal-tool-body">
            <div class="locate-item">
              <label>范围(km): </label>
              <input type="number" v-model="dmalQueryDistance" min="1" max="50" class="locate-input"
                style="width:80px;" />
            </div>
            <button class="locate-btn" style="width:100%; margin-top:10px;" @click="queryDmal" :disabled="isDmalLoading">
              {{ isDmalLoading ? '查询中...' : '查询' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 左下角可拖拽精细缩放条 -->
      <CesiumZoomControl :viewer="viewerInstance" />
    </div>
  </MapWorkspaceShell>
</template>

<script setup>
import { ref, reactive, shallowRef, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import * as Cesium from 'cesium'
import proj4 from 'proj4'
import { api } from '@/utils/request.js'
import { getTiandituToken } from '@/utils/tiandituToken.js'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import IconChevronDown from '../../components/icons/IconChevronDown.vue'
import UploadBtn from '@/components/UploadBtn.vue'
import LocationBtn from '@/components/LocationBtn.vue'
import CesiumZoomControl from '@/components/CesiumZoomControl.vue'
import {
  cesiumWheelPrefs,
  CESIUM_WHEEL_PRESETS,
  applyCesiumWheelPreset,
  resetCesiumWheelPrefs
} from '@/composables/useCesiumWheelPrefs.js'
import ClickInfoPanel from '@/components/ClickInfoPanel.vue'
import LocatePanel from '@/components/LocatePanel.vue'
import LocationTablePanel from '@/components/LocationTablePanel.vue'
import ShpPanel from '@/components/ShpPanel.vue'
import JsonPanel from '@/components/JsonPanel.vue'
import MapWorkspaceShell from '@/layouts/MapWorkspaceShell.vue'
import { copyText } from '@/utils/clipboard'
import { createResilientWorldTerrain, patchCesiumTerrainClampCache } from '@/utils/cesiumTerrain.js'
import { renderGeoJsonToCesium, flashFeatureCesium, clearCesiumHighlight, renderGeoJsonLabelsCesium, clearGeoJsonLabelsCesium } from '@/utils/shpMapRenderer.js'
import scXzqPoints from '@/assets/scXzqPoints.json'


const router = useRouter()
const viewerInstance = shallowRef(null)

const cameraInfo = ref({
  heading: '0.00',
  pitch: '0.00',
  longitude: '0.00',
  latitude: '0.00',
  height: '0.00'
})

const cameraRows = computed(() => [
  { key: 'heading', label: '航向角 (Heading)', value: cameraInfo.value.heading },
  { key: 'pitch', label: '俯仰角 (Pitch)', value: cameraInfo.value.pitch },
  { key: 'longitude', label: '视角经度', value: cameraInfo.value.longitude },
  { key: 'latitude', label: '视角纬度', value: cameraInfo.value.latitude },
  { key: 'height', label: '视角高度', value: cameraInfo.value.height }
])

const copiedCamKey = ref(null)
let camCopyTimer = null

const markCamCopied = (key) => {
  copiedCamKey.value = key
  if (camCopyTimer) clearTimeout(camCopyTimer)
  camCopyTimer = setTimeout(() => { copiedCamKey.value = null }, 1500)
}

const copyCameraRow = async (row) => {
  const ok = await copyText(row.value)
  if (ok) markCamCopied(row.key)
}

const copyAllCamera = async () => {
  const txt = cameraRows.value.map(r => `${r.label}: ${r.value}`).join('\n')
  const ok = await copyText(txt)
  if (ok) markCamCopied('__all__')
}

const clickPoint = ref(null)
const isClickChecked = ref(false)
const locationList = ref([])
let idCounter = 1

const isCollapsed = ref(true)

const updateClickMarker = () => {
  if (!viewer) return
  if (isClickChecked.value && clickPoint.value) {
    const pos = Cesium.Cartesian3.fromDegrees(clickPoint.value.lng, clickPoint.value.lat, 0)
    const heightRef =
      Cesium.HeightReference.CLAMP_TO_TERRAIN ?? Cesium.HeightReference.CLAMP_TO_GROUND
    if (!clickRedDotEntity) {
      clickRedDotEntity = viewer.entities.add({
        id: 'click_red_dot',
        position: pos,
        point: {
          color: Cesium.Color.RED,
          pixelSize: 10,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: heightRef,
          scaleByDistance: new Cesium.NearFarScalar(500, 1.15, 120000, 0.55)
        }
      })
    } else {
      clickRedDotEntity.position = pos
      clickRedDotEntity.show = true
    }
  } else {
    if (clickRedDotEntity) {
      clickRedDotEntity.show = false
    }
  }
}

const handleClickCheckedChange = (val) => {
  isClickChecked.value = val
  updateClickMarker()
}

const isClickCollapsed = ref(true)
const isLayerCollapsed = ref(true)
const isLocateCollapsed = ref(true)

const locateForm = ref({
  type: 'WGS84',
  format: 'degree',
  x: '',
  y: '',
  zone: 34,
  dms: {
    x_deg: '', x_min: '', x_sec: '',
    y_deg: '', y_min: '', y_sec: ''
  }
})
const inputPointIds = ref([])

const dmalToolVisible = ref(false)
const dmalToolPos = reactive({ x: 0, y: 0 })
const dmalQueryDistance = ref(5)
const dmalResultVisible = ref(false)
const isDmalResultCollapsed = ref(false)
const dmalResults = ref([])
let lastInputCartesian = null
let lastInputCoord = null
const isDmalLoading = ref(false)

// 右侧工具坞入口：结果类面板无数据时置灰，避免抽屉空开
const dockTools = computed(() => [
  { key: 'camera', label: '镜头信息', short: '镜头' },
  { key: 'click', label: '点击查询', short: '查询' },
  { key: 'layer', label: '图层控制', short: '图层', width: 242, compact: true },
  { key: 'locate', label: '坐标定位', short: '定位' },
  { key: 'shp', label: 'SHP 图层', short: 'SHP' },
  { key: 'json', label: 'GeoJSON 图层', short: 'JSON' },
  {
    key: 'points',
    label: '定位结果列表',
    short: '点位',
    disabled: locationList.value.length === 0,
    badge: locationList.value.length || null
  },
  {
    key: 'dmal',
    label: '范围查询结果',
    short: '范围',
    disabled: !dmalResultVisible.value,
    badge: dmalResults.value.length || null
  },
  { key: 'settings', label: '交互设置', short: '设置', width: 268, compact: true }
])

const isWheelPresetActive = (preset) =>
  Math.abs(cesiumWheelPrefs.zoomFactor - preset.zoomFactor) < 0.01 &&
  Math.abs(cesiumWheelPrefs.inertiaZoom - preset.inertiaZoom) < 0.01

const showYaRiver = ref(false)
const showScPeak = ref(false)
const showScXzq = ref(false)
const scXzqMode = ref('auto')
const scXzqAutoLevel = ref('county')
const scXzqOpacity = ref(1)
const currentEqZoom = ref(10)

// minZoom 供 UI 可用性判断与提示（乡 z≥11，村 z≥12）；minimumTerrainLevel 供 Cesium EPSG:4326 ImageryLayer 拦截低级别地形瓦片
const SC_XZQ_MODES = [
  { value: 'auto', label: '自动' },
  { value: 'province', label: '省', layers: ['basemap:sc_xzq_province_polygon'], vectorLabels: true },
  { value: 'city', label: '市', layers: ['basemap:sc_xzq_city_polygon'], vectorLabels: true },
  { value: 'county', label: '县', layers: ['basemap:sc_xzq_county_polygon'], vectorLabels: true },
  { value: 'town', label: '乡', layers: ['basemap:sc_xzq_town_polygon', 'basemap:sc_xzq_town_point'], minZoom: 11, minimumTerrainLevel: 10, vectorLabels: false },
  { value: 'village', label: '村', layers: ['basemap:sc_xzq_village_polygon'], minZoom: 12, minimumTerrainLevel: 11, vectorLabels: false }
]

const SC_XZQ_LEVEL_LABELS = {
  province: '省',
  city: '市',
  county: '县',
  town: '乡',
  village: '村'
}

const scXzqAutoLevelLabel = computed(() => SC_XZQ_LEVEL_LABELS[scXzqAutoLevel.value] || '县')

const isScXzqModeAvailable = (item) => {
  if (!item || item.minZoom == null) return true
  return currentEqZoom.value >= item.minZoom - 0.005
}

const getScXzqTabTitle = (item) => {
  if (!item) return ''
  if (!isScXzqModeAvailable(item)) {
    return `需放大至 Zoom ≥ ${item.minZoom} 显示`
  }
  return item.label
}

const isScXzqSelectedUnavailable = computed(() => {
  if (scXzqMode.value === 'auto') return false
  const cfg = SC_XZQ_MODES.find(item => item.value === scXzqMode.value)
  return Boolean(cfg && !isScXzqModeAvailable(cfg))
})

const scXzqModeHint = computed(() => {
  if (scXzqMode.value === 'auto') {
    return `当前自动级别：${scXzqAutoLevelLabel.value}`
  }
  const cfg = SC_XZQ_MODES.find(item => item.value === scXzqMode.value)
  if (!cfg || cfg.minZoom == null) return ''
  if (!isScXzqModeAvailable(cfg)) {
    return `当前缩放不足，请放大至 Zoom ≥ ${cfg.minZoom} 显示`
  }
  return `当前显示：${cfg.label}级行政区`
})

const SC_THREE_PREFECTURES = new Set(['513200', '513300', '513400'])

let viewer = null
let yaRiverLayer = null
let scPeakLayer = null
const scXzqLayersByMode = {}
const scXzqLabelSourcesByMode = {}
let camInfoTimer = null
let xzqAutoTimer = null
let xzqOpacityRaf = null
let handler = null
let clickRedDotEntity = null

const goBack = () => {
  router.push('/')
}

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

const toggleLayerCollapse = () => {
  isLayerCollapsed.value = !isLayerCollapsed.value
}

const handleLocate = ({ longitude, latitude, rawX, rawY }) => {
  const currentId = idCounter++
  const positions = [Cesium.Cartographic.fromDegrees(longitude, latitude)]

  const addPointEntity = (height) => {
    const pointId = `input_point_${Date.now()}_${currentId}`
    const safeHeight = Number.isFinite(height) ? height : 0
    lastInputCartesian = Cesium.Cartesian3.fromDegrees(longitude, latitude, safeHeight)
    lastInputCoord = { lng: longitude, lat: latitude, fallbackHeight: safeHeight }

    const heightRef =
      Cesium.HeightReference.CLAMP_TO_TERRAIN ?? Cesium.HeightReference.CLAMP_TO_GROUND

    const entity = viewer.entities.add({
      id: pointId,
      position: Cesium.Cartesian3.fromDegrees(longitude, latitude, 0),
      point: {
        color: Cesium.Color.fromCssColorString('#2563eb'),
        pixelSize: 10,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
        heightReference: heightRef,
        scaleByDistance: new Cesium.NearFarScalar(500, 1.15, 120000, 0.55)
      },
      label: {
        text: `ID: ${currentId} (${rawX.toFixed(2)}, ${rawY.toFixed(2)})`,
        font: '13px sans-serif',
        fillColor: Cesium.Color.WHITE,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineColor: Cesium.Color.fromCssColorString('#1e293b'),
        outlineWidth: 3,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -20),
        heightReference: heightRef,
      }
    })

    inputPointIds.value.push(pointId)

    const item = {
      id: currentId,
      pointId,
      longitude,
      latitude,
      rawX,
      rawY,
      height: safeHeight,
      visible: true
    }
    locationList.value.push(item)

    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, Math.max(0, safeHeight) + 5000),
      duration: 1.5,
      complete: () => {
        dmalToolVisible.value = true
      }
    })
  }

  Cesium.sampleTerrainMostDetailed(viewer.terrainProvider, positions)
    .then(updated => {
      const h = updated[0].height ?? 0
      addPointEntity(h)
    })
    .catch(() => {
      addPointEntity(0)
    })
}

const handleToggleVisible = (item) => {
  item.visible = !item.visible
  if (!viewer) return
  const entity = viewer.entities.getById(item.pointId)
  if (entity) {
    entity.show = item.visible
  }
}

const handleDeleteItem = (item) => {
  if (viewer) {
    viewer.entities.removeById(item.pointId)
  }
  locationList.value = locationList.value.filter(i => i.id !== item.id)
  inputPointIds.value = inputPointIds.value.filter(id => id !== item.pointId)
}

const handleFocusItem = (item) => {
  if (viewer && item) {
    const feature = {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [item.longitude, item.latitude, item.height || 0]
      },
      properties: {
        name: `ID: #${item.id} (${item.rawX.toFixed(2)}, ${item.rawY.toFixed(2)})`
      }
    }
    flashFeatureCesium(viewer, feature)
  }
}

const handleClear = () => {
  if (viewer) clearCesiumHighlight(viewer)
  inputPointIds.value.forEach(id => {
    viewer.entities.removeById(id)
  })
  inputPointIds.value = []
  locationList.value = []

  dmalToolVisible.value = false
  dmalResultVisible.value = false
  dmalResults.value.forEach(item => {
    if (item.dataSource) {
      viewer.dataSources.remove(item.dataSource)
    }
  })
  dmalResults.value = []
  lastInputCartesian = null
  lastInputCoord = null
}

// SHP 图层渲染与交互处理
const shpDataSourcesMap = {}

const flyToDataSourceSafe = (ds) => {
  if (!viewer || !ds) return
  const entities = ds.entities?.values || []
  if (entities.length === 1 && (entities[0].position || entities[0].billboard || entities[0].point)) {
    viewer.flyTo(ds, {
      duration: 1.5,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-89.9), 5000)
    })
  } else {
    viewer.flyTo(ds)
  }
}

const handleShpAddLayer = async (layer) => {
  if (!viewer) return
  try {
    const ds = await renderGeoJsonToCesium(viewer, layer.geojson, layer.color, layer.style)
    if (ds) {
      shpDataSourcesMap[layer.id] = ds
      ds.show = layer.visible !== false
      flyToDataSourceSafe(ds)
    }
  } catch (err) {
    console.error('Cesium 加载 SHP GeoJSON 失败:', err)
  }
}

// 重建数据源（切换渲染模式 / 调节面填充透明度），并按原有设置重新挂载注记字段
// 滑块拖动会连续触发，用 token 丢弃过期的异步结果，避免旧数据源覆盖新数据源
const shpRenderTokens = {}
const rebuildShpLayer = async (layer) => {
  if (!viewer || !layer) return
  const token = (shpRenderTokens[layer.id] || 0) + 1
  shpRenderTokens[layer.id] = token
  const oldDs = shpDataSourcesMap[layer.id]
  if (oldDs) {
    viewer.dataSources.remove(oldDs)
    delete shpDataSourcesMap[layer.id]
  }
  delete shpLabelEntitiesMap[layer.id]
  try {
    const ds = await renderGeoJsonToCesium(viewer, layer.geojson, layer.color, layer.style)
    if (!ds) return
    if (shpRenderTokens[layer.id] !== token) {
      viewer.dataSources.remove(ds)
      return
    }
    shpDataSourcesMap[layer.id] = ds
    ds.show = layer.visible !== false
    const labelField = shpLabelFieldMap[layer.id]
    if (labelField && ds.show) {
      shpLabelEntitiesMap[layer.id] = renderGeoJsonLabelsCesium(viewer, layer.geojson, labelField, '#ffffff', ds)
    }
  } catch (err) {
    console.error('Cesium 重建 SHP 图层失败:', err)
  }
}

const handleShpToggleLayer = (layer) => {
  const ds = shpDataSourcesMap[layer.id]
  if (ds) {
    ds.show = layer.visible
  }
}

const shpLabelEntitiesMap = {}
// 记录每个图层当前启用的注记字段，供渲染模式切换后重新挂载
const shpLabelFieldMap = {}

const handleShpToggleLabelField = ({ layer, field }) => {
  if (!viewer || !layer) return
  const ds = shpDataSourcesMap[layer.id]
  if (shpLabelEntitiesMap[layer.id]) {
    clearGeoJsonLabelsCesium(viewer, ds, shpLabelEntitiesMap[layer.id])
    delete shpLabelEntitiesMap[layer.id]
  }
  if (field) {
    shpLabelFieldMap[layer.id] = field
    const entities = renderGeoJsonLabelsCesium(viewer, layer.geojson, field, '#ffffff', ds)
    shpLabelEntitiesMap[layer.id] = entities
  } else {
    delete shpLabelFieldMap[layer.id]
  }
}

const handleShpDeleteLayer = (layer) => {
  const ds = shpDataSourcesMap[layer.id]
  if (shpLabelEntitiesMap[layer.id]) {
    clearGeoJsonLabelsCesium(viewer, ds, shpLabelEntitiesMap[layer.id])
    delete shpLabelEntitiesMap[layer.id]
  }
  if (ds && viewer) {
    viewer.dataSources.remove(ds)
    delete shpDataSourcesMap[layer.id]
  }
  delete shpLabelFieldMap[layer.id]
}

const handleShpFocusLayer = (layer) => {
  const ds = shpDataSourcesMap[layer.id]
  if (ds && viewer) {
    flyToDataSourceSafe(ds)
  }
}

const handleShpFocusFeature = (feature) => {
  if (!viewer) return
  flashFeatureCesium(viewer, feature)
}

const handleShpClearAll = () => {
  if (!viewer) return
  clearCesiumHighlight(viewer)
  Object.keys(shpDataSourcesMap).forEach(id => {
    const ds = shpDataSourcesMap[id]
    if (shpLabelEntitiesMap[id]) {
      clearGeoJsonLabelsCesium(viewer, ds, shpLabelEntitiesMap[id])
    }
    if (ds) viewer.dataSources.remove(ds)
  })
  Object.keys(shpDataSourcesMap).forEach(key => delete shpDataSourcesMap[key])
  Object.keys(shpLabelEntitiesMap).forEach(key => delete shpLabelEntitiesMap[key])
  Object.keys(shpLabelFieldMap).forEach(key => delete shpLabelFieldMap[key])
}

// JSON 图层渲染与交互处理
const jsonDataSourcesMap = {}

const handleJsonAddLayer = async (layer) => {
  if (!viewer) return
  try {
    const ds = await renderGeoJsonToCesium(viewer, layer.geojson, layer.color)
    if (ds) {
      jsonDataSourcesMap[layer.id] = ds
      ds.show = layer.visible !== false
      flyToDataSourceSafe(ds)
    }
  } catch (err) {
    console.error('Cesium 加载 JSON GeoJSON 失败:', err)
  }
}

const handleJsonToggleLayer = (layer) => {
  const ds = jsonDataSourcesMap[layer.id]
  if (ds) {
    ds.show = layer.visible
  }
}

const jsonLabelEntitiesMap = {}

const handleJsonToggleLabelField = ({ layer, field }) => {
  if (!viewer || !layer) return
  const ds = jsonDataSourcesMap[layer.id]
  if (jsonLabelEntitiesMap[layer.id]) {
    clearGeoJsonLabelsCesium(viewer, ds, jsonLabelEntitiesMap[layer.id])
    delete jsonLabelEntitiesMap[layer.id]
  }
  if (field) {
    const entities = renderGeoJsonLabelsCesium(viewer, layer.geojson, field, '#ffffff', ds)
    jsonLabelEntitiesMap[layer.id] = entities
  }
}

const handleJsonDeleteLayer = (layer) => {
  const ds = jsonDataSourcesMap[layer.id]
  if (jsonLabelEntitiesMap[layer.id]) {
    clearGeoJsonLabelsCesium(viewer, ds, jsonLabelEntitiesMap[layer.id])
    delete jsonLabelEntitiesMap[layer.id]
  }
  if (ds && viewer) {
    viewer.dataSources.remove(ds)
    delete jsonDataSourcesMap[layer.id]
  }
}

const handleJsonFocusLayer = (layer) => {
  const ds = jsonDataSourcesMap[layer.id]
  if (ds && viewer) {
    flyToDataSourceSafe(ds)
  }
}

const handleJsonFocusFeature = (feature) => {
  if (!viewer) return
  flashFeatureCesium(viewer, feature)
}

const handleJsonClearAll = () => {
  if (!viewer) return
  clearCesiumHighlight(viewer)
  Object.keys(jsonDataSourcesMap).forEach(id => {
    const ds = jsonDataSourcesMap[id]
    if (jsonLabelEntitiesMap[id]) {
      clearGeoJsonLabelsCesium(viewer, ds, jsonLabelEntitiesMap[id])
    }
    if (ds) viewer.dataSources.remove(ds)
  })
  Object.keys(jsonDataSourcesMap).forEach(key => delete jsonDataSourcesMap[key])
  Object.keys(jsonLabelEntitiesMap).forEach(key => delete jsonLabelEntitiesMap[key])
}

const queryDmal = async () => {
  if (!lastInputCartesian) return

  const cartographic = Cesium.Cartographic.fromCartesian(lastInputCartesian)
  const lng = Cesium.Math.toDegrees(cartographic.longitude)
  const lat = Cesium.Math.toDegrees(cartographic.latitude)
  const distance = Math.min(Math.max(parseInt(dmalQueryDistance.value) || 5, 1), 50)

  isDmalLoading.value = true
  try {
    const res = await api.get(`/get_geo_pg/DmalController/nearest_dmal?lng=${lng}&lat=${lat}&distance=${distance}`)
    if (res.code === 200) {
      dmalResults.value.forEach(item => {
        if (item.dataSource) viewer.dataSources.remove(item.dataSource)
      })

      dmalResults.value = (res.data || []).map(item => ({
        ...item,
        show: false,
        dataSource: null
      }))
      dmalResultVisible.value = true
      isDmalResultCollapsed.value = false
    } else {
      alert('查询失败: ' + res.msg)
    }
  } catch (err) {
    alert('查询出错: ' + err.message)
  } finally {
    isDmalLoading.value = false
  }
}

const toggleDmalEntity = (item) => {
  if (item.show) {
    if (!item.geometry) return
    let geoJson;
    try {
      geoJson = JSON.parse(item.geometry)
    } catch (e) { return }

    const feature = {
      type: "Feature",
      properties: { name: item.name },
      geometry: geoJson
    }

    Cesium.GeoJsonDataSource.load(feature, {
      stroke: Cesium.Color.CYAN,
      fill: Cesium.Color.CYAN.withAlpha(0.3),
      strokeWidth: 4,
      clampToGround: true
    }).then(ds => {
      viewer.dataSources.add(ds)
      item.dataSource = ds
    })
  } else {
    if (item.dataSource) {
      viewer.dataSources.remove(item.dataSource)
      item.dataSource = null
    }
  }
}

// GeoServer WMTS 统一走同源路径：开发/预览走代理，生产域名走 Nginx 反向代理，避免跨源缺少 CORS 头导致 net::ERR_FAILED 200 (OK)
const GEOSERVER_WMTS_URL = '/geoserver/gwc/service/wmts'

const toggleYaRiver = () => {
  if (showYaRiver.value) {
    if (!yaRiverLayer) {
      const west = Cesium.Math.toRadians(101.9642680901);
      const south = Cesium.Math.toRadians(28.862478591599995);
      const east = Cesium.Math.toRadians(103.4113808093);
      const north = Cesium.Math.toRadians(30.922261509850014);

      const wmtsProvider = new Cesium.WebMapTileServiceImageryProvider({
        url: GEOSERVER_WMTS_URL,
        layer: "hydro:ya_river",
        style: "",
        format: "image/png",
        tileMatrixSetID: "EPSG:900913",
        tileMatrixLabels: ["EPSG:900913:0", "EPSG:900913:1", "EPSG:900913:2", "EPSG:900913:3", "EPSG:900913:4", "EPSG:900913:5", "EPSG:900913:6",
          "EPSG:900913:7", "EPSG:900913:8", "EPSG:900913:9", "EPSG:900913:10", "EPSG:900913:11", "EPSG:900913:12", "EPSG:900913:13", "EPSG:900913:14",
          "EPSG:900913:15", "EPSG:900913:16", "EPSG:900913:17"],
        rectangle: new Cesium.Rectangle(west, south, east, north),
        maximumLevel: 18,
      });
      yaRiverLayer = viewer.imageryLayers.addImageryProvider(wmtsProvider);
    } else {
      yaRiverLayer.show = true;
    }
  } else {
    if (yaRiverLayer) {
      yaRiverLayer.show = false;
    }
  }
}

const toggleScPeak = () => {
  if (showScPeak.value) {
    if (!scPeakLayer) {
      const west = Cesium.Math.toRadians(97.7523584);
      const south = Cesium.Math.toRadians(26.404817);
      const east = Cesium.Math.toRadians(108.1851447);
      const north = Cesium.Math.toRadians(34.0369559);

      const wmtsProvider = new Cesium.WebMapTileServiceImageryProvider({
        url: GEOSERVER_WMTS_URL,
        layer: "basemap:sc_peak",
        style: "",
        format: "image/png",
        tileMatrixSetID: "EPSG:900913",
        tileMatrixLabels: ["EPSG:900913:0", "EPSG:900913:1", "EPSG:900913:2", "EPSG:900913:3", "EPSG:900913:4", "EPSG:900913:5", "EPSG:900913:6",
          "EPSG:900913:7", "EPSG:900913:8", "EPSG:900913:9", "EPSG:900913:10", "EPSG:900913:11", "EPSG:900913:12", "EPSG:900913:13", "EPSG:900913:14",
          "EPSG:900913:15", "EPSG:900913:16", "EPSG:900913:17"],
        rectangle: new Cesium.Rectangle(west, south, east, north),
        maximumLevel: 18,
      });
      scPeakLayer = viewer.imageryLayers.addImageryProvider(wmtsProvider);
    } else {
      scPeakLayer.show = true;
    }
  } else {
    if (scPeakLayer) {
      scPeakLayer.show = false;
    }
  }
}

const SC_XZQ_TILE_MATRIX_LABELS = Array.from({ length: 18 }, (_, i) => `EPSG:4326:${i}`)

const createScXzqImageryLayer = (layerName, minimumTerrainLevel = 0) => {
  const west = Cesium.Math.toRadians(97.3474249673884)
  const south = Cesium.Math.toRadians(26.04820739505527)
  const east = Cesium.Math.toRadians(108.54256969503558)
  const north = Cesium.Math.toRadians(34.31523870530208)

  const wmtsProvider = new Cesium.WebMapTileServiceImageryProvider({
    url: GEOSERVER_WMTS_URL,
    layer: layerName,
    style: "",
    format: "image/png",
    tileMatrixSetID: "EPSG:4326",
    tileMatrixLabels: SC_XZQ_TILE_MATRIX_LABELS,
    tilingScheme: new Cesium.GeographicTilingScheme(),
    rectangle: new Cesium.Rectangle(west, south, east, north),
    minimumLevel: 0,
    maximumLevel: 17
  })
  const layerOptions = { alpha: scXzqOpacity.value }
  if (minimumTerrainLevel > 0) {
    layerOptions.minimumTerrainLevel = minimumTerrainLevel
  }
  const layer = new Cesium.ImageryLayer(wmtsProvider, layerOptions)
  viewer.imageryLayers.add(layer)
  return layer
}

const createScXzqLabelDataSource = (mode) => {
  const points = scXzqPoints[mode] || []
  const ds = new Cesium.CustomDataSource(`sc_xzq_labels_${mode}`)
  const alpha = Math.min(1, Math.max(0.35, scXzqOpacity.value))
  const fillColor = Cesium.Color.BLACK.withAlpha(alpha)
  const outlineColor = Cesium.Color.WHITE.withAlpha(alpha)
  const pointColor = Cesium.Color.RED.withAlpha(alpha)
  const chengduOutlineColor = Cesium.Color.RED.withAlpha(alpha)

  ds.entities.suspendEvents()
  try {
    points.forEach(pt => {
      const pos = Cesium.Cartesian3.fromDegrees(pt.lng, pt.lat)
      const text = `${pt.name}\n${pt.gb}`

      if (mode === 'province') {
        ds.entities.add({
          position: pos,
          label: {
            text,
            font: 'bold 18px "Microsoft YaHei", sans-serif',
            fillColor,
            outlineColor,
            outlineWidth: 4,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            verticalOrigin: Cesium.VerticalOrigin.CENTER,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        })
      } else if (mode === 'city') {
        const isChengdu = pt.gb === '510100'
        const isThreePref = SC_THREE_PREFECTURES.has(pt.gb)
        const entityOpt = {
          position: pos,
          label: {
            text,
            font: 'bold 13px "Microsoft YaHei", sans-serif',
            fillColor,
            outlineColor,
            outlineWidth: 4,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            verticalOrigin: isThreePref ? Cesium.VerticalOrigin.CENTER : Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: isThreePref ? Cesium.Cartesian2.ZERO : new Cesium.Cartesian2(0, isChengdu ? -12 : -9),
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        }
        if (!isThreePref) {
          entityOpt.point = {
            pixelSize: isChengdu ? 8 : 6,
            color: pointColor,
            outlineColor: isChengdu ? chengduOutlineColor : outlineColor,
            outlineWidth: isChengdu ? 2 : 1,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        }
        const entity = ds.entities.add(entityOpt)
        if (isChengdu) entity._isChengduPoint = true
      } else if (mode === 'county') {
        ds.entities.add({
          position: pos,
          point: {
            pixelSize: 6,
            color: pointColor,
            outlineColor,
            outlineWidth: 1,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          },
          label: {
            text,
            font: 'bold 12px "Microsoft YaHei", sans-serif',
            fillColor,
            outlineColor,
            outlineWidth: 3,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -8),
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        })
      }
    })
  } finally {
    ds.entities.resumeEvents()
  }

  ds._lastLabelAlpha = alpha
  viewer.dataSources.add(ds)
  return ds
}

const applyScXzqLabelAlpha = (ds, opacity) => {
  if (!ds) return
  const alpha = Math.min(1, Math.max(0.35, opacity))
  if (ds._lastLabelAlpha === alpha) return
  const fillColor = Cesium.Color.BLACK.withAlpha(alpha)
  const outlineColor = Cesium.Color.WHITE.withAlpha(alpha)
  const pointColor = Cesium.Color.RED.withAlpha(alpha)
  const chengduOutlineColor = Cesium.Color.RED.withAlpha(alpha)

  ds.entities.suspendEvents()
  try {
    ds.entities.values.forEach(entity => {
      if (entity.label) {
        entity.label.fillColor = fillColor
        entity.label.outlineColor = outlineColor
      }
      if (entity.point) {
        entity.point.color = pointColor
        entity.point.outlineColor = entity._isChengduPoint ? chengduOutlineColor : outlineColor
      }
    })
  } finally {
    ds.entities.resumeEvents()
  }
  ds._lastLabelAlpha = alpha
}

const resolveActiveScXzqKey = () => {
  return scXzqMode.value === 'auto' ? scXzqAutoLevel.value : scXzqMode.value
}

const syncScXzqLayers = () => {
  if (!viewer) return
  const activeKey = showScXzq.value ? resolveActiveScXzqKey() : null

  Object.entries(scXzqLayersByMode).forEach(([modeKey, list]) => {
    const shouldShow = modeKey === activeKey
    list.forEach(layer => {
      if (layer.show !== shouldShow) layer.show = shouldShow
    })
  })
  Object.entries(scXzqLabelSourcesByMode).forEach(([modeKey, ds]) => {
    const shouldShow = modeKey === activeKey
    if (ds.show !== shouldShow) ds.show = shouldShow
  })
  if (!activeKey) return

  const cfg = SC_XZQ_MODES.find(item => item.value === activeKey)
  if (!cfg || !cfg.layers) return

  if (!scXzqLayersByMode[activeKey]) {
    scXzqLayersByMode[activeKey] = cfg.layers.map(name => createScXzqImageryLayer(name, cfg.minimumTerrainLevel || 0))
  }
  scXzqLayersByMode[activeKey].forEach(layer => {
    if (layer.alpha !== scXzqOpacity.value) layer.alpha = scXzqOpacity.value
    if (!layer.show) layer.show = true
  })

  if (cfg.vectorLabels) {
    if (!scXzqLabelSourcesByMode[activeKey]) {
      scXzqLabelSourcesByMode[activeKey] = createScXzqLabelDataSource(activeKey)
    } else {
      applyScXzqLabelAlpha(scXzqLabelSourcesByMode[activeKey], scXzqOpacity.value)
      if (!scXzqLabelSourcesByMode[activeKey].show) {
        scXzqLabelSourcesByMode[activeKey].show = true
      }
    }
  }
}

const toggleScXzq = () => {
  if (showScXzq.value) {
    updateScXzqAutoLevelByCamera(true)
  }
  syncScXzqLayers()
}

const selectScXzqMode = (mode) => {
  const cfg = SC_XZQ_MODES.find(item => item.value === mode)
  if (!isScXzqModeAvailable(cfg)) return
  if (scXzqMode.value === mode) return
  scXzqMode.value = mode
  if (mode === 'auto') {
    updateScXzqAutoLevelByCamera(true)
  }
  if (showScXzq.value) {
    syncScXzqLayers()
  }
}

const applyScXzqOpacity = () => {
  const key = resolveActiveScXzqKey()
  const active = scXzqLayersByMode[key]
  if (active) {
    active.forEach(layer => { layer.alpha = scXzqOpacity.value })
  }
  if (xzqOpacityRaf !== null) {
    cancelAnimationFrame(xzqOpacityRaf)
  }
  xzqOpacityRaf = requestAnimationFrame(() => {
    xzqOpacityRaf = null
    const currentKey = resolveActiveScXzqKey()
    applyScXzqLabelAlpha(scXzqLabelSourcesByMode[currentKey], scXzqOpacity.value)
  })
}




// 初始视角：成都市（WGS84 104.0657, 30.6595），缩放级别 10
const CHENGDU_CENTER = { lng: 104.0657, lat: 30.6595 }
const INITIAL_ZOOM = 10

// Web 墨卡托缩放级别（与 Baidu / TianDiTu / Leaflet 页面保持一致的 zoom）换算为 Cesium 相机离地高度
// 依据：标准 Web 墨卡托在纬度 lat 处的地面分辨率为 156543.03392 * cos(lat) / 2^zoom 米/像素，
// 乘以视口像素高度得到画面覆盖的地面高度，再按 60° 垂直视场角反算相机高度
const zoomToCameraHeight = (zoom, lat, viewportHeight) => {
  const metersPerPixel = (156543.03392 * Math.cos(Cesium.Math.toRadians(lat))) / Math.pow(2, zoom)
  return (metersPerPixel * viewportHeight) / (2 * Math.tan(Cesium.Math.toRadians(60) / 2))
}

const cameraHeightToZoom = (height, lat, viewportHeight) => {
  const safeHeight = Math.max(height, 1)
  const metersPerPixel = (safeHeight * 2 * Math.tan(Cesium.Math.toRadians(60) / 2)) / (viewportHeight || 900)
  return Math.log2((156543.03392 * Math.cos(Cesium.Math.toRadians(lat))) / metersPerPixel)
}

const SC_XZQ_ZOOM_HYSTERESIS = 0.25
const getScXzqLevelForZoom = (z, currentLevel = null) => {
  if (currentLevel === 'province' && z < 7 + SC_XZQ_ZOOM_HYSTERESIS) return 'province'
  if (currentLevel === 'city' && z >= 7 - SC_XZQ_ZOOM_HYSTERESIS && z < 9 + SC_XZQ_ZOOM_HYSTERESIS) return 'city'
  if (currentLevel === 'county' && z >= 9 - SC_XZQ_ZOOM_HYSTERESIS && z < 12 + SC_XZQ_ZOOM_HYSTERESIS) return 'county'
  if (currentLevel === 'town' && z >= 12 - SC_XZQ_ZOOM_HYSTERESIS && z < 14 + SC_XZQ_ZOOM_HYSTERESIS) return 'town'
  if (currentLevel === 'village' && z >= 14 - SC_XZQ_ZOOM_HYSTERESIS) return 'village'

  if (z < 7) return 'province'
  if (z < 9) return 'city'
  if (z < 12) return 'county'
  if (z < 14) return 'town'
  return 'village'
}

const updateScXzqAutoLevelByCamera = (ignoreHysteresis = false) => {
  if (!viewer) return
  const carto = Cesium.Cartographic.fromCartesian(viewer.camera.position)
  const latDeg = Cesium.Math.toDegrees(carto.latitude)
  const vpH = viewer.scene.canvas.clientHeight || 900
  const eqZoom = cameraHeightToZoom(carto.height, latDeg, vpH)
  currentEqZoom.value = eqZoom
  const nextLevel = getScXzqLevelForZoom(eqZoom, ignoreHysteresis ? null : scXzqAutoLevel.value)
  if (nextLevel !== scXzqAutoLevel.value) {
    scXzqAutoLevel.value = nextLevel
    if (showScXzq.value && scXzqMode.value === 'auto') {
      syncScXzqLayers()
    }
  }
}

const initCesium = () => {
  Cesium.Ion.defaultAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI0MjczNDgzMy1hYzE1LTRjNWYtODZhMS01MjZkNWRiMDc2MmUiLCJpZCI6ODIxMzAsImlhdCI6MTY0NDU0ODc0M30.LpGXXWsbQXucV5MTeC2g8BCAQWiZp612gosWcK-7ocE"

  viewer = new Cesium.Viewer("cesiumContainer", {
    infoBox: false,
    selectionIndicator: false,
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

  // 开启地形深度测试，使实体紧贴地表且视角变动时不产生视差相对漂移
  viewer.scene.globe.depthTestAgainstTerrain = true

  // 禁用 Cesium 默认双击实体进入 trackedEntity（围绕实体旋转、无法平移地图）的行为
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(
    Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK
  )

  // 修复 Cesium 1.138 QuadtreeTile 贴地高度缓存复用 scratchPosition 导致的漂浮 Bug
  patchCesiumTerrainClampCache(Cesium, viewer)

  viewerInstance.value = viewer

  // 设置初始视角（成都市，zoom 10 对应的相机高度）
  const viewportHeight = viewer.scene.canvas.clientHeight || 900
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(
      CHENGDU_CENTER.lng,
      CHENGDU_CENTER.lat,
      zoomToCameraHeight(INITIAL_ZOOM, CHENGDU_CENTER.lat, viewportHeight)
    ),
    orientation: {
      heading: Cesium.Math.toRadians(360.00),
      pitch: Cesium.Math.toRadians(-89.90),
      roll: 0.0
    }
  })

  // 更新相机信息的函数
  const updateCameraInfo = () => {
    const heading = Cesium.Math.toDegrees(viewer.camera.heading).toFixed(2)
    const pitch = Cesium.Math.toDegrees(viewer.camera.pitch).toFixed(2)
    const positionCartographic = Cesium.Cartographic.fromCartesian(viewer.camera.position)
    const longitude = Cesium.Math.toDegrees(positionCartographic.longitude).toFixed(2)
    const latitude = Cesium.Math.toDegrees(positionCartographic.latitude).toFixed(2)
    const height = positionCartographic.height.toFixed(2)

    cameraInfo.value = { heading, pitch, longitude, latitude, height }
  }

  const handleCameraChanged = () => {
    if (!camInfoTimer) {
      camInfoTimer = setTimeout(() => {
        camInfoTimer = null
        updateCameraInfo()
      }, 100)
    }
    if (xzqAutoTimer) clearTimeout(xzqAutoTimer)
    xzqAutoTimer = setTimeout(() => {
      xzqAutoTimer = null
      updateScXzqAutoLevelByCamera()
    }, 150)
  }

  const handleCameraMoveEnd = () => {
    if (camInfoTimer) {
      clearTimeout(camInfoTimer)
      camInfoTimer = null
    }
    if (xzqAutoTimer) {
      clearTimeout(xzqAutoTimer)
      xzqAutoTimer = null
    }
    updateCameraInfo()
    updateScXzqAutoLevelByCamera()
  }

  // 提高相机变化触发灵敏度，配合节流/防抖保证自动切换行政区级别及时且不抖动
  viewer.camera.percentageChanged = 0.05

  // 监听相机变化
  viewer.camera.changed.addEventListener(handleCameraChanged)
  viewer.camera.moveEnd.addEventListener(handleCameraMoveEnd)

  // 初始化时立即更新一次
  updateCameraInfo()
  updateScXzqAutoLevelByCamera(true)

  // 添加天地图
  addTiandituLayer()
  addToomapLayer()

  viewer.scene.preRender.addEventListener(() => {
    if (dmalToolVisible.value && lastInputCoord) {
      const liveH = viewer.scene.globe?.getHeight(
        Cesium.Cartographic.fromDegrees(lastInputCoord.lng, lastInputCoord.lat)
      )
      const pos = Cesium.Cartesian3.fromDegrees(
        lastInputCoord.lng,
        lastInputCoord.lat,
        Number.isFinite(liveH) ? liveH : (lastInputCoord.fallbackHeight ?? 0)
      )
      const canvasPos = Cesium.SceneTransforms.worldToWindowCoordinates(viewer.scene, pos)
      if (canvasPos) {
        dmalToolPos.x = canvasPos.x + 20
        dmalToolPos.y = canvasPos.y - 20
      }
    }
  })

  // 处理点击事件
  handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas)
  handler.setInputAction((click) => {
    // 更新点击位置的经纬度
    if (isClickChecked.value) {
      const ray = viewer.camera.getPickRay(click.position)
      const cartesian =
        (ray && viewer.scene.globe?.pick(ray, viewer.scene)) ||
        viewer.scene.pickPosition(click.position) ||
        viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid)
      if (cartesian) {
        const cartographic = Cesium.Cartographic.fromCartesian(cartesian)
        const longitude = Cesium.Math.toDegrees(cartographic.longitude)
        const latitude = Cesium.Math.toDegrees(cartographic.latitude)
        clickPoint.value = { lng: longitude, lat: latitude }
        updateClickMarker()
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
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


onMounted(() => {
  initCesium()
})

onUnmounted(() => {
  if (camInfoTimer) {
    clearTimeout(camInfoTimer)
    camInfoTimer = null
  }
  if (xzqAutoTimer) {
    clearTimeout(xzqAutoTimer)
    xzqAutoTimer = null
  }
  if (xzqOpacityRaf !== null) {
    cancelAnimationFrame(xzqOpacityRaf)
    xzqOpacityRaf = null
  }
  viewerInstance.value = null
  if (handler) {
    handler.destroy()
  }
  if (viewer) {
    viewer.destroy()
  }
})
</script>

<style scoped>
.cesium-page {
  width: 100%;
  height: 100%;
  position: relative;
}

:deep(.cesium-viewer-bottom) {
  display: none !important;
}

.header-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 60px;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  padding: 0 20px;
  z-index: 1000;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  color: white;
  cursor: pointer;
  transition: all 0.3s ease;
  font-size: 14px;
}

.back-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.back-btn svg {
  width: 20px;
  height: 20px;
}

.header-bar h1 {
  color: white;
  font-size: 24px;
  margin-left: 30px;
  font-weight: 600;
}

#cesiumContainer {
  position: absolute;
  width: 100%;
  height: 100%;
  top: 0;
  left: 0;
}

/* 面板进右侧工具坞后占满抽屉宽度（覆盖各自自带的 min-width / max-width） */
.camera-info,
.layer-control,
.click-info-panel,
.locate-control-panel,
.shp-control-panel,
.json-control-panel,
.location-table-panel {
  min-width: 0;
  max-width: none;
  width: 100%;
}

.cam-copy-all {
  width: 100%;
}

.cam-copy-all.is-copied {
  background: var(--hud-success-soft);
  border-color: rgba(16, 185, 129, 0.4);
  color: #6ee7b7;
}

.dmal-count {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--hud-text-subtle);
}

.dmal-list {
  max-height: 360px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.locate-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.locate-item label {
  color: #bed5cd;
  font-size: 12.5px;
  white-space: nowrap;
}

.locate-input {
  background: rgba(4, 18, 17, 0.82);
  border: 1px solid rgba(94, 206, 144, 0.24);
  color: #edf7f3;
  padding: 5px 8px;
  border-radius: 7px;
  font-size: 12.5px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.locate-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.16);
}

.locate-btn {
  flex: 1;
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  color: #031712;
  border: 1px solid rgba(94, 206, 144, 0.65);
  padding: 7px 0;
  border-radius: 7px;
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 700;
  transition: background 0.16s ease, transform 0.14s ease, box-shadow 0.16s ease;
}

.locate-btn:hover:not(:disabled) {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
  box-shadow: 0 4px 14px rgba(52, 211, 153, 0.28);
}

.locate-btn:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.locate-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.close-btn {
  cursor: pointer;
  font-size: 18px;
  color: #90afa5;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 6px;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.close-btn:hover {
  color: #edf7f3;
  background: rgba(94, 206, 144, 0.14);
}

.dmal-tool-popup {
  position: absolute;
  z-index: 500;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(6, 22, 26, 0.96) 100%);
  border: 1px solid rgba(94, 206, 144, 0.22);
  border-radius: 12px;
  padding: 12px;
  color: #edf7f3;
  box-shadow: 0 14px 36px rgba(0, 10, 9, 0.62), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  min-width: 210px;
}

.dmal-tool-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #edf7f3;
  margin-bottom: 10px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
  padding-bottom: 8px;
}

.dmal-tool-body {
  font-size: 12.5px;
  color: #bed5cd;
}

/* ---------- 紧凑型三维专题图层面板 ---------- */
.layer-hud-compact {
  gap: 8px;
}

.layer-compact-section {
  gap: 6px;
}

.layer-compact-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.layer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.14s var(--hud-ease), border-color 0.14s var(--hud-ease);
}

.layer-row:hover {
  background: rgba(94, 206, 144, 0.08);
}

.layer-row.is-active {
  background: rgba(94, 206, 144, 0.10);
  border-color: rgba(94, 206, 144, 0.22);
}

.layer-row-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--hud-text);
  line-height: 1.25;
  white-space: nowrap;
}

.layer-group-block {
  border-radius: 7px;
  border: 1px solid transparent;
  transition: background-color 0.14s var(--hud-ease), border-color 0.14s var(--hud-ease);
}

.layer-group-block.is-active {
  background: rgba(94, 206, 144, 0.08);
  border-color: rgba(94, 206, 144, 0.22);
}

.xzq-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 2px 8px 8px;
}

.xzq-controls .hud-seg-btn {
  padding: 0 2px;
  transition: background-color 0.16s var(--hud-ease), color 0.16s var(--hud-ease), border-color 0.16s var(--hud-ease), opacity 0.16s var(--hud-ease);
}

.xzq-controls .hud-seg-btn.is-available:not(.active) {
  color: var(--hud-text);
}

.xzq-controls .hud-seg-btn.is-unavailable {
  color: rgba(148, 163, 184, 0.42);
  opacity: 0.55;
  cursor: not-allowed;
}

.xzq-controls .hud-seg-btn.is-unavailable:hover:not(.active) {
  color: rgba(148, 163, 184, 0.42);
  background: transparent;
}

.xzq-controls .hud-seg-btn.active.is-unavailable {
  background: rgba(148, 163, 184, 0.14);
  border-color: rgba(148, 163, 184, 0.34);
  color: rgba(203, 213, 225, 0.68);
  opacity: 0.85;
}

.xzq-opacity-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.xzq-opacity-label {
  font-size: 11px;
  color: var(--hud-text-muted);
  white-space: nowrap;
}

.xzq-opacity-slider {
  flex: 1;
  min-width: 0;
  height: 4px;
  accent-color: #5ece90;
  cursor: pointer;
}

.xzq-opacity-value {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--hud-text);
  min-width: 30px;
  text-align: right;
}

.xzq-mode-hint {
  font-size: 10.5px;
  color: var(--hud-text-muted);
  line-height: 1.25;
}

.xzq-mode-hint.is-warn {
  color: #e2b96f;
}

/* ---------- 交互设置面板 ---------- */
.zoom-settings-hud {
  gap: 10px;
}

.settings-reset-link {
  border: 0;
  padding: 2px 6px;
  border-radius: 5px;
  background: transparent;
  color: var(--hud-accent);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.14s var(--hud-ease), color 0.14s var(--hud-ease);
}

.settings-reset-link:hover {
  background: var(--hud-accent-soft);
  color: #86efac;
}

.settings-reset-link:focus-visible {
  outline: 2px solid var(--hud-accent);
  outline-offset: 1px;
}

.settings-slider-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 8px;
  border-radius: 7px;
  background: var(--hud-surface-recessed);
  border: 1px solid var(--hud-border);
}

.settings-slider-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--hud-text);
}

.settings-slider-head label {
  cursor: pointer;
}

.settings-slider-val {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 600;
  color: var(--hud-accent);
}

.settings-slider-row {
  display: flex;
  align-items: center;
  height: 18px;
}

.settings-slider-hint {
  font-size: 10.5px;
  color: var(--hud-text-subtle);
  line-height: 1.25;
}
</style>
