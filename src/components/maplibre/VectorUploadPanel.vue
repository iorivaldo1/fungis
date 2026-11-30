<template>
  <!-- SHP / JSON 共用上传面板：仅 id、标题、图标与文案不同，行为全部回抛 -->
  <div :id="panelId" :style="panelStyle('#' + panelId)" class="fungis-popup-panel panel-wide">
    <div class="fungis-panel-header">
      <span class="fungis-panel-title">
        <svg v-if="icon === 'shp'" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
          <polyline points="2 17 12 22 22 17"></polyline>
        </svg>
        <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
        {{ title }}
      </span>
      <span class="fungis-panel-close" title="收起" @click.stop="$emit('close')">&times;</span>
    </div>
    <div class="fungis-panel-body">
      <div :id="dropBoxId" class="fungis-upload-box" :class="{ dragging: dragging }"
        @dragover.prevent="$emit('drag-over', $event)" @dragleave.prevent="$emit('drag-leave', $event)"
        @drop.prevent="$emit('drop', $event)">
        <div class="upload-box-actions">
          <button type="button" :id="fileBtnId" class="fungis-btn-secondary"
            @click.stop="$emit('trigger-file')">{{ fileBtnText }}</button>
          <button type="button" :id="folderBtnId" class="fungis-btn-secondary"
            @click.stop="$emit('trigger-folder')">选择文件夹</button>
        </div>
        <div class="upload-box-hint">{{ hintText }}</div>
      </div>
      <!-- 卡片事件全部原参数透传：toggle 是 (id, checked) 双参 -->
      <VectorLayerList :id="listId" :layers="layers"
        @toggle="(...args) => $emit('toggle', ...args)" @focus="(...args) => $emit('focus', ...args)"
        @remove="(...args) => $emit('remove', ...args)" @label="(...args) => $emit('label', ...args)" />
    </div>
    <div class="fungis-panel-footer">
      <button type="button" :id="clearBtnId" class="fungis-btn-danger" @click="$emit('clear')">清空全部图层</button>
    </div>
  </div>
</template>

<script setup>
import VectorLayerList from '@/components/maplibre/VectorLayerList.vue'

defineProps({
  panelStyle: { type: Function, required: true },
  panelId: { type: String, required: true },
  title: { type: String, required: true },
  icon: { type: String, default: 'shp' },
  dropBoxId: { type: String, required: true },
  listId: { type: String, required: true },
  fileBtnId: { type: String, required: true },
  folderBtnId: { type: String, required: true },
  clearBtnId: { type: String, required: true },
  fileBtnText: { type: String, required: true },
  hintText: { type: String, required: true },
  layers: { type: Array, default: () => [] },
  dragging: { type: Boolean, default: false }
})
defineEmits(['close', 'trigger-file', 'trigger-folder', 'drag-over', 'drag-leave', 'drop',
  'toggle', 'focus', 'remove', 'label', 'clear'])
</script>
