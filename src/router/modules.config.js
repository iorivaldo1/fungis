import { RouterView } from 'vue-router'
import Home from '../views/Home.vue'
// 首页保持静态导入保首屏，其余视图均懒加载

/**
 * 路由配置中心（单一数据源）
 *
 * 第一阶段第一步：从 main.js 抽离全部 32 条叶子路由，路径 / name / alias / redirect
 * 与重构前完全一致（旧 URL 与书签不受影响），仅新增三类元数据：
 *   - meta.group          业务分组 key（后续驱动侧边栏与首页分类卡片）
 *   - meta.title          全站统一的功能名称（消灭“一页三名”）
 *   - meta.preloadCesium  依赖 Cesium.js 的页面声明此标记，守卫按 meta 按需注入，
 *                         与路径前缀解耦（后续迁到 /lab3d/* 不会白屏）
 *
 * 路由构成：首页 + 26 个演示页 + /mobile + /hhgl×2 + /server-admin×2 = 32
 */

// 业务分组定义（顺序即未来侧边栏 / 首页 Tab 的展示顺序）
export const MODULE_GROUPS = [
  { key: 'home',          label: '首页' },
  { key: 'map-workspace', label: '地图工作台' },
  { key: 'routing-algo',  label: '路径与空间算法' },
  { key: 'lab-3d',        label: '三维地形与图形学' },
  { key: 'tools',         label: 'GIS 工具箱' },
  { key: 'blog',          label: '外部知识库' },
  { key: 'mobile',        label: '移动端地图', hidden: true },
  { key: 'hhgl',          label: '河湖管理系统', hidden: true },
  { key: 'server-admin',  label: '服务器监控后台', hidden: true }
]

export const routes = [
  {
    path: '/',
    name: 'Homev',
    component: Home,
    alias: '/gispros',
    meta: { group: 'home', title: '平台总览' }
  },
  {
    // 移动端专用页面：隐藏左侧导航、跳过游客 Token 自动登录，仅保留地图
    // 三层机制之一：index.html 内联 UA 拦截 + 守卫兜底（见 router/index.js）+ 此处 meta
    path: '/mobile',
    alias: ['/m'],
    name: 'MobileMap',
    component: () => import('../views/Mobile/MapView.vue'),
    meta: { group: 'mobile', title: '移动端地图', hideSidebar: true, skipAutoLogin: true }
  },
  {
    path: '/hhgl',
    name: 'HhglLogin',
    component: () => import('../views/Hhgl/Login.vue'),
    meta: { group: 'hhgl', title: '河湖管理登录' }
  },
  {
    path: '/hhgl/tdt',
    name: 'HhglTdt',
    component: () => import('../views/Hhgl/Tdt.vue'),
    meta: { group: 'hhgl', title: '河湖管理地图', requiresAuth: true }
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
        component: () => import('../views/Cesium/CesiumMap.vue'),
        meta: { group: 'map-workspace', title: 'Cesium 三维定位', preloadCesium: true }
      },
      {
        path: 'shader',
        name: 'CesiumShader',
        component: () => import('../views/Cesium/ShaderMap.vue'),
        meta: { group: 'lab-3d', title: 'Cesium 着色器特效', preloadCesium: true }
      },
      {
        path: 'wmts-river',
        name: 'WMTS_River',
        component: () => import('../views/Cesium/WMTS_River.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（WMTS）', preloadCesium: true }
      },
      {
        path: 'shape-file-river',
        name: 'ShapeFileRiver',
        component: () => import('../views/Cesium/ShapeFileRiver.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（ShapeFile）', preloadCesium: true }
      },
      {
        path: 'db-river',
        name: 'DBRiver',
        component: () => import('../views/Cesium/DBRiver.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（数据库）', preloadCesium: true }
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
        component: () => import('../views/TianDiTu/LocationMap.vue'),
        meta: { group: 'map-workspace', title: '天地图二维定位' }
      },
      {
        path: 'wmts',
        name: 'RiverWMTS',
        component: () => import('../views/TianDiTu/RiverMap.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（天地图 WMTS）' }
      },
      {
        path: 'download',
        name: 'DownloadWMTS',
        component: () => import('../views/TianDiTu/DownloadWMTS.vue'),
        meta: { group: 'tools', title: '在线瓦片框选下载' }
      },
      {
        path: 'database',
        name: 'DatabaseRiver',
        component: () => import('../views/TianDiTu/DatabaseRiver.vue'),
        meta: { group: 'lab-3d', title: '现切三维地形（数据库河流）' }
      },
      {
        path: 'river-route-calc',
        name: 'RiverRouteCalc',
        component: () => import('../views/TianDiTu/RiverRouteCalc.vue'),
        meta: { group: 'routing-algo', title: '水系溯源算路' }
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
        component: () => import('../views/Baidu/LocationMap.vue'),
        meta: { group: 'map-workspace', title: '百度二维定位' }
      },
      {
        // 统一命名为“百度坐标转换”（原首页/侧栏/nameMap 三处名称不一致）
        path: 'topic-map',
        name: 'BaiduTopicMap',
        component: () => import('../views/Baidu/CoordCal.vue'),
        meta: { group: 'tools', title: '百度坐标转换' }
      },
      {
        path: 'tile-slice',
        name: 'BaiduTileSlice',
        component: () => import('../views/Baidu/TileSlice.vue'),
        meta: { group: 'tools', title: '百度坐标系切片' }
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
        component: () => import('../views/ThreeJS/ParticleSim1.vue'),
        meta: { group: 'lab-3d', title: '粒子流场模拟' }
      },
      {
        path: 'fluid',
        name: 'FluidSimulation',
        component: () => import('../views/ThreeJS/FluidSimulation.vue'),
        meta: { group: 'lab-3d', title: '浅水方程流体模拟' }
      },
      {
        path: 'river',
        name: 'RiverSimulation',
        component: () => import('../views/ThreeJS/RiverSimulation.vue'),
        meta: { group: 'lab-3d', title: '河流拟真模拟' }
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
        component: () => import('../views/ThreeTianDiTu/LiveSlicedTerrain.vue'),
        meta: { group: 'lab-3d', title: '现切三维地形（过渡版）' }
      },
      {
        path: 'terrainData',
        name: 'terrainData',
        component: () => import('../views/ThreeTianDiTu/terrainData.vue'),
        meta: { group: 'lab-3d', title: '现切三维地形沙盘' }
      }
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
        component: () => import('../views/Algorithm/QuadTree.vue'),
        meta: { group: 'routing-algo', title: 'QIX 四叉树 KNN' }
      },
      {
        path: 'sbn-kdtree',
        name: 'EsriSbnKDTree',
        component: () => import('../views/Algorithm/EsriSbnKDTree.vue'),
        alias: 'sbn-quadtree',
        meta: { group: 'routing-algo', title: 'SBN KD树 KNN' }
      },
      {
        path: 'postgis-rtree',
        name: 'PostGisRTree',
        component: () => import('../views/Algorithm/PostGisRTree.vue'),
        meta: { group: 'routing-algo', title: 'GiST R树 KNN' }
      },
      {
        path: 'astar-3d-route',
        name: 'AStar3DRoute',
        component: () => import('../views/Algorithm/AStar3DRoute.vue'),
        meta: { group: 'routing-algo', title: 'PGRB A* 立体算路' }
      }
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
        component: () => import('../views/Leaflet/LocationMap.vue'),
        meta: { group: 'map-workspace', title: 'Leaflet 二维定位' }
      },
      {
        path: 'road-route-calc',
        name: 'LeafletRoadRouteCalc',
        component: () => import('../views/Leaflet/RoadRouteCalc.vue'),
        meta: { group: 'routing-algo', title: 'pgRouting 道路算路' }
      }
    ]
  },
  {
    path: '/maplibre-gl',
    name: 'MapLibre_GL',
    component: () => import('../views/MapLibre_GL.vue'),
    alias: ['/maplibre', '/maplibregl'],
    meta: { group: 'map-workspace', title: '矢量切片与路网旗舰版' }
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
        component: () => import('../views/Blog.vue'),
        meta: { group: 'blog', title: 'GLSL 笔记' }
      }
    ]
  },
  {
    path: '/server-admin/login',
    name: 'ServerAdminLogin',
    component: () => import('../views/ServerAdmin/Login.vue'),
    meta: { group: 'server-admin', title: '运维登录' }
  },
  {
    path: '/server-admin/status',
    name: 'ServerAdminStatus',
    component: () => import('../views/ServerAdmin/Status.vue'),
    meta: { group: 'server-admin', title: '服务器监控', requiresAuth: true, requireRole: 'serverAdmin' }
  }
]