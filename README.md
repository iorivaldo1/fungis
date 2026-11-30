# FUNGIS 地图平台

基于 Vue 3 + Vue Router 4 + Vite 的多引擎地理信息可视化平台：天地图 / Leaflet / 百度 BD09 / Cesium / MapLibre 五套渲染引擎，覆盖地图工作台、路径与空间算法、三维与物理模拟、GIS 工具箱四大板块。

## 技术栈

| 技术 | 用途 |
| --- | --- |
| Vue 3（`<script setup>`） | 视图层，全部单文件组件 |
| Vue Router 4 | 路由、鉴权守卫、`meta.preloadCesium` 驱动的 Cesium 按需加载 |
| Vite 5 | 开发与构建（`build.outDir: fungis`） |
| Cesium / Leaflet / MapLibre / 百度地图 API / 天地图 API | 多引擎渲染 |
| Three.js | 现切地形、粒子与水系模拟 |
| proj4 / shpjs / exifr / geotiff | 坐标转换、矢量解析、照片 GPS、影像处理 |

## 目录结构

```text
fungis/
├── src/
│   ├── layouts/                 # 顶层壳层（由路由选择，不再写在 App.vue 里）
│   │   ├── MainPortalLayout.vue # 主站侧栏：Icon Rail（56px）+ 悬停 peek + 游客 Token
│   │   ├── MapWorkspaceShell.vue# 地图页统一 HUD：舞台 + 右侧互斥工具坞
│   │   ├── MobileLayout.vue     # 移动端全屏
│   │   ├── HhglLayout.vue       # 后台合作页
│   │   └── AdminLayout.vue      # 服务器后台
│   ├── router/
│   │   ├── modules.config.js    # 单一数据源：路由 + 菜单分组 + 图标 + 首页卡片
│   │   └── index.js             # 路由实例、移动端 UA 兜底、鉴权守卫、Cesium 按需加载
│   ├── components/              # 跨引擎复用组件
│   │   ├── TabShell.vue         # Tab 壳（query.tab 驱动 + KeepAlive）
│   │   ├── routing/             # A* 算路页 UI 拆分产物（父页 6794 → 985 行）
│   │   │   ├── RouteControlPanel.vue  # 起终点 / 1:1 / 1:N / N:1 表单面板
│   │   │   ├── RouteResultPanel.vue   # 路径结果卡片（嵌在控制面板内）
│   │   │   ├── XzqBuildModal.vue      # 行政区划裁剪建网（含 6 阶段进度卡片）
│   │   │   ├── ShpUploadModal.vue     # SHP 文件夹 / 多选文件上传建网
│   │   │   ├── NetworkManageModal.vue # 已建路网管理（改名 / 重编译 / 删除）
│   │   │   ├── NavStepDrawer.vue      # 分步转向导航抽屉
│   │   │   └── HeapAnimPlayer.vue     # A* 堆动画演进播放器
│   │   ├── road-route/          # pgRouting 算路页 UI 拆分产物（父页 1529 → 311 行）
│   │   │   ├── RoadRouteControlPanel.vue # 路网选择 / 起终点选点 / 三个开关 / 结果卡
│   │   │   ├── NetworkManageModal.vue    # 路网管理（行内改名 / 系统保护项 / 删除）
│   │   │   └── ShpUploadModal.vue        # SHP 文件夹上传建网（表单内聚，打开即重置）
│   │   ├── LocatePanel.vue ShpPanel.vue JsonPanel.vue MeasurePanel.vue
│   │   ├── ClickInfoPanel.vue LocationTablePanel.vue
│   │   ├── UploadBtn.vue LocationBtn.vue
│   │   ├── maplibre/            # 14 个，共 1304 行：矢量图层卡片 + 三弹窗 + 底部工具坞 + 路径面板/结果卡 + 导航抽屉 + 7 个工具面板
│   │   └── icons/               # 侧栏与首页卡片图标（字符串 key 注册表）
│   ├── composables/routing/     # A* 算路页脚本 composable 化（12 个，共 3742 行）
│   │   ├── useRouteAnimation.js / useRouteRendering.js / useNetworkManage.js
│   │   ├── useRoadNetworkData.js / useNavGuide.js / useNetworkBuild.js
│   │   ├── useRoutePlan.js / useMapPicking.js / useNetworkHelpers.js
│   │   └── useMapCamera.js / useBoundaryGuard.js / useLayerVisibility.js
│   ├── composables/roadRoute/   # pgRouting 算路页脚本（3 个，共 672 行）
│   │   ├── useRoadNetwork.js    # 路网列表 / 背景图层显隐 / 管理 CRUD / SHP 上传
│   │   ├── useRoutePlan.js      # 起终点与地图选点 / pin / 路径图层与箭头 / plan
│   │   └── api.js               # 两域共用接口前缀
│   ├── composables/maplibre/    # MapLibre 旗舰页交互去 jQuery（17 个，共 1951 行；legacy 脚本已整体下线）
│   │   ├── useFungisPanels.js   # 底部 8 个面板互斥：activePanelId 同时派生按钮 active 与面板显隐
│   │   ├── useClickInfo.js      # 地图点击拾取：WGS84/BD09/CGCS2000 → 红点与面板数值
│   │   ├── useLocateForm.js     # 多系坐标定位表单：行显隐、轴标签、三系换算与带号前缀
│   │   ├── useLocationTable.js  # 定位结果台账：纯数据记录 + Marker 按 id 挂摘
│   │   ├── useCurrentLocation.js # 实时设备定位：locating 态与 user marker
│   │   ├── useVectorLayers.js   # SHP/JSON 图层注册表：记录纯数据 + source/layer 按 id 挂摘
│   │   ├── useLayerUpload.js    # 矢量文件上传：FileList → GeoJSON（zip / shp+prj+dbf / geojson）
│   │   ├── useMeasure.js        # 空间量算：测距/测面状态、measure-source 三层、距离与面积气泡
│   │   ├── usePhotoLocator.js   # 照片 EXIF GPS：解析落点、marker、预览浮层与 objectURL 回收
│   │   ├── useRoutePanel.js     # 路径面板模式/选点/坐标/多点集合：管理器快照 → 响应式 state
│   │   ├── useRouteResult.js    # 规划结果卡：请求态/状态文案/单多路线显隐/卡片列表，200ms 滑动显隐
│   │   ├── useRouteNav.js       # 导航抽屉与 A* 堆演进控制条：步骤卡/播放与步进/速度/路线显隐
│   │   ├── useRouteNetwork.js   # 路网级别胶囊/路网下拉/图层控制面板：选项快照 + 切片开关
│   │   ├── useNetworkManage.js  # 路网管理弹窗：级别过滤、表格行副本改名、保存/编译/删除
│   │   ├── useBaseMapControl.js # 底图控制条：矢量底图显隐与主题切换按钮态
│   │   ├── useXzqModal.js       # 行政区建网弹窗：级别胶囊、搜索防抖、分页列表、选中汇总与构建
│   │   └── useShpUpload.js      # SHP 上传弹窗：模式切换、文件识别与自动填值、两段式提交
│   ├── composables/spatial/     # 空间索引 KNN 三页共用（2 个，共 467 行）
│   │   ├── useSpatialKnnMap.js  # 天地图底座（实例来自 useMapAdapter）、河流瓦片、包围盒/折线/高亮叠置物
│   │   └── useSpatialKnnStep.js # 优先队列、步进日志、历史快照回放、runStep 骨架
│   ├── composables/map/         # 地图实例适配（1 个，560 行）
│   │   └── useMapAdapter.js     # 引擎级单实例 registry（tdt / leaflet / baidu）、容器换挂、叠置物 scope、查询点共享
│   ├── views/
│   │   ├── Home.vue             # 门户首页（分类 Tab + 卡片，数据来自路由 meta.card）
│   │   ├── routing-algo/        # /algo/routing、/algo/spatial-index 的 Tab 壳
│   │   ├── lab-3d/              # TerrainSandboxPage（地形 3 合 1）+ CesiumRiverPage（水系 3 合 1）+ SimulationStagePage（模拟 3 合 1）
│   │   ├── lab-3d/terrain/      # 地形工具模块：utilsTianditu / utilsThree / dragResize
│   │   ├── lab-3d/cesiumRiver/  # 水系三数据源：shared / wmtsSource / shpSource / pgSource
│   │   ├── lab-3d/simulation/   # 模拟场景：scenes 注册表 / terrainLoader / particle|fluid|riverScene
│   │   ├── tools/               # 百度坐标两模式：BaiduCrsPage + baiduCrs/coord|sliceMode
│   │   ├── Cesium/ TianDiTu/ Baidu/ Leaflet/ Algorithm/
│   │   ├── Algorithm/spatialKnn/ # 空间索引 KNN 单页 + 三套引擎（QIX / SBN / GiST）
│   │   ├── Mobile/ Hhgl/ ServerAdmin/
│   │   └── ...
│   ├── utils/                   # request、token、rectTool 框选、各引擎 GeoJSON 渲染器
│   ├── App.vue                  # 仅 <router-view> + 全局样式
│   └── main.js
├── public/                      # 静态资源（瓦片、字体、第三方脚本副本）
├── docs/项目结构分析与调整方案.md
├── index.html / blog.html       # 双入口（主站 + 博客）
├── nginx.conf
└── vite.config.js
```

## 路由一览

聚合入口（第二阶段收口后的主路径）：

| 路径 | 页面 | 组成 |
| --- | --- | --- |
| `/` | 平台门户首页 | 分类 Tab + 模块卡片 |
| `/algo/routing?tab=astar\|pgrouting\|river` | 路网与水系路径规划 | AStar3DRoute / Leaflet 道路算路 / 天地图水系溯源 |
| `/algo/spatial-index?tab=qix\|sbn\|gist` | 空间索引 KNN 步进对比 | 四叉树 / SBN KD 树 / GiST R 树 |
| `/lab3d/terrain` | 现切三维地形沙盘 | 单页（原 terrainData / LiveSlicedTerrain / DatabaseRiver 三页合一） |
| `/lab3d/cesium-river?tab=wmts\|shp\|db` | Cesium 水系数据源对比 | WMTS 瓦片 / GeoJSON + Shader / PostGIS |
| `/lab3d/simulation?scene=particle\|fluid\|river` | WebGL 物理场模拟 | GPGPU 粒子流场 / 浅水方程流体 / 河流拟真 |
| `/tools/baidu-crs?mode=coord\|slice` | 百度坐标系转换与切片实验 | 坐标偏差对比 / BD09MC 切片网格（单页两模式，共用一份 BMap 实例） |

地图工作台与三维实验室：`/cesium/location`、`/cesium/shader`、`/tianditu/location`、`/baidu/location`、`/leaflet/location`、`/maplibre-gl`。

旧路径（`/algorithm/*`、`/three`、`/three/particle1|fluid|river`、`/three-tdt/*`、`/tianditu/database`、`/tianditu/*-river`、`/baidu/topic-map|tile-slice`、`/leaflet/road-route-calc`、`/tianditu/river-route-calc`）全部保留 `redirect`，自动跳到对应聚合页。

其它入口：`/mobile`（别名 `/m`，UA 命中自动跳转，`?desktop=1` 可逃生）、`/hhgl`、`/server-admin`、`/blog`。

## 开发

```bash
npm install
npm run dev        # 默认 3000 端口，scripts/dev-chrome.cjs 会拉起 Chrome
```

回归（需先起 dev server，默认打到 `http://localhost:3010/maplibre-gl`）：

```bash
node scripts/maplibre_jq_regress.cjs   # headless Chrome + CDP，91 项：面板/拾取/定位/图层/量算/照片/路线面板/结果卡/导航抽屉/路网与图层面板/路网管理弹窗/底图控制条/行政区建网弹窗/SHP 上传弹窗
```

常用变量（`.env.development` / `.env.production`）：`VITE_PROXY_TARGET`（PG 后端）、`TOOMAP_FONTS_DIR`（本地字体目录，dev 由 Vite 中间件映射 `/toomap_fonts/*`）。

## 构建与部署

```bash
npm run build      # 产物输出到 fungis/（vite.config.js 的 build.outDir）
```

验证/预发构建建议显式指定目录，避免反复清空 6000+ 文件的 `fungis/`：

```bash
npx vite build --outDir dist --emptyOutDir
```

部署要点：

- `fungis/` 产物、`public/` 静态资源分别由 Nginx 托管，`try_files` 兜底到 `index.html`（History 模式）。
- 瓦片前缀 `/tiles_base`、`/tiles_toomap`、`/tiles_sichuan` 与字体 `/toomap_fonts` 由服务端提供，前端只维护 URL 模板。
- 详细步骤见 [DEPLOY.md](DEPLOY.md) 与 [nginx.conf](nginx.conf)。

## 功能板块

- **地图工作台**：五引擎定位页（点击查点、坐标定位、SHP/GeoJSON 图层、测量、照片 EXIF 定位、点位表），面板统一收进 `MapWorkspaceShell` 右侧互斥工具坞。
- **路径与空间算法**：A* 立体算路（含堆演进动画与分步导航）已从单文件 6794 行拆为 `components/routing/` 下 7 个子组件 + `composables/routing/` 下 12 个 composable，父页 985 行；pgRouting 道路算路、PostGIS 水系溯源；QIX/SBN/GiST 三种空 间索引 KNN 步进可视化，已合并为 `views/Algorithm/spatialKnn/SpatialKnnPage.vue` 单页 + 三套引擎（索引差异只写在 engine，页面模板/样式/步进状态机共用）；地图实例由 `composables/map/useMapAdapter.js` 托管，切 tab 换挂容器而不重建：A* 与 pgRouting 共享一份 Leaflet 实例（每页一份图层组 + 相机快照），空间索引三页与水系水情页共享一份天地图实例（`persist` 会话级驻留，旧脚本经 `scope.wrap()` 代理壳零改动），查询点跨页共享。MapLibre 旗舰页（`/maplibre-gl`）保留独立面板，页面胶水已改为 Vue（首次展开懒初始化 `PgrbRouteManager`，展开/折叠、坐标互换、坐标弹窗与规划/重置均由管理器独占），底部 8 个工具面板的互斥、点击查询、多系坐标定位、定位结果台账、设备当前定位以及 SHP/JSON 矢量图层的上传与列表改由 `composables/maplibre/`（10 个 composable）+ `components/maplibre/VectorLayerList.vue` 状态驱动；其中路线面板的模式切换、起终点选点、坐标输入与多起点/多终点集合已改走管理器快照桥（坐标不再存在 DOM 输入框里），导航抽屉、动画控制条、路网下拉与图层控制也均由 `composables/maplibre/`（17 个 composable）驱动；路网管理弹窗（级别过滤、改名、编译、删除）、底图控制条（显隐 + 主题）、行政区建网弹窗（级别/搜索防抖/分页/相交构建）与 SHP 上传弹窗（文件夹/多选双模式、自动填值、两段式提交）同样如此；三个弹窗与底部工具坞已抽成 `components/maplibre/` 下 4 个纯展示组件（props 传快照、动作 emit），路径面板与结果卡又抽成 `RoutePlanPanel` / `RouteResultPanel`（结果卡的滑入滑出与模板 ref 一并内移，`useRouteResult` 只留显隐状态），导航抽屉与 7 个工具面板（点击查询/坐标定位/定位台账/SHP/JSON/量算/照片预览）也各自成组件（SHP 与 JSON 共用参数化的 `VectorUploadPanel`），页面 1,822 → 1,490 → 1,262 → 931 行。至此 jQuery 已从页面 `scriptList` 与 `pgrb_route_manager.js` 中完全摘除（管理器 `$()` 311 → 0 处，2,980 行纯原生实现），`public/Public/js/` 下保留的其余 legacy 脚本均不依赖 jQuery，`jquery-3.7.1.min.js` 文件已从该目录删除。
- **三维与模拟**：现切三维地形（`views/lab-3d/TerrainSandboxPage.vue` 单页 + `terrain/` 四模块，含网格线框切换与扩散查询，原三页 3311 行 → 2806 行）、Cesium 水系三数据源对比（`views/lab-3d/CesiumRiverPage.vue` 单 Viewer + `cesiumRiver/` 三套 source，切源只换图层/图元、不重建场景，原三页 1745 行 → 1032 行）、WebGL 物理场模拟（`views/lab-3d/SimulationStagePage.vue` 外壳 + `simulation/` 三场景与共享地形加载，切场景先销毁 WebGL 上下文再重建，原三页 1781 行 → 1732 行）。
- **GIS 工具箱**：在线瓦片框选下载、百度坐标系两模式（`views/tools/BaiduCrsPage.vue` 单页 + `baiduCrs/` 坐标偏差与切片模块，共用一份 BMap 实例，原两页 678 行 → 856 行；行数不降是因为两个面板/样式并进同一文件，省下的是实例、事件与生命周期各一份）。

## 浏览器支持

Chrome（推荐）、Edge、Firefox、Safari 最新版本。Cesium / Three.js 页面需要 WebGL 2。