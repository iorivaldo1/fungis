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

### 第三阶段：拆巨石组件，再做组件级合并 🚧 第二步已完成（空间索引三页），routing 页待做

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

**3.2 routing 页与空间索引共享地图 / 状态机 🚧 空间索引三页已共享，routing 页未接**

- 目标：`/algo/routing` 与 `/algo/spatial-index` 共享地图实例与步进状态机（`composables/map/useMapAdapter`），实现同一坐标下跨模块对比。

**3.2-A 地图实例适配器（空间索引三页）✅ 已完成**

| 文件 | 行数 | 职责 |
| --- | --- | --- |
| `composables/map/useMapAdapter.js` | 265 | 引擎级实例 registry、宿主 div 换挂、引用计数、叠置物 scope、`useSharedMapState` |
| `composables/spatial/useSpatialKnnMap.js` | 328 | `initMap()` 改 acquire（对外签名不变）、bbox 改页面级 LayerGroup、新增 `activateMap` / `deactivateMap` |
| `views/Algorithm/spatialKnn/SpatialKnnPage.vue` | 447 | `#mapDiv` 变 slot、`onActivated` / `onDeactivated`、查询点改共享 |

- 页面不再各自 `new`：`src` 内 `new window.T.Map` 只剩 adapter 一处（`L.map` 两处留给 3.2-B）。
- 切 tab 不重建实例：宿主 div 在三个 `#mapDiv` 之间 `appendChild` 换挂 + `checkResize`，相机、瓦片缓存都保留。
- 叠置物按页隔离：每页一份 `T.LayerGroup` + scope 登记的 marker / highlight，失活时整组摘除；`spatialRender.mjs` 的模块级单例不再参与（共享地图下会让三页互相清空）。
- 查询点共享：`useSharedMapState('knn:query')`，QIX 填 104.5 切 SBN 仍为 104.5；队列 / 日志 / 历史仍各页一份。
- 跨引擎限制：天地图 `T.Map` 与 Leaflet `L.map` 无法互换，「同一实例」只在同引擎内成立。
- 验证：构建 8.47s 通过；浏览器回归 PASS（`.map-adapter-host` 恒为 1、可见 `#mapDiv` 唯一、换挂后 host 为同一节点、SBN/GiST 叠加 path 归零、切回 QIX 恢复 5 条、日志保留、零 error 零 Vue warning）；本地 8085 后端未启动导致要素几何请求被拒，与本次改动无关。

提交：`efb2015`

**3.2-B routing 页接入 🔲 未开始**

- 待接：`AStar3DRoute.vue` / `RoadRouteCalc.vue` 共一份 Leaflet 实例（需在 `ENGINE_IMPLS` 补 leaflet），`RiverRouteCalc.vue` 接天地图单例实现跨路由复用；A* 的 `maxBounds`、`preferCanvas: false` 是共享实例的硬配置。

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

## 四、已知遗留

1. `/tools/baidu-crs?tab=slice` 请求 GeoServer 影像矩阵集 `EPSG:99001:16` 全部 400——后端切片缺层级，非前端问题。
2. `MapLibre_GL.vue`（1463 行）仍动态加载 jQuery 与 `public/Public/js/` 原生脚本，尚未替换为 Vue 公共组件（第三阶段最后一步）。
3. 其它巨石未拆：`ThreeTianDiTu/terrainData.vue` 1453、`Leaflet/RoadRouteCalc.vue` 1518、`Cesium/CesiumMap.vue` 1306、`ServerAdmin/Status.vue` 1252、`Mobile/MapView.vue` 1219、`TianDiTu/DownloadWMTS.vue` 1188、`Cesium/ShaderMap.vue` 1137（原三个空间索引页已合并为单页 + 3 个 engine，不再计入）。
4. 既有小瑕疵（拆分与 composable 化过程中确认，均非重构引入）：
   - 样式：`.btn-upload-shp-badge` 的绿色被 `.btn-submit` 蓝色渐变覆盖、`.btn-cancel` 无样式规则走 UA 默认；
   - 弹窗：`showXzqModal=true` 不会自动初始化行政区划级别列表、`clearAnimateLayers` 不复位动画徽章文案；
   - 状态：`resetRoute()` 不复位 `resMultiCount` 文案（停留「N 条有效路径」），`clearMultiRoutes()` 只清列表不清计数；
   - 逻辑：`getNetworkLevel()` 对非 `xzq_` 前缀且无 `shp_`/`upload` 的 id 直接返回 `shp`，level 枚举与名称语义两级兜底不可达；
   - 文案：1:1 分支越界提示为「起点坐标超出边界范围」，多点分支与选点处为「…超出路网边界范围」。
5. 空间索引页 `#controlBar`（top 20px）与 TabShell 悬浮胶囊（top 10px、z-index 2100）重叠，真实鼠标点「上一步/下一步」上半部落到胶囊上（3.1 起既有，需下移控制栏或抬层级）。
6. 本地 `localhost:8085` 后端未启动时，QIX/SBN/GiST 的要素几何请求全部 `ERR_CONNECTION_REFUSED`（环境问题，非前端缺陷）。

## 五、开发与验证

```bash
npm install
npm run dev                                   # 3000 端口
npx vite build --outDir dist --emptyOutDir    # 验证构建（勿直接写 fungis/）
```

每阶段完成后的回归方式：构建通过 + 浏览器实测（路由/redirect、面板尺寸、canvas 数量、console error 计数）。