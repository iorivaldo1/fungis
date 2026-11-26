import { createRouter, createWebHistory } from 'vue-router'
import { routes } from './modules.config.js'
import { getToken } from '../utils/request.js'

// 移动端 UA 判定：与 index.html 内联脚本保持一致
//   index.html 负责拦 URL 直访，这里兜住 SPA 内跳转与浏览器前进/后退
const IS_MOBILE_UA = (function () {
  const ua = navigator.userAgent || ''
  return /Android|iPhone|iPod|Windows Phone|BlackBerry|IEMobile|HarmonyOS|OpenHarmony|ArkWeb|Mobile/i.test(ua)
    || (/iPad|Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
})()

// 创建路由（路由表单一数据源见 modules.config.js）
const router = createRouter({
  history: createWebHistory(),
  routes
})

/**
 * 按需加载 Cesium 资源（仅在进入声明了 meta.preloadCesium 的路由时触发）
 *
 * 采用 Promise 标志位防止重复加载：
 *   - 首次进入 Cesium 页面 → 动态注入 Cesium.js + widgets.css，等待加载完成后放行
 *   - 再次进入 Cesium 页面 → 已加载，直接放行
 *   - 进入其他路由         → 直接放行，完全不下载 Cesium 资源
 *
 * 触发条件按路由 meta 判断而非路径前缀，页面迁移到任意新路径（如 /lab3d/*）
 * 只要声明 meta.preloadCesium 即可正常注入，不会白屏。
 */
let cesiumLoadPromise = null

function loadCesium() {
  if (cesiumLoadPromise) return cesiumLoadPromise

  cesiumLoadPromise = new Promise((resolve, reject) => {
    // 注入 widgets.css（非阻塞）
    const cssLink = document.createElement('link')
    cssLink.rel = 'stylesheet'
    cssLink.href = '/cesium/Widgets/widgets.css'
    document.head.appendChild(cssLink)

    // 注入 Cesium.js（等 onload 完成后才 resolve）
    const script = document.createElement('script')
    script.src = '/cesium/Cesium.js'
    script.onload = () => resolve()
    script.onerror = (e) => {
      cesiumLoadPromise = null  // 失败时重置，允许重试
      reject(new Error('Cesium.js 加载失败: ' + e))
    }
    document.head.appendChild(script)
  })

  return cesiumLoadPromise
}

// 路由守卫：鉴权控制 & 按需加载 Cesium
router.beforeEach(async (to, from, next) => {
  // 0. 移动端专用页只允许移动端进入（URL 直访由 index.html 脚本先拦，这里兜住站内跳转与前进/后退）
  if ((to.path === '/mobile' || to.path === '/m') && !IS_MOBILE_UA && !to.query.desktop) {
    next({ path: '/', replace: true })
    return
  }

  // 1. 鉴权拦截检查
  if (to.meta.requiresAuth) {
    const token = getToken()
    if (!token) {
      // 没找到 token 或已过期/失效，踢回相应的登录页
      if (to.path.startsWith('/server-admin')) {
        return next('/server-admin/login')
      }
      return next('/hhgl')
    }

    // Role verification for server admin
    if (to.meta.requireRole === 'serverAdmin') {
      const authority = sessionStorage.getItem('authority')
      if (authority !== 'serverAdmin') {
        // 如果权限不足，给出提示并踢回登录页
        alert('权限不足，需要 serverAdmin 角色')
        return next('/server-admin/login')
      }
    }
  }

  // 2. Cesium 按需加载：按 meta.preloadCesium 判断（含父级路由声明），与路径解耦
  if (to.matched.some(record => record.meta && record.meta.preloadCesium)) {
    try {
      await loadCesium()
    } catch (e) {
      console.error(e)
      // 加载失败时依然放行，让组件自己处理错误状态
    }
  }

  next()
})

export default router