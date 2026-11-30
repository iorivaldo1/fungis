<template>
  <!-- 点击查询面板：拾取开关用 defineModel 双向，坐标系数值来自快照 -->
  <div id="panelClickInfo" :style="panelStyle('#panelClickInfo')" class="fungis-popup-panel">
    <div class="fungis-panel-header">
      <span class="fungis-panel-title">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="22" y1="12" x2="18" y2="12"></line>
          <line x1="6" y1="12" x2="2" y2="12"></line>
          <line x1="12" y1="6" x2="12" y2="2"></line>
          <line x1="12" y1="22" x2="12" y2="18"></line>
        </svg>
        坐标点击查询
      </span>
      <span class="fungis-panel-close" title="收起" @click.stop="$emit('close')">&times;</span>
    </div>
    <div class="fungis-panel-body">
      <div class="click-toggle-bar">
        <span>开启地图点击拾取</span>
        <label style="cursor:pointer; display:flex; align-items:center; gap:6px;">
          <input type="checkbox" id="chkClickInfoActive" v-model="enabled">
          <span style="color:#38bdf8; font-weight:600;">启用拾取</span>
        </label>
      </div>
      <div class="click-info-grid">
        <div class="click-info-item">
          <div class="click-info-label">WGS84 经度</div>
          <div id="valWgsLng" class="click-info-val">{{ info.wgsLng }}</div>
        </div>
        <div class="click-info-item">
          <div class="click-info-label">WGS84 纬度</div>
          <div id="valWgsLat" class="click-info-val">{{ info.wgsLat }}</div>
        </div>
        <div class="click-info-item">
          <div class="click-info-label">BD09 经度</div>
          <div id="valBdLng" class="click-info-val">{{ info.bdLng }}</div>
        </div>
        <div class="click-info-item">
          <div class="click-info-label">BD09 纬度</div>
          <div id="valBdLat" class="click-info-val">{{ info.bdLat }}</div>
        </div>
        <div class="click-info-item full-width">
          <div class="click-info-label">CGCS2000 分带</div>
          <div id="valProjZone" class="click-info-val">{{ info.projZone }}</div>
        </div>
        <div class="click-info-item">
          <div class="click-info-label">高斯投影 X (东向)</div>
          <div id="valProjX" class="click-info-val">{{ info.projX }}</div>
        </div>
        <div class="click-info-item">
          <div class="click-info-label">高斯投影 Y (北向)</div>
          <div id="valProjY" class="click-info-val">{{ info.projY }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  panelStyle: { type: Function, required: true },
  info: { type: Object, required: true }
})
defineEmits(['close'])

// 拾取开关的写入口仍归父页 composable，这里只承接通断
const enabled = defineModel('enabled', { type: Boolean, default: false })
</script>
