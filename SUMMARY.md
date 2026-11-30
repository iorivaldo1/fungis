# FUNGIS 前端重构总结

> 规划依据：[docs/项目结构分析与调整方案.md](docs/项目结构分析与调整方案.md)
> 分支：`refactor/structure`

## 一、重构目标

初始形态是「一个引擎一个页面、一套面板抄多份」的三页 SPA：`App.vue` 里写死侧栏与游客 Token，菜单按引擎堆砌，首页卡片硬编码漏入口，`AStar3DRoute.vue` 单文件 6794 行，`MapLibre_GL.vue` 绕开 Vue 组件自建 jQuery DOM 面板。

重构按「先骨架、再收口、后拆巨石」三步走，每一步都可独立上线、可回滚。

## 二、分阶段进度

### 第一阶段：理顺骨架与导航 ✅ 已完成

| 改动 | 结果 |
| --- | --- |
| 路由配置中心 | `src/router/modules.config.js` 单一数据源，同时驱动路由、侧栏菜单、首页卡片（`meta.card`） |
| 四套布局壳层 | `MainPortalLayout` / `MobileLayout` / `HhglLayout` / `AdminLayout`，`App.vue` 收敛为 40 行 `<router-view>` + 全局样式 |
| 侧栏 Icon Rail | 非首页自动收成 56px 窄栏，悬停 peek 覆盖式展开（不挤压地图视口），ResizeObserver + 过渡门控防 WebGL 黑闪 |
| 游客 Token 下沉 | 从 `App.vue` 移到 `MainPortalLayout`，并先 `await router.isReady()` 再读 `meta`，修复直访 `/mobile` 误触发 Token 请求 |
| 冗余清理 | `Algorithm/BF/` 5 个备份、`DijkstraRouteCalc.vue`、根目录测试文件、`public/` 重复的 `fungis_maplibre_tools.*` 与 `maplibre-gl.js.bak` 共 18 个文件 |

提交：`6b3250f`

### 第二阶段：Tab 壳轻收口 + 统一地图页工具坞 ✅ 已完成

**1. 重复碎片页收口（只包壳，不重写内部实现）**

| 新入口 | 合并的原页面 |
| --- | --- |
| `/algo/spatial-index` | QuadTree / EsriSbnKDTree / PostGisRTree |
| `/algo/routing` | AStar3DRoute / Leaflet 道路算路 / 天地图水系溯源 |
| `/lab3d/cesium-river` | WMTS_River / ShapeFileRiver / DBRiver |
| `/lab3d/terrain` | terrainData / LiveSlicedTerrain / DatabaseRiver |
| `/tools/baidu-crs` | CoordCal / TileSlice |

- 通用 `TabShell.vue`：`?tab=` 驱动、`router.replace` 切 Tab、`KeepAlive` 保状态；3D 分组显式 `:keep-alive="false"`（三个 WebGL 场景同时驻留会叠显存与瓦片请求）。
- 12 条旧叶子路由改为 `redirect`（含 `sbn-quadtree` 这类别名保留在 redirect 记录上），Cesium 相关新路由声明 `meta.preloadCesium`。
- 菜单从 6 个一级项收敛为 2 个（路径与空间算法、三维与模拟），首页新增 5 张合并卡片。

**2. `MapWorkspaceShell` 右侧互斥工具坞**

- 新增 `src/layouts/MapWorkspaceShell.vue`：舞台（默认插槽）+ 右侧竖排工具坞 + 单一抽屉（`right: 84px`，宽 360px，`Esc` 收起）。
- 抽屉常驻挂载 `v-show`，切换工具不丢面板内部状态；首次打开某工具时自动点一次面板自带的 `.info-title` 展开内容。
- 接入 4 个地图页：`Cesium/CesiumMap`（8 个面板）、`TianDiTu/LocationMap`（6）、`Baidu/LocationMap`（5）、`Leaflet/LocationMap`（6），`.top-panels-container` 横排容器与样式全部移除，面板组件内部零改动。

提交：`88ca752`、`c9608b4`

### 第三阶段：拆巨石组件，再做组件级合并 🚧 第二步已完成（空间索引三页、Cesium 水系三页、三维地形三页、三维模拟三场景、百度坐标两页；routing 三页经勘察判定无需合并；RoadRouteCalc 已拆为 3 个子组件 + 3 个 composable）

**1. `AStar3DRoute.vue` UI 拆分（只包壳 / 只搬不改）✅ 已完成**

| 子组件（`components/routing/`） | 行数 | 职责 |
| --- | --- | --- |
| `XzqBuildModal.vue` | 1015 | 行政区划裁剪建网：级别切换 / 搜索分页 / 6 阶段进度卡片 |
| `RouteControlPanel.vue` | 855 | 起终点、1:1 / 1:N / N:1、路网与范式选择 |
| `NavStepDrawer.vue` | 608 | 分步转向导航抽屉 |
| `NetworkManageModal.vue` | 511 | 已建路网管理：改名 / 重编译 / 删除 |
| `ShpUploadModal.vue` | 430 | SHP 文件夹 / 多选文件上传建网 |
| `HeapAnimPlayer.vue` | 392 | A* 堆动画演进控制栏 |
| `RouteResultPanel.vue` | 190 | 路径结果卡片（嵌在控制面板内） |

- 本步结束时父页 6794 → **3927 行（−42%）**：模板 831 → 180，脚本 3552 → 3508，样式 2410 → 234（scoped 56 + 全局 178）；脚本的 composable 化见下一节。
- 地图 / 算法 / 路网状态全部留在父页：子组件只收只读 props 与 `defineModel`，动作一律 `emit` 外抛；`countByLevel` / `getNetworkLevel` / `getXzqItemFullName` 等纯函数以 props 传入。
- scoped 样式不穿透子组件，共用控件类（`.pick-btn` / `.btn-submit` / `.coord-input` / `.level-radio-*` 等）按需在组件内复制；三个弹窗迁出后父页约 300 行无消费者样式整段删除。
- 每刀验证：`npx vite build --outDir dist --emptyOutDir` + 浏览器实测（三弹窗开关、进度卡片、上传方案切换、整页布局），零 error 零 warn。

提交：`c4faa3b`、`a321d5d`、`1615861`、`6c0fe5f`

**2. 脚本 composable 化 ✅ 已完成（`composables/routing/` 12 个，共 3742 行）**

| composable | 行数 | 职责 |
| --- | --- | --- |
| `useRouteAnimation.js` | 775 | POP/PUSH/TOP/EDGE 四阶段帧序、逐帧 Canvas 重绘、播放/单步/调速、结果回写 |
| `useRouteRendering.js` | 507 | 单/多路线三层绘制与清理、图层显隐、方向箭头、视野聚焦 |
| `useNetworkManage.js` | 472 | 三个弹窗开关、路网改名/重编译/删除、SHP 上传两段式建网、区划列表分页 |
| `useRoadNetworkData.js` | 370 | 路网列表与全名补全、级别过滤、meta 与边界流加载 |
| `useNavGuide.js` | 362 | 指引缓存、路名接口兜底、四层光带 + 雷达波高亮、步骤切换与键盘翻页 |
| `useNetworkBuild.js` | 318 | 建网请求、6 阶段进度模拟、网关 504 后落盘轮询、成功倒计时与失败重试 |
| `useRoutePlan.js` | 294 | 1:1 / 1:N / N:1 范式自检、请求分派、二进制解码与失败态回写 |
| `useMapPicking.js` | 267 | 起终点标注同步、单点拾取、连续多点拾取、范式切换、多选点增删 |
| `useNetworkHelpers.js` | 135 | 区划全名拼接、级别三级判定、已建集合、搜索防抖与滚动加载 |
| `useMapCamera.js` | 114 | 缩放徽章、pane 创建、飞行定位、路线视野适配 |
| `useBoundaryGuard.js` | 98 | GeoJSON 射线法边界判定、当前路网边界校验与越界气泡 |
| `useLayerVisibility.js` | 30 | 底图与 WMTS 道路瓦片显隐 |

- 父页最终 **974 行**（模板 180 / 脚本 556 / 样式 236）：6794 → 974（**−85.7%**），脚本 3552 → 556，抽出 3742 行到 composables。
- 业务状态（起终点、`selectedNetworkId`、`res*` 结果卡片、`currentRouteData`）仍由父页持有并参数注入；图层句柄与非响应式 `let`（`currentNetworkMeta` / `currentRouteCoords` / 图层实例）内移到 composable，只暴露 `getXxx()` 读取器，模板与既有函数零改写。
- 12 个 composable 的调用顺序即数据依赖顺序（`useMapCamera → useNetworkHelpers → useRoadNetworkData → useBoundaryGuard → useLayerVisibility → useNetworkBuild → useNavGuide → useRouteRendering → useMapPicking → useNetworkManage → useRouteAnimation → useRoutePlan`），跨声明顺序的引用一律用惰性箭头（`getRouteCoords` / `loadXzqList`）规避 TDZ。
- 每刀验证：构建 + 声明差集自检（HEAD-only 声明全部由 composable 提供、NOW-only 为 0）+ 浏览器回归（建网、路网切换、路线渲染与聚焦、选点与越界、弹窗 CRUD、规划三范式、边界守卫、区划搜索与分页），各轮 7~10 项全 PASS，A* 页零 error 零 warn。

提交：`c887dcd`、`b8f7e7b`、`fe8bc60`

**3. 组件级真合并 🚧 空间索引三页已合并，routing 页未做**

**3.1 QIX / SBN / GiST 三页合一 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `views/Algorithm/spatialKnn/SpatialKnnPage.vue` | 430 | 唯一页面：模板 + 样式 + 地图/步进装配，按 `engine-key` 选引擎 |
| `views/Algorithm/spatialKnn/qixEngine.js` | 393 | QIX：`.qix` 解析、四象限编号、SHP 二进制精确距离 |
| `views/Algorithm/spatialKnn/sbnEngine.js` | 384 | SBN：`.sbn` 解析、256×256 Bin 映射、Null Node 短路 |
| `views/Algorithm/spatialKnn/gistEngine.js` | 397 | GiST：后端 8KB 页流解析、CTID 回表、叶子/内部页展开 |
| `views/Algorithm/QuadTree.vue` | 9 | 路由兼容壳（`engine-key="qix"`） |
| `views/Algorithm/EsriSbnKDTree.vue` | 9 | 路由兼容壳（`engine-key="sbn"`） |
| `views/Algorithm/PostGisRTree.vue` | 9 | 路由兼容壳（`engine-key="gist"`） |

- 合并前：三页 958 / 956 / 962 行，模块级声明 116 / 111 / 102（共有 78），`initMap`、`handleStart`、`handlePrev` 等大量逐字重复；合并后页面只剩一份模板与样式，索引差异全部收敛到 3 个 engine 的 `dispatch()` / `describe()` / `itemClass()`。
- 差异只分三层：`meta`（队列标题、日志标题、变体 class、空队列文案）、`mapConfig`（只有 QIX 需要 zoom 6 与高精度 bounds）、`createEngine({ map, step, state, ui })` 注入。
- 步进公共骨架收进 `useSpatialKnnStep.runStep()`：空队列收尾 → 快照 → 清叠置 → `stepCount++` → 出队交 `dispatch()`；`state`（`stepCount` / `bestDist` / `bestItem` / `px` / `py`）由页面持有，engine 只读写。
- 视觉等价靠变体 class 兜住：`--sbn` 只调日志面板宽 340px、`--gist` 调 360px + 13px 字号 + 更紧凑的 `.log-action` 与底栏，`.queue-item.shape`（QIX/SBN）与 `.queue-item.tuple`（GiST）共存。
- 验证：构建 5.55s 通过；浏览器 22 项全 PASS（三页 class/标题/4 项 computed style、QIX Step→Prev 的 5 条 SVG path `d` 逐字相同、SBN 27 条逐字相同、回退到步骤 0、日志折叠、队列项点击、GiST 失败文案仍为「加载物理索引失败」）；零 Vue warning。

提交：`ffc6612`

**3.2 routing 页与空间索引共享地图 / 状态机 ✅ 地图已全部接入（routing 各页状态机仍各自持有）**

- 目标：`/algo/routing` 与 `/algo/spatial-index` 共享地图实例与步进状态机（`composables/map/useMapAdapter`），实现同一坐标下跨模块对比。

**3.2-A 地图实例适配器（空间索引三页）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/map/useMapAdapter.js` | 513 | 引擎级实例 registry、宿主 div 换挂（含 `data-v-*` 透传）、引用计数 / `persist` 会话级驻留、叠置物 scope、`useSharedMapState`；tdt 与 leaflet 都支持 `scope.wrap()` 代理 |
| `composables/spatial/useSpatialKnnMap.js` | 328 | `initMap()` 改 acquire（对外签名不变）、bbox 改页面级 LayerGroup、新增 `activateMap` / `deactivateMap` |
| `views/Algorithm/spatialKnn/SpatialKnnPage.vue` | 447 | `#mapDiv` 变 slot、`onActivated` / `onDeactivated`、查询点改共享 |

- 页面不再各自 `new`：`src` 内 `new window.T.Map`、`L.map` 都只剩 adapter 一处。
- 切 tab 不重建实例：宿主 div 在三个 `#mapDiv` 之间 `appendChild` 换挂 + `checkResize`，相机、瓦片缓存都保留。
- 叠置物按页隔离：每页一份 `T.LayerGroup` + scope 登记的 marker / highlight，失活时整组摘除；`spatialRender.mjs` 的模块级单例不再参与（共享地图下会让三页互相清空）。
- 查询点共享：`useSharedMapState('knn:query')`，QIX 填 104.5 切 SBN 仍为 104.5；队列 / 日志 / 历史仍各页一份。
- 跨引擎限制：天地图 `T.Map` 与 Leaflet `L.map` 无法互换，「同一实例」只在同引擎内成立。
- 验证：构建 8.47s 通过；浏览器回归 PASS（`.map-adapter-host` 恒为 1、可见 `#mapDiv` 唯一、换挂后 host 为同一节点、SBN/GiST 叠加 path 归零、切回 QIX 恢复 5 条、日志保留、零 error 零 Vue warning）；本地 8085 后端未启动导致要素几何请求被拒，与本次改动无关。

提交：`efb2015`

**3.2-B routing 页接入（Leaflet 两页）✅ 已完成**

| 文件 | 行数 | 改动 |
| --- | --- | --- |
| `composables/map/useMapAdapter.js` | 414 | 补 `leaflet` 引擎（`deps.L` 由页面注入，leaflet 不进天地图 chunk）、`applyView` 相机交还、`scope.wrap()` 代理壳 |
| `views/Algorithm/AStar3DRoute.vue` | 985 | `L.map` → `adapter.acquire` + `scope.wrap`；`map.remove()` → `adapter.release()`；补 `onActivated` / `onDeactivated` |
| `views/Leaflet/RoadRouteCalc.vue` | 1527 | 同上；`preferCanvas: true` 改为 `false`，与 A* 对齐（共享实例渲染器口径只能有一套） |
| `composables/routing/useMapPicking.js` | 271 | 8 处 `marker.remove()` 改 `map.removeLayer()`，否则会绕过作用域组、切回时残留「幽灵标记」 |

- 图层隔离靠代理壳：页面里的 `map` 实际是 `scope.wrap(rawMap)`，`addLayer` / `removeLayer` / `hasLayer` / `eachLayer` 全部落到本页的 `L.layerGroup`，页面与 12 个 composable 的写法零改动。
- 事件隔离：`map.on()` 登记的处理器被包一层「本页可见才执行」，失活页不再截获共享地图的 click / zoom。
- 相机按页记忆：失活时 `scope.hide()` 存 `center/zoom` 并摘图层组，激活时 `show()` 装回并 `setView`；`acquire` 复用时把相机交还本页初始视野。
- 宿主 `data-v-*` 透传：宿主 div 不在模板里，不抄作用域属性会让页面 scoped 样式（`.leaflet-container` 深色底）失效，pgRouting 空图时露出 Leaflet 默认灰。
- 验证：构建 9.29s 通过；浏览器回归 5 步全 PASS——`.map-adapter-host` 恒为 1、宿主先挂 `#map` 后仍为同一节点（探针存活）、A* 瓦片 30/30、天地图底图 60/60、切回 A* 瓦片恢复且无重复瓦片请求、A* 独有 pane（routePane / navHighlightPane）在共享实例上保留；宿主底色修复后实测 `rgb(11,17,32)`。
- 未做（已由 3.2-C 补齐）：`RiverRouteCalc.vue` 接入 adapter。

提交：`e96077d`

**3.2-C 水系页接入（天地图跨路由复用）✅ 已完成**

| 文件 | 行数 | 改动 |
| --- | --- | --- |
| `composables/map/useMapAdapter.js` | 513 | `tdt` 补 `applyView`（复用实例时把相机交还本页）、`persist` 选项（引用归零不销毁，泊在隐藏容器等下一个路由）、`scope.wrap()` 天地图版代理壳 |
| `views/TianDiTu/RiverRouteCalc.vue` | 365 | `new T.Map("mapDiv")` → `acquire` + `wrap`；`#mapDiv` 变 slot；补 `onActivated` / `onDeactivated`；卸载只 `release` 不 `remove` |
| `composables/spatial/useSpatialKnnMap.js` | 328 | adapter 加 `persist: true`，与水系页共用会话级天地图实例 |

- 旧脚本零改动：`public/js/river_route.js`（358 行）里 5 处 `addOverLay`、`removeOverLay`、`addEventListener("click" / "zoomend")`、`centerAndZoom`、`setViewport`、`getZoom` 全经代理壳——叠置物进本页作用域、清屏只清本页、事件只在本页激活时生效。
- 代理壳必须「可见即落图」：首版只记账不落图，首屏与「隐藏→显示」都丢 `hydro:ya_river` 叠加层（回归 P1），修正为 `track()` 后立即 `impl.add()`，失活时仍由 `track` 摘掉。
- 相机按页记忆：水系页 `hide()` 存 center/zoom、`show()` 装回；空间索引三页不调 `wrap()`，保持原有共享相机行为。
- 验证：构建 4.77s 通过；浏览器两轮回归全 PASS——首屏 91/91（vec 30 + cva 30 + hydro 30 + logo）、隐藏 91→61、显示恢复 91、A* ↔ 水系往返后 tdt 宿主唯一且瓦片恢复、SPA 跨路由 `routing → spatial-index → SBN → QIX → routing` 宿主为同一 DOM 节点（探针存活）、QIX 步进 SVG path 0→1→5 正常、零 error 零未捕获异常（仅 8085 未启动的要素几何请求被拒，已知）。

提交：`e29a68e`

**3.2-D MapLibre 旗舰页去 jQuery 胶水 ✅ 已完成**

| 文件 | 行数 | 改动 |
| --- | --- | --- |
| `views/MapLibre_GL.vue` | 1398 | 删掉整段页面级 jQuery 绑定（约 100 行 `$('#...').off().on()`）；`#btnToggleRoutePanel` / `#btnSwapWaypoints` 改 `@click` 调 `onToggleRoutePanel()` / `onSwapWaypoints()`；`document.getElementById` 只用于读写 legacy 输入框与首次展开面板 |

- 职责归位：面板展开/收起、选点行点击、坐标弹窗开关、开始规划/重置原本在页面和 `PgrbRouteManager` 内部各绑一遍（互相 `off('click')` 抢事件），现在只由管理器绑定，页面仅在首次展开时 `init(map, { geoserverUrl, apiBaseUrl })` 并直接把面板置为可见。
- 管理器的事件在首次点击的派发结束之后才生效（同一元素派发期间新增的监听不会参与本轮），因此首屏展开必须由页面补一次，之后全部交给管理器；`isInitialized` 懒加载语义不变。
- jQuery 依赖已归零：`pgrb_route_manager.js`（2,980 行）在 3.2-O…3.2-T 六刀后不再使用 jQuery，3.2-O 已摘掉路线面板的模式 / 选点 / 坐标 / 多点集合、3.2-P 已摘掉规划请求与结果卡、3.2-Q 已摘掉导航抽屉与动画控制条、3.2-R 已摘掉路网下拉与图层控制、3.2-S 已摘掉路网管理弹窗与底图控制条、3.2-T 已摘掉行政区建网与 SHP 上传两个弹窗；管理器 `$()` 62 → 0 处，IIFE 去掉 `$` 形参，页面 `scriptList` 已删除 `jquery-3.7.1.min.js`；`fungis_maplibre_tools.js` 已随 3.2-N 整体下线，页面与 `src/` 全部零 `$()`。
- 验证：构建 4.38s 通过；浏览器 6 步全 PASS——初始 `isInitialized=false` 且面板隐藏、首次点击后 `block` + `active` + `isInitialized=true`、再点折叠再展开正常、坐标互换 4 值完全对调且文案联动、坐标弹窗开/合正常、重置清空输入并回退文案；零 JS error / 零 Vue warning（仅字体 glyph range 4 个 404，属静态资源已知问题）。

提交：`1a9e2bc`

**3.2-E Cesium 水系三页合一（单 Viewer + 三数据源）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `views/lab-3d/CesiumRiverPage.vue` | 527 | 单 Viewer、相机/点击面板、右上角数据源胶囊、说明面板（条目随源切换） |
| `views/lab-3d/cesiumRiver/shared.js` | 160 | 天地图 / tooMap 底图模型注册、水流 Shader 材质、折线长度与弧长中点 |
| `views/lab-3d/cesiumRiver/wmtsSource.js` | 61 | GeoServer `hydro:ya_river` WMTS 图层 + 雅安视角 |
| `views/lab-3d/cesiumRiver/shpSource.js` | 118 | 本地 GeoJSON 贴地水流 + 名称标签/图标 |
| `views/lab-3d/cesiumRiver/pgSource.js` | 140 | 注记瓦片 + 按视窗增量查询 `/get_geo_pg/geo/ya_rivers_bbox` |
| `views/lab-3d/CesiumRiverWorkspace.vue` | 26 | `?tab=` 驱动（`wmts` / `shp` / `db`），`router.replace` 不堆历史栈 |

- 差异三段收敛：`meta`（`shouldAnimate` / `logPicked` / 说明条目 / 按钮文案）、`setup({ Cesium, viewer })` 返回 `{ dispose }`、页面侧 `SOURCES` 表；页面只负责 Viewer 生命周期与面板。
- 切源不重建场景：`applySource()` 先 `dispose()` 上一源（imagery layer / primitives / entities / moveEnd 监听 / timer），装配前用 `sourceGen` 代次校验，连点时过期结果就地回收；天地图 / tooMap 底图模型只注册一次。
- 时钟差异等价：原 `DBRiver` 建 Viewer 时传 `shouldAnimate: true`，现改为按源设 `viewer.clock.shouldAnimate`——水流 Shader 的 `czm_frameNumber` 依赖时钟滴答。
- 旧三页删除：497 + 615 + 633 = 1745 行 → 527 + 479 + 26 = 1032 行；四条旧路径本是 `redirect`，已无组件引用三页，故不再保留兼容壳。
- 验证：构建 6.79s 通过；浏览器回归 PASS——wmts → shp → db 切源后 canvas 探针存活（未重建 Viewer）、说明条目 5 / 4 / 4 条且首条各异、高亮与 `?tab=` 同步、`/cesium/db-river` redirect 到 `?tab=db`、`/get_geo_pg` 与 geoserver WMTS 请求均 200、零应用级 JS error。

提交：`3eb9667`

**3.2-F 三维地形三页合一（单页 + 网格/扩散开关）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `views/lab-3d/TerrainSandboxPage.vue` | 1422 | 天地图底图、框选交互、WCS DEM + z18 DOM 贴图拼装、3D 浮动窗口与 5 个功能开关 |
| `views/lab-3d/terrain/utilsTianditu.js` | 516 | 瓦片编号 / 多 Key 轮询 / 并发下载、WCS `GetCoverage`、数据覆盖范围虚线框、河流与框选求交 |
| `views/lab-3d/terrain/utilsThree.js` | 557 | DEM 网格 + 贴图、河流流动 Shader 折线、桥梁标注、相机 / 控制器 / 渲染器装配 |
| `views/lab-3d/terrain/dragResize.js` | 134 | 3D 窗口拖拽与四向缩放（尺寸变化经 `onResize` 回调交给页面同步相机） |
| `views/lab-3d/terrain/rectTool.js` | 177 | 矩形框选的最小实现（`open` / `clear` / `draw` 事件），替代本地 API 缺失的 `T.RectangleTool`；后续因 WMTS 下载页复用已上移到 `utils/rectTool.js`（186） |

- 三页定位：terrainData（1453，超集）作底座；LiveSlicedTerrain（1333）是它去掉河流 / 桥梁 / 点击查询的子集，只吸收其 WCS/DEM `!ok` 校验与 `setDEMUrl` 兜底；DatabaseRiver（525）是未接线的 stub（6 个开关全无事件绑定、DEM 加载是 TODO），其中「网格」「扩散查询」在本页真正落地。
- 网格开关：DEM 网格同时挂 `userData.texMaterial`（DOM 贴图）与 `userData.gridMaterial`（`MeshBasicMaterial({ wireframe: true })`），开关只换 `mesh.material`，不重新下载地形。
- 扩散查询拆成独立开关：原 `toggleClickQuery` 把坐标标签与 ring_wave 圆环绑在一起，现拆为 `toggleClickQuery` / `toggleRing`，可分别开。
- 两个既有缺陷一并修掉：① 本地定制版 `public/tianditu.api.js` 不含 `T.RectangleTool`（官方把它放在远端 components 包按需加载），原 `onMounted` 里 `new window.T.RectangleTool(...)` 同步抛错 → `recTool` 恒为 null，T 按钮完全无反应；改用 `terrain/rectTool.js`（地图 `mousedown/mousemove/mouseup` + `T.Polygon` 预览，画完 emit `{ currentBounds }`），与 `getBbox(recTool)` 的契约一致。② 页面自建 `loadTianditu()` 从不设 authkey，`T.tk` 恒为 `tk=&`、天地图瓦片全部被浏览器拦截；改走 `utils/tiandituToken.js` 的 `loadTiandituScript()`（先取后端 Key 再 `setAuthKey`）。
- 顺带：canvas 尺寸改按 `#threeCon1` 实测同步（原先用窗口尺寸，底部被 `overflow:hidden` 裁掉且宽高比偏）；`utilsThree` 的 `scene.add(riverGroup)` 移到循环外，框选区域内没有河流时「河流」开关不再静默失效；框选矩形描边由默认 `#0000FF` 改为绿色（天地图 Polygon 的描边键是 `color`）。
- 旧三页删除：1453 + 1333 + 525 = 3311 行 → 1422 + 516 + 557 + 134 + 177 = 2806 行（含原先内联在 LiveSlicedTerrain 里的整套 utils 副本与内联拖拽实现）。
- 验证：构建 4.07s 通过；浏览器回归 PASS——底图 665 张瓦片全部 `naturalWidth>0` 且 `tk=` 非空、点 T 光标变十字、拖拽出绿框、WCS `GetCoverage` 200、`#threeCon1 canvas` 608×558 出现地形、网格线框可开可关、点击查询出经纬度/高程标签、扩散查询出独立圆环、河流/桥梁开关可翻转、显示坐标有值、拖拽缩放后 canvas 728×678 与容器完全一致、console 0 error 0 warning。

提交：`29b2b78`

**3.2-G 三维模拟三场景合一（单页 + 场景切换器）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `views/lab-3d/SimulationStagePage.vue` | 368 | 外壳：画布宿主、Loading 遮罩、说明面板、底部场景胶囊、相机读数 HUD、ResizeObserver 尺寸同步、销毁 |
| `views/lab-3d/simulation/scenes.js` | 53 | 场景注册表（key / label / loadingText / info + 动态 `load()`），未知 scene 回落默认 |
| `views/lab-3d/simulation/terrainLoader.js` | 114 | 共享 DEM 取数与归一化、DOM 影像 RGBA 拼装、高程贴图参数化（Red/RGBA、线性/最近邻、ClampToEdge） |
| `views/lab-3d/simulation/particleScene.js` | 398 | GPGPU 粒子：位置/速度双缓冲、痕迹 RT 淡出、DOM 贴图与线框切换、lil-gui 参数面板 |
| `views/lab-3d/simulation/fluidScene.js` | 431 | 浅水方程：通量/水深/污染三 pass、坡向查表、注入交互 |
| `views/lab-3d/simulation/riverScene.js` | 368 | 河流：河道折线打表成有符号距离场、法线/泡沫/高光、相机读数写入 hud |

- 三页定位：ParticleSim1 / FluidSimulation / RiverSimulation 的模板、样式、Loading、说明面板、resize、销毁是同一套（约 600 行重复），而物理管线互不相干；因此合并只收敛壳，管线逐行保留为独立模块并动态 import（首屏只下当前场景分包：particle 46.2kB / fluid 25.5kB / river 单独一包）。
- 契约：`create({ host, setLoading, hud }) → { resize(w, h), dispose() }`；切换 = 先 `dispose`（`cancelAnimationFrame` + `dispose` + `forceContextLoss`）再删掉整个 wrapper 建新的，DOM 里 canvas 恒为 1。
- URL 为唯一状态源：`?scene=particle|fluid|river`，胶囊点击只 `router.replace` 改 query，由 watcher 触发销毁重建，书签与前进后退同源。
- 三处既有缺陷一并修掉：① 三页都用 `window.innerWidth/Height` 设渲染器（粒子页初建用 window、resize 用 container，口径还不一致），容器变化必错位 → 统一由外壳 ResizeObserver 按容器实测下发；② 粒子页改粒子数量会重复启动 RAF（`initSimulation` 末尾直接 `animate()`），越点越快且无法回收 → 先 cancel 旧循环再起；③ 粒子页 `mousedown` 挂在 window 上，点任何 UI 都会发射粒子 → 改挂 canvas。
- 布局：胶囊置底部居中（顶部左侧是说明面板、右侧是粒子场景的 lil-gui），三个场景下与 `.page-info` / `.camera-info` / `.lil-gui` 的交叠面积均为 0。
- 旧三页删除：622 + 682 + 477 = 1781 行 → 368 + 53 + 114 + 398 + 431 + 368 = 1732 行（净减 49 行；收益主要在三个场景不再各带一套模板/样式/生命周期，以及重复的 DEM/DOM 加载收敛为一份）。
- 验证：构建 4.16s 通过；浏览器回归 10/10 PASS——首屏出图非黑像素比 0.73、三场景往返切换 canvas 恒为 1、说明面板随场景换、河流相机 HUD 与粒子 lil-gui 各按场景出现、旧路径 `/three`、`/three/fluid`、`/three/river` 三条重定向正确、容器 900×700 时 canvas 与宿主差 0、console 0 error 0 warning。

提交：`3631125`

**3.2-H 百度坐标系两页合一（单页 + 模式胶囊 + 共享 BMap 实例）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `views/tools/BaiduCrsPage.vue` | 445 | 单页壳：地图宿主、Loading/错误浮层、底部模式胶囊、坐标模式输入面板与说明图、切片模式信息条与 WMTS 图层面板 |
| `views/tools/baiduCrs/coordMode.js` | 208 | 坐标偏差：WGS84→GCJ02→BD09 与 BD09MC 正球体投影反算，三色圆/标注按数据重建，右键删一组 |
| `views/tools/baiduCrs/sliceMode.js` | 203 | BD09MC 切片：百度切片号→WMTS TILECOL/TILEROW、双 WMTS 图层、显隐/透明度、level/比例尺/中心读数 |
| `composables/map/useMapAdapter.js` | +47 | 新增 `baidu` 引擎：`deps.BMap` 注入、`wrap` 代理补 `addOverlay` / `addTileLayer` / `clearOverlays` |

- 旧形态是 TabShell + 两页各自 `new BMap.Map`；现为单页 + 底部模式胶囊，`?mode=coord|slice` 是唯一状态源（旧 `?tab=` 仍认，切模式时顺手清掉）。
- 共享一份 BMap 实例：adapter 以 `persist` 驻留，切模式只摘/装叠置物，宿主 div 一直挂在 `.map-slot`，回归中 `.map-adapter-host` 恒为 1。
- 生命周期改为 `activate()` / `deactivate()`：切走时整组摘掉叠置物、瓦片图层与地图事件，切回按状态重建；两个模式的相机快照、切片模式的勾选与透明度都留在各自模块里，切回来不丢（等价旧 keep-alive 观感）。
- 踩坑：BMap 的 overlay 被 `removeOverlay()` 后内部状态即废，同一对象再 `addOverlay` 不再上屏——首版复用旧实例，导致「切回坐标模式后标注全没」，被回归用例 C6 抓到；改为记录点存纯数据 + 每次激活重建。
- 行数：旧 318 + 338 + 22 = 678 → 新 445 + 208 + 203 = 856（+178，adapter 另 +47）；不减是因为两个面板与样式并进同一文件，省下的是实例、事件与生命周期各一份。
- 验证：构建 9.38s 通过；无头 Chrome + CDP 真实鼠标事件 32/32 PASS——宿主恒为 1、切到切片后可见标注归零、切回装回 3 个且文本为 WGS84/BD-09/正球体、图层勾选与透明度跳切换保留、滚轮缩放 level 16→17、`/baidu/tile-slice` 与 `/baidu/topic-map` 重定向到 `?mode=`、两模式下胶囊与面板交叠面积均为 0、胶囊按钮 elementFromPoint 命中自身；WMTS 瓦片在 dev 因无 GeoServer 后端返 400（与旧页一致），无 JS 异常。

提交：`1c34137`

**遗留缺陷修复：DownloadWMTS 框选下载（接 3.2-F）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `utils/rectTool.js` | 186 | 从 `views/lab-3d/terrain/` 上移，供地形沙盘与 WMTS 下载页共用；`removeEventListener('draw')` 不传回调时清空全部监听 |
| `TianDiTu/DownloadWMTS.vue` | 1194 | 改接 `createRectTool`，卸载时 `destroy()`，`startSelection` 加空值防护 |
| `lab-3d/TerrainSandboxPage.vue` | 1423 | import 改 `@/utils/rectTool.js`，docblock 同步工具归属 |

- `DownloadWMTS` 与 3.2-F 的地形页同一根因：本地定制版 `public/tianditu.api.js` 没有 `T.RectangleTool`，`initMap` 里 `new window.T.RectangleTool(...)` 同步抛错 → `recTool` 恒为 null，`startSelection` 里的 `recTool.clear()` 直接异常，框选下载整条链路（框选 → 瓦片编号估算 → 确认 → 并发下载/裁切）不可达。
- 工具上移而非复制：两页要的是同一份契约（`open` / `clear` / `draw` → `{ currentBounds }`），留在 `lab-3d/terrain/` 会让 `TianDiTu/` 反向依赖 `lab-3d/`；同时补齐 `removeEventListener('draw')` 的「不传回调 = 清空全部」语义（原实现 `indexOf(undefined)` 静默不做事，`startSelection` 的清理会失效）。
- 行数：`rectTool.js` 177 → 186（+9，注释与清理分支），「已知遗留」里 3.2-F 的 2806 口径随之变为 2815。
- 验证：构建 4.83s 通过；无头 Chrome + CDP 真实鼠标事件——DownloadWMTS 9/9 PASS（拖拽出框 → 确认对话框 8 张 z18 → 取消 → 二次框选仍可用 → 光标复位 → 零未捕获异常），TerrainSandboxPage 6/6 PASS（地图就绪、T 按钮进入 crosshair、无模块解析异常）。

提交：`ec62b52`

**3.2-I routing 三页勘察：结论不合并，改补 Leaflet 实例驻留 ✅ 已完成**

| 文件 | 行数 | 改动 |
| --- | --- | --- |
| `Algorithm/AStar3DRoute.vue` | 987 | `useMapAdapter({ engine: 'leaflet', deps: { L } })` 补 `persist: true` |
| `Leaflet/RoadRouteCalc.vue` | 1529 | 同上 |

- 勘察结论（为何不做「三页合一」）：① 实例层已收敛——A* 与 pgRouting 走同一 `leaflet` 引擎（`hosts` 按引擎单例 + `attach/detach` 换挂 + `scope.wrap` 隔离图层与事件，3.2-B），水系溯源走 `tdt` + `persist`；合并后实例数仍是 2 个（1 Leaflet + 1 天地图），零收益。② 状态层已收敛——`RoutingWorkspace.vue`（28 行）用 `TabShell` 的 `KeepAlive`，三页的 `onActivated/onDeactivated` 已按「装/摘宿主 + 图层」写好。③ 路由与卡片层已收敛——`/algo/routing` 早就是单路由单卡片，`/algorithm/astar-3d-route` 等旧路径全是 redirect（第二阶段）。④ UI 层甚至不该换——A* 底部 24px 是 `HeapAnimPlayer`（780px 居中）、右侧是 `RouteControlPanel`、左侧是 `NavStepDrawer`，只有顶部居中空着，正是 TabShell 胶囊现在的位置；照搬百度页的「底部模式胶囊」会直接撞车。三合一要重组 985 + 1527 + 365 行与 12 个 composable 的装配顺序，风险收益倒挂。
- 真正缺的是实例驻留：两页原先都用默认 `idleMs: 0`，`release()` 归零即 `destroyHost()`（销毁 map 并移除宿主 div），所以离开 `/algo/routing` 去别的路由再回来，Leaflet 实例重建、瓦片重下、相机回 initialView。补 `persist: true` 后与天地图 / Cesium 水系同口径，实例泊在 `#map-adapter-park` 等下一次 acquire。
- 验证：构建 5.55s 通过；无头 Chrome + CDP 10/10 PASS——首屏 `_leaflet_id=3`，切到空间索引后 `hosts=2 / parkedLeaflet=1`，跨路由返回 `sameNode=true sameLid=true`，切 pgRouting 与切回 A* 的 `_leaflet_id` 仍为 3，零未捕获异常。

提交：`12ae323`

**3.2-J RoadRouteCalc 拆解：3 个 UI 组件 + 3 个 composable（1529 → 311 行）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `components/road-route/RoadRouteControlPanel.vue` | 474 | 路径规划面板：8 个 `defineModel` 双向字段 + 8 个 emit 动作 |
| `components/road-route/NetworkManageModal.vue` | 303 | 路网管理弹窗：行内改名、系统保护项、物理删除 |
| `components/road-route/ShpUploadModal.vue` | 254 | SHP 上传弹窗：表单内聚、打开即重置、整包 submit |
| `composables/roadRoute/useRoadNetwork.js` | 301 | 路网列表、背景路网图层显隐、管理 CRUD、SHP 上传 |
| `composables/roadRoute/useRoutePlan.js` | 363 | 起终点与选点、起终 pin、路径图层与示向箭头、plan/结果卡 |
| `composables/roadRoute/api.js` | 8 | 两域共用接口前缀，单点收口 |
| `views/Leaflet/RoadRouteCalc.vue` | 311 | 只剩地图装配（adapter + 天地图底图 + zoom）与生命周期 |

- 两刀分开做：第一刀只搬模板与样式（逻辑零改动，13 项回归全绿），第二刀才搬脚本（15 项全绿）。分开的价值是出问题时能立刻分清是「UI 搬迁」还是「状态搬家」引入的。
- composable 不持有 map：`getMap()` / `getNetworkId()` 访问器注入，切路网清路径经 `onNetworkSwitch` 回调交回页面，避免 `useRoadNetwork` 反向 import `useRoutePlan` 成环。
- 与 A* 页同构的两处照搬：`v-model.number` 在子组件内直接作用于 `defineModel`（原生输入框的数值转换不变）；共用控件类（`.coord-input` / `.pick-btn` / `.btn-submit` / `.btn-reset` / `.modal-overlay`）在三个子组件里各带 scoped 副本。
- 上传弹窗的 5 个表单字段（文件选择器 / code / 名称 / 编码 / 选中文件）随组件内聚，父页 `submitUpload(payload)` 只收整包；「打开即重置」等价于原来的 `openUploadFromManage` 清空动作。
- 验证：构建 4.70s 通过；无头 Chrome + CDP 真实鼠标事件 15/15 PASS——面板与 4 个输入框、手输坐标出 `pin-start`、地图选点回填终点（`picking-cursor` → 点击 → `pin-end`）、勾选底图出 60 张瓦片、管理弹窗开/关、管理→上传弹窗且表单已重置（code 空 / 编码 GBK）、重置清空四个坐标框（父→子同步）、规划请求链路（dev 后端 404 → 结果卡显示「请求异常」）、切 A* tab 再切回面板与地图存活、零未捕获异常。

提交：`e5f09ab`

**3.2-K `fungis_maplibre_tools.js` 去 jQuery 第一刀：面板骨架 + 点击查询 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useFungisPanels.js` | 35 | `activePanelId` 单一状态源，同时派生按钮 `active` 类与面板显隐；`panelStyle()` 返回内联 `display` |
| `composables/maplibre/useClickInfo.js` | 99 | 地图点击 → WGS84 / BD09 / CGCS2000 换算 → 红点 marker 与面板 7 个数值 |
| `views/MapLibre_GL.vue` | 1,452 | 6 个面板根节点改 `:style`、6 个圆形按钮 `@click.stop` + `:class`、7 个坐标值改插值、启用拾取改 `v-model`；Esc 收口到页面 `onGlobalKeydown` |
| `public/Public/js/fungis_maplibre_tools.js` | 1,007 | 删掉 `bindPanelToggles` / `togglePanel` / `initClickInfo` 与面板状态，`init()` 剩 7 项，模块编号重排 |

- 切法：8 个面板的 DOM 本来就在 `MapLibre_GL.vue` 模板（339-630）里由 Vue 渲染，双写的只是「事件 + 状态」，所以正确路径是分模块把状态搬进 composable，而不是把 98 处 `$()` 逐行换成原生等价物。
- 面板显隐不改共享 CSS：`.fungis-popup-panel` 的基础 `display: none` 在 `public/Public/lib/maplibre/fungis_maplibre_tools.css`，而 `.gitignore:36` 的 `Lib/` 规则忽略整个 `public/Public/lib/`（git 只跟踪 public 下 61 个文件），改 CSS 不入库、其他环境按 git 更新后面板会不可见。改用 `panelStyle()` 返回内联 `display`，CSS 一字未动，进入动画仍由原 `animation: fungisPanelSlideIn 0.2s` 触发。
- Esc 语义分层：量算进行中优先 `stopMeasure()` 并 return，否则 `closePanel()`；监听从 legacy 脚本内部移到页面 `window.addEventListener`，`onUnmounted` 统一解绑。
- 验证：构建 9.28s 通过；无头 Chrome + CDP 真实事件 15/15 PASS——面板互斥、再点收起、面板内关闭按钮、Esc 两级（先退量算再关面板）、三系坐标（102.554235,35.103656 / 34带 102° / projX 550531.46）与红点、关闭拾取后点图不再弹面板、坐标定位表单联动不受影响、零 JS 异常。

提交：`673fa0b`

**3.2-L `fungis_maplibre_tools.js` 去 jQuery 第二刀：坐标定位 + 定位台账 + 当前定位 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useLocateForm.js` | 110 | 坐标系 / 格式 / 分带号 / 度分秒输入，三系换算与带号前缀；表单行显隐与轴标签派生 |
| `composables/maplibre/useLocationTable.js` | 72 | 定位记录（纯数据）+ marker 挂摘，显隐 / 聚焦 / 删除 / 清空 |
| `composables/maplibre/useCurrentLocation.js` | 55 | 浏览器实时定位，`locating` 驱动按钮 active，卸载时 `dispose` |
| `views/MapLibre_GL.vue` | 1,494 | 定位表单 12 处 `v-model`、7 处 `v-show`、2 处标签插值；台账 `v-if` 空态 + `v-for` 行 |
| `public/Public/js/fungis_maplibre_tools.js` | 738 | 删掉 4 个方法与 3 个状态字段，模块重排为 1-4 |

- 台账的记录里不存 marker：maplibre 实例一旦被 Vue 深代理，`remove()` / `addTo()` 的时序会被响应式 patch 干扰；marker 单独放 `Map<id, Marker>`，记录只留 `id/lng/lat/rawX/rawY/crs/visible`，删除时两边各清一次。
- 空态与记录行靠 `v-if` / `v-for` 互斥，不再是每次增删都 `empty()` 整表重建；徽标改 `v-show` 后不复用内联 `style.display` 的隐藏态。
- 页内卸载 `disposeCurrentLocation()`：当前定位的 marker 由模块闭包持有，不比台账那样能随记录清理，必须显式摘掉，否则路由往返后会残留一个指向旧地图的 marker。
- 顺带修正旧缺陷：从 CGCS2000 切回 WGS84 时坐标轴标签残留「X (东向)/Y (北向)」，现由 computed 统一派生。
- 验证：构建 5.79s；CDP 27/27 PASS——A 组 15 项（面板与点击拾取）不变，B 组 12 项覆盖表单联动与标签复位、度数/DMS/BD09/CGCS2000(带号) 四路定位、台账显隐与 marker 增减、聚焦飞行、单条删除不重排、清空表单、空输入提示、清空所有回空态、geolocation mock 的当前定位（`Emulation.setGeolocationOverride` + `Browser.grantPermissions`）。

提交：`4af9009`

**3.2-M `fungis_maplibre_tools.js` 去 jQuery 第三刀：SHP + JSON 矢量图层 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useVectorLayers.js` | 176 | 图层记录（纯数据）+ source/layer id 按 id 挂摘，增删 / 显隐 / 聚焦 / 属性标注 / 清空 |
| `composables/maplibre/useLayerUpload.js` | 129 | `FileList → GeoJSON`：`.zip` / `.shp+.dbf+.prj` / `.json|.geojson|.topojson`，选文件 / 选文件夹 / 拖拽三入口 |
| `components/maplibre/VectorLayerList.vue` | 86 | SHP 与 JSON 面板共用图层卡片：色点、名称、显隐复选、聚焦 / 删除、属性标注下拉、空态 |
| `views/MapLibre_GL.vue` | 1,559 | 两个面板接线：拖拽态 `:class`、隐藏 file input 走 `ref` + `@change`、清空按 `kind` 调用、卸载 `dispose` |
| `public/Public/js/fungis_maplibre_tools.js` | 331 | 删掉 10 个方法与 4 个状态字段，模块重排为 1-2 |

- 图层记录不存 geojson：geometry 只喂给 `addSource`，`ref` 里只留 `id/kind/name/color/visible/propFields/labelField/bbox`，避免整份要素集合被 Vue 深代理（大文件上传时这部分是主要响应式开销）。
- 卡片抽成子组件而不是两个面板各写一遍：SHP 与 JSON 的卡片结构（色点 / 名称 / 显隐 / 聚焦 / 删除 / 标注下拉 / 空态）完全等价，`VectorLayerList.vue` 只 emit 意图（`toggle/focus/remove/label`），增删与显隐仍归 composable，两个面板合计只剩 8 行模板。
- 隐藏 file input 不再 `document.getElementById`：由模板 `ref` 承接后交给 `useLayerUpload`，`triggerFile/triggerFolder` 直接 `.click()`；选完立即 `value = ''` 保留「同一文件可重复选」的旧行为。
- 拖拽态从 `$(this).addClass('dragging')` 改为 `:class="{ dragging: shpDragging }"` + `@dragover.prevent/@dragleave.prevent/@drop.prevent`，`preventDefault` 交给修饰符，不再手动调。
- 验证：构建 4.65s；CDP 37/37 PASS——A 组 15 项（面板 / 拾取）与 B 组 12 项（定位 / 台账 / 当前定位）全部保持不变，C 组 10 项覆盖 SHP 空态与拖拽态类名往返、注入非 shp 文件的提示、geojson 注入后的卡片与 source/fill/line/circle 注册、`fitBounds` 飞行、显隐三层同步、标注字段建/删 label 图层、聚焦、单条删除、双文件上传后清空全部。

提交：`39feab0`

**3.2-N `fungis_maplibre_tools.js` 去 jQuery 第四刀（收官）：空间量算 + 照片 EXIF ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useMeasure.js` | 233 | 测距 / 测面状态（`activeTool` / `mode` / points / 橡皮筋点）、`measure-source` 三层绘制、段距离与总长 / 总面积气泡、地图事件 `bind` / `dispose` 成对 |
| `composables/maplibre/usePhotoLocator.js` | 124 | EXIF GPS 解析与度分秒转十进制、照片 marker 与点击预览、多张自动收拢、预览浮层开关、`objectURL` 回收 |
| `views/MapLibre_GL.vue` | 1,574 | 量算按钮 `active` 与提示文案插值、照片 input 走 `@change`、预览浮层 `display` 切换、Esc 读 `measureActiveTool` |
| `public/Public/js/fungis_maplibre_tools.js` | 0 | 整文件删除（331 行），并从 `onMounted` 的 `scriptList` 摘除 |

- 八个模块全部迁完后脚本一个字不剩，直接删文件而不是留空壳：`init(map)` 单例的意义随最后一个模块一起消失，页面也不再需要 `window.FungisMapLibreTools`。回归脚本原先借 `window.FungisMapLibreTools.map` 拿地图实例，改用页面已在用的 `window.WmtsRoadManager.map`。
- 量算的 `mode` 与 `activeTool` 分开存：`activeTool` 只表示「还能不能点击加点」，`mode` 决定面要不要闭合绘制。原实现两者是同一个字段，`stopMeasure()` 一置空，双击结束的多边形就跟着从图面消失（只剩气泡）；拆开后结束态仍保留图形，只有取消 / 清除才抹掉。
- 照片预览浮层不能用 `v-show`：`.photo-preview-modal` 的基础样式就是 `display: none`，`v-show` 恢复时写回空串会被样式表压回 `none`；改为 `:style="{ display: photoPreviewVisible ? 'flex' : 'none' }"`（旧弹层靠 `fadeIn(150)` 写内联 `display`，同理不能只切类名）。
- EXIF 解析保持回调式：`getData` 多图并发、落点顺序不可控，`boundsPts` 按到达顺序累积，首张 `flyTo`、第二张起 `fitBounds`，与旧实现一致；`DateTimeOriginal` 缺省仍回「未知拍摄时间」。
- 卸载 `dispose` 摘 marker 并 `revokeObjectURL`（旧实现从不回收），避免路由往返后 blob 句柄泄漏。
- 验证：构建 4.53s；CDP 44/44 PASS——A 组 15 + B 组 12 + C 组 10 全保持，D 组 7 项覆盖测距按钮 `active` / 十字光标 / 提示文案、三点折线 + 双击结束（`measure-source` 含 LineString + Point、`总长: 12.72 km` 气泡、按钮与光标复位）、测面总面积气泡（`总面积: 19.542 km²`，多边形保留）、清除回初始文案、EXIF 桩注入照片后落点飞行到 102.554167/35.103333、点标记开预览（标题 / 拍摄时间 / 坐标 / blob src）并关闭、量算面板截图。

提交：`10bdcff`

**3.2-O `pgrb_route_manager.js` 去 jQuery 第一刀：模式 / 选点 / 坐标 / 多点集合 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useRoutePanel.js` | 173 | 管理器 UI 快照 → 响应式 state；范式 / 选点 / 坐标 / 多点集合的模板事件转方法调用 |
| `public/Public/js/pgrb_route_manager.js` | 3,017 | 新增 `routeCoords` / `getRouteCoords` / `setRouteCoords` / `getUiSnapshot` / `_emitUi`；删 `renderDestsListDOM` / `renderOrigsListDOM` 与 24 处 DOM 绑定 |
| `views/MapLibre_GL.vue` | 1,612 | 范式 `active`、单 / 多点分组显隐、选点按钮文案、坐标弹窗、两个多点列表全部派生；坐标输入 `:value` + `@input` |
| `scripts/maplibre_jq_regress.cjs` | 949 | 原 `.tmp_jq_regress.cjs` 改名纳入版本库，新增 E 组 8 项 |

- 起终点坐标不再以 DOM 为存储：旧实现 `$('#startLng').val()` 既是读取源也是写入目标（8 处读、3 处写），改成 `routeCoords`（文本）+ `getRouteCoords()`（数值），`setRouteCoords(patch, render)` 一步完成「写状态 → 推快照 → 重算图钉」。
- 管理器与 Vue 之间走快照桥：`onUiChange(snapshot)` 推送、`getUiSnapshot()` 供首次 `attach()` 对齐；Vue 侧只渲染，输入框用 `:value` + `@input` 而不是 `v-model`，避免双向回写成环。
- 拖拽图钉时 `updatePinsGeojson` 每帧推快照，`apply()` 对 `dests` / `origs` 做内容比对，未变不换引用，列表不跟着重渲染。
- 范式与选点按钮的 `active` / 文案、单点多点分组显隐全部由 `routeUi` 派生，管理器只留 `switchParadigm` / `togglePickMode` / `toggleContinuousPicking` 三个状态方法（`picking-cursor` 从 jQuery 改 `classList`）。
- `planRoute` / `renderRouteResult` / `renderMultiRoutesResult` / `startRouteAnimation` 里 4 处 `$('#startLng').val()` 同步换成 `getRouteCoords()`：Vue 尚未 flush 时读 DOM 会拿到上一帧的值。
- 隐藏兼容节点 `#paradigmBadge` 随最后一处写入一起删除，不再保留只有兼容用途的死节点。
- 验证：构建 6.34s；CDP 52/52 PASS——A/B/C/D 46 项保持，E 组 8 项覆盖范式切换与分组显隐、坐标弹窗开合与逐字输入后的文本 / 高亮 / 图钉要素、互换起终点、地图选点后自动复位拾取态、N 对 1 连续选点两条 → 单条删除 → 清空、重置回空态。

提交：`c39adbc`

**3.2-P `pgrb_route_manager.js` 去 jQuery 第二刀：规划请求与结果卡 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useRouteResult.js` | 132 | 请求态、状态文案、单/多路线显隐与多路线卡片列表；结果区 200ms 滑动显隐 |
| `public/Public/js/pgrb_route_manager.js` | 3,055 | 新增 `routeResult` 镜像 + `setRouteResult` / `setPlanning` / `subscribeUi`；`$()` 217 → 173 处 |
| `views/MapLibre_GL.vue` | 1,635 | 规划/重置改 `@click`，结果区 `ref`、卡片字段插值与多路线 `v-for`（选中态由 `selectedIdx` 派生） |
| `scripts/maplibre_jq_regress.cjs` | 1,084 | 新增 F 组 6 项（桩 fetch 的请求中/失败态 + 1:1 结果 + 多路线列表 + 卡片选中 + 重置） |

- 单订阅改成订阅者集合：`onUiChange` 换成 `subscribeUi(fn)` 返回解绑函数，路线面板与结果卡各订一份，`_emitUi()` 逐个通知并捕异常；否则后 attach 的模块会把先 attach 的顶掉。
- 规划请求的四类 DOM 写（展开区、状态文案与颜色、按钮 disabled/文案、单多路线分组显隐）全部收进 `routeResult`；`planRoute` 里 13 处 `$('#btnPlanRoute').prop('disabled', false).text('开始规划路径')` 统一变 `setPlanning(false)`。
- 结果区不能 `v-show`：`.route-result-section` 的基线是 `display:flex`，空串恢复会被样式表压回；改成模板 `ref` + Web Animations 复刻 `slideDown/slideUp(200)`（量 `scrollHeight` → 高度/透明度动画 → 收尾清内联样式），首次对齐不播动画。
- 多路线卡片从 `$('#multiRouteList').html(...)` + 事件重绑改成纯数据推送 + `v-for`：管理器只给 `{ idx, label, color, distText }`，选中态由 `selectedIdx` 派生，`focusRoute()` 只改状态与地图图斑。
- 顺带修两个既有缺陷：① `renderMultiRoutesResult` 里 `geometry: geojson24` 是未定义变量，批处理算路必抛 `ReferenceError`（已改回 `geojson`）；② 按钮文案用 `.text()` 直写会把 `<svg>` 一起抹掉，改成模板插值后图标常驻。
- 回归里明确边界与状态机的分工：F 组临时清掉后端下发的 `currentNetworkBoundary`，只用桩 `fetch` 验证「计算中 → 失败文案 → 按钮复位」，坐标取成都演示区，不依赖真实后端。
- 验证：构建 5.00s；CDP 58/58 PASS——A/B/C/D/E 52 项全保持，F 组 6 项覆盖结果区初始隐藏、请求中态（`disabled` + 「计算中...」）、桩失败文案与红色状态、1:1 里程/节点/导航按钮/路径图层、多路线 2 条卡片的标签/里程/选中态、点第二张卡后图斑 `selected` 同步、重置收起并清空列表。

提交：`af7383e`

**3.2-Q `pgrb_route_manager.js` 去 jQuery 第三刀：导航抽屉与动画控制条 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useRouteNav.js` | 147 | 抽屉展开态/副标题/步骤计数/三张步骤卡；动画控制条显隐、播放态、徽章、进度与速度；路线显隐 |
| `public/Public/js/pgrb_route_manager.js` | 3,095 | 新增 `navDrawer` / `animBar` / `routeVisible` 镜像与 `setNav` / `setAnim` / `setRouteVisible`；`$()` 173 → 131 处 |
| `views/MapLibre_GL.vue` | 1,689 | 抽屉 `:class="{ open }"`、步骤卡 `v-for`、动画条 `:style`、播放/步进/速度/显隐全部模板事件 |
| `scripts/maplibre_jq_regress.cjs` | 1,248 | 新增 G 组 8 项（抽屉三卡 / 步进 / 点卡跳步 / 键盘 / 收起 / 自动播放 / 暂停与速度 / 清除） |

- 抽屉显隐不能写 `display`：`.nav-drawer-panel` 靠 `transform: translateX(-115%)` 藏在屏外、`.open` 归零，所以只绑 class 就够，过渡仍由 CSS 的 0.35s cubic-bezier 承担；动画控制条相反，基线是 `display:flex`，只能用内联 `:style`。
- 三张相邻步骤卡（前一步/当前步/后一步）从 `html()` 拼接 + `data-step-idx` 取值改成纯数据：`buildStepNodeCard()` 返回 `{ key, empty, emptyText, badgeText, badgeCls, roleTagText, roleCls, instruction, distText, targetIdx }`，模板 `v-for` 渲染、点击回调 `goToNavStep(targetIdx, true)`。
- 抽屉内所有动作收敛成管理器方法：`openNavDrawer` / `fitNavRoute` / `navPrevStep` / `navNextStep` / `navCurrStep`，键盘左右方向键仍走原 `keydown.navSteps` 监听，只是前置判断从 `hasClass('open')` 改成 `navDrawer.visible`。
- 动画控制条同理收敛：`setAnimSpeed` 负责夹到 0–150ms 并在播放中重启定时器，`replayAnim` 合并“回第一步 + 播放”，`stopAndClearAnimation` 一并把 `stepCur / progress` 归零。
- 路线显隐勾选不再读 `#chkShowRoute`：`updateRouteVisibility()` 改读 `routeVisible`，勾选变化经 `setRouteVisible` 推快照后统一重刷图层与两个信标图层。
- 顺带修一个旧缺陷：`resetRoute()` 原来只清路线与抽屉，动画控制条会留着上一轮的演进结果，现在一并 `stopAndClearAnimation()`。
- 验证：构建 4.43s；CDP 66/66 PASS——A/B/C/D/E/F 58 项全保持，G 组 8 项覆盖抽屉 `open` 类与位移归零、副标题与“步骤 1 / 3”、前一步禁用与空卡文案、后一步与点卡跳末步、抽屉展开时的键盘回退、收起后分段图层清空、桩 fetch 的自动播放（暂停/播放中/进度 25%）、暂停与步进、速度 25ms、清除后控制条收起。

提交：`94c239c`

**3.2-R `pgrb_route_manager.js` 去 jQuery 第四刀：路网下拉与图层控制 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useRouteNetwork.js` | 130 | 级别胶囊枚举、路网下拉（加载态 / 空提示 / 选中值）、图层控制面板显隐、背景道路切片开关 |
| `public/Public/js/pgrb_route_manager.js` | 3,031 | 新增 `networkUi` 镜像与 `setNetwork`；`updateNetworkDropdown` 只产出纯数据；新增 `setLevel` / `selectNetwork`；`$()` 131 → 93 处 |
| `views/MapLibre_GL.vue` | 1,694 | 级别胶囊 `v-for`、下拉 `v-model`（写回管理器）、图层面板 `:style` 与按钮 active、切片 `:checked` |
| `scripts/maplibre_jq_regress.cjs` | 1,390 | 新增 H 组 8 项（级别过滤 / 空提示 / 选路网 / 展开收起 / 点击外部 / 切片三态同步） |

- 路网下拉的状态全在管理器：`networkUi` 装 `level / loading / selectedId / emptyTip / options`，`updateNetworkDropdown` 不再 `$select.empty().append()`，只把过滤后的 `{ value, label }` 交给快照；级别切换走 `setLevelFilter`，下拉选择走新增的 `selectNetwork`，两者保持原有「清路线 + 重建下拉 + 落 localStorage」顺序。
- 模板侧下拉用 `v-model` 绑一个可写 computed（get 读快照、set 调 `selectNetwork`），避开 `:value` 在选项异步到达时被 patch 顺序覆盖的问题；级别胶囊改用 `ROUTE_LEVELS` 枚举 `v-for`，`checked` 与 `active` 都由 `networkUi.level` 派生。
- 图层面板的开关属于纯界面状态，留在 `useRouteNetwork` 的 `ref`；背景道路切片的真实状态归 `WmtsRoadManager.roadsVisible`，勾选变化只转发 `setVisible()`，`ensureLayer()` / `restoreActiveVisuals()` 也从「读 `#chkShowRoads`」改成读该状态位。
- 点击外部收起从 `$(document).on('click.wmtsLayerControl')` 搬到 composable 的 `document` 监听：展开按钮与面板都在 `#layerControlContainer` 内，`closest()` 判断后不会自我关闭。
- 面板基线是绝对定位卡片、没有 `display` 规则，显隐写内联 `block/none`，样式表里的 `layerPanelSlideUp` 入场动画照旧生效。
- 顺带清掉三处「构建完成后手改单选按钮」的 DOM 写：行政区建网与 SHP 上传成功后只调 `setLevel()`，勾选态由模板跟着快照刷新。
- 验证：构建 5.63s；CDP 74/74 PASS——A–G 66 项全保持，H 组 8 项覆盖级别过滤与 active/checked、下拉选项与选中值、SHP 空提示、下拉切换落 localStorage、面板展开与按钮 active、切片勾选后栅格图层 visible、点击外部收起、关闭按钮收起与切片复原。G1 的抽屉位移断言由严格 `matrix(1,0,0,1,0,0)` 改为浮点容差（`|tx| < 0.5`），消除过渡尾帧造成的偶发失败。

提交：`4e8dc66`

**3.2-S `pgrb_route_manager.js` 去 jQuery 第五刀：路网管理弹窗与底图控制条 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useNetworkManage.js` | 115 | 管理弹窗显隐、级别过滤、表格行本地副本、保存 / 编译 / 删除转发 |
| `composables/maplibre/useBaseMapControl.js` | 47 | 矢量底图显隐与主题切按钮态，转发 `WmtsRoadManager` 状态方法 |
| `public/Public/js/pgrb_route_manager.js` | 2,903 | 新增 `manageUi` 镜像与 `setManage`；删除 `bindManageModalEvents`；底图白名单提升为 `CUSTOM_LAYER_IDS`；`$()` 93 → 62 处 |
| `views/MapLibre_GL.vue` | 1,728 | 管理弹窗表格 `v-for` / 级别胶囊 / 三个入口、底图条 `v-for` 主题、路线面板开合与 Zoom 文本收归 `ref` |
| `scripts/maplibre_jq_regress.cjs` | 1,547 | 新增 I 组 8 项（弹窗 / 级别过滤 / 改名 / 保护项 / 底图显隐 / 主题 / 面板开合 / 缩放文本） |

- 管理弹窗的状态归管理器：`manageUi` 装 `visible / level / rows / revision`，`renderManageTable` 只产出 `{ id, name, buildTime, fileSizeFmt, protected }` 纯数据，不再 `$('#manageTableBody').append(html)`；保存 / 编译 / 删除改为 `saveNetworkName(id, name)` / `recompileNetwork(id)` / `deleteNetwork(id)` 三个带参方法，请求与刷新逻辑原样搬入。
- 表格行在 composable 里存一份本地副本（`v-model` 直接编辑名称），只在快照 `revision` 变化时整体替换，避免请求回来后的快照把正在输入的名称覆盖掉；编译中的按钮态是纯界面态，用行上的 `busy` 字段。
- 三个顶部入口（上传文件夹 / 多选文件 / 相交建网）由模板 `@click` 调 composable：先 `closeManageModal()` 再开子弹窗，管理弹窗不再与子弹窗互改 `display`。
- 底图控制条照搬道路切片的归属：真值放在 `WmtsRoadManager.baseMapVisible` / `currentPbfTheme`，`setBaseMapVisible()` 与 `setPbfTheme()` 承接原 jQuery 回调里的白名单遍历与样式重建，业务图层白名单提升为模块级 `CUSTOM_LAYER_IDS`；`restoreActiveVisuals()` 第 9 步也从读 `#chkShowBaseMap` 改成读状态位。
- 顺带清掉两处残留：路线面板的 `#btnToggleRoutePanel` / `#btnCloseRoutePanel` 在页面与管理器各绑一遍（旧实现靠 jQuery `fadeIn/fadeOut` 与内联 `display` 拼接），现统一由页面的 `routePanelVisible` 控制；Zoom 文本原本页面与管理器各监听一次 `zoom`（0.1 与 0.2 两种精度），只保留页面一份写入 `zoomText`。
- `bindDOMEvents` 最后只剩导航步骤的键盘监听，顺手从 `$(document).off/on('keydown.navSteps')` 改为原生 `document.addEventListener`。
- 验证：构建 5.16s；CDP 82/82 PASS——A–H 74 项全保持，I 组 8 项覆盖弹窗打开与区县过滤两行、切「全部」三条且系统保护项无删除按钮、改名保存请求体、关闭弹窗、取消勾选后 99 个白名单外图层全部隐藏、主题切换与激活态、路线面板开合与按钮 active、`jumpTo({zoom:13})` 后 Zoom 文本为 `13.0`。I6 临时摘掉 `WmtsRoadManager.map` 避免重载样式，D1 补了一条 cursor 轮询消除偶发时序。

提交：`184cde1`

**3.2-T `pgrb_route_manager.js` 去 jQuery 第六刀·收官：行政区建网与 SHP 上传弹窗 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/maplibre/useXzqModal.js` | 136 | 区划弹窗：级别胶囊、关键字防抖、滚动加载、选中汇总与提交转发；`hint` / `hintEnd` 由 `loading` / `hasMore` 派生 |
| `composables/maplibre/useShpUpload.js` | 108 | 上传弹窗：模式切换、两个原生 file input 的 `ref` 与清空、表单写回、FileList 转发 |
| `public/Public/js/pgrb_route_manager.js` | 2,980 | 新增 `xzqUi` / `uploadUi` 与 `setXzq` / `setUpload`；`$()` 62 → 0 处；IIFE 去掉 `$` 形参 |
| `views/MapLibre_GL.vue` | 1,822 | 两个 Modal 整段重写（`:style` flex/none、`v-for` 行、`:value` + `@input`、`@scroll`、`v-show` 分组与两个 `ref`） |
| `scripts/maplibre_jq_regress.cjs` | 1,771 | 新增 J 组 9 项（弹窗 / 级别 / 搜索防抖 / 选中汇总 / 相交建网 / 模式切换 / 文件识别 / 两段式提交 / 落盘后刷新） |

- 区划弹窗的状态全在管理器：`xzqUi` 装级别、关键字、分页游标、去重后的行、选中项与提示，`loadXzqList` 仍在管理器里做「已在库建图」的双重去重与 `tip` 文案，表格只产出 `{ id, cells[] }` 纯数据（只读表格，快照可直接整体替换 `rows`）；关键字输入改 `:value` + `setXzqKeyword`，250ms 防抖后带 `keyword` 重查。
- 滚动加载从 jQuery 的 `on('scroll')` 改模板 `@scroll`：composable 只判「距底 35px」并转发 `loadMoreXzq`，`xzqHasMore` / `xzqListLoading` / `isXzqLoadingMore` 三个并发守卫仍留在管理器；提示文案（正在加载下 100 条 / 已展示 n / total / 已加载全部 n 条）由 `hint` computed 派生。
- 上传弹窗的 `form` 是唯一真值：三个字段全是 `:value` + `@input/@change` 写回 `setUploadForm`，文件识别、id/name 自动填充（只在空值或上次自动生成值上覆盖）、4 项核心文件校验与两段式提交都在管理器；`submitting` / `submitText` / `msg` 驱动按钮文案与步骤提示。
- 显隐按 CSS 基线决定：`.modal-overlay` 基线 `display:flex` → 内联 `:style` 切 `flex/none`；`.selected-summary-bar`、`.shp-files-summary`、`.upload-msg` 原为 `display:none` → `v-if` + `:style color`；模式分组用 `v-show`，保留两个 file input 元素不被卸载。
- 原生 file input 不允许程序化写 `input.files`，所以只在打开弹窗时 `ref.value = ''` 清空；切换模式不清输入（与旧行为一致），管理器在切换时重置已识别的文件对象。
- 收官同时彻底摘除 jQuery：管理器零 `$(`、页面与 `src/` 零 `$()`，`proj4` / `shp.min` / `turf` / `exif` / `coordTransUtills` / `boundary_route_decode` / `mlgl_shader` / `smgi_styles` / `sprite_icons` 逐个核查不引用 jQuery（turf 唯一匹配为压缩代码巧合），于是把 IIFE 改成 `(function (window) { ... })(window)`，并从页面 `scriptList` 删掉 `jquery-3.7.1.min.js`。
- 验证：构建 5.50s；CDP 91/91 PASS——A–I 82 项全保持（无 jQuery 环境下），J 组 9 项覆盖区划弹窗打开与级别/表格/过滤提示、点选第二行的选中态与汇总文案、搜索框输入后 250ms 防抖的 `keyword` 编码、切「乡镇」的 `level=town` 请求与选中清空、相交建网的请求体与绿字提示及 1.5s 自动关闭、上传弹窗文件夹模式的按钮/分组/netId 空态、切多选并注入 4 文件后的 `shp_a` / `a (SHP)` 自动填值与绿字汇总、提交时 FormData 带 4 文件与编码、编译请求 `level=shp`、落盘后 `networkUi` 选中 `shp_a_3d`。A15 exceptions=0 consoleErrors=0；截图目视 `maplibre-xzq-modal.png` / `maplibre-upload-modal.png`。

提交：`269b7b0`（代码）、`8fc2048`（文档）；无引用的 `public/Public/js/jquery-3.7.1.min.js` 已删除（`2d36462`）

**3.2-U `MapLibre_GL.vue` 拆分：三个弹窗 + 底部工具坞抽成组件 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `components/maplibre/NetworkManageModal.vue` | 82 | 管理弹窗：级别胶囊、可编辑名称表、保存/编译/删除与三个新建入口；行内改名直写父页行副本 |
| `components/maplibre/XzqBuildModal.vue` | 70 | 区划弹窗：级别胶囊、搜索框、分页表、选中汇总、提示与提交按钮 |
| `components/maplibre/ShpUploadModal.vue` | 86 | 上传弹窗：双模式分组与两个原生 file input、表单三字段、校验摘要与两段式按钮文案 |
| `components/maplibre/MapBottomDock.vue` | 175 | 底部工具坞：8 个圆形工具按钮、图层控制面板、路径面板开关与底图控制条 |
| `views/MapLibre_GL.vue` | 1,822 → 1,490 | 弹窗 197 行、工具坞 153 行模板替换为 props/emit 接线，脚本只删两个 file input 引用 |
| `composables/maplibre/useShpUpload.js` | 108 → 98 | 不再持有 `folderInput` / `filesInput`；`onShpFilesChange` 直接接收 FileList |

- 口径是「纯展示」：`ui` 快照走 props，动作全部 emit，父页保留唯一的 composable 订阅与 `attach` 时序——组件若自己调 composable，会在 `PgrbRouteManager` 尚未加载时订阅失败，且 `attach` 只能由父页在 map load 后触发。
- 样式零搬迁：三个弹窗与工具坞的 class 都在全局 `pgrb_route_ui.css` / `fungis_maplibre_tools.css`，父页 scoped 只有容器与 `#map`，组件不需要复制样式；id / class / SVG 与结构 1:1 保留，回归选择器零改动。
- 原生 input 的清空下沉到组件：`ShpUploadModal` 在 `ui.visible` 上升沿用 `ref.value = ''` 清两个 input，`useShpUpload` 不再碰 DOM。
- 验证：构建 5.17s / 6.30s；CDP 91/91 连续通过两次（A15 exceptions=0 consoleErrors=0）；三张弹窗截图与 `maplibre-panels.png` 目视一致。

提交：`8fb4ca2`（弹窗）、`d94885e`（工具坞）

**3.2-V `MapLibre_GL.vue` 再拆：路径面板 + 结果卡抽成组件 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `components/maplibre/RoutePlanPanel.vue` | 263 | 级别胶囊、路网下拉、规划范式、起终点选点、坐标浮层、多起点/多终点集合、底部三键 |
| `components/maplibre/RouteResultPanel.vue` | 103 | 显隐状态栏 + HUD 结果卡（状态/节点/里程/导航入口）+ 多路线列表 |
| `views/MapLibre_GL.vue` | 1,490 → 1,262 | 面板 266 行模板换成 40 行 props/emit 接线；脚本删掉 `routeResultSectionRef` 与 `coordModalOpen` |
| `composables/maplibre/useRouteResult.js` | 132 → 95 | 删除 `sectionRef` / `slide()` / `lastVisible`，只维护 `ui.visible` |

- 结果卡的滑入滑出随组件迁移：`RouteResultPanel` 自己持有 `sectionRef` 与 `lastVisible`，`watch(() => props.ui.visible)` 里播 `slideDown/slideUp(200)`，`onMounted` 首次对齐只写 `display` 不播动画；父页只下拉起/收起的状态，不再需要模板 ref。
- 路网下拉仍写父页可写 computed：`defineModel('selectedNetworkId')` 让子组件 `v-model` 直接走 `useRouteNetwork` 的 setter，不把 `localStorage` 写入逻辑复制一份。
- `pickLabel` / `continuousLabel` 以函数 prop 传入：文案依赖 `ui.pickingMode` / `ui.continuousPicking`，渲染期调用即随快照更新，不在组件里复刻分支。
- 坐标浮层开关（`coordModalOpen`）是纯界面态，随模板下沉为组件内 `ref`；父页脚本删掉声明后无残留引用。
- 验证：构建 4.47s；CDP 91/91 连续两次通过（A15 exceptions=0 consoleErrors=0）；`maplibre-route-result.png` / `maplibre-route-multi-result.png` 与拆分前一致。

提交：`9396e0c`

**3.2-W `MapLibre_GL.vue` 三拆：导航抽屉 + 7 个工具面板抽成组件 ✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `components/maplibre/NavDrawer.vue` | 69 | 导航抽屉：标题/进度、前一步/当前步/后一步、三张步骤卡与空态、全览与收起 |
| `components/maplibre/ClickInfoPanel.vue` | 69 | 点击查询：拾取开关（`defineModel('enabled')`）+ 7 项坐标系读数 |
| `components/maplibre/LocatePanel.vue` | 98 | 多系坐标定位：坐标系/格式/分带联动行、十进制与 DMS 双输入、清空与开始定位 |
| `components/maplibre/LocationTablePanel.vue` | 63 | 定位结果台账：空态、行显隐/聚焦/删除、清空全部标记 |
| `components/maplibre/VectorUploadPanel.vue` | 63 | SHP / JSON 共用上传面板：`panelId` / `icon` / 三个 id / 文案走 props |
| `components/maplibre/MeasurePanel.vue` | 55 | 空间量算：测距/测面/清除三键与提示条 |
| `components/maplibre/PhotoPreview.vue` | 23 | 照片预览浮层：标题、大图与 EXIF 时间/坐标 |
| `views/MapLibre_GL.vue` | 1,262 → 931 | 抽屉 59 行、7 个工具面板 251 行模板换成 props/emit 接线；删除 `VectorLayerList` 的直接引用与 import |

- SHP 与 JSON 面板结构等价（拖拽区 + 卡片列表 + 清空），合成 `VectorUploadPanel` 一个参数化组件，`panelId` / `icon` / `dropBoxId` / `listId` / 三个按钮 id / 文案全部走 props，避免复制两份模板。
- 卡片事件必须原参数透传：`VectorLayerList` 的 `toggle` 是 `(id, checked)` 双参，写成 `$emit('toggle', $event)` 只带 id 会让 C5（JSON 图层显隐）卡在 `waitFor`；改成 `(...args) => $emit('toggle', ...args)` 后恢复。多层组件透传事件时不能只传 `$event`。
- `panelStyle` 以函数 prop 传入：面板定位与互斥显隐仍由 `useFungisPanels` 收口，组件只调用 `panelStyle('#panelXxx')`，不复制状态。
- 表单与记录对象直接传引用：`locateForm` / `clickInfo` / `locationList` 都是 composable 持有的响应式对象，组件内 `v-model` 写字段、列表渲染读字段，不再包一层拷贝。
- 验证：构建 4.93s；CDP 91/91 连续两次通过（A15 exceptions=0 consoleErrors=0）；`maplibre-panels.png` 与拆分前一致。

提交：`bced589`

## 三、关键技术决定

| 决定 | 理由 |
| --- | --- |
| 第二阶段「合并」降级为 Tab 壳 | 在巨石未拆前直接重写合并，只会造出更大的新巨石；包壳 + redirect 风险最低、旧链接天然兼容 |
| 拆解优先于合并 | 拆出的子组件/composable 可立即复用，第三阶段真合并时才有干净的边界 |
| 抽屉宽度 360px（方案写 320） | `LocationTablePanel` 自带 `min-width: 310px`，320px 抽屉会裁切 |
| 工具坞用短标签文字而非新图标 | 复用现有零资产，8 个入口一眼可读；图标化留到统一图标库里做 |
| 3D 分组关闭 KeepAlive | 三个 WebGL 场景同时活动会叠加显存与瓦片请求，切换重载比缓存更划算 |
| 验证构建走 `--outDir dist` | `build.outDir: fungis` 有 6000+ 文件，Windows 上清空/写入会长时间卡死 |
| composable 不持有业务状态，只封装逻辑 | 业务状态留在父页可保持数据流单一来源；图层句柄与非响应式 `let` 内移到 composable 并只暴露 `getXxx()`，模板与既有函数零改写 |
| 跨声明顺序的引用一律惰性化 | `const` 返回值在 setup 同步执行期不可前向引用（已踩过 `fetchRoadNetworks` 的 TDZ 白屏），`getRouteCoords` / `loadXzqList` 统一用箭头包一层 |
| 同构页面用「单页 + 引擎」而非三份副本 | 模板/样式/步进状态机只有一份，索引差异收敛到 engine 的 `dispatch()`；`state` 由页面持有并注入，engine 无自己的生命周期，避免三份状态机各自演化 |
| 地图实例由 adapter 托管宿主，页面只提供 slot | 跨 tab / 跨路由共享实例靠 DOM 换挂而非重建，保留相机与瓦片缓存；跨引擎无法互换，共享只在同引擎内成立 |
| Leaflet 用 `scope.wrap()` 代理壳而非改 53 处 `addTo(map)` | A* 的图层分散在 12 个 composable，逐处改签名会波及对外契约；代理只拦 `addLayer` / `removeLayer` / `hasLayer` / `on` / `off`，其余方法 `bind` 到真实例，页面零改写 |
| 共享叶子实例的渲染器统一 `preferCanvas: false` | 渲染器口径由首建方决定，两页不一致会出现「先开谁谁决定渲染方式」的隐性问题；统一用 SVG 换取确定性 |
| 天地图也提供 `scope.wrap()`，而不是改 `public/js/river_route.js` | 旧脚本是 358 行的类，改它要同步维护两套调用约定；代理壳只拦叠置物与地图事件，旧脚本一行不改，后续再迁其它脚本也复用同一套 |
| 天地图实例改用 `persist` 驻留 | 跨路由复用要求实例在「路由卸载 → 下一个路由挂载」之间仍活着，`idleMs` 只能抢时间窗口；单个栅格实例常驻成本可控，叠置物与事件在 `dispose()` 时已清干净 |
| MapLibre 面板交互改为管理器独占 | 页面与 `PgrbRouteManager` 原本各绑一遍同名事件、互相 `off('click')` 抢所有权，首展开时序靠 `stopImmediatePropagation` 维持；改成页面只负责懒初始化 + 首展，后续状态机只有管理器一份，去 jQuery 的同时消掉双绑 |
| Cesium 水系改「单页 + source 模块」而非 Tab 壳 | 三页 90% 相同（Viewer 参数、底图注册、相机/点击面板），Tab 壳只省菜单仍各建 Viewer；单页切换只换 imagery layer / primitives / entities，Viewer 与瓦片缓存保留，差异全部写在 source 的 `meta` + `setup()` 里 |
| 三维地形用「单页 + 工具模块 + 自绘框选」而非继续 Tab 壳 | terrainData 是超集、LiveSlicedTerrain 只是它的子集、DatabaseRiver 只有开关壳，三页不存在真正等价的「数据源」，合并价值在去重与把开关做实；框选不能依赖远端 components 包（本地 `tianditu.api.js` 无 `T.RectangleTool`），用 `T.Polygon` + 地图鼠标事件复刻契约更可控 |
| 三维模拟用「外壳 + 三场景模块 + 销毁重建」而非共享一个 renderer | 三个管线的相机、渲染目标、每帧步进方式各不相同（GPGPU 双缓冲 / 三个 pass 的 SWE / 纯 shader 河流），塞进同一个 renderer 只会互相牵制；可共享的只有模板/样式/Loading/resize/销毁这套壳，收敛到外壳即可。切换时必须 `forceContextLoss` 释放上下文，否则多份 WebGL 上下文叠加占显存 |
| 百度两个工具页共用一份 BMap 实例，接入 adapter 第三引擎 | 两页都是 2D 且各自 `new BMap.Map`，Tab 壳下天然是两份实例两套事件；把 baidu 作为 adapter 的第三种引擎后，页面只提供 slot、切换靠宿主 div 换挂，相机与瓦片缓存保留，叠置物/瓦片图层仍按模式各归各的。注意 BMap 的 overlay 被 `removeOverlay()` 后内部状态即废、同一对象不能再 `addOverlay`，所以记录点存纯数据、每次激活重建 |
| 共享的小工具按使用方收口到 `utils/`，不让同级 views 互相 import | `rectTool.js` 原本随 3.2-F 落在 `views/lab-3d/terrain/`，WMTS 下载页复用时若跨目录引用，会让 `TianDiTu/` 反向依赖 `lab-3d/`；上移到 `utils/rectTool.js` 后两页同源，也顺带补齐了「不传回调 = 清空全部监听」的语义 |
| Leaflet 实例也改 persist 驻留 | A* / pgRouting 原本租约归零即 `destroyHost()`，离开 `/algo/routing` 再回来要重建实例、重下瓦片、相机回 initialView；改 `persist: true` 后与天地图 / Cesium 水系同口径，实测 `_leaflet_id` 在跨路由往返与跨 tab 切换后恒为同一个，宿主停在 park 不销毁 |
| 巨石拆解分「先 UI、后脚本」两刀各自回归 | 模板搬迁与状态搬家混在一次提交里，回归失败时无法定位是插槽/样式丢失还是响应式断裂；分刀后第一刀 13 项、第二刀 15 项各有基线，且 UI 刀可以先提交再用同样的用例验脚本刀 |
| MapLibre 面板显隐用内联 `display`，不碰 `.fungis-popup-panel` 的基础样式 | 该 CSS 位于 `public/Public/lib/`，被 `.gitignore` 的 `Lib/` 规则整目录忽略，改了不会进版本库、别的环境更新后是坏的；把显隐交给 `:style` 后共享 CSS 保持原样，布局与进入动画零回归 |
| 定位台账的记录与 marker 分开存 | maplibre 的 Marker 被 Vue 深代理后，`remove()` / `addTo()` 的时序会被响应式 patch 干扰；记录只把纯数据放进 `ref`，marker 放 `Map<id, Marker>` 按 id 挂摘，删除时两边各清一次，台账仍能靠 `v-for` 增量更新 |
| 矢量图层卡片抽成子组件复用 | SHP 与 JSON 的卡片结构（色点 / 名称 / 显隐 / 聚焦 / 删除 / 标注下拉 / 空态）完全等价，各写一遍等于维护两份 DOM 契约；抽成 `VectorLayerList.vue` 后两个面板只保留 emit 接线，类名沿用 `.layer-item-card` 等既有规则，视觉零改动 |
| 图层记录不存 geojson | 整份要素集合进 `ref` 会被 Vue 深代理，大文件上传时响应式开销全落在几何坐标上；geojson 只交给 `addSource`，记录只留列表渲染需要的字段 |
| MapLibre 图层与量算的地图事件成对绑定 | 相机飞行、橡皮筋预览、双击收尾都依赖地图实例的回调，而在模板上监不到；`bind()` 在 mount 后调一次、`dispose()` 里逐个 `off`，`raw` 标记与 marker 不进 `ref`，路由往返不留指向旧地图的句柄 |
| 路线面板用「快照桥」而不是 `v-model` 双向绑定 | 坐标、范式、选点态的真实来源在地图侧（图钉、吸附引线、边界校验都要用），若模板改成 `v-model` 就会形成两个写入口；管理器推只读快照、模板事件只调方法，单向流下 Vue 重渲染不会反向覆盖管理器状态 |
| 快照桥用订阅者集合而不是单个回调 | 面板与结果卡是两个 composable，单个 `onUiChange` 会被后 attach 的顶掉；`subscribeUi(fn)` 返回解绑函数，页面在卸载时逐个 `detach`，以后再加导航/动画模块只多一个订阅者 |
| 结果区滑动用 Web Animations 复刻而不是 `v-show` | 该区块的基线是 `display:flex`，`v-show` 恢复时写空串会被样式表压回隐藏（同照片浮层的坑）；直接用 `animate()` 量高动画，结束后清掉内联 `height/overflow`，与旧版 `slideDown/slideUp(200)` 视觉一致且不留后遗症；3.2-V 后 `slide()` 与模板 ref 一起下沉到 `RouteResultPanel`，`useRouteResult` 只维护 `ui.visible` |
| 抽屉显隐绑 class、控制条显隐写内联 style | `.nav-drawer-panel` 的藏/现是 `transform` 位移（`.open` 归零），绑 class 能原样保留 0.35s CSS 过渡；`.animate-ctrl-bar` 的基线是 `display:flex`，只能内联 `:style` 切 `flex/none` |
| 下拉选项走「快照给数据 + 可写 computed 写回」而不是 `:value` 单向绑定 | `<select>` 的选项是异步到达的，`:value` 可能先于 children patch 被置空；可写 computed 让 Vue 在选项渲染后再对齐，同时保持「值只来自管理器」 |
| 背景道路切片的真值归 WMTS 管理器，面板开关归 composable | 切片可见性是图层状态（换主题重建样式后要恢复），面板展开只是界面态；分开放后 `restoreActiveVisuals()` 不再依赖 DOM 复选框 |
| 管理弹窗的行副本只在 `revision` 变化时替换 | 表格名称是行内直接编辑的，若每次快照都整体替换 `rows`，请求刷新回来会把未保存的输入抹掉；`revision` 由 `renderManageTable` 递增，只有真正重渲染时才换引用 |
| 底图显隐与主题也归 WMTS 管理器 | 两者都会在换主题重建样式后被覆盖，真值必须在图层侧；控制条只保留可渲染的 `baseMapVisible` / `pbfTheme` 并转发调用，与 `roadsVisible` 同口径 |
| 只读表格整体替换 `rows`，可编辑表格才用行副本 | 区划列表没有行内编辑，为它引入 `revision` 门控只会多一套状态；刀 5 的行副本是为保住未保存输入，刀 6 的只读语义下直接换引用更简单 |
| 原生 file input 只在打开弹窗时清空，文件对象由管理器持有 | 浏览器不允许程序化写 `input.files`，切换模式时清空输入会丢已选文件；`change` 时用 `Array.from` 把 FileList 转存到管理器，界面层只负责 `ref.value = ''`（3.2-U 后这个 ref 与清空动作下沉到 `ShpUploadModal`，composable 不再持有 DOM） |
| 弹窗与工具坞抽成纯展示组件，props 传快照、emit 回抛动作 | 这些区域的交互早已是「调管理器方法」，组件内再调一次 composable 会多一份订阅，还要处理 `attach` 必须晚于管理器加载的时序；父页保留唯一订阅，组件只收 ui 对象与事件，模板可 1:1 对照，回归选择器零改动 |
| jQuery 最终摘除以「管理器零 `$(` + 全链回归通过」为门禁 | 只剩最后一个脚本依赖时，先确认页面 / composable / 其余 legacy 脚本全零依赖，再删 `scriptList`；删后 91 项回归全通过才提交，避免把隐藏依赖带进生产 |

## 四、已知遗留

1. `/tools/baidu-crs?mode=slice` 请求 GeoServer 影像矩阵集 `EPSG:99001:16` 全部 400——后端切片缺层级，非前端问题（dev 未启 GeoServer 时同样 400）。
2. jQuery 已完全摘除：`fungis_maplibre_tools.js` 的八个模块（面板互斥 / 点击查询 / 坐标定位 / 定位台账 / 当前定位 / SHP / JSON / 量算 / 照片）全部迁入 `src`（3.2-K…3.2-N）后整文件删除；`pgrb_route_manager.js` 经 3.2-O…3.2-T 六刀后 `$()` 62 → 0 处（2,980 行），IIFE 去掉 `$` 形参，页面 `scriptList` 已删除 `jquery-3.7.1.min.js`；页面与 `src/` 全部零 `$()`。`public/Public/js/` 下保留的其余 legacy 脚本（proj4 / shp / turf / exif / coordTransUtills / boundary_route_decode / mlgl_shader / smgi_styles / sprite_icons）逐个核查不引用 jQuery；旧的 `jquery-3.7.1.min.js` 已从 `public/Public/js/` 删除（全仓复核零引用后清理，构建与回归复验通过）。
3. 其它巨石未拆：`Cesium/CesiumMap.vue` 1306、`ServerAdmin/Status.vue` 1252、`Mobile/MapView.vue` 1219、`TianDiTu/DownloadWMTS.vue` 1194、`Cesium/ShaderMap.vue` 1137（原三个空间索引页已合并为单页 + 3 个 engine、地形三页已合并为 `TerrainSandboxPage` + `terrain/` 四模块、模拟三页已合并为 `SimulationStagePage` + `simulation/` 六模块、百度坐标两页已合并为 `BaiduCrsPage` + `baiduCrs/` 双模式模块、`RoadRouteCalc` 已拆为 `components/road-route/` 三组件 + `composables/roadRoute/` 三文件；`views/MapLibre_GL.vue` 931 行——3.2-U/3.2-V/3.2-W 已把三个弹窗、底部工具坞、路径面板、结果卡、导航抽屉与 7 个工具面板全部抽出，均不再计入）。
4. 既有小瑕疵（拆分与 composable 化过程中确认，均非重构引入）：
   - 样式：`.btn-upload-shp-badge` 的绿色被 `.btn-submit` 蓝色渐变覆盖、`.btn-cancel` 无样式规则走 UA 默认；
   - 弹窗：`showXzqModal=true` 不会自动初始化行政区划级别列表、`clearAnimateLayers` 不复位动画徽章文案；
   - 状态：`clearMultiRoutes()` 只清列表不清计数（已由 3.2-P 解掉：计数改由 `multiRoutes.length` 派生，`resetRoute()` 一并清空；`clearMultiRoutes()` 仍只清地图与数据，不动结果卡）；
   - 逻辑：`getNetworkLevel()` 对非 `xzq_` 前缀且无 `shp_`/`upload` 的 id 直接返回 `shp`，level 枚举与名称语义两级兜底不可达；
   - 文案：1:1 分支越界提示为「起点坐标超出边界范围」，多点分支与选点处为「…超出路网边界范围」。
5. 空间索引页 `#controlBar`（top 20px）与 TabShell 悬浮胶囊（top 10px、z-index 2100）重叠，真实鼠标点「上一步/下一步」上半部落到胶囊上（3.1 起既有，需下移控制栏或抬层级）。
6. 本地 `localhost:8085` 后端未启动时，QIX/SBN/GiST 的要素几何请求全部 `ERR_CONNECTION_REFUSED`（环境问题，非前端缺陷）。
7. pgRouting 页「显示天地图底图」默认不勾选，叠加 `/get_geo_pg/geo/route/networks` 与 `/geo/route/range` 均 404（后端缺接口），进入该 tab 即是一张深色空图——观感像白屏，实为空态（3.2-B 回归时确认，非共享实例引入）。
8. `AStar3DRoute.vue` / `RoadRouteCalc.vue` 的模板根元素都写了 `class="leaflet-container"`，页面上 `.leaflet-container` 恒为 2，回归统计时应改用 `.map-adapter-host`（3.2-B 起既有，未改类名以免牵动样式）。
9. `RiverRouteCalc.vue` 已接入 adapter（3.2-C）；`public/js/river_route.js` 仍以代理壳方式运行，尚未改成直接面向 adapter 的写法。

## 五、开发与验证

```bash
npm install
npm run dev                                   # 3000 端口
npx vite build --outDir dist --emptyOutDir    # 验证构建（勿直接写 fungis/）
```

每阶段完成后的回归方式：构建通过 + 浏览器实测（路由/redirect、面板尺寸、canvas 数量、console error 计数）。