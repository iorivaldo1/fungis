<template>
  <!-- 通用 Tab 壳：只做路由聚合与懒加载，不改动被包页面的内部实现 -->
  <div class="tab-shell">
    <div class="tab-bar" role="tablist">
      <span v-if="barTitle" class="tab-bar-title">{{ barTitle }}</span>
      <button v-for="t in resolvedTabs" :key="t.key" type="button" role="tab" class="tab-btn"
        :class="{ active: t.key === activeKey }" :aria-selected="t.key === activeKey"
        :title="t.description || t.label" @click="switchTo(t.key)">
        {{ t.label }}
      </button>
    </div>

    <div class="tab-body">
      <!-- keep-alive 由各业务壳层决定：2D 地图/算法页保留切页状态；3D 视图器（Cesium/Three）关闭缓存，避免多实例同时占用显存 -->
      <KeepAlive v-if="keepAlive" :max="resolvedTabs.length">
        <component :is="activeTab.component" :key="activeKey" />
      </KeepAlive>
      <component v-else :is="activeTab.component" :key="activeKey" />
    </div>
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps({
  // [{ key, label, description?, component: () => import(...) }]
  tabs: { type: Array, required: true },
  keepAlive: { type: Boolean, default: true },
  barTitle: { type: String, default: '' }
})

const route = useRoute()
const router = useRouter()

// tabs[].component 约定传入懒加载函数（() => import('...')）。
// 若直接把裸函数交给 <component :is>，Vue 会当成函数式组件立即调用，
// 于是渲染出 "[object Promise]" —— 这里统一用 defineAsyncComponent 包一层，
// 且只在 setup 时包一次（不能放 computed，否则每次渲染都重建组件导致 keep-alive 失效）。
const isLazyLoader = (c) => typeof c === 'function' && !c.render && !c.setup && !c.__vccOpts
const resolvedTabs = props.tabs.map(t => ({
  ...t,
  component: isLazyLoader(t.component) ? defineAsyncComponent(t.component) : t.component
}))

// 当前 Tab 由 URL ?tab=xxx 决定：可分享、可后退，非法值回落到第一个 Tab
const activeKey = computed(() => {
  const q = route.query.tab
  return resolvedTabs.some(t => t.key === q) ? q : resolvedTabs[0].key
})
const activeTab = computed(() => resolvedTabs.find(t => t.key === activeKey.value) || resolvedTabs[0])

// replace 而非 push：切换数据源不产生历史栈堆积，旧路由 redirect 进来时也只留一条记录
const switchTo = (key) => {
  if (key === activeKey.value) return
  router.replace({ query: { ...route.query, tab: key } })
}
</script>

<style scoped>
.tab-shell {
  position: relative;
  width: 100%;
  height: 100%;
}

/* 悬浮胶囊：不占布局高度，避免改变地图视口尺寸触发引擎重绘 */
.tab-bar {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2100;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(0, 32, 25, 0.82);
  border: 1px solid rgba(94, 206, 144, 0.28);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  user-select: none;
  max-width: calc(100% - 32px);
  overflow-x: auto;
}

.tab-bar-title {
  padding: 0 8px 0 10px;
  font-size: 12px;
  color: rgba(219, 246, 222, 0.6);
  white-space: nowrap;
}

.tab-btn {
  border: 0;
  background: transparent;
  color: rgba(219, 246, 222, 0.78);
  font-size: 12.5px;
  font-weight: 500;
  font-family: inherit;
  padding: 6px 14px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.tab-btn:hover {
  background: rgba(94, 206, 144, 0.18);
  color: var(--text-main);
}

.tab-btn.active {
  background: rgba(94, 206, 144, 0.92);
  color: #00281f;
  font-weight: 600;
}

.tab-body {
  position: absolute;
  inset: 0;
}
</style>