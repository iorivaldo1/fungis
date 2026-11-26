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

### 第三阶段：拆巨石组件，再做组件级合并 🚧 进行中

**1. `AStar3DRoute.vue` 拆分（只包壳 / 只搬不改）✅ 已完成**

| 子组件（`components/routing/`） | 行数 | 职责 |
| --- | --- | --- |
| `XzqBuildModal.vue` | 1015 | 行政区划裁剪建网：级别切换 / 搜索分页 / 6 阶段进度卡片 |
| `RouteControlPanel.vue` | 855 | 起终点、1:1 / 1:N / N:1、路网与范式选择 |
| `NavStepDrawer.vue` | 608 | 分步转向导航抽屉 |
| `NetworkManageModal.vue` | 511 | 已建路网管理：改名 / 重编译 / 删除 |
| `ShpUploadModal.vue` | 430 | SHP 文件夹 / 多选文件上传建网 |
| `HeapAnimPlayer.vue` | 392 | A* 堆动画演进控制栏 |
| `RouteResultPanel.vue` | 190 | 路径结果卡片（嵌在控制面板内） |

- 父页 6794 → **3927 行（−42%）**：模板 831 → 180，脚本 3552 → 3508，样式 2410 → 234（scoped 56 + 全局 178）。
- 地图 / 算法 / 路网状态全部留在父页：子组件只收只读 props 与 `defineModel`，动作一律 `emit` 外抛；`countByLevel` / `getNetworkLevel` / `getXzqItemFullName` 等纯函数以 props 传入。
- scoped 样式不穿透子组件，共用控件类（`.pick-btn` / `.btn-submit` / `.coord-input` / `.level-radio-*` 等）按需在组件内复制；三个弹窗迁出后父页约 300 行无消费者样式整段删除。
- 每刀验证：`npx vite build --outDir dist --emptyOutDir` + 浏览器实测（三弹窗开关、进度卡片、上传方案切换、整页布局），零 error 零 warn。

提交：`c4faa3b`、`a321d5d`、`1615861`、`6c0fe5f`

**2. 组件级真合并 🔲 未开始**

- 目标：`/algo/routing` 与 `/algo/spatial-index` 共享地图实例与步进状态机（`composables/useMapAdapter`、`useSpatialKnnStep`），实现同一坐标下 QIX / SBN / GiST 对比。

## 三、关键技术决定

| 决定 | 理由 |
| --- | --- |
| 第二阶段「合并」降级为 Tab 壳 | 在巨石未拆前直接重写合并，只会造出更大的新巨石；包壳 + redirect 风险最低、旧链接天然兼容 |
| 拆解优先于合并 | 拆出的子组件/composable 可立即复用，第三阶段真合并时才有干净的边界 |
| 抽屉宽度 360px（方案写 320） | `LocationTablePanel` 自带 `min-width: 310px`，320px 抽屉会裁切 |
| 工具坞用短标签文字而非新图标 | 复用现有零资产，8 个入口一眼可读；图标化留到统一图标库里做 |
| 3D 分组关闭 KeepAlive | 三个 WebGL 场景同时活动会叠加显存与瓦片请求，切换重载比缓存更划算 |
| 验证构建走 `--outDir dist` | `build.outDir: fungis` 有 6000+ 文件，Windows 上清空/写入会长时间卡死 |

## 四、已知遗留

1. `/tools/baidu-crs?tab=slice` 请求 GeoServer 影像矩阵集 `EPSG:99001:16` 全部 400——后端切片缺层级，非前端问题。
2. `MapLibre_GL.vue` 仍动态加载 jQuery 与 `public/Public/js/` 原生脚本，尚未替换为 Vue 公共组件（第三阶段最后一步）。
3. `AStar3DRoute.vue` 脚本仍有 3508 行（地图、路由、建网、动画逻辑全在父页），composable（`useAStarRoute` / `useNetworkBuild`）化未开始。
4. 拆分过程中确认的既有小瑕疵（非本次回归引入）：`.btn-upload-shp-badge` 的绿色被 `.btn-submit` 蓝色渐变覆盖、`.btn-cancel` 无样式规则走 UA 默认、`showXzqModal=true` 不会自动初始化行政区划列表、`clearAnimateLayers` 不复位动画徽章文案。

## 五、开发与验证

```bash
npm install
npm run dev                                   # 3000 端口
npx vite build --outDir dist --emptyOutDir    # 验证构建（勿直接写 fungis/）
```

每阶段完成后的回归方式：构建通过 + 浏览器实测（路由/redirect、面板尺寸、canvas 数量、console error 计数）。