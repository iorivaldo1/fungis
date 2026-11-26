<template>
  <!--
    地图工作台统一 HUD 容器
    ── 地图舞台（默认插槽）：引擎容器 + 右下角悬浮按钮
    ── 右侧工具坞：竖排入口，互斥展开，同一时刻只显示一个抽屉面板
    ── 命名插槽 panel-<key>：各页把自己的面板放进来，面板内部实现不需要改
    ── 额外插槽：top-left / bottom-right / bottom
  -->
  <div class="workspace-shell">
    <div class="workspace-stage">
      <slot />
    </div>

    <slot name="top-left" />

    <!-- 右侧工具坞 -->
    <div class="workspace-dock" role="toolbar" aria-orientation="vertical">
      <button v-for="t in tools" :key="t.key" type="button" class="dock-btn"
        :class="{ active: activeKey === t.key }" :disabled="t.disabled" :title="t.label"
        :aria-pressed="activeKey === t.key" @click="toggle(t.key)">
        {{ t.short || t.label }}
      </button>
    </div>

    <!-- 抽屉：常驻挂载（v-show），切换工具时面板内部状态不丢 -->
    <aside ref="drawerRef" class="workspace-drawer" v-show="activeKey">
      <button type="button" class="drawer-close" title="收起面板" @click="activeKey = null">×</button>
      <div v-for="t in tools" :key="t.key" v-show="activeKey === t.key" class="dock-panel">
        <slot :name="`panel-${t.key}`" />
      </div>
    </aside>

    <slot name="bottom-right" />
    <slot name="bottom" />
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  // [{ key, label, short?, disabled? }]，short 为工具坞上的短标签（2~4 字）
  tools: { type: Array, required: true },
  // 抽屉宽度，默认 360px（多数面板自带 240~360px 的 min/max 宽度）
  drawerWidth: { type: Number, default: 360 }
})

// 互斥核心：只存一个 key，点第二个面板时第一个自动关闭
const activeKey = ref(null)
const toggle = (key) => {
  activeKey.value = activeKey.value === key ? null : key
}

// 面板组件自带的折叠态是各自内部状态，无法从外部直接改成展开；
// 首次打开某个工具时点一次它自己的标题行，把内容展开（之后标题行仍可手动折叠）
const drawerRef = ref(null)
const autoExpanded = new Set()
const expandActivePanel = async (key) => {
  await nextTick()
  if (!drawerRef.value || autoExpanded.has(key)) return
  const panel = Array.from(drawerRef.value.querySelectorAll('.dock-panel'))
    .find(p => p.getClientRects().length)
  const root = panel && panel.firstElementChild
  if (!root) return
  autoExpanded.add(key)
  if (root.classList.contains('collapsed')) root.querySelector('.info-title')?.click()
}
watch(activeKey, (k) => { if (k) expandActivePanel(k) })

// 当前工具被置为 disabled（例如结果面板没有数据）时，自动收起抽屉
watch(() => props.tools.map(t => t.disabled), () => {
  if (!activeKey.value) return
  const cur = props.tools.find(t => t.key === activeKey.value)
  if (!cur || cur.disabled) activeKey.value = null
})

// Esc 收起抽屉：地图页常用的轻量交互
const onKeydown = (e) => {
  if (e.key === 'Escape' && activeKey.value) activeKey.value = null
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

defineExpose({ close: () => { activeKey.value = null } })
</script>

<style scoped>
.workspace-shell {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

/* 舞台铺满，地图引擎容器仍按自身 100% 尺寸渲染，抽屉浮在上层不改变视口尺寸 */
.workspace-stage {
  position: absolute;
  inset: 0;
}

/* ---------- 右侧工具坞 ---------- */
.workspace-dock {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 950;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  border-radius: 14px;
  background: rgba(0, 32, 25, 0.8);
  border: 1px solid rgba(94, 206, 144, 0.24);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  user-select: none;
}

.dock-btn {
  width: 44px;
  height: 40px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: rgba(219, 246, 222, 0.8);
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  letter-spacing: 0.5px;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.dock-btn:hover:not(:disabled) {
  background: rgba(94, 206, 144, 0.18);
  color: var(--text-main);
}

.dock-btn.active {
  background: rgba(94, 206, 144, 0.92);
  color: #00281f;
  font-weight: 600;
}

.dock-btn:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}

/* ---------- 抽屉 ---------- */
.workspace-drawer {
  position: absolute;
  top: 12px;
  /* 避开右侧工具坞（right:12 + 58 宽）与 Cesium 自带右上角工具条 */
  right: 84px;
  width: v-bind('drawerWidth + "px"');
  max-height: calc(100% - 24px);
  z-index: 940;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 8px;
  border-radius: 14px;
  background: rgba(6, 20, 16, 0.55);
  border: 1px solid rgba(94, 206, 144, 0.18);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.drawer-close {
  position: sticky;
  top: 0;
  margin-left: auto;
  display: block;
  width: 24px;
  height: 24px;
  line-height: 1;
  border: 0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.12);
  color: var(--text-main);
  font-size: 16px;
  cursor: pointer;
  z-index: 2;
}

.drawer-close:hover {
  background: rgba(94, 206, 144, 0.25);
}

.dock-panel {
  width: 100%;
}
</style>