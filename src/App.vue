<template>
  <div class="app-wrapper" :class="{ 'dark-theme': true }">
    <!-- 左侧导航（隐藏导航页：/hhgl 登录页、/mobile 移动端地图页） -->
    <nav v-if="!isHhglPage && !isSidebarHiddenPage" class="sidebar" :class="{ collapsed: isSidebarCollapsed }">
      <div class="sidebar-header" @click="toggleSidebar">
        <div class="logo">
          <IconLogo class="logo-icon" />
          <span class="logo-text">FunGIS MAP</span>
        </div>
        <IconChevronLeft class="collapse-icon" :class="{ rotated: isSidebarCollapsed }" width="18" height="18" />
      </div>
      <transition name="slide-fade">
        <div v-show="!isSidebarCollapsed" class="menu-items">

          <router-link to="/" class="menu-item" active-class="active">
            <IconHome />
            <span class="menu-text">首页</span>
          </router-link>

          <!-- 业务分组菜单：由 router/modules.config.js 单一数据源驱动 -->
          <div v-for="group in menuGroups" :key="group.key" class="menu-group" :class="{ expanded: expandedGroups[group.key] }">
            <div class="menu-item parent" @click="toggleGroup(group.key)"
              :class="{ active: route.meta.group === group.key }">
              <component :is="ICONS[group.icon]" />
              <span class="menu-text">{{ group.label }}</span>
              <IconArrow class="arrow-icon" :class="{ rotated: expandedGroups[group.key] }" width="16" height="16" />
            </div>
            <transition name="menu-slide">
              <div v-show="expandedGroups[group.key]" class="sub-menu">
                <template v-if="group.externalLinks">
                  <a v-for="link in group.externalLinks" :key="link.url" :href="link.url" target="_blank" class="menu-item sub">
                    <div class="sub-dot"></div>
                    <span class="menu-text">{{ link.title }}</span>
                  </a>
                </template>
                <template v-else>
                  <router-link v-for="item in group.items" :key="item.path" :to="item.path" class="menu-item sub" active-class="active">
                    <div class="sub-dot"></div>
                    <span class="menu-text">{{ item.title }}</span>
                  </router-link>
                </template>
              </div>
            </transition>
          </div>
        </div>
      </transition>

      <!-- 底部系统设置 -->
      <div class="sidebar-footer">
        <router-link to="/server-admin/login" class="menu-item gear-item" active-class="active" title="后台设置">
          <IconGear />
          <span class="menu-text" v-show="!isSidebarCollapsed">后台设置</span>
        </router-link>
      </div>
    </nav>

    <!-- 右侧主体 -->
    <main class="main-content" ref="mainContentRef">
      <!-- 视图区域 -->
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
import IconLogo from './components/icons/IconLogo.vue'
import IconChevronLeft from './components/icons/IconChevronLeft.vue'
import IconHome from './components/icons/IconHome.vue'
import IconArrow from './components/icons/IconArrow.vue'
import IconGear from './components/icons/IconGear.vue'
import { ICONS } from './components/icons/index.js'
import { MODULE_GROUPS, routes } from './router/modules.config.js'

const route = useRoute()
const router = useRouter()
const isHhglPage = computed(() => route.path.startsWith('/hhgl'))
// 通过路由 meta.hideSidebar 声明完全不展示左侧导航的页面（如移动端地图页）
const isSidebarHiddenPage = computed(() => !!route.meta.hideSidebar)

const mainContentRef = ref(null)
let resizeObserver = null
let transitionTimer = null
let isSidebarTransitioning = false
let onTransitionStart = null
let onTransitionEnd = null

// 统一调度视口重新计算事件，通知地图引擎（天地图、Leaflet、Cesium、Three.js、MapLibre 等）
const dispatchResize = () => {
  window.dispatchEvent(new Event('resize'))
}

// 侧边栏展开/收起过渡动画耗时 300ms，在动画期间加锁，屏蔽中间过程的频繁重绘；在动画结束时进行一次精准平稳的校准，避免过程与结束抖动
const notifySidebarTransition = () => {
  isSidebarTransitioning = true
  if (transitionTimer) clearTimeout(transitionTimer)
  transitionTimer = setTimeout(() => {
    isSidebarTransitioning = false
    dispatchResize()
  }, 320)
}

// 首页判断（包含根路径与别名 /gispros）
const isHomePage = (path) => path === '/' || path === '/gispros'
const isSidebarCollapsed = ref(!isHomePage(route.path))

// 监听路由变化：只有在首页才展开左侧导航栏，其它页面自动收起
watch(
  () => route.path,
  (newPath) => {
    isSidebarCollapsed.value = !isHomePage(newPath)
    notifySidebarTransition()
  },
  { immediate: true }
)

// 菜单分组与条目：由路由配置中心推导（path 为父子拼接后的完整路径）
const collectMenuItems = (routeList, parentPath = '') => {
  const items = []
  for (const r of routeList) {
    const fullPath = r.path.startsWith('/') ? r.path : `${parentPath}/${r.path}`
    if (r.children) items.push(...collectMenuItems(r.children, fullPath))
    else if (r.meta && r.meta.group) items.push({ path: fullPath, title: r.meta.title, group: r.meta.group, order: r.meta.menuOrder || 0 })
  }
  return items
}
const menuItems = collectMenuItems(routes)
const menuGroups = MODULE_GROUPS
  .filter(g => !g.hidden && g.key !== 'home')
  .map(g => ({ ...g, items: menuItems.filter(i => i.group === g.key).sort((a, b) => a.order - b.order) }))

// 各分组展开状态：导航到某分组页面时自动展开该分组
const expandedGroups = ref({})
watch(() => route.meta.group, (g) => { if (g) expandedGroups.value[g] = true }, { immediate: true })
const toggleGroup = (key) => {
  expandedGroups.value[key] = !expandedGroups.value[key]
}
const isReady = ref(false)

// 自动拉取 default 游客 Token（仅未登录时执行），失败不影响页面渲染
const initGuestToken = async () => {
  try {
    // 仅在当前未登录/无有效 Token 时才去自动拉取 default 游客 Token，避免覆盖 serverAdmin 等真实登录态
    if (!getToken()) {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/get_geo_pg/fungis_user/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: 'default',
          password: 'default'
        })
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
    console.error('Auto login failed:', error)
  } finally {
    isReady.value = true
  }
}

onMounted(async () => {
  // 等待首次路由解析完成：否则此时 route 仍为 START_LOCATION，meta 为空，会误触游客 Token 登录
  if (!router.currentRoute.value.matched.length) {
    await router.isReady()
  }

  // 移动端地图页不依赖后端鉴权，直接放行渲染，避免多一次网络往返阻塞地图首屏
  if (route.meta.skipAutoLogin) {
    isReady.value = true
  } else {
    await initGuestToken()
  }

  // 监听主体容器尺寸变化，自适应通知页面内所有地图和3D画布
  if (typeof ResizeObserver !== 'undefined' && mainContentRef.value) {
    let animFrame = null
    resizeObserver = new ResizeObserver(() => {
      // 侧边栏折叠/展开过渡动画进行期间，屏蔽高频尺寸变更派发，防止 WebGL 画布频繁清屏与重绘产生黑闪
      if (isSidebarTransitioning) return
      if (animFrame) cancelAnimationFrame(animFrame)
      animFrame = requestAnimationFrame(() => {
        dispatchResize()
      })
    })
    resizeObserver.observe(mainContentRef.value)

    // 双重保障：监听主内容区 CSS 过渡事件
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
  if (transitionTimer) {
    clearTimeout(transitionTimer)
    transitionTimer = null
  }
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (mainContentRef.value && onTransitionStart && onTransitionEnd) {
    mainContentRef.value.removeEventListener('transitionstart', onTransitionStart)
    mainContentRef.value.removeEventListener('transitionend', onTransitionEnd)
  }
})

const toggleSidebar = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
  notifySidebarTransition()
}

// 页面标题直接取路由配置中心的统一命名，不再维护 nameMap
const currentRouteName = computed(() => route.meta.title || route.name || '未知')


</script>

<style>
:root {
  --bg-dark: #00392E;
  --bg-grey: #004D40;
  --sidebar-width: 290px;
  --header-height: 50px;
  --text-main: #DBF6DE;
  --text-muted: #42B59A;
  --accent-color: #5ECE90;
  --border-color: #008E5E;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html,
body,
#app {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.app-wrapper {
  display: flex;
  width: 100%;
  height: 100%;
}

/* 侧边栏样式 */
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
  border-radius: 0;
  overflow: hidden;
  transition: all 0.3s ease;
  position: relative;
  transform: translateX(0);
  user-select: none;
}

.sidebar.collapsed {
  transform: translateX(calc(-1 * var(--sidebar-width) + 50px));
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.sidebar-header {
  color: var(--text-main);
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  padding: 0;
  background: rgba(0, 77, 64, 0.4);
  border-bottom: 1px solid rgba(219, 246, 222, 0.1);
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
  letter-spacing: 0.5px;
  cursor: pointer;
  user-select: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: background 0.3s ease;
  height: var(--header-height);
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
}

.logo img,
.logo .logo-icon {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}

.logo span {
  font-weight: 700;
  font-size: 18px;
  letter-spacing: 1px;
  color: var(--accent-color);
}

.menu-items {
  padding: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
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

.sidebar-footer {
  margin-top: auto;
  border-top: 1px solid rgba(219, 246, 222, 0.1);
  padding: 8px 0;
}

.gear-item {
  justify-content: flex-start;
}

.sidebar.collapsed .gear-item {
  justify-content: center;
  padding-left: 0;
  padding-right: 0;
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

/* 多级菜单样式 */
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

/* 子菜单过渡 */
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

/* 过渡动画 */
.slide-fade-enter-active {
  transition: all 0.3s ease;
}

.slide-fade-leave-active {
  transition: all 0.3s ease;
}

.slide-fade-enter-from {
  transform: translateY(-5px);
  opacity: 0;
}

.slide-fade-leave-to {
  transform: translateY(-5px);
  opacity: 0;
}

/* 主体内容样式 */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  transition: margin-left 0.3s ease;
  margin-left: 0;
}

.sidebar.collapsed~.main-content {
  margin-left: calc(-1 * var(--sidebar-width) + 50px);
}

.top-header {
  height: var(--header-height);
  background-color: var(--bg-grey);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  z-index: 1000;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.breadcrumb-item {
  cursor: pointer;
  color: var(--text-muted);
  transition: color 0.3s;
}

.breadcrumb-item:hover {
  color: var(--text-main);
}

.breadcrumb-item.active {
  color: var(--text-main);
  cursor: default;
}

.separator {
  color: var(--text-muted);
}

.user-info {
  font-size: 14px;
  color: var(--text-muted);
}

.router-view-container {
  flex: 1;
  overflow: auto;
  position: relative;
}
</style>
