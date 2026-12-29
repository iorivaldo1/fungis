<template>
  <div class="crud-toolbar-wrap" :class="{ 'is-night': isNight }">
    <div class="crud-toolbar" role="toolbar" aria-label="建筑编辑工具栏">
      <button
        type="button"
        class="tool-btn"
        :class="{ active: editTool === 'select' && cardMode !== 'creating' && cardMode !== 'edit-geometry' }"
        :disabled="isBusy"
        @click="$emit('change-tool', 'select')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M5 3l14 9-6 1.5L9.5 20z" />
        </svg>
        <span>选择建筑</span>
      </button>

      <button
        type="button"
        class="tool-btn"
        :class="{ active: editTool === 'draw-rect' }"
        :disabled="isBusy"
        @click="$emit('change-tool', 'draw-rect')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="4" y="6" width="16" height="12" rx="1" />
        </svg>
        <span>绘制矩形</span>
      </button>

      <button
        type="button"
        class="tool-btn"
        :class="{ active: editTool === 'draw-polygon' }"
        :disabled="isBusy"
        @click="$emit('change-tool', 'draw-polygon')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3l8 5-2 11H6L4 8z" />
        </svg>
        <span>绘制多边形</span>
      </button>

      <span class="tool-divider" aria-hidden="true"></span>

      <button
        type="button"
        class="tool-btn"
        :class="{ active: isTopDownView }"
        :disabled="isBusy"
        :title="isTopDownView ? '切换回 3D 倾斜预览' : '切换为正射俯视便于绘制与拖拽顶点'"
        @click="$emit('toggle-top-down')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
        <span>{{ isTopDownView ? '3D 视角' : '俯视编辑' }}</span>
      </button>

      <button
        type="button"
        class="tool-btn tool-exit"
        :disabled="isBusy"
        @click="$emit('exit')"
      >
        退出编辑
      </button>
    </div>

    <div class="crud-hint">{{ hintText }}</div>

    <transition name="undo-drop">
      <div v-if="lastDeletedBuilding" class="undo-banner">
        <span>已删除建筑 #{{ lastDeletedBuilding.gid }}</span>
        <button type="button" class="undo-btn" :disabled="isBusy" @click="$emit('undo-delete')">
          撤销删除
        </button>
        <button type="button" class="undo-close" aria-label="忽略" @click="$emit('dismiss-undo')">✕</button>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  editTool: { type: String, default: 'select' },
  cardMode: { type: String, default: null },
  isBusy: { type: Boolean, default: false },
  busyText: { type: String, default: '' },
  isTopDownView: { type: Boolean, default: false },
  drawPointCount: { type: Number, default: 0 },
  lastDeletedBuilding: { type: Object, default: null },
  isNight: { type: Boolean, default: false }
})

defineEmits(['change-tool', 'toggle-top-down', 'exit', 'undo-delete', 'dismiss-undo'])

const hintText = computed(() => {
  if (props.isBusy && props.busyText) return props.busyText
  if (props.cardMode === 'creating') {
    return '已生成基底草稿：可拖拽顶点、拖边中点加点、右键删点、拖整体平移，调整层数后点击确认新增'
  }
  if (props.cardMode === 'edit-geometry') {
    return '正在编辑轮廓：拖拽顶点调整、拖边中点插点、右键顶点删除、拖动主体平移（切 3D 视角可预览高度）'
  }
  if (props.editTool === 'draw-rect') {
    if (props.drawPointCount === 0) return '定向矩形 (1/3)：点击确定第一条边的起点'
    if (props.drawPointCount === 1) return '定向矩形 (2/3)：点击确定第一条边的终点与朝向'
    return '定向矩形 (3/3)：向垂直方向移动并点击确定矩形宽度（Backspace 回退 / Esc 取消）'
  }
  if (props.editTool === 'draw-polygon') {
    if (props.drawPointCount < 3) {
      return `多边形绘制：已点 ${props.drawPointCount} 个顶点，至少需要 3 个（Backspace 回退 / Esc 取消）`
    }
    return `多边形绘制：已点 ${props.drawPointCount} 个顶点，双击、点击首点或按 Enter 闭合`
  }
  return '选择模式：点击任意建筑修改层数、编辑轮廓或删除'
})
</script>

<style scoped>
.crud-toolbar-wrap {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1020;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 140px);
  pointer-events: none;
}

.crud-toolbar {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(203, 213, 225, 0.9);
  box-shadow: 0 10px 26px -6px rgba(15, 23, 42, 0.24);
  flex-wrap: nowrap;
  overflow-x: auto;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s, color 0.16s;
}

.tool-btn:hover:not([disabled]) {
  background: rgba(15, 23, 42, 0.06);
  color: #0f172a;
}

.tool-btn.active {
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.3);
}

.tool-btn.tool-exit {
  color: #dc2626;
}

.tool-btn.tool-exit:hover:not([disabled]) {
  background: rgba(220, 38, 38, 0.1);
  color: #b91c1c;
}

.tool-btn[disabled] {
  opacity: 0.55;
  cursor: not-allowed;
}

.tool-divider {
  width: 1px;
  height: 18px;
  background: #cbd5e1;
  margin: 0 2px;
  flex-shrink: 0;
}

.crud-hint {
  pointer-events: none;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.8);
  color: #f8fafc;
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
  max-width: calc(100vw - 160px);
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
}

.undo-banner {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px 6px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.92);
  color: #f8fafc;
  font-size: 12px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
}

.undo-btn {
  border: none;
  border-radius: 999px;
  padding: 3px 10px;
  background: #38bdf8;
  color: #082f49;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.undo-btn:hover:not([disabled]) {
  background: #7dd3fc;
}

.undo-close {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
  padding: 0 4px;
}

.undo-drop-enter-active,
.undo-drop-leave-active {
  transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.undo-drop-enter-from,
.undo-drop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* 蓝调夜景自适应 */
.crud-toolbar-wrap.is-night .crud-toolbar {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(5, 20, 24, 0.97) 100%);
  border-color: rgba(94, 206, 144, 0.28);
  box-shadow: 0 12px 30px rgba(0, 10, 9, 0.6);
}

.crud-toolbar-wrap.is-night .tool-btn {
  color: #bed5cd;
}

.crud-toolbar-wrap.is-night .tool-btn:hover:not([disabled]) {
  background: rgba(94, 206, 144, 0.14);
  color: #edf7f3;
}

.crud-toolbar-wrap.is-night .tool-btn.active {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  color: #031712;
  box-shadow: 0 3px 12px rgba(52, 211, 153, 0.35);
}

.crud-toolbar-wrap.is-night .tool-btn.tool-exit {
  color: #fca5a5;
}

.crud-toolbar-wrap.is-night .tool-btn.tool-exit:hover:not([disabled]) {
  background: rgba(248, 113, 113, 0.16);
  color: #fecaca;
}

.crud-toolbar-wrap.is-night .tool-divider {
  background: rgba(94, 206, 144, 0.26);
}

.crud-toolbar-wrap.is-night .crud-hint {
  background: rgba(6, 24, 23, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.22);
  color: #d1fae5;
}
</style>
