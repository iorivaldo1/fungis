<template>
  <MapWorkspaceShell :tools="dockTools">
    <!-- 面板插槽：右侧工具坞互斥展开，同一时刻只显示一个 -->
    <template #panel-click>
      <!-- 点击信息面板 -->
      <ClickInfoPanel :point="clickPoint" v-model:checked="isClickChecked" @change="handleClickCheckedChange"
        crs="wgs84" theme="dark" />
    </template>

    <template #panel-layer>
      <!-- 图层控制面板（专业深灰精密风，嵌入式无外框） -->
      <div class="hud-panel layer-control-hud">
        <div class="hud-section">
          <div class="hud-section-head">
            <span class="hud-section-title">底图图层</span>
          </div>
          <div class="hud-segmented" role="radiogroup" aria-label="选择底图">
            <button
              type="button"
              class="hud-seg-btn"
              role="radio"
              :aria-checked="activeBaseLayer === 'dom'"
              :class="{ active: activeBaseLayer === 'dom' }"
              @click="selectBaseLayer('dom')"
            >
              影像底图
            </button>
            <button
              type="button"
              class="hud-seg-btn"
              role="radio"
              :aria-checked="activeBaseLayer === 'dlg'"
              :class="{ active: activeBaseLayer === 'dlg' }"
              @click="selectBaseLayer('dlg')"
            >
              矢量底图
            </button>
          </div>

          <label class="hud-switch-row is-plain">
            <div class="hud-switch-meta">
              <span class="hud-switch-label">影像注记叠加</span>
              <span class="hud-switch-desc">显示地名、路网文字注记</span>
            </div>
            <span class="hud-switch">
              <input type="checkbox" v-model="showZj" @change="toggleZj" />
              <span class="hud-switch-track"></span>
            </span>
          </label>
        </div>

        <div class="hud-section">
          <div class="hud-section-head">
            <span class="hud-section-title">专题图层</span>
          </div>

          <label class="hud-switch-row is-plain">
            <div class="hud-switch-meta">
              <span class="hud-switch-label">雅安河流</span>
            </div>
            <span class="hud-switch">
              <input type="checkbox" v-model="showYaRiver" @change="toggleYaRiver" />
              <span class="hud-switch-track"></span>
            </span>
          </label>

          <label class="hud-switch-row is-plain">
            <div class="hud-switch-meta">
              <span class="hud-switch-label">四川山峰</span>
            </div>
            <span class="hud-switch">
              <input type="checkbox" v-model="showScPeak" @change="toggleScPeak" />
              <span class="hud-switch-track"></span>
            </span>
          </label>

          <div class="xzq-layer-group" :class="{ 'is-active': showScXzq }">
            <label class="hud-switch-row is-plain">
              <div class="hud-switch-meta">
                <span class="hud-switch-label">四川行政区</span>
              </div>
              <span class="hud-switch">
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
    </template>

    <template #panel-locate>
      <!-- 坐标定位面板 -->
      <LocatePanel theme="dark" crs="wgs84" @locate="handleLocate" @clear="handleClear" />
    </template>

    <template #panel-shp>
      <!-- SHP 文件面板 -->
      <ShpPanel 
        ref="shpPanelRef"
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
      <!-- JSON 文件面板 -->
      <JsonPanel 
        ref="jsonPanelRef"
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
      <!-- 定位结果表格面板 -->
      <LocationTablePanel 
        ref="locationTablePanelRef"
        theme="dark" 
        :points="locationList" 
        :selected-id="selectedPointId"
        @toggle-visible="handleToggleVisible"
        @delete-item="handleDeleteItem" 
        @focus-item="handleFocusItem" 
        @clear-all="handleClear" 
      />
    </template>

    <template #dock-actions>
      <UploadBtn variant="dock" :map="mapInstance" map-type="leaflet" crs="wgs84" />
      <LocationBtn variant="dock" :map="mapInstance" map-type="leaflet" crs="wgs84" />
    </template>

    <!-- 地图舞台：地图容器 + Zoom 徽章 -->
    <div class="location-page">
      <!-- Leaflet 地图容器 -->
      <div id="map" ref="mapContainer"></div>

      <!-- 实时 Zoom 悬浮显示 DOM 控件 -->
      <div class="zoom-badge">
        <span class="zoom-label">Zoom Level</span>
        <span class="zoom-num">{{ zoomValue }}</span>
      </div>
    </div>
  </MapWorkspaceShell>
</template>

<script setup>
import { ref, shallowRef, computed, onMounted, onUnmounted } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

import IconChevronDown from '@/components/icons/IconChevronDown.vue'
import UploadBtn from '@/components/UploadBtn.vue'
import LocationBtn from '@/components/LocationBtn.vue'
import ClickInfoPanel from '@/components/ClickInfoPanel.vue'
import LocatePanel from '@/components/LocatePanel.vue'
import LocationTablePanel from '@/components/LocationTablePanel.vue'
import ShpPanel from '@/components/ShpPanel.vue'
import JsonPanel from '@/components/JsonPanel.vue'
import MapWorkspaceShell from '@/layouts/MapWorkspaceShell.vue'
import scXzqPoints from '@/assets/scXzqPoints.json'

import {
  renderGeoJsonToLeaflet,
  flashFeatureLeaflet,
  renderGeoJsonLabelsLeaflet,
  clearGeoJsonLabelsLeaflet
} from '@/utils/shpMapRenderer.js'

const mapContainer = ref(null)
const mapInstance = shallowRef(null)
const zoomValue = ref('--')
const currentZoom = ref(10)

const clickPoint = ref(null)
const isClickChecked = ref(false)
const locationList = ref([])

// 右侧工具坞入口：结果类面板无数据时置灰，避免抽屉空开
const dockTools = computed(() => [
  { key: 'click', label: '点击查询', short: '查询' },
  { key: 'layer', label: '图层控制', short: '图层' },
  { key: 'locate', label: '坐标定位', short: '定位' },
  { key: 'shp', label: 'SHP 图层', short: 'SHP' },
  { key: 'json', label: 'GeoJSON 图层', short: 'JSON' },
  {
    key: 'points',
    label: '定位结果列表',
    short: '点位',
    disabled: locationList.value.length === 0,
    badge: locationList.value.length || null
  }
])
const selectedPointId = ref(null)
const locationTablePanelRef = ref(null)
const shpPanelRef = ref(null)
const jsonPanelRef = ref(null)

// 图层控制状态
const isLayerCollapsed = ref(false)
const selectBaseLayer = (mode) => {
  if (activeBaseLayer.value === mode) return
  activeBaseLayer.value = mode
  switchBaseLayer()
}
const showYaRiver = ref(false)
const showScPeak = ref(false)
const showScXzq = ref(false)
const scXzqMode = ref('auto')
const scXzqAutoLevel = ref('county')
const scXzqOpacity = ref(1)

// 与 GeoServer SLD 比例尺阈值严格一致（EPSG:4326 网格）：省/市/县全级别可见，乡 z≥10，村 z≥11
const SC_XZQ_MODES = [
  { value: 'auto', label: '自动' },
  { value: 'province', label: '省', layers: [{ name: 'basemap:sc_xzq_province_polygon', zIndex: 8 }], vectorLabels: true },
  { value: 'city', label: '市', layers: [{ name: 'basemap:sc_xzq_city_polygon', zIndex: 8 }], vectorLabels: true },
  { value: 'county', label: '县', layers: [{ name: 'basemap:sc_xzq_county_polygon', zIndex: 8 }], vectorLabels: true },
  {
    value: 'town',
    label: '乡',
    minZoom: 10,
    layers: [
      { name: 'basemap:sc_xzq_town_polygon', zIndex: 8, minZoom: 10 },
      { name: 'basemap:sc_xzq_town_point', zIndex: 9, minZoom: 10 }
    ],
    vectorLabels: false
  },
  {
    value: 'village',
    label: '村',
    minZoom: 11,
    layers: [
      { name: 'basemap:sc_xzq_village_polygon', zIndex: 8, minZoom: 11 }
    ],
    vectorLabels: false
  }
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
  return currentZoom.value >= item.minZoom - 1e-6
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

const activeBaseLayer = ref('dom')
const showZj = ref(true)

let map = null
let clickMarker = null
let idCounter = 1

// 底图与专题图层实例
let toomapDomLayer = null
let toomapDlgLayer = null
let toomapZjLayer = null
let yaRiverLayer = null
let scPeakLayer = null
const scXzqLayersByMode = {}
const scXzqLabelGroupsByMode = {}

// 初始视角：成都市（Leaflet 坐标为 [lat, lng]）
const CHENGDU_CENTER = [30.6595, 104.0657]

// 目标项目精细矩形范围 [106.66214, 31.77465, 106.87585, 31.96320]
const targetBounds = L.latLngBounds(
  [26.04, 97.34],
  [34.16, 108.55]
)
const safeBounds = targetBounds.pad(0.3)

const updateZoomDisplay = () => {
  if (!map) return
  const z = map.getZoom()
  currentZoom.value = z
  zoomValue.value = Number.isInteger(z) ? z : z.toFixed(1)
}

const handleResize = () => {
  if (map) {
    map.invalidateSize()
  }
}

const toggleLayerCollapse = () => {
  isLayerCollapsed.value = !isLayerCollapsed.value
}

// 切换底图
const switchBaseLayer = () => {
  if (!map) return
  if (activeBaseLayer.value === 'dom') {
    if (toomapDlgLayer && map.hasLayer(toomapDlgLayer)) map.removeLayer(toomapDlgLayer)
    if (toomapDomLayer && !map.hasLayer(toomapDomLayer)) map.addLayer(toomapDomLayer)
  } else {
    if (toomapDomLayer && map.hasLayer(toomapDomLayer)) map.removeLayer(toomapDomLayer)
    if (toomapDlgLayer && !map.hasLayer(toomapDlgLayer)) map.addLayer(toomapDlgLayer)
  }
}

// 切换 TooMap 地名注记
const toggleZj = () => {
  if (!map || !toomapZjLayer) return
  if (showZj.value) {
    if (!map.hasLayer(toomapZjLayer)) map.addLayer(toomapZjLayer)
  } else {
    if (map.hasLayer(toomapZjLayer)) map.removeLayer(toomapZjLayer)
  }
}

// 创建 GeoServer GWC WMTS 专题图层（EPSG:4326，与地图 L.CRS.EPSG4326 严格对齐：z=0 为 2×1 网格，zoomOffset=0）
// 统一走同源 /geoserver 路径：开发/预览走代理，生产域名走 Nginx 反向代理
const createGeoServerWmtsLayer = (layerName, bounds, zIndex, minZoom = 2) => {
  const wmtsUrl =
    `/geoserver/gwc/service/wmts?` +
    `SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0` +
    `&LAYER=${encodeURIComponent(layerName)}` +
    `&STYLE=&FORMAT=image%2Fpng` +
    `&TILEMATRIXSET=EPSG%3A4326` +
    `&TILEMATRIX=EPSG%3A4326%3A{z}` +
    `&TILEROW={y}&TILECOL={x}`
  return L.tileLayer(wmtsUrl, {
    tileSize: 256,
    minZoom,
    maxZoom: 18,
    bounds,
    zIndex
  })
}

const YA_RIVER_BOUNDS = L.latLngBounds([28.862478591599995, 101.9642680901], [30.922261509850014, 103.4113808093])
const SC_PEAK_BOUNDS = L.latLngBounds([26.404817, 97.7523584], [34.0369559, 108.1851447])
const SC_XZQ_BOUNDS = L.latLngBounds([26.04820739505527, 97.3474249673884], [34.31523870530208, 108.54256969503558])

// 切换雅安河流（WMTS）
const toggleYaRiver = () => {
  if (!map) return
  if (showYaRiver.value) {
    if (!yaRiverLayer) {
      yaRiverLayer = createGeoServerWmtsLayer('hydro:ya_river', YA_RIVER_BOUNDS, 10)
    }
    if (!map.hasLayer(yaRiverLayer)) {
      map.addLayer(yaRiverLayer)
    }
  } else {
    if (yaRiverLayer && map.hasLayer(yaRiverLayer)) {
      map.removeLayer(yaRiverLayer)
    }
  }
}

// 切换四川山峰（WMTS）
const toggleScPeak = () => {
  if (!map) return
  if (showScPeak.value) {
    if (!scPeakLayer) {
      scPeakLayer = createGeoServerWmtsLayer('basemap:sc_peak', SC_PEAK_BOUNDS, 11)
    }
    if (!map.hasLayer(scPeakLayer)) {
      map.addLayer(scPeakLayer)
    }
  } else {
    if (scPeakLayer && map.hasLayer(scPeakLayer)) {
      map.removeLayer(scPeakLayer)
    }
  }
}

const createScXzqLabelGroup = (mode) => {
  const points = scXzqPoints[mode] || []
  const group = L.layerGroup()

  points.forEach(pt => {
    const isChengdu = mode === 'city' && pt.gb === '510100'
    const isThreePref = mode === 'city' && SC_THREE_PREFECTURES.has(pt.gb)
    const dotHtml = mode === 'province' || isThreePref
      ? ''
      : `<span class="xzq-vec-dot${isChengdu ? ' is-chengdu' : ''}"></span>`
    const cls = `xzq-vec-marker xzq-vec-${mode}${isThreePref ? ' is-center' : ''}`
    const marker = L.marker([pt.lat, pt.lng], {
      interactive: false,
      keyboard: false,
      zIndexOffset: 200,
      icon: L.divIcon({
        className: cls,
        html: `<div class="xzq-vec-inner"><div class="xzq-vec-text">${pt.name}<br>${pt.gb}</div>${dotHtml}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      })
    })
    group.addLayer(marker)
  })
  return group
}

const applyScXzqLabelOpacity = (group, opacity) => {
  if (!group) return
  const alpha = Math.min(1, Math.max(0.35, opacity))
  group.eachLayer(layer => {
    if (typeof layer.setOpacity === 'function') layer.setOpacity(alpha)
  })
}

const getScXzqLevelForZoom = (z) => {
  // EPSG:4326 网格较 EPSG:900913 差 1 级
  if (z < 6) return 'province'
  if (z < 8) return 'city'
  if (z < 11) return 'county'
  if (z < 13) return 'town'
  return 'village'
}

const resolveActiveScXzqKey = () => {
  return scXzqMode.value === 'auto' ? scXzqAutoLevel.value : scXzqMode.value
}

const updateScXzqAutoLevelByZoom = () => {
  if (!map) return
  const nextLevel = getScXzqLevelForZoom(map.getZoom())
  if (nextLevel !== scXzqAutoLevel.value) {
    scXzqAutoLevel.value = nextLevel
    if (showScXzq.value && scXzqMode.value === 'auto') {
      syncScXzqLayers()
    }
  }
}

// 同步四川行政区图层（前端控制自动/手动分级切换 + 原生矢量注记）
const syncScXzqLayers = () => {
  if (!map) return
  Object.values(scXzqLayersByMode).forEach(list => {
    list.forEach(layer => {
      if (map.hasLayer(layer)) map.removeLayer(layer)
    })
  })
  Object.values(scXzqLabelGroupsByMode).forEach(group => {
    if (map.hasLayer(group)) map.removeLayer(group)
  })
  if (!showScXzq.value) return

  const key = resolveActiveScXzqKey()
  const cfg = SC_XZQ_MODES.find(item => item.value === key)
  if (!cfg || !cfg.layers) return

  if (!scXzqLayersByMode[key]) {
    scXzqLayersByMode[key] = cfg.layers.map(item =>
      createGeoServerWmtsLayer(item.name, SC_XZQ_BOUNDS, item.zIndex, item.minZoom ?? cfg.minZoom ?? 2)
    )
  }
  scXzqLayersByMode[key].forEach(layer => {
    layer.setOpacity(scXzqOpacity.value)
    if (!map.hasLayer(layer)) map.addLayer(layer)
  })

  if (cfg.vectorLabels) {
    if (!scXzqLabelGroupsByMode[key]) {
      scXzqLabelGroupsByMode[key] = createScXzqLabelGroup(key)
    }
    if (!map.hasLayer(scXzqLabelGroupsByMode[key])) {
      map.addLayer(scXzqLabelGroupsByMode[key])
    }
    applyScXzqLabelOpacity(scXzqLabelGroupsByMode[key], scXzqOpacity.value)
  }
}

const toggleScXzq = () => {
  if (showScXzq.value && scXzqMode.value === 'auto') {
    updateScXzqAutoLevelByZoom()
  }
  syncScXzqLayers()
}

const selectScXzqMode = (mode) => {
  const cfg = SC_XZQ_MODES.find(item => item.value === mode)
  if (!isScXzqModeAvailable(cfg)) return
  if (scXzqMode.value === mode) return
  scXzqMode.value = mode
  if (mode === 'auto') {
    updateScXzqAutoLevelByZoom()
  }
  if (showScXzq.value) {
    syncScXzqLayers()
  }
}

const applyScXzqOpacity = () => {
  const key = resolveActiveScXzqKey()
  const active = scXzqLayersByMode[key]
  if (active) {
    active.forEach(layer => { layer.setOpacity(scXzqOpacity.value) })
  }
  applyScXzqLabelOpacity(scXzqLabelGroupsByMode[key], scXzqOpacity.value)
}

const updateClickMarker = (latlng) => {
  if (!map) return
  if (clickMarker) {
    map.removeLayer(clickMarker)
    clickMarker = null
  }
  if (isClickChecked.value && latlng) {
    const redDotIcon = L.divIcon({
      className: 'click-red-pin',
      html: '<div style="width:16px;height:16px;background:#ef4444;border:2px solid #ffffff;border-radius:50%;box-shadow:0 0 12px rgba(239,68,68,0.95);cursor:pointer;transition:transform 0.2s;"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    })
    clickMarker = L.marker(latlng, { icon: redDotIcon }).addTo(map)

    // 点击查询标记点绑定弹出窗，支持一键添加到定位列表并直接联动跳转
    const popupDiv = document.createElement('div')
    popupDiv.style.cssText = 'padding: 6px 4px; text-align: center; font-family: sans-serif;'
    popupDiv.innerHTML = `
      <div style="font-size:12px;font-weight:600;color:#1e293b;margin-bottom:6px;">
        📍 (${latlng.lng.toFixed(5)}, ${latlng.lat.toFixed(5)})
      </div>
      <button id="btn-add-click-loc" style="background:#2563eb;color:#ffffff;border:none;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;box-shadow:0 2px 6px rgba(37,99,235,0.3);white-space:nowrap;">
        ➕ 添加为定位点并查看记录
      </button>
    `
    const addBtn = popupDiv.querySelector('#btn-add-click-loc')
    addBtn.addEventListener('click', () => {
      handleLocate({
        longitude: Number(latlng.lng.toFixed(6)),
        latitude: Number(latlng.lat.toFixed(6)),
        rawX: Number(latlng.lng.toFixed(6)),
        rawY: Number(latlng.lat.toFixed(6))
      })
      map.closePopup()
    })

    clickMarker.bindPopup(popupDiv, { offset: [0, -8] })
  }
}

const handleClickCheckedChange = (val) => {
  if (!val && clickMarker) {
    map.removeLayer(clickMarker)
    clickMarker = null
  }
}

onMounted(() => {
  if (!mapContainer.value) return

  // 1. 根据 TooMap 官方规范创建 Leaflet 地图对象
  // TooMap 栅格瓦片为 CGCS2000 (EPSG:4490 / 4326) 经纬度体系，必须设置 crs 为 L.CRS.EPSG4326
  map = L.map(mapContainer.value, {
    crs: L.CRS.EPSG4326,
    zoom: 10,
    minZoom: 2,
    maxZoom: 17,
    maxBounds: safeBounds,
    maxBoundsViscosity: 1.0,
    zoomControl: true,
    attributionControl: false
  })

  // 视角定位：成都市（WGS84 104.0657, 30.6595），缩放级别 10
  map.setView(CHENGDU_CENTER, 10)

  // TooMap 开发者令牌 (ak)
  const tooMapAK = '2d2ff68e27AXNpzlye66b334f70181f1'

  // 2. TooMap 栅格影像瓦片底图 (newtianditudom)
  const toomapDomUrl = `https://www.scgis.net/services/newtianditudom/wmts?service=wmts&request=gettile&version=1.0.0&layer=defaultLayer&style=default&tilematrixset=GetTileMatrix&tilematrix={z}&tilerow={y}&tilecol={x}&ak=${tooMapAK}`
  toomapDomLayer = L.tileLayer(toomapDomUrl, {
    minZoom: 2,
    maxZoom: 17,
    zoomOffset: 1,
    attribution: '四川省自然资源投资集团 / TooMap'
  }).addTo(map)

  // 3. TooMap 栅格矢量瓦片底图 (newtianditudlg)
  const toomapDlgUrl = `https://www.scgis.net/services/newtianditudlg/wmts?service=wmts&request=gettile&version=1.0.0&layer=defaultLayer&style=default&tilematrixset=GetTileMatrix&tilematrix={z}&tilerow={y}&tilecol={x}&ak=${tooMapAK}`
  toomapDlgLayer = L.tileLayer(toomapDlgUrl, {
    minZoom: 2,
    maxZoom: 17,
    zoomOffset: 1,
    attribution: '四川省自然资源投资集团 / TooMap'
  })

  // 4. TooMap 栅格地名注记瓦片 (newtianditudomdlg)，zIndex 保证注记始终压在底图之上
  const toomapZjUrl = `https://www.scgis.net/services/newtianditudomdlg/wmts?service=wmts&request=gettile&version=1.0.0&layer=defaultLayer&style=default&tilematrixset=GetTileMatrix&tilematrix={z}&tilerow={y}&tilecol={x}&ak=${tooMapAK}`
  toomapZjLayer = L.tileLayer(toomapZjUrl, {
    minZoom: 2,
    maxZoom: 17,
    zoomOffset: 1,
    zIndex: 5,
    attribution: '四川省自然资源投资集团 / TooMap'
  }).addTo(map)

  // 初始视角：成都市，缩放级别 10
  const centerLatLng = CHENGDU_CENTER
  map.setView(centerLatLng, 10)

  updateZoomDisplay()
  updateScXzqAutoLevelByZoom()
  map.on('zoom zoomend move', updateZoomDisplay)
  map.on('zoomend', updateScXzqAutoLevelByZoom)

  // 地图点击事件
  map.on('click', (e) => {
    const lng = Number(e.latlng.lng.toFixed(6))
    const lat = Number(e.latlng.lat.toFixed(6))
    clickPoint.value = { lng, lat }

    // 若开启了“点击查询”，更新红点标记并弹出窗口
    if (isClickChecked.value) {
      updateClickMarker(e.latlng)
    }
  })

  mapInstance.value = map
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  if (map) {
    map.remove()
    map = null
  }
  mapInstance.value = null
})

// 弹跳动画高亮地图标记（作用于内部元素，不破坏 Leaflet translate3d 坐标）
const flashMarker = (item) => {
  if (!item || !item.markerOverlay) return
  const el = item.markerOverlay.getElement()
  if (el) {
    const inner = el.querySelector('.locate-combined-marker') || el
    inner.classList.remove('marker-bounce')
    void inner.offsetWidth
    inner.classList.add('marker-bounce')
  }
}

// 核心跳转函数：联动列表框定位展开、平滑滚动、高亮对应记录
const jumpToTableRecord = (item) => {
  if (!item) return
  selectedPointId.value = item.id
  if (locationTablePanelRef.value?.scrollToItem) {
    locationTablePanelRef.value.scrollToItem(item.id)
  }
  flashMarker(item)
}

// 坐标定位处理：生成地图标记并联动列表
const handleLocate = ({ longitude, latitude, rawX, rawY }) => {
  if (!map) return

  const currentId = idCounter++
  const latlng = [latitude, longitude]

  // 单一复合标记（上方为 ID 和坐标信息标签，下方为红针 SVG），hitbox 充盈，锚点精准对齐针尖
  const markerHtml = `
    <div class="locate-combined-marker" title="点击在列表框中查看记录 #${currentId}">
      <div class="locate-label-badge">
        <span class="badge-id">ID: ${currentId}</span>
        <span class="badge-coord">(${Number(rawX).toFixed(2)}, ${Number(rawY).toFixed(2)})</span>
      </div>
      <div class="locate-pin-icon">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="#ef4444" stroke="#ffffff" stroke-width="1.5">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
        </svg>
      </div>
    </div>
  `

  const pinIcon = L.divIcon({
    className: 'locate-marker-icon',
    html: markerHtml,
    iconSize: [180, 52],
    iconAnchor: [90, 52]
  })

  const marker = L.marker(latlng, { icon: pinIcon, interactive: true, riseOnHover: true }).addTo(map)

  const item = {
    id: currentId,
    longitude,
    latitude,
    rawX,
    rawY,
    visible: true,
    markerOverlay: marker
  }

  // 绑定地图标记点击事件：在 map 中点击生成的点，触发在列表框中跳转并高亮该条记录
  marker.on('click', (e) => {
    if (e && e.originalEvent) {
      L.DomEvent.stopPropagation(e)
    }
    jumpToTableRecord(item)
  })

  locationList.value.push(item)
  map.setView(latlng, 15)

  // 自动跳转并高亮当前新生成的点
  jumpToTableRecord(item)
}

const handleToggleVisible = (item) => {
  item.visible = !item.visible
  if (!map) return

  if (item.visible) {
    if (!map.hasLayer(item.markerOverlay)) map.addLayer(item.markerOverlay)
  } else {
    if (map.hasLayer(item.markerOverlay)) map.removeLayer(item.markerOverlay)
  }
}

const handleDeleteItem = (item) => {
  if (map && item && item.markerOverlay) {
    if (map.hasLayer(item.markerOverlay)) map.removeLayer(item.markerOverlay)
  }
  if (selectedPointId.value === item.id) {
    selectedPointId.value = null
  }
  locationList.value = locationList.value.filter(i => i.id !== item.id)
}

const handleFocusItem = (item) => {
  if (map && item) {
    selectedPointId.value = item.id
    map.setView([item.latitude, item.longitude], 15)
    flashMarker(item)
  }
}

const handleClear = () => {
  locationList.value.forEach(item => {
    if (map && item.markerOverlay && map.hasLayer(item.markerOverlay)) {
      map.removeLayer(item.markerOverlay)
    }
  })
  locationList.value = []
  selectedPointId.value = null
}

// SHP 图层渲染与交互处理
const shpLayersMap = {}
const shpLabelOverlaysMap = {}

const handleShpAddLayer = (layer) => {
  if (!map) return
  const onFeatureClick = (feature) => {
    // 1. 地图高亮闪烁该要素
    flashFeatureLeaflet(map, feature)
    // 2. 联动打开/定位对应 SHP 属性表弹窗，自动翻页并高亮该行记录
    if (shpPanelRef.value?.locateFeature) {
      shpPanelRef.value.locateFeature(layer, feature)
    }
  }
  const { layerGroup, bounds } = renderGeoJsonToLeaflet(map, layer.geojson, layer.color, onFeatureClick, layer.style)
  shpLayersMap[layer.id] = { layerGroup, bounds }
  if (bounds && bounds.isValid()) {
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 })
  }
}

// 重建图层 GeoJSON 图层（切换渲染模式 / 调节面填充透明度），并保持原有的显示/隐藏状态
const rebuildShpLayer = (layer) => {
  if (!map || !layer) return
  const existing = shpLayersMap[layer.id]
  if (existing && existing.layerGroup && map.hasLayer(existing.layerGroup)) {
    map.removeLayer(existing.layerGroup)
  }
  const onFeatureClick = (feature) => {
    flashFeatureLeaflet(map, feature)
    if (shpPanelRef.value?.locateFeature) {
      shpPanelRef.value.locateFeature(layer, feature)
    }
  }
  const { layerGroup, bounds } = renderGeoJsonToLeaflet(map, layer.geojson, layer.color, onFeatureClick, layer.style)
  shpLayersMap[layer.id] = { layerGroup, bounds }
  if (!layerGroup) return
  if (layer.visible === false) {
    if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  } else if (!map.hasLayer(layerGroup)) {
    map.addLayer(layerGroup)
  }
}

const handleShpToggleLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { layerGroup } = shpLayersMap[layer.id]
  if (layer.visible) {
    if (!map.hasLayer(layerGroup)) map.addLayer(layerGroup)
  } else {
    if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  }
}

const handleShpToggleLabelField = ({ layer, field }) => {
  if (!map || !layer) return
  if (shpLabelOverlaysMap[layer.id]) {
    clearGeoJsonLabelsLeaflet(map, shpLabelOverlaysMap[layer.id])
    delete shpLabelOverlaysMap[layer.id]
  }
  if (field) {
    const labels = renderGeoJsonLabelsLeaflet(map, layer.geojson, field, '#1e293b')
    shpLabelOverlaysMap[layer.id] = labels
  }
}

const handleShpDeleteLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { layerGroup } = shpLayersMap[layer.id]
  if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  delete shpLayersMap[layer.id]

  if (shpLabelOverlaysMap[layer.id]) {
    clearGeoJsonLabelsLeaflet(map, shpLabelOverlaysMap[layer.id])
    delete shpLabelOverlaysMap[layer.id]
  }
}

const handleShpFocusLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { bounds } = shpLayersMap[layer.id]
  if (bounds && bounds.isValid()) {
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 })
  }
}

const handleShpFocusFeature = (feature) => {
  if (!map) return
  flashFeatureLeaflet(map, feature)
}

const handleShpClearAll = () => {
  if (!map) return
  Object.keys(shpLayersMap).forEach(layerId => {
    const { layerGroup } = shpLayersMap[layerId]
    if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  })
  Object.keys(shpLayersMap).forEach(key => delete shpLayersMap[key])

  Object.keys(shpLabelOverlaysMap).forEach(layerId => {
    clearGeoJsonLabelsLeaflet(map, shpLabelOverlaysMap[layerId])
  })
  Object.keys(shpLabelOverlaysMap).forEach(key => delete shpLabelOverlaysMap[key])
}

// JSON 图层渲染与交互处理
const jsonLayersMap = {}
const jsonLabelOverlaysMap = {}

const handleJsonAddLayer = (layer) => {
  if (!map) return
  const onFeatureClick = (feature) => {
    // 1. 地图高亮闪烁该要素
    flashFeatureLeaflet(map, feature)
    // 2. 联动打开/定位对应 JSON 属性表弹窗，自动翻页并高亮该行记录
    if (jsonPanelRef.value?.locateFeature) {
      jsonPanelRef.value.locateFeature(layer, feature)
    }
  }
  const { layerGroup, bounds } = renderGeoJsonToLeaflet(map, layer.geojson, layer.color, onFeatureClick)
  jsonLayersMap[layer.id] = { layerGroup, bounds }
  if (bounds && bounds.isValid()) {
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 })
  }
}

const handleJsonToggleLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { layerGroup } = jsonLayersMap[layer.id]
  if (layer.visible) {
    if (!map.hasLayer(layerGroup)) map.addLayer(layerGroup)
  } else {
    if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  }
}

const handleJsonToggleLabelField = ({ layer, field }) => {
  if (!map || !layer) return
  if (jsonLabelOverlaysMap[layer.id]) {
    clearGeoJsonLabelsLeaflet(map, jsonLabelOverlaysMap[layer.id])
    delete jsonLabelOverlaysMap[layer.id]
  }
  if (field) {
    const labels = renderGeoJsonLabelsLeaflet(map, layer.geojson, field, '#1e293b')
    jsonLabelOverlaysMap[layer.id] = labels
  }
}

const handleJsonDeleteLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { layerGroup } = jsonLayersMap[layer.id]
  if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  delete jsonLayersMap[layer.id]

  if (jsonLabelOverlaysMap[layer.id]) {
    clearGeoJsonLabelsLeaflet(map, jsonLabelOverlaysMap[layer.id])
    delete jsonLabelOverlaysMap[layer.id]
  }
}

const handleJsonFocusLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { bounds } = jsonLayersMap[layer.id]
  if (bounds && bounds.isValid()) {
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 })
  }
}

const handleJsonFocusFeature = (feature) => {
  if (!map) return
  flashFeatureLeaflet(map, feature)
}

const handleJsonClearAll = () => {
  if (!map) return
  Object.keys(jsonLayersMap).forEach(layerId => {
    const { layerGroup } = jsonLayersMap[layerId]
    if (map.hasLayer(layerGroup)) map.removeLayer(layerGroup)
  })
  Object.keys(jsonLayersMap).forEach(key => delete jsonLayersMap[key])

  Object.keys(jsonLabelOverlaysMap).forEach(layerId => {
    clearGeoJsonLabelsLeaflet(map, jsonLabelOverlaysMap[layerId])
  })
  Object.keys(jsonLabelOverlaysMap).forEach(key => delete jsonLabelOverlaysMap[key])
}
</script>

<style scoped>
.location-page {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background-color: #041311;
}

#map {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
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
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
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

/* 嵌入式面板在抽屉内占满宽度 */
.layer-control-hud {
  width: 100%;
}

/* 定位点复合标记样式 */
:deep(.locate-marker-icon) {
  background: transparent !important;
  border: none !important;
}

:deep(.locate-combined-marker) {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  width: 180px;
  height: 52px;
  cursor: pointer;
  user-select: none;
  pointer-events: auto;
}

:deep(.locate-label-badge) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  margin-bottom: 2px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.45));
  transition: transform 0.2s ease;
}

:deep(.badge-id) {
  background: #3b82f6;
  color: #ffffff;
  padding: 2px 7px;
  border-radius: 4px;
  font-weight: 700;
  font-size: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

:deep(.badge-coord) {
  background: #ffffff;
  color: #1e293b;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  border: 1px solid #cbd5e1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
}

:deep(.locate-pin-icon) {
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.5));
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

:deep(.locate-combined-marker:hover .locate-pin-icon) {
  transform: scale(1.18) translateY(-2px);
}

:deep(.locate-combined-marker:hover .locate-label-badge) {
  transform: translateY(-2px);
}

@keyframes markerBounce {
  0%, 100% {
    transform: translateY(0);
  }
  30% {
    transform: translateY(-14px) scale(1.12);
  }
  60% {
    transform: translateY(-5px) scale(1.05);
  }
}

:deep(.marker-bounce) {
  animation: markerBounce 0.65s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
}

:deep(.click-red-pin) {
  cursor: pointer;
}

.xzq-layer-group {
  border-radius: 8px;
  border: 1px solid transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.xzq-layer-group.is-active {
  background: rgba(94, 206, 144, 0.08);
  border-color: rgba(94, 206, 144, 0.22);
}

.xzq-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 2px 10px 8px;
}

.xzq-controls .hud-seg-btn {
  padding: 0 2px;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease, opacity 0.16s ease;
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

:deep(.xzq-vec-marker) {
  background: transparent;
  border: none;
  pointer-events: none;
}

:deep(.xzq-vec-inner) {
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translate(-50%, -100%);
  white-space: nowrap;
}

:deep(.xzq-vec-province .xzq-vec-inner),
:deep(.xzq-vec-marker.is-center .xzq-vec-inner) {
  transform: translate(-50%, -50%);
}

:deep(.xzq-vec-text) {
  text-align: center;
  line-height: 1.15;
  font-family: "Microsoft YaHei", sans-serif;
  font-weight: 700;
  color: #000000;
  text-shadow:
    -1.5px -1.5px 0 #ffffff,
     1.5px -1.5px 0 #ffffff,
    -1.5px  1.5px 0 #ffffff,
     1.5px  1.5px 0 #ffffff,
     0px   -2px   0 #ffffff,
     0px    2px   0 #ffffff,
    -2px    0px   0 #ffffff,
     2px    0px   0 #ffffff;
}

:deep(.xzq-vec-province .xzq-vec-text) {
  font-size: 18px;
}

:deep(.xzq-vec-city .xzq-vec-text) {
  font-size: 13px;
}

:deep(.xzq-vec-county .xzq-vec-text) {
  font-size: 12px;
}

:deep(.xzq-vec-dot) {
  display: block;
  width: 6px;
  height: 6px;
  margin-top: 2px;
  border-radius: 50%;
  background: #ff0000;
  border: 1px solid #ffffff;
}

:deep(.xzq-vec-dot.is-chengdu) {
  width: 8px;
  height: 8px;
  border: 2px solid #ff0000;
  box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.9);
}
</style>
