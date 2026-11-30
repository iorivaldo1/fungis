<template>
  <!-- 规划结果卡：显隐的 200ms 滑入滑出由组件内 Web Animations 复刻，父页只下拉起/收起的状态 -->
  <div id="routeResultSection" ref="sectionRef" class="route-result-section" style="display: none;">
    <!-- 路线显隐状态栏 -->
    <div class="route-status-bar">
      <label class="compact-toggle-item" title="显示或隐藏地图上的规划路径">
        <input type="checkbox" id="chkShowRoute" :checked="routeVisible" @change="$emit('route-visible-change', $event)">
        <span class="status-dot"></span>
        <span class="status-label">显示规划路径</span>
      </label>
    </div>

    <!-- HUD 仪表风格卡片 -->
    <div id="resultCard" class="result-card-compact">
      <div class="result-compact-header">
        <span class="res-status-tag" id="resStatus" :style="{ color: ui.statusColor }">{{ ui.statusText }}</span>
        <span class="res-nodes-text" id="rowNodes" :style="{ display: ui.singleVisible ? 'inline' : 'none' }">
          <span id="resNodes">{{ ui.nodesText }}</span>
        </span>
      </div>
      <div class="result-compact-body" id="rowDistance" :style="{ display: ui.singleVisible ? 'flex' : 'none' }">
        <div class="res-metric-item">
          <span class="metric-label">全线里程:</span>
          <span class="metric-val" id="resDistance">{{ ui.distanceText }}</span>
        </div>
        <div class="res-metric-action" id="rowNavAction" :style="{ display: ui.navActionVisible ? 'block' : 'none' }">
          <button type="button" id="btnOpenNavDrawer" class="btn-nav-compact" @click="$emit('open-nav')">
            <span>导航指引</span>
            <span class="arrow-ico">➔</span>
          </button>
        </div>
      </div>

      <!-- 多路线汇总与列表 -->
      <div id="multiRouteStats" :style="{ display: ui.multiVisible ? 'block' : 'none' }">
        <div class="multi-stat-summary">
          <span>规划路线: <b id="resMultiCount" style="color: #38bdf8;">{{ ui.multiRoutes.length }}</b> 条</span>
        </div>
        <div id="multiRouteList" class="multi-route-card-list">
          <div v-for="item in ui.multiRoutes" :key="item.idx" class="multi-route-card-item"
            :class="{ selected: ui.selectedIdx === item.idx }" @click="$emit('focus-route', item.idx)">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="point-tag-badge" :style="{ background: item.color }">{{ item.label }}</span>
              <span style="color:#e2e8f0;font-weight:600;">路线 {{ item.idx + 1 }}</span>
            </div>
            <span style="color:#38bdf8;font-weight:700;font-family:monospace;">{{ item.distText }} km</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'

const props = defineProps({
  ui: { type: Object, required: true },
  routeVisible: { type: Boolean, default: true }
})
defineEmits(['route-visible-change', 'open-nav', 'focus-route'])

const sectionRef = ref(null)
// null 表示尚未对齐：首帧只写 display、不播动画，避免面板一展开就滑一次
let lastVisible = null

// 等价于旧版 jQuery slideDown / slideUp(200)：先量高度再动画，结束后清掉临时内联样式
function slide(el, show) {
  if (typeof el.animate !== 'function') {
    el.style.display = show ? 'flex' : 'none'
    return
  }
  if (typeof el.getAnimations === 'function') {
    el.getAnimations().forEach((anim) => anim.cancel())
  }
  el.style.overflow = 'hidden'
  const height = el.scrollHeight
  const frames = show
    ? [{ height: '0px', opacity: 0 }, { height: `${height}px`, opacity: 1 }]
    : [{ height: `${height}px`, opacity: 1 }, { height: '0px', opacity: 0 }]
  if (show) el.style.display = 'flex'
  const anim = el.animate(frames, { duration: 200, easing: 'ease' })
  anim.finished.then(() => {
    el.style.height = ''
    el.style.overflow = ''
    if (!show) el.style.display = 'none'
  }).catch(() => {})
}

onMounted(() => {
  const el = sectionRef.value
  if (!el) return
  el.style.display = props.ui.visible ? 'flex' : 'none'
  lastVisible = props.ui.visible
})

watch(() => props.ui.visible, (visible) => {
  const el = sectionRef.value
  if (!el || lastVisible === null || lastVisible === visible) return
  slide(el, visible)
  lastVisible = visible
})
</script>
