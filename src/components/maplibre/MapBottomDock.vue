<template>
  <!-- 地图底部左侧浮动控件：工具坞、图层控制、路径面板开关与底图控制条（纯展示） -->
  <div class="map-bottom-controls">
    <!-- 1. 新增功能圆形按钮组 -->
    <div class="fungis-btn-group">
      <!-- 点击拾取查询 -->
      <button type="button" id="btnClickInfo" class="btn-circle-tool"
        :class="{ active: activePanelId === '#panelClickInfo' }" title="坐标点击查询"
        @click.stop="$emit('toggle-panel', '#panelClickInfo')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="22" y1="12" x2="18" y2="12"></line>
          <line x1="6" y1="12" x2="2" y2="12"></line>
          <line x1="12" y1="6" x2="12" y2="2"></line>
          <line x1="12" y1="22" x2="12" y2="18"></line>
        </svg>
      </button>

      <!-- 坐标精准定位 -->
      <button type="button" id="btnLocate" class="btn-circle-tool"
        :class="{ active: activePanelId === '#panelLocate' }" title="多系坐标定位"
        @click.stop="$emit('toggle-panel', '#panelLocate')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
      </button>

      <!-- 定位结果表格 -->
      <button type="button" id="btnLocationTable" class="btn-circle-tool"
        :class="{ active: activePanelId === '#panelLocationTable' }" title="定位结果列表"
        @click.stop="$emit('toggle-panel', '#panelLocationTable')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path
            d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18">
          </path>
        </svg>
        <span id="btnLocTableBadge" v-show="locationCount" class="btn-badge-count">{{ locationCount }}</span>
      </button>

      <!-- SHP 矢量导入 -->
      <button type="button" id="btnShpPanel" class="btn-circle-tool"
        :class="{ active: activePanelId === '#panelShpPanel' }" title="SHP 矢量图层管理"
        @click.stop="$emit('toggle-panel', '#panelShpPanel')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
          <polyline points="2 17 12 22 22 17"></polyline>
        </svg>
      </button>

      <!-- JSON 矢量导入 -->
      <button type="button" id="btnJsonPanel" class="btn-circle-tool"
        :class="{ active: activePanelId === '#panelJsonPanel' }" title="JSON/GeoJSON 图层管理"
        @click.stop="$emit('toggle-panel', '#panelJsonPanel')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
      </button>

      <!-- 空间测量 -->
      <button type="button" id="btnMeasurePanel" class="btn-circle-tool"
        :class="{ active: activePanelId === '#panelMeasurePanel' }" title="空间几何量算"
        @click.stop="$emit('toggle-panel', '#panelMeasurePanel')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12h20M6 12v-3M10 12v-4M14 12v-3M18 12v-4"></path>
        </svg>
      </button>

      <!-- 照片 GPS 上传 -->
      <button type="button" id="btnPhotoUpload" class="btn-circle-tool" title="照片 EXIF GPS 空间定位"
        @click.stop="$emit('open-photo-picker')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
        </svg>
      </button>

      <!-- 当前设备定位 -->
      <button type="button" id="btnCurrentLoc" class="btn-circle-tool" :class="{ active: currentLocating }"
        title="定位到当前设备位置" @click.stop="$emit('locate-current')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
        </svg>
      </button>
    </div>

    <!-- 2. 独立图层控制组件 -->
    <div id="layerControlContainer" class="layer-control-container">
      <div id="layerControlPanel" class="layer-control-panel" :style="{ display: layerVisible ? 'block' : 'none' }">
        <div class="layer-panel-header">
          <span class="layer-panel-title">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round">
              <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
              <polyline points="2 17 12 22 22 17"></polyline>
              <polyline points="2 12 12 17 22 12"></polyline>
            </svg>
            图层控制
          </span>
          <span id="btnCloseLayerPanel" class="layer-panel-close" title="收起" @click.stop="$emit('close-layer')">&times;</span>
        </div>
        <div class="layer-panel-body">
          <label class="layer-toggle-item">
            <input type="checkbox" id="chkShowRoads" :checked="roadsVisible" @change="$emit('roads-change', $event)">
            <span class="layer-item-content">
              <span class="layer-color-dot" style="background: #fbbf24; box-shadow: 0 0 6px #fbbf24;"></span>
              <span class="layer-label-text">叠加 WMTS 背景道路切片</span>
            </span>
          </label>
        </div>
      </div>
      <button type="button" id="btnToggleLayerControl" class="btn-circle-tool" title="图层控制"
        :class="{ active: layerVisible }" @click.stop="$emit('toggle-layer')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
          <polyline points="2 17 12 22 22 17"></polyline>
          <polyline points="2 12 12 17 22 12"></polyline>
        </svg>
      </button>
    </div>

    <!-- 3. 独立路径规划控制按钮 -->
    <button type="button" id="btnToggleRoutePanel" class="btn-circle-tool" title="路径规划面板"
      :class="{ active: routePanelVisible }" @click="$emit('toggle-route-panel')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="19" r="3"></circle>
        <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"></path>
        <circle cx="18" cy="5" r="3"></circle>
      </svg>
    </button>

    <!-- 4. 独立底图控制浮标 -->
    <div id="baseMapControlBar" class="basemap-control-bar">
      <label class="basemap-check-wrap" title="显示/隐藏矢量底图">
        <input type="checkbox" id="chkShowBaseMap" :checked="baseMapVisible" @change="$emit('base-map-change', $event)">
      </label>
      <div id="pbfThemeGroup" class="pbf-theme-group">
        <button v-for="t in pbfThemes" :key="t.value" type="button" class="pbf-style-btn"
          :data-theme="t.value" :class="{ active: pbfTheme === t.value }"
          @click="$emit('set-theme', t.value)">{{ t.label }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
// 工具坞只负责渲染与转发点击；面板互斥、量算工具与图层显隐的真值都在 composables / WMTS
defineProps({
  activePanelId: { type: String, default: '' },
  locationCount: { type: Number, default: 0 },
  currentLocating: { type: Boolean, default: false },
  layerVisible: { type: Boolean, default: false },
  roadsVisible: { type: Boolean, default: true },
  routePanelVisible: { type: Boolean, default: false },
  baseMapVisible: { type: Boolean, default: true },
  pbfTheme: { type: String, default: '' },
  pbfThemes: { type: Array, default: () => [] }
})
defineEmits([
  'toggle-panel', 'open-photo-picker', 'locate-current',
  'toggle-layer', 'close-layer', 'roads-change',
  'toggle-route-panel', 'base-map-change', 'set-theme'
])
</script>
