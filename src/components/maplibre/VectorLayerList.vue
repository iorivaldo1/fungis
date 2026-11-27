<template>
  <div class="layer-items-list">
    <div v-if="!layers.length" class="layer-empty-tip">{{ emptyText }}</div>
    <div v-for="layer in layers" :key="layer.id" class="layer-item-card">
      <div class="layer-card-top">
        <div class="layer-card-left">
          <span class="layer-color-dot" :style="{ background: layer.color }"></span>
          <span :title="layer.name">{{ layer.name }}</span>
        </div>
        <div class="layer-card-actions">
          <input
            type="checkbox"
            :checked="layer.visible"
            title="显示/隐藏图层"
            @change="emit('toggle', layer.id, $event.target.checked)"
          >
          <button
            type="button"
            class="table-action-icon-btn"
            title="缩放到图层范围"
            @click.stop="emit('focus', layer.id)"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          </button>
          <button
            type="button"
            class="table-action-icon-btn btn-del"
            title="移除图层"
            @click.stop="emit('remove', layer.id)"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      </div>
      <div v-if="layer.propFields.length" class="layer-field-select-row">
        <span>标注:</span>
        <select
          class="fungis-select layer-field-select"
          :value="layer.labelField"
          @change="emit('label', layer.id, $event.target.value)"
        >
          <option value="">-- 不标注 --</option>
          <option v-for="field in layer.propFields" :key="field" :value="field">{{ field }}</option>
        </select>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 矢量图层卡片列表（SHP / JSON 面板共用）
 *
 * 原实现由 fungis_maplibre_tools.js 的 _renderGenericLayerList 用 jQuery 拼字符串，
 * 这里拆成纯展示组件：只负责渲染 layers 并向上 emit 意图，图层增删与显隐由
 * useVectorLayers 处理。
 */
defineProps({
  layers: {
    type: Array,
    default: () => []
  },
  emptyText: {
    type: String,
    default: '暂无加载图层'
  }
})

const emit = defineEmits(['toggle', 'focus', 'remove', 'label'])
</script>

<style scoped>
/* 空态提示：原实现内联在 jQuery 拼接的字符串里，改为组件内样式 */
.layer-empty-tip {
  text-align: center;
  color: #64748b;
  font-size: 11.5px;
  padding: 8px;
}
</style>