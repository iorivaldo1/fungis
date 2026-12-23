<template>
    <div class="page-container">
        <div ref="cesiumContainer" class="full-screen">
            <div class="camera-info" :class="{ collapsed: isCollapsed }">
                <div class="info-title" @click="toggleCollapse">
                    <span>镜头信息</span>
                    <IconChevronDown class="collapse-icon" :class="{ rotated: isCollapsed }" width="20" height="20" />
                </div>
                <transition name="slide-fade">
                    <div v-show="!isCollapsed" class="info-content">
                        <div class="info-item">heading: {{ cameraInfo.heading }}</div>
                        <div class="info-item">pitch: {{ cameraInfo.pitch }}</div>
                        <div class="info-item">视角经度: {{ cameraInfo.longitude }}</div>
                        <div class="info-item">视角纬度: {{ cameraInfo.latitude }}</div>
                        <div class="info-item">视角高度: {{ cameraInfo.height }}</div>
                    </div>
                </transition>
            </div>

            <div class="click-info" :class="{ collapsed: isClickCollapsed }">
                <div class="info-title" @click="toggleClickCollapse">
                    <span>点击信息</span>
                    <IconChevronDown class="collapse-icon" :class="{ rotated: isClickCollapsed }" width="20"
                        height="20" />
                </div>
                <transition name="slide-fade">
                    <div v-show="!isClickCollapsed" class="info-content">
                        <div class="info-item">经度: {{ clickInfo.longitude }}</div>
                        <div class="info-item">纬度: {{ clickInfo.latitude }}</div>
                    </div>
                </transition>
            </div>
        </div>

        <!-- 数据源切换：单个 Viewer 内换数据源（图层/图元整组摘下再装），不重建场景 -->
        <div class="source-switch" role="tablist">
            <span class="source-switch-title">数据源</span>
            <button v-for="s in sourceList" :key="s.key" type="button" role="tab" class="source-btn"
                :class="{ active: s.key === activeKey }" :aria-selected="s.key === activeKey" :title="s.description"
                @click="selectSource(s.key)">
                {{ s.label }}
            </button>
        </div>

        <!-- 页面说明：条目随数据源切换 -->
        <div class="page-info" :class="{ 'info-collapsed': !showPageInfo }">
            <div class="info-container" v-if="showPageInfo">
                <div class="info-header">
                    <div class="info-title">📌 页面说明</div>
                    <div class="close-btn" @click="showPageInfo = false" title="收起">×</div>
                </div>
                <div class="info-item" v-for="(line, idx) in activeMeta.infoLines" :key="idx">{{ line }}</div>
            </div>
            <div class="info-collapsed-icon" v-else @click="showPageInfo = true" title="展开说明">
                <span>📌</span>
            </div>
        </div>

        <!-- 左下角可拖拽精细缩放条 -->
        <CesiumZoomControl :viewer="viewerInstance" />
    </div>
</template>

<script setup>
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import IconChevronDown from '../../components/icons/IconChevronDown.vue';
import CesiumZoomControl from '@/components/CesiumZoomControl.vue';
import { registerImageryViewModels } from './cesiumRiver/shared.js';
import { createResilientWorldTerrain } from '@/utils/cesiumTerrain.js';
import * as wmtsSource from './cesiumRiver/wmtsSource.js';
import * as shpSource from './cesiumRiver/shpSource.js';
import * as pgSource from './cesiumRiver/pgSource.js';

/**
 * Cesium 水系 3 合 1 单页（第三阶段 3.2-E）
 *
 * 原 WMTS_River / ShapeFileRiver / DBRiver 三页各建一个 Viewer、各抄一份底图注册与相机/点击面板，
 * 现在只保留一份 Viewer 与一套面板（三页文件已删除，旧路径在 router 里统一 redirect 到本站）：
 *   wmtsSource（WMTS 瓦片）/ shpSource（本地 GeoJSON + 水流 Shader）/ pgSource（PostGIS 按视窗查询）
 * 切换数据源时整组摘下上一源登记的图层/图元/监听，再装上新的，场景与相机信息面板不重建。
 */
const SOURCES = { wmts: wmtsSource, shp: shpSource, db: pgSource }
const sourceList = Object.values(SOURCES).map(m => m.meta)

const props = defineProps({
    // 当前数据源：wmts / shp / db（由路由 ?tab= 驱动，非法值回落 wmts）
    sourceKey: { type: String, default: 'wmts' }
})
const emit = defineEmits(['update:sourceKey'])

const cesiumContainer = ref(null);
const viewerInstance = shallowRef(null);
const showPageInfo = ref(false);
let viewer = null;
let clickHandler = null;
// 当前数据源的清理句柄与代次：快速连点切换时用代次丢弃过期 setup 的结果
let sourceHandle = null;
let sourceGen = 0;

// Camera and Click Info Refs
const isCollapsed = ref(true);
const isClickCollapsed = ref(true);
const cameraInfo = ref({
    heading: '0.00',
    pitch: '0.00',
    longitude: '0.00',
    latitude: '0.00',
    height: '0.00'
});
const clickInfo = ref({
    longitude: '--',
    latitude: '--'
});

const activeKey = computed(() => (SOURCES[props.sourceKey] ? props.sourceKey : 'wmts'))
const activeMeta = computed(() => SOURCES[activeKey.value].meta)

const toggleCollapse = () => {
    isCollapsed.value = !isCollapsed.value;
};

const toggleClickCollapse = () => {
    isClickCollapsed.value = !isClickCollapsed.value;
};

// Update Camera Info
const updateCameraInfo = () => {
    if (!viewer) return;
    const heading = Cesium.Math.toDegrees(viewer.camera.heading).toFixed(2);
    const pitch = Cesium.Math.toDegrees(viewer.camera.pitch).toFixed(2);
    const positionCartographic = Cesium.Cartographic.fromCartesian(viewer.camera.position);
    const longitude = Cesium.Math.toDegrees(positionCartographic.longitude).toFixed(2);
    const latitude = Cesium.Math.toDegrees(positionCartographic.latitude).toFixed(2);
    const height = positionCartographic.height.toFixed(2);

    cameraInfo.value = { heading, pitch, longitude, latitude, height };
};

/** 换数据源：先摘干净上一源，再依源设置时钟并装上新的图层/图元 */
async function applySource(key) {
    if (!viewer) return
    const gen = ++sourceGen

    if (sourceHandle) {
        try { sourceHandle.dispose() } catch (e) { console.error('[CesiumRiverPage] 数据源清理失败:', e) }
        sourceHandle = null
    }

    const mod = SOURCES[key] || SOURCES.wmts
    // 原 DBRiver 建 Viewer 时传了 shouldAnimate: true，等价于 clock.shouldAnimate
    viewer.clock.shouldAnimate = !!mod.meta.shouldAnimate

    try {
        const handle = await mod.setup({ Cesium, viewer })
        if (gen !== sourceGen) {
            // 期间又切走了：这一源已把东西画上去，直接回收
            if (handle && typeof handle.dispose === 'function') handle.dispose()
            return
        }
        sourceHandle = handle
    } catch (e) {
        console.error('[CesiumRiverPage] 数据源加载失败:', key, e)
    }
}

function selectSource(key) {
    if (!SOURCES[key] || key === activeKey.value) return
    emit('update:sourceKey', key)
}

watch(activeKey, (key) => applySource(key))

onMounted(() => {
    Cesium.Ion.defaultAccessToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI0MjczNDgzMy1hYzE1LTRjNWYtODZhMS01MjZkNWRiMDc2MmUiLCJpZCI6ODIxMzAsImlhdCI6MTY0NDU0ODc0M30.LpGXXWsbQXucV5MTeC2g8BCAQWiZp612gosWcK-7ocE';

    viewer = new Cesium.Viewer(cesiumContainer.value, {
        infoBox: false,
        animation: false,
        terrain: createResilientWorldTerrain(Cesium),
        geocoder: false,
        homeButton: true,
        sceneModePicker: false,
        baseLayerPicker: true,
        navigationHelpButton: false,
        timeline: false,
        fullscreenButton: false,
        skyAtmosphere: false,
    });

    // 监听相机变化
    viewer.camera.changed.addEventListener(updateCameraInfo);
    viewer.camera.moveEnd.addEventListener(updateCameraInfo);
    viewerInstance.value = viewer;
    // 初始化时立即更新一次
    updateCameraInfo();

    // 点击：更新点击位置经纬度；GeoJSON / PostGIS 两页原本还会打印拾取到的对象
    clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    clickHandler.setInputAction((click) => {
        const cartesian = viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid);
        if (cartesian) {
            const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
            const longitude = Cesium.Math.toDegrees(cartographic.longitude).toFixed(6);
            const latitude = Cesium.Math.toDegrees(cartographic.latitude).toFixed(6);
            clickInfo.value = { longitude, latitude };
        }

        if (SOURCES[activeKey.value].meta.logPicked) {
            const pickedObject = viewer.scene.pick(click.position);
            if (Cesium.defined(pickedObject) && pickedObject.id) {
                console.log('Picked object:', pickedObject.id);
            }
        }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    // 天地图 / tooMap 底图模型只注册一次，切数据源不再重复压入
    registerImageryViewModels(viewer, Cesium)

    applySource(activeKey.value)
});

onBeforeUnmount(() => {
    viewerInstance.value = null;
    sourceGen += 1
    if (sourceHandle) {
        try { sourceHandle.dispose() } catch (e) { console.error('[CesiumRiverPage] 数据源清理失败:', e) }
        sourceHandle = null
    }
    if (clickHandler) {
        clickHandler.destroy();
        clickHandler = null;
    }
    if (viewer) {
        viewer.destroy();
        viewer = null;
    }
});
</script>

<style scoped>
:deep(.cesium-viewer-bottom) {
    display: none !important;
}

.full-screen {
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    overflow: hidden;
}

.page-container {
    width: 100%;
    height: 100%;
    position: relative;
    overflow: hidden;
}

.full-screen {
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 0;
    overflow: hidden;
    position: absolute;
    top: 0;
    left: 0;
}

/* 数据源切换胶囊（替代原 TabShell 顶栏：切源不重建 Viewer） */
.source-switch {
    position: absolute;
    top: 10px;
    right: 20px;
    z-index: 460;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px;
    border-radius: 999px;
    background: rgba(20, 20, 20, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.15);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(10px);
    user-select: none;
    max-width: calc(100% - 40px);
    overflow-x: auto;
}

.source-switch-title {
    padding: 0 8px 0 10px;
    font-size: 12px;
    color: rgba(255, 255, 255, 0.6);
    white-space: nowrap;
}

.source-btn {
    border: 0;
    background: transparent;
    color: rgba(255, 255, 255, 0.78);
    font-size: 12.5px;
    font-weight: 500;
    font-family: inherit;
    padding: 6px 14px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.2s ease, color 0.2s ease;
}

.source-btn:hover {
    background: rgba(255, 255, 255, 0.14);
    color: #fff;
}

.source-btn.active {
    background: #5ECE90;
    color: #00281f;
    font-weight: 600;
}

/* 页面说明样式 */
.page-info {
    position: absolute;
    top: 80px;
    right: 20px;
    z-index: 450;
    background: rgba(255, 255, 255, 0.95);
    border-radius: 12px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    padding: 15px 20px;
    min-width: 250px;
    backdrop-filter: blur(10px);
    user-select: none;
    pointer-events: auto;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.page-info.info-collapsed {
    width: 40px;
    height: 40px;
    padding: 0;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    overflow: hidden;
    min-width: 0;
}

.info-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    border-bottom: 2px solid #5ECE90;
    padding-bottom: 8px;
}

.page-info .info-title {
    font-size: 16px;
    font-weight: 600;
    color: #333;
    display: flex;
    align-items: center;
    gap: 6px;
    background: none;
    border-bottom: none;
    padding: 0;
    text-shadow: none;
    margin-bottom: 0;
}

.page-info .info-item {
    font-size: 13px;
    color: #333;
    line-height: 1.8;
    padding-left: 8px;
    text-shadow: none;
    user-select: none;
}

.page-info .info-item:hover {
    background-color: transparent;
}

.close-btn {
    cursor: pointer;
    font-size: 20px;
    color: #999;
    line-height: 1;
    padding: 0 5px;
    transition: color 0.2s;
}

.close-btn:hover {
    color: #333;
}

.info-collapsed-icon {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
    cursor: pointer;
}

.info-collapsed-icon:hover {
    background-color: rgba(0, 0, 0, 0.05);
}

.info-item {
    font-size: 13px;
    color: #555;
    line-height: 1.8;
    padding-left: 8px;
}

.camera-info {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: 0;
    top: 10px;
    left: 10px;
    z-index: 450;
    background: linear-gradient(135deg, rgba(20, 20, 20, 0.95) 0%, rgba(50, 50, 50, 0.92) 100%);
    padding: 0;
    border-radius: 12px;
    backdrop-filter: blur(15px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
    overflow: hidden;
    min-width: 200px;
    transition: all 0.3s ease;
}

.click-info {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: 0;
    top: 10px;
    left: 230px;
    z-index: 450;
    background: linear-gradient(135deg, rgba(20, 20, 20, 0.95) 0%, rgba(50, 50, 50, 0.92) 100%);
    padding: 0;
    border-radius: 12px;
    backdrop-filter: blur(15px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
    overflow: hidden;
    min-width: 200px;
    transition: all 0.3s ease;
}

.camera-info.collapsed,
.click-info.collapsed {
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.info-title {
    color: white;
    font-size: 16px;
    font-weight: 600;
    text-align: center;
    padding: 12px 16px;
    background: linear-gradient(135deg, rgba(60, 60, 60, 0.6) 0%, rgba(80, 80, 80, 0.5) 100%);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.8);
    letter-spacing: 0.5px;
    cursor: pointer;
    user-select: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    transition: background 0.3s ease;
}

.info-title:hover {
    background: linear-gradient(135deg, rgba(70, 70, 70, 0.7) 0%, rgba(90, 90, 90, 0.6) 100%);
}

.collapse-icon {
    transition: transform 0.3s ease;
    flex-shrink: 0;
}

.collapse-icon.rotated {
    transform: rotate(-180deg);
}

.info-content {
    display: flex;
    flex-direction: column;
}

.info-item {
    color: rgba(255, 255, 255, 0.95);
    font-size: 14px;
    font-weight: 500;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
    line-height: 1.4;
    padding: 8px 16px;
    transition: background-color 0.2s ease;
}

.info-item:hover {
    background-color: rgba(255, 255, 255, 0.08);
}

/* 过渡动画 */
.slide-fade-enter-active {
    transition: all 0.01s ease;
}

.slide-fade-leave-active {
    transition: all 0.01s ease;
}

.slide-fade-enter-from {
    transform: translateY(-5px);
    opacity: 0;
}

.slide-fade-leave-to {
    transform: translateY(-5px);
    opacity: 0;
}
</style>