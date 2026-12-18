<template>
  <MapWorkspaceShell :tools="dockTools">
    <!-- 面板插槽：右侧工具坞互斥展开，同一时刻只显示一个 -->
    <template #panel-click>
      <!-- 点击信息面板 -->
      <ClickInfoPanel 
        :point="clickPoint" 
        v-model:checked="isClickChecked" 
        @change="handleClickCheckedChange" 
        crs="wgs84" 
      />
    </template>

    <template #panel-locate>
      <!-- 坐标定位面板 -->
      <LocatePanel @locate="handleLocate" @clear="handleClear" />
    </template>

    <template #panel-shp>
      <!-- SHP 文件面板 -->
      <ShpPanel 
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

    <template #panel-measure>
      <!-- 地图测量工具面板 -->
      <MeasurePanel :map="mapInstance" />
    </template>

    <template #panel-points>
      <!-- 定位结果表格面板 -->
      <LocationTablePanel 
        :points="locationList" 
        @toggle-visible="handleToggleVisible"
        @delete-item="handleDeleteItem"
        @focus-item="handleFocusItem"
        @clear-all="handleClear"
      />
    </template>

    <template #dock-actions>
      <UploadBtn variant="dock" :map="mapInstance" map-type="tianditu" crs="wgs84" />
      <LocationBtn variant="dock" :map="mapInstance" map-type="tianditu" crs="wgs84" />
    </template>

    <!-- 地图舞台：地图容器 -->
    <div class="location-page">
      <div id="mapDiv" ref="mapDivRef"></div>
    </div>
  </MapWorkspaceShell>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { loadTiandituScript } from '@/utils/tiandituToken.js'
import UploadBtn from '@/components/UploadBtn.vue'
import LocationBtn from '@/components/LocationBtn.vue'
import ClickInfoPanel from '@/components/ClickInfoPanel.vue'
import LocatePanel from '@/components/LocatePanel.vue'
import LocationTablePanel from '@/components/LocationTablePanel.vue'
import ShpPanel from '@/components/ShpPanel.vue'
import JsonPanel from '@/components/JsonPanel.vue'
import MeasurePanel from '@/components/MeasurePanel.vue'
import MapWorkspaceShell from '@/layouts/MapWorkspaceShell.vue'
import { renderGeoJsonToTianditu, flashFeatureTianditu, renderGeoJsonLabelsTianditu } from '@/utils/shpMapRenderer.js'

const clickPoint = ref(null)
const isClickChecked = ref(false)
const locationList = ref([])
const mapInstance = ref(null)
const mapDivRef = ref(null)

// 右侧工具坞入口：结果类面板无数据时置灰，避免抽屉空开
const dockTools = computed(() => [
  { key: 'click', label: '点击查询', short: '查询' },
  { key: 'locate', label: '坐标定位', short: '定位' },
  { key: 'shp', label: 'SHP 图层', short: 'SHP' },
  { key: 'json', label: 'GeoJSON 图层', short: 'JSON' },
  { key: 'measure', label: '地图测量', short: '测量' },
  {
    key: 'points',
    label: '定位结果列表',
    short: '点位',
    disabled: locationList.value.length === 0,
    badge: locationList.value.length || null
  }
])

let map = null
let clickMarker = null
let idCounter = 1
let isUnmounted = false

const updateClickMarker = (lnglatObj) => {
  if (!map) return
  if (clickMarker) {
    map.removeOverLay(clickMarker)
    clickMarker = null
  }
  if (isClickChecked.value && clickPoint.value) {
    const pt = lnglatObj || new window.T.LngLat(clickPoint.value.lng, clickPoint.value.lat)
    const redDotIcon = new window.T.Icon({
      iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDE2 IDE2Ij48Y2lyY2xlIGN4PSI4IiBjeT0iOCIgcj0iNiIgZmlsbD0iI2VmNDQ0NCIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
      iconSize: new window.T.Point(16, 16),
      iconAnchor: new window.T.Point(8, 8)
    })
    clickMarker = new window.T.Marker(pt, { icon: redDotIcon })
    map.addOverLay(clickMarker)
  }
}

const handleClickCheckedChange = (val) => {
  isClickChecked.value = val
  updateClickMarker()
}

const initMap = () => {
  const container = mapDivRef.value
  if (isUnmounted || !container || !container.isConnected || !window.T?.Map) return
  map = new window.T.Map(container)
  mapInstance.value = map
  // 初始定位：成都市，缩放级别 10
  const zoom = 10
  map.centerAndZoom(new window.T.LngLat(104.0657, 30.6595), zoom)

  if (map.setDefaultCursor) {
    map.setDefaultCursor("default")
  }
  if (map.setDraggingCursor) {
    map.setDraggingCursor("default")
  }

  const ctrl = new window.T.Control.MapType({
    position: window.T_ANCHOR_BOTTOM_RIGHT
  })
  map.addControl(ctrl)

  map.addEventListener('click', (e) => {
    if (!isClickChecked.value) return
    if (e.lnglat) {
      clickPoint.value = {
        lng: e.lnglat.getLng(),
        lat: e.lnglat.getLat()
      }
      updateClickMarker(e.lnglat)
    }
  })
}

const handleLocate = ({ longitude, latitude, rawX, rawY }) => {
  const point = new window.T.LngLat(longitude, latitude)
  const currentId = idCounter++

  // 添加蓝色定位圆点标记
  const blueDotIcon = new window.T.Icon({
    iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDE2 IDE2Ij48Y2lyY2xlIGN4PSI4IiBjeT0iOCIgcj0iNiIgZmlsbD0iIzNiODJmNiIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
    iconSize: new window.T.Point(16, 16),
    iconAnchor: new window.T.Point(8, 8)
  })
  const marker = new window.T.Marker(point, { icon: blueDotIcon })
  map.addOverLay(marker)

  // 添加包含 ID 和坐标信息的 HTML 文字标签
  const labelText = `<span style="background:#3b82f6;color:#ffffff;padding:2px 6px;border-radius:4px;font-weight:bold;font-size:12px;box-shadow:0 2px 4px rgba(0,0,0,0.2);">ID: ${currentId}</span> <span style="background:#ffffff;color:#1e293b;padding:2px 6px;border-radius:4px;font-size:12px;border:1px solid #cbd5e1;box-shadow:0 2px 4px rgba(0,0,0,0.15);">(${rawX.toFixed(2)}, ${rawY.toFixed(2)})</span>`
  const label = new window.T.Label({
    text: labelText,
    position: point,
    offset: new window.T.Point(-40, -35)
  })
  map.addOverLay(label)

  // 保存记录对象
  const item = {
    id: currentId,
    longitude,
    latitude,
    rawX,
    rawY,
    visible: true,
    markerOverlay: marker,
    labelOverlay: label
  }

  locationList.value.push(item)

  // 移动地图视角到该坐标点
  map.centerAndZoom(point, 15)
}

const handleToggleVisible = (item) => {
  item.visible = !item.visible
  if (!map) return

  if (item.visible) {
    map.addOverLay(item.markerOverlay)
    map.addOverLay(item.labelOverlay)
  } else {
    map.removeOverLay(item.markerOverlay)
    map.removeOverLay(item.labelOverlay)
  }
}

const handleDeleteItem = (item) => {
  if (map) {
    map.removeOverLay(item.markerOverlay)
    map.removeOverLay(item.labelOverlay)
  }
  locationList.value = locationList.value.filter(i => i.id !== item.id)
}

const handleFocusItem = (item) => {
  if (map && item) {
    const point = new window.T.LngLat(item.longitude, item.latitude)
    map.centerAndZoom(point, 15)
  }
}

const handleClear = () => {
  locationList.value.forEach(item => {
    if (map) {
      map.removeOverLay(item.markerOverlay)
      map.removeOverLay(item.labelOverlay)
    }
  })
  locationList.value = []
}

// SHP 图层渲染与交互处理
const shpLayersMap = {}

const handleShpAddLayer = (layer) => {
  if (!map) return
  const { overlays, boundsPoints } = renderGeoJsonToTianditu(map, layer.geojson, layer.color, layer.style)
  shpLayersMap[layer.id] = { overlays, boundsPoints }
  if (boundsPoints.length > 0) {
    map.setViewport(boundsPoints)
  }
}

// 重建图层覆盖物（切换渲染模式 / 调节面填充透明度），并保持原有的显示/隐藏状态
const rebuildShpLayer = (layer) => {
  if (!map || !layer) return
  const existing = shpLayersMap[layer.id]
  if (existing) {
    existing.overlays.forEach(overlay => map.removeOverLay(overlay))
  }
  const { overlays, boundsPoints } = renderGeoJsonToTianditu(map, layer.geojson, layer.color, layer.style)
  shpLayersMap[layer.id] = { overlays, boundsPoints }
  if (layer.visible === false) {
    overlays.forEach(overlay => map.removeOverLay(overlay))
  }
}

const handleShpToggleLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { overlays } = shpLayersMap[layer.id]
  overlays.forEach(overlay => {
    if (layer.visible) {
      map.addOverLay(overlay)
    } else {
      map.removeOverLay(overlay)
    }
  })
}

const shpLabelOverlaysMap = {}

const handleShpToggleLabelField = ({ layer, field }) => {
  if (!map || !layer) return
  if (shpLabelOverlaysMap[layer.id]) {
    shpLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverLay(lbl))
    delete shpLabelOverlaysMap[layer.id]
  }
  if (field) {
    const labels = renderGeoJsonLabelsTianditu(map, layer.geojson, field, '#1e293b')
    shpLabelOverlaysMap[layer.id] = labels
  }
}

const handleShpDeleteLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { overlays } = shpLayersMap[layer.id]
  overlays.forEach(overlay => map.removeOverLay(overlay))
  delete shpLayersMap[layer.id]
  if (shpLabelOverlaysMap[layer.id]) {
    shpLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverLay(lbl))
    delete shpLabelOverlaysMap[layer.id]
  }
}

const handleShpFocusLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { boundsPoints } = shpLayersMap[layer.id]
  if (boundsPoints && boundsPoints.length > 0) {
    map.setViewport(boundsPoints)
  }
}

const handleShpFocusFeature = (feature) => {
  if (!map) return
  flashFeatureTianditu(map, feature)
}

const handleShpClearAll = () => {
  if (!map) return
  Object.keys(shpLayersMap).forEach(layerId => {
    const { overlays } = shpLayersMap[layerId]
    overlays.forEach(overlay => map.removeOverLay(overlay))
  })
  Object.keys(shpLayersMap).forEach(key => delete shpLayersMap[key])

  Object.keys(shpLabelOverlaysMap).forEach(layerId => {
    shpLabelOverlaysMap[layerId].forEach(lbl => map.removeOverLay(lbl))
  })
  Object.keys(shpLabelOverlaysMap).forEach(key => delete shpLabelOverlaysMap[key])
}

// JSON 图层渲染与交互处理
const jsonLayersMap = {}

const handleJsonAddLayer = (layer) => {
  if (!map) return
  const { overlays, boundsPoints } = renderGeoJsonToTianditu(map, layer.geojson, layer.color)
  jsonLayersMap[layer.id] = { overlays, boundsPoints }
  if (boundsPoints.length > 0) {
    map.setViewport(boundsPoints)
  }
}

const handleJsonToggleLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { overlays } = jsonLayersMap[layer.id]
  overlays.forEach(overlay => {
    if (layer.visible) {
      map.addOverLay(overlay)
    } else {
      map.removeOverLay(overlay)
    }
  })
}

const jsonLabelOverlaysMap = {}

const handleJsonToggleLabelField = ({ layer, field }) => {
  if (!map || !layer) return
  if (jsonLabelOverlaysMap[layer.id]) {
    jsonLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverLay(lbl))
    delete jsonLabelOverlaysMap[layer.id]
  }
  if (field) {
    const labels = renderGeoJsonLabelsTianditu(map, layer.geojson, field, '#1e293b')
    jsonLabelOverlaysMap[layer.id] = labels
  }
}

const handleJsonDeleteLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { overlays } = jsonLayersMap[layer.id]
  overlays.forEach(overlay => map.removeOverLay(overlay))
  delete jsonLayersMap[layer.id]
  if (jsonLabelOverlaysMap[layer.id]) {
    jsonLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverLay(lbl))
    delete jsonLabelOverlaysMap[layer.id]
  }
}

const handleJsonFocusLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { boundsPoints } = jsonLayersMap[layer.id]
  if (boundsPoints && boundsPoints.length > 0) {
    map.setViewport(boundsPoints)
  }
}

const handleJsonFocusFeature = (feature) => {
  if (!map) return
  flashFeatureTianditu(map, feature)
}

const handleJsonClearAll = () => {
  if (!map) return
  Object.keys(jsonLayersMap).forEach(layerId => {
    const { overlays } = jsonLayersMap[layerId]
    overlays.forEach(overlay => map.removeOverLay(overlay))
  })
  Object.keys(jsonLayersMap).forEach(key => delete jsonLayersMap[key])

  Object.keys(jsonLabelOverlaysMap).forEach(layerId => {
    jsonLabelOverlaysMap[layerId].forEach(lbl => map.removeOverLay(lbl))
  })
  Object.keys(jsonLabelOverlaysMap).forEach(key => delete jsonLabelOverlaysMap[key])
}

onMounted(async () => {
  isUnmounted = false
  try {
    await loadTiandituScript()
    if (isUnmounted || !mapDivRef.value?.isConnected) return
    initMap()
  } catch (error) {
    if (!isUnmounted) {
      console.error('加载资源失败:', error)
    }
  }
})

onUnmounted(() => {
  isUnmounted = true
  if (map) {
    map = null
  }
  mapInstance.value = null
})
</script>

<style scoped>
.location-page {
  width: 100%;
  height: 100%;
  position: relative;
}

#mapDiv {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

/* 面板进右侧工具坞后占满抽屉宽度（覆盖各自自带的 min-width / max-width） */
.click-info-panel,
.locate-control-panel,
.shp-control-panel,
.json-control-panel,
.measure-control-panel,
.location-table-panel {
  min-width: 0;
  max-width: none;
  width: 100%;
}
</style>

