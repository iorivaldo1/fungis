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

const CARD_UNIFIED_BG = 'linear-gradient(145deg, rgba(11, 33, 31, 0.92) 0%, rgba(8, 25, 31, 0.95) 58%, rgba(7, 21, 29, 0.98) 100%)'

// 业务分组定义（顺序即未来侧边栏 / 首页 Tab 的展示顺序）
export const MODULE_GROUPS = [
  { key: 'home',          label: '首页', icon: 'home' },
  { key: 'map-workspace', label: '地图工作台', icon: 'location' },
  { key: 'routing-algo',  label: '路径与空间算法', icon: 'wrench' },
  { key: 'lab-3d',        label: 'Cesium.js', icon: 'cesium' },
  { key: 'threejs',       label: 'Three.js', icon: 'three' },
  { key: 'tools',         label: 'GIS 工具箱', icon: 'photo' },
  // Blog 侧栏呈现为外链区块（nginx 多页入口），内部 /blog/glsl 路由保留但不再上菜单
  { key: 'blog',          label: '外部知识库', icon: 'logo', externalLinks: [
    {
      title: '数据结构白板',
      url: 'https://excalidraw.fungis.site',
      icon: 'logo',
      card: {
        tags: ['Excalidraw', '算法图解', '空间索引', '白板'],
        bg: CARD_UNIFIED_BG,
        bgIcon: '/images/brands/excalidraw.svg',
        bgIconStyle: { width: '82px', height: '82px' },
        badge: '外链'
      }
    },
    {
      title: 'GLSL 笔记',
      url: 'https://blog.fungis.site',
      icon: 'logo',
      card: {
        tags: ['GLSL', '着色器', 'WebGL', '笔记'],
        bg: CARD_UNIFIED_BG,
        bgIcon: '/images/brands/webgl.svg',
        bgIconStyle: { width: '116px', height: '54px' },
        badge: '外链'
      }
    }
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

  // ---------- 第二阶段：Tab 壳轻收口（旧页面原样懒加载，不改内部实现） ----------
  {
    path: '/algo/astar-route',
    name: 'AStar3DRoutePage',
    component: () => import('../views/Algorithm/AStar3DRoute.vue'),
    meta: { group: 'routing-algo', title: 'PGRB A* 分层算路', icon: 'route', menuOrder: 1,
      card: {
        tags: ['A*', 'Z层拓扑', '堆演进动画', '分步导航'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/pgrb.svg', style: { width: '50px', height: '50px' } },
          { src: '/images/brands/pgrouting.png', style: { width: '50px', height: '50px' } }
        ],
        featured: true,
        badge: '✦ 推荐'
      } }
  },
  {
    path: '/algo/pgrouting',
    name: 'PgRoutingRoadPage',
    component: () => import('../views/Leaflet/RoadRouteCalc.vue'),
    meta: { group: 'routing-algo', title: 'pgRouting 道路算路', icon: 'route', menuOrder: 2,
      card: {
        tags: ['pgRouting', '有向单行', 'WMTS切片', 'SHP上传'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/pgrouting.png', style: { width: '50px', height: '50px' } },
          { src: '/images/brands/geoserver.svg', style: { width: '46px', height: '46px' } }
        ]
      } }
  },
  {
    path: '/algo/river-route',
    name: 'RiverRouteCalcPage',
    component: () => import('../views/TianDiTu/RiverRouteCalc.vue'),
    meta: { group: 'routing-algo', title: '水系溯源算路', icon: 'river', menuOrder: 3,
      card: {
        tags: ['天地图', 'PostGIS', 'WFS溯源', '汇流分析'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          '/images/brands/tianditu.svg',
          '/images/brands/geoserver.svg',
          '/images/brands/postgis.svg'
        ]
      } }
  },
  {
    path: '/algo/spatial-index',
    name: 'SpatialIndexWorkspace',
    component: () => import('../views/routing-algo/SpatialIndexWorkspace.vue'),
    meta: { group: 'routing-algo', title: '空间索引 KNN 步进对比', icon: 'wrench', menuOrder: 4,
      card: {
        tags: ['QIX 四叉树', 'SBN KD 树', 'GiST R 树', '同页对比'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          '/images/brands/qgis.svg',
          '/images/brands/arcgis.svg',
          '/images/brands/postgresql.svg'
        ],
        featured: true,
        badge: 'NEW'
      } }
  },
  {
    path: '/lab3d/terrain',
    name: 'TerrainSandbox',
    component: () => import('../views/lab-3d/TerrainSandboxPage.vue'),
    meta: { group: 'threejs', title: '现切三维地形沙盘', icon: 'three', menuOrder: 2,
      card: {
        tags: ['WCS地形', '天地图DOM', '网格开关', '扩散查询'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/threejs.svg', style: { width: '48px', height: '48px' } },
          { src: '/images/brands/tianditu.svg', style: { width: '48px', height: '48px' } }
        ],
        featured: true,
        badge: '✦ 推荐'
      } }
  },
  {
    path: '/lab3d/simulation',
    name: 'SimulationStage',
    component: () => import('../views/lab-3d/SimulationStagePage.vue'),
    meta: { group: 'threejs', title: 'WebGL 物理场模拟', icon: 'three', menuOrder: 3,
      card: {
        tags: ['GPGPU 粒子', '浅水方程', '河流拟真', '场景切换'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/threejs.svg', style: { width: '44px', height: '44px' } },
          { src: '/images/brands/webgl.svg', style: { width: '92px', height: '42px' } }
        ]
      } }
  },
  {
    path: '/lab3d/cesium-river',
    name: 'CesiumRiverWorkspace',
    component: () => import('../views/lab-3d/CesiumRiverWorkspace.vue'),
    meta: { group: 'lab-3d', title: 'Cesium 水系数据源对比', icon: 'cesium', menuOrder: 6, preloadCesium: true,
      card: {
        tags: ['WMTS 瓦片', 'GeoJSON+Shader', 'PostGIS', '单页切换'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/cesium.svg', style: { width: '48px', height: '48px' } },
          { src: '/images/brands/geoserver.svg', style: { width: '48px', height: '48px' } }
        ]
      } }
  },
  {
    // 百度坐标系 2 合 1：坐标偏差对比 / BD09MC 切片网格 共用一份 BMap 实例
    path: '/tools/baidu-crs',
    name: 'BaiduCrsPage',
    component: () => import('../views/tools/BaiduCrsPage.vue'),
    meta: { group: 'tools', title: '百度坐标系转换与切片', icon: 'river', menuOrder: 2,
      card: {
        tags: ['BMap', 'BD09MC', '坐标偏差', '自定义切片', '模式切换'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/baidu-map.svg', style: { width: '48px', height: '48px' } },
          { src: '/images/brands/geoserver.svg', style: { width: '48px', height: '48px' } }
        ],
        featured: true,
        badge: 'NEW'
      } }
  },
  {
    path: '/threejs/character-stage',
    name: 'ThreeCharacterStage',
    component: () => import('../views/three-stage/CharacterStagePage.vue'),
    meta: { group: 'threejs', title: '3D 角色动作展示台', icon: 'three', menuOrder: 1,
      card: {
        tags: ['GLB/FBX', '骨骼重定向', '多角色舞台', '连招编排'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          { src: '/images/brands/threejs.svg', style: { width: '48px', height: '48px' } },
          { src: '/images/brands/mixamo.png', style: { width: '46px', height: '46px' } }
        ],
        featured: true,
        badge: 'NEW'
      } }
  },

  // ---------- 以下为按引擎分组的旧页面：已收口的一律保留旧路径做 redirect ----------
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
        meta: { group: 'map-workspace', title: 'Cesium 三维', icon: 'location', menuOrder: 4, preloadCesium: true,
          card: { tags: ['GPS信息', 'H5定位', '相机参数', '照片预览'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/cesium.svg', bgIconStyle: { width: '86px', height: '86px' } } }
      },
      {
        path: 'shader',
        name: 'CesiumShader',
        component: () => import('../views/Cesium/ShaderMap.vue'),
        meta: { group: 'lab-3d', title: 'Cesium 着色器特效', icon: 'cesium', menuOrder: 2, preloadCesium: true,
          card: { tags: ['扩散圆环', '流动线条', '轨迹球体', '渐变几何'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/cesium.svg', bgIconStyle: { width: '86px', height: '86px' } } }
      },
      // 已收口到 /lab3d/cesium-river（Tab 壳），旧路径保留重定向，书签不失效
      {
        path: 'wmts-river',
        name: 'WMTS_River',
        redirect: { path: '/lab3d/cesium-river', query: { tab: 'wmts' } }
      },
      {
        path: 'shape-file-river',
        name: 'ShapeFileRiver',
        redirect: { path: '/lab3d/cesium-river', query: { tab: 'shp' } }
      },
      {
        path: 'db-river',
        name: 'DBRiver',
        redirect: { path: '/lab3d/cesium-river', query: { tab: 'db' } }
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
        meta: { group: 'map-workspace', title: '天地图二维', icon: 'location', menuOrder: 1,
          card: { tags: ['天地图', '坐标定位', 'SHP/JSON', '地图测量'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/tianditu.svg', bgIconStyle: { width: '88px', height: '88px' } } }
      },
      // 已收口到 /lab3d/cesium-river（Tab 壳）
      {
        path: 'wmts',
        name: 'RiverWMTS',
        redirect: { path: '/lab3d/cesium-river', query: { tab: 'wmts' } }
      },
      {
        path: 'download',
        name: 'DownloadWMTS',
        component: () => import('../views/TianDiTu/DownloadWMTS.vue'),
        meta: { group: 'tools', title: '在线瓦片框选下载', icon: 'photo', menuOrder: 1,
          card: { tags: ['框选下载', 'GeoTIFF/PNG', '多线程', '进度监控'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/tianditu.svg', bgIconStyle: { width: '88px', height: '88px' } } }
      },
      // 已收口到 /lab3d/terrain（地形三页合一，原 Tab 壳已去掉）
      {
        path: 'database',
        name: 'DatabaseRiver',
        redirect: { path: '/lab3d/terrain' }
      },
      // 已拆分为独立页面
      {
        path: 'river-route-calc',
        name: 'RiverRouteCalc',
        redirect: { path: '/algo/river-route' }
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
        meta: { group: 'map-workspace', title: '百度二维', icon: 'location', menuOrder: 3,
          card: { tags: ['百度地图', 'BD09 定位', 'SHP/JSON', '照片预览'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/baidu-map.svg', bgIconStyle: { width: '86px', height: '86px' } } }
      },
      // 已收口到 /tools/baidu-crs（单页 + 模式胶囊）
      {
        path: 'topic-map',
        name: 'BaiduTopicMap',
        redirect: { path: '/tools/baidu-crs', query: { mode: 'coord' } }
      },
      {
        path: 'tile-slice',
        name: 'BaiduTileSlice',
        redirect: { path: '/tools/baidu-crs', query: { mode: 'slice' } }
      }
    ]
  },
  {
    path: '/three',
    name: 'Three',
    component: RouterView,
    redirect: { path: '/lab3d/simulation' },
    children: [
      // 已收口到 /lab3d/simulation（三维模拟三场景合一），?scene= 保留原页面直达
      {
        path: 'particle1',
        name: 'ParticleSim1',
        redirect: { path: '/lab3d/simulation', query: { scene: 'particle' } }
      },
      {
        path: 'fluid',
        name: 'FluidSimulation',
        redirect: { path: '/lab3d/simulation', query: { scene: 'fluid' } }
      },
      {
        path: 'river',
        name: 'RiverSimulation',
        redirect: { path: '/lab3d/simulation', query: { scene: 'river' } }
      }
    ]
  },
  {
    path: '/three-tdt',
    name: 'ThreeTianDiTu',
    component: RouterView,
    redirect: { path: '/lab3d/terrain' },
    children: [
      // 已收口到 /lab3d/terrain（地形三页合一）
      {
        path: 'live-scan',
        name: 'LiveSlicedTerrain',
        redirect: { path: '/lab3d/terrain' }
      },
      {
        path: 'terrainData',
        name: 'terrainData',
        redirect: { path: '/lab3d/terrain' }
      }
    ]
  },
  {
    path: '/algorithm',
    name: 'Algorithm',
    component: RouterView,
    redirect: '/algo/spatial-index',
    children: [
      // 已收口到 /algo/spatial-index（Tab 壳）
      {
        path: 'quadtree',
        name: 'QuadTree',
        redirect: { path: '/algo/spatial-index', query: { tab: 'qix' } }
      },
      {
        path: 'sbn-kdtree',
        name: 'EsriSbnKDTree',
        alias: 'sbn-quadtree',
        redirect: { path: '/algo/spatial-index', query: { tab: 'sbn' } }
      },
      {
        path: 'postgis-rtree',
        name: 'PostGisRTree',
        redirect: { path: '/algo/spatial-index', query: { tab: 'gist' } }
      },
      // 已拆分为独立页面
      {
        path: 'astar-3d-route',
        name: 'AStar3DRoute',
        redirect: { path: '/algo/astar-route' }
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
        meta: { group: 'map-workspace', title: 'Leaflet 二维', icon: 'leaflet', menuOrder: 2,
          card: { tags: ['Leaflet', '图层控制', 'SHP/JSON', '坐标定位'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/leaflet-leaf.svg', bgIconStyle: { width: '80px', height: '86px' } } }
      },
      // 已拆分为独立页面
      {
        path: 'road-route-calc',
        name: 'LeafletRoadRouteCalc',
        redirect: { path: '/algo/pgrouting' }
      }
    ]
  },
  {
    path: '/maplibre-gl',
    name: 'MapLibre_GL',
    component: () => import('../views/MapLibre_GL.vue'),
    alias: ['/maplibre', '/maplibregl'],
    meta: { group: 'map-workspace', title: '矢量切片与路网旗舰版', icon: 'route', menuOrder: 5,
      card: {
        tags: ['MapLibre GL', '矢量瓦片', '3D建筑', 'PGRB算路'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          '/images/brands/maplibre-icon.svg',
          '/images/brands/geoserver.svg',
          '/images/brands/pgrouting.png'
        ],
        featured: true,
        badge: '✦ 旗舰'
      } }
  },
  {
    path: '/shader-city',
    name: 'ShaderCity',
    component: () => import('../views/ShaderCity.vue'),
    meta: {
      group: 'map-workspace',
      title: 'ShaderCity',
      icon: 'river',
      menuOrder: 6,
      card: {
        tags: ['2D/3D 城市', '水系 Shader', '道路流光', '3D 建筑'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          '/images/brands/maplibre-icon.svg',
          '/images/brands/webgl.svg'
        ],
        featured: true,
        badge: '✦ NEW'
      }
    }
  },
  {
    // OSM 底图工作台：四川省 OSM 切片（Planetiler/OpenMapTiles）+ 旗舰版全部业务功能
    path: '/maplibre-osm',
    name: 'MapLibreOSM',
    component: () => import('../views/MapLibreOSM.vue'),
    meta: { group: 'map-workspace', title: 'OSM+Maplibre-gl.js', icon: 'route', menuOrder: 7,
      card: {
        tags: ['OSM 矢量切片', '4 套底图风格', '瓦片查询', 'PGRB 算路'],
        bg: CARD_UNIFIED_BG,
        bgIcons: [
          '/images/brands/osm.svg',
          '/images/brands/maplibre-icon.svg',
          '/images/brands/geoserver.svg'
        ],
        badge: 'NEW'
      } }
  },
  {
    path: '/mobile-entry',
    name: 'MobileEntry',
    component: () => import('../views/Mobile/MobileEntry.vue'),
    meta: { group: 'map-workspace', title: '移动端', icon: 'location', menuOrder: 8, featureFlag: 'showMobileEntry',
      card: { tags: ['2D/3D 切换', '矢量瓦片', '建筑高度编辑', '全屏预览'], bg: CARD_UNIFIED_BG, bgIcon: '/images/brands/maplibre-icon.svg', bgIconStyle: { width: '86px', height: '86px' }, badge: 'MOBILE' } }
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
          card: { tags: ['GLSL', '着色器', '笔记'], bg: CARD_UNIFIED_BG } }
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