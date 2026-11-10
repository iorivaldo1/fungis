import { createApp } from 'vue'
import { createRouter, createWebHistory, RouterView } from 'vue-router'
import App from './App.vue'
import Home from './views/Home.vue'
import { getToken } from './utils/request.js'
// 其余视图组件均采用懒加载，避免首屏打包体积过大

// 移动端 UA 判定：与 index.html 内联脚本保持一致
//   index.html 负责拦 URL 直访，这里兜住 SPA 内跳转与浏览器前进/后退
const IS_MOBILE_UA = (function () {
  const ua = navigator.userAgent || ''
  return /Android|iPhone|iPod|Windows Phone|BlackBerry|IEMobile|HarmonyOS|OpenHarmony|ArkWeb|Mobile/i.test(ua)
    || (/iPad|Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
})()

// 创建路由
const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'Homev',
      component: Home,
      alias: '/gispros'

    },
    {
      // 移动端专用页面：隐藏左侧导航、跳过游客 Token 自动登录，仅保留地图
      path: '/mobile',
      alias: ['/m'],
      name: 'MobileMap',
      component: () => import('./views/Mobile/MapView.vue'),
      meta: { hideSidebar: true, skipAutoLogin: true }
    },
    {
      path: '/hhgl',
      name: 'HhglLogin',
      component: () => import('./views/Hhgl/Login.vue')
    },
    {
      path: '/hhgl/tdt',
      name: 'HhglTdt',
      component: () => import('./views/Hhgl/Tdt.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/cesium',
      name: 'Cesium',
      component: RouterView,
      redirect: '/cesium/location',
      children: [
        {
          path: 'location',
          name: 'CesiumLocation',
          component: () => import('./views/Cesium/CesiumMap.vue')
        },
        {
          path: 'shader',
          name: 'CesiumShader',
          component: () => import('./views/Cesium/ShaderMap.vue')
        },
        {
          path: 'wmts-river',
          name: 'WMTS_River',
          component: () => import('./views/Cesium/WMTS_River.vue')
        },
        {
          path: 'shape-file-river',
          name: 'ShapeFileRiver',
          component: () => import('./views/Cesium/ShapeFileRiver.vue')
        },
        {
          path: 'db-river',
          name: 'DBRiver',
          component: () => import('./views/Cesium/DBRiver.vue')
        }
      ]
    },
    {
      path: '/tianditu',
      name: 'TianDiTU',
      component: RouterView,
      redirect: '/tianditu/location',
      children: [
        {
          path: 'location',
          name: 'TianDiTuLocation',
          component: () => import('./views/TianDiTu/LocationMap.vue')
        },
        {
          path: 'wmts',
          name: 'RiverWMTS',
          component: () => import('./views/TianDiTu/RiverMap.vue')
        },
        {
          path: 'download',
          name: 'DownloadWMTS',
          component: () => import('./views/TianDiTu/DownloadWMTS.vue')
        },
        {
          path: 'database',
          name: 'DatabaseRiver',
          component: () => import('./views/TianDiTu/DatabaseRiver.vue')
        },
        {
          path: 'river-route-calc',
          name: 'RiverRouteCalc',
          component: () => import('./views/TianDiTu/RiverRouteCalc.vue')
        }
      ]
    },
    {
      path: '/baidu',
      name: 'Baidu',
      component: RouterView,
      redirect: '/baidu/location',
      children: [
        {
          path: 'location',
          name: 'BaiduLocation',
          component: () => import('./views/Baidu/LocationMap.vue')
        },
        {
          path: 'topic-map',
          name: 'BaiduTopicMap',
          component: () => import('./views/Baidu/CoordCal.vue')
        },
        {
          path: 'tile-slice',
          name: 'BaiduTileSlice',
          component: () => import('./views/Baidu/TileSlice.vue')
        }
      ]
    },
    {
      path: '/three',
      name: 'Three',
      component: RouterView,
      redirect: '/three/particle1',
      children: [
        {
          path: 'particle1',
          name: 'ParticleSim1',
          component: () => import('./views/ThreeJS/ParticleSim1.vue')
        },
        {
          path: 'fluid',
          name: 'FluidSimulation',
          component: () => import('./views/ThreeJS/FluidSimulation.vue')
        },
        {
          path: 'river',
          name: 'RiverSimulation',
          component: () => import('./views/ThreeJS/RiverSimulation.vue')
        }
      ]
    },
    {
      path: '/three-tdt',
      name: 'ThreeTianDiTu',
      component: RouterView,
      redirect: '/three-tdt/live-scan',
      children: [
        {
          path: 'live-scan',
          name: 'LiveSlicedTerrain',
          component: () => import('./views/ThreeTianDiTu/LiveSlicedTerrain.vue')
        },
        {
          path: 'terrainData',
          name: 'terrainData',
          component: () => import('./views/ThreeTianDiTu/terrainData.vue')
        },

      ]
    },
    {
      path: '/algorithm',
      name: 'Algorithm',
      component: RouterView,
      redirect: '/algorithm/quadtree',
      children: [
        {
          path: 'quadtree',
          name: 'QuadTree',
          component: () => import('./views/Algorithm/QuadTree.vue')
        },
        {
          path: 'sbn-kdtree',
          name: 'EsriSbnKDTree',
          component: () => import('./views/Algorithm/EsriSbnKDTree.vue'),
          alias: 'sbn-quadtree'
        },
        {
          path: 'postgis-rtree',
          name: 'PostGisRTree',
          component: () => import('./views/Algorithm/PostGisRTree.vue')
        },
        // {
        //   path: 'astar-route-calc',
        //   name: 'AStarRouteCalc',
        //   component: () => import('./views/Algorithm/AStarRouteCalc.vue')
        // },
        // {
        //   path: 'astar-route',
        //   name: 'AStarRoute',
        //   component: () => import('./views/Algorithm/AStarRoute.vue')
        // },
        {
          path: 'astar-3d-route',
          name: 'AStar3DRoute',
          component: () => import('./views/Algorithm/AStar3DRoute.vue')
        },
        // {
        //   path: 'astar-route-calc',
        //   name: 'DijkstraRouteCalc',
        //   component: () => import('./views/Algorithm/DijkstraRouteCalc.vue')
        // }
      ]
    },
    {
      path: '/leaflet',
      name: 'Leaflet',
      component: RouterView,
      redirect: '/leaflet/location',
      children: [
        {
          path: 'location',
          name: 'LeafletLocation',
          component: () => import('./views/Leaflet/LocationMap.vue')
        },
        {
          path: 'road-route-calc',
          name: 'LeafletRoadRouteCalc',
          component: () => import('./views/Leaflet/RoadRouteCalc.vue')
        }
      ]
    },
    {
      path: '/maplibre-gl',
      name: 'MapLibre_GL',
      component: () => import('./views/MapLibre_GL.vue'),
      alias: ['/maplibre', '/maplibregl']
    },
    {
      path: '/blog',
      name: 'Blog',
      component: RouterView,
      redirect: '/blog/glsl',
      children: [
        {
          path: 'glsl',
          name: 'BlogGlsl',
          component: () => import('./views/Blog.vue')
        }
      ]
    },
    {
      path: '/server-admin/login',
      name: 'ServerAdminLogin',
      component: () => import('./views/ServerAdmin/Login.vue')
    },
    {
      path: '/server-admin/status',
      name: 'ServerAdminStatus',
      component: () => import('./views/ServerAdmin/Status.vue'),
      meta: { requiresAuth: true, requireRole: 'serverAdmin' }
    }
  ]
})

/**
 * 按需加载 Cesium 资源（仅在用户首次进入 /cesium/* 路由时触发）
 *
 * 采用 Promise 标志位防止重复加载：
 *   - 首次进入 /cesium/* → 动态注入 Cesium.js + widgets.css，等待加载完成后放行
 *   - 再次进入 /cesium/* → 已加载，直接放行
 *   - 进入其他路由     → 直接放行，完全不下载 Cesium 资源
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

  // 2. Cesium 按需加载
  if (to.path.startsWith('/cesium')) {
    try {
      await loadCesium()
    } catch (e) {
      console.error(e)
      // 加载失败时依然放行，让组件自己处理错误状态
    }
  }

  next()
})

const app = createApp(App)
app.use(router)
app.mount('#app')

