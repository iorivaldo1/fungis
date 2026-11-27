<template>
  <div :class="['spatial-knn-page', meta.variantClass]">
    <!-- 只是 slot：共享地图实例由 useMapAdapter 托管，切 tab 时换挂宿主 -->
    <div id="mapDiv" ref="mapSlot"></div>

    <div id="controlBar">
      <label>经度(X): <input type="number" v-model.number="inputX" step="0.1"></label>
      <label>纬度(Y): <input type="number" v-model.number="inputY" step="0.1"></label>
      <button :disabled="loading" @click="handleStart">{{ startBtnText }}</button>
      <button :disabled="!canPrev" @click="handlePrev" class="btn-warning">上一步 (Prev)</button>
      <button :disabled="!canStep" @click="handleStep" class="btn-success">下一步 (Step)</button>
    </div>

    <div id="queuePanel" v-show="pq.length > 0">
      <strong style="margin-right:10px; color:#1976d2; font-size: 14px;">{{ meta.queueTitle }}<br>{{ meta.queueSubtitle }}</strong>
      <div v-for="(row, idx) in queueRows" :key="idx" class="queue-item"
        :class="row.item.isMore ? '' : engine.itemClass(row.item)" :title="meta.queueItemTitle"
        @click="handleQueueItemClick(row.item)">
        <span v-if="row.item.isMore">... 其它 {{ pq.length - 10 }} 项</span>
        <template v-else>
          <div v-if="row.view.lines" class="node-stack">
            <div v-for="(n, nIdx) in row.view.lines" :key="nIdx" class="node-line">{{ n }}</div>
          </div>
          <span v-else>{{ row.view.text }}</span>
          <span class="dist">MinDist: {{ row.view.dist }}</span>
          <span v-if="row.view.tag" class="page-tag">{{ row.view.tag }}</span>
        </template>
      </div>
      <span v-if="pq.length === 0" style="color:#999; font-size: 13px;">(空)</span>
    </div>

    <div id="logPanel">
      <h3 style="margin-top:0; border-bottom: 2px solid #2196F3; padding-bottom: 10px;">{{ meta.logTitle }}</h3>
      <div id="logContent" ref="logContentRef">
        <div v-if="logs.length === 0">请设定目标坐标并点击“开始分析”。</div>
        <div v-for="(log, index) in logs" :key="index" class="log-step" :class="{ collapsed: log.collapsed }">
          <div class="log-step-title" @click="log.collapsed = !log.collapsed">
            [步骤 {{ log.step }}] <span v-html="log.title"></span>
          </div>
          <div class="log-step-body">
            <div class="log-action" v-for="(act, actIdx) in log.actions" :key="actIdx" v-html="'· ' + act"></div>
          </div>
        </div>
      </div>
    </div>

    <div id="layerControl">
      <label style="cursor: pointer; margin-right: 15px;">
        <input type="checkbox" v-model="showRiverLayer" @change="toggleLayer"> 显示河流底图
      </label>
      <label style="cursor: pointer;">
        <input type="checkbox" v-model="showMouseCoord"> 显示鼠标位置坐标
      </label>
      <span v-if="showMouseCoord" class="mouse-coord">
        X: {{ mouseLng.toFixed(4) }} | Y: {{ mouseLat.toFixed(4) }}
      </span>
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

const handleStart = () => engine.handleStart()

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
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  font-family: sans-serif;
  color: #333;
  /* For logs and UI text readability since global might be dark */
}

#mapDiv {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

#controlBar {
  position: absolute;
  top: 20px;
  left: 20px;
  z-index: 500;
  background: rgba(255, 255, 255, 0.95);
  padding: 15px;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  display: flex;
  gap: 10px;
  align-items: center;
  color: #333;
}

#controlBar input,
#controlBar select {
  width: 80px;
  padding: 4px;
  border: 1px solid #ccc;
  border-radius: 4px;
}

#controlBar button {
  padding: 6px 15px;
  cursor: pointer;
  background: #2196F3;
  color: white;
  border: none;
  border-radius: 4px;
  font-weight: bold;
}

#controlBar button:disabled {
  background: #ccc !important;
  cursor: not-allowed;
}

.btn-warning {
  background: #FF9800 !important;
}

.btn-success {
  background: #4CAF50 !important;
}

#queuePanel {
  position: absolute;
  top: 100px;
  left: 20px;
  z-index: 500;
  background: rgba(255, 255, 255, 0.9);
  padding: 10px;
  border-radius: 6px;
  display: flex;
  gap: 8px;
  overflow-x: auto;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  align-items: center;
  min-height: 50px;
  max-width: 70%;
  color: #333;
}

.queue-item {
  background: #e3f2fd;
  border: 1px solid #90caf9;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 13px;
  white-space: nowrap;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition: background 0.2s;
}

.queue-item:hover {
  background: #bbdefb;
}

/* QIX / SBN 的要素项 */
.queue-item.shape {
  background: #ffebee;
  border-color: #ef9a9a;
  font-weight: bold;
}

.queue-item.shape:hover {
  background: #ffcdd2;
}

/* GiST 的 CTID 元组项 */
.queue-item.tuple {
  background: #fff3e0;
  border-color: #ffe0b2;
  font-weight: bold;
}

.queue-item.tuple:hover {
  background: #ffe0b2;
}

.queue-item .dist {
  font-size: 11px;
  color: #555;
  margin-top: 2px;
}

.queue-item .page-tag {
  font-size: 11px;
  color: #e65100;
  font-weight: bold;
  margin-top: 1px;
}

.node-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.25;
}

.node-line {
  font-size: 13px;
  font-weight: 500;
  color: #1565c0;
}

.queue-item.final-result {
  background: #4caf50;
  color: white;
  border-color: #388e3c;
  box-shadow: 0 0 10px rgba(76, 175, 80, 0.5);
  font-weight: bold;
}

.queue-item.final-result .dist {
  color: #e8f5e9;
}

.queue-item.final-result .page-tag {
  color: #e8f5e9;
}

.queue-item.null-node {
  background: #f5f5f5;
  color: #999;
  border-color: #ddd;
}

#logPanel {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 320px;
  z-index: 500;
  background: rgba(255, 255, 255, 0.95);
  padding: 15px;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  display: flex;
  flex-direction: column;
  color: #333;
  max-height: 90%;
}

#logContent {
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.6;
  flex: 1;
}

.log-step {
  margin-bottom: 15px;
  padding-bottom: 15px;
  border-bottom: 1px solid #eee;
}

.log-step:last-child {
  border-bottom: none;
}

.log-step-title {
  font-weight: bold;
  color: #1976d2;
  margin-bottom: 5px;
  cursor: pointer;
  user-select: none;
}

.log-action {
  margin-left: 10px;
  color: #444;
  font-size: 13px;
}

.log-step.collapsed .log-step-body {
  display: none;
}

.log-step.collapsed .log-step-title::after {
  content: ' (点击展开)';
  font-size: 11px;
  font-weight: normal;
  color: #999;
}

#layerControl {
  position: absolute;
  bottom: 20px;
  left: 20px;
  z-index: 500;
  background: rgba(255, 255, 255, 0.95);
  padding: 10px 15px;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  font-size: 14px;
  color: #333;
}

.mouse-coord {
  margin-left: 15px;
  font-family: monospace;
  font-weight: bold;
  color: #1976d2;
}

/* ---- SBN 变体：日志面板略宽 ---- */
.spatial-knn-page--sbn #logPanel {
  width: 340px;
}

/* ---- GiST 变体：日志更紧凑、底栏更淡 ---- */
.spatial-knn-page--gist #logPanel {
  width: 360px;
}

.spatial-knn-page--gist #logContent {
  font-size: 13px;
}

.spatial-knn-page--gist .log-action {
  margin-left: 5px;
  font-size: 12px;
  word-break: break-all;
}

.spatial-knn-page--gist .queue-item .dist {
  margin-top: 0;
}

.spatial-knn-page--gist #layerControl {
  background: rgba(255, 255, 255, 0.9);
  padding: 8px 15px;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  display: flex;
  align-items: center;
  font-size: 13px;
}

.spatial-knn-page--gist .mouse-coord {
  margin-left: 10px;
  font-weight: normal;
  color: #1565c0;
}
</style>