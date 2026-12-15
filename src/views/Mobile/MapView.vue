<template>
  <!-- 移动端专用地图页：全屏铺满，无侧边栏、无任何业务 UI -->
  <div class="mobile-map-page" :class="{ 'is-3d-mode': is3D, 'is-night-3d': is3D && isNight3D }">
    <div v-show="!is3D" ref="mapContainer" class="mobile-map"></div>

    <!-- 3D 地图容器（MapLibre GL）：与 Leaflet 容器互斥显示，实例常驻不销毁 -->
    <div v-show="is3D" ref="glContainer" class="mobile-map gl-map"></div>

    <!-- 3D 模式下显示当前缩放级别（右上角，圆形） -->
    <div v-if="is3D" class="zoom-badge">{{ zoomText }}</div>

    <!-- 3D 道路流光开关：位于日夜切换按钮正上方 -->
    <button
      v-if="is3D && !is3DLoading"
      type="button"
      class="layer-btn road-flow-btn"
      :class="{ active: isRoadFlowEnabled }"
      :disabled="isSavingBuilding"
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
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  loadMaplibre,
  build3dStyle,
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
  registerBuildingFacadeImages,
  apply3dSceneTheme,
  describeBuildingStyleByFloors,
  ROAD_FLOW_LAYER_ID,
  createRoadFlowShaderLayer
} from '@/utils/map3d'

// 天地图开发者令牌（与国家天地图服务共用）
const TDT_TK = '73a87062ca36baaed0feebe7989f453a'

// 初始定位：成都市，zoom 10
const CHENGDU_CENTER = [30.572815, 104.066801]
const INIT_ZOOM = 10
const MIN_ZOOM = 3
const MAX_ZOOM = 17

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
  if (glMap) {
    apply3dSceneTheme(glMap, nextTheme, {
      buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
      floorsProp: BUILDING_FLOORS_PROP,
      heightProp: BUILDING_HEIGHT_PROP
    })
  }
  if (roadFlowLayer) {
    roadFlowLayer.setTheme(nextTheme)
  }
  showLocateError(nextTheme === BUILDING_THEMES.NIGHT ? '已切换至蓝调夜景' : '已切换至写实日间')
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
    showLocateError('请点击建筑编辑高度与层数')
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
let locateMarker = null
// 3D 定位点（MapLibre Marker）：与 2D 共用 .locate-dot 结构，动画样式完全复用
let locateMarker3d = null
// loadMaplibre() 的模块级引用：updateLocateMarker3d 需要在 enter3D 之外构造 Marker
let maplibreglLib = null
let errorTimer = null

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

// 3D 缩放变化 → 同步右上角徽章
const handleZoomChange = () => {
  if (glMap) zoomLevel.value = glMap.getZoom()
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
  await nextTick()

  if (!glMap) {
    const maplibregl = await loadMaplibre()
    maplibreglLib = maplibregl
    const { style, hiddenIconLayers, majorRoadLayers } = build3dStyle({ theme: BUILDING_THEMES.DAY })
    console.log('[3D] 瓦片源:', describeTile3dSource())
    if (hiddenIconLayers.length) {
      console.log('[3D] 已隐藏纯图标图层（本地无 sprite）:', hiddenIconLayers.join(', '))
    }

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
    registerBuildingFacadeImages(glMap)
    glMap.on('styleimagemissing', () => {
      registerBuildingFacadeImages(glMap)
    })
    glMap.on('load', () => {
      apply3dSceneTheme(glMap, sceneTheme.value, {
        buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
        floorsProp: BUILDING_FLOORS_PROP,
        heightProp: BUILDING_HEIGHT_PROP
      })
      mountRoadFlowLayer()
      if (roadFlowLayer) {
        roadFlowLayer.setTheme(sceneTheme.value)
        roadFlowLayer.setEnabled(isRoadFlowEnabled.value)
        roadFlowLayer.setActive(is3D.value)
      }
    })

    // WebGL 上下文异常兜底与恢复后重注立面图集与道路流光着色器
    const glCanvas = glMap.getCanvas()
    if (glCanvas) {
      glCanvas.addEventListener('webglcontextlost', (evt) => {
        evt.preventDefault()
      })
      glCanvas.addEventListener('webglcontextrestored', () => {
        if (!glMap) return
        registerBuildingFacadeImages(glMap)
        apply3dSceneTheme(glMap, sceneTheme.value, {
          buildingLayerId: DYNAMIC_BUILDING_LAYER_ID,
          floorsProp: BUILDING_FLOORS_PROP,
          heightProp: BUILDING_HEIGHT_PROP
        })
        mountRoadFlowLayer()
        if (roadFlowLayer) {
          const restoredGl = glMap.painter && glMap.painter.context && glMap.painter.context.gl
          roadFlowLayer.handleContextRestored(restoredGl)
        }
      })
    }

    // 建筑体块（6V1RLN）只存在于 z15，低于该级别 3D 视图里只有绿地/水体
    if (zoom < BUILDING_MIN_ZOOM) {
      showLocateError('放大到 15 级查看 3D 建筑')
    }

    zoomLevel.value = glMap.getZoom()
    glMap.on('zoom', handleZoomChange)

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
  } else {
    glMap.resize()
    glMap.jumpTo({ center: [center.lng, center.lat], zoom })
    zoomLevel.value = zoom
    if (roadFlowLayer) {
      roadFlowLayer.setActive(true)
      roadFlowLayer.refreshRoads()
    }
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

  window.addEventListener('resize', handleResize)
  window.addEventListener('orientationchange', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('orientationchange', handleResize)
  if (errorTimer) {
    clearTimeout(errorTimer)
    errorTimer = null
  }
  if (roadFlowLayer) {
    roadFlowLayer.dispose()
    roadFlowLayer = null
  }
  if (glMap) {
    glMap.remove()
    glMap = null
  }
  if (map) {
    map.remove()
    map = null
  }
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
  bottom: calc(276px + env(safe-area-inset-bottom, 0px));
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
.is-night-3d .locate-btn {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.92) 0%, rgba(6, 22, 26, 0.94) 100%);
  color: #edf7f3;
  border: 1px solid rgba(94, 206, 144, 0.24);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 8px 22px rgba(0, 10, 9, 0.56);
}

.is-night-3d .theme-btn.active {
  color: #fbbf24;
  border-color: rgba(251, 191, 36, 0.45);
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
