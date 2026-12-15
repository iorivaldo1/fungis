<template>
  <div :class="['spatial-knn-page', meta.variantClass]">
    <!-- 共享地图实例由 useMapAdapter 托管，切 tab 时换挂宿主 -->
    <div id="mapDiv" ref="mapSlot"></div>

    <!-- 左上 HUD 垂直堆叠：严格避开顶部居中 TabShell 胶囊，且队列条自动承接在控制栏下方，绝不重叠 -->
    <div class="knn-left-stack">
      <div id="controlBar" class="hud-surface">
        <div class="coord-group">
          <label class="coord-field" title="查询目标点经度 (X)">
            <span class="coord-tag">经度</span>
            <input type="number" v-model.number="inputX" step="0.1" inputmode="decimal" />
          </label>
          <label class="coord-field" title="查询目标点纬度 (Y)">
            <span class="coord-tag">纬度</span>
            <input type="number" v-model.number="inputY" step="0.1" inputmode="decimal" />
          </label>
        </div>

        <span class="bar-divider" aria-hidden="true"></span>

        <div class="action-group">
          <button type="button" class="btn-primary" :disabled="loading" @click="handleStart">
            {{ startBtnText }}
          </button>
          <button
            type="button"
            class="btn-step btn-warning"
            :disabled="!canPrev"
            title="回退到上一步状态 (Prev)"
            @click="handlePrev"
          >
            <svg class="btn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M10.5 3.5L6 8l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span>上一步</span>
          </button>
          <button
            type="button"
            class="btn-step btn-success"
            :disabled="!canStep"
            title="执行下一步索引检索 (Step)"
            @click="handleStep"
          >
            <span>下一步</span>
            <svg class="btn-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M5.5 3.5L10 8l-4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div id="queuePanel" v-show="pq.length > 0" class="hud-surface">
        <div class="queue-header">
          <span class="queue-title">{{ meta.queueTitle }}</span>
          <span class="queue-meta">{{ meta.queueSubtitle }} · {{ pq.length }} 项</span>
        </div>
        <div class="queue-track">
          <button
            v-for="(row, idx) in queueRows"
            :key="idx"
            type="button"
            class="queue-item"
            :class="row.item.isMore ? 'is-more' : engine.itemClass(row.item)"
            :title="row.item.isMore ? '' : meta.queueItemTitle"
            @click="handleQueueItemClick(row.item)"
          >
            <span v-if="row.item.isMore" class="queue-more-text">其余 {{ pq.length - 10 }} 项</span>
            <template v-else>
              <div v-if="row.view.lines" class="node-stack">
                <div v-for="(n, nIdx) in row.view.lines" :key="nIdx" class="node-line">{{ n }}</div>
              </div>
              <span v-else class="queue-label">{{ row.view.text }}</span>
              <span class="dist">MinDist {{ row.view.dist }}</span>
              <span v-if="row.view.tag" class="page-tag">{{ row.view.tag }}</span>
            </template>
          </button>
        </div>
      </div>
    </div>

    <!-- 右侧步进日志面板：支持折叠以释放地图视野 -->
    <aside id="logPanel" class="hud-surface" :class="{ 'is-collapsed': logPanelCollapsed }">
      <div class="log-header">
        <div class="log-heading">
          <h3 class="log-title" :title="meta.logTitle">{{ meta.logTitle }}</h3>
          <span v-if="logs.length > 0" class="log-count">共 {{ logs.length }} 步</span>
        </div>
        <button
          type="button"
          class="panel-toggle-btn"
          :aria-expanded="!logPanelCollapsed"
          :title="logPanelCollapsed ? '展开分析日志' : '收起分析日志'"
          @click="logPanelCollapsed = !logPanelCollapsed"
        >
          <svg class="toggle-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </div>

      <div v-show="!logPanelCollapsed" id="logContent" ref="logContentRef">
        <div v-if="logs.length === 0" class="log-empty">
          <p class="log-empty-title">准备就绪</p>
          <p class="log-empty-desc">设定目标坐标后点击「开始分析」，逐步查看空间索引剪枝与优先队列演化过程。</p>
        </div>

        <div v-for="(log, index) in logs" :key="index" class="log-step" :class="{ collapsed: log.collapsed }">
          <button
            type="button"
            class="log-step-title"
            :aria-expanded="!log.collapsed"
            @click="log.collapsed = !log.collapsed"
          >
            <span class="step-index">S{{ String(log.step).padStart(2, '0') }}</span>
            <span class="step-label" v-html="log.title"></span>
            <svg class="step-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4.5 6.5L8 10l3.5-3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <div class="log-step-body">
            <div class="log-action" v-for="(act, actIdx) in log.actions" :key="actIdx" v-html="act"></div>
          </div>
        </div>
      </div>
    </aside>

    <!-- 左下底图与坐标读取控制条 -->
    <div id="layerControl" class="hud-surface">
      <label class="layer-toggle">
        <input type="checkbox" v-model="showRiverLayer" @change="toggleLayer" />
        <span>显示河流底图</span>
      </label>
      <label class="layer-toggle">
        <input type="checkbox" v-model="showMouseCoord" />
        <span>显示鼠标位置坐标</span>
      </label>
      <template v-if="showMouseCoord">
        <span class="layer-divider" aria-hidden="true"></span>
        <span class="mouse-coord">
          <span class="coord-axis">X</span> {{ mouseLng.toFixed(4) }}
          <span class="coord-sep">/</span>
          <span class="coord-axis">Y</span> {{ mouseLat.toFixed(4) }}
        </span>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'
import { useSpatialKnnMap } from '@/composables/spatial/useSpatialKnnMap.js'
import { useSpatialKnnStep } from '@/composables/spatial/useSpatialKnnStep.js'
import { useSharedMapState } from '@/composables/map/useMapAdapter.js'
import { loadTiandituScript } from '@/utils/tiandituToken.js'
import * as qixEngine from './qixEngine.js'
import * as sbnEngine from './sbnEngine.js'
import * as gistEngine from './gistEngine.js'

const props = defineProps({
  engineKey: { type: String, required: true }
})

const ENGINES = { qix: qixEngine, sbn: sbnEngine, gist: gistEngine }
const engineModule = ENGINES[props.engineKey]
const meta = engineModule.meta

const mapSlot = ref(null)
const logPanelCollapsed = ref(false)

// 三套索引共用同一份地图实例（useMapAdapter 单例）与同一查询点，
// 队列/日志/历史仍各页一份，避免不同索引的节点结构互相污染
const knnMap = useSpatialKnnMap({
  ...(engineModule.mapConfig || {}),
  containerRef: mapSlot
})

const {
  showRiverLayer, showMouseCoord, mouseLng, mouseLat,
  initMap, activateMap, deactivateMap, toggleLayer, releaseMap
} = knnMap

const step = useSpatialKnnStep({ knnMap })
const {
  pq, logs, canStep, canPrev, logContentRef, displayQueue,
  getHistoryLen, restoreStep
} = step

const { x: inputX, y: inputY } = useSharedMapState('knn:query', { x: 103.0, y: 30.0 })
const loading = ref(false)
const startBtnText = ref('开始分析')

// 步进过程中的可变状态：由页面持有，通过 state 传给引擎（引擎只做读写）
const state = { stepCount: 0, bestDist: Infinity, bestItem: null, px: 0, py: 0 }

const engine = engineModule.createEngine({
  map: knnMap,
  step,
  state,
  ui: { inputX, inputY, loading, startBtnText }
})

const queueRows = computed(() => displayQueue.value.map(item => ({
  item,
  view: item.isMore ? null : engine.describe(item)
})))

const handleStart = () => {
  logPanelCollapsed.value = false
  engine.handleStart()
}

const handleStep = () => engine.handleStep()

const handleQueueItemClick = (item) => engine.handleQueueItemClick(item)

const handlePrev = () => {
  const restored = restoreStep()
  if (!restored) return

  state.stepCount = restored.stepCount
  state.bestDist = restored.bestDist
  state.bestItem = restored.bestItem

  canStep.value = true
  canPrev.value = getHistoryLen() > 0
}

onMounted(async () => {
  try {
    await loadTiandituScript()
    initMap()
  } catch (error) {
    console.error('加载资源失败:', error)
  }
})

onUnmounted(() => {
  releaseMap()
})

// keep-alive 切 tab：宿主换挂 + resize + 本页叠置物整组摘除/装回
onActivated(() => {
  activateMap()
})

onDeactivated(() => {
  deactivateMap()
})
</script>

<style scoped>
.spatial-knn-page {
  --knn-bg: linear-gradient(155deg, rgba(8, 28, 26, 0.93) 0%, rgba(5, 20, 24, 0.96) 100%);
  --knn-border: rgba(94, 206, 144, 0.24);
  --knn-border-subtle: rgba(94, 206, 144, 0.14);
  --knn-accent: #5ece90;
  --knn-accent-strong: #34d399;
  --knn-text: #edf7f3;
  --knn-text-secondary: #bed5cd;
  --knn-text-muted: #8aa89f;
  --knn-field-bg: rgba(3, 16, 15, 0.78);
  --knn-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  color: var(--knn-text);
}

#mapDiv {
  position: absolute;
  inset: 0;
}

.hud-surface {
  background: var(--knn-bg);
  border: 1px solid var(--knn-border);
  border-radius: 12px;
  box-shadow:
    0 12px 32px rgba(0, 10, 9, 0.46),
    inset 0 1px 0 rgba(94, 206, 144, 0.08);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

/* ---- 左上控制栏与优先队列堆叠区：置于顶部 TabShell 胶囊下方 (64px) ---- */
.knn-left-stack {
  position: absolute;
  top: 64px;
  left: 16px;
  max-width: calc(100% - 404px);
  z-index: 500;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  pointer-events: none;
}

#controlBar {
  pointer-events: auto;
  padding: 8px 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  max-width: 100%;
}

.coord-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.coord-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 8px 0 10px;
  border-radius: 8px;
  background: var(--knn-field-bg);
  border: 1px solid rgba(94, 206, 144, 0.22);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.coord-field:focus-within {
  border-color: var(--knn-accent);
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.18);
}

.coord-tag {
  font-size: 12px;
  font-weight: 500;
  color: var(--knn-text-muted);
  white-space: nowrap;
  user-select: none;
}

.coord-field input {
  width: 68px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--knn-text);
  font-family: var(--knn-mono);
  font-size: 13px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.coord-field input::-webkit-inner-spin-button,
.coord-field input::-webkit-outer-spin-button {
  opacity: 0.45;
}

.bar-divider {
  width: 1px;
  height: 20px;
  background: var(--knn-border-subtle);
  flex-shrink: 0;
}

.action-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

#controlBar button {
  height: 34px;
  padding: 0 13px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.12s ease, opacity 0.16s ease;
}

#controlBar button:focus-visible,
.queue-item:focus-visible,
.panel-toggle-btn:focus-visible,
.log-step-title:focus-visible {
  outline: 2px solid var(--knn-accent);
  outline-offset: 2px;
}

.btn-primary {
  border: 1px solid rgba(110, 231, 183, 0.65);
  background: linear-gradient(135deg, #5ece90 0%, #34d399 100%);
  color: #031914;
  box-shadow: 0 2px 10px rgba(52, 211, 153, 0.25);
}

.btn-primary:hover:not(:disabled) {
  background: linear-gradient(135deg, #74daa0 0%, #4ade80 100%);
}

.btn-primary:active:not(:disabled) {
  transform: translateY(1px);
}

.btn-step {
  border: 1px solid rgba(94, 206, 144, 0.28);
  background: rgba(13, 40, 36, 0.78);
  color: var(--knn-text);
}

.btn-warning:hover:not(:disabled) {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(251, 191, 36, 0.52);
  color: #fde68a;
}

.btn-success {
  border-color: rgba(94, 206, 144, 0.42);
  background: rgba(16, 62, 50, 0.72);
  color: #bbf7d0;
}

.btn-success:hover:not(:disabled) {
  background: rgba(52, 211, 153, 0.24);
  border-color: rgba(94, 206, 144, 0.72);
  color: #ecfdf5;
}

#controlBar button:disabled {
  background: rgba(10, 26, 25, 0.62);
  border-color: rgba(148, 163, 184, 0.14);
  color: rgba(154, 180, 172, 0.42);
  box-shadow: none;
  cursor: not-allowed;
}

.btn-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

/* ---- 优先队列条 ---- */
#queuePanel {
  pointer-events: auto;
  width: fit-content;
  max-width: 100%;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.queue-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  white-space: nowrap;
}

.queue-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--knn-accent);
  letter-spacing: 0.01em;
}

.queue-meta {
  font-size: 11.5px;
  color: var(--knn-text-muted);
  font-variant-numeric: tabular-nums;
}

.queue-track {
  display: flex;
  align-items: stretch;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) transparent;
}

.queue-track::-webkit-scrollbar {
  height: 5px;
}

.queue-track::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.32);
  border-radius: 999px;
}

.queue-item {
  flex-shrink: 0;
  background: rgba(14, 46, 56, 0.86);
  border: 1px solid rgba(56, 189, 248, 0.32);
  padding: 7px 11px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 12.5px;
  color: #e0f2fe;
  white-space: nowrap;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
}

.queue-item:hover:not(.is-more) {
  background: rgba(20, 64, 78, 0.94);
  border-color: rgba(125, 211, 252, 0.62);
  transform: translateY(-1px);
}

.queue-item.is-more {
  background: rgba(10, 28, 27, 0.7);
  border-style: dashed;
  border-color: rgba(94, 206, 144, 0.28);
  color: var(--knn-text-muted);
  cursor: default;
}

.queue-more-text {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.queue-label {
  font-weight: 600;
}

/* QIX / SBN 要素项 */
.queue-item.shape {
  background: rgba(58, 26, 30, 0.84);
  border-color: rgba(248, 113, 113, 0.42);
  color: #fecaca;
}

.queue-item.shape:hover {
  background: rgba(78, 32, 37, 0.92);
  border-color: rgba(252, 165, 165, 0.72);
}

/* GiST CTID 元组项 */
.queue-item.tuple {
  background: rgba(54, 37, 16, 0.86);
  border-color: rgba(251, 191, 36, 0.42);
  color: #fef3c7;
}

.queue-item.tuple:hover {
  background: rgba(74, 50, 20, 0.94);
  border-color: rgba(252, 211, 77, 0.72);
}

.queue-item .dist {
  font-family: var(--knn-mono);
  font-size: 11px;
  color: rgba(203, 226, 232, 0.82);
  font-variant-numeric: tabular-nums;
}

.queue-item .page-tag {
  font-family: var(--knn-mono);
  font-size: 10.5px;
  color: #fbbf24;
  font-weight: 600;
}

.node-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.25;
}

.node-line {
  font-family: var(--knn-mono);
  font-size: 12px;
  font-weight: 500;
  color: #bae6fd;
}

.queue-item.final-result {
  background: linear-gradient(135deg, #34d399 0%, #10b981 100%);
  color: #031b15;
  border-color: #a7f3d0;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.35);
}

.queue-item.final-result:hover {
  background: linear-gradient(135deg, #4ade80 0%, #34d399 100%);
  border-color: #d1fae5;
}

.queue-item.final-result .dist,
.queue-item.final-result .page-tag {
  color: #052e22;
}

.queue-item.null-node {
  background: rgba(15, 32, 30, 0.74);
  color: #94a3b8;
  border-color: rgba(148, 163, 184, 0.24);
  cursor: default;
}

/* ---- 右侧日志面板：位于 TabShell 胶囊下方 (64px) ---- */
#logPanel {
  position: absolute;
  top: 64px;
  right: 16px;
  width: 356px;
  max-height: calc(100% - 80px);
  z-index: 500;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: width 0.2s ease;
}

.spatial-knn-page--gist #logPanel {
  width: 372px;
}

.spatial-knn-page--gist .knn-left-stack {
  max-width: calc(100% - 420px);
}

.log-header {
  padding: 12px 14px;
  border-bottom: 1px solid var(--knn-border-subtle);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
}

#logPanel.is-collapsed .log-header {
  border-bottom-color: transparent;
}

.log-heading {
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.log-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--knn-text);
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.log-count {
  flex-shrink: 0;
  font-size: 11.5px;
  color: var(--knn-text-muted);
  font-variant-numeric: tabular-nums;
}

.panel-toggle-btn {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--knn-border-subtle);
  background: rgba(10, 32, 29, 0.72);
  color: var(--knn-text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.panel-toggle-btn:hover {
  background: rgba(94, 206, 144, 0.16);
  border-color: rgba(94, 206, 144, 0.42);
  color: var(--knn-text);
}

.toggle-chevron {
  width: 15px;
  height: 15px;
  transition: transform 0.2s ease;
}

#logPanel.is-collapsed .toggle-chevron {
  transform: rotate(180deg);
}

#logContent {
  padding: 12px 14px;
  overflow-y: auto;
  font-size: 13px;
  line-height: 1.62;
  flex: 1;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.3) transparent;
}

#logContent::-webkit-scrollbar {
  width: 6px;
}

#logContent::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.28);
  border-radius: 999px;
}

.log-empty {
  padding: 8px 2px 4px;
}

.log-empty-title {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--knn-accent);
}

.log-empty-desc {
  margin: 0;
  font-size: 12.5px;
  color: var(--knn-text-muted);
  line-height: 1.6;
}

.log-step {
  padding: 10px 0;
  border-bottom: 1px solid var(--knn-border-subtle);
}

.log-step:first-child {
  padding-top: 2px;
}

.log-step:last-child {
  padding-bottom: 2px;
  border-bottom: none;
}

.log-step-title {
  width: 100%;
  padding: 2px 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--knn-text);
  text-align: left;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}

.log-step-title:hover .step-label {
  color: #ffffff;
}

.step-index {
  flex-shrink: 0;
  font-family: var(--knn-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--knn-accent);
  font-variant-numeric: tabular-nums;
}

.step-label {
  flex: 1;
  min-width: 0;
  color: #dbeee6;
}

.step-chevron {
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  color: var(--knn-text-muted);
  transition: transform 0.16s ease;
}

.log-step.collapsed .step-chevron {
  transform: rotate(-90deg);
}

.log-step-body {
  margin-top: 6px;
  padding-left: 12px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.log-step.collapsed .log-step-body {
  display: none;
}

.log-action {
  position: relative;
  padding-left: 10px;
  color: var(--knn-text-secondary);
  font-size: 12.5px;
  line-height: 1.58;
  word-break: break-word;
}

.log-action::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.68em;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(94, 206, 144, 0.55);
}

.spatial-knn-page--gist .log-action {
  font-size: 12px;
}

/* ---- 引擎日志富文本深色语义样式 ---- */
#logContent :deep(b) {
  color: var(--knn-text);
  font-weight: 600;
}

#logContent :deep(code) {
  font-family: var(--knn-mono);
  font-size: 11.5px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(3, 15, 14, 0.8);
  border: 1px solid rgba(94, 206, 144, 0.2);
  color: #a7f3d0;
}

#logContent :deep(.log-hit) {
  color: #fda4af;
  font-weight: 600;
}

#logContent :deep(.log-best) {
  color: #6ee7b7;
  font-weight: 600;
}

#logContent :deep(.log-warn) {
  color: #fcd34d;
  font-weight: 600;
}

#logContent :deep(.log-muted) {
  color: var(--knn-text-muted);
}

#logContent :deep(.log-sql) {
  display: block;
  margin-top: 4px;
  padding: 7px 9px;
  border-radius: 7px;
  background: rgba(2, 13, 13, 0.88);
  border: 1px solid rgba(94, 206, 144, 0.22);
  font-family: var(--knn-mono);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-all;
}

#logContent :deep(.log-sql--knn) {
  color: #fda4af;
}

#logContent :deep(.log-sql--meta) {
  color: #7dd3fc;
}

#logContent :deep(.log-sql--fetch) {
  color: #6ee7b7;
}

/* ---- 左下底图与坐标栏 ---- */
#layerControl {
  position: absolute;
  bottom: 16px;
  left: 16px;
  z-index: 500;
  padding: 8px 14px;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: var(--knn-text-secondary);
}

.layer-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  user-select: none;
  transition: color 0.16s ease;
}

.layer-toggle:hover {
  color: var(--knn-text);
}

.layer-toggle input[type='checkbox'] {
  width: 14px;
  height: 14px;
  margin: 0;
  accent-color: var(--knn-accent);
  cursor: pointer;
}

.layer-divider {
  width: 1px;
  height: 14px;
  background: var(--knn-border-subtle);
}

.mouse-coord {
  font-family: var(--knn-mono);
  font-size: 12.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--knn-text);
  white-space: nowrap;
}

.coord-axis {
  color: var(--knn-accent);
  font-weight: 600;
}

.coord-sep {
  margin: 0 6px;
  color: var(--knn-text-muted);
}

@media (max-width: 960px) {
  .knn-left-stack {
    max-width: calc(100% - 32px);
  }

  #logPanel,
  .spatial-knn-page--gist #logPanel {
    top: auto;
    bottom: 64px;
    right: 16px;
    width: min(356px, calc(100% - 32px));
    max-height: 44%;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
  }
}
</style>