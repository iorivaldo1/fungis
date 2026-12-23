<template>
  <div class="portal-layout">
    <!-- 左侧导航：展开态显示完整菜单；收起态为 56px 图标轨道（Rail），悬停整体滑出预览 -->
    <nav
      class="sidebar"
      :class="{ rail: isRail, peek: isRail && isPeek }"
      @mouseenter="onRailEnter"
      @mouseleave="onRailLeave"
    >
      <div class="sidebar-header" @click="toggleSidebar">
        <div class="logo">
          <IconLogo class="logo-icon" />
          <span class="logo-text" v-show="!isCompact">FunGIS MAP</span>
        </div>
        <IconChevronLeft class="collapse-icon" :class="{ rotated: isRail }" width="18" height="18" />
      </div>

      <div class="menu-items">
        <router-link
          to="/"
          class="menu-item"
          active-class="active"
          exact-active-class="active"
          @mouseenter="showTooltip($event, '首页')"
          @mouseleave="hideTooltip"
        >
          <IconHome />
          <span class="menu-text" v-show="!isCompact">首页</span>
        </router-link>

        <!-- 业务分组菜单：由 router/modules.config.js 单一数据源驱动 -->
        <div
          v-for="group in menuGroups"
          :key="group.key"
          class="menu-group"
          :class="{ expanded: expandedGroups[group.key] }"
        >
          <div
            class="menu-item parent"
            :class="{ active: route.meta.group === group.key }"
            @click="onGroupClick(group.key)"
            @mouseenter="showTooltip($event, group.label)"
            @mouseleave="hideTooltip"
          >
            <component :is="ICONS[group.icon]" />
            <span class="menu-text" v-show="!isCompact">{{ group.label }}</span>
            <IconArrow
              v-show="!isCompact"
              class="arrow-icon"
              :class="{ rotated: expandedGroups[group.key] }"
              width="16"
              height="16"
            />
          </div>
          <transition name="menu-slide">
            <div v-show="subVisible(group.key)" class="sub-menu">
              <template v-if="group.externalLinks">
                <a
                  v-for="link in group.externalLinks"
                  :key="link.url"
                  :href="link.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="menu-item sub"
                >
                  <div class="sub-dot"></div>
                  <span class="menu-text">{{ link.title }}</span>
                </a>
              </template>
              <template v-else>
                <router-link
                  v-for="item in group.items"
                  :key="item.path"
                  :to="item.path"
                  class="menu-item sub"
                  active-class="active"
                >
                  <div class="sub-dot"></div>
                  <span class="menu-text">{{ item.title }}</span>
                </router-link>
              </template>
            </div>
          </transition>
        </div>
      </div>

      <!-- 底部设置：默认关闭的飘雪彩蛋开关 + 后台设置 -->
      <div class="sidebar-footer">
        <button
          type="button"
          class="menu-item footer-toggle"
          :class="{ 'is-enabled': snowEnabled }"
          :aria-pressed="snowEnabled"
          @click="toggleSnowEnabled"
          @mouseenter="showTooltip($event, snowEnabled ? '关闭飘雪彩蛋' : '开启飘雪彩蛋')"
          @mouseleave="hideTooltip"
        >
          <svg class="snow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="12" y1="2" x2="12" y2="22" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            <line x1="19.07" y1="4.93" x2="4.93" y2="19.07" />
          </svg>
          <span class="menu-text" v-show="!isCompact">飘雪氛围</span>
          <span v-show="!isCompact" class="mini-switch" :class="{ on: snowEnabled }" aria-hidden="true">
            <span class="mini-switch-knob"></span>
          </span>
        </button>

        <router-link
          to="/server-admin/login"
          class="menu-item gear-item"
          active-class="active"
          @mouseenter="showTooltip($event, '后台设置')"
          @mouseleave="hideTooltip"
        >
          <IconGear />
          <span class="menu-text" v-show="!isCompact">后台设置</span>
        </router-link>
      </div>
    </nav>

    <!-- 收起态暗色悬停 Tooltip -->
    <div
      v-if="tooltip.visible && isCompact"
      class="rail-tooltip"
      :style="{ top: `${tooltip.y}px` }"
      role="tooltip"
    >
      {{ tooltip.text }}
    </div>

    <!-- 右侧主体 -->
    <main class="main-content" ref="mainContentRef">
      <div class="router-view-container" v-if="isReady">
        <router-view />
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import IconLogo from '../components/icons/IconLogo.vue'
import IconChevronLeft from '../components/icons/IconChevronLeft.vue'
import IconHome from '../components/icons/IconHome.vue'
import IconArrow from '../components/icons/IconArrow.vue'
import IconGear from '../components/icons/IconGear.vue'
import { ICONS } from '../components/icons/index.js'
import { MODULE_GROUPS, routes } from '../router/modules.config.js'
import { isFeatureEnabled, getMobileEntryVisible } from '@/utils/mapConfig.js'
import { snowEnabled, toggleSnowEnabled } from '@/composables/usePortalPrefs.js'

const route = useRoute()
const router = useRouter()

const mainContentRef = ref(null)
const isReady = ref(false)

// ---------- 菜单数据：由路由配置中心推导 ----------
const collectMenuItems = (routeList, parentPath = '') => {
  const items = []
  for (const r of routeList) {
    const fullPath = r.path.startsWith('/') ? r.path : `${parentPath}/${r.path}`
    if (r.children) items.push(...collectMenuItems(r.children, fullPath))
    else if (r.meta && r.meta.group) {
      items.push({
        path: fullPath,
        title: r.meta.title,
        group: r.meta.group,
        order: r.meta.menuOrder || 0,
        featureFlag: r.meta.featureFlag || null
      })
    }
  }
  return items
}
const menuItems = collectMenuItems(routes)
const menuGroups = computed(() =>
  MODULE_GROUPS
    .filter(g => !g.hidden && g.key !== 'home')
    .map(g => ({
      ...g,
      items: menuItems
        .filter(i => i.group === g.key && isFeatureEnabled(i.featureFlag))
        .sort((a, b) => a.order - b.order)
    }))
)

// 各分组展开状态
const expandedGroups = ref({})
watch(() => route.meta.group, (g) => { if (g) expandedGroups.value[g] = true }, { immediate: true })

// ---------- 侧边栏收起：56px Icon Rail ----------
const isRail = ref(true)
const isPeek = ref(false)
let peekTimer = null

const subVisible = (key) => expandedGroups.value[key] && (!isRail.value || isPeek.value)
const isCompact = computed(() => isRail.value && !isPeek.value)

const tooltip = reactive({ visible: false, text: '', y: 0 })
const showTooltip = (event, text) => {
  if (!isCompact.value || !event?.currentTarget) return
  const rect = event.currentTarget.getBoundingClientRect()
  tooltip.text = text
  tooltip.y = rect.top + rect.height / 2
  tooltip.visible = true
}
const hideTooltip = () => {
  tooltip.visible = false
}

const onGroupClick = (key) => {
  if (isRail.value && !isPeek.value) {
    isPeek.value = true
    hideTooltip()
    return
  }
  expandedGroups.value[key] = !expandedGroups.value[key]
}

const onRailEnter = () => {
  if (!isRail.value) return
  if (peekTimer) clearTimeout(peekTimer)
  peekTimer = setTimeout(() => {
    isPeek.value = true
    hideTooltip()
  }, 140)
}
const onRailLeave = () => {
  hideTooltip()
  if (!isRail.value) return
  if (peekTimer) clearTimeout(peekTimer)
  peekTimer = setTimeout(() => { isPeek.value = false }, 180)
}

// 过渡期间屏蔽中间态频繁 resize
let transitionTimer = null
let isSidebarTransitioning = false
const dispatchResize = () => window.dispatchEvent(new Event('resize'))
const notifySidebarTransition = () => {
  isSidebarTransitioning = true
  if (transitionTimer) clearTimeout(transitionTimer)
  transitionTimer = setTimeout(() => {
    isSidebarTransitioning = false
    dispatchResize()
  }, 320)
}

watch(
  () => route.path,
  () => {
    isRail.value = true
    isPeek.value = false
    hideTooltip()
    notifySidebarTransition()
  }
)

const toggleSidebar = () => {
  isRail.value = !isRail.value
  isPeek.value = false
  hideTooltip()
  notifySidebarTransition()
}

// ---------- 主内容尺寸变化 → 通知地图/3D 画布自适应 ----------
let resizeObserver = null
let animFrame = null
let onTransitionStart = null
let onTransitionEnd = null

onMounted(async () => {
  getMobileEntryVisible().catch(() => {})
  if (!router.currentRoute.value.matched.length) {
    await router.isReady()
  }
  isReady.value = true

  if (typeof ResizeObserver !== 'undefined' && mainContentRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (isSidebarTransitioning) return
      if (animFrame) cancelAnimationFrame(animFrame)
      animFrame = requestAnimationFrame(() => dispatchResize())
    })
    resizeObserver.observe(mainContentRef.value)

    onTransitionStart = (e) => {
      if (e.target === mainContentRef.value && (e.propertyName === 'margin-left' || e.propertyName === 'width')) {
        isSidebarTransitioning = true
      }
    }
    onTransitionEnd = (e) => {
      if (e.target === mainContentRef.value && (e.propertyName === 'margin-left' || e.propertyName === 'width')) {
        if (transitionTimer) clearTimeout(transitionTimer)
        transitionTimer = setTimeout(() => {
          isSidebarTransitioning = false
          dispatchResize()
        }, 20)
      }
    }
    mainContentRef.value.addEventListener('transitionstart', onTransitionStart)
    mainContentRef.value.addEventListener('transitionend', onTransitionEnd)
  }
})

onUnmounted(() => {
  if (transitionTimer) { clearTimeout(transitionTimer); transitionTimer = null }
  if (peekTimer) { clearTimeout(peekTimer); peekTimer = null }
  if (animFrame) cancelAnimationFrame(animFrame)
  if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null }
  if (mainContentRef.value && onTransitionStart && onTransitionEnd) {
    mainContentRef.value.removeEventListener('transitionstart', onTransitionStart)
    mainContentRef.value.removeEventListener('transitionend', onTransitionEnd)
  }
})
</script>

<style scoped>
.portal-layout {
  display: flex;
  width: 100%;
  height: 100%;
  background: #060D0E;
}

/* ---------- 暗色玻璃态侧边栏 ---------- */
.sidebar {
  width: var(--sidebar-width);
  height: 100%;
  background: rgba(8, 16, 18, 0.85);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
  z-index: 1001;
  box-shadow: 4px 0 28px rgba(0, 0, 0, 0.45);
  overflow: hidden;
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), padding-left 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.28s ease;
  position: relative;
  transform: translateX(0);
  user-select: none;
}

.sidebar.rail {
  transform: translateX(calc(var(--sidebar-rail) - var(--sidebar-width)));
  box-shadow: none;
}

.sidebar.rail:not(.peek) {
  padding-left: calc(var(--sidebar-width) - var(--sidebar-rail));
}

.sidebar.rail.peek {
  transform: translateX(0);
  z-index: 1003;
  box-shadow: 12px 0 40px rgba(0, 0, 0, 0.65);
}

.sidebar-header {
  color: #F1F5F9;
  font-size: 15px;
  font-weight: 600;
  background: rgba(6, 13, 14, 0.55);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  letter-spacing: 0.4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: background-color 0.2s ease;
  height: var(--header-height);
  flex-shrink: 0;
}

.sidebar-header:hover {
  background: rgba(255, 255, 255, 0.04);
}

.collapse-icon {
  color: #64748B;
  transition: transform 0.28s ease, color 0.2s ease;
  flex-shrink: 0;
  margin-right: 12px;
}

.sidebar-header:hover .collapse-icon {
  color: #E2E8F0;
}

.collapse-icon.rotated {
  transform: rotate(180deg);
}

.logo {
  display: flex;
  align-items: center;
  padding: 0 18px;
  gap: 10px;
  flex: 1;
  min-width: 0;
}

.logo .logo-icon {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
}

.logo-text {
  font-weight: 600;
  font-size: 15px;
  letter-spacing: 0.06em;
  color: #F1F5F9;
  white-space: nowrap;
}

/* ---------- 菜单项 ---------- */
.menu-items {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.menu-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 10px 18px;
  margin: 0 8px;
  border-radius: 8px;
  color: #64748B;
  text-decoration: none;
  border: none;
  background: transparent;
  width: calc(100% - 16px);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
  gap: 12px;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  font-family: inherit;
}

.menu-item:hover {
  background-color: rgba(255, 255, 255, 0.05);
  color: #E2E8F0;
}

.menu-item:focus-visible {
  outline: 2px solid #10B981;
  outline-offset: -2px;
}

.menu-item svg {
  width: 19px;
  height: 19px;
  flex-shrink: 0;
}

.menu-item.active {
  background-color: rgba(16, 185, 129, 0.12);
  color: #10B981;
}

.menu-item.active::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 22px;
  border-radius: 0 3px 3px 0;
  background: #10B981;
  box-shadow: 0 0 10px rgba(16, 185, 129, 0.55);
}

.menu-group {
  display: flex;
  flex-direction: column;
}

.menu-item.parent {
  justify-content: space-between;
}

.arrow-icon {
  margin-left: auto;
  transition: transform 0.24s ease;
  opacity: 0.6;
}

.arrow-icon.rotated {
  transform: rotate(90deg);
}

.sub-menu {
  overflow: hidden;
  padding: 2px 0 4px;
}

.menu-item.sub {
  padding-left: 34px;
  padding-right: 12px;
  font-size: 12.5px;
  height: 36px;
  color: #94A3B8;
}

.menu-item.sub:hover {
  color: #F1F5F9;
}

.menu-item.sub.active {
  color: #6EE7B7;
  background-color: rgba(16, 185, 129, 0.1);
}

.menu-item.sub.active::before {
  height: 16px;
}

.menu-item.sub .menu-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sub-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background-color: currentColor;
  opacity: 0.45;
  margin-right: 6px;
  flex-shrink: 0;
}

.menu-item.sub.active .sub-dot {
  opacity: 1;
  background-color: #10B981;
}

/* ---------- 图标轨道（收起且未预览） ---------- */
.sidebar.rail:not(.peek) .menu-item {
  width: 40px;
  height: 40px;
  margin: 2px auto;
  justify-content: center;
  padding: 0;
  gap: 0;
}

.sidebar.rail:not(.peek) .menu-item.active::before {
  left: -8px;
  height: 20px;
}

.sidebar.rail:not(.peek) .menu-text,
.sidebar.rail:not(.peek) .arrow-icon,
.sidebar.rail:not(.peek) .logo-text,
.sidebar.rail:not(.peek) .collapse-icon,
.sidebar.rail:not(.peek) .mini-switch {
  display: none;
}

.sidebar.rail:not(.peek) .logo {
  padding: 0;
  justify-content: center;
}

.sidebar.rail:not(.peek) .sidebar-header {
  justify-content: center;
}

.sidebar.rail:not(.peek) .menu-item.parent {
  justify-content: center;
}

/* ---------- 底部区域：飘雪彩蛋开关 + 设置 ---------- */
.sidebar-footer {
  margin-top: auto;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding: 8px 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}

.footer-toggle.is-enabled {
  color: #6EE7B7;
}

.snow-icon {
  width: 18px;
  height: 18px;
}

.mini-switch {
  margin-left: auto;
  width: 30px;
  height: 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  padding: 2px;
  display: inline-flex;
  align-items: center;
  transition: background-color 0.2s ease;
  flex-shrink: 0;
}

.mini-switch.on {
  background: #10B981;
}

.mini-switch-knob {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #F1F5F9;
  transform: translateX(0);
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.mini-switch.on .mini-switch-knob {
  transform: translateX(14px);
}

/* ---------- 暗色 Tooltip ---------- */
.rail-tooltip {
  position: fixed;
  left: calc(var(--sidebar-rail) + 10px);
  transform: translateY(-50%);
  z-index: 1010;
  padding: 5px 10px;
  border-radius: 6px;
  background: rgba(15, 28, 30, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #F1F5F9;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
}

/* ---------- 主体内容 ---------- */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  transition: margin-left 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
  margin-left: 0;
}

.sidebar.rail ~ .main-content {
  margin-left: calc(var(--sidebar-rail) - var(--sidebar-width));
}

.router-view-container {
  flex: 1;
  overflow: auto;
  position: relative;
}

/* ---------- 过渡动画 ---------- */
.menu-slide-enter-active,
.menu-slide-leave-active {
  transition: max-height 0.26s ease-out, opacity 0.22s ease-out;
  max-height: 480px;
}

.menu-slide-enter-from,
.menu-slide-leave-to {
  max-height: 0;
  opacity: 0;
}
</style>