<template>
  <!-- 空间几何量算面板：active 态与提示文案来自 composable 状态 -->
  <div id="panelMeasurePanel" :style="panelStyle('#panelMeasurePanel')" class="fungis-popup-panel">
    <div class="fungis-panel-header">
      <span class="fungis-panel-title">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12h20M6 12v-3M10 12v-4M14 12v-3M18 12v-4"></path>
        </svg>
        地图空间几何量算
      </span>
      <span class="fungis-panel-close" title="收起" @click.stop="$emit('close')">&times;</span>
    </div>
    <div class="fungis-panel-body">
      <div class="measure-actions-grid">
        <button type="button" id="btnMeasureDistance" class="measure-btn"
          :class="{ active: activeTool === 'distance' }" title="点击开始折线测距"
          @click.stop="$emit('toggle', 'distance')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="4 20 10 8 16 16 22 4"></polyline>
          </svg>
          <span>测距</span>
        </button>
        <button type="button" id="btnMeasureArea" class="measure-btn"
          :class="{ active: activeTool === 'area' }" title="点击开始多边形测面"
          @click.stop="$emit('toggle', 'area')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="12 3 4 9 7 21 17 21 20 9"></polygon>
          </svg>
          <span>测面</span>
        </button>
        <button type="button" id="btnMeasureClear" class="measure-btn" title="清除全部量算标注" style="color:#f87171;"
          @click.stop="$emit('clear')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
          <span>清除</span>
        </button>
      </div>
      <div id="measureTipText" class="measure-tip-box">
        {{ tip }}
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  panelStyle: { type: Function, required: true },
  activeTool: { type: String, default: '' },
  tip: { type: String, default: '' }
})
defineEmits(['close', 'toggle', 'clear'])
</script>
