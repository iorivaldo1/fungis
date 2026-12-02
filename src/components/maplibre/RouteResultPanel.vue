<template>
  <!-- 规划结果卡：显隐的 200ms 滑入滑出由组件内 Web Animations 复刻，父页只下拉起/收起的状态 -->
  <div id="routeResultSection" ref="sectionRef" class="route-result-section" style="display: none;">
    <!-- 路线显隐开关 + 拓扑节点区间（去除冗余装饰圆点） -->
    <div class="route-status-bar">
      <label class="compact-toggle-item" title="显示或隐藏地图上的规划路径">
        <input type="checkbox" id="chkShowRoute" class="route-toggle-native"
          :checked="routeVisible" @change="$emit('route-visible-change', $event)">
        <span class="route-toggle-box" aria-hidden="true">
          <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2"
            stroke-linecap="round" stroke-linejoin="round">
            <polyline points="2.2 6.2 4.8 8.8 9.8 3.2"></polyline>
          </svg>
        </span>
        <span class="status-label">显示规划路径</span>
      </label>
      <span class="res-nodes-text" id="rowNodes" :style="{ display: ui.singleVisible ? 'inline-flex' : 'none' }">
        <span class="nodes-prefix">节点</span>
        <span id="resNodes">{{ ui.nodesText }}</span>
      </span>
    </div>

    <!-- 精密遥测结果卡片 -->
    <div id="resultCard" class="result-card-compact">
      <div class="result-compact-header">
        <span class="res-status-tag" id="resStatus" :style="{ color: ui.statusColor }">{{ ui.statusText }}</span>
      </div>
      <div class="result-compact-body" id="rowDistance" :style="{ display: ui.singleVisible ? 'flex' : 'none' }">
        <div class="res-metric-item">
          <span class="metric-label">全线里程</span>
          <span class="metric-val" id="resDistance">{{ ui.distanceText }}</span>
        </div>
        <div class="res-metric-action" id="rowNavAction" :style="{ display: ui.navActionVisible ? 'block' : 'none' }">
          <button type="button" id="btnOpenNavDrawer" class="btn-nav-compact" @click="$emit('open-nav')">
            <span>导航指引</span>
            <svg class="arrow-ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12"></line>
              <polyline points="12 5 19 12 12 19"></polyline>
            </svg>
          </button>
        </div>
      </div>

      <!-- 多路线汇总与列表 -->
      <div id="multiRouteStats" class="multi-route-stats" :style="{ display: ui.multiVisible ? 'block' : 'none' }">
        <div class="multi-stat-summary">
          <span>规划路线</span>
          <span class="multi-stat-sep" aria-hidden="true">·</span>
          <b id="resMultiCount" class="multi-stat-count">{{ ui.multiRoutes.length }}</b> 条
        </div>
        <div id="multiRouteList" class="multi-route-card-list">
          <button v-for="item in ui.multiRoutes" :key="item.idx" type="button" class="multi-route-card-item"
            :class="{ selected: ui.selectedIdx === item.idx }" @click="$emit('focus-route', item.idx)">
            <span class="multi-route-left">
              <span class="point-tag-badge" :style="{ background: item.color }">{{ item.label }}</span>
              <span class="multi-route-name">路线 {{ item.idx + 1 }}</span>
            </span>
            <span class="multi-route-dist">{{ item.distText }} km</span>
          </button>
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
  const reducedMotion = typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (typeof el.animate !== 'function' || reducedMotion) {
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
  const anim = el.animate(frames, { duration: 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' })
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
