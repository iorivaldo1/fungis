<template>
  <div class="portal-layout">
    <!-- 左侧导航：展开态显示完整菜单；收起态为 56px 图标轨道（Rail），悬停整体滑出预览 -->
    <nav class="sidebar" :class="{ rail: isRail, peek: isRail && isPeek }" @mouseenter="onRailEnter"
      @mouseleave="onRailLeave">
      <div class="sidebar-header" @click="toggleSidebar">
        <div class="logo">
          <IconLogo class="logo-icon" />
          <span class="logo-text" v-show="!isCompact">FunGIS MAP</span>
        </div>
        <IconChevronLeft class="collapse-icon" :class="{ rotated: isRail }" width="18" height="18" />
      </div>

      <div class="menu-items">
        <router-link to="/" class="menu-item" active-class="active" exact-active-class="active" title="首页">
          <IconHome />
          <span class="menu-text" v-show="!isCompact">首页</span>
        </router-link>

        <!-- 业务分组菜单：由 router/modules.config.js 单一数据源驱动 -->
        <div v-for="group in menuGroups" :key="group.key" class="menu-group"
          :class="{ expanded: expandedGroups[group.key] }">
          <div class="menu-item parent" :class="{ active: route.meta.group === group.key }" :title="group.label"
            @click="onGroupClick(group.key)">
            <component :is="ICONS[group.icon]" />
            <span class="menu-text" v-show="!isCompact">{{ group.label }}</span>
            <IconArrow v-show="!isCompact" class="arrow-icon" :class="{ rotated: expandedGroups[group.key] }" width="16"
              height="16" />
          </div>
          <transition name="menu-slide">
            <div v-show="subVisible(group.key)" class="sub-menu">
              <template v-if="group.externalLinks">
                <a v-for="link in group.externalLinks" :key="link.url" :href="link.url" target="_blank"
                  class="menu-item sub">
                  <div class="sub-dot"></div>
                  <span class="menu-text">{{ link.title }}</span>
                </a>
              </template>
              <template v-else>
                <router-link v-for="item in group.items" :key="item.path" :to="item.path" class="menu-item sub"
                  active-class="active">
                  <div class="sub-dot"></div>
                  <span class="menu-text">{{ item.title }}</span>
                </router-link>
              </template>
            </div>
          </transition>
        </div>
      </div>

      <!-- 底部系统设置 -->
      <div class="sidebar-footer">
        <router-link to="/server-admin/login" class="menu-item gear-item" active-class="active" title="后台设置">
          <IconGear />
          <span class="menu-text" v-show="!isCompact">后台设置</span>
        </router-link>
      </div>
    </nav>

    <!-- 右侧主体 -->
    <main class="main-content" ref="mainContentRef">
      <!-- 游客 Token 就绪后再渲染视图，避免地图页在后端未就绪时反复闪烁 -->
      <div class="router-view-container" v-if="isReady">
        <router-view />
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { setToken, getToken } from '@/utils/request.js'
import IconLogo from '../components/icons/IconLogo.vue'
import IconChevronLeft from '../components/icons/IconChevronLeft.vue'
import IconHome from '../components/icons/IconHome.vue'
import IconArrow from '../components/icons/IconArrow.vue'
import IconGear from '../components/icons/IconGear.vue'
import { ICONS } from '../components/icons/index.js'
import { MODULE_GROUPS, routes } from '../router/modules.config.js'
import { isFeatureEnabled, getMobileEntryVisible } from '@/utils/mapConfig.js'

const route = useRoute()
const router = useRouter()

const mainContentRef = ref(null)
const isReady = ref(false)

// ---------- 菜单数据：由路由配置中心推导（path 为父子拼接后的完整路径） ----------
const collectMenuItems = (routeList, parentPath = '') => {
  const items = []
  for (const r of routeList) {
    const fullPath = r.path.startsWith('/') ? r.path : `${parentPath}/${r.path}`
    if (r.children) items.push(...collectMenuItems(r.children, fullPath))
    else if (r.meta && r.meta.group) items.push({ path: fullPath, title: r.meta.title, group: r.meta.group, order: r.meta.menuOrder || 0, featureFlag: r.meta.featureFlag || null })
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

// 各分组展开状态：导航到某分组页面时自动展开该分组
const expandedGroups = ref({})
watch(() => route.meta.group, (g) => { if (g) expandedGroups.value[g] = true }, { immediate: true })

// ---------- 侧边栏收起：56px Icon Rail ----------
const isHomePage = (path) => path === '/' || path === '/gispros'
const isRail = ref(!isHomePage(route.path))   // 非首页自动收起为图标轨道
const isPeek = ref(false)                     // 图标轨道悬停时滑出完整菜单预览（覆盖在内容之上，不改变地图尺寸）
let peekTimer = null

const subVisible = (key) => expandedGroups.value[key] && (!isRail.value || isPeek.value)
// 紧凑态：已收起且未悬停预览（此时只显示图标，文字与箭头隐藏）
const isCompact = computed(() => isRail.value && !isPeek.value)

const onGroupClick = (key) => {
  // 图标轨道未预览时，点击分组先把菜单滑出；已滑出则正常折叠/展开
  if (isRail.value && !isPeek.value) {
    isPeek.value = true
    return
  }
  expandedGroups.value[key] = !expandedGroups.value[key]
}

const onRailEnter = () => {
  if (!isRail.value) return
  if (peekTimer) clearTimeout(peekTimer)
  peekTimer = setTimeout(() => { isPeek.value = true }, 120)
}
const onRailLeave = () => {
  if (!isRail.value) return
  if (peekTimer) clearTimeout(peekTimer)
  peekTimer = setTimeout(() => { isPeek.value = false }, 180)
}

// 侧边栏展开/收起过渡动画耗时 300ms，在动画期间加锁，屏蔽中间过程的频繁重绘；
// 动画结束时做一次精准校准，避免 WebGL 画布在过渡中反复清屏产生黑闪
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

// 监听路由变化：仅首页保持完整菜单，其余页面收起为图标轨道
watch(
  () => route.path,
  (newPath) => {
    isRail.value = !isHomePage(newPath)
    isPeek.value = false
    notifySidebarTransition()
  }
)

const toggleSidebar = () => {
  isRail.value = !isRail.value
  isPeek.value = false
  notifySidebarTransition()
}

// ---------- 游客 Token：仅主站门户外壳挂载（移动端/河湖/运维后台不触发） ----------
const initGuestToken = async () => {
  try {
    // 仅在当前未登录/无有效 Token 时才去自动拉取 default 游客 Token，避免覆盖 serverAdmin 等真实登录态
    if (!getToken()) {
      const loginUrl = import.meta.env.DEV
        ? '/get_geo_pg/fungis_user/login'
        : `${import.meta.env.VITE_API_BASE_URL || ''}/get_geo_pg/fungis_user/login`
      const response = await fetch(loginUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'default', password: 'default' })
      })
      if (response.ok) {
        const data = await response.json()
        if (data.data && data.data.token) {
          setToken(data.data.token)
          console.log('自动获取 fungis_user 默认 Token 成功')
        }
      } else {
        console.warn(`自动获取默认 Token 失败: 后端服务未就绪或未启动 (HTTP ${response.status})`)
      }
    } else {
      console.log('检测到已有有效 Token，跳过默认 Token 自动获取')
    }
  } catch (error) {
    console.warn('自动获取默认 Token 跳过:', error?.message || error)
  } finally {
    isReady.value = true
  }
}

// ---------- 主内容尺寸变化 → 通知所有地图/3D 画布自适应 ----------
let resizeObserver = null
let animFrame = null
let onTransitionStart = null
let onTransitionEnd = null

onMounted(async () => {
  // 异步同步服务端静态配置中的功能开关（若本地已有配置则即时命中）
  getMobileEntryVisible().catch(() => {})

  // 必须等待首次路由解析完成：否则 meta 为空，直访 /mobile、/hhgl 时仍会误触发游客 Token 请求
  if (!router.currentRoute.value.matched.length) {
    await router.isReady()
  }
  if (route.meta.skipAutoLogin) isReady.value = true
  else await initGuestToken()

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
}

/* ---------- 侧边栏 ---------- */
.sidebar {
  width: var(--sidebar-width);
  height: 100%;
  background: linear-gradient(160deg,
      #002a20 0%,
      #004d3a 35%,
      #006b50 65%,
      #003d2e 100%);
  border-right: 1px solid rgba(94, 206, 144, 0.12);
  display: flex;
  flex-direction: column;
  z-index: 1001;
  box-shadow: 4px 0 24px rgba(0, 30, 20, 0.5);
  overflow: hidden;
  transition: transform 0.3s ease, padding-left 0.3s ease, box-shadow 0.3s ease;
  position: relative;
  transform: translateX(0);
  user-select: none;
}

/* 图标轨道：整体左移，仅保留 56px 图标列 */
.sidebar.rail {
  transform: translateX(calc(var(--sidebar-rail) - var(--sidebar-width)));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

/* 收起时把内容整体推进到右侧 56px 可视列内，否则图标会因 290px 居中而滑到视口外 */
.sidebar.rail:not(.peek) {
  padding-left: calc(var(--sidebar-width) - var(--sidebar-rail));
}

/* 悬停预览：整体滑回，覆盖在内容之上（不改变地图视口尺寸，避免重绘抖动） */
.sidebar.rail.peek {
  transform: translateX(0);
  z-index: 1003;
  box-shadow: 8px 0 32px rgba(0, 0, 0, 0.55);
}

.sidebar-header {
  color: var(--text-main);
  font-size: 16px;
  font-weight: 600;
  background: rgba(0, 77, 64, 0.4);
  border-bottom: 1px solid rgba(219, 246, 222, 0.1);
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  letter-spacing: 0.5px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: background 0.3s ease;
  height: var(--header-height);
  flex-shrink: 0;
}

.sidebar-header:hover {
  background: rgba(0, 77, 64, 0.6);
}

.collapse-icon {
  transition: transform 0.3s ease;
  flex-shrink: 0;
  margin-right: 12px;
}

.collapse-icon.rotated {
  transform: rotate(180deg);
}

.logo {
  display: flex;
  align-items: center;
  padding: 0 20px;
  gap: 10px;
  flex: 1;
  min-width: 0;
}

.logo .logo-icon {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}

.logo-text {
  font-weight: 700;
  font-size: 18px;
  letter-spacing: 1px;
  color: var(--accent-color);
  white-space: nowrap;
}

/* ---------- 菜单 ---------- */
.menu-items {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  color: rgba(255, 255, 255, 0.95);
  text-decoration: none;
  transition: background-color 0.2s ease;
  gap: 12px;
  font-size: 14px;
  font-weight: 500;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  line-height: 1.4;
  white-space: nowrap;
}

.menu-item:hover {
  background-color: rgba(94, 206, 144, 0.15);
  color: var(--text-main);
}

.menu-item svg {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

.menu-item.active {
  background-color: rgba(94, 206, 144, 0.2);
  color: var(--accent-color);
  border-left: 3px solid var(--accent-color);
}

.menu-group {
  display: flex;
  flex-direction: column;
}

.menu-item.parent {
  cursor: pointer;
  justify-content: space-between;
}

.arrow-icon {
  margin-left: auto;
  transition: transform 0.3s ease;
  opacity: 0.7;
}

.arrow-icon.rotated {
  transform: rotate(90deg);
}

.sub-menu {
  overflow: hidden;
  background-color: rgba(0, 57, 46, 0.5);
}

.menu-item.sub {
  padding-left: 36px;
  padding-right: 12px;
  font-size: 13px;
  height: 40px;
  white-space: nowrap;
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
  opacity: 0.5;
  margin-right: 8px;
}

.menu-item.sub.active .sub-dot {
  opacity: 1;
  box-shadow: 0 0 8px var(--accent-color);
}

/* ---------- 图标轨道（收起且未预览）：只留图标 ---------- */
.sidebar.rail:not(.peek) .menu-item {
  justify-content: center;
  padding-left: 0;
  padding-right: 0;
  gap: 0;
}

.sidebar.rail:not(.peek) .menu-text,
.sidebar.rail:not(.peek) .arrow-icon,
.sidebar.rail:not(.peek) .logo-text,
.sidebar.rail:not(.peek) .collapse-icon {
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

.sidebar.rail:not(.peek) .menu-item.active {
  border-left: none;
  box-shadow: inset 3px 0 0 var(--accent-color);
}

.sidebar-footer {
  margin-top: auto;
  border-top: 1px solid rgba(219, 246, 222, 0.1);
  padding: 8px 0;
  flex-shrink: 0;
}

/* ---------- 主体内容 ---------- */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  transition: margin-left 0.3s ease;
  margin-left: 0;
}

.sidebar.rail~.main-content {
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
  transition: all 0.3s ease-out;
  max-height: 480px;
}

.menu-slide-enter-from,
.menu-slide-leave-to {
  max-height: 0;
  opacity: 0;
}
</style>