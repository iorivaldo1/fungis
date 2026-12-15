/**
 * pgrb_route_manager.js
 * 纯净矢量底图 (MapLibre GL) 路径规划、路网管理与 A* 演进动画公共业务模块
 * 架构规范：全异步非阻塞请求，纯净无 Emoji 科技风设计
 */

(function (window) {
    'use strict';

    const DEFAULT_CONFIG = {
        serverPort: '8080',
        _apiBaseUrl: null,
        _geoserverUrl: null,
        get apiBaseUrl() {
            if (this._apiBaseUrl !== null && this._apiBaseUrl !== undefined) return this._apiBaseUrl;
            // 线上生产环境 (如 https://www.fungis.site) 或走开发反向代理时使用同源相对路径
            if (typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.port === '3000')) {
                return '';
            }
            return `http://localhost:${this.serverPort}`;
        },
        set apiBaseUrl(val) { this._apiBaseUrl = val; },
        get geoserverUrl() {
            if (this._geoserverUrl !== null && this._geoserverUrl !== undefined) return this._geoserverUrl;
            // 线上生产环境或走开发反向代理时使用同源相对路径
            if (typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.port === '3000')) {
                return '';
            }
            return `http://localhost:${this.serverPort}`;
        },
        set geoserverUrl(val) { this._geoserverUrl = val; },
        get routeDataManageApiBase() { return `${this.apiBaseUrl}/get_geo_pg/geo/route/data-manage`; },
        get xzqApiBase() { return `${this.apiBaseUrl}/get_geo_pg/geo/route/xzq`; },
        get pgrbApiBase() { return `${this.apiBaseUrl}/get_geo_pg/geo/route/pgrb`; },
        get wmtsTileUrl() {
            return `${this.geoserverUrl}/geoserver/gwc/service/wmts?` +
                'Request=GetTile&Service=WMTS&Version=1.0.0' +
                '&LAYER=basemap:sc_road&STYLE=&Format=image%2Fpng' +
                '&TILEMATRIXSET=EPSG%3A900913&TILEMATRIX=EPSG%3A900913%3A{z}' +
                '&TILEROW={y}&TILECOL={x}';
        },
        // 四川省地理范围 [西经, 南纬, 东经, 北纬]，精准限制瓦片请求视窗 (严格匹配 GeoServer basemap:sc_road 图层范围)
        wmtsBounds: [97.1649772, 26.0568985, 108.579466, 34.3658024]
    };

    const ROUTE_PALETTE = [
        '#38bdf8', '#f59e0b', '#10b981', '#ec4899', '#a855f7',
        '#06b6d4', '#84cc16', '#f97316', '#e11d48', '#14b8a6',
        '#8b5cf6', '#eab308'
    ];

    // 业务图层白名单：底图显隐只切换底图与官方要素图层，业务图层由各自模块管理
    const CUSTOM_LAYER_IDS = new Set([
        'wmts-roads-layer',
        'xzq-boundary-fill', 'xzq-boundary-outline', 'xzq-boundary-shader-layer',
        'route-single-casing', 'route-single-glow', 'route-single-core',
        'route-flow-shader-layer', 'route-rolling-dash-layer',
        'route-dash-casing', 'route-dash-layer',
        'route-multi-casing', 'route-multi-glow', 'route-multi-core',
        'nav-segment-halo', 'nav-segment-casing', 'nav-segment-core', 'nav-segment-pulse',
        'nav-segment-line-shader-layer', 'nav-node-beacon-shader-layer',
        'anim-edges-layer', 'anim-nodes-layer',
        'anim-optimal-glow', 'anim-optimal-core', 'anim-optimal-dash',
        'route-pins-3d-shader-layer', 'route-pins-halo', 'route-pins-core', 'route-pins-label'
    ]);

    /**
     * WmtsRoadManager - 独立 WMTS 背景道路切片与图层控制管理器
     * 架构职责：脱离路径规划引擎独立运行，负责 WMTS 瓦片加载、图层控制面板联动以及底图切换监听
     */
    class WmtsRoadManager {
        constructor() {
            this.map = null;
            this.config = Object.assign({}, DEFAULT_CONFIG);
            this.isInitialized = false;
            this.currentPbfTheme = 'standard';
            // 背景道路切片开关（由 Vue 图层控制面板通过 setVisible 驱动）
            this.roadsVisible = false;
            // 官方矢量底图显隐（由 Vue 底图控制条通过 setBaseMapVisible 驱动）
            this.baseMapVisible = true;
        }

        init(mapInstance, options = {}) {
            if (!mapInstance) {
                console.error('[WmtsRoadManager] 初始化失败: 未提供 maplibre-gl Map 实例');
                return;
            }
            this.map = mapInstance;
            if (options.serverPort) {
                this.config.serverPort = String(options.serverPort);
            }
            if (options.apiBaseUrl !== undefined) {
                this.config.apiBaseUrl = String(options.apiBaseUrl);
            }
            if (options.geoserverUrl !== undefined) {
                this.config.geoserverUrl = String(options.geoserverUrl);
            }
            if (options.wmtsBounds) {
                this.config.wmtsBounds = options.wmtsBounds;
            }

            this.ensureLayer();

            if (!this.isInitialized) {
                this.isInitialized = true;
                console.log('[WmtsRoadManager] 独立 WMTS 背景道路图层与图层控制模块初始化完成');
            }
        }

        ensureLayer() {
            const map = this.map;
            if (!map) return;

            // 1. WMTS 背景道路切片源 (设置四川省 bounds 保护，杜绝越界 400 瓦片请求)
            if (!map.getSource('wmts-roads-source')) {
                map.addSource('wmts-roads-source', {
                    type: 'raster',
                    tiles: [this.config.wmtsTileUrl],
                    tileSize: 256,
                    bounds: this.config.wmtsBounds
                });
            }

            // 2. WMTS 背景道路切片图层 (根据当前开关状态决定初始显隐，默认不开启)
            const isShowRoads = !!this.roadsVisible;

            if (!map.getLayer('wmts-roads-layer')) {
                map.addLayer({
                    id: 'wmts-roads-layer',
                    type: 'raster',
                    source: 'wmts-roads-source',
                    minzoom: 1,
                    maxzoom: 18,
                    paint: { 'raster-opacity': 0.85 },
                    layout: { visibility: isShowRoads ? 'visible' : 'none' }
                });
            } else {
                map.setLayoutProperty('wmts-roads-layer', 'visibility', isShowRoads ? 'visible' : 'none');
            }
        }

        setVisible(visible) {
            this.roadsVisible = !!visible;
            if (this.map && this.map.getLayer('wmts-roads-layer')) {
                this.map.setLayoutProperty('wmts-roads-layer', 'visibility', this.roadsVisible ? 'visible' : 'none');
            }
        }

        /**
         * 按当前 baseMapVisible 重设底图与官方要素图层显隐
         * 业务图层（路网、路线、导航、动画、图钉）不在白名单内，不受影响
         */
        applyBaseMapVisibility() {
            const map = this.map;
            if (!map) return;
            const style = map.getStyle();
            if (!style || !Array.isArray(style.layers)) return;
            style.layers.forEach(layer => {
                if (!CUSTOM_LAYER_IDS.has(layer.id) && layer.type !== 'background') {
                    map.setLayoutProperty(layer.id, 'visibility', this.baseMapVisible ? 'visible' : 'none');
                }
            });
        }

        // 官方矢量底图显隐（由 Vue 底图控制条通过 change 事件调用）
        setBaseMapVisible(visible) {
            this.baseMapVisible = !!visible;
            this.applyBaseMapVisibility();
        }

        // 矢量底图主题方案切换 (暗黑 / 标准 / 素色)
        setPbfTheme(theme) {
            if (!theme || this.currentPbfTheme === theme) return;
            if (!window.SMGI_STYLES || !window.SMGI_STYLES[theme]) return;
            this.currentPbfTheme = theme;
            const self = this;
            if (!self.map) return;

            self.map.setStyle(window.SMGI_STYLES[theme].style);
            self.map.once('styledata', () => {
                if (typeof window.addAllDecodedImagesToMap === 'function') {
                    window.addAllDecodedImagesToMap(self.map);
                }
                if (self.map.getLayer('背景')) {
                    self.map.setPaintProperty('背景', 'background-color', '#0b1120');
                    self.map.setPaintProperty('背景', 'background-opacity', 1);
                }
                const styleLayers = (self.map.getStyle() && self.map.getStyle().layers) || [];
                styleLayers.forEach(lyr => {
                    if (lyr.type === 'background') {
                        self.map.setPaintProperty(lyr.id, 'background-color', '#0b1120');
                        self.map.setPaintProperty(lyr.id, 'background-opacity', 1);
                    }
                });
                // 恢复 WMTS 图层
                self.ensureLayer();

                // 如果路线规划管理器已初始化，则恢复路线可视化
                if (window.PgrbRouteManager && window.PgrbRouteManager.isInitialized) {
                    window.PgrbRouteManager.registerArrowIcon();
                    window.PgrbRouteManager.setupAppSourcesAndLayers();
                    window.PgrbRouteManager.restoreActiveVisuals();
                }
            });
        }
    }

    class PgrbRouteManager {
        constructor() {
            this.map = null;
            this.config = Object.assign({}, DEFAULT_CONFIG);

            // 状态变量
            this.selectedLevelFilter = 'county';
            this.currentPbfTheme = 'standard';
            this.selectedNetworkId = '';
            this.networksList = [];
            this.editableNetworks = [];
            this.networksLoading = true;
            this.pickingMode = null; // 'start' | 'end' | null

            this.currentPinsGeojson = { type: 'FeatureCollection', features: [] };
            this.draggedPinId = null;

            this.startMarker = null;
            this.endMarker = null;
            this.currentRouteCoords = null;
            this.currentRouteData = null;
            this.currentBoundaryGeojson = null;
            this.boundaryGlowLayer = null;
            this.routeFlowShaderLayer = null;
            this.currentRouteShaderRoutes = [];
            this.routeShaderStyle = this.readRouteShaderStyle();
            this.pinModel3DLayer = null;
            this.currentPin3DItems = [];
            this.pinShaderStyle = this.readPinShaderStyle();
            this._routeShaderSyncBound = false;
            this._boundSingleRouteClick = this.onSingleRouteClick.bind(this);
            this._boundMultiRouteClick = this.onMultiRouteClick.bind(this);
            this._boundRouteMouseEnter = () => {
                if (this.map && !this.pickingMode && !this.isContinuousPicking) {
                    this.map.getCanvas().style.cursor = 'pointer';
                }
            };
            this._boundRouteMouseLeave = () => {
                if (this.map && !this.pickingMode && !this.isContinuousPicking) {
                    this.map.getCanvas().style.cursor = '';
                }
            };
            this.rollingDashLayer = null;
            this.currentMultiGeojson = { type: 'FeatureCollection', features: [] };
            this.currentMultiRoutesData = [];
            this.currentFocusedMultiIdx = 0;
            this.navSegmentLineLayer = null;
            this.navNodeBeaconLayer = null;
            this.currentNavSegmentGeojson = { type: 'FeatureCollection', features: [] };
            this.currentAnimEdgesGeojson = { type: 'FeatureCollection', features: [] };
            this.currentAnimNodesGeojson = { type: 'FeatureCollection', features: [] };
            this.currentAnimOptimalGeojson = { type: 'FeatureCollection', features: [] };
            this.currentAnimDashGeojson = { type: 'FeatureCollection', features: [] };
            this.routeVisibleBeforeAnim = null;
            this.currentWarningPopup = null;
            this.isOptimalPathDrawn = false;
            this.lastNavClickTime = 0;

            this.currentNetworkMeta = null;
            this.currentNetworkBoundary = null;
            this.currentParadigm = '1_to_1';
            this.multiDestPoints = [];
            this.multiOrigPoints = [];
            this.isContinuousPicking = false;

            // 路线面板 UI 镜像：起终点坐标与模式状态由管理器持有，DOM 输入框不再充当状态存储
            this.routeCoords = { startLng: '', startLat: '', endLng: '', endLat: '' };
            this.uiListeners = new Set();

            // 结果卡镜像：状态文案、单/多路线显隐与多路线列表都由 Vue 从快照派生
            this.routeResult = {
                visible: false,
                statusText: '未运行',
                statusColor: '#94a3b8',
                singleVisible: true,
                navActionVisible: false,
                multiVisible: false,
                multiRoutes: [],
                selectedIdx: 0,
                distanceText: '-- km',
                nodesText: '-- → --'
            };
            this.isPlanning = false;

            // 动画状态
            this.currentAnimateData = null;
            this.currentAnimationFrames = [];
            this.animStepIndex = 0;
            this.isAnimPlaying = false;
            this.animTimer = null;
            this.animSpeed = 40;

            // 导航抽屉 / 动画控制条 / 路线显隐的 UI 镜像（Vue 只渲染，管理器不再直写 DOM）
            this.navDrawer = {
                visible: false,
                subtitle: '正在分析路线拓扑...',
                progressText: '步骤 1 / --',
                prevDisabled: true,
                nextDisabled: true,
                cards: []
            };
            this.animBar = {
                visible: false,
                busy: false,
                label: '分析演进',
                playing: false,
                playLabel: '播放',
                badgeText: '准备中',
                badgeCls: 'anim-badge-idle',
                stepCur: 0,
                stepTotal: 0,
                progress: 0,
                speedMs: 40,
                nodeInfoText: '--'
            };
            this.routeVisible = true;

            // 路网下拉镜像：级别胶囊与选项列表由 Vue 渲染，管理器只给过滤后的纯数据
            this.networkUi = {
                level: this.selectedLevelFilter,
                loading: !!this.networksLoading,
                selectedId: '',
                emptyTip: '',
                options: []
            };

            // 路网管理弹窗镜像：级别过滤与表格行由 Vue 渲染，revision 驱动本地重建
            this.manageUi = {
                visible: false,
                level: 'county',
                rows: [],
                revision: 0
            };

            // 导航状态
            this.currentNavGuideCache = null;
            this.currentNavStepIdx = 0;
            this.navAbortController = null;
            this.isNavGuideFetching = false;
            this.navHighlightMarker = null;

            // 缓存
            this.xzqListCache = new Map();

            // 行政区划相交新建路网状态
            this.currentXzqLevel = 'town';
            this.xzqLevels = [];
            this.xzqFields = [];
            this.xzqList = [];
            this.selectedXzqItem = null;
            this.xzqPage = 1;
            this.xzqPageSize = 100;
            this.xzqTotal = 0;
            this.xzqHasMore = false;
            this.xzqListLoading = false;
            this.isXzqLoadingMore = false;
            this.searchDebounceTimer = null;

            // 行政区建网弹窗镜像：级别、列表、选中项与提示语由 Vue 渲染
            this.xzqUi = {
                visible: false,
                levels: [],
                level: this.currentXzqLevel,
                levelLoading: false,
                levelError: '',
                keyword: '',
                loading: false,
                loadingMore: false,
                tip: '',
                fields: [],
                rows: [],
                total: 0,
                hasMore: false,
                emptyTip: '',
                emptyTipError: false,
                selected: null,
                msg: { visible: false, color: '#38bdf8', text: '' },
                submitting: false
            };

            // 上传 SHP 状态
            this.uploadMode = 'folder'; // 'folder' | 'files'
            this.detectedShpFile = null;
            this.detectedMatchedFiles = [];

            // 上传 SHP 弹窗镜像：模式、表单、汇总与进度文案由 Vue 渲染
            this.uploadUi = {
                visible: false,
                mode: 'folder',
                summary: { visible: false, color: '#38bdf8', text: '' },
                msg: { visible: false, color: '#38bdf8', text: '' },
                form: { id: '', name: '', encoding: 'GBK' },
                submitting: false,
                submitText: '上传并编译为 V3 路网'
            };

            this.isInitialized = false;
        }

        init(mapInstance, options = {}) {
            if (!mapInstance) {
                console.error('[PgrbRouteManager] 初始化失败: 未提供 maplibre-gl Map 实例');
                return;
            }
            if (this.isInitialized) return;
            this.isInitialized = true;
            this.map = mapInstance;
            if (options.serverPort) {
                this.config.serverPort = String(options.serverPort);
            }
            if (options.apiBaseUrl !== undefined) {
                this.config.apiBaseUrl = String(options.apiBaseUrl);
            }
            if (options.geoserverUrl !== undefined) {
                this.config.geoserverUrl = String(options.geoserverUrl);
            }

            try {
                this.selectedNetworkId = localStorage.getItem('pgrb_last_network_id') || '';
            } catch (e) { }

            this.routeShaderStyle = this.readRouteShaderStyle();
            this.pinShaderStyle = this.readPinShaderStyle();
            this.bindRouteShaderStyleSync();
            this.setupAppSourcesAndLayers();
            this.bindDOMEvents();
            this.bindMapEvents();
            this.updateMarkers(); // 初始如有预设坐标立即渲染 3D WebGL 模型图钉
            this._emitUi();

            // 全异步拉取路网数据，不阻塞主线程
            this.fetchRoadNetworks(this.selectedNetworkId || null);

            console.log('[PgrbRouteManager] 模块初始化完成 (全异步双轨架构)');
        }

        readRouteShaderStyle() {
            try {
                const raw = localStorage.getItem('fungis_route_shader_style');
                if (raw === 'flow_pulse' || raw === 'comet_trail' || raw === 'chevron_ribbon') {
                    return raw;
                }
            } catch (e) { }
            return 'flow_pulse';
        }

        setRouteShaderStyle(style) {
            const normalized = (style === 'comet_trail' || style === 'chevron_ribbon') ? style : 'flow_pulse';
            this.routeShaderStyle = normalized;
            if (this.routeFlowShaderLayer) {
                this.routeFlowShaderLayer.setEffectMode(normalized);
            }
        }

        readPinShaderStyle() {
            try {
                const raw = localStorage.getItem('fungis_pin_shader_style');
                if (raw === 'crystal_beacon' || raw === 'holo_pillar' || raw === 'cyber_pin') {
                    return raw;
                }
            } catch (e) { }
            return 'crystal_beacon';
        }

        setPinShaderStyle(style) {
            const normalized = (style === 'holo_pillar' || style === 'cyber_pin') ? style : 'crystal_beacon';
            this.pinShaderStyle = normalized;
            if (this.pinModel3DLayer) {
                this.pinModel3DLayer.setModelMode(normalized);
            }
        }

        bindRouteShaderStyleSync() {
            if (this._routeShaderSyncBound || typeof window === 'undefined') return;
            this._routeShaderSyncBound = true;
            window.addEventListener('fungis:route-shader-change', (event) => {
                const nextStyle = event && event.detail && event.detail.style;
                if (nextStyle) this.setRouteShaderStyle(nextStyle);
            });
            window.addEventListener('fungis:pin-shader-change', (event) => {
                const nextStyle = event && event.detail && event.detail.style;
                if (nextStyle) this.setPinShaderStyle(nextStyle);
            });
            window.addEventListener('storage', (event) => {
                if (event && event.key === 'fungis_route_shader_style') {
                    this.setRouteShaderStyle(event.newValue || 'flow_pulse');
                } else if (event && event.key === 'fungis_pin_shader_style') {
                    this.setPinShaderStyle(event.newValue || 'crystal_beacon');
                }
            });
        }

        syncRouteFlowShader(routes) {
            this.currentRouteShaderRoutes = Array.isArray(routes) ? routes : [];
            if (this.routeFlowShaderLayer) {
                this.routeFlowShaderLayer.setEffectMode(this.routeShaderStyle);
                this.routeFlowShaderLayer.setRoutes(this.currentRouteShaderRoutes);
            }
        }

        // 静态箭头图标已由规划路径动态 Shader 替代，保留空方法兼容底图主题切换回调
        registerArrowIcon() { }

        setupAppSourcesAndLayers() {
            const map = this.map;
            if (!map) return;

            // 1. WMTS 背景道路切片源与图层 (优先委托给独立 WmtsRoadManager 维护)
            if (window.WmtsRoadManager) {
                window.WmtsRoadManager.ensureLayer();
            } else {
                if (!map.getSource('wmts-roads-source')) {
                    map.addSource('wmts-roads-source', {
                        type: 'raster',
                        tiles: [this.config.wmtsTileUrl],
                        tileSize: 256,
                        bounds: this.config.wmtsBounds
                    });
                }
                if (!map.getLayer('wmts-roads-layer')) {
                    const isShowRoads = !!(window.WmtsRoadManager && window.WmtsRoadManager.roadsVisible);
                    map.addLayer({
                        id: 'wmts-roads-layer',
                        type: 'raster',
                        source: 'wmts-roads-source',
                        minzoom: 1,
                        maxzoom: 18,
                        paint: { 'raster-opacity': 0.85 },
                        layout: { visibility: isShowRoads ? 'visible' : 'none' }
                    });
                }
            }

            // 2. 区域边界动态发光 WebGL Shader 图层
            if (window.BoundaryGlowLayer) {
                if (!this.boundaryGlowLayer) {
                    this.boundaryGlowLayer = new window.BoundaryGlowLayer({
                        id: 'xzq-boundary-shader-layer',
                        lineWidth: 20.0,
                        speed: 68.0,
                        haloColor: [0.02, 0.52, 1.0],
                        coreColor: [0.22, 0.88, 1.0],
                        geojson: this.currentBoundaryGeojson
                    });
                } else {
                    this.boundaryGlowLayer.setGeoJson(this.currentBoundaryGeojson || null);
                }
                if (!map.getLayer('xzq-boundary-shader-layer')) {
                    map.addLayer(this.boundaryGlowLayer);
                }
            } else {
                if (!map.getSource('xzq-boundary-source')) {
                    map.addSource('xzq-boundary-source', {
                        type: 'geojson',
                        data: this.currentBoundaryGeojson || { type: 'FeatureCollection', features: [] }
                    });
                }
                if (!map.getLayer('xzq-boundary-outline')) {
                    map.addLayer({
                        id: 'xzq-boundary-outline',
                        type: 'line',
                        source: 'xzq-boundary-source',
                        paint: {
                            'line-color': '#38bdf8',
                            'line-width': 3,
                            'line-opacity': 0.95
                        }
                    });
                }
            }

            const useRouteShader = Boolean(window.RouteFlowShaderLayer);

            // 3. 1:1 单路线数据源与交互热区图层（视觉由 RouteFlowShaderLayer 承担，保留微弱暗色描边与点击热区）
            if (!map.getSource('route-single-source')) {
                map.addSource('route-single-source', {
                    type: 'geojson',
                    data: { type: 'FeatureCollection', features: [] }
                });
            }
            if (!map.getLayer('route-single-casing')) {
                map.addLayer({
                    id: 'route-single-casing',
                    type: 'line',
                    source: 'route-single-source',
                    paint: {
                        'line-color': '#07162c',
                        'line-width': 12,
                        'line-opacity': useRouteShader ? 0.01 : 0.85
                    },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!useRouteShader && !map.getLayer('route-single-glow')) {
                map.addLayer({
                    id: 'route-single-glow',
                    type: 'line',
                    source: 'route-single-source',
                    paint: { 'line-color': '#0284c7', 'line-width': 16, 'line-opacity': 0.35 },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!map.getLayer('route-single-core')) {
                map.addLayer({
                    id: 'route-single-core',
                    type: 'line',
                    source: 'route-single-source',
                    paint: {
                        'line-color': '#38bdf8',
                        'line-width': useRouteShader ? 14 : 8,
                        'line-opacity': useRouteShader ? 0.01 : 1.0
                    },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }

            // 4. 1:N / N:1 多路线数据源与交互热区图层（静态箭头已移除，点击切换聚焦与导航仍由热区响应）
            if (!map.getSource('route-multi-source')) {
                map.addSource('route-multi-source', {
                    type: 'geojson',
                    data: this.currentMultiGeojson
                });
            }
            if (!useRouteShader && !map.getLayer('route-multi-glow')) {
                map.addLayer({
                    id: 'route-multi-glow',
                    type: 'line',
                    source: 'route-multi-source',
                    paint: {
                        'line-color': ['get', 'color'],
                        'line-width': ['case', ['boolean', ['get', 'selected'], false], 16, 12],
                        'line-opacity': ['case', ['boolean', ['get', 'selected'], false], 0.7, 0.3]
                    },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!map.getLayer('route-multi-core')) {
                map.addLayer({
                    id: 'route-multi-core',
                    type: 'line',
                    source: 'route-multi-source',
                    paint: {
                        'line-color': ['get', 'color'],
                        'line-width': useRouteShader
                            ? 14
                            : ['case', ['boolean', ['get', 'selected'], false], 7, 5],
                        'line-opacity': useRouteShader
                            ? 0.01
                            : ['case', ['boolean', ['get', 'selected'], false], 1.0, 0.7]
                    },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }

            // 4.5 规划路径动态流光 WebGL Shader 图层（统一覆盖 1:1 单路线与 1:N / N:1 多路线）
            if (useRouteShader) {
                if (!this.routeFlowShaderLayer) {
                    this.routeFlowShaderLayer = new window.RouteFlowShaderLayer({
                        id: 'route-flow-shader-layer',
                        baseWidth: 20.0,
                        elevationPx: 14.0,
                        effectMode: this.routeShaderStyle,
                        globalOpacity: 1.0
                    });
                } else {
                    this.routeFlowShaderLayer.setEffectMode(this.routeShaderStyle);
                }
                if (this.currentRouteShaderRoutes && this.currentRouteShaderRoutes.length > 0) {
                    this.routeFlowShaderLayer.setRoutes(this.currentRouteShaderRoutes);
                }
                if (!map.getLayer('route-flow-shader-layer')) {
                    map.addLayer(this.routeFlowShaderLayer);
                }
            }

            // 5. 吸附虚线图层 (采用 WebGL CustomLayer vs5/fs5 滚动发光虚线)
            if (window.RollingDashLineLayer) {
                if (!this.rollingDashLayer) {
                    this.rollingDashLayer = new window.RollingDashLineLayer({
                        id: 'route-rolling-dash-layer',
                        vs: window.vs5,
                        fs: window.fs5,
                        width: 5.0,
                        dashLength: 22.0,
                        dashRatio: 0.6,
                        speed: 40.0
                    });
                }
                if (!map.getLayer('route-rolling-dash-layer')) {
                    map.addLayer(this.rollingDashLayer);
                }
            }

            // 6. 导航当前段发光动画路径与节点 WebGL CustomLayer 图层 (纯 WebGL Shader 硬件加速)
            if (window.NavSegmentLineLayer) {
                if (!this.navSegmentLineLayer) {
                    this.navSegmentLineLayer = new window.NavSegmentLineLayer({
                        id: 'nav-segment-line-shader-layer',
                        lineWidth: 14.0,
                        elevationPx: 17.5,
                        speed: 52.0,
                        baseColor: [0.96, 0.62, 0.04, 0.95],
                        pulseColor: [1.0, 0.98, 0.75, 1.0]
                    });
                }
                if (!map.getLayer('nav-segment-line-shader-layer')) {
                    map.addLayer(this.navSegmentLineLayer);
                }
            }

            if (window.NavNodeBeaconLayer) {
                if (!this.navNodeBeaconLayer) {
                    this.navNodeBeaconLayer = new window.NavNodeBeaconLayer({
                        id: 'nav-node-beacon-shader-layer',
                        size: 64.0,
                        color: [0.98, 0.75, 0.14, 1.0]
                    });
                }
                if (!map.getLayer('nav-node-beacon-shader-layer')) {
                    map.addLayer(this.navNodeBeaconLayer);
                }
            }

            if (!map.getSource('nav-segment-source')) {
                map.addSource('nav-segment-source', {
                    type: 'geojson',
                    data: this.currentNavSegmentGeojson
                });
            }

            // 7. A* 演进动画图层（渲染叠序：待拓展金边/已出堆绿边 → 最优路径光晕与核心线 → 吸附虚线 → 顶点圆点）
            if (!map.getSource('anim-edges-source')) {
                map.addSource('anim-edges-source', {
                    type: 'geojson',
                    data: this.currentAnimEdgesGeojson
                });
            }
            if (!map.getLayer('anim-edges-layer')) {
                map.addLayer({
                    id: 'anim-edges-layer',
                    type: 'line',
                    source: 'anim-edges-source',
                    paint: {
                        'line-color': ['coalesce', ['get', 'color'], '#d97706'],
                        'line-width': ['coalesce', ['get', 'weight'], 3],
                        'line-opacity': ['coalesce', ['get', 'opacity'], 0.8]
                    },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!map.getSource('anim-optimal-source')) {
                map.addSource('anim-optimal-source', {
                    type: 'geojson',
                    data: this.currentAnimOptimalGeojson
                });
            }
            if (!map.getLayer('anim-optimal-glow')) {
                map.addLayer({
                    id: 'anim-optimal-glow',
                    type: 'line',
                    source: 'anim-optimal-source',
                    paint: { 'line-color': '#0284c7', 'line-width': 9, 'line-opacity': 0.55 },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!map.getLayer('anim-optimal-core')) {
                map.addLayer({
                    id: 'anim-optimal-core',
                    type: 'line',
                    source: 'anim-optimal-source',
                    paint: { 'line-color': '#38bdf8', 'line-width': 4.5, 'line-opacity': 1.0 },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!map.getSource('anim-optimal-dash-source')) {
                map.addSource('anim-optimal-dash-source', {
                    type: 'geojson',
                    data: this.currentAnimDashGeojson
                });
            }
            if (!map.getLayer('anim-optimal-dash')) {
                map.addLayer({
                    id: 'anim-optimal-dash',
                    type: 'line',
                    source: 'anim-optimal-dash-source',
                    paint: {
                        'line-color': '#38bdf8',
                        'line-width': 2.8,
                        'line-opacity': 0.92,
                        'line-dasharray': [2, 2]
                    },
                    layout: { 'line-cap': 'round', 'line-join': 'round' }
                });
            }
            if (!map.getSource('anim-nodes-source')) {
                map.addSource('anim-nodes-source', {
                    type: 'geojson',
                    data: this.currentAnimNodesGeojson
                });
            }
            if (!map.getLayer('anim-nodes-layer')) {
                map.addLayer({
                    id: 'anim-nodes-layer',
                    type: 'circle',
                    source: 'anim-nodes-source',
                    paint: {
                        'circle-color': ['coalesce', ['get', 'color'], '#3b82f6'],
                        'circle-radius': ['coalesce', ['get', 'radius'], 5],
                        'circle-stroke-color': ['coalesce', ['get', 'strokeColor'], '#1e3a8a'],
                        'circle-stroke-width': ['coalesce', ['get', 'strokeWidth'], 2],
                        'circle-opacity': 1.0
                    }
                });
            }

            // 7. 起终点与多点 3D 立体模型 WebGL2 着色器图层 + 透明交互热区 + 悬浮编号标签
            if (!map.getSource('route-pins-source')) {
                map.addSource('route-pins-source', {
                    type: 'geojson',
                    data: this.currentPinsGeojson
                });
            }
            // (1) 透明大热区环 (仅供鼠标悬停手势与拖拽拾取，不产生平面视觉干扰)
            if (!map.getLayer('route-pins-halo')) {
                map.addLayer({
                    id: 'route-pins-halo',
                    type: 'circle',
                    source: 'route-pins-source',
                    paint: {
                        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 16, 14, 22, 18, 26],
                        'circle-color': ['coalesce', ['get', 'color'], '#ef4444'],
                        'circle-opacity': 0.01
                    }
                });
            }
            // (2) 透明中心拖拽热区 (与拖拽 queryRenderedFeatures 保持兼容)
            if (!map.getLayer('route-pins-core')) {
                map.addLayer({
                    id: 'route-pins-core',
                    type: 'circle',
                    source: 'route-pins-source',
                    paint: {
                        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 12, 14, 18, 18, 22],
                        'circle-color': ['coalesce', ['get', 'color'], '#ef4444'],
                        'circle-opacity': 0.01
                    }
                });
            }
            // (3) 3D 立体模型程序化 WebGL2 图层 (renderingMode: '3d')
            if (typeof window.PinModel3DShaderLayer === 'function') {
                if (!this.pinModel3DLayer) {
                    this.pinModel3DLayer = new window.PinModel3DShaderLayer({
                        id: 'route-pins-3d-shader-layer',
                        baseRadiusPx: 15.0,
                        modelMode: this.pinShaderStyle
                    });
                } else {
                    this.pinModel3DLayer.setModelMode(this.pinShaderStyle);
                }
                if (this.currentPin3DItems && this.currentPin3DItems.length > 0) {
                    this.pinModel3DLayer.setPins(this.currentPin3DItems);
                }
                if (!map.getLayer('route-pins-3d-shader-layer')) {
                    map.addLayer(this.pinModel3DLayer);
                }
            }
            // (4) 多点模式悬浮编号标签 (Symbol Layer: D1, S1 等，抬升至 3D 模型顶端上方)
            if (!map.getLayer('route-pins-label')) {
                map.addLayer({
                    id: 'route-pins-label',
                    type: 'symbol',
                    source: 'route-pins-source',
                    filter: ['!', ['in', ['get', 'type'], ['literal', ['start', 'end']]]],
                    layout: {
                        'text-field': ['get', 'label'],
                        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 10.5, 14, 11.5, 18, 13],
                        'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold', 'sans-serif'],
                        'text-offset': [0, -2.5],
                        'text-anchor': 'bottom',
                        'text-allow-overlap': true,
                        'text-ignore-placement': true
                    },
                    paint: {
                        'text-color': '#f8fafc',
                        'text-halo-color': 'rgba(7, 15, 32, 0.92)',
                        'text-halo-width': 2.0,
                        'text-halo-blur': 0.4
                    }
                });
            }

            this.bindRouteInteractions();
            this.updateRouteVisibility();
        }

        restoreActiveVisuals() {
            const map = this.map;
            if (!map) return;

            // 1. 确保 WMTS 道路图层显隐与图层控制开关保持一致
            const isShowRoads = !!(window.WmtsRoadManager && window.WmtsRoadManager.roadsVisible);
            if (map.getLayer('wmts-roads-layer')) {
                map.setLayoutProperty('wmts-roads-layer', 'visibility', isShowRoads ? 'visible' : 'none');
            }

            // 2. 恢复行政边界数据
            if (this.currentBoundaryGeojson) {
                this.setXzqBoundaryData(this.currentBoundaryGeojson);
            }

            // 3. 恢复单路径数据
            if (this.currentRouteData && this.currentRouteData.geometry && map.getSource('route-single-source')) {
                map.getSource('route-single-source').setData(this.currentRouteData.geometry);
            }

            // 4. 恢复虚线数据
            if (this.currentDashGeojson && map.getSource('route-dash-source')) {
                map.getSource('route-dash-source').setData(this.currentDashGeojson);
            }

            // 5. 恢复多路线数据
            if (this.currentMultiGeojson && map.getSource('route-multi-source')) {
                map.getSource('route-multi-source').setData(this.currentMultiGeojson);
            }

            // 5.5 恢复规划路径动态流光 Shader 数据
            if (this.routeFlowShaderLayer) {
                this.routeFlowShaderLayer.setEffectMode(this.routeShaderStyle);
                this.routeFlowShaderLayer.setRoutes(this.currentRouteShaderRoutes || []);
            }

            // 6. 恢复导航高亮路段
            if (this.currentNavSegmentGeojson && map.getSource('nav-segment-source')) {
                map.getSource('nav-segment-source').setData(this.currentNavSegmentGeojson);
            }

            // 6.5 恢复 A* 演进动画边、顶点、最优路径与吸附虚线数据
            if (this.currentAnimEdgesGeojson && map.getSource('anim-edges-source')) {
                map.getSource('anim-edges-source').setData(this.currentAnimEdgesGeojson);
            }
            if (this.currentAnimNodesGeojson && map.getSource('anim-nodes-source')) {
                map.getSource('anim-nodes-source').setData(this.currentAnimNodesGeojson);
            }
            if (this.currentAnimOptimalGeojson && map.getSource('anim-optimal-source')) {
                map.getSource('anim-optimal-source').setData(this.currentAnimOptimalGeojson);
            }
            if (this.currentAnimDashGeojson && map.getSource('anim-optimal-dash-source')) {
                map.getSource('anim-optimal-dash-source').setData(this.currentAnimDashGeojson);
            }

            // 7. 恢复起终点与多点 3D 模型 WebGL 数据
            if (this.pinModel3DLayer) {
                this.pinModel3DLayer.setModelMode(this.pinShaderStyle);
            }
            this.updateMarkers();

            // 8. 恢复路线可见性
            this.updateRouteVisibility();

            // 9. 若官方矢量底图当前被关闭，则按白名单重新隐藏（真值归 WmtsRoadManager）
            const wmts = window.WmtsRoadManager;
            if (wmts && wmts.baseMapVisible === false) {
                wmts.applyBaseMapVisibility();
            }
        }

        bindRouteInteractions() {
            const map = this.map;
            if (!map) return;

            map.off('click', 'route-single-core', this._boundSingleRouteClick);
            map.on('click', 'route-single-core', this._boundSingleRouteClick);

            map.off('click', 'route-multi-core', this._boundMultiRouteClick);
            map.on('click', 'route-multi-core', this._boundMultiRouteClick);

            map.off('mouseenter', 'route-single-core', this._boundRouteMouseEnter);
            map.on('mouseenter', 'route-single-core', this._boundRouteMouseEnter);
            map.off('mouseleave', 'route-single-core', this._boundRouteMouseLeave);
            map.on('mouseleave', 'route-single-core', this._boundRouteMouseLeave);

            map.off('mouseenter', 'route-multi-core', this._boundRouteMouseEnter);
            map.on('mouseenter', 'route-multi-core', this._boundRouteMouseEnter);
            map.off('mouseleave', 'route-multi-core', this._boundRouteMouseLeave);
            map.on('mouseleave', 'route-multi-core', this._boundRouteMouseLeave);
        }

        onSingleRouteClick(e) {
            if (e && e.originalEvent) e.originalEvent.stopPropagation();
            const now = Date.now();
            if (now - this.lastNavClickTime < 350) return;
            this.lastNavClickTime = now;
            if (this.currentRouteData) {
                this.triggerNavigationGuide(this.currentRouteData);
            }
        }

        onMultiRouteClick(e) {
            if (e && e.originalEvent) e.originalEvent.stopPropagation();
            const now = Date.now();
            if (now - this.lastNavClickTime < 350) return;
            this.lastNavClickTime = now;

            const f = e.features && e.features[0];
            if (f && f.properties && f.properties.routeIdx !== undefined) {
                const idx = parseInt(f.properties.routeIdx, 10);
                this.focusRoute(idx);
                if (!this.navDrawer.visible) {
                    this.triggerNavigationGuide(this.currentRouteData);
                }
            }
        }

        updateRouteVisibility() {
            const isVisible = this.routeVisible !== false;
            const visibility = isVisible ? 'visible' : 'none';
            const routeLayers = [
                'route-single-casing', 'route-single-glow', 'route-single-core',
                'route-rolling-dash-layer',
                'route-dash-casing', 'route-dash-layer',
                'route-multi-casing', 'route-multi-glow', 'route-multi-core'
            ];
            routeLayers.forEach(id => {
                if (this.map && this.map.getLayer(id)) {
                    this.map.setLayoutProperty(id, 'visibility', visibility);
                }
            });
            if (this.routeFlowShaderLayer) {
                this.routeFlowShaderLayer.visible = isVisible;
                if (this.map) this.map.triggerRepaint();
            }
            if (this.navSegmentLineLayer) {
                this.navSegmentLineLayer.visible = isVisible;
                if (this.map) this.map.triggerRepaint();
            }
            if (this.navNodeBeaconLayer) {
                this.navNodeBeaconLayer.visible = isVisible;
                if (this.map) this.map.triggerRepaint();
            }
        }

        bindDOMEvents() {
            // 缩放层级文本由页面订阅 map 事件维护，此处不再重复监听

            // 规划模式切换、起终点选点、坐标输入弹窗与连续选点已迁到 Vue 模板事件，
            // 管理器只暴露 switchParadigm / togglePickMode / setRouteCoords / addDestPoint 等状态方法

            // 级别胶囊与路网下拉已迁到 Vue 模板事件，管理器只暴露 setLevelFilter / selectNetwork

            // 规划与重置已迁到 Vue 模板事件（@click="planRoute" / @click="resetRoute"）

            // 分析演进按钮、动画控制条、路线显隐与导航抽屉已迁到 Vue 模板事件，
            // 管理器只暴露 startRouteAnimation / toggleAnimPlayPause / navNextStep / setRouteVisible 等状态方法

            // 图层控制面板、路网切片开关、底图显隐与主题切换均已迁到 Vue
            // （useRouteNetwork / useBaseMapControl 直连 WmtsRoadManager）

            // 导航抽屉的开关、上一步/下一步/当前步、全览路线与键盘快捷键由 Vue 模板与下方 keydown 统一处理

            // 键盘快捷键监听 (左右方向键切换导航步骤)
            document.addEventListener('keydown', (e) => {
                if (!this.navDrawer.visible) return;
                if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    if (this.currentNavStepIdx > 0) {
                        e.preventDefault();
                        this.goToNavStep(this.currentNavStepIdx - 1, true);
                    }
                } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                    if (this.currentNavGuideCache && this.currentNavGuideCache.steps && this.currentNavStepIdx < this.currentNavGuideCache.steps.length - 1) {
                        e.preventDefault();
                        this.goToNavStep(this.currentNavStepIdx + 1, true);
                    }
                }
            });

            // 行政区建网、SHP 上传与管理弹窗均已迁到 Vue，弹窗内的输入与按钮不再在此绑定
        }

        bindMapEvents() {
            const map = this.map;
            map.on('click', (e) => {
                const lng = Number(e.lngLat.lng.toFixed(6));
                const lat = Number(e.lngLat.lat.toFixed(6));

                if (this.pickingMode) {
                    if (this.pickingMode === 'start') {
                        this.setRouteCoords({ startLng: String(lng), startLat: String(lat) }, false);
                    } else if (this.pickingMode === 'end') {
                        this.setRouteCoords({ endLng: String(lng), endLat: String(lat) }, false);
                    }
                    // 重新选点后，旧路径与吸附虚线立即重置失效
                    this.clearSingleRouteLayers();
                    this.updateMarkers();
                    this.resetPickingMode();
                    return;
                }

                if (this.isContinuousPicking === 'dests') {
                    this.addDestPoint(lng, lat);
                    return;
                }
                if (this.isContinuousPicking === 'origins') {
                    this.addOrigPoint(lng, lat);
                    return;
                }
            });

            // WebGL 3D 模型图钉悬浮光标与拖拽交互 (通过透明热区精准命中)
            const pinInteractiveLayers = ['route-pins-core', 'route-pins-halo'];
            pinInteractiveLayers.forEach(layerId => {
                map.on('mouseenter', layerId, () => {
                    if (!this.pickingMode && !this.isContinuousPicking && !this.draggedPinId) {
                        map.getCanvas().style.cursor = 'grab';
                    }
                });

                map.on('mouseleave', layerId, () => {
                    if (!this.draggedPinId) {
                        map.getCanvas().style.cursor = '';
                    }
                });

                map.on('mousedown', layerId, (e) => {
                    if (this.pickingMode || this.isContinuousPicking) return;
                    const features = map.queryRenderedFeatures(e.point, { layers: ['route-pins-core', 'route-pins-halo'] });
                    if (!features || !features.length) return;
                    const f = features[0];
                    const pinId = f.properties && f.properties.id;
                    if (pinId === 'start' || pinId === 'end') {
                        this.draggedPinId = pinId;
                        map.dragPan.disable();
                        map.getCanvas().style.cursor = 'grabbing';
                        e.preventDefault();
                    }
                });
            });

            map.on('mousemove', (e) => {
                if (!this.draggedPinId) return;
                const lng = Number(e.lngLat.lng.toFixed(6));
                const lat = Number(e.lngLat.lat.toFixed(6));
                if (this.draggedPinId === 'start') {
                    this.setRouteCoords({ startLng: String(lng), startLat: String(lat) }, false);
                } else if (this.draggedPinId === 'end') {
                    this.setRouteCoords({ endLng: String(lng), endLat: String(lat) }, false);
                }
                this.updatePinsGeojson();
                this.updateDashlineEndpoints();
            });

            window.addEventListener('mouseup', () => {
                if (this.draggedPinId) {
                    this.draggedPinId = null;
                    map.dragPan.enable();
                    map.getCanvas().style.cursor = '';
                }
            });
        }

        // ==========================================
        // 核心异步逻辑：拉取路网元数据与边界
        // ==========================================
        async fetchRoadNetworks(targetSelectId = null) {
            this.networksLoading = true;
            this.updateNetworkDropdown();

            try {
                let listData = [];
                try {
                    const pgrbRes = await fetch(`${this.config.pgrbApiBase}/list?level=all`).then(r => r.json());
                    if (pgrbRes.code === 200 && Array.isArray(pgrbRes.data) && pgrbRes.data.length > 0) {
                        listData = pgrbRes.data.map(p => ({
                            id: p.networkId,
                            networkId: p.networkId,
                            name: p.networkName,
                            networkName: p.networkName,
                            level: p.level,
                            fileName: p.fileName,
                            fileSize: p.fileSize,
                            fileSizeFmt: p.fileSizeFmt,
                            nodeCount: p.nodeCount,
                            edgeCount: p.edgeCount,
                            pointCount: p.pointCount,
                            centerLng: p.centerLng,
                            centerLat: p.centerLat,
                            defaultZoom: p.defaultZoom || 15,
                            buildTime: p.buildTime
                        }));
                    }
                } catch (e) {
                    console.warn('[PgrbRouteManager] 获取服务端 PGRB 列表失败，回退历史接口:', e);
                }

                if (listData.length === 0) {
                    const res = await fetch(`${this.config.routeDataManageApiBase}/networks?mode=3d`).then(r => r.json());
                    if (res.code === 200 && Array.isArray(res.data)) {
                        listData = res.data;
                    }
                }

                this.networksList = await this.enrichNetworksWithFullName(listData);
                this.editableNetworks = JSON.parse(JSON.stringify(this.networksList));
                this.networksLoading = false;
                this.updateNetworkDropdown(targetSelectId, true);
                // 路网管理弹窗开着时跟随刷新表格
                if (this.manageUi.visible) this.renderManageTable();
            } catch (err) {
                console.error('[PgrbRouteManager] 加载路网列表异常:', err);
                this.networksLoading = false;
                this.updateNetworkDropdown();
            }
        }

        async enrichNetworksWithFullName(rawList) {
            if (!Array.isArray(rawList)) return [];
            return rawList.map(net => {
                if (net.id === 'shjd_road' && (!net.name || !net.name.includes('市'))) {
                    return { ...net, name: '成都市成华区沙河街道' };
                }
                return { ...net };
            });
        }

        getNetworkLevel(net) {
            if (!net) return 'county';
            if (net.level) return net.level;
            const id = (net.id || '').toLowerCase();
            if (id.startsWith('xzq_city_')) return 'city';
            if (id.startsWith('xzq_county_')) return 'county';
            if (id.startsWith('xzq_town_')) return 'town';
            if (id.startsWith('xzq_village_')) return 'village';
            if (id.startsWith('shp_') || id.includes('shp')) return 'shp';
            return 'county';
        }

        getFilteredNetworks() {
            if (!Array.isArray(this.networksList)) return [];
            return this.networksList.filter(net => this.getNetworkLevel(net) === this.selectedLevelFilter);
        }

        updateNetworkDropdown(targetSelectId = null, triggerLoad = true) {
            const filtered = this.getFilteredNetworks();

            if (this.networksLoading) {
                this.selectedNetworkId = '';
                this.setNetwork({ level: this.selectedLevelFilter, loading: true, selectedId: '', emptyTip: '', options: [] });
                return;
            }

            if (filtered.length === 0) {
                const emptyTip = this.selectedLevelFilter === 'shp'
                    ? '当前暂无自定义 SHP 路网配置，请在“路网管理”中上传添加'
                    : '当前级别暂无立体路网配置';
                this.selectedNetworkId = '';
                this.setNetwork({ level: this.selectedLevelFilter, loading: false, selectedId: '', emptyTip, options: [] });
                if (triggerLoad) this.loadRoadNetworkRange(null);
                return;
            }

            if (targetSelectId && filtered.some(n => n.id === targetSelectId)) {
                this.selectedNetworkId = targetSelectId;
            } else if (this.selectedNetworkId && filtered.some(n => n.id === this.selectedNetworkId)) {
                // keep current
            } else {
                this.selectedNetworkId = filtered[0].id;
            }

            this.setNetwork({
                level: this.selectedLevelFilter,
                loading: false,
                selectedId: this.selectedNetworkId,
                emptyTip: '',
                options: filtered.map(net => ({ value: net.id, label: net.name }))
            });
            if (triggerLoad) {
                try { localStorage.setItem('pgrb_last_network_id', this.selectedNetworkId); } catch (e) { }
                this.loadRoadNetworkRange(this.selectedNetworkId);
            }
        }

        // 级别切换：镜像先走，随后清空路线与重建下拉
        setLevel(lvl) {
            this.selectedLevelFilter = lvl;
            this.setNetwork({ level: lvl });
        }

        setLevelFilter(lvl) {
            this.setLevel(lvl);
            this.currentRouteCoords = null;
            this.currentRouteData = null;
            this.currentDashGeojson = null;
            if (this.rollingDashLayer) {
                this.rollingDashLayer.clear();
            }
            this.resetRoute();
            this.updateNetworkDropdown();
        }

        // 下拉选路网（Vue change 事件入口）
        selectNetwork(networkId) {
            this.selectedNetworkId = networkId || '';
            try { localStorage.setItem('pgrb_last_network_id', this.selectedNetworkId); } catch (e) { }
            this.currentRouteCoords = null;
            this.currentRouteData = null;
            this.currentDashGeojson = null;
            if (this.rollingDashLayer) {
                this.rollingDashLayer.clear();
            }
            this.resetRoute();
            this.loadRoadNetworkRange(this.selectedNetworkId);
            this.setNetwork({ selectedId: this.selectedNetworkId });
        }

        async loadRoadNetworkRange(networkId) {
            this.currentNetworkMeta = null;
            this.currentNetworkBoundary = null;
            this.currentRouteCoords = null;
            this.currentRouteData = null;
            this.currentDashGeojson = null;
            if (this.rollingDashLayer) {
                this.rollingDashLayer.clear();
            }
            this.resetRoute();
            this.clearXzqBoundaryData();
            if (!networkId) return;

            try {
                const targetNet = Array.isArray(this.networksList) ? this.networksList.find(n => n.id === networkId) : null;
                const metaUrl = `${this.config.pgrbApiBase}/meta?networkId=${encodeURIComponent(networkId)}`;
                const boundaryUrl = `${this.config.pgrbApiBase}/boundary-binary?networkId=${encodeURIComponent(networkId)}`;

                const [metaResp, boundaryResp] = await Promise.all([
                    fetch(metaUrl),
                    fetch(boundaryUrl)
                ]);

                if (metaResp.ok) {
                    const res = await metaResp.json();
                    if (res.code === 200 && res.data) {
                        this.currentNetworkMeta = res.data;
                    }
                }

                if (boundaryResp.ok) {
                    const boundaryBuf = await boundaryResp.arrayBuffer();
                    const isBoundaryBinary = window.BoundaryRouteDecode && (
                        (BoundaryRouteDecode.isPGBB && BoundaryRouteDecode.isPGBB(boundaryBuf)) ||
                        (BoundaryRouteDecode.isPGRR && BoundaryRouteDecode.isPGRR(boundaryBuf))
                    );
                    if (boundaryBuf && boundaryBuf.byteLength >= 16 && isBoundaryBinary) {
                        this.currentNetworkBoundary = BoundaryRouteDecode.decodeBoundary(boundaryBuf);
                    }
                }

                if (this.currentNetworkMeta && this.currentNetworkMeta.bbox && this.map) {
                    const b = this.currentNetworkMeta.bbox;
                    this.map.fitBounds([[b.minLng, b.minLat], [b.maxLng, b.maxLat]], { padding: 50, duration: 800 });
                } else if (targetNet && targetNet.centerLat && targetNet.centerLng && this.map) {
                    this.map.flyTo({ center: [targetNet.centerLng, targetNet.centerLat], zoom: targetNet.defaultZoom || 15, duration: 800 });
                }

                const boundaryGeo = this.currentNetworkBoundary ? this.currentNetworkBoundary.geojson : (this.currentNetworkMeta && this.currentNetworkMeta.boundaryGeoJSON);
                if (this.map && boundaryGeo) {
                    this.setXzqBoundaryData(boundaryGeo);
                }
            } catch (err) {
                console.error('[PgrbRouteManager] 加载路网元数据或边界失败:', err);
            }
        }

        setXzqBoundaryData(geojson) {
            this.currentBoundaryGeojson = geojson || null;
            if (this.boundaryGlowLayer) {
                this.boundaryGlowLayer.setGeoJson(this.currentBoundaryGeojson);
            }
            if (this.map && this.map.getSource('xzq-boundary-source')) {
                this.map.getSource('xzq-boundary-source').setData(geojson || { type: 'FeatureCollection', features: [] });
            }
        }

        clearXzqBoundaryData() {
            this.setXzqBoundaryData(null);
        }

        isPointInCurrentBoundary(lng, lat) {
            if (this.currentNetworkBoundary && typeof this.currentNetworkBoundary.contains === 'function') {
                return this.currentNetworkBoundary.contains(lng, lat);
            }
            if (this.currentNetworkMeta && this.currentNetworkMeta.bbox) {
                const b = this.currentNetworkMeta.bbox;
                return (lng >= b.minLng && lng <= b.maxLng && lat >= b.minLat && lat <= b.maxLat);
            }
            return true;
        }

        showBoundaryWarningPopup(pt, message) {
            const lng = Array.isArray(pt) ? (pt[0] > 50 ? pt[0] : pt[1]) : pt.lng;
            const lat = Array.isArray(pt) ? (pt[0] > 50 ? pt[1] : pt[0]) : pt.lat;
            if (lng == null || lat == null) return;

            if (this.currentWarningPopup) {
                this.currentWarningPopup.remove();
                this.currentWarningPopup = null;
            }

            this.currentWarningPopup = new maplibregl.Popup({
                closeButton: false,
                closeOnClick: true,
                className: 'boundary-warning-popup',
                offset: [0, -8]
            })
                .setLngLat([lng, lat])
                .setHTML(`<span>提示: ${message}</span>`)
                .addTo(this.map);
        }

        // ==========================================
        // 规划范式与选点
        // ==========================================
        switchParadigm(newParadigm) {
            if (this.currentParadigm === newParadigm) return;
            this.currentParadigm = newParadigm;
            this.resetPickingMode();
            this.stopContinuousPicking();
            // 分段控制器的 active、单/多点分组显隐均由 Vue 从 paradigm 派生
            this._emitUi();

            this.resetRoute();
        }

        togglePickMode(mode) {
            if (this.pickingMode === mode) {
                this.resetPickingMode();
                return;
            }
            this.pickingMode = mode;
            if (this.map) this.map.getContainer().classList.add('picking-cursor');
            this._emitUi();
        }

        resetPickingMode() {
            this.pickingMode = null;
            if (this.map && !this.isContinuousPicking) {
                this.map.getContainer().classList.remove('picking-cursor');
            }
            this._emitUi();
        }

        toggleContinuousPicking(target) {
            if (this.isContinuousPicking === target) {
                this.stopContinuousPicking();
                return;
            }
            this.isContinuousPicking = target;
            this.resetPickingMode();
            if (this.map) this.map.getContainer().classList.add('picking-cursor');
            this._emitUi();
        }

        stopContinuousPicking() {
            this.isContinuousPicking = false;
            if (this.map) this.map.getContainer().classList.remove('picking-cursor');
            this._emitUi();
        }

        // ==========================================
        // 路线面板状态桥 (Vue 侧只读快照 + 单向方法调用)
        // ==========================================
        getRouteCoords() {
            const num = (v) => {
                const n = parseFloat(v);
                return Number.isNaN(n) ? NaN : n;
            };
            return {
                startLng: num(this.routeCoords.startLng),
                startLat: num(this.routeCoords.startLat),
                endLng: num(this.routeCoords.endLng),
                endLat: num(this.routeCoords.endLat)
            };
        }

        setRouteCoords(patch, render = true) {
            Object.assign(this.routeCoords, patch);
            this._emitUi();
            if (render) this.updateMarkers();
        }

        // 结果卡状态：状态文案 / 单多路线显隐 / 多路线列表统一走这里，不再逐处写 DOM
        setRouteResult(patch) {
            Object.assign(this.routeResult, patch);
            this._emitUi();
        }

        setPlanning(planning) {
            this.isPlanning = !!planning;
            this._emitUi();
        }

        // 导航抽屉：是否展开、副标题、步骤计数、三张相邻步骤卡（前/当前/后）
        setNav(patch) {
            Object.assign(this.navDrawer, patch);
            this._emitUi();
        }

        // 动画控制条：显隐、请求按钮态、播放态、徽章文案与样式、进度、速度
        setAnim(patch) {
            Object.assign(this.animBar, patch);
            this._emitUi();
        }

        setRouteVisible(visible) {
            this.routeVisible = !!visible;
            this._emitUi();
            this.updateRouteVisibility();
        }

        // 路网级别与下拉选项
        setNetwork(patch) {
            Object.assign(this.networkUi, patch);
            this._emitUi();
        }

        // 路网管理弹窗状态
        setManage(patch) {
            Object.assign(this.manageUi, patch);
            this._emitUi();
        }

        getUiSnapshot() {
            return {
                paradigm: this.currentParadigm,
                pickingMode: this.pickingMode,
                continuousPicking: this.isContinuousPicking,
                coord: Object.assign({}, this.routeCoords),
                dests: this.multiDestPoints.map((pt) => ({ id: pt.id, lng: pt.lng, lat: pt.lat, color: pt.color })),
                origs: this.multiOrigPoints.map((pt) => ({ id: pt.id, lng: pt.lng, lat: pt.lat, color: pt.color })),
                planning: this.isPlanning,
                result: Object.assign({}, this.routeResult, {
                    multiRoutes: this.routeResult.multiRoutes.map((r) => Object.assign({}, r))
                }),
                routeVisible: this.routeVisible,
                nav: Object.assign({}, this.navDrawer, {
                    cards: this.navDrawer.cards.map((card) => Object.assign({}, card))
                }),
                anim: Object.assign({}, this.animBar),
                network: Object.assign({}, this.networkUi, {
                    options: this.networkUi.options.map((opt) => Object.assign({}, opt))
                }),
                manage: Object.assign({}, this.manageUi, {
                    rows: this.manageUi.rows.map((row) => Object.assign({}, row))
                }),
                xzq: Object.assign({}, this.xzqUi, {
                    levels: this.xzqUi.levels.map((lvl) => Object.assign({}, lvl)),
                    fields: this.xzqUi.fields.slice(),
                    rows: this.xzqUi.rows.map((row) => Object.assign({}, row, { cells: row.cells.slice() })),
                    selected: this.xzqUi.selected ? Object.assign({}, this.xzqUi.selected) : null,
                    msg: Object.assign({}, this.xzqUi.msg)
                }),
                upload: Object.assign({}, this.uploadUi, {
                    form: Object.assign({}, this.uploadUi.form),
                    summary: Object.assign({}, this.uploadUi.summary),
                    msg: Object.assign({}, this.uploadUi.msg)
                })
            };
        }

        // 面板与结果卡各自订阅同一份快照，任一订阅者解绑不影响其他模块
        subscribeUi(listener) {
            if (typeof listener !== 'function') return () => {};
            this.uiListeners.add(listener);
            return () => this.uiListeners.delete(listener);
        }

        _emitUi() {
            if (this.uiListeners.size === 0) return;
            const snapshot = this.getUiSnapshot();
            this.uiListeners.forEach((listener) => {
                try {
                    listener(snapshot);
                } catch (err) {
                    console.error('[PgrbRouteManager] UI 快照回调异常', err);
                }
            });
        }

        updatePinsGeojson() {
            const { startLng: sLng, startLat: sLat, endLng: eLng, endLat: eLat } = this.getRouteCoords();

            const features = [];
            const pin3DItems = [];
            if (!isNaN(sLng) && !isNaN(sLat)) {
                features.push({
                    type: 'Feature',
                    properties: { id: 'start', type: 'start', color: '#10b981', label: '起' },
                    geometry: { type: 'Point', coordinates: [sLng, sLat] }
                });
                pin3DItems.push({
                    id: 'start',
                    type: 'start',
                    lng: sLng,
                    lat: sLat,
                    color: '#10b981',
                    label: '起',
                    scale: 1.08,
                    phase: 0.0
                });
            }
            if (!isNaN(eLng) && !isNaN(eLat)) {
                features.push({
                    type: 'Feature',
                    properties: { id: 'end', type: 'end', color: '#ef4444', label: '终' },
                    geometry: { type: 'Point', coordinates: [eLng, eLat] }
                });
                pin3DItems.push({
                    id: 'end',
                    type: 'end',
                    lng: eLng,
                    lat: eLat,
                    color: '#ef4444',
                    label: '终',
                    scale: 1.08,
                    phase: 1.55
                });
            }
            this.multiDestPoints.forEach((pt, idx) => {
                features.push({
                    type: 'Feature',
                    properties: { id: `dest_${idx + 1}`, type: 'dest', color: pt.color, label: `D${idx + 1}` },
                    geometry: { type: 'Point', coordinates: [pt.lng, pt.lat] }
                });
                pin3DItems.push({
                    id: `dest_${idx + 1}`,
                    type: 'dest',
                    lng: pt.lng,
                    lat: pt.lat,
                    color: pt.color,
                    label: `D${idx + 1}`,
                    scale: 0.88,
                    phase: 0.9 + idx * 0.75
                });
            });
            this.multiOrigPoints.forEach((pt, idx) => {
                features.push({
                    type: 'Feature',
                    properties: { id: `orig_${idx + 1}`, type: 'orig', color: pt.color, label: `S${idx + 1}` },
                    geometry: { type: 'Point', coordinates: [pt.lng, pt.lat] }
                });
                pin3DItems.push({
                    id: `orig_${idx + 1}`,
                    type: 'orig',
                    lng: pt.lng,
                    lat: pt.lat,
                    color: pt.color,
                    label: `S${idx + 1}`,
                    scale: 0.88,
                    phase: 0.9 + idx * 0.75
                });
            });

            this.currentPinsGeojson = { type: 'FeatureCollection', features };
            this.currentPin3DItems = pin3DItems;
            if (this.map && this.map.getSource('route-pins-source')) {
                this.map.getSource('route-pins-source').setData(this.currentPinsGeojson);
            }
            if (this.pinModel3DLayer) {
                this.pinModel3DLayer.setModelMode(this.pinShaderStyle);
                this.pinModel3DLayer.setPins(pin3DItems);
            }
            // 面板文本、has-coord 样式与多点列表全部由 Vue 从该快照派生
            this._emitUi();
        }

        updateMarkers() {
            // 彻底销毁任何残留的 DOM Marker 元素
            if (this.startMarker) {
                this.startMarker.remove();
                this.startMarker = null;
            }
            if (this.endMarker) {
                this.endMarker.remove();
                this.endMarker = null;
            }
            // 全面使用 MapLibre GL 原生 WebGL 图层渲染 (route-pins-source)
            this.updatePinsGeojson();
            this.updateDashlineEndpoints();
        }

        updateDashlineEndpoints() {
            if (!this.currentRouteCoords || this.currentRouteCoords.length === 0) {
                if (this.rollingDashLayer) {
                    this.rollingDashLayer.clear();
                }
                return;
            }
            const firstCoord = this.currentRouteCoords[0];
            const lastCoord = this.currentRouteCoords[this.currentRouteCoords.length - 1];
            const panelCoords = this.getRouteCoords();
            const startLngLat = this.startMarker ? this.startMarker.getLngLat() : null;
            const endLngLat = this.endMarker ? this.endMarker.getLngLat() : null;
            const sLng = startLngLat ? startLngLat.lng : panelCoords.startLng;
            const sLat = startLngLat ? startLngLat.lat : panelCoords.startLat;
            const eLng = endLngLat ? endLngLat.lng : panelCoords.endLng;
            const eLat = endLngLat ? endLngLat.lat : panelCoords.endLat;

            const rollingLines = [];

            if (!isNaN(sLng) && !isNaN(sLat)) {
                // 起点到路线入口（绿色光带从起点流向路线）
                rollingLines.push({
                    coords: [[sLng, sLat], [firstCoord[0], firstCoord[1]]],
                    color: '#10b981'
                });
            }
            if (!isNaN(eLng) && !isNaN(eLat)) {
                // 路线末尾到终点（红色光带从路线尾节点流向终点）
                rollingLines.push({
                    coords: [[lastCoord[0], lastCoord[1]], [eLng, eLat]],
                    color: '#ef4444'
                });
            }
            if (this.rollingDashLayer) {
                this.rollingDashLayer.setLines(rollingLines);
            }
        }

        addDestPoint(lng, lat) {
            const idx = this.multiDestPoints.length;
            const color = ROUTE_PALETTE[idx % ROUTE_PALETTE.length];
            this.multiDestPoints.push({ id: `dest_${idx + 1}`, lng, lat, color });
            this.updatePinsGeojson();
        }

        removeDestPoint(idx) {
            this.multiDestPoints.splice(idx, 1);
            this.updatePinsGeojson();
        }

        clearDestPoints() {
            this.multiDestPoints = [];
            this.updatePinsGeojson();
        }

        addOrigPoint(lng, lat) {
            const idx = this.multiOrigPoints.length;
            const color = ROUTE_PALETTE[idx % ROUTE_PALETTE.length];
            this.multiOrigPoints.push({ id: `orig_${idx + 1}`, lng, lat, color });
            this.updatePinsGeojson();
        }

        removeOrigPoint(idx) {
            this.multiOrigPoints.splice(idx, 1);
            this.updatePinsGeojson();
        }

        clearOrigPoints() {
            this.multiOrigPoints = [];
            this.updatePinsGeojson();
        }

        resetRoute() {
            this.resetPickingMode();
            this.stopContinuousPicking();
            this.currentRouteCoords = null;
            this.currentRouteData = null;
            this.currentDashGeojson = null;
            if (this.rollingDashLayer) {
                this.rollingDashLayer.clear();
            }
            this.routeCoords = { startLng: '', startLat: '', endLng: '', endLat: '' };
            // 结果卡回到空态：显隐、文案与多路线列表全部由快照驱动
            this.setPlanning(false);
            this.setRouteResult({
                visible: false,
                statusText: '已重置',
                statusColor: '#38bdf8',
                singleVisible: true,
                navActionVisible: false,
                multiVisible: false,
                multiRoutes: [],
                selectedIdx: 0
            });
            this.clearSingleRouteLayers();
            this.clearMultiRoutes();
            this.updateMarkers();
            this.clearDestPoints();
            this.clearOrigPoints();
            this.clearNavHighlight();
            this.closeNavDrawer();
            // 重置时一并收起动画控制条，避免残留上一轮的演进结果
            this.stopAndClearAnimation();
            if (this.currentWarningPopup) {
                this.currentWarningPopup.remove();
                this.currentWarningPopup = null;
            }
        }

        clearSingleRouteLayers() {
            this.currentRouteCoords = null;
            this.currentRouteData = null;
            this.currentDashGeojson = null;
            if (this.map && this.map.getSource('route-single-source')) {
                this.map.getSource('route-single-source').setData({ type: 'FeatureCollection', features: [] });
            }
            this.syncRouteFlowShader([]);
            if (this.rollingDashLayer) {
                this.rollingDashLayer.clear();
            }
        }

        clearMultiRoutes() {
            this.currentRouteCoords = null;
            this.currentMultiRoutesData = [];
            this.currentMultiGeojson = { type: 'FeatureCollection', features: [] };
            if (this.map && this.map.getSource('route-multi-source')) {
                this.map.getSource('route-multi-source').setData({ type: 'FeatureCollection', features: [] });
            }
            this.syncRouteFlowShader([]);
            if (this.rollingDashLayer) {
                this.rollingDashLayer.clear();
            }
        }

        fitBoundsFromCoords(coords, padding = 60) {
            if (!this.map || !coords || coords.length === 0) return;
            let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
            coords.forEach(pt => {
                if (!pt) return;
                const lng = pt[0] > 50 ? pt[0] : pt[1];
                const lat = pt[0] > 50 ? pt[1] : pt[0];
                if (lng < minLng) minLng = lng;
                if (lng > maxLng) maxLng = lng;
                if (lat < minLat) minLat = lat;
                if (lat > maxLat) maxLat = lat;
            });
            if (minLng !== Infinity) {
                this.map.fitBounds([[minLng, minLat], [maxLng, maxLat]], { padding, duration: 800, maxZoom: 17.5 });
            }
        }

        // ==========================================
        // 核心寻径逻辑 (1:1, 1:N, N:1)
        // ==========================================
        async planRoute() {
            if (!this.selectedNetworkId) {
                alert('请先选择有效路网！');
                return;
            }

            this.setRouteResult({ visible: true, statusText: '计算中...', statusColor: '#38bdf8' });
            this.setPlanning(true);

            if (this.currentParadigm === '1_to_1') {
                const { startLng: sLng, startLat: sLat, endLng: eLng, endLat: eLat } = this.getRouteCoords();

                if (isNaN(sLng) || isNaN(sLat) || isNaN(eLng) || isNaN(eLat)) {
                    alert('请先在地图选点或输入有效起点终点坐标！');
                    this.setPlanning(false);
                    return;
                }

                if (!this.isPointInCurrentBoundary(sLng, sLat)) {
                    this.showBoundaryWarningPopup([sLng, sLat], '起点坐标超出路网边界');
                    this.setPlanning(false);
                    return;
                }

                if (!this.isPointInCurrentBoundary(eLng, eLat)) {
                    this.showBoundaryWarningPopup([eLng, eLat], '终点坐标超出路网边界');
                    this.setPlanning(false);
                    return;
                }

                const t0 = performance.now();
                try {
                    const resp = await fetch(`${this.config.pgrbApiBase}/plan-binary`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            networkId: this.selectedNetworkId,
                            startLng: sLng,
                            startLat: sLat,
                            endLng: eLng,
                            endLat: eLat,
                            directed: true
                        })
                    });

                    let planRes;
                    if (resp.ok) {
                        const arrayBuf = await resp.arrayBuffer();
                        if (window.BoundaryRouteDecode && BoundaryRouteDecode.isPGRP && BoundaryRouteDecode.isPGRP(arrayBuf)) {
                            const decodeFn = BoundaryRouteDecode.decodeRoutePath || BoundaryRouteDecode.decodeRoute;
                            planRes = decodeFn(arrayBuf);
                        } else {
                            planRes = JSON.parse(new TextDecoder().decode(arrayBuf));
                        }
                    } else {
                        try {
                            const errBuf = await resp.arrayBuffer();
                            if (window.BoundaryRouteDecode && BoundaryRouteDecode.isPGRP && BoundaryRouteDecode.isPGRP(errBuf)) {
                                const decodeFn = BoundaryRouteDecode.decodeRoutePath || BoundaryRouteDecode.decodeRoute;
                                planRes = decodeFn(errBuf);
                            } else {
                                planRes = JSON.parse(new TextDecoder().decode(errBuf));
                            }
                        } catch (e) {
                            planRes = { code: resp.status, message: `HTTP ${resp.status}` };
                        }
                    }

                    const t1 = performance.now();
                    const calcCostMs = (t1 - t0).toFixed(1);

                    if (planRes && (planRes.code === 200 || planRes.coordinates) && planRes.data) {
                        this.renderRouteResult(planRes, `${planRes.data.costTimeMs || calcCostMs} ms PGRP二进制算路`);
                    } else {
                        this.setPlanning(false);
                        this.setRouteResult({ statusText: (planRes && (planRes.msg || planRes.message)) || '规划失败', statusColor: '#ef4444' });
                    }
                } catch (e) {
                    this.setPlanning(false);
                    this.setRouteResult({ statusText: `请求异常: ${e.message}`, statusColor: '#ef4444' });
                }
            } else {
                // 1:N 或 N:1 批处理
                const is1toN = (this.currentParadigm === '1_to_n');
                const panelCoords = this.getRouteCoords();
                const centerLng = is1toN ? panelCoords.startLng : panelCoords.endLng;
                const centerLat = is1toN ? panelCoords.startLat : panelCoords.endLat;
                const targetPoints = is1toN ? this.multiDestPoints : this.multiOrigPoints;

                if (isNaN(centerLng) || isNaN(centerLat)) {
                    alert(`请先在地图选定中心${is1toN ? '起点' : '终点'}！`);
                    this.setPlanning(false);
                    return;
                }

                if (targetPoints.length === 0) {
                    alert(`请至少添加一个目标${is1toN ? '终点' : '起点'}！`);
                    this.setPlanning(false);
                    return;
                }

                const t0 = performance.now();
                try {
                    const planRes = await fetch(`${this.config.pgrbApiBase}/plan-batch`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            networkId: this.selectedNetworkId,
                            mode: is1toN ? '1_to_n' : 'n_to_1',
                            center: { lng: centerLng, lat: centerLat },
                            points: targetPoints.map((d, i) => ({ id: d.id, idx: i, lng: d.lng, lat: d.lat })),
                            directed: true
                        })
                    }).then(r => r.json());

                    const t1 = performance.now();
                    if (planRes && planRes.code === 200 && planRes.data && planRes.data.routes) {
                        this.renderMultiRoutesResult(planRes.data.routes, `${(t1 - t0).toFixed(1)} ms`, this.currentParadigm);
                    } else {
                        this.setPlanning(false);
                        this.setRouteResult({ statusText: (planRes && planRes.message) || '规划失败', statusColor: '#ef4444' });
                    }
                } catch (e) {
                    this.setPlanning(false);
                    this.setRouteResult({ statusText: `请求异常: ${e.message}`, statusColor: '#ef4444' });
                }
            }
        }

        renderRouteResult(res, costStr) {
            this.setPlanning(false);
            this.clearMultiRoutes();
            this.clearNavHighlight();
            this.closeNavDrawer();
            // 1:1 结果卡：显示“全线里程 + 节点”行，隐藏多路线汇总
            this.setRouteResult({ singleVisible: true, multiVisible: false });

            if (res && (res.code === 200 || res.coordinates) && this.map) {
                const resData = res.data || res;
                this.setRouteResult({
                    statusText: `规划成功 (${costStr})`,
                    statusColor: '#10b981',
                    distanceText: `${(resData.totalDistance / 1000).toFixed(2)} km`,
                    nodesText: `${resData.startNode || '-'} -> ${resData.endNode || '-'}`
                });

                this.clearSingleRouteLayers();

                // 健壮提取路径折线坐标数组 (兼容 geometry.coordinates, geometry.features, 或顶层 coordinates)
                let coords = [];
                if (resData.geometry && Array.isArray(resData.geometry.coordinates)) {
                    coords = resData.geometry.coordinates;
                } else if (Array.isArray(resData.coordinates)) {
                    coords = resData.coordinates;
                } else if (resData.geometry && Array.isArray(resData.geometry.features) && resData.geometry.features[0]) {
                    coords = resData.geometry.features[0].geometry.coordinates;
                } else if (resData.pathCoordinates) {
                    coords = resData.pathCoordinates;
                }
                this.currentRouteCoords = coords;

                // 构造 MapLibre GL 官方标准的 FeatureCollection
                const geojson = {
                    type: 'FeatureCollection',
                    features: [{
                        type: 'Feature',
                        properties: { totalDistance: resData.totalDistance },
                        geometry: {
                            type: 'LineString',
                            coordinates: coords
                        }
                    }]
                };

                this.currentRouteData = {
                    coordinates: coords,
                    totalDistance: resData.totalDistance,
                    geometry: geojson,
                    startNode: resData.startNode,
                    endNode: resData.endNode
                };

                if (this.map.getSource('route-single-source')) {
                    this.map.getSource('route-single-source').setData(geojson);
                }

                this.syncRouteFlowShader(coords && coords.length >= 2 ? [{
                    coords: coords,
                    color: '#38bdf8',
                    weight: 1.0,
                    opacity: 1.0,
                    selected: true
                }] : []);

                this.setRouteResult({ navActionVisible: true });

                // 渲染起终点吸附引线并自动居中
                this.updateDashlineEndpoints();
                if (this.currentRouteCoords && this.currentRouteCoords.length > 0) {
                    const { startLng: sLng, startLat: sLat, endLng: eLng, endLat: eLat } = this.getRouteCoords();
                    const focusPts = [];
                    if (!isNaN(sLng) && !isNaN(sLat)) focusPts.push([sLng, sLat]);
                    if (!isNaN(eLng) && !isNaN(eLat)) focusPts.push([eLng, eLat]);
                    this.fitBoundsFromCoords([...focusPts, ...this.currentRouteCoords], 60);
                }
                this.updateRouteVisibility();
            } else {
                this.setRouteResult({ statusText: (res && res.msg) || '路径未找到', statusColor: '#ef4444' });
            }
        }

        renderMultiRoutesResult(routes, costStr, paradigm) {
            this.setPlanning(false);
            this.clearSingleRouteLayers();
            this.clearMultiRoutes();
            const { startLng: sLng, startLat: sLat, endLng: eLng, endLat: eLat } = this.getRouteCoords();

            if (!Array.isArray(routes) || routes.length === 0) {
                this.setRouteResult({ statusText: '未找到有效路线', statusColor: '#ef4444' });
                return;
            }

            // 多路线结果：单路线行隐藏，汇总行显示，卡片列表只推纯数据由 Vue v-for 渲染
            this.setRouteResult({
                statusText: `规划成功 (${costStr})`,
                statusColor: '#10b981',
                singleVisible: false,
                multiVisible: true,
                selectedIdx: 0,
                multiRoutes: routes.map((rt, idx) => ({
                    idx,
                    label: paradigm === '1_to_n' ? `D${idx + 1}` : `S${idx + 1}`,
                    color: ROUTE_PALETTE[idx % ROUTE_PALETTE.length],
                    distText: (rt.totalDistance / 1000).toFixed(2)
                }))
            });

            const multiFeatures = [];
            const rollingLines = [];
            this.currentMultiRoutesData = [];
            let allCoords = [];

            routes.forEach((rt, idx) => {
                const color = ROUTE_PALETTE[idx % ROUTE_PALETTE.length];
                const geojson = rt.geometry || {};
                const coords = (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features) && geojson.features[0])
                    ? geojson.features[0].geometry.coordinates
                    : (geojson.geometry ? geojson.geometry.coordinates : (geojson.coordinates || (Array.isArray(rt.coordinates) ? rt.coordinates : [])));

                multiFeatures.push({
                    type: 'Feature',
                    properties: { routeIdx: idx, color: color, selected: idx === 0 },
                    geometry: { type: 'LineString', coordinates: coords }
                });

                // 多路线模式吸附引线
                if (coords && coords.length > 0) {
                    const firstCoord = coords[0];
                    const lastCoord = coords[coords.length - 1];

                    if (paradigm === '1_to_n') {
                        if (idx === 0 && !isNaN(sLng) && !isNaN(sLat)) {
                            rollingLines.push({
                                coords: [[sLng, sLat], [firstCoord[0], firstCoord[1]]],
                                color: '#10b981'
                            });
                        }
                    } else if (paradigm === 'n_to_1') {
                        if (idx === 0 && !isNaN(eLng) && !isNaN(eLat)) {
                            rollingLines.push({
                                coords: [[lastCoord[0], lastCoord[1]], [eLng, eLat]],
                                color: '#ef4444'
                            });
                        }
                    }
                }

                coords.forEach(c => allCoords.push(c));
                this.currentMultiRoutesData.push({
                    id: idx,
                    coords: coords,
                    totalDistance: rt.totalDistance,
                    geometry: geojson,
                    name: `路线 ${idx + 1}`
                });
            });

            this.currentMultiGeojson = { type: 'FeatureCollection', features: multiFeatures };
            if (this.map && this.map.getSource('route-multi-source')) {
                this.map.getSource('route-multi-source').setData(this.currentMultiGeojson);
            }
            this.syncRouteFlowShader(multiFeatures.map((feat, i) => ({
                coords: feat.geometry.coordinates,
                color: feat.properties.color,
                weight: i === 0 ? 1.05 : 0.65,
                opacity: i === 0 ? 1.0 : 0.44,
                selected: i === 0
            })));
            if (this.rollingDashLayer) {
                this.rollingDashLayer.setLines(rollingLines);
            }

            if (routes.length > 0) {
                this.currentRouteData = this.currentMultiRoutesData[0];
                this.setRouteResult({ navActionVisible: true });
            }

            if (allCoords.length > 0) {
                this.fitBoundsFromCoords(allCoords, 50);
            }
            this.updateRouteVisibility();
        }

        focusRoute(idx) {
            this.currentFocusedMultiIdx = idx;
            // 卡片选中态由 selectedIdx 派生
            this.setRouteResult({ selectedIdx: idx });

            if (this.currentMultiGeojson && this.currentMultiGeojson.features) {
                this.currentMultiGeojson.features.forEach(f => {
                    f.properties.selected = (f.properties.routeIdx === idx);
                });
                if (this.map && this.map.getSource('route-multi-source')) {
                    this.map.getSource('route-multi-source').setData(this.currentMultiGeojson);
                }
                this.syncRouteFlowShader(this.currentMultiGeojson.features.map(f => ({
                    coords: f.geometry.coordinates,
                    color: f.properties.color,
                    weight: f.properties.routeIdx === idx ? 1.05 : 0.62,
                    opacity: f.properties.routeIdx === idx ? 1.0 : 0.38,
                    selected: f.properties.routeIdx === idx
                })));
            }

            const targetData = this.currentMultiRoutesData[idx];
            if (targetData && targetData.coords) {
                this.fitBoundsFromCoords(targetData.coords, 60);
                this.currentRouteData = targetData;
                this.setRouteResult({ navActionVisible: true });
            }
        }

        // ==========================================
        // 导航指引逻辑
        // ==========================================
        async triggerNavigationGuide(routeInfo) {
            if (!routeInfo || !routeInfo.coordinates || routeInfo.coordinates.length < 2) {
                alert('未检测到有效路线几何折线，无法生成导航！');
                return;
            }

            this.currentRouteData = routeInfo;
            this.setNav({ visible: true });

            if (routeInfo.guideCache) {
                this.currentNavGuideCache = routeInfo.guideCache;
                this.currentNavStepIdx = 0;
                this.renderNavDrawerContent(routeInfo.guideCache, routeInfo);
                return;
            }

            let roadData = null;
            try {
                const resp = await fetch(`${this.config.routeDataManageApiBase}/road-names`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        networkId: this.selectedNetworkId || '',
                        coordinates: routeInfo.coordinates
                    })
                });
                if (resp.ok) {
                    const json = await resp.json();
                    if (json.code === 200) roadData = json.data;
                }
            } catch (err) {
                console.warn('[PgrbRouteManager] 路名请求失败，回退几何分析:', err);
            }

            if (window.BoundaryRouteDecode && typeof BoundaryRouteDecode.generateNavigationGuide === 'function') {
                const guide = BoundaryRouteDecode.generateNavigationGuide(routeInfo.coordinates, roadData);
                routeInfo.guideCache = guide;
                this.currentNavGuideCache = guide;
                this.currentNavStepIdx = 0;
                this.renderNavDrawerContent(guide, routeInfo);
            }
        }

        renderNavDrawerContent(guide, routeInfo) {
            if (!guide || !guide.steps) return;
            this.setNav({ subtitle: `总里程 ${(routeInfo.totalDistance / 1000).toFixed(2)} km · 共 ${guide.steps.length} 个转向节点` });
            this.renderThreeStepNodes(guide, this.currentNavStepIdx);
        }

        renderThreeStepNodes(guide, activeIdx) {
            const steps = guide.steps;
            const total = steps.length;
            const prevStep = activeIdx > 0 ? steps[activeIdx - 1] : null;
            const currStep = steps[activeIdx];
            const nextStep = activeIdx < total - 1 ? steps[activeIdx + 1] : null;

            this.setNav({
                progressText: `步骤 ${activeIdx + 1} / ${total}`,
                prevDisabled: activeIdx <= 0,
                nextDisabled: activeIdx >= total - 1,
                cards: [
                    this.buildStepNodeCard(prevStep, 'prev', activeIdx - 1),
                    this.buildStepNodeCard(currStep, 'curr', activeIdx),
                    this.buildStepNodeCard(nextStep, 'next', activeIdx + 1)
                ]
            });

            this.highlightNavSegment(currStep);
        }

        // 三张相邻步骤卡改为纯数据，模板用 v-for 渲染，点击回到 goToNavStep
        buildStepNodeCard(step, role, targetIdx) {
            if (!step) {
                return {
                    key: role,
                    empty: true,
                    emptyText: role === 'prev' ? '已是路线起点，无前置步骤' : '已到达目的地，无后续步骤',
                    roleTagText: '',
                    roleTagCls: role,
                    roleCls: '',
                    badgeText: '',
                    badgeCls: '',
                    instruction: '',
                    distText: '',
                    targetIdx: null
                };
            }

            const m = (step.maneuver || step.icon || '').toLowerCase();
            let badgeText = '直行';
            let badgeCls = 'badge-straight';
            if (m === 'depart') { badgeText = '起点'; badgeCls = 'badge-depart'; }
            else if (m === 'arrive') { badgeText = '到达'; badgeCls = 'badge-arrive'; }
            else if (m.includes('u-turn') || m.includes('uturn')) { badgeText = '掉头'; badgeCls = 'badge-uturn'; }
            else if (m.includes('left')) { badgeText = '左转'; badgeCls = 'badge-left'; }
            else if (m.includes('right')) { badgeText = '右转'; badgeCls = 'badge-right'; }

            return {
                key: role,
                empty: false,
                emptyText: '',
                roleTagText: role === 'prev' ? '前一步' : (role === 'curr' ? '当前步' : '后一步'),
                roleTagCls: role,
                roleCls: role === 'curr' ? 'role-curr' : '',
                badgeText,
                badgeCls,
                instruction: step.instruction || '',
                distText: step.distanceText || '',
                targetIdx
            };
        }

        goToNavStep(idx, autoFly = false) {
            if (!this.currentNavGuideCache || !this.currentNavGuideCache.steps) return;
            const steps = this.currentNavGuideCache.steps;
            if (idx < 0 || idx >= steps.length) return;
            this.currentNavStepIdx = idx;
            this.renderThreeStepNodes(this.currentNavGuideCache, idx);

            if (autoFly && steps[idx] && this.map) {
                const targetStep = steps[idx];
                const pt = targetStep.coordinate || (targetStep.coords && targetStep.coords[0]);
                if (pt) {
                    const targetZoom = Math.max(this.map.getZoom(), 16.5);
                    this.map.flyTo({ center: [pt[0], pt[1]], zoom: targetZoom, duration: 600 });
                }
            }
        }

        highlightNavSegment(step) {
            if (!this.map || !step) return;

            const useRouteShader = Boolean(this.routeFlowShaderLayer);
            // 1. 弱化全路线以突出当前聚焦的导航路段与转向节点
            if (this.routeFlowShaderLayer) {
                this.routeFlowShaderLayer.setGlobalOpacity(0.28);
            }
            if (this.map.getLayer('route-single-casing')) {
                this.map.setPaintProperty('route-single-casing', 'line-opacity', useRouteShader ? 0.01 : 0.35);
            }
            if (!useRouteShader) {
                if (this.map.getLayer('route-single-glow')) this.map.setPaintProperty('route-single-glow', 'line-opacity', 0.12);
                if (this.map.getLayer('route-single-core')) this.map.setPaintProperty('route-single-core', 'line-opacity', 0.28);
                if (this.map.getLayer('route-multi-glow')) this.map.setPaintProperty('route-multi-glow', 'line-opacity', 0.12);
                if (this.map.getLayer('route-multi-core')) this.map.setPaintProperty('route-multi-core', 'line-opacity', 0.25);
            }

            // 2. 提取当前步骤折线坐标 (优先兼容 step.coords, step.segmentCoords, step.geometry)
            const coords = step.coords || step.segmentCoords || step.geometry || [];

            // 3. WebGL CustomLayer 当前段发光动画路径 Shader 渲染
            if (this.navSegmentLineLayer) {
                this.navSegmentLineLayer.setCoords(coords);
            }

            // 4. WebGL CustomLayer 当前决策节点与全线途径点 Shader 渲染 (雷达脉冲扩散波)
            if (this.navNodeBeaconLayer) {
                const allStepNodes = (this.currentNavGuideCache && Array.isArray(this.currentNavGuideCache.steps))
                    ? this.currentNavGuideCache.steps.map(s => s.coordinate || (s.coords && s.coords[0])).filter(Boolean)
                    : [];
                this.navNodeBeaconLayer.setNodes(allStepNodes, this.currentNavStepIdx);
            }

            // 5. 备用 GeoJSON 源同步
            if (coords && coords.length > 1) {
                this.currentNavSegmentGeojson = {
                    type: 'FeatureCollection',
                    features: [{
                        type: 'Feature',
                        geometry: { type: 'LineString', coordinates: coords }
                    }]
                };
                if (this.map.getSource('nav-segment-source')) {
                    this.map.getSource('nav-segment-source').setData(this.currentNavSegmentGeojson);
                }
            }
        }

        clearNavHighlight() {
            if (this.navSegmentLineLayer) {
                this.navSegmentLineLayer.clear();
            }
            if (this.navNodeBeaconLayer) {
                this.navNodeBeaconLayer.clear();
            }
            if (this.map && this.map.getSource('nav-segment-source')) {
                this.map.getSource('nav-segment-source').setData({ type: 'FeatureCollection', features: [] });
            }
            if (this.navHighlightMarker) {
                this.navHighlightMarker.remove();
                this.navHighlightMarker = null;
            }

            const useRouteShader = Boolean(this.routeFlowShaderLayer);
            if (this.routeFlowShaderLayer) {
                this.routeFlowShaderLayer.setGlobalOpacity(1.0);
            }

            // 退出导航单步聚焦时，恢复主路线的饱满展示
            if (this.map) {
                if (this.map.getLayer('route-single-casing')) {
                    this.map.setPaintProperty('route-single-casing', 'line-opacity', useRouteShader ? 0.01 : 0.85);
                }
                if (!useRouteShader) {
                    if (this.map.getLayer('route-single-glow')) this.map.setPaintProperty('route-single-glow', 'line-opacity', 0.35);
                    if (this.map.getLayer('route-single-core')) this.map.setPaintProperty('route-single-core', 'line-opacity', 1.0);
                    if (this.map.getLayer('route-multi-glow')) this.map.setPaintProperty('route-multi-glow', 'line-opacity', 0.35);
                    if (this.map.getLayer('route-multi-core')) this.map.setPaintProperty('route-multi-core', 'line-opacity', 0.95);
                }
            }
        }

        closeNavDrawer() {
            this.setNav({ visible: false });
            this.clearNavHighlight();
        }

        // 抽屉与动画控制条的按钮入口：模板事件只调这些方法，状态统一由 setNav / setAnim 推送
        openNavDrawer() {
            if (this.currentRouteData) this.triggerNavigationGuide(this.currentRouteData);
        }

        fitNavRoute() {
            if (this.currentRouteData && this.currentRouteData.coordinates) {
                this.fitBoundsFromCoords(this.currentRouteData.coordinates, 60);
            }
        }

        navPrevStep() {
            if (this.currentNavStepIdx > 0) this.goToNavStep(this.currentNavStepIdx - 1, true);
        }

        navNextStep() {
            const steps = this.currentNavGuideCache && this.currentNavGuideCache.steps;
            if (steps && this.currentNavStepIdx < steps.length - 1) this.goToNavStep(this.currentNavStepIdx + 1, true);
        }

        navCurrStep() {
            this.goToNavStep(this.currentNavStepIdx, true);
        }

        replayAnim() {
            this.renderUpToStep(1);
            this.playAnim();
        }

        setAnimSpeed(speed) {
            const ms = parseInt(speed, 10);
            if (Number.isNaN(ms)) return;
            this.animSpeed = Math.max(0, Math.min(150, ms));
            this.setAnim({ speedMs: this.animSpeed });
            if (this.isAnimPlaying) {
                this.pauseAnim();
                this.playAnim();
            }
        }

        // ==========================================
        // A* 堆演进动画控制（简洁两态：已出堆绿边 + 待拓展金边）
        // ==========================================
        async startRouteAnimation() {
            const { startLng: sLng, startLat: sLat, endLng: eLng, endLat: eLat } = this.getRouteCoords();

            if (isNaN(sLng) || isNaN(sLat) || isNaN(eLng) || isNaN(eLat)) {
                alert('请先设定有效的起点终点坐标！');
                return;
            }

            this.setAnim({ busy: true, label: '请求演进数据...' });
            try {
                const resp = await fetch(`${this.config.pgrbApiBase}/route_animate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        networkId: this.selectedNetworkId,
                        startLng: sLng,
                        startLat: sLat,
                        endLng: eLng,
                        endLat: eLat,
                        directed: true,
                        maxSteps: 0
                    })
                }).then(r => r.json());

                this.setAnim({ busy: false, label: '分析演进' });
                if (resp.code === 200 && resp.data && Array.isArray(resp.data.steps) && resp.data.steps.length > 0) {
                    this.currentAnimateData = resp.data;
                    this.currentAnimationFrames = this.buildAnimationFrames(resp.data.steps);
                    if (this.currentAnimationFrames.length === 0) {
                        alert('演进帧数据为空，无法播放');
                        return;
                    }

                    // 开始演进时暂隐原规划路线，避免与搜索边重叠干扰视线
                    if (this.routeVisibleBeforeAnim === null) {
                        this.routeVisibleBeforeAnim = this.routeVisible !== false;
                    }
                    if (this.routeVisible !== false) {
                        this.setRouteVisible(false);
                    }

                    this.setAnim({ visible: true, stepTotal: this.currentAnimationFrames.length });

                    if (this.animSpeed === 0) {
                        this.renderUpToStep(this.currentAnimationFrames.length);
                    } else {
                        this.renderUpToStep(1);
                        this.playAnim();
                    }
                } else {
                    alert((resp && resp.msg) || '获取动画数据失败');
                }
            } catch (err) {
                this.setAnim({ busy: false, label: '分析演进' });
                alert(`请求演进失败: ${err.message}`);
            }
        }

        buildAnimationFrames(rawSteps) {
            const frames = [];
            if (!Array.isArray(rawSteps)) return frames;
            for (let i = 0; i < rawSteps.length; i++) {
                const st = rawSteps[i];
                if (!st) continue;
                if (st.action === 'PUSH') {
                    const fromNode = (st.fromNode !== undefined && st.fromNode !== -1) ? st.fromNode : st.node;
                    const branches = Array.isArray(st.branches) && st.branches.length > 0
                        ? st.branches
                        : (st.coord ? [{ node: st.node, coord: st.coord, edgeCoords: st.edgeCoords, cost: st.cost }] : []);
                    frames.push({
                        type: 'PUSH',
                        rawIndex: i,
                        node: st.node,
                        fromNode,
                        coord: st.coord || null,
                        fromCoord: st.fromCoord || null,
                        edgeCoords: Array.isArray(st.edgeCoords) ? st.edgeCoords : null,
                        branches
                    });
                } else if (st.action === 'POP') {
                    frames.push({
                        type: 'POP',
                        rawIndex: i,
                        node: st.node,
                        fromNode: st.fromNode,
                        coord: st.coord || null,
                        fromCoord: st.fromCoord || null,
                        edgeCoords: Array.isArray(st.edgeCoords) ? st.edgeCoords : null
                    });
                }
            }
            return frames;
        }

        _buildOptimalGeojsons(isFinalStep) {
            const emptyFc = { type: 'FeatureCollection', features: [] };
            if (!this.currentAnimateData) {
                return { optimalFc: emptyFc, dashFc: emptyFc };
            }

            const { startLng, startLat, endLng, endLat } = this.getRouteCoords();
            const sLng = (this.currentAnimateData.start && Number.isFinite(this.currentAnimateData.start.lng))
                ? this.currentAnimateData.start.lng : startLng;
            const sLat = (this.currentAnimateData.start && Number.isFinite(this.currentAnimateData.start.lat))
                ? this.currentAnimateData.start.lat : startLat;
            const eLng = (this.currentAnimateData.end && Number.isFinite(this.currentAnimateData.end.lng))
                ? this.currentAnimateData.end.lng : endLng;
            const eLat = (this.currentAnimateData.end && Number.isFinite(this.currentAnimateData.end.lat))
                ? this.currentAnimateData.end.lat : endLat;

            let pathCoords = null;
            if (this.currentAnimateData.finalPath && Array.isArray(this.currentAnimateData.finalPath.coordinates)) {
                pathCoords = this.currentAnimateData.finalPath.coordinates;
            } else if (this.currentAnimateData.geometry) {
                const geom = this.currentAnimateData.geometry;
                if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
                    pathCoords = geom.coordinates;
                } else if (geom.type === 'FeatureCollection' && Array.isArray(geom.features) && geom.features.length > 0) {
                    const firstGeom = geom.features[0].geometry;
                    if (firstGeom && firstGeom.type === 'LineString') pathCoords = firstGeom.coordinates;
                }
            }

            const dashFeatures = [];
            if (Array.isArray(pathCoords) && pathCoords.length >= 2) {
                const firstPt = pathCoords[0];
                const lastPt = pathCoords[pathCoords.length - 1];
                if (Number.isFinite(sLng) && Number.isFinite(sLat) && Array.isArray(firstPt) && firstPt.length >= 2) {
                    if (Math.abs(firstPt[0] - sLng) > 1e-6 || Math.abs(firstPt[1] - sLat) > 1e-6) {
                        dashFeatures.push({
                            type: 'Feature',
                            properties: { role: 'start-snap' },
                            geometry: { type: 'LineString', coordinates: [[sLng, sLat], [firstPt[0], firstPt[1]]] }
                        });
                    }
                }
                if (isFinalStep && Number.isFinite(eLng) && Number.isFinite(eLat) && Array.isArray(lastPt) && lastPt.length >= 2) {
                    if (Math.abs(lastPt[0] - eLng) > 1e-6 || Math.abs(lastPt[1] - eLat) > 1e-6) {
                        dashFeatures.push({
                            type: 'Feature',
                            properties: { role: 'end-snap' },
                            geometry: { type: 'LineString', coordinates: [[lastPt[0], lastPt[1]], [eLng, eLat]] }
                        });
                    }
                }
            }

            let optimalFc = emptyFc;
            if (isFinalStep) {
                if (Array.isArray(pathCoords) && pathCoords.length >= 2) {
                    optimalFc = {
                        type: 'FeatureCollection',
                        features: [{
                            type: 'Feature',
                            properties: { role: 'optimal-path' },
                            geometry: { type: 'LineString', coordinates: pathCoords }
                        }]
                    };
                } else if (this.currentAnimateData.geometry && this.currentAnimateData.geometry.type === 'FeatureCollection') {
                    optimalFc = this.currentAnimateData.geometry;
                }
            }

            return {
                optimalFc,
                dashFc: { type: 'FeatureCollection', features: dashFeatures }
            };
        }

        renderUpToStep(stepIdx) {
            if (!this.currentAnimationFrames || this.currentAnimationFrames.length === 0) return;
            const totalFrames = this.currentAnimationFrames.length;
            this.animStepIndex = Math.max(1, Math.min(stepIdx, totalFrames));
            const isFinalStep = this.animStepIndex === totalFrames;
            const progress = (this.animStepIndex / totalFrames) * 100;
            const currFrame = this.currentAnimationFrames[this.animStepIndex - 1];

            // 1. 收集已出堆节点集合与已出堆确认边集合（POP 出堆即视为确认绿边）
            const poppedHistoryNodes = new Set();
            const greenEdgeKeys = new Set();
            for (let i = 0; i < this.animStepIndex; i++) {
                const f = this.currentAnimationFrames[i];
                if (f.type === 'POP') {
                    if (i < this.animStepIndex - 1 && f.node !== undefined && f.node !== -1) {
                        poppedHistoryNodes.add(f.node);
                    }
                    if (f.fromNode !== undefined && f.fromNode !== -1 && f.node !== undefined && f.node !== -1) {
                        greenEdgeKeys.add(`${f.fromNode}_${f.node}`);
                        greenEdgeKeys.add(`${f.node}_${f.fromNode}`);
                    }
                }
            }

            let currentPoppedNode = (currFrame.type === 'POP' && currFrame.node !== undefined && currFrame.node !== -1)
                ? currFrame.node : null;
            if (isFinalStep && currentPoppedNode !== null) {
                poppedHistoryNodes.add(currentPoppedNode);
                currentPoppedNode = null;
            }

            // 2. 聚合截至当前帧的所有边与节点（去重，优先保留真实道路折线 edgeCoords）
            const edgesMap = new Map();
            const nodesMap = new Map();

            const putNode = (nodeId, coord) => {
                if (!Array.isArray(coord) || coord.length < 2) return;
                const key = (nodeId !== undefined && nodeId !== -1) ? nodeId : `${coord[0]}_${coord[1]}`;
                nodesMap.set(key, { node: nodeId, coord: [coord[0], coord[1]] });
            };

            const putEdge = (fromNode, toNode, edgeCoords, fromCoord, toCoord) => {
                let coords = null;
                if (Array.isArray(edgeCoords) && edgeCoords.length >= 2) {
                    coords = edgeCoords;
                } else if (Array.isArray(fromCoord) && fromCoord.length >= 2 && Array.isArray(toCoord) && toCoord.length >= 2) {
                    coords = [[fromCoord[0], fromCoord[1]], [toCoord[0], toCoord[1]]];
                }
                if (!coords || coords.length < 2) return;
                const key = (fromNode !== undefined && fromNode !== -1 && toNode !== undefined && toNode !== -1)
                    ? `${fromNode}_${toNode}`
                    : `${coords[0][0]},${coords[0][1]}_${coords[coords.length - 1][0]},${coords[coords.length - 1][1]}`;
                const existing = edgesMap.get(key);
                if (!existing || (coords.length > existing.coords.length)) {
                    edgesMap.set(key, { key, fromNode, toNode, coords });
                }
            };

            for (let i = 0; i < this.animStepIndex; i++) {
                const f = this.currentAnimationFrames[i];
                if (f.type === 'PUSH') {
                    if (f.fromCoord) putNode(f.fromNode, f.fromCoord);
                    if (Array.isArray(f.branches) && f.branches.length > 0) {
                        for (let bIdx = 0; bIdx < f.branches.length; bIdx++) {
                            const b = f.branches[bIdx];
                            if (!b) continue;
                            putNode(b.node, b.coord);
                            putEdge(f.fromNode, b.node, b.edgeCoords, f.fromCoord, b.coord);
                        }
                    } else {
                        putNode(f.node, f.coord);
                        putEdge(f.fromNode, f.node, f.edgeCoords, f.fromCoord, f.coord);
                    }
                } else if (f.type === 'POP') {
                    putNode(f.node, f.coord);
                    if (f.fromCoord) putNode(f.fromNode, f.fromCoord);
                    putEdge(f.fromNode, f.node, f.edgeCoords, f.fromCoord, f.coord);
                }
            }

            // 3. 边两态分层：待拓展金边在下，已出堆绿边在上
            const goldEdgeFeatures = [];
            const greenEdgeFeatures = [];
            edgesMap.forEach(e => {
                const isGreen = greenEdgeKeys.has(`${e.fromNode}_${e.toNode}`) || greenEdgeKeys.has(`${e.toNode}_${e.fromNode}`);
                const feature = {
                    type: 'Feature',
                    properties: isGreen
                        ? { state: 'popped', color: '#10b981', weight: 4.0, opacity: 0.95 }
                        : { state: 'queued', color: '#d97706', weight: 2.6, opacity: 0.72 },
                    geometry: { type: 'LineString', coordinates: e.coords }
                };
                if (isGreen) greenEdgeFeatures.push(feature);
                else goldEdgeFeatures.push(feature);
            });

            // 4. 顶点分层：待拓展琥珀点 → 已出堆蓝点 → 当前出堆红点
            const queuedNodeFeatures = [];
            const poppedNodeFeatures = [];
            const activeNodeFeatures = [];
            nodesMap.forEach(n => {
                if (currentPoppedNode !== null && n.node === currentPoppedNode) {
                    activeNodeFeatures.push({
                        type: 'Feature',
                        properties: { color: '#ef4444', strokeColor: '#991b1b', radius: 6.0, strokeWidth: 2.0 },
                        geometry: { type: 'Point', coordinates: n.coord }
                    });
                } else if (poppedHistoryNodes.has(n.node)) {
                    poppedNodeFeatures.push({
                        type: 'Feature',
                        properties: { color: '#3b82f6', strokeColor: '#1e3a8a', radius: 4.8, strokeWidth: 1.8 },
                        geometry: { type: 'Point', coordinates: n.coord }
                    });
                } else {
                    queuedNodeFeatures.push({
                        type: 'Feature',
                        properties: { color: '#f59e0b', strokeColor: '#78350f', radius: 3.8, strokeWidth: 1.5 },
                        geometry: { type: 'Point', coordinates: n.coord }
                    });
                }
            });

            // 5. 写入缓存与 MapLibre GeoJSON 数据源（兼顾底图切换重绘）
            this.currentAnimEdgesGeojson = {
                type: 'FeatureCollection',
                features: [...goldEdgeFeatures, ...greenEdgeFeatures]
            };
            this.currentAnimNodesGeojson = {
                type: 'FeatureCollection',
                features: [...queuedNodeFeatures, ...poppedNodeFeatures, ...activeNodeFeatures]
            };
            const { optimalFc, dashFc } = this._buildOptimalGeojsons(isFinalStep);
            this.currentAnimOptimalGeojson = optimalFc;
            this.currentAnimDashGeojson = dashFc;

            if (this.map) {
                if (this.map.getSource('anim-edges-source')) {
                    this.map.getSource('anim-edges-source').setData(this.currentAnimEdgesGeojson);
                }
                if (this.map.getSource('anim-nodes-source')) {
                    this.map.getSource('anim-nodes-source').setData(this.currentAnimNodesGeojson);
                }
                if (this.map.getSource('anim-optimal-source')) {
                    this.map.getSource('anim-optimal-source').setData(this.currentAnimOptimalGeojson);
                }
                if (this.map.getSource('anim-optimal-dash-source')) {
                    this.map.getSource('anim-optimal-dash-source').setData(this.currentAnimDashGeojson);
                }
            }

            // 6. 同步控制栏实时节点文案与阶段徽章
            let badgeText = this.animBar.badgeText;
            let badgeCls = this.animBar.badgeCls;
            let nodeInfoText = '--';
            if (isFinalStep) {
                badgeText = '最优路径生成完成';
                badgeCls = 'anim-badge-done';
                const stats = (this.currentAnimateData && this.currentAnimateData.statistics) || {};
                const distKm = this.currentAnimateData && this.currentAnimateData.finalPath
                    ? `${((this.currentAnimateData.finalPath.totalDistance || 0) / 1000).toFixed(2)} km`
                    : '--';
                nodeInfoText = `终点命中 | 最优 ${distKm} | 已出堆 ${stats.popCount || poppedHistoryNodes.size} 点`;
            } else if (currFrame.type === 'POP') {
                badgeText = '顶点出堆松弛';
                badgeCls = 'anim-badge-pop';
                const poppedTotal = poppedHistoryNodes.size + (currentPoppedNode !== null ? 1 : 0);
                nodeInfoText = `POP Node ${currFrame.node} | 绿边 ${greenEdgeFeatures.length} / 已出堆 ${poppedTotal}`;
            } else {
                badgeText = '邻接分支入堆';
                badgeCls = 'anim-badge-push';
                const bCount = Array.isArray(currFrame.branches) ? currFrame.branches.length : 1;
                nodeInfoText = `PUSH Node ${currFrame.fromNode} → +${bCount} 分支 | 待拓展 ${goldEdgeFeatures.length} 边`;
            }

            this.setAnim({
                stepCur: this.animStepIndex,
                progress,
                badgeText,
                badgeCls,
                nodeInfoText
            });

            if (isFinalStep && this.isAnimPlaying) {
                this.isAnimPlaying = false;
                clearInterval(this.animTimer);
                this.animTimer = null;
                this.setAnim({ playing: false, playLabel: '播放', badgeText: '最优路径生成完成', badgeCls: 'anim-badge-done' });
            }
        }

        stepAnim(delta) {
            if (this.isAnimPlaying) this.pauseAnim();
            this.renderUpToStep(this.animStepIndex + delta);
        }

        jumpAnimLast() {
            if (this.isAnimPlaying) this.pauseAnim();
            this.renderUpToStep(this.currentAnimationFrames.length);
        }

        playAnim() {
            if (!this.currentAnimationFrames || this.currentAnimationFrames.length === 0) return;
            if (this.animSpeed === 0) {
                this.renderUpToStep(this.currentAnimationFrames.length);
                return;
            }
            if (this.animStepIndex >= this.currentAnimationFrames.length) {
                this.renderUpToStep(1);
            }
            this.isAnimPlaying = true;
            this.setAnim({ playing: true, playLabel: '暂停' });
            clearInterval(this.animTimer);
            this.animTimer = setInterval(() => {
                if (this.animStepIndex < this.currentAnimationFrames.length) {
                    this.renderUpToStep(this.animStepIndex + 1);
                } else {
                    this.pauseAnim();
                }
            }, this.animSpeed);
        }

        pauseAnim() {
            this.isAnimPlaying = false;
            clearInterval(this.animTimer);
            this.animTimer = null;
            const isFinal = this.currentAnimationFrames.length > 0 && this.animStepIndex >= this.currentAnimationFrames.length;
            this.setAnim({
                playing: false,
                playLabel: '播放',
                badgeText: isFinal ? '最优路径生成完成' : '已暂停',
                badgeCls: isFinal ? 'anim-badge-done' : 'anim-badge-idle'
            });
        }

        toggleAnimPlayPause() {
            if (this.isAnimPlaying) this.pauseAnim();
            else this.playAnim();
        }

        stopAndClearAnimation() {
            this.isAnimPlaying = false;
            clearInterval(this.animTimer);
            this.animTimer = null;
            this.currentAnimateData = null;
            this.currentAnimationFrames = [];
            this.animStepIndex = 0;

            const emptyFc = { type: 'FeatureCollection', features: [] };
            this.currentAnimEdgesGeojson = emptyFc;
            this.currentAnimNodesGeojson = emptyFc;
            this.currentAnimOptimalGeojson = emptyFc;
            this.currentAnimDashGeojson = emptyFc;

            this.setAnim({
                visible: false,
                playing: false,
                playLabel: '播放',
                badgeText: '准备中',
                badgeCls: 'anim-badge-idle',
                stepCur: 0,
                stepTotal: 0,
                progress: 0,
                nodeInfoText: '--'
            });

            if (this.map) {
                if (this.map.getSource('anim-nodes-source')) this.map.getSource('anim-nodes-source').setData(emptyFc);
                if (this.map.getSource('anim-edges-source')) this.map.getSource('anim-edges-source').setData(emptyFc);
                if (this.map.getSource('anim-optimal-source')) this.map.getSource('anim-optimal-source').setData(emptyFc);
                if (this.map.getSource('anim-optimal-dash-source')) this.map.getSource('anim-optimal-dash-source').setData(emptyFc);
            }

            // 恢复演进前的原路线显隐状态
            if (this.routeVisibleBeforeAnim !== null) {
                const prevVisible = this.routeVisibleBeforeAnim;
                this.routeVisibleBeforeAnim = null;
                if (this.routeVisible !== prevVisible) {
                    this.setRouteVisible(prevVisible);
                }
            }
        }

        // ==========================================
        // 路网管理与弹窗逻辑
        // ==========================================
        // 路网管理弹窗：开关、级别过滤与表格行由 Vue 渲染，管理器只给纯数据与业务方法
        openManageModal() {
            this.manageUi.visible = true;
            this.renderManageTable(this.manageUi.level);
        }

        closeManageModal() {
            if (!this.manageUi.visible) return;
            this.manageUi.visible = false;
            this._emitUi();
        }

        setManageLevel(level) {
            if (!level) return;
            this.renderManageTable(level);
        }

        renderManageTable(lvlFilter = this.manageUi.level || 'county') {
            let list = this.editableNetworks || [];
            if (lvlFilter !== 'all') {
                list = list.filter(n => this.getNetworkLevel(n) === lvlFilter);
            }
            const rows = list.map(net => ({
                id: net.id,
                name: net.name || net.id,
                buildTime: net.buildTime || '',
                fileSizeFmt: net.fileSizeFmt || '-',
                protected: net.id === 'shjd_road'
            }));
            this.setManage({
                level: lvlFilter,
                rows,
                revision: (this.manageUi.revision || 0) + 1
            });
        }

        async saveNetworkName(id, newName) {
            const name = String(newName || '').trim();
            if (!id || !name) return false;
            try {
                const formData = new URLSearchParams();
                formData.append('networkId', id);
                formData.append('networkName', name);
                const res = await fetch(`${this.config.pgrbApiBase}/update-name`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: formData
                }).then(r => r.json());
                if (res.code === 200) {
                    alert('更新成功');
                    this.fetchRoadNetworks(id);
                    return true;
                }
            } catch (err) {
                alert(`更新失败: ${err.message}`);
            }
            return false;
        }

        async recompileNetwork(id) {
            const net = (this.editableNetworks || []).find(n => n.id === id);
            const name = net ? (net.name || id) : id;
            if (!confirm(`确认要重新编译路网【${name}】并刷新服务器磁盘 .pgrb 文件吗？`)) return false;
            try {
                const lvl = net ? this.getNetworkLevel(net) : '';
                const formData = new URLSearchParams();
                formData.append('networkId', id);
                if (lvl) formData.append('level', lvl);
                const res = await fetch(`${this.config.pgrbApiBase}/recompile`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: formData
                }).then(r => r.json());
                if (res.code === 200) {
                    alert(`重新编译落盘成功！最新文件体积: ${res.data ? res.data.fileSizeFmt : '就绪'}`);
                    await this.fetchRoadNetworks(id);
                    this.renderManageTable();
                    return true;
                }
                alert(`重新编译失败: ${res.msg}`);
            } catch (err) {
                alert(`重新编译异常: ${err.message}`);
            }
            return false;
        }

        async deleteNetwork(id) {
            if (!confirm(`确定删除路网 ${id} 吗？`)) return false;
            try {
                const formData = new URLSearchParams();
                formData.append('networkId', id);
                const res = await fetch(`${this.config.pgrbApiBase}/delete`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: formData
                }).then(r => r.json());
                if (res.code === 200) {
                    alert('删除成功');
                    this.fetchRoadNetworks();
                    return true;
                }
            } catch (err) {
                alert(`删除失败: ${err.message}`);
            }
            return false;
        }

        // ==========================================
        // 行政区划相交新建路网业务逻辑（状态推快照，DOM 由 Vue 渲染）
        // ==========================================
        setXzq(patch) {
            Object.assign(this.xzqUi, patch);
            this._emitUi();
        }

        openXzqModal() {
            this.selectedXzqItem = null;
            this.setXzq({
                visible: true,
                levels: this.xzqLevels.map((lvl) => Object.assign({}, lvl)),
                level: this.currentXzqLevel,
                levelLoading: false,
                levelError: '',
                keyword: '',
                loading: false,
                loadingMore: false,
                tip: '',
                fields: [],
                rows: [],
                total: 0,
                hasMore: false,
                emptyTip: '',
                emptyTipError: false,
                selected: null,
                msg: { visible: false, color: '#38bdf8', text: '' },
                submitting: false
            });
            this.initXzqLevels();
        }

        closeXzqModal() {
            if (!this.xzqUi.visible) return;
            this.setXzq({ visible: false });
            this.restoreActiveBoundaryAfterModal();
        }

        setXzqKeyword(keyword) {
            this.setXzq({ keyword: keyword || '' });
            if (this.searchDebounceTimer) clearTimeout(this.searchDebounceTimer);
            this.searchDebounceTimer = setTimeout(() => {
                this.searchDebounceTimer = null;
                this.loadXzqList(this.currentXzqLevel, false);
            }, 250);
        }

        selectXzqLevel(level) {
            if (!level || level === this.currentXzqLevel) return;
            this.currentXzqLevel = level;
            this.setXzq({ level });
            this.loadXzqList(level, false);
        }

        // 列表滚动到底部时触发，分页与并发守卫仍在管理器
        loadMoreXzq() {
            if (!this.xzqHasMore || this.xzqListLoading || this.isXzqLoadingMore) return;
            this.xzqPage++;
            this.loadXzqList(this.currentXzqLevel, true);
        }

        restoreActiveBoundaryAfterModal() {
            this.clearXzqBoundaryData();
            const boundaryGeo = this.currentNetworkBoundary ? this.currentNetworkBoundary.geojson : (this.currentNetworkMeta && this.currentNetworkMeta.boundaryGeoJSON);
            if (boundaryGeo) {
                this.setXzqBoundaryData(boundaryGeo);
            }
        }

        async initXzqLevels() {
            this.setXzq({ levelLoading: true, levelError: '', levels: [] });
            try {
                const res = await fetch(`${this.config.xzqApiBase}/levels`).then(r => r.json());
                if (res.code === 200 && Array.isArray(res.data) && res.data.length > 0) {
                    this.xzqLevels = res.data;
                    this.currentXzqLevel = res.data[0].key;
                    this.setXzq({
                        levels: res.data.map((lvl) => ({ key: lvl.key, name: lvl.name })),
                        level: this.currentXzqLevel,
                        levelLoading: false
                    });
                    this.loadXzqList(this.currentXzqLevel, false);
                } else {
                    this.setXzq({ levelLoading: false, levelError: '未获取到级别配置' });
                }
            } catch (err) {
                console.error('[PgrbRouteManager] 获取行政层级异常:', err);
                this.setXzq({ levelLoading: false, levelError: '请求级别失败' });
            }
        }

        getExistingXzqIdSet(level) {
            const idSet = new Set();
            if (!Array.isArray(this.networksList)) return idSet;
            const prefix = `xzq_${level}_`;
            for (const net of this.networksList) {
                if (!net || !net.id) continue;
                if (net.id.startsWith(prefix)) {
                    const featId = net.id.replace(prefix, '').replace(/_3d$/, '');
                    idSet.add(String(featId).trim().toLowerCase());
                } else if (this.getNetworkLevel(net) === level) {
                    idSet.add(String(net.id).replace(/_3d$/, '').trim().toLowerCase());
                }
            }
            return idSet;
        }

        getExistingXzqNameSet(level) {
            const nameSet = new Set();
            if (!Array.isArray(this.networksList)) return nameSet;
            for (const net of this.networksList) {
                if (this.getNetworkLevel(net) === level && net.name) {
                    nameSet.add(net.name.trim().toLowerCase());
                }
            }
            return nameSet;
        }

        getXzqItemFullName(item) {
            if (!item) return '';
            if (item.fields && typeof item.fields === 'object') {
                const vals = [];
                for (const key of Object.keys(item.fields)) {
                    const val = item.fields[key];
                    if (val && typeof val === 'string' && val.trim() !== '') {
                        vals.push(val.trim());
                    }
                }
                if (vals.length > 0) return vals.join('');
            }
            return item.name || String(item.id || '');
        }

        async loadXzqList(level, isAppend = false) {
            if (!isAppend) {
                this.xzqPage = 1;
                this.xzqList = [];
                this.selectedXzqItem = null;
                this.xzqListLoading = true;
                this.setXzq({
                    loading: true,
                    loadingMore: false,
                    emptyTip: '',
                    emptyTipError: false,
                    rows: [],
                    selected: null,
                    hasMore: false,
                    msg: { visible: false, color: '#38bdf8', text: '' }
                });
            } else {
                this.isXzqLoadingMore = true;
                this.setXzq({ loadingMore: true });
            }

            const existingIdSet = this.getExistingXzqIdSet(level);
            const existingNameSet = this.getExistingXzqNameSet(level);
            const existingCount = Array.isArray(this.networksList) ? this.networksList.filter(n => this.getNetworkLevel(n) === level).length : 0;
            this.setXzq({ tip: existingCount > 0 ? `已自动过滤当前级别已在数据库中建图的 ${existingCount} 个行政区，防止重复建图` : '' });

            try {
                const kw = encodeURIComponent((this.xzqUi.keyword || '').trim());
                const url = `${this.config.xzqApiBase}/list?level=${level}&page=${this.xzqPage}&pageSize=${this.xzqPageSize}&keyword=${kw}`;
                const res = await fetch(url).then(r => r.json());
                if (res.code === 200 && res.data) {
                    this.xzqFields = res.data.fields || ['市级', '区县级', '乡镇级', '村级名'];
                    const rawList = res.data.list || [];
                    this.xzqTotal = res.data.total || 0;

                    // 严格去重：过滤已建图的行政区
                    const deduplicatedList = rawList.filter(item => {
                        const itemId = String(item.id || '').trim().toLowerCase();
                        if (itemId && existingIdSet.has(itemId)) return false;

                        const fullName = this.getXzqItemFullName(item);
                        if (fullName && existingNameSet.has(fullName.trim().toLowerCase())) return false;
                        if (item.name && existingNameSet.has(item.name.trim().toLowerCase())) return false;

                        return true;
                    });

                    if (!isAppend) {
                        this.xzqList = deduplicatedList;
                    } else {
                        this.xzqList.push(...deduplicatedList);
                    }
                    this.xzqHasMore = this.xzqList.length < this.xzqTotal;
                    this.renderXzqTable();
                } else if (!isAppend) {
                    this.xzqFields = ['名称', 'ID'];
                    this.xzqList = [];
                    this.xzqTotal = 0;
                    this.xzqHasMore = false;
                    this.renderXzqTable('未检索到匹配的行政区划要素（可能已全部建图）');
                }
            } catch (err) {
                console.error('[PgrbRouteManager] 获取行政区划列表异常:', err);
                if (!isAppend) {
                    this.setXzq({ emptyTip: `请求异常: ${err.message}`, emptyTipError: true });
                }
            } finally {
                this.xzqListLoading = false;
                this.isXzqLoadingMore = false;
                this.setXzq({ loading: false, loadingMore: false });
            }
        }

        // 表格与滚动提示都由快照驱动，行内只保留纯文本单元格
        renderXzqTable(emptyTip = '未检索到匹配的行政区划要素') {
            const fields = this.xzqFields || [];
            const rows = this.xzqList.map((item) => ({
                id: String(item.id),
                cells: fields.map((f) => {
                    const text = (item.fields && item.fields[f]) || item[f] || item.name || item.id || '-';
                    return String(text);
                })
            }));
            this.setXzq({
                fields: fields.slice(),
                rows,
                total: this.xzqTotal,
                hasMore: this.xzqHasMore,
                emptyTip: rows.length === 0 ? emptyTip : '',
                emptyTipError: false
            });
        }

        selectXzqItem(id) {
            const item = (this.xzqList || []).find((it) => String(it.id) === String(id));
            if (item) this.onSelectXzqItem(item);
        }

        async onSelectXzqItem(item) {
            this.selectedXzqItem = item;
            this.setXzq({ selected: { id: String(item.id), label: this.getXzqItemFullName(item) } });

            this.clearXzqBoundaryData();

            try {
                const res = await fetch(`${this.config.xzqApiBase}/detail?level=${this.currentXzqLevel}&featureId=${item.id}`).then(r => r.json());
                if (res.code === 200 && res.data && this.map) {
                    const detail = res.data;
                    const geoData = detail.geojson ? (typeof detail.geojson === 'string' ? JSON.parse(detail.geojson) : detail.geojson) : null;

                    if (detail.bbox && Array.isArray(detail.bbox) && detail.bbox.length === 4) {
                        this.flyMapToBounds(detail.bbox, { padding: 50, duration: 800 });
                    }

                    if (geoData && this.selectedXzqItem && this.selectedXzqItem.id === item.id) {
                        this.setXzqBoundaryData(geoData);
                    }
                }
            } catch (err) {
                console.error('[PgrbRouteManager] 获取行政区要素详情异常:', err);
            }
        }

        flyMapToBounds(bounds, options = { padding: 50, duration: 800 }) {
            if (!this.map || !bounds) return;
            let bbox = bounds;
            if (Array.isArray(bounds) && bounds.length === 4 && typeof bounds[0] === 'number') {
                bbox = [[bounds[0], bounds[1]], [bounds[2], bounds[3]]];
            }
            try {
                this.map.fitBounds(bbox, {
                    padding: options.padding || 50,
                    duration: options.duration || 800
                });
            } catch (e) {
                console.warn('[PgrbRouteManager] fitBounds 异常:', e);
            }
        }

        async submitXzqBuild() {
            if (!this.selectedXzqItem) {
                alert('请先在列表中点击选中具体的要素！');
                return;
            }
            if (this.xzqUi.submitting) return;

            const netId = `xzq_${this.currentXzqLevel}_${this.selectedXzqItem.id}_3d`;
            const fullName = this.getXzqItemFullName(this.selectedXzqItem) || this.selectedXzqItem.name || this.selectedXzqItem.id;
            const netName = fullName;

            this.setXzq({
                submitting: true,
                msg: { visible: true, color: '#38bdf8', text: `正在基于【${netName}】提取 OSM 路网要素并构建 3D 立体分层拓扑（Layer-Aware Noding），请稍候...` }
            });

            const formData = new URLSearchParams();
            formData.append('level', this.currentXzqLevel);
            formData.append('featureId', this.selectedXzqItem.id);
            formData.append('networkId', netId);
            formData.append('networkName', netName);

            try {
                const res = await fetch(`${this.config.pgrbApiBase}/build-and-save`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: formData
                }).then(r => r.json());

                this.setXzq({ submitting: false });

                if (res.code === 200) {
                    this.setXzq({ msg: { visible: true, color: '#10b981', text: res.data ? res.data.msg : '路网相交构建成功！' } });
                    setTimeout(() => {
                        this.setXzq({ visible: false });
                        this.setLevel(this.currentXzqLevel);
                        this.fetchRoadNetworks(netId);
                    }, 1500);
                } else {
                    this.setXzq({ msg: { visible: true, color: '#ef4444', text: res.msg || '构建失败' } });
                }
            } catch (err) {
                this.setXzq({ submitting: false, msg: { visible: true, color: '#ef4444', text: `请求异常: ${err.message}` } });
                console.error('[PgrbRouteManager] 相交建图异常:', err);
            }
        }

        // ==========================================
        // 上传 SHP 并编译为 V3 PGRB 路网业务逻辑（状态推快照）
        // ==========================================
        setUpload(patch) {
            Object.assign(this.uploadUi, patch);
            this._emitUi();
        }

        openUploadModal(mode = 'folder') {
            this.detectedShpFile = null;
            this.detectedMatchedFiles = [];
            this.uploadMode = mode === 'files' ? 'files' : 'folder';
            this.setUpload({
                visible: true,
                mode: this.uploadMode,
                summary: { visible: false, color: '#38bdf8', text: '' },
                msg: { visible: false, color: '#38bdf8', text: '' },
                form: { id: '', name: '', encoding: 'GBK' },
                submitting: false,
                submitText: '上传并编译为 V3 路网'
            });
        }

        closeUploadModal() {
            if (!this.uploadUi.visible) return;
            this.setUpload({ visible: false });
        }

        switchUploadMode(mode) {
            if (!mode || mode === this.uploadMode) return;
            this.uploadMode = mode;
            this.detectedShpFile = null;
            this.detectedMatchedFiles = [];
            this.setUpload({
                mode,
                summary: { visible: false, color: '#38bdf8', text: '' },
                msg: { visible: false, color: '#38bdf8', text: '' }
            });
        }

        // 输入框只渲染快照，写入一律走这里，避免 DOM 与状态双写
        setUploadForm(patch) {
            this.setUpload({ form: Object.assign({}, this.uploadUi.form, patch) });
        }

        handleShpFilesChange(fileList, mode) {
            const files = Array.from(fileList || []);
            const validExts = ['.shp', '.dbf', '.shx', '.prj', '.cpg', '.sbn', '.sbx'];
            this.detectedMatchedFiles = files.filter(f => {
                const n = f.name.toLowerCase();
                return validExts.some(ext => n.endsWith(ext));
            });

            this.detectedShpFile = this.detectedMatchedFiles.find(f => f.name.toLowerCase().endsWith('.shp'));

            if (!this.detectedShpFile) {
                this.setUpload({
                    summary: {
                        visible: true,
                        color: '#ef4444',
                        text: mode === 'folder'
                            ? '所选目录中未检索到 .shp 矢量文件，请确保所选文件夹包含有效的 Shapefile 数据！'
                            : '未包含 .shp 主图层文件，请确保多选的文件中含有 .shp 几何主文件！'
                    }
                });
                return;
            }

            const rawBaseName = this.detectedShpFile.name.replace(/\.shp$/i, '');
            const cleanId = 'shp_' + rawBaseName.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '');

            // 自动填充只发生在「空值或上次自动生成的值」上，不覆盖用户手写
            const form = Object.assign({}, this.uploadUi.form);
            if (!form.id || form.id.startsWith('shp_')) form.id = cleanId;
            if (!form.name || form.name.endsWith('(SHP)')) form.name = `${rawBaseName} (SHP)`;

            const foundExts = new Set(this.detectedMatchedFiles.map(f => {
                const n = f.name.toLowerCase();
                return n.substring(n.lastIndexOf('.'));
            }));

            const requiredCore = ['.shp', '.dbf', '.shx', '.prj'];
            const missingCore = requiredCore.filter(ext => !foundExts.has(ext));

            let summary;
            if (mode === 'files' && missingCore.length > 0) {
                summary = {
                    visible: true,
                    color: '#f59e0b',
                    text: `核心文件未齐备：已选择 [ ${Array.from(foundExts).join(', ')} ]，缺少必备文件 [ ${missingCore.join(', ')} ]，请多选至少包含这 4 个基本文件！`
                };
            } else {
                summary = {
                    visible: true,
                    color: '#10b981',
                    text: missingCore.length === 0
                        ? `4个核心要素文件已齐备: ${this.detectedShpFile.name} (含 ${Array.from(foundExts).join(', ')}，共 ${this.detectedMatchedFiles.length} 个文件)`
                        : `检测到主矢量文件: ${this.detectedShpFile.name} (含配套格式: ${Array.from(foundExts).join(', ')}，共 ${this.detectedMatchedFiles.length} 个相关文件)`
                };
            }
            this.setUpload({ form, summary });
        }

        async submitUploadShp() {
            if (!this.detectedShpFile || this.detectedMatchedFiles.length === 0) {
                alert(this.uploadMode === 'folder'
                    ? '请先选择包含有效 .shp 矢量文件的本地文件夹！'
                    : '请先多选包含 .shp、.dbf、.shx、.prj 核心文件的文件列表！');
                return;
            }
            if (this.uploadUi.submitting) return;

            if (this.uploadMode === 'files') {
                const foundExts = new Set(this.detectedMatchedFiles.map(f => f.name.toLowerCase().substring(f.name.lastIndexOf('.'))));
                const requiredCore = ['.shp', '.dbf', '.shx', '.prj'];
                const missingCore = requiredCore.filter(ext => !foundExts.has(ext));
                if (missingCore.length > 0) {
                    alert(`缺少必需的核心 Shapefile 文件：${missingCore.join(', ')}！\nShapefile 构网必须同时包含 .shp、.dbf、.shx、.prj 这 4 个基本文件。`);
                    return;
                }
            }

            const form = this.uploadUi.form || {};
            const netId = String(form.id || '').trim();
            const netName = String(form.name || '').trim() || netId;
            const encoding = form.encoding || 'GBK';

            if (!netId) {
                alert('请输入路网唯一标识 Code！');
                return;
            }
            if (!/^[a-zA-Z0-9_]+$/.test(netId)) {
                alert('路网标识 Code 仅支持英文字母、数字和下划线！');
                return;
            }

            this.setUpload({
                submitting: true,
                submitText: '上传中...',
                msg: { visible: true, color: '#38bdf8', text: '[步骤 1/2] 正在上传 Shapefile 并在 PostGIS 中生成拓扑节点...' }
            });

            try {
                // 1. 上传 SHP 文件夹 / 多文件至 PostGIS
                const formData = new FormData();
                for (const f of this.detectedMatchedFiles) {
                    formData.append('files', f);
                }
                formData.append('networkId', netId);
                formData.append('networkName', netName);
                formData.append('encoding', encoding);

                const uploadRes = await fetch(`${this.config.routeDataManageApiBase}/upload-shp-folder`, {
                    method: 'POST',
                    body: formData
                }).then(r => r.json());

                if (uploadRes.code !== 200) {
                    throw new Error(uploadRes.msg || '上传并在 PostGIS 构建拓扑失败');
                }

                // 2. 编译落盘为 V3 .pgrb 二进制文件与凹包外包边界
                this.setUpload({
                    submitText: '编译 V3...',
                    msg: { visible: true, color: '#38bdf8', text: '[步骤 2/2] PostGIS 拓扑构建成功，正在编译落盘为 V3 二进制路网与凹包边界...' }
                });
                const compileParams = new URLSearchParams();
                compileParams.append('networkId', netId);
                compileParams.append('level', 'shp');

                const compileRes = await fetch(`${this.config.pgrbApiBase}/recompile`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: compileParams
                }).then(r => r.json());

                if (compileRes.code !== 200) {
                    throw new Error(compileRes.msg || '编译 V3 PGRB 失败');
                }

                const sizeFmt = compileRes.data && compileRes.data.fileSizeFmt ? compileRes.data.fileSizeFmt : '就绪';
                this.setUpload({ msg: { visible: true, color: '#10b981', text: `路网创建并落盘成功！最新文件体积: ${sizeFmt}` } });

                setTimeout(() => {
                    this.setUpload({ visible: false });
                    this.setLevel('shp');
                    this.fetchRoadNetworks(netId);
                }, 1200);
            } catch (err) {
                console.error('[PgrbRouteManager] SHP 上传或构建异常:', err);
                this.setUpload({
                    submitting: false,
                    submitText: '上传并编译为 V3 路网',
                    msg: { visible: true, color: '#ef4444', text: `错误: ${err.message}` }
                });
            }
        }
    }

    window.WmtsRoadManager = new WmtsRoadManager();
    window.PgrbRouteManager = new PgrbRouteManager();

})(window);
