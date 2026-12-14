<template>
    <div class="sim-stage">
        <!-- 场景画布宿主：每次切换新建一个 wrapper，销毁时整体移除，避免残留 canvas / GUI -->
        <div ref="stageWrap" class="stage-wrap"></div>

        <div v-if="loading" class="loading-overlay">
            <div class="loading-spinner"></div>
            <div class="loading-text">{{ currentMeta.loadingText }}</div>
        </div>

        <!-- 场景切换胶囊（底部居中）：点击只改 ?scene=，由 watcher 触发销毁重建 -->
        <div class="scene-switcher">
            <button v-for="item in SCENES" :key="item.key" class="scene-btn" :class="{ active: item.key === sceneKey }"
                @click="switchScene(item.key)">{{ item.label }}</button>
        </div>

        <!-- 页面说明 -->
        <div class="page-info" :class="{ 'info-collapsed': !showPageInfo }">
            <div v-if="showPageInfo" class="info-container">
                <div class="info-header">
                    <div class="info-title">📌 页面说明</div>
                    <div class="close-btn" title="收起" @click="showPageInfo = false">×</div>
                </div>
                <div v-for="(line, index) in currentMeta.info" :key="index" class="info-item">{{ index + 1 }}. {{ line }}</div>
            </div>
            <div v-else class="info-collapsed-icon" title="展开说明" @click="showPageInfo = true">
                <span>📌</span>
            </div>
        </div>

        <!-- 相机读数：仅河流场景会打开 hud.visible -->
        <div v-if="hud.visible && !loading" class="camera-info">
            <div><span class="label">Camera Position:</span></div>
            <div>X: <span>{{ hud.pos.x }}</span></div>
            <div>Y: <span>{{ hud.pos.y }}</span></div>
            <div>Z: <span>{{ hud.pos.z }}</span></div>
            <div class="hud-gap"><span class="label">Camera Target:</span></div>
            <div>X: <span>{{ hud.target.x }}</span></div>
            <div>Y: <span>{{ hud.target.y }}</span></div>
            <div>Z: <span>{{ hud.target.z }}</span></div>
        </div>
    </div>
</template>

<script setup>
/**
 * 三维模拟三场景合一（原 /three/particle1 · /three/fluid · /three/river）
 *
 * 三个页面原本各带一份模板、样式与初始化流程（Loading 遮罩、说明面板、resize、
 * 销毁），差异只在各自的 GPGPU / GLSL 管线。合并后本页只负责「壳」：
 * 画布宿主、Loading、说明面板、场景胶囊、相机读数 HUD、尺寸同步、销毁；
 * 具体管线在 ./simulation/*Scene.js 里，按需动态加载。
 *
 * 契约：create({ host, setLoading, hud }) → { resize(width, height), dispose() }
 *   - 尺寸同步由本页的 ResizeObserver 统一驱动，场景不再自己听 window.resize
 *     （原三页都用 window 尺寸，容器变化时会错位）
 *   - 切换场景 = 先 dispose 旧场景（含 forceContextLoss），再建新 wrapper，
 *     避免多个 WebGL 上下文叠加占显存
 */

import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { SCENES, resolveSceneKey } from './simulation/scenes.js'

const route = useRoute()
const router = useRouter()

const stageWrap = ref(null)
const loading = ref(true)
const showPageInfo = ref(false)
const sceneKey = ref(resolveSceneKey(route.query.scene))

const hud = reactive({
    visible: false,
    pos: { x: '0.00', y: '0.00', z: '0.00' },
    target: { x: '0.00', y: '0.00', z: '0.00' }
})

const currentMeta = computed(() => SCENES.find((s) => s.key === sceneKey.value) || SCENES[0])

let currentScene = null
let hostEl = null
let resizeObserver = null
/* 连点切换时用来丢弃过期的异步构建 */
let buildToken = 0

const disposeCurrent = () => {
    if (resizeObserver) {
        resizeObserver.disconnect()
        resizeObserver = null
    }
    if (currentScene) {
        try {
            currentScene.dispose()
        } catch (error) {
            console.error('模拟场景销毁失败:', error)
        }
        currentScene = null
    }
    if (hostEl) {
        hostEl.remove()
        hostEl = null
    }
    hud.visible = false
}

const build = async (key) => {
    const token = ++buildToken
    disposeCurrent()
    sceneKey.value = key
    loading.value = true

    const entry = SCENES.find((s) => s.key === key) || SCENES[0]
    const wrapper = document.createElement('div')
    wrapper.className = 'stage-host'
    stageWrap.value.appendChild(wrapper)
    hostEl = wrapper

    const module = await entry.load()
    if (token !== buildToken) return

    currentScene = module.create({
        host: wrapper,
        setLoading: (value) => {
            if (token === buildToken) loading.value = value
        },
        hud
    })

    const { clientWidth: width, clientHeight: height } = wrapper
    if (width && height) currentScene.resize(width, height)

    resizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0].contentRect
        if (currentScene && rect.width && rect.height) currentScene.resize(rect.width, rect.height)
    })
    resizeObserver.observe(wrapper)
}

const switchScene = (key) => {
    if (key === sceneKey.value) return
    router.replace({ query: { ...route.query, scene: key } })
}

/* URL 是唯一状态源：书签 / 前进后退 / 胶囊点击都走这里 */
watch(() => route.query.scene, (raw) => {
    const key = resolveSceneKey(raw)
    if (key !== sceneKey.value) build(key)
})

onMounted(() => {
    build(sceneKey.value)
})

onBeforeUnmount(() => {
    buildToken++
    disposeCurrent()
})
</script>

<style scoped>
.sim-stage {
    position: absolute;
    inset: 0;
    overflow: hidden;
    background-color: #050a10;
    user-select: none;
}

.stage-wrap {
    position: absolute;
    inset: 0;
}

/* 场景注入的 canvas / GUI 容器（非模板元素，scoped 选择器命中不了，只做布局占位） */
.stage-wrap :deep(.stage-host) {
    position: absolute;
    inset: 0;
}

.loading-overlay {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    color: white;
    z-index: 500;
}

.loading-spinner {
    border: 4px solid #f3f3f3;
    border-top: 4px solid #3498db;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    animation: spin 1s linear infinite;
    margin-bottom: 20px;
}

@keyframes spin {
    0% {
        transform: rotate(0deg);
    }

    100% {
        transform: rotate(360deg);
    }
}

.loading-text {
    font-family: sans-serif;
    font-size: 1.2rem;
    letter-spacing: 1px;
}

.scene-switcher {
    position: absolute;
    /* 放底部居中：顶部左侧是说明面板、右侧是粒子场景的 lil-gui，只有底部中间三个场景都空着 */
    bottom: 18px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 4px;
    padding: 4px;
    z-index: 400;
    background: rgba(12, 20, 28, 0.82);
    border: 1px solid rgba(94, 206, 144, 0.35);
    border-radius: 999px;
    backdrop-filter: blur(8px);
}

.scene-btn {
    padding: 7px 16px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: #cfe8dd;
    font-size: 13px;
    letter-spacing: 0.02em;
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease;
}

.scene-btn:hover {
    background: rgba(94, 206, 144, 0.16);
}

.scene-btn.active {
    background: #5ECE90;
    color: #06231a;
    font-weight: 600;
}

.page-info {
    position: absolute;
    top: 20px;
    left: 20px;
    z-index: 450;
    background: rgba(255, 255, 255, 0.95);
    border-radius: 12px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    padding: 15px 20px;
    min-width: 250px;
    max-width: 330px;
    backdrop-filter: blur(10px);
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

.info-title {
    font-size: 16px;
    font-weight: 600;
    color: #333;
    display: flex;
    align-items: center;
    gap: 6px;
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
    line-height: 1.7;
    padding-left: 4px;
    margin-bottom: 6px;
}

.info-item:last-child {
    margin-bottom: 0;
}

.camera-info {
    position: absolute;
    left: 20px;
    bottom: 20px;
    z-index: 450;
    background: rgba(0, 0, 0, 0.7);
    color: #00ff00;
    padding: 15px;
    font-family: "Courier New", monospace;
    font-size: 15px;
    border-radius: 5px;
    border: 1px solid #00ff00;
    line-height: 1.6;
    min-width: 150px;
    pointer-events: none;
}

.camera-info .label {
    color: #00ccff;
    font-weight: bold;
}

.camera-info .hud-gap {
    margin-top: 8px;
}
</style>