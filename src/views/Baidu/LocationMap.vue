<template>
  <MapWorkspaceShell :tools="dockTools">
    <!-- 面板插槽：右侧工具坞互斥展开，同一时刻只显示一个 -->
    <template #panel-click>
      <!-- 点击信息面板 -->
      <ClickInfoPanel 
        :point="clickPoint" 
        v-model:checked="isClickChecked" 
        @change="handleClickCheckedChange" 
        crs="bd09" 
      />
    </template>

    <template #panel-locate>
      <!-- 坐标定位面板 -->
      <LocatePanel crs="bd09" @locate="handleLocate" @clear="handleClear" />
    </template>

    <template #panel-shp>
      <!-- SHP 文件面板 -->
      <ShpPanel 
        default-crs="bd09"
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
        default-crs="bd09"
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
        :points="locationList" 
        @toggle-visible="handleToggleVisible"
        @delete-item="handleDeleteItem"
        @focus-item="handleFocusItem"
        @clear-all="handleClear"
      />
    </template>

    <template #dock-actions>
      <UploadBtn variant="dock" :map="mapInstance" map-type="baidu" crs="bd09" />
      <LocationBtn variant="dock" :map="mapInstance" map-type="baidu" crs="bd09" />
    </template>

    <!-- 地图舞台：地图容器 -->
    <div class="location-page">
      <div id="baiduMapContainer"></div>
    </div>
  </MapWorkspaceShell>
</template>

<script setup>
import { ref, shallowRef, computed, onMounted, onUnmounted } from 'vue'
import { loadBaiduMapScript, wgs84ToGcj02, gcj02ToBd09 } from '@/utils/baiduUtils'
import UploadBtn from '@/components/UploadBtn.vue'
import LocationBtn from '@/components/LocationBtn.vue'
import ClickInfoPanel from '@/components/ClickInfoPanel.vue'
import LocatePanel from '@/components/LocatePanel.vue'
import LocationTablePanel from '@/components/LocationTablePanel.vue'
import ShpPanel from '@/components/ShpPanel.vue'
import JsonPanel from '@/components/JsonPanel.vue'
import MapWorkspaceShell from '@/layouts/MapWorkspaceShell.vue'
import { renderGeoJsonToBaidu, flashFeatureBaidu, renderGeoJsonLabelsBaidu } from '@/utils/shpMapRenderer.js'

const BAIDU_AK = 'MUBHlQKKLvig0Ia3QEAOzio46qq6foiT'

const mapInstance = shallowRef(null)
const clickPoint = ref(null)
const isClickChecked = ref(false)
const locationList = ref([])

// 右侧工具坞入口：结果类面板无数据时置灰，避免抽屉空开
const dockTools = computed(() => [
  { key: 'click', label: '点击查询', short: '查询' },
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

let map = null
let clickMarker = null
let idCounter = 1

const updateClickMarker = (pointObj) => {
  if (!map) return
  if (clickMarker) {
    map.removeOverlay(clickMarker)
    clickMarker = null
  }
  if (isClickChecked.value && clickPoint.value) {
    const BMap = window.BMap || window.BMapGL
    const pt = pointObj || new BMap.Point(clickPoint.value.lng, clickPoint.value.lat)
    if (typeof window.BMAP_SYMBOL_CIRCLE !== 'undefined') {
      const symbol = new BMap.Symbol(window.BMAP_SYMBOL_CIRCLE, {
        scale: 6,
        fillColor: '#ef4444',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2
      })
      clickMarker = new BMap.Marker(pt, { icon: symbol })
    } else {
      const icon = new BMap.Icon(
        'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDE2 IDE2Ij48Y2lyY2xlIGN4PSI4IiBjeT0iOCIgcj0iNiIgZmlsbD0iI2VmNDQ0NCIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
        new BMap.Size(16, 16),
        { anchor: new BMap.Size(8, 8) }
      )
      clickMarker = new BMap.Marker(pt, { icon })
    }
    map.addOverlay(clickMarker)
  }
}

const handleClickCheckedChange = (val) => {
  isClickChecked.value = val
  updateClickMarker()
}

const initMap = async () => {
  await loadBaiduMapScript(BAIDU_AK)
  const BMap = window.BMap || window.BMapGL
  map = new BMap.Map("baiduMapContainer")
  mapInstance.value = map

  // 初始定位：成都市（WGS84 104.0657, 30.6595），缩放级别 10
  const initGcj = wgs84ToGcj02(104.0657, 30.6595)
  const [initBdLng, initBdLat] = gcj02ToBd09(initGcj[0], initGcj[1])
  const centerPoint = new BMap.Point(initBdLng, initBdLat)
  map.centerAndZoom(centerPoint, 10)
  map.enableScrollWheelZoom(true)

  if (map.setDefaultCursor) {
    map.setDefaultCursor("default")
  }
  if (map.setDraggingCursor) {
    map.setDraggingCursor("default")
  }

  const mapTypeCtrl = new BMap.MapTypeControl({
    anchor: window.BMAP_ANCHOR_BOTTOM_RIGHT
  })
  map.addControl(mapTypeCtrl)

  map.addEventListener('click', (e) => {
    if (!isClickChecked.value) return
    if (e.point) {
      clickPoint.value = {
        lng: e.point.lng,
        lat: e.point.lat
      }
      updateClickMarker(e.point)
    }
  })
}

const handleLocate = ({ longitude, latitude, rawX, rawY }) => {
  const BMap = window.BMap || window.BMapGL
  const gcj = wgs84ToGcj02(longitude, latitude)
  const [bdLng, bdLat] = gcj02ToBd09(gcj[0], gcj[1])
  const point = new BMap.Point(bdLng, bdLat)
  const currentId = idCounter++

  // 添加蓝色定位圆点标记
  let marker
  if (typeof window.BMAP_SYMBOL_CIRCLE !== 'undefined') {
    const symbol = new BMap.Symbol(window.BMAP_SYMBOL_CIRCLE, {
      scale: 6,
      fillColor: '#3b82f6',
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2
    })
    marker = new BMap.Marker(point, { icon: symbol })
  } else {
    const icon = new BMap.Icon(
      'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNiIgaGVpZ2h0PSIxNiIgdmlld0JveD0iMCAwIDE2 IDE2Ij48Y2lyY2xlIGN4PSI4IiBjeT0iOCIgcj0iNiIgZmlsbD0iIzNiODJmNiIgc3Ryb2tlPSIjZmZmZmZmIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
      new BMap.Size(16, 16),
      { anchor: new BMap.Size(8, 8) }
    )
    marker = new BMap.Marker(point, { icon })
  }
  map.addOverlay(marker)

  // 添加文字标签（标识 ID 和 坐标）
  const labelText = `ID: ${currentId} (${rawX.toFixed(2)}, ${rawY.toFixed(2)})`
  const label = new BMap.Label(labelText, {
    position: point,
    offset: new BMap.Size(-40, -35)
  })
  label.setStyle({
    color: '#1e293b',
    fontSize: '12px',
    fontWeight: 'bold',
    border: '1px solid #3b82f6',
    padding: '4px 8px',
    background: '#ffffff',
    borderRadius: '4px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
  })
  map.addOverlay(label)

  // 保存记录对象
  const item = {
    id: currentId,
    longitude,
    latitude,
    bdLng,
    bdLat,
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
    map.addOverlay(item.markerOverlay)
    map.addOverlay(item.labelOverlay)
  } else {
    map.removeOverlay(item.markerOverlay)
    map.removeOverlay(item.labelOverlay)
  }
}

const handleDeleteItem = (item) => {
  if (map) {
    map.removeOverlay(item.markerOverlay)
    map.removeOverlay(item.labelOverlay)
  }
  locationList.value = locationList.value.filter(i => i.id !== item.id)
}

const handleFocusItem = (item) => {
  if (map && item) {
    const BMap = window.BMap || window.BMapGL
    const point = new BMap.Point(item.bdLng, item.bdLat)
    map.centerAndZoom(point, 15)
  }
}

const handleClear = () => {
  locationList.value.forEach(item => {
    if (map) {
      map.removeOverlay(item.markerOverlay)
      map.removeOverlay(item.labelOverlay)
    }
  })
  locationList.value = []
}

// SHP 图层渲染与交互处理
const shpLayersMap = {}

const handleShpAddLayer = (layer) => {
  if (!map) return
  const { overlays, boundsPoints } = renderGeoJsonToBaidu(map, layer.geojson, layer.color, layer.style)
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
    existing.overlays.forEach(overlay => map.removeOverlay(overlay))
  }
  const { overlays, boundsPoints } = renderGeoJsonToBaidu(map, layer.geojson, layer.color, layer.style)
  shpLayersMap[layer.id] = { overlays, boundsPoints }
  if (layer.visible === false) {
    overlays.forEach(overlay => map.removeOverlay(overlay))
  }
}

const handleShpToggleLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { overlays } = shpLayersMap[layer.id]
  overlays.forEach(overlay => {
    if (layer.visible) {
      map.addOverlay(overlay)
    } else {
      map.removeOverlay(overlay)
    }
  })
}

const shpLabelOverlaysMap = {}

const handleShpToggleLabelField = ({ layer, field }) => {
  if (!map || !layer) return
  if (shpLabelOverlaysMap[layer.id]) {
    shpLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverlay(lbl))
    delete shpLabelOverlaysMap[layer.id]
  }
  if (field) {
    const labels = renderGeoJsonLabelsBaidu(map, layer.geojson, field, '#1e293b')
    shpLabelOverlaysMap[layer.id] = labels
  }
}

const handleShpDeleteLayer = (layer) => {
  if (!map || !shpLayersMap[layer.id]) return
  const { overlays } = shpLayersMap[layer.id]
  overlays.forEach(overlay => map.removeOverlay(overlay))
  delete shpLayersMap[layer.id]
  if (shpLabelOverlaysMap[layer.id]) {
    shpLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverlay(lbl))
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
  flashFeatureBaidu(map, feature)
}

const handleShpClearAll = () => {
  if (!map) return
  Object.keys(shpLayersMap).forEach(layerId => {
    const { overlays } = shpLayersMap[layerId]
    overlays.forEach(overlay => map.removeOverlay(overlay))
  })
  Object.keys(shpLayersMap).forEach(key => delete shpLayersMap[key])

  Object.keys(shpLabelOverlaysMap).forEach(layerId => {
    shpLabelOverlaysMap[layerId].forEach(lbl => map.removeOverlay(lbl))
  })
  Object.keys(shpLabelOverlaysMap).forEach(key => delete shpLabelOverlaysMap[key])
}

// JSON 图层渲染与交互处理
const jsonLayersMap = {}

const handleJsonAddLayer = (layer) => {
  if (!map) return
  const { overlays, boundsPoints } = renderGeoJsonToBaidu(map, layer.geojson, layer.color)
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
      map.addOverlay(overlay)
    } else {
      map.removeOverlay(overlay)
    }
  })
}

const jsonLabelOverlaysMap = {}

const handleJsonToggleLabelField = ({ layer, field }) => {
  if (!map || !layer) return
  if (jsonLabelOverlaysMap[layer.id]) {
    jsonLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverlay(lbl))
    delete jsonLabelOverlaysMap[layer.id]
  }
  if (field) {
    const labels = renderGeoJsonLabelsBaidu(map, layer.geojson, field, '#1e293b')
    jsonLabelOverlaysMap[layer.id] = labels
  }
}

const handleJsonDeleteLayer = (layer) => {
  if (!map || !jsonLayersMap[layer.id]) return
  const { overlays } = jsonLayersMap[layer.id]
  overlays.forEach(overlay => map.removeOverlay(overlay))
  delete jsonLayersMap[layer.id]
  if (jsonLabelOverlaysMap[layer.id]) {
    jsonLabelOverlaysMap[layer.id].forEach(lbl => map.removeOverlay(lbl))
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
  flashFeatureBaidu(map, feature)
}

const handleJsonClearAll = () => {
  if (!map) return
  Object.keys(jsonLayersMap).forEach(layerId => {
    const { overlays } = jsonLayersMap[layerId]
    overlays.forEach(overlay => map.removeOverlay(overlay))
  })
  Object.keys(jsonLayersMap).forEach(key => delete jsonLayersMap[key])

  Object.keys(jsonLabelOverlaysMap).forEach(layerId => {
    jsonLabelOverlaysMap[layerId].forEach(lbl => map.removeOverlay(lbl))
  })
  Object.keys(jsonLabelOverlaysMap).forEach(key => delete jsonLabelOverlaysMap[key])
}

onMounted(async () => {
  try {
    await initMap()
  } catch (error) {
    console.error('加载资源失败:', error)
    alert('加载百度地图资源失败，请刷新页面重试')
  }
})

onUnmounted(() => {
  if (map) {
    map = null
  }
})
</script>

<style scoped>
.location-page {
  width: 100%;
  height: 100%;
  position: relative;
}

#baiduMapContainer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

#baiduMapContainer,
#baiduMapContainer :deep(*) {
  cursor: default !important;
}

/* 面板进右侧工具坞后占满抽屉宽度（覆盖各自自带的 min-width / max-width） */
.click-info-panel,
.locate-control-panel,
.shp-control-panel,
.json-control-panel,
.location-table-panel {
  min-width: 0;
  max-width: none;
  width: 100%;
}
</style>

