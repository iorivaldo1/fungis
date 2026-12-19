<template>
  <div class="control-dock-wrap" :class="{ 'is-collapsed': collapsed }">
    <!-- Concurrent download progress list (single column, multi-row, stable DOM per task) -->
    <div v-if="downloadTasks.length > 0" class="dock-progress-list">
      <div
        v-for="task in downloadTasks"
        :key="task.id"
        class="dock-progress-row"
      >
        <span class="progress-label" :title="task.label">{{ task.label }}</span>
        <div class="progress-track">
          <div
            class="progress-bar"
            :style="{ width: getTaskPercent(task) + '%' }"
          />
        </div>
        <span class="progress-meta">{{ getTaskMeta(task) }}</span>
      </div>
    </div>

    <!-- Active combo indicator strip -->
    <div v-else-if="activeComboStatus" class="dock-combo-pill">
      <span class="combo-tag">连招中</span>
      <span class="combo-step">
        {{ activeComboStatus.stepIndex + 1 }}/{{ activeComboStatus.total }} · {{ activeComboStatus.animationName }}
      </span>
      <button type="button" class="combo-stop-btn" @click="$emit('stop-combo')">
        停止
      </button>
    </div>

    <!-- Toast notice -->
    <div v-else-if="toastMessage" class="dock-toast-pill">
      {{ toastMessage }}
    </div>

    <!-- Collapsed handle -->
    <button
      v-if="collapsed"
      type="button"
      class="dock-expand-btn"
      title="展开控制栏 (H)"
      @click="$emit('toggle-collapse')"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="18 15 12 9 6 15" />
      </svg>
      <span>控制栏</span>
      <kbd>H</kbd>
    </button>

    <!-- Expanded dark-emerald single-row dock -->
    <div v-else class="dock-bar">
      <button
        type="button"
        class="dock-btn"
        :class="{ 'is-primary': isPlaying }"
        title="全部播放/暂停 (Space)"
        @click="$emit('toggle-play-all')"
      >
        <svg v-if="isPlaying" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
        <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="6 4 20 12 6 20 6 4" />
        </svg>
        <span>{{ isPlaying ? '暂停全部' : '播放全部' }}</span>
      </button>

      <span class="dock-divider" />

      <button
        type="button"
        class="dock-btn"
        :class="{ 'is-active': pickerOpen }"
        title="打开或收起左侧 3D 模型库"
        @click="$emit('toggle-picker')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
        <span>模型库</span>
        <span class="dock-count">{{ modelCount }}</span>
      </button>

      <button
        type="button"
        class="dock-btn"
        :class="{ 'is-active': Boolean(activeComboStatus) }"
        title="编排多段动作连招序列"
        @click="$emit('open-combo')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
        <span>动作连招</span>
        <span v-if="comboPresetCount > 0" class="dock-count">{{ comboPresetCount }}</span>
      </button>

      <span class="dock-divider" />

      <button
        type="button"
        class="dock-btn"
        title="导入并拆分 FBX / GLB 到云端资源库"
        @click="$emit('open-import')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        <span>添加资产</span>
      </button>

      <button
        type="button"
        class="dock-btn"
        title="管理模型、动作分类与本地缓存"
        @click="$emit('open-manager')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        <span>资产管理</span>
      </button>

      <span class="dock-divider" />

      <button
        type="button"
        class="dock-icon-btn"
        title="收起控制栏 (H)"
        @click="$emit('toggle-collapse')"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { formatFileSize } from '../core/assetCatalog.js'

const props = defineProps({
  isPlaying: { type: Boolean, default: true },
  pickerOpen: { type: Boolean, default: false },
  collapsed: { type: Boolean, default: false },
  modelCount: { type: Number, default: 0 },
  comboPresetCount: { type: Number, default: 0 },
  downloadTasks: { type: Array, default: () => [] },
  activeComboStatus: { type: Object, default: null },
  toastMessage: { type: String, default: '' }
})

defineEmits([
  'toggle-play-all',
  'toggle-picker',
  'open-combo',
  'stop-combo',
  'open-import',
  'open-manager',
  'toggle-collapse'
])

function getTaskPercent(task) {
  if (!task) return 0
  if (task.phase === 'parsing') return 100
  const { loaded, total } = task
  if (!total || total <= 0) return loaded > 0 ? 45 : 8
  return Math.min(100, Math.max(4, Math.round((loaded / total) * 100)))
}

function getTaskMeta(task) {
  if (!task) return ''
  if (task.phase === 'parsing') return '解析中...'
  const { loaded, total } = task
  if (total > 0) {
    return `${formatFileSize(loaded)} / ${formatFileSize(total)}`
  }
  return loaded > 0 ? formatFileSize(loaded) : '连接中...'
}
</script>

<style scoped>
.control-dock-wrap {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  z-index: 25;
  pointer-events: none;
}

.dock-bar,
.dock-expand-btn,
.dock-progress-list,
.dock-combo-pill,
.dock-toast-pill {
  pointer-events: auto;
}

.dock-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 14px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.24);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.48);
}

.dock-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.dock-btn:hover {
  background: rgba(94, 206, 144, 0.11);
  color: #ecfdf5;
}

.dock-btn.is-primary {
  background: rgba(52, 211, 153, 0.16);
  border-color: rgba(94, 206, 144, 0.36);
  color: #6ee7b7;
}

.dock-btn.is-active {
  background: rgba(52, 211, 153, 0.2);
  border-color: rgba(94, 206, 144, 0.45);
  color: #a7f3d0;
}

.dock-count {
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(15, 42, 37, 0.95);
  border: 1px solid rgba(94, 206, 144, 0.22);
  color: #86efac;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.dock-divider {
  width: 1px;
  height: 20px;
  margin: 0 3px;
  background: rgba(94, 206, 144, 0.18);
}

.dock-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 36px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.dock-icon-btn:hover {
  background: rgba(94, 206, 144, 0.12);
  color: #ecfdf5;
}

.dock-expand-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 14px;
  border-radius: 10px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.28);
  color: #a7f3d0;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.42);
}

.dock-expand-btn:hover {
  border-color: rgba(94, 206, 144, 0.55);
  color: #ecfdf5;
}

.dock-expand-btn kbd {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(15, 45, 39, 0.95);
  border: 1px solid rgba(94, 206, 144, 0.25);
  font-size: 10px;
  color: #6ee7b7;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.dock-progress-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 340px;
  max-width: min(460px, calc(100vw - 28px));
  max-height: 176px;
  overflow-y: auto;
  padding: 8px 13px;
  border-radius: 10px;
  background: rgba(6, 22, 19, 0.95);
  border: 1px solid rgba(94, 206, 144, 0.32);
  color: #d1fae5;
  font-size: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}

.dock-progress-row {
  display: grid;
  grid-template-columns: minmax(110px, 1fr) 110px 112px;
  align-items: center;
  gap: 10px;
}

.dock-combo-pill,
.dock-toast-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 13px;
  border-radius: 10px;
  background: rgba(6, 22, 19, 0.95);
  border: 1px solid rgba(94, 206, 144, 0.32);
  color: #d1fae5;
  font-size: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}

.progress-label {
  color: #a7f3d0;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.progress-track {
  width: 110px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #34d399, #5ece90);
  transition: width 0.15s ease;
}

.progress-meta {
  color: #94a3b8;
  font-size: 11px;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.combo-tag {
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(52, 211, 153, 0.2);
  color: #6ee7b7;
  font-size: 11px;
  font-weight: 600;
}

.combo-step {
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}

.combo-stop-btn {
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.35);
  background: rgba(248, 113, 113, 0.14);
  color: #fca5a5;
  font-size: 11px;
  cursor: pointer;
}

.combo-stop-btn:hover {
  background: rgba(248, 113, 113, 0.25);
}

@media (max-width: 720px) {
  .dock-progress-list {
    min-width: min(320px, calc(100vw - 24px));
  }
  .dock-progress-row {
    grid-template-columns: minmax(90px, 1fr) 86px 96px;
    gap: 8px;
  }
  .progress-track {
    width: 86px;
  }
  .dock-bar {
    flex-wrap: wrap;
    justify-content: center;
    max-width: calc(100vw - 24px);
  }
  .dock-divider {
    display: none;
  }
}
</style>
