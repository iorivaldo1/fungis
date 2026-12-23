<template>
  <!--
    地图工作台统一精密 HUD 容器（专业 GIS 深灰精密风）
    ── 地图舞台（默认插槽）：引擎容器 + 悬浮控件
    ── 右侧工具坞：带线性 SVG 图标 + 精简短签的竖排精密工具栏，互斥展开
    ── 统一单层级抽屉：顶部集成标题栏与关闭按钮，内部面板以无外框嵌入式渲染
  -->
  <div class="workspace-shell">
    <div class="workspace-stage">
      <slot />
    </div>

    <slot name="top-left" />

    <!-- 右侧竖排精密工具坞 -->
    <nav class="workspace-dock" role="toolbar" aria-orientation="vertical" aria-label="地图工具坞">
      <button
        v-for="t in tools"
        :key="t.key"
        type="button"
        class="dock-btn"
        :class="{ active: activeKey === t.key }"
        :disabled="t.disabled"
        :title="t.label"
        :aria-pressed="activeKey === t.key"
        @click="toggle(t.key)"
      >
        <span class="dock-active-bar" aria-hidden="true"></span>
        <span class="dock-icon" aria-hidden="true">
          <!-- 点击查询 -->
          <svg v-if="t.key === 'click'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <!-- 图层控制 -->
          <svg v-else-if="t.key === 'layer'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 12 12 17 22 12" />
            <polyline points="2 17 12 22 22 17" />
          </svg>
          <!-- 坐标定位 -->
          <svg v-else-if="t.key === 'locate'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <!-- SHP 矢量 -->
          <svg v-else-if="t.key === 'shp'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="5 6 14 3 21 9 18 19 8 21 3 13" />
            <circle cx="5" cy="6" r="1.4" fill="currentColor" />
            <circle cx="14" cy="3" r="1.4" fill="currentColor" />
            <circle cx="21" cy="9" r="1.4" fill="currentColor" />
          </svg>
          <!-- GeoJSON -->
          <svg v-else-if="t.key === 'json'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1" />
            <path d="M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1" />
          </svg>
          <!-- 定位结果点位 -->
          <svg v-else-if="t.key === 'points'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <line x1="8" y1="6" x2="21" y2="6" />
            <line x1="8" y1="12" x2="21" y2="12" />
            <line x1="8" y1="18" x2="21" y2="18" />
            <circle cx="4" cy="6" r="1.2" fill="currentColor" />
            <circle cx="4" cy="12" r="1.2" fill="currentColor" />
            <circle cx="4" cy="18" r="1.2" fill="currentColor" />
          </svg>
          <!-- 地图测量 -->
          <svg v-else-if="t.key === 'measure'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z" />
            <path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2" />
          </svg>
          <!-- 镜头信息 -->
          <svg v-else-if="t.key === 'camera'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <!-- 管理范围线查询结果 -->
          <svg v-else-if="t.key === 'dmal'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
          <!-- 交互设置 -->
          <svg v-else-if="t.key === 'settings'" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .66.26 1.3.73 1.77.47.47 1.11.73 1.77.73H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
          <!-- 通用回退 -->
          <svg v-else viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </span>
        <span class="dock-label">{{ t.short || t.label }}</span>
        <span v-if="t.badge" class="dock-badge">{{ t.badge > 99 ? '99+' : t.badge }}</span>
      </button>
      <slot name="dock-actions" />
    </nav>

    <!-- 单层级精密抽屉：v-show 常驻保活，确保切换工具不丢失面板状态 -->
    <transition name="hud-drawer">
      <aside
        v-show="activeKey"
        ref="drawerRef"
        class="workspace-drawer"
        :class="{ 'is-compact': activeTool?.compact }"
        :style="{ width: (activeTool?.width || drawerWidth) + 'px' }"
        role="region"
        :aria-label="activeTool?.label || '工具面板'"
      >
        <header class="workspace-drawer-header">
          <div class="drawer-title-group">
            <span class="drawer-title">{{ activeTool?.label || '' }}</span>
            <span v-if="activeTool?.badge" class="drawer-count">{{ activeTool.badge }} 项</span>
          </div>
          <div class="drawer-header-actions">
            <kbd class="drawer-esc" title="按 Esc 收起">ESC</kbd>
            <button
              type="button"
              class="drawer-close"
              title="收起面板 (Esc)"
              aria-label="收起面板"
              @click="activeKey = null"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </header>

        <div class="workspace-drawer-body">
          <div
            v-for="t in tools"
            :key="t.key"
            v-show="activeKey === t.key"
            class="dock-panel"
          >
            <slot :name="`panel-${t.key}`" />
          </div>
        </div>
      </aside>
    </transition>

    <slot name="bottom-right" />
    <slot name="bottom" />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import '@/assets/map-hud.css'

const props = defineProps({
  // [{ key, label, short?, disabled?, badge? }]
  tools: { type: Array, required: true },
  // 抽屉宽度，默认 356px
  drawerWidth: { type: Number, default: 356 }
})

const activeKey = ref(null)
const drawerRef = ref(null)

const activeTool = computed(() => props.tools.find(t => t.key === activeKey.value) || null)

const toggle = (key) => {
  activeKey.value = activeKey.value === key ? null : key
}

// 当前工具变为 disabled（例如清空点位列表）时自动收起抽屉
watch(
  () => props.tools.map(t => t.disabled),
  () => {
    if (!activeKey.value) return
    const cur = props.tools.find(t => t.key === activeKey.value)
    if (!cur || cur.disabled) activeKey.value = null
  }
)

const onKeydown = (e) => {
  if (e.key === 'Escape' && activeKey.value) {
    activeKey.value = null
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

defineExpose({
  open: (key) => {
    const target = props.tools.find(t => t.key === key && !t.disabled)
    if (target) activeKey.value = key
  },
  close: () => {
    activeKey.value = null
  }
})
</script>

<style scoped>
.workspace-shell {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: var(--hud-font);
}

.workspace-stage {
  position: absolute;
  inset: 0;
}

/* ---------- 右侧竖排精密工具坞（深邃翠绿暗夜风） ---------- */
.workspace-dock {
  --hud-accent: var(--accent-color, #5ECE90);
  --hud-accent-strong: #10b981;
  --hud-accent-soft: rgba(94, 206, 144, 0.16);
  --hud-accent-border: rgba(94, 206, 144, 0.40);
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 950;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 5px;
  border-radius: 14px;
  background: linear-gradient(
    160deg,
    rgba(6, 25, 23, 0.94) 0%,
    rgba(8, 31, 29, 0.95) 55%,
    rgba(6, 22, 26, 0.96) 100%
  );
  border: 1px solid rgba(94, 206, 144, 0.20);
  box-shadow: 0 14px 36px rgba(0, 12, 10, 0.58);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  user-select: none;
}

.workspace-dock :deep(.dock-btn) {
  position: relative;
  width: 48px;
  height: 46px;
  padding: 4px 2px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: #bed5cd;
  font-family: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  transition: background-color 0.16s var(--hud-ease), color 0.16s var(--hud-ease), border-color 0.16s var(--hud-ease);
}

.workspace-dock :deep(.dock-active-bar) {
  position: absolute;
  left: -5px;
  top: 10px;
  bottom: 10px;
  width: 2.5px;
  border-radius: 0 2px 2px 0;
  background: #5ece90;
  box-shadow: 0 0 8px rgba(94, 206, 144, 0.55);
  opacity: 0;
  transform: scaleY(0.4);
  transition: opacity 0.16s var(--hud-ease), transform 0.16s var(--hud-ease);
}

.workspace-dock :deep(.dock-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.workspace-dock :deep(.dock-label) {
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.workspace-dock :deep(.dock-badge) {
  position: absolute;
  top: 3px;
  right: 3px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: #5ece90;
  color: #031712;
  text-shadow: none;
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 9.5px;
  font-weight: 700;
  line-height: 15px;
  text-align: center;
}

.workspace-dock :deep(.dock-btn:hover:not(:disabled):not(.active)) {
  background: rgba(94, 206, 144, 0.10);
  color: #edf7f3;
}

.workspace-dock :deep(.dock-btn.active) {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.92) 0%, rgba(0, 102, 76, 0.78) 100%);
  border-color: rgba(94, 206, 144, 0.40);
  color: #5ece90;
}

.workspace-dock :deep(.dock-btn.active .dock-icon) {
  color: #5ece90;
}

.workspace-dock :deep(.dock-btn.active .dock-label) {
  font-weight: 600;
}

.workspace-dock :deep(.dock-btn.active .dock-active-bar) {
  opacity: 1;
  transform: scaleY(1);
}

.workspace-dock :deep(.dock-btn:focus-visible) {
  outline: 2px solid #5ece90;
  outline-offset: 1px;
}

.workspace-dock :deep(.dock-btn:disabled) {
  opacity: 0.35;
  cursor: not-allowed;
}

/* ---------- 单层级精密抽屉 ---------- */
.workspace-drawer {
  position: absolute;
  top: 14px;
  right: 84px;
  max-width: calc(100vw - 104px);
  max-height: calc(100% - 28px);
  z-index: 940;
  display: flex;
  flex-direction: column;
  border-radius: var(--hud-radius-lg);
  background: var(--hud-bg);
  border: 1px solid rgba(94, 206, 144, 0.18);
  box-shadow: 0 20px 48px rgba(0, 10, 9, 0.64), inset 0 1px 0 rgba(164, 236, 198, 0.06);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  overflow: hidden;
}

.workspace-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 44px;
  padding: 0 12px 0 16px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--hud-divider);
  background: rgba(4, 18, 17, 0.68);
}

.drawer-title-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.drawer-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--hud-text);
  letter-spacing: 0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.drawer-count {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--hud-accent);
  white-space: nowrap;
}

.drawer-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.drawer-esc {
  font-family: var(--hud-mono);
  font-size: 10px;
  font-weight: 500;
  color: var(--hud-text-subtle);
  padding: 2px 5px;
  border-radius: 4px;
  border: 1px solid var(--hud-border);
  background: rgba(4, 18, 17, 0.72);
  line-height: 1.1;
  user-select: none;
}

.drawer-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--hud-text-muted);
  cursor: pointer;
  transition: background-color 0.14s var(--hud-ease), color 0.14s var(--hud-ease);
}

.drawer-close:hover {
  background: rgba(94, 206, 144, 0.14);
  color: var(--hud-text);
}

.drawer-close:focus-visible {
  outline: 2px solid var(--hud-accent);
  outline-offset: 1px;
}

.workspace-drawer-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 14px 16px 16px;
}

.workspace-drawer.is-compact .workspace-drawer-header {
  height: 36px;
  padding: 0 8px 0 12px;
}

.workspace-drawer.is-compact .drawer-title {
  font-size: 12.5px;
}

.workspace-drawer.is-compact .drawer-esc {
  font-size: 9.5px;
  padding: 1px 4px;
}

.workspace-drawer.is-compact .drawer-close {
  width: 22px;
  height: 22px;
}

.workspace-drawer.is-compact .workspace-drawer-body {
  padding: 8px 10px 10px;
}

.dock-panel {
  width: 100%;
}

/* ---------- 仅动画合成层属性 (transform, opacity) ---------- */
.hud-drawer-enter-active,
.hud-drawer-leave-active {
  transition: opacity 0.16s var(--hud-ease), transform 0.18s var(--hud-ease);
}

.hud-drawer-enter-from,
.hud-drawer-leave-to {
  opacity: 0;
  transform: translateX(10px);
}

@media (prefers-reduced-motion: reduce) {
  .hud-drawer-enter-active,
  .hud-drawer-leave-active,
  .dock-btn,
  .dock-active-bar {
    transition: none;
  }
}
</style>