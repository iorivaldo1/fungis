import { RouterView } from 'vue-router'
import Home from '../views/Home.vue'
import MainPortalLayout from '../layouts/MainPortalLayout.vue'
// 首页主门户壳层静态导入保首屏，其余三套子壳层按需懒加载
const MobileLayout = () => import('../layouts/MobileLayout.vue')
const HhglLayout = () => import('../layouts/HhglLayout.vue')
const AdminLayout = () => import('../layouts/AdminLayout.vue')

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
  { key: 'home',          label: '首页', icon: 'home' },
  { key: 'map-workspace', label: '地图工作台', icon: 'location' },
  { key: 'routing-algo',  label: '路径与空间算法', icon: 'wrench' },
  { key: 'lab-3d',        label: '三维地形与图形学', icon: 'three' },
  { key: 'tools',         label: 'GIS 工具箱', icon: 'photo' },
  // Blog 侧栏呈现为外链区块（nginx 多页入口），内部 /blog/glsl 路由保留但不再上菜单
  { key: 'blog',          label: '外部知识库', icon: 'logo', externalLinks: [
    { title: '数据结构白板', url: 'https://excalidraw.fungis.site' },
    { title: 'GLSL 笔记', url: 'https://blog.fungis.site' }
  ] },
  { key: 'mobile',        label: '移动端地图', hidden: true },
  { key: 'hhgl',          label: '河湖管理系统', hidden: true },
  { key: 'server-admin',  label: '服务器监控后台', hidden: true }
]

// 主站门户（MainPortalLayout）下的全部页面：首页 + 26 个演示页 + /blog
// 子路由保留绝对路径 / 别名 / name，URL 与既有书签完全不变
const portalRoutes = [
  {
    path: '',
    name: 'Homev',
    component: Home,
    alias: '/gispros',
    meta: { group: 'home', title: '平台总览', icon: 'home' }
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
        meta: { group: 'map-workspace', title: 'Cesium 三维定位', icon: 'location', menuOrder: 4, preloadCesium: true,
          card: { tags: ['GPS信息', 'H5定位', '相机参数', '照片预览'], bg: "url('/images/locate.webp') center/cover no-repeat" } }
      },
      {
        path: 'shader',
        name: 'CesiumShader',
        component: () => import('../views/Cesium/ShaderMap.vue'),
        meta: { group: 'lab-3d', title: 'Cesium 着色器特效', icon: 'cesium', menuOrder: 2, preloadCesium: true,
          card: { tags: ['扩散圆环', '流动线条', '轨迹球体', '渐变几何'], bg: "url('/images/cesium_shader.webp') center/cover no-repeat" } }
      },
      {
        path: 'wmts-river',
        name: 'WMTS_River',
        component: () => import('../views/Cesium/WMTS_River.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（WMTS）', icon: 'cesium', menuOrder: 6, preloadCesium: true }
      },
      {
        path: 'shape-file-river',
        name: 'ShapeFileRiver',
        component: () => import('../views/Cesium/ShapeFileRiver.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（ShapeFile）', icon: 'cesium', menuOrder: 7, preloadCesium: true }
      },
      {
        path: 'db-river',
        name: 'DBRiver',
        component: () => import('../views/Cesium/DBRiver.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（数据库）', icon: 'cesium', menuOrder: 8, preloadCesium: true }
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
        meta: { group: 'map-workspace', title: '天地图二维定位', icon: 'location', menuOrder: 1 }
      },
      {
        path: 'wmts',
        name: 'RiverWMTS',
        component: () => import('../views/TianDiTu/RiverMap.vue'),
        meta: { group: 'lab-3d', title: '雅安河流（天地图 WMTS）', icon: 'river', menuOrder: 9,
          card: { tags: ['Geoserver', 'WMTS图层', '透明度调节', 'OSM河流'], bg: "url('/images/wmts_river.webp') center/cover no-repeat" } }
      },
      {
        path: 'download',
        name: 'DownloadWMTS',
        component: () => import('../views/TianDiTu/DownloadWMTS.vue'),
        meta: { group: 'tools', title: '在线瓦片框选下载', icon: 'photo', menuOrder: 1,
          card: { tags: ['框选下载', 'GeoTIFF/PNG', '多线程', '进度监控'], bg: "url('/images/tile_download.webp') center/cover no-repeat" } }
      },
      {
        path: 'database',
        name: 'DatabaseRiver',
        component: () => import('../views/TianDiTu/DatabaseRiver.vue'),
        meta: { group: 'lab-3d', title: '现切三维地形（数据库河流）', icon: 'three', menuOrder: 5 }
      },
      {
        path: 'river-route-calc',
        name: 'RiverRouteCalc',
        component: () => import('../views/TianDiTu/RiverRouteCalc.vue'),
        meta: { group: 'routing-algo', title: '水系溯源算路', icon: 'route', menuOrder: 6,
          card: { tags: ['天地图', '路径计算', '动态效果', '后端分析'], bg: "url('/images/river_route.webp') center/cover no-repeat", featured: true, badge: 'NEW' } }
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
        meta: { group: 'map-workspace', title: '百度二维定位', icon: 'location', menuOrder: 3 }
      },
      {
        // 统一命名为“百度坐标转换”（原首页/侧栏/nameMap 三处名称不一致）
        path: 'topic-map',
        name: 'BaiduTopicMap',
        component: () => import('../views/Baidu/CoordCal.vue'),
        meta: { group: 'tools', title: '百度坐标转换', icon: 'river', menuOrder: 2,
          card: { tags: ['BMap', 'bd09mc', '投影'], bg: "url('/images/baidu_screenshot.webp') center/cover no-repeat", featured: true, badge: 'NEW' } }
      },
      {
        path: 'tile-slice',
        name: 'BaiduTileSlice',
        component: () => import('../views/Baidu/TileSlice.vue'),
        meta: { group: 'tools', title: '百度坐标系切片', icon: 'river', menuOrder: 3,
          card: { tags: ['BMap', 'GeoServer WMTS', '栅格图层'], bg: "url('/images/baidu_coord_trans_raster.webp') center/cover no-repeat", featured: true, badge: 'NEW' } }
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
        meta: { group: 'lab-3d', title: '粒子流场模拟', icon: 'three', menuOrder: 3,
          card: { tags: ['GPGPU', '地形流动', '交互发射', 'Three.js'], bg: "url('/images/shader_partical.webp') center/cover no-repeat" } }
      },
      {
        path: 'fluid',
        name: 'FluidSimulation',
        component: () => import('../views/ThreeJS/FluidSimulation.vue'),
        meta: { group: 'lab-3d', title: '浅水方程流体模拟', icon: 'three', menuOrder: 4,
          card: { tags: ['浅水方程', '实时流体', 'GPGPU', '交互'], bg: "url('/images/shader_liquid.webp') center/cover no-repeat" } }
      },
      {
        path: 'river',
        name: 'RiverSimulation',
        component: () => import('../views/ThreeJS/RiverSimulation.vue'),
        meta: { group: 'lab-3d', title: '河流拟真模拟', icon: 'river', menuOrder: 10,
          card: { tags: ['GLSL', '河流', '拟真'], bg: "url('/images/river_simulation.webp') center/cover no-repeat", featured: true, badge: 'NEW' } }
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
        meta: { group: 'lab-3d', title: '现切三维地形（过渡版）', icon: 'three', menuOrder: 4 }
      },
      {
        path: 'terrainData',
        name: 'terrainData',
        component: () => import('../views/ThreeTianDiTu/terrainData.vue'),
        meta: { group: 'lab-3d', title: '现切三维地形沙盘', icon: 'three', menuOrder: 1,
          card: { tags: ['WCS地形', '天地图DOM', '高程查询', '河流桥梁'], bg: "url('/images/three_tdt.webp') center/cover no-repeat", featured: true, badge: '✦ 推荐' } }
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
        meta: { group: 'routing-algo', title: 'QIX 四叉树 KNN', icon: 'wrench', menuOrder: 2,
          card: { tags: ['QGIS QIX', '四叉树', 'KNN', '步进可视化'], bg: 'linear-gradient(135deg, #0b3d2e 0%, #14655a 100%)' } }
      },
      {
        path: 'sbn-kdtree',
        name: 'EsriSbnKDTree',
        component: () => import('../views/Algorithm/EsriSbnKDTree.vue'),
        alias: 'sbn-quadtree',
        meta: { group: 'routing-algo', title: 'SBN KD树 KNN', icon: 'wrench', menuOrder: 3,
          card: { tags: ['ESRI SBN', 'KD树', 'KNN', '步进可视化'], bg: 'linear-gradient(135deg, #0e4a3a 0%, #1a7a63 100%)' } }
      },
      {
        path: 'postgis-rtree',
        name: 'PostGisRTree',
        component: () => import('../views/Algorithm/PostGisRTree.vue'),
        meta: { group: 'routing-algo', title: 'GiST R树 KNN', icon: 'wrench', menuOrder: 4,
          card: { tags: ['PostGIS', 'GiST R树', 'KNN', '步进可视化'], bg: 'linear-gradient(135deg, #123c2c 0%, #20866a 100%)' } }
      },
      {
        path: 'astar-3d-route',
        name: 'AStar3DRoute',
        component: () => import('../views/Algorithm/AStar3DRoute.vue'),
        meta: { group: 'routing-algo', title: 'PGRB A* 立体算路', icon: 'route', menuOrder: 1,
          card: { tags: ['A*', '堆演进动画', '分步导航', '路网管理'], bg: 'linear-gradient(135deg, #00392e 0%, #2a9d6e 100%)', featured: true, badge: '✦ 推荐' } }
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
        meta: { group: 'map-workspace', title: 'Leaflet 二维定位', icon: 'leaflet', menuOrder: 2 }
      },
      {
        path: 'road-route-calc',
        name: 'LeafletRoadRouteCalc',
        component: () => import('../views/Leaflet/RoadRouteCalc.vue'),
        meta: { group: 'routing-algo', title: 'pgRouting 道路算路', icon: 'route', menuOrder: 5,
          card: { tags: ['pgRouting', '道路路网', 'SHP上传', '后端分析'], bg: 'linear-gradient(135deg, #123a2e 0%, #1f7a5c 100%)' } }
      }
    ]
  },
  {
    path: '/maplibre-gl',
    name: 'MapLibre_GL',
    component: () => import('../views/MapLibre_GL.vue'),
    alias: ['/maplibre', '/maplibregl'],
    meta: { group: 'map-workspace', title: '矢量切片与路网旗舰版', icon: 'route', menuOrder: 5,
      card: { tags: ['MapLibre GL', '矢量瓦片', '3D建筑', 'PGRB算路'], bg: 'linear-gradient(135deg, #004d40 0%, #5ece90 100%)', featured: true, badge: '✦ 旗舰' } }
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
        meta: { group: 'blog', title: 'GLSL 笔记', icon: 'logo',
          card: { tags: ['GLSL', '着色器', '笔记'], bg: 'linear-gradient(135deg, #2b2d42 0%, #4a4e69 100%)' } }
      }
    ]
  },
]

/**
 * 顶层路由：四套独立壳层（不再在 App.vue 里用 v-if 打补丁）
 *   /               MainPortalLayout   主站门户：侧栏 + 游客 Token
 *   /mobile         MobileLayout       移动端全屏地图（不阻塞、不鉴权）
 *   /hhgl/*         HhglLayout         河湖管理子系统（独立鉴权）
 *   /server-admin/* AdminLayout        运维监控后台（serverAdmin 角色）
 */
export const routes = [
  {
    path: '/',
    component: MainPortalLayout,
    children: portalRoutes
  },
  {
    path: '/mobile',
    component: MobileLayout,
    children: [
      {
        // 移动端专用页面：跳过游客 Token 自动登录，仅保留全屏地图
        // 三层机制之一：index.html 内联 UA 拦截 + 守卫兜底（见 router/index.js）+ 此处 meta
        path: '',
        alias: ['/m'],
        name: 'MobileMap',
        component: () => import('../views/Mobile/MapView.vue'),
        meta: { group: 'mobile', title: '移动端地图', hideSidebar: true, skipAutoLogin: true }
      }
    ]
  },
  {
    path: '/hhgl',
    component: HhglLayout,
    children: [
      {
        path: '',
        name: 'HhglLogin',
        component: () => import('../views/Hhgl/Login.vue'),
        meta: { group: 'hhgl', title: '河湖管理登录' }
      },
      {
        path: 'tdt',
        name: 'HhglTdt',
        component: () => import('../views/Hhgl/Tdt.vue'),
        meta: { group: 'hhgl', title: '河湖管理地图', requiresAuth: true }
      }
    ]
  },
  {
    path: '/server-admin',
    component: AdminLayout,
    redirect: '/server-admin/login',
    children: [
      {
        path: 'login',
        name: 'ServerAdminLogin',
        component: () => import('../views/ServerAdmin/Login.vue'),
        meta: { group: 'server-admin', title: '运维登录' }
      },
      {
        path: 'status',
        name: 'ServerAdminStatus',
        component: () => import('../views/ServerAdmin/Status.vue'),
        meta: { group: 'server-admin', title: '服务器监控', requiresAuth: true, requireRole: 'serverAdmin' }
      }
    ]
  }
]