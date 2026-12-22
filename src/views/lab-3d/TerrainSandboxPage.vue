<template>
    <div class="terrain-page">
        <div class="no-select" id="map"></div>

        <!-- 左上角：坐标显隐开关 + 说明按钮 -->
        <div class="hud-top-left no-select">
            <div class="hud-bar">
                <button
                    type="button"
                    class="hud-toggle-btn"
                    :class="{ 'is-active': showCoord }"
                    :aria-pressed="showCoord"
                    @click="toggleCoord"
                >
                    <svg viewBox="0 0 20 20" fill="none" class="hud-icon" aria-hidden="true">
                        <circle cx="10" cy="10" r="6.5" stroke="currentColor" stroke-width="1.6" />
                        <path d="M10 1.8V4.6M10 15.4V18.2M1.8 10H4.6M15.4 10H18.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                        <circle cx="10" cy="10" r="1.8" fill="currentColor" />
                    </svg>
                    <span>坐标拾取</span>
                </button>

                <span class="hud-divider" aria-hidden="true"></span>

                <button
                    type="button"
                    class="hud-toggle-btn"
                    :class="{ 'is-active': showPageInfo }"
                    :aria-expanded="showPageInfo"
                    @click="showPageInfo = !showPageInfo"
                >
                    <svg viewBox="0 0 20 20" fill="none" class="hud-icon" aria-hidden="true">
                        <circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.6" />
                        <path d="M10 9.2V13.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                        <circle cx="10" cy="6.4" r="1" fill="currentColor" />
                    </svg>
                    <span>说明</span>
                </button>
            </div>

            <div v-show="showCoord" class="coord-readout">
                {{ coordInfo || '移动鼠标至地图查看经纬度' }}
            </div>

            <!-- 可折叠说明面板（深翠毛玻璃，与主站风格统一） -->
            <div v-if="showPageInfo" class="guide-panel">
                <div class="guide-header">
                    <span class="guide-title">操作与数据说明</span>
                    <button type="button" class="icon-btn" title="收起说明" aria-label="收起说明" @click="showPageInfo = false">
                        <svg viewBox="0 0 16 16" fill="none" class="btn-svg" aria-hidden="true">
                            <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                        </svg>
                    </button>
                </div>

                <div class="guide-group">
                    <div class="guide-label">地形框选</div>
                    <p class="guide-text">点击左下角「框选生成 3D 地形」后在地图上拖拽矩形；覆盖范围为雅安市，单边建议小于 0.08°（约 8km）。</p>
                </div>

                <div class="guide-group">
                    <div class="guide-label">数据来源</div>
                    <p class="guide-text">DEM 采用自建 GeoServer WCS（FABDEM 30m），DOM 采用天地图 Zoom 18 级 WMTS 影像。</p>
                </div>

                <div class="guide-group">
                    <div class="guide-label">3D 窗口交互</div>
                    <p class="guide-text">拖拽标题栏移动窗口，拖拽边缘或右下角调整尺寸；左键旋转、右键平移、滚轮缩放。</p>
                </div>

                <div class="guide-group">
                    <div class="guide-label">图层开关</div>
                    <p class="guide-text">支持独立切换河流、桥梁、网格线框、点击查询与扩散圆环（ring_wave Shader）。</p>
                </div>
            </div>
        </div>

        <!-- 左下角：主操作按钮（框选生成 / 取消框选） -->
        <div class="hud-bottom-left no-select">
            <button
                type="button"
                class="primary-fab"
                :class="{ 'is-selecting': isSelecting }"
                @click="HD1"
            >
                <svg v-if="!isSelecting" viewBox="0 0 20 20" fill="none" class="fab-icon" aria-hidden="true">
                    <path d="M3 6V4C3 3.45 3.45 3 4 3H6M14 3H16C16.55 3 17 3.45 17 4V6M17 14V16C17 16.55 16.55 17 16 17H14M6 17H4C3.45 17 3 16.55 3 16V14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                    <path d="M6.5 12.5L9 9.5L11.2 11.5L13.5 8.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <svg v-else viewBox="0 0 20 20" fill="none" class="fab-icon" aria-hidden="true">
                    <path d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                </svg>
                <span>{{ isSelecting ? '取消框选' : '框选生成 3D 地形' }}</span>
            </button>
            <div v-if="isSelecting" class="select-hint">在地图上按住鼠标左键拖拽矩形区域</div>
        </div>

        <!-- 非阻塞顶部提示条（替代原生 alert） -->
        <transition name="notice-fade">
            <div v-if="noticeText" class="notice-banner" :class="`is-${noticeType}`" role="status" aria-live="polite">
                <span>{{ noticeText }}</span>
                <button type="button" class="notice-close" aria-label="关闭提示" @click="noticeText = ''">
                    <svg viewBox="0 0 16 16" fill="none" class="btn-svg" aria-hidden="true">
                        <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                    </svg>
                </button>
            </div>
        </transition>

        <!-- 3D 浮动预览窗口（保留 Window_3D / .v_header / threeCon1 供 dragResize 与 Three.js 复用） -->
        <div class="viewer_3d" id="Window_3D" :style="{ visibility: show3DWindow ? 'visible' : 'hidden' }">
            <div class="v_header">
                <div class="v_title_group">
                    <span class="v_title">三维地形预览</span>
                    <span class="v_meta">FABDEM 30m · 天地图 Zoom 18</span>
                </div>
                <div class="header_controls" @mousedown.stop>
                    <button
                        type="button"
                        class="viewer_ctrl_btns"
                        id="reloadScene1"
                        title="重置视角"
                        aria-label="重置视角"
                        @click="resetCamera"
                    >
                        <svg viewBox="0 0 16 16" fill="none" class="btn-svg" aria-hidden="true">
                            <path d="M13 8A5 5 0 1 1 11.4 4.35L13 5.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                            <path d="M13 2.5V5.8H9.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        class="viewer_ctrl_btns close-btn"
                        id="clo_con1"
                        title="关闭窗口"
                        aria-label="关闭窗口"
                        @click="close3DWindow"
                    >
                        <svg viewBox="0 0 16 16" fill="none" class="btn-svg" aria-hidden="true">
                            <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                        </svg>
                    </button>
                </div>
            </div>

            <div class="three_container" id="threeCon1" ref="threeContainer"></div>

            <div class="sh_ctr_group no-select">
                <button
                    type="button"
                    class="ctrl-chip"
                    :class="{ 'is-active': showRiver }"
                    :aria-pressed="showRiver"
                    @click="toggleRiver"
                >
                    河流
                </button>
                <button
                    type="button"
                    class="ctrl-chip"
                    :class="{ 'is-active': showBridge }"
                    :aria-pressed="showBridge"
                    @click="toggleBridge"
                >
                    桥梁
                </button>
                <button
                    type="button"
                    class="ctrl-chip"
                    :class="{ 'is-active': showGrid }"
                    :aria-pressed="showGrid"
                    @click="toggleGrid"
                >
                    网格
                </button>
                <button
                    type="button"
                    class="ctrl-chip"
                    :class="{ 'is-active': showClickQuery }"
                    :aria-pressed="showClickQuery"
                    @click="toggleClickQuery"
                >
                    点击查询
                </button>
                <button
                    type="button"
                    class="ctrl-chip"
                    :class="{ 'is-active': showRing }"
                    :aria-pressed="showRing"
                    @click="toggleRing"
                >
                    扩散查询
                </button>
                <span class="resize-corner-grip" aria-hidden="true">
                    <svg viewBox="0 0 12 12" fill="none">
                        <path d="M10.5 4.5L4.5 10.5M10.5 8L8 10.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
                    </svg>
                </span>
            </div>
        </div>

        <!-- 地形生成加载遮罩 -->
        <div v-if="loading" class="loading-overlay">
            <div class="modal-card loading-card">
                <div class="loading-spinner"></div>
                <div class="loading-label">{{ loadingText }}</div>
            </div>
        </div>

        <!-- 瓦片下载进度遮罩 -->
        <div v-if="showDownloadProgress" class="progress-overlay">
            <div class="modal-card progress-container">
                <div class="progress-header">
                    <span class="progress-title">正在下载影像瓦片</span>
                    <span class="progress-pct">{{ Math.round(downloadProgress) }}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" :style="{ width: downloadProgress + '%' }"></div>
                </div>
                <div class="progress-info">
                    <span>已完成 {{ loadedTiles }} / {{ totalTiles }} 张</span>
                    <span>Zoom 18</span>
                </div>
            </div>
        </div>

        <!-- 确认下载对话框 -->
        <div v-if="showTileInfo" class="dialog-overlay">
            <div class="modal-card confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="tileDialogTitle">
                <div id="tileDialogTitle" class="dialog-title">确认加载影像瓦片</div>
                <p class="dialog-desc">当前框选范围较大，继续将下载以下天地图影像与注记瓦片。</p>
                <div class="dialog-metrics">
                    <div class="metric-cell">
                        <span class="metric-label">瓦片数量</span>
                        <span class="metric-value">{{ tileCount }} 张</span>
                    </div>
                    <div class="metric-cell">
                        <span class="metric-label">影像层级</span>
                        <span class="metric-value">Zoom 18</span>
                    </div>
                </div>
                <div class="dialog-buttons">
                    <button type="button" class="btn-cancel-dialog" @click="cancelSelection">取消</button>
                    <button type="button" class="btn-confirm-dialog" @click="confirmDownload">开始生成</button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
/**
 * 现切三维地形沙盘（第三阶段 3.2-F：地形三页合一）
 *
 * 原 terrainData（1453，底座）/ LiveSlicedTerrain（1333，过渡副本）/ TianDiTu/DatabaseRiver（525，未接线的 stub）
 * 三页共用同一套管线：框选 → WCS DEM(GeoTIFF) → 网格 + 天地图 z18 DOM 贴图 → Three.js 场景。
 * 现在只保留本页：
 *   - LiveSlicedTerrain 是底座去掉河流/桥梁/点击查询后的子集，本页已吸收其 WCS/DEM 请求的
 *     HTTP 失败校验与 setDEMUrl 失败兜底；
 *   - DatabaseRiver 只有 6 个「无事件绑定」的开关壳（DEM 加载是 TODO），其中「网格」「扩散查询」
 *     在这里真正落地：网格 = DOM 贴图/线框材质切换，扩散查询 = ring_wave 扩散环单独开关。
 *
 * 工具模块随页面迁到 views/lab-3d/terrain/：
 *   utilsTianditu.js 底图瓦片与 DEM/WCS 工具、utilsThree.js DEM 网格与河流/桥梁三维对象、
 *   dragResize.js 3D 窗口拖拽缩放。
 * 矩形框选 rectTool.js 被 WMTS 瓦片下载页复用，已上移到 utils/rectTool.js。
 *
 * 顺带修掉两个既有缺陷：底图改走 utils/tiandituToken.js 统一加载（带上 authkey，
 * 之前 tk 为空，瓦片全被拦截）；框选改用 rectTool.js（本地定制版 API 没有
 * T.RectangleTool，原写法在 onMounted 直接抛错，导致 T 按钮失效、3D 无法生成）。
 */
import { ref, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import { api, getToken } from '@/utils/request.js'
import { loadTiandituScript } from '@/utils/tiandituToken.js'

import { clearOverLays, lngLatToTile, c_dom_img_cia_lv, setDEMUrl, setSourceBounds, getBbox, cal_riv_intersects, resolveApiBaseUrl } from './terrain/utilsTianditu.js'
import { c_mesh_dem, c_polyline_riv_animate, createScene, c_bridge, deleteGroup, calFontSizeByGeoBBox } from './terrain/utilsThree.js'
import { makeDraggableAndResizable } from './terrain/dragResize.js'
import { createRectTool } from '@/utils/rectTool.js'
import { dash_line_flow_vs2, dash_line_flow_fs2, ring_wave_vs2, ring_wave_fs2 } from '../../utils/three_scene_shaders.js'

const riverShaderVS1 = `
            attribute float lineProgress;
            varying float vProgress;
            varying vec2 vUv;
            
            void main() {
                vProgress = lineProgress;
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `;

const riverShaderFS1 = `
            uniform sampler2D colorTexture;
            varying float vProgress;
            varying vec2 vUv;
            uniform float time;
            
            void main() {
                vec2 animatedTexCoord = vec2(fract(vProgress - time), vUv.y);
                vec4 textureColor = texture2D(colorTexture, animatedTexCoord);
                gl_FragColor = textureColor;
            }
        `;

// State
const showCoord = ref(false)
const coordInfo = ref('')
const show3DWindow = ref(false)
const showRiver = ref(true)
const showBridge = ref(true)
const showClickQuery = ref(false)
const showGrid = ref(false)
const showRing = ref(false)
const showPageInfo = ref(false)
const loading = ref(false)
const loadingText = ref('正在生成三维地形...')
const isSelecting = ref(false)
const noticeText = ref('')
const noticeType = ref('warning')
const threeContainer = ref(null)
let noticeTimer = null

const showNotice = (msg, type = 'warning', duration = 3600) => {
    noticeText.value = msg
    noticeType.value = type
    if (noticeTimer) clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => {
        noticeText.value = ''
        noticeTimer = null
    }, duration)
}

// Download Progress State
const showTileInfo = ref(false)
const tileCount = ref(0)
const showDownloadProgress = ref(false)
const downloadProgress = ref(0)
const totalTiles = ref(0)
const loadedTiles = ref(0)

// Pending State
let pendingBbox = null

let map = null
let recTool = null
let demOverLayerList = []
let scene1, camera1, renderer1, control1
let animationId
let riverFetchTimer = null
let riverMoveEndHandler = null
let river_line_material = null
let brdige_lable_line_material = null
let click_query_label_line_material = null
let click_ring_material = null
let click_geo_marker_query = null
let click_geo_marker_ring = null
let currentRect = null

//2D_3D共享数据
let river_list = []
let bridge_list = []


// Main Functions
const toggleCoord = () => {
    showCoord.value = !showCoord.value
    if (showCoord.value) {
        map.addEventListener('mousemove', onMapMousemove)
    } else {
        map.removeEventListener('mousemove', onMapMousemove)
    }
}

const onMapMousemove = (e) => {
    const jd = e.lnglat.getLng().toFixed(5)
    const wd = e.lnglat.getLat().toFixed(5)
    coordInfo.value = `${jd}° E  ·  ${wd}° N`
}

const resetCamera = () => {
    if (camera1) camera1.position.set(0, 5, 6.5)
}

// 3D 窗口缩放时同步相机宽高比与渲染尺寸。
// 尺寸以 #threeCon1 的实际内容盒为准：窗口高度要扣除 header 和开关栏，
// 直接拿窗口 width/height 会让 canvas 溢出一截被 overflow:hidden 裁掉，宽高比也会偏。
const syncThreeSize = () => {
    if (!camera1 || !renderer1 || !threeContainer.value) return
    const width = threeContainer.value.clientWidth
    const height = threeContainer.value.clientHeight
    if (!width || !height) return
    camera1.aspect = width / height
    camera1.updateProjectionMatrix()
    renderer1.setSize(width, height)
}

const close3DWindow = () => {
    show3DWindow.value = false
    clearOverLays(map, demOverLayerList)
    if (recTool) recTool.clear()
    // 清理点击查询 canvas 监听器
    if (renderer1 && renderer1.domElement._clickQueryCleanup) {
        renderer1.domElement._clickQueryCleanup()
        delete renderer1.domElement._clickQueryCleanup
    }
    click_query_label_line_material = null
    click_ring_material = null
    click_geo_marker_query = null
    click_geo_marker_ring = null
    currentRect = null
    showClickQuery.value = false
    showRing.value = false
}

const startTerrainGeneration = async (bbox_geo_expand) => {
    // Reset progress
    downloadProgress.value = 0
    loadedTiles.value = 0
    showRiver.value = true  // 重置河流显示状态
    showBridge.value = true // 重置桥梁显示状态
    showClickQuery.value = false // 重置点击查询显示状态
    showGrid.value = false // 重置网格（材质随新 DEM 重建）
    showRing.value = false // 重置扩散查询显示状态
    click_query_label_line_material = null
    click_ring_material = null
    click_geo_marker_query = null
    click_geo_marker_ring = null

    loadingText.value = '正在获取 DEM 高程与天地图影像...'
    loading.value = true
    try {

        // Draw Rect
        const rectPts = [
            new window.T.LngLat(bbox_geo_expand.getSouthWest().getLng(), bbox_geo_expand.getSouthWest().getLat()),
            new window.T.LngLat(bbox_geo_expand.getSouthWest().getLng(), bbox_geo_expand.getNorthEast().getLat()),
            new window.T.LngLat(bbox_geo_expand.getNorthEast().getLng(), bbox_geo_expand.getNorthEast().getLat()),
            new window.T.LngLat(bbox_geo_expand.getNorthEast().getLng(), bbox_geo_expand.getSouthWest().getLat())
        ]
        // 天地图 Polygon 的描边色键是 color（默认 #0000FF 蓝），不是 strokeColor
        const rect = new window.T.Polygon(rectPts, {
            color: 'green',
            weight: 1,
            opacity: 0.8,
            fillColor: 'green',
            fillOpacity: 0.08
        })
        map.addOverLay(rect)
        demOverLayerList.push(rect)
        currentRect = rect
        recTool.clear()

        // 计算并绘制bbox内的河流
        const river_ins_list = cal_riv_intersects(river_list, bbox_geo_expand, map, demOverLayerList)

        // Fetch DEM (Assuming the URL is constructed based on bbox_geo_expand, need to reconstruct it here)
        const minX = bbox_geo_expand.getSouthWest().lng
        const minY = bbox_geo_expand.getSouthWest().lat
        const maxX = bbox_geo_expand.getNorthEast().lng
        const maxY = bbox_geo_expand.getNorthEast().lat
        const layerName = 'elevation:sc_dem_fab'
        const apiBase = resolveApiBaseUrl()
        const DEMUrl = `${apiBase}/geoserver/wcs?service=WCS&version=2.0.1&request=GetCoverage&coverageId=${layerName}&format=image/tiff&subset=Long(${minX},${maxX})&subset=Lat(${minY},${maxY})`

        const demResp = await fetch(DEMUrl)
        if (!demResp.ok) throw new Error(`GeoServer WCS 请求失败: HTTP ${demResp.status}`)
        const demContentType = (demResp.headers.get('content-type') || '').toLowerCase()
        if (demContentType.includes('xml') || demContentType.includes('html')) {
            throw new Error(`GeoServer WCS 返回非 GeoTIFF 响应: ${demContentType}`)
        }
        const demArrayBuffer = await demResp.arrayBuffer()

        // Clear Three Objects
        const old_mesh = scene1.getObjectByName('mesh_dem')
        if (old_mesh) {
            old_mesh.geometry.dispose()
            old_mesh.material.dispose()
            scene1.remove(old_mesh)
        }

        const [mesh_dem, minEle, maxEle, geometry] = await c_mesh_dem(demArrayBuffer, camera1, 'mesh_dem')

        const box3 = new THREE.Box3().setFromObject(mesh_dem);
        const textureLoader = new THREE.TextureLoader();
        const colorTexture = textureLoader.load('/images/spriteLine.png');

        river_line_material = new THREE.ShaderMaterial({
            uniforms: {
                // 定义一个颜色uniform
                colorTexture: { value: colorTexture },
                time: { value: 0 }
            },
            vertexShader: riverShaderVS1,
            fragmentShader: riverShaderFS1,
        });
        const riv_group = await c_polyline_riv_animate(scene1, mesh_dem, box3, river_ins_list, bbox_geo_expand, river_line_material)

        brdige_lable_line_material = await c_bridge(scene1, mesh_dem, bridge_list, bbox_geo_expand)
        const showProgress = totalTiles.value > 200
        if (showProgress) {
            showDownloadProgress.value = true
        }

        const domCanvas = await c_dom_img_cia_lv(bbox_geo_expand, 18, { showProgress, loadedTiles, totalTiles, downloadProgress })
        const texture = new THREE.CanvasTexture(domCanvas)
        texture.colorSpace = THREE.SRGBColorSpace

        const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
        // 网格开关：同一 geometry 再挂一份线框材质，切「网格」只换材质、不重建 DEM
        mesh_dem.userData.texMaterial = mat
        mesh_dem.userData.gridMaterial = new THREE.MeshBasicMaterial({ color: 0x9be8c6, wireframe: true })
        mesh_dem.material = showGrid.value ? mesh_dem.userData.gridMaterial : mat
        scene1.add(mesh_dem)

        // 初始化点击查询功能
        initThreeClick(currentRect, map, scene1, renderer1, camera1, mesh_dem, bbox_geo_expand, minEle, maxEle)

        show3DWindow.value = true
        // Enable dragging/resizing after showing
        setTimeout(() => {
            makeDraggableAndResizable(document.getElementById('Window_3D'), syncThreeSize)
        }, 100)

    } catch (e) {
        console.error(e)
        showNotice('地形数据加载失败，请缩小范围或稍后重试', 'error', 4800)
    } finally {
        loading.value = false
        showDownloadProgress.value = false
    }
}

const confirmDownload = () => {
    showTileInfo.value = false
    if (pendingBbox) {
        startTerrainGeneration(pendingBbox)
        pendingBbox = null // Clear after use
    }
}

const cancelSelection = () => {
    showTileInfo.value = false
    recTool.clear()
    pendingBbox = null
}

const HD1 = async () => {
    if (!recTool) return
    if (isSelecting.value) {
        recTool.removeEventListener('draw')
        recTool.clear()
        isSelecting.value = false
        return
    }

    clearOverLays(map, demOverLayerList)
    show3DWindow.value = false
    noticeText.value = ''
    recTool.removeEventListener('draw')
    recTool.clear()
    recTool.open()
    isSelecting.value = true

    const bbox_geo = await getBbox(recTool)
    isSelecting.value = false

    const x_range = bbox_geo.getNorthEast().lng - bbox_geo.getSouthWest().lng
    const y_range = bbox_geo.getNorthEast().lat - bbox_geo.getSouthWest().lat

    if (x_range >= 0.08 || y_range >= 0.08) {
        showNotice('框选范围过大（单边须小于 0.08°），请重新选择', 'warning')
        recTool.clear()
        return
    } else if (x_range <= 0.0003 || y_range <= 0.0003) {
        showNotice('框选范围过小，请拖动稍大区域后松开', 'warning')
        recTool.clear()
        return
    }

    // 计算与 WCS DEM 实际覆盖范围对齐后的扩展 BBox（失败则退回原始框选边界）
    loadingText.value = '正在计算 DEM 覆盖范围...'
    loading.value = true
    let bbox_geo_expand = bbox_geo
    try {
        const [, bounds] = await setDEMUrl('elevation:sc_dem_fab', bbox_geo)
        bbox_geo_expand = new window.T.LngLatBounds(
            new window.T.LngLat(bounds[0], bounds[1]),
            new window.T.LngLat(bounds[2], bounds[3])
        )
    } catch (e) {
        console.warn('计算扩展 DEM 边界失败，使用原始框选边界', e)
    } finally {
        loading.value = false
    }

    // Calculate Tile Count using the EXPANDED BBox
    const zoom = 18
    const expMinX = bbox_geo_expand.getSouthWest().lng
    const expMinY = bbox_geo_expand.getSouthWest().lat
    const expMaxX = bbox_geo_expand.getNorthEast().lng
    const expMaxY = bbox_geo_expand.getNorthEast().lat

    const nw = lngLatToTile(expMinX, expMaxY, zoom)
    const ne = lngLatToTile(expMaxX, expMaxY, zoom)
    const sw = lngLatToTile(expMinX, expMinY, zoom)
    const se = lngLatToTile(expMaxX, expMinY, zoom)

    const minCol = Math.min(nw[0], sw[0])
    const maxCol = Math.max(ne[0], se[0])
    const minRow = Math.min(ne[1], se[1])
    const maxRow = Math.max(nw[1], sw[1])

    const count = (maxCol - minCol + 1) * (maxRow - minRow + 1)
    // Double the count because we download IMG and CIA
    tileCount.value = count * 2
    totalTiles.value = count * 2

    if (tileCount.value > 200) {
        pendingBbox = bbox_geo_expand
        showTileInfo.value = true
    } else {
        startTerrainGeneration(bbox_geo_expand)
    }
}

const toggleRiver = () => {
    if (!scene1) return
    const group = scene1.getObjectByName('river_group')
    if (group) {
        showRiver.value = !showRiver.value
        group.traverse(s => {
            s.visible = showRiver.value
        })
    }
}

const toggleBridge = () => {
    if (!scene1) return
    const group = scene1.getObjectByName('bridge_group')
    if (group) {
        showBridge.value = !showBridge.value
        group.traverse(s => {
            s.visible = showBridge.value
        })
    }
}

const toggleClickQuery = () => {
    if (!scene1) return
    showClickQuery.value = !showClickQuery.value
    // 原实现里「点击查询」一并控制指示线/坐标标签与扩散环，合一后拆成两个开关
    const queryGroup = scene1.getObjectByName('three_click_query_group')
    if (queryGroup) queryGroup.traverse(s => { s.visible = showClickQuery.value })
    if (click_geo_marker_query) {
        if (showClickQuery.value) {
            click_geo_marker_query.show()
        } else {
            click_geo_marker_query.hide()
        }
    }
}

// 扩散查询：只切 ring_wave 扩散环（与 2D 图上的同名标记），可单独开启
const toggleRing = () => {
    if (!scene1) return
    showRing.value = !showRing.value
    const ringGroup = scene1.getObjectByName('three_click_ring_group')
    if (ringGroup) ringGroup.traverse(s => { s.visible = showRing.value })
    if (click_geo_marker_ring) {
        if (showRing.value) {
            click_geo_marker_ring.show()
        } else {
            click_geo_marker_ring.hide()
        }
    }
}

// 网格：在 DOM 贴图与线框材质之间切换（同一 geometry，不重建 DEM）
const toggleGrid = () => {
    showGrid.value = !showGrid.value
    const mesh = scene1 && scene1.getObjectByName('mesh_dem')
    if (mesh && mesh.userData.texMaterial && mesh.userData.gridMaterial) {
        mesh.material = showGrid.value ? mesh.userData.gridMaterial : mesh.userData.texMaterial
    }
}

function createCoordSprite(longitude, latitude, elevation, point, text_color, fontSize) {
    const scale = fontSize <= 8 ? 8 : 4
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const baseWidth = 256, baseHeight = 256
    canvas.width = baseWidth * scale
    canvas.height = baseHeight * scale
    context.scale(scale, scale)
    context.font = `bold ${fontSize}px Arial, sans-serif`
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    const lines = [`经度：${longitude}`, `纬度：${latitude}`, `高程：${elevation}`]
    const lineHeight = fontSize * 1.2
    const maxTextWidth = Math.max(...lines.map(l => context.measureText(l).width))
    const textHeight = lines.length * lineHeight
    const paddingH = Math.max(2, fontSize * 0.4)
    const paddingV = Math.max(1, fontSize * 0.3)
    const bgWidth = maxTextWidth + paddingH * 2
    const bgHeight = textHeight + paddingV * 2
    const centerX = baseWidth / 2, centerY = baseHeight / 2
    const alignedBgX = Math.floor(centerX - bgWidth / 2) + 0.5
    const alignedBgY = Math.floor(centerY - bgHeight / 2) + 0.5
    context.fillStyle = '#1e485a'
    context.fillRect(alignedBgX, alignedBgY, Math.floor(bgWidth), Math.floor(bgHeight))
    context.fillStyle = text_color
    lines.forEach((line, i) => {
        const textY = Math.floor(centerY - textHeight / 2 + lineHeight / 2 + i * lineHeight) + 0.5
        context.fillText(line, alignedBgX + paddingH, textY)
    })
    const texture = new THREE.CanvasTexture(canvas)
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true })
    const sprite = new THREE.Sprite(mat)
    sprite.position.copy(point)
    sprite.userData = { longitude, latitude, elevation, textColor: text_color, fontSize }
    return sprite
}

function updateCoordSprite(sprite, newPosition, newLon, newLat, newEle) {
    const material = sprite.material
    const oldTexture = material.map
    const { fontSize, textColor } = sprite.userData
    const scale = fontSize <= 8 ? 8 : 4
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const baseWidth = 256, baseHeight = 256
    canvas.width = baseWidth * scale
    canvas.height = baseHeight * scale
    context.scale(scale, scale)
    context.font = `bold ${fontSize}px Arial, sans-serif`
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    const lines = [`经度：${newLon}`, `纬度：${newLat}`, `高程：${newEle}`]
    const lineHeight = fontSize * 1.2
    const maxTextWidth = Math.max(...lines.map(l => context.measureText(l).width))
    const textHeight = lines.length * lineHeight
    const paddingH = Math.max(2, fontSize * 0.4)
    const paddingV = Math.max(1, fontSize * 0.3)
    const bgWidth = maxTextWidth + paddingH * 2
    const bgHeight = textHeight + paddingV * 2
    const centerX = baseWidth / 2, centerY = baseHeight / 2
    const alignedBgX = Math.floor(centerX - bgWidth / 2) + 0.5
    const alignedBgY = Math.floor(centerY - bgHeight / 2) + 0.5
    context.fillStyle = '#1e485a'
    context.fillRect(alignedBgX, alignedBgY, Math.floor(bgWidth), Math.floor(bgHeight))
    context.fillStyle = textColor
    lines.forEach((line, i) => {
        const textY = Math.floor(centerY - textHeight / 2 + lineHeight / 2 + i * lineHeight) + 0.5
        context.fillText(line, alignedBgX + paddingH, textY)
    })
    material.map = new THREE.CanvasTexture(canvas)
    material.needsUpdate = true
    if (oldTexture) oldTexture.dispose()
    if (newPosition) sprite.position.copy(newPosition)
    Object.assign(sprite.userData, { longitude: newLon, latitude: newLat, elevation: newEle })
}

const initThreeClick = (drawRect, tdtMap, sceneRef, renderRef, cameraRef, demMesh, bboxGeo, minEle, maxEle) => {
    deleteGroup(sceneRef, 'three_click_query_group')
    const clickQueryGroup = new THREE.Group()
    clickQueryGroup.name = 'three_click_query_group'
    deleteGroup(sceneRef, 'three_click_ring_group')
    const clickRingGroup = new THREE.Group()
    clickRingGroup.name = 'three_click_ring_group'

    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    const box3 = new THREE.Box3().setFromObject(demMesh)
    const fontSize = calFontSizeByGeoBBox(bboxGeo)

    const geo_min_x = bboxGeo.getSouthWest().getLng()
    const geo_min_y = bboxGeo.getSouthWest().getLat()
    const geo_max_x = bboxGeo.getNorthEast().getLng()
    const geo_max_y = bboxGeo.getNorthEast().getLat()
    const geo_w = geo_max_x - geo_min_x
    const geo_h = geo_max_y - geo_min_y
    const dem_w = box3.max.x - box3.min.x
    const dem_h = box3.max.z - box3.min.z
    const mesh_col = demMesh.geometry.parameters.widthSegments
    const mesh_row = demMesh.geometry.parameters.heightSegments
    const spere_radius = 100 / Math.min(mesh_col / geo_w, mesh_row / geo_h)

    // 指示线
    const dash_sp = new THREE.Vector3(0, 0, 0)
    const dash_ep = dash_sp.clone().setY(spere_radius * 6)
    const label_line_mat = new THREE.ShaderMaterial({
        vertexShader: dash_line_flow_vs2,
        fragmentShader: dash_line_flow_fs2,
        uniforms: { time: { value: 0.0 }, line_len: { value: dash_ep.distanceTo(dash_sp) } }
    })
    const label_line_mesh = new THREE.Line(new THREE.BufferGeometry().setFromPoints([dash_sp, dash_ep]), label_line_mat)
    label_line_mesh.position.set(-99999, -99999, -99999)
    label_line_mesh.renderOrder = 999
    label_line_mesh.frustumCulled = false

    // 坐标标注 Sprite
    const query_info = createCoordSprite(0, 0, 0, new THREE.Vector3(-99999, -99999, -99999), '#ffffff', fontSize)
    query_info.renderOrder = 1000

    // 扩散圆环（与DEM共用geometry）
    const ring_mat = new THREE.ShaderMaterial({
        vertexShader: ring_wave_vs2,
        fragmentShader: ring_wave_fs2,
        side: THREE.DoubleSide,
        transparent: true,
        uniforms: {
            circleCenter: { value: new THREE.Vector3(-99999, -99999, -99999) },
            circleRadius: { value: 0.5 },
            originalColor: { value: new THREE.Color('#436743') },
            time: { value: 0.0 }
        }
    })
    const ring_mesh = new THREE.Mesh(demMesh.geometry, ring_mat)
    ring_mesh.rotateX(-Math.PI / 2)
    ring_mesh.position.set(0, 0.0001, 0)

    clickQueryGroup.add(label_line_mesh)
    clickQueryGroup.add(query_info)
    clickRingGroup.add(ring_mesh)
    sceneRef.add(clickQueryGroup)
    sceneRef.add(clickRingGroup)

    // 初始隐藏（由开关控制）
    clickQueryGroup.traverse(s => { s.visible = false })
    clickRingGroup.traverse(s => { s.visible = false })

    // TDT 标注
    click_geo_marker_query = new window.T.Marker(new window.T.LngLat(0, 0))
    tdtMap.addOverLay(click_geo_marker_query)
    demOverLayerList.push(click_geo_marker_query)
    click_geo_marker_query.hide()

    click_geo_marker_ring = new window.T.Marker(new window.T.LngLat(0, 0))
    tdtMap.addOverLay(click_geo_marker_ring)
    demOverLayerList.push(click_geo_marker_ring)
    click_geo_marker_ring.hide()

    // 3D 窗口点击事件（mousedown + mouseup 区分拖拽与点击）
    const canvasEl = renderRef.domElement
    if (canvasEl._clickQueryCleanup) canvasEl._clickQueryCleanup()
    let mouseDownTime = 0
    const onMD = () => { mouseDownTime = Date.now() }
    const onMU = (e) => {
        if (Date.now() - mouseDownTime < 200) ThreeClickHD(e)
        mouseDownTime = 0
    }
    canvasEl.addEventListener('mousedown', onMD)
    canvasEl.addEventListener('mouseup', onMU)
    canvasEl._clickQueryCleanup = () => {
        canvasEl.removeEventListener('mousedown', onMD)
        canvasEl.removeEventListener('mouseup', onMU)
    }

    function calcGeoCoord(pointX, pointZ) {
        const p_x = pointX + dem_w / 2
        const p_z = dem_h / 2 - pointZ
        return [
            (geo_min_x + (p_x * geo_w) / dem_w).toFixed(5),
            (geo_min_y + (p_z * geo_h) / dem_h).toFixed(5)
        ]
    }

    function applyClickResult(point) {
        const ep = point.clone().setY(point.y + spere_radius * 6)
        const ele = (point.y * (maxEle - minEle) + minEle).toFixed(2)
        const [lon, lat] = calcGeoCoord(point.x, point.z)
        label_line_mesh.position.copy(point)
        ring_mat.uniforms.circleCenter.value = new THREE.Vector3(point.x, 0, point.z)
        updateCoordSprite(query_info, ep, lon, lat, ele)
        click_geo_marker_query.setLngLat(new window.T.LngLat(lon, lat))
        click_geo_marker_ring.setLngLat(new window.T.LngLat(lon, lat))
    }

    function ThreeClickHD(event) {
        if (!showClickQuery.value) return
        const rect = canvasEl.getBoundingClientRect()
        mouse.x = ((event.clientX - rect.left) / canvasEl.clientWidth) * 2 - 1
        mouse.y = -((event.clientY - rect.top) / canvasEl.clientHeight) * 2 + 1
        raycaster.setFromCamera(mouse, cameraRef)
        const hits = raycaster.intersectObjects([demMesh])
        if (hits.length > 0) applyClickResult(hits[0].point)
    }

    // TDT 地图点击事件
    if (drawRect) {
        drawRect.removeEventListener('mousedown')
        drawRect.addEventListener('mousedown', e => {
            if (!showClickQuery.value) return
            const jd = e.lnglat.lng
            const wd = e.lnglat.lat
            click_geo_marker_query.setLngLat(new window.T.LngLat(jd, wd))
            click_geo_marker_ring.setLngLat(new window.T.LngLat(jd, wd))
            const tx = ((jd - geo_min_x) * dem_w) / geo_w - dem_w / 2
            const tz = dem_h / 2 - ((wd - geo_min_y) * dem_h) / geo_h
            const startY = (demMesh.geometry.boundingBox ? demMesh.geometry.boundingBox.max.y : 2) + 10
            raycaster.set(new THREE.Vector3(tx, startY, tz), new THREE.Vector3(0, -1, 0))
            const hits = raycaster.intersectObjects([demMesh])
            if (hits.length > 0) {
                const point = hits[0].point
                const ep = point.clone().setY(point.y + spere_radius * 6)
                const ele = (point.y * (maxEle - minEle) + minEle).toFixed(2)
                const [lon, lat] = calcGeoCoord(point.x, point.z)
                label_line_mesh.position.copy(point)
                ring_mat.uniforms.circleCenter.value = new THREE.Vector3(point.x, 0, point.z)
                updateCoordSprite(query_info, ep, lon, lat, ele)
            }
        })
    }

    click_query_label_line_material = label_line_mat
    click_ring_material = ring_mat
}

const animate = () => {
    animationId = requestAnimationFrame(animate)
    if (river_line_material) river_line_material.uniforms.time.value += 0.001
    if (brdige_lable_line_material) brdige_lable_line_material.uniforms.time.value += 0.001
    if (click_query_label_line_material) click_query_label_line_material.uniforms.time.value += 0.001
    if (click_ring_material) click_ring_material.uniforms.time.value += 0.001
    if (control1) control1.update()
    if (renderer1 && scene1 && camera1) renderer1.render(scene1, camera1)
}

onMounted(async () => {
    // 统一入口：先取后端最新天地图 Key 再加载 /tianditu.api.js 并 setAuthKey，
    // 否则 T.tk 恒为 "tk=&"，底图瓦片全部被浏览器拦截
    try {
        await loadTiandituScript()
    } catch (e) {
        console.error('加载天地图 API 失败:', e)
        return
    }
    if (!window.T || !window.T.Map) {
        console.error('天地图 API 未就绪，跳过初始化')
        return
    }

    // Init Map
    map = new window.T.Map('map')
    map.centerAndZoom(new window.T.LngLat(103, 30), 15)
    map.disableDoubleClickZoom()
    map.addControl(new window.T.Control.MapType({ position: window.T_ANCHOR_BOTTOM_RIGHT }))

    // Rec Tool：本地定制版 API 里没有 T.RectangleTool，用 rectTool.js 的等价实现
    recTool = createRectTool(map, { fillColor: 'green', fillOpacity: 0.08 })

    const apiBaseUrl = resolveApiBaseUrl()
    setSourceBounds(`${apiBaseUrl}/geoserver/gwc/service/wmts?service=WMTS&version=1.0.0&request=GetCapabilities`, 'sc_dem_fab', map)

    // 加载河流：已登录时优先走 PostGIS 接口，未登录或 401 时自动回退到公开的 GeoServer WFS (hydro:ya_river)
    let useWfsRiverFallback = false
    let riverFetchSeq = 0

    const fetchRiversViaWfs = async (minLng, minLat, maxLng, maxLat) => {
        const params = new URLSearchParams({
            service: 'WFS',
            version: '1.0.0',
            request: 'GetFeature',
            typeName: 'hydro:ya_river',
            outputFormat: 'application/json',
            maxFeatures: '150',
            bbox: `${minLng},${minLat},${maxLng},${maxLat},EPSG:4326`
        })
        const response = await fetch(`${apiBaseUrl}/geoserver/hydro/ows?${params.toString()}`)
        if (!response.ok) {
            throw new Error(`WFS 河流请求失败: HTTP ${response.status}`)
        }
        const geojson = await response.json()
        const features = Array.isArray(geojson?.features) ? geojson.features : []
        return features.map(feature => ({
            name: feature?.properties?.name || '',
            geometry: feature?.geometry || null
        }))
    }

    const renderRivers = (rivers) => {
        if (!map) return
        // 清除旧河流
        river_list.forEach(item => {
            map.removeOverLay(item[0])
        })
        river_list = []

        rivers.forEach(riv => {
            if (!riv || !riv.geometry) return
            let geom
            try {
                geom = typeof riv.geometry === 'string' ? JSON.parse(riv.geometry) : riv.geometry
            } catch {
                return
            }
            const coord_json = geom?.coordinates
            if (!Array.isArray(coord_json)) return
            const riv_name = riv.name || ''

            let lines = []
            if (geom.type === 'MultiLineString') {
                lines = coord_json
            } else if (geom.type === 'LineString') {
                lines = [coord_json]
            }

            lines.forEach(line_coords => {
                if (!Array.isArray(line_coords) || line_coords.length < 2) return
                const points = line_coords
                    .filter(p => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
                    .map(p => new window.T.LngLat(Number(p[0]), Number(p[1])))
                if (points.length < 2) return
                const line = new window.T.Polyline(points, {
                    color: 'red',
                    weight: 0.8,
                    opacity: 0.8,
                    lineStyle: 'dash',
                })
                map.addOverLay(line)
                river_list.push([line, riv_name])
            })
        })
    }

    const fetchRiversInBounds = async () => {
        if (!map) return
        const bounds = map.getBounds()
        if (!bounds) return

        const minLng = Number(bounds.getSouthWest().lng)
        const minLat = Number(bounds.getSouthWest().lat)
        const maxLng = Number(bounds.getNorthEast().lng)
        const maxLat = Number(bounds.getNorthEast().lat)
        if (![minLng, minLat, maxLng, maxLat].every(Number.isFinite)) return

        const seq = ++riverFetchSeq

        try {
            let rivers = null

            if (!useWfsRiverFallback && getToken()) {
                const params = new URLSearchParams({
                    minLng: String(minLng),
                    minLat: String(minLat),
                    maxLng: String(maxLng),
                    maxLat: String(maxLat)
                })
                const result = await api.get(
                    `${apiBaseUrl}/get_geo_pg/geo/ya_rivers_bbox?${params.toString()}`,
                    { allowUnauthorized: true }
                )
                if (seq !== riverFetchSeq) return
                if (result && result.code === 200 && Array.isArray(result.data)) {
                    rivers = result.data
                } else if (result?.unauthorized) {
                    useWfsRiverFallback = true
                }
            } else {
                useWfsRiverFallback = true
            }

            if (!rivers) {
                rivers = await fetchRiversViaWfs(minLng, minLat, maxLng, maxLat)
                if (seq !== riverFetchSeq) return
            }

            renderRivers(rivers)
        } catch (error) {
            console.error('加载河流失败:', error)
        }
    }

    riverMoveEndHandler = fetchRiversInBounds
    riverFetchTimer = setTimeout(fetchRiversInBounds, 500)
    map.addEventListener('moveend', riverMoveEndHandler)

    // 加载桥梁（仅在存在有效登录态时请求受鉴权保护的 PostGIS 接口，避免游客态触发 401）
    if (getToken()) {
        api.get(`${apiBaseUrl}/get_geo_pg/geo/ya_bridges`, { allowUnauthorized: true })
            .then(result => {
                if (result && result.code === 200 && Array.isArray(result.data)) {
                    result.data.forEach(b => {
                        if (!b?.geometry) return
                        let geom
                        try {
                            geom = typeof b.geometry === 'string' ? JSON.parse(b.geometry) : b.geometry
                        } catch {
                            return
                        }
                        const coord_json = geom?.coordinates
                        if (!Array.isArray(coord_json) || coord_json.length < 2) return
                        const b_jd = Number(coord_json[0])
                        const b_wd = Number(coord_json[1])
                        if (!Number.isFinite(b_jd) || !Number.isFinite(b_wd)) return
                        const point = new window.T.LngLat(b_jd, b_wd)
                        const marker = new window.T.Marker(point, {
                            icon: new window.T.Icon({
                                iconUrl: '/images/bridge.png',
                                iconSize: new window.T.Point(15, 15),
                                iconAnchor: new window.T.Point(7.5, 7.5)
                            })
                        })
                        map.addOverLay(marker)
                        bridge_list.push([b_jd, b_wd, b.bridgeName])
                    })
                }
            })
            .catch(err => console.error('加载桥梁失败:', err))
    }

    // Init Three
    camera1 = new THREE.PerspectiveCamera(45, 610 / 650, 0.1, 1000000)
    camera1.position.set(1, 0, 3)

    const [s, c, r] = createScene(threeContainer.value, camera1)
    scene1 = s; control1 = c; renderer1 = r;

    animate()
})

onUnmounted(() => {
    if (noticeTimer) {
        clearTimeout(noticeTimer)
        noticeTimer = null
    }
    if (riverFetchTimer) {
        clearTimeout(riverFetchTimer)
        riverFetchTimer = null
    }
    if (map && riverMoveEndHandler) {
        map.removeEventListener('moveend', riverMoveEndHandler)
        riverMoveEndHandler = null
    }
    cancelAnimationFrame(animationId)
    if (recTool && recTool.destroy) recTool.destroy()
    if (renderer1) {
        renderer1.dispose()
        renderer1.forceContextLoss()
    }
})
</script>

<style scoped>
.terrain-page {
    width: 100%;
    height: 100%;
    position: relative;
    background-color: #041210;
    font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

#map {
    width: 100%;
    height: 100%;
}

.no-select {
    user-select: none;
}

/* 左上角统一深翠控制栏 */
.hud-top-left {
    position: absolute;
    top: 20px;
    left: 20px;
    z-index: 560;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    pointer-events: none;
}

.hud-bar {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px;
    background: rgba(6, 23, 22, 0.86);
    border: 1px solid rgba(94, 206, 144, 0.22);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 8, 7, 0.36);
    backdrop-filter: blur(12px);
    pointer-events: auto;
}

.hud-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: #c5ded6;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.hud-toggle-btn:hover {
    color: #f1f8f5;
    background: rgba(94, 206, 144, 0.1);
}

.hud-toggle-btn.is-active {
    color: #5ece90;
    background: rgba(0, 88, 66, 0.6);
    border-color: rgba(94, 206, 144, 0.35);
}

.hud-toggle-btn:focus-visible,
.primary-fab:focus-visible,
.ctrl-chip:focus-visible,
.viewer_ctrl_btns:focus-visible,
.icon-btn:focus-visible,
.btn-confirm-dialog:focus-visible,
.btn-cancel-dialog:focus-visible,
.notice-close:focus-visible {
    outline: 2px solid #5ece90;
    outline-offset: 2px;
}

.hud-icon {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
}

.hud-divider {
    width: 1px;
    height: 18px;
    background: rgba(94, 206, 144, 0.16);
}

.coord-readout {
    padding: 6px 12px;
    background: rgba(6, 23, 22, 0.84);
    border: 1px solid rgba(94, 206, 144, 0.18);
    border-radius: 8px;
    color: #e6f4ef;
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
    font-size: 12.5px;
    letter-spacing: 0.01em;
    white-space: nowrap;
    backdrop-filter: blur(10px);
    pointer-events: auto;
}

/* 可折叠说明面板 */
.guide-panel {
    width: 312px;
    max-width: calc(100vw - 40px);
    padding: 16px;
    background: rgba(6, 22, 21, 0.92);
    border: 1px solid rgba(94, 206, 144, 0.24);
    border-radius: 12px;
    box-shadow: 0 12px 32px rgba(0, 8, 7, 0.48);
    backdrop-filter: blur(14px);
    color: #d6e9e2;
    pointer-events: auto;
}

.guide-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 10px;
    margin-bottom: 12px;
    border-bottom: 1px solid rgba(94, 206, 144, 0.16);
}

.guide-title {
    font-size: 14px;
    font-weight: 600;
    color: #f1f8f5;
    letter-spacing: 0.01em;
}

.guide-group {
    padding: 8px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.guide-group:last-child {
    padding-bottom: 0;
    border-bottom: none;
}

.guide-label {
    font-size: 12px;
    font-weight: 600;
    color: #5ece90;
    margin-bottom: 4px;
}

.guide-text {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.55;
    color: #a9c7bd;
}

.icon-btn {
    width: 26px;
    height: 26px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: #9bb8ae;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.16s ease, color 0.16s ease;
}

.icon-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #f1f8f5;
}

.btn-svg {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
}

/* 左下角主操作按钮 */
.hud-bottom-left {
    position: absolute;
    bottom: 24px;
    left: 20px;
    z-index: 460;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
}

.primary-fab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 18px;
    border-radius: 10px;
    border: 1px solid rgba(94, 206, 144, 0.45);
    background: linear-gradient(155deg, rgba(0, 102, 74, 0.94) 0%, rgba(0, 74, 56, 0.96) 100%);
    color: #f2fbf7;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(0, 8, 7, 0.42);
    backdrop-filter: blur(10px);
    transition: transform 0.16s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.16s ease, background-color 0.16s ease;
}

.primary-fab:hover {
    transform: translateY(-2px);
    border-color: rgba(94, 206, 144, 0.78);
    background: linear-gradient(155deg, rgba(0, 122, 88, 0.96) 0%, rgba(0, 90, 68, 0.98) 100%);
}

.primary-fab.is-selecting {
    border-color: rgba(251, 191, 36, 0.58);
    background: rgba(120, 53, 15, 0.88);
    color: #fef3c7;
}

.primary-fab.is-selecting:hover {
    border-color: rgba(251, 191, 36, 0.82);
    background: rgba(146, 64, 14, 0.94);
}

.fab-icon {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
}

.select-hint {
    padding: 5px 10px;
    border-radius: 7px;
    background: rgba(6, 23, 22, 0.88);
    border: 1px solid rgba(251, 191, 36, 0.32);
    color: #fde68a;
    font-size: 12px;
    white-space: nowrap;
    backdrop-filter: blur(8px);
}

/* 非阻塞顶部提示条 */
.notice-banner {
    position: absolute;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 1050;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    max-width: min(520px, calc(100vw - 40px));
    padding: 9px 12px 9px 16px;
    border-radius: 10px;
    background: rgba(6, 23, 22, 0.94);
    border: 1px solid rgba(251, 191, 36, 0.4);
    color: #fef3c7;
    font-size: 13px;
    line-height: 1.4;
    box-shadow: 0 10px 28px rgba(0, 8, 7, 0.46);
    backdrop-filter: blur(12px);
}

.notice-banner.is-error {
    border-color: rgba(248, 113, 113, 0.48);
    color: #fee2e2;
}

.notice-close {
    width: 24px;
    height: 24px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: currentColor;
    opacity: 0.72;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: opacity 0.16s ease, background-color 0.16s ease;
}

.notice-close:hover {
    opacity: 1;
    background: rgba(255, 255, 255, 0.1);
}

.notice-fade-enter-active,
.notice-fade-leave-active {
    transition: opacity 0.18s ease, transform 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

.notice-fade-enter-from,
.notice-fade-leave-to {
    opacity: 0;
    transform: translate(-50%, -8px);
}

/* 3D 浮动预览窗口 */
.viewer_3d {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 610px;
    height: 650px;
    max-width: calc(100vw - 40px);
    max-height: calc(100vh - 40px);
    background: rgba(6, 22, 21, 0.9);
    backdrop-filter: blur(14px);
    border: 1px solid rgba(94, 206, 144, 0.24);
    border-radius: 14px;
    box-shadow: 0 18px 44px rgba(0, 8, 7, 0.56);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    color: #eef7f3;
    z-index: 500;
    user-select: none;
}

.v_header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 11px 14px 11px 16px;
    background: rgba(255, 255, 255, 0.03);
    border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.v_title_group {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-width: 0;
    overflow: hidden;
}

.v_title {
    font-size: 14px;
    font-weight: 600;
    color: #f1f8f5;
    white-space: nowrap;
}

.v_meta {
    font-size: 12px;
    color: #88a99e;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.header_controls {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
}

.viewer_ctrl_btns {
    width: 28px;
    height: 28px;
    border: 1px solid transparent;
    background: rgba(255, 255, 255, 0.06);
    color: #cde3db;
    border-radius: 7px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.viewer_ctrl_btns:hover {
    background: rgba(94, 206, 144, 0.14);
    border-color: rgba(94, 206, 144, 0.3);
    color: #ffffff;
}

.viewer_ctrl_btns.close-btn:hover {
    background: rgba(239, 68, 68, 0.24);
    border-color: rgba(248, 113, 113, 0.4);
    color: #fecaca;
}

.three_container {
    flex: 1;
    width: 100%;
    overflow: hidden;
    background: #04100f;
}

.sh_ctr_group {
    position: relative;
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 10px 30px 10px 14px;
    border-top: 1px solid rgba(94, 206, 144, 0.14);
    background: rgba(4, 16, 15, 0.68);
}

.ctrl-chip {
    padding: 6px 12px;
    border-radius: 7px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.04);
    color: #a4c1b7;
    font-size: 12.5px;
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.ctrl-chip:hover {
    color: #eef7f3;
    border-color: rgba(94, 206, 144, 0.28);
    background: rgba(94, 206, 144, 0.09);
}

.ctrl-chip.is-active {
    color: #5ece90;
    border-color: rgba(94, 206, 144, 0.45);
    background: rgba(0, 88, 66, 0.56);
    font-weight: 600;
}

.resize-corner-grip {
    position: absolute;
    right: 6px;
    bottom: 6px;
    width: 12px;
    height: 12px;
    color: rgba(144, 175, 165, 0.45);
    pointer-events: none;
}

/* 统一深翠遮罩与对话框 */
.loading-overlay,
.progress-overlay,
.dialog-overlay {
    position: absolute;
    inset: 0;
    background: rgba(2, 12, 11, 0.62);
    backdrop-filter: blur(4px);
    z-index: 1000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
}

.dialog-overlay {
    z-index: 1010;
}

.modal-card {
    background: rgba(7, 25, 24, 0.96);
    border: 1px solid rgba(94, 206, 144, 0.26);
    border-radius: 14px;
    box-shadow: 0 20px 48px rgba(0, 6, 5, 0.58);
    color: #eef7f3;
}

.loading-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: 24px 32px;
}

.loading-spinner {
    width: 34px;
    height: 34px;
    border: 3px solid rgba(94, 206, 144, 0.18);
    border-top-color: #5ece90;
    border-radius: 50%;
    animation: spin 0.9s linear infinite;
}

.loading-label {
    font-size: 13.5px;
    color: #cde3db;
    white-space: nowrap;
}

@keyframes spin {
    from {
        transform: rotate(0deg);
    }

    to {
        transform: rotate(360deg);
    }
}

.progress-container {
    width: 332px;
    max-width: 100%;
    padding: 20px 22px;
}

.progress-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 12px;
}

.progress-title {
    font-size: 14.5px;
    font-weight: 600;
    color: #f1f8f5;
}

.progress-pct {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
    font-size: 13.5px;
    font-weight: 600;
    color: #5ece90;
}

.progress-bar {
    height: 6px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 999px;
    overflow: hidden;
    margin-bottom: 10px;
}

.progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #10b981, #5ece90);
    transition: width 0.2s ease;
}

.progress-info {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: #88a99e;
}

.confirm-dialog {
    width: 348px;
    max-width: 100%;
    padding: 22px;
    animation: dialogIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

.dialog-title {
    font-size: 16px;
    font-weight: 600;
    color: #f1f8f5;
    margin-bottom: 8px;
}

.dialog-desc {
    margin: 0 0 16px;
    font-size: 13px;
    line-height: 1.55;
    color: #9cb9b0;
}

.dialog-metrics {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
    padding: 12px 14px;
    margin-bottom: 18px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(94, 206, 144, 0.12);
}

.metric-cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.metric-label {
    font-size: 12px;
    color: #88a99e;
}

.metric-value {
    font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
    font-size: 15px;
    font-weight: 600;
    color: #5ece90;
}

.dialog-buttons {
    display: flex;
    gap: 10px;
}

.btn-confirm-dialog,
.btn-cancel-dialog {
    flex: 1;
    padding: 9px 14px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.btn-cancel-dialog {
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: rgba(255, 255, 255, 0.05);
    color: #cde3db;
}

.btn-cancel-dialog:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #ffffff;
}

.btn-confirm-dialog {
    border: 1px solid rgba(94, 206, 144, 0.48);
    background: linear-gradient(155deg, #006b4f 0%, #00523c 100%);
    color: #f1fbf6;
}

.btn-confirm-dialog:hover {
    border-color: rgba(94, 206, 144, 0.78);
    background: linear-gradient(155deg, #00825f 0%, #00664a 100%);
}

@keyframes dialogIn {
    from {
        opacity: 0;
        transform: translateY(10px) scale(0.98);
    }

    to {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}

@media (max-width: 720px) {
    .hud-top-left {
        top: 16px;
        left: 14px;
    }

    .hud-bottom-left {
        bottom: 18px;
        left: 14px;
    }

    .viewer_3d {
        top: 72px;
        left: 12px;
        right: 12px;
        width: auto;
        height: 58vh;
    }

    .v_meta {
        display: none;
    }
}

@media (prefers-reduced-motion: reduce) {
    .hud-toggle-btn,
    .primary-fab,
    .ctrl-chip,
    .viewer_ctrl_btns,
    .icon-btn,
    .notice-close,
    .progress-fill,
    .btn-confirm-dialog,
    .btn-cancel-dialog,
    .notice-fade-enter-active,
    .notice-fade-leave-active {
        transition: none;
    }

    .loading-spinner,
    .confirm-dialog {
        animation: none;
    }

    .primary-fab:hover {
        transform: none;
    }
}
</style>
