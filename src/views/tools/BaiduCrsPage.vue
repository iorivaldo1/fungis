<template>
  <div class="baidu-crs-page">
    <!-- 画布宿主：真正的 BMap 实例挂在这里，由 useMapAdapter 的 baidu 引擎托管 -->
    <div ref="mapSlot" class="map-slot"></div>

    <div v-if="status !== 'ready'" class="status-overlay" :class="{ error: status === 'error' }">
      {{ status === 'error' ? errorText : '百度地图加载中…' }}
    </div>

    <!-- 模式一：坐标偏差对比 -->
    <template v-if="mode === 'coord' && coord">
      <div class="top-panels">
        <div class="control-panel">
          <div class="instructions">
            <p>1. 输入框必须输入底层float坐标：小数点后14-16位</p>
          </div>
          <div class="input-row">
            <label>经度(WGS84):</label>
            <input
              v-model.number="coord.state.lng"
              type="text"
              placeholder="如 103.00776047764998"
              style="width: 160px"
            />
            <label>纬度:</label>
            <input
              v-model.number="coord.state.lat"
              type="text"
              placeholder="如 29.98998525259998"
              style="width: 160px"
            />
            <button @click="coord.addPoint">确定</button>
          </div>
          <div v-if="coord.state.resultHtml" class="result-row" v-html="coord.state.resultHtml"></div>
        </div>
        <div class="image-panel">
          <img src="/images/CoordCal_p1.png" alt="坐标系偏差说明" />
        </div>
      </div>
    </template>

    <!-- 模式二：BD09MC 切片网格 -->
    <template v-if="mode === 'slice' && slice">
      <div class="map-info-overlay">
        <div class="info-row">level: {{ slice.state.zoomLevel }}</div>
        <div class="info-row">比例尺: {{ slice.state.scaleText }}</div>
        <div class="info-row" v-if="slice.state.centerText">中心: {{ slice.state.centerText }}</div>
      </div>
      <div class="layer-control-panel">
        <div class="panel-title">WMTS 图层控制</div>
        <div v-for="(layer, idx) in slice.state.layers" :key="layer.layerName" class="layer-item">
          <label>
            <input v-model="layer.visible" type="checkbox" @change="slice.toggleLayer(idx)" />
            {{ layer.name }}
          </label>
          <input
            v-model.number="layer.opacity"
            class="opacity-slider"
            type="range"
            min="0"
            max="1"
            step="0.05"
            @input="slice.updateLayerOpacity(idx)"
          />
          <span class="opacity-val">{{ (layer.opacity * 100).toFixed(0) }}%</span>
        </div>
      </div>
    </template>

    <!-- 模式胶囊：放底部中间——上游左侧是说明/信息面板，右侧是图层面板，百度 logo 在左下 -->
    <div class="mode-switcher">
      <button
        v-for="item in MODES"
        :key="item.key"
        :class="{ active: mode === item.key }"
        :title="item.description"
        @click="switchMode(item.key)"
      >
        {{ item.label }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { loadBaiduMapScript } from '@/utils/baiduUtils'
import { useMapAdapter } from '@/composables/map/useMapAdapter'
import { createCoordMode, COORD_DEFAULT_VIEW } from './baiduCrs/coordMode'
import { createSliceMode, SLICE_DEFAULT_VIEW } from './baiduCrs/sliceMode'

/**
 * 百度坐标系 2 合 1：坐标偏差对比 / BD09MC 切片网格
 *
 * 旧版是 TabShell 壳 + 两个各自 new BMap.Map 的页面；这里收敛成单页 + 模式胶囊，
 * 两个模式共用 adapters 里的同一份 BMap 实例（引擎 'baidu'），各自只持有：
 * - 自己的叠置物（记录点 / 瓦片图层），切走时整组摘掉、切回按状态装回；
 * - 自己的相机快照，切回落到上次看到的位置（旧 TabShell keep-alive 的等价观感）。
 *
 * 状态源是 URL：?mode=coord|slice；旧链接的 ?tab= 仍然认，切模式时顺手清掉。
 * 地图脚本异步且只有一份，所以 adapter 要等 loadBaiduMapScript 之后才创建。
 */

const BAIDU_AK = 'MUBHlQKKLvig0Ia3QEAOzio46qq6foiT'

const MODES = [
  {
    key: 'coord',
    label: '坐标偏差对比',
    description: 'WGS84 / GCJ02 / BD09 / BD09MC 多坐标系偏差对比'
  },
  {
    key: 'slice',
    label: 'BD09MC 切片网格',
    description: '百度坐标系下的自定义切片网格与 GeoServer WMTS 叠加'
  }
]

const DEFAULT_VIEWS = { coord: COORD_DEFAULT_VIEW, slice: SLICE_DEFAULT_VIEW }
const DEFAULT_MODE = MODES[0].key

const resolveMode = (raw) => {
  const key = Array.isArray(raw) ? raw[0] : raw
  return MODES.some((item) => item.key === key) ? key : DEFAULT_MODE
}

const route = useRoute()
const router = useRouter()

const mapSlot = ref(null)
const mode = ref(resolveMode(route.query.mode ?? route.query.tab))
const status = ref('loading')
const errorText = ref('')

const coord = shallowRef(null)
const slice = shallowRef(null)

let adapter = null
let facade = null
let scope = null
let BMap = null
let destroyed = false

const ensureMode = (key) => {
  if (key === 'coord') {
    if (!coord.value) coord.value = createCoordMode({ map: facade, BMap })
    return coord.value
  }
  if (!slice.value) slice.value = createSliceMode({ map: facade, BMap })
  return slice.value
}

/** 切模式：先把两个模式都停在「已摘除」状态，再激活目标模式 */
const activate = (key) => {
  if (coord.value) coord.value.deactivate()
  if (slice.value) slice.value.deactivate()
  ensureMode(key).activate()
}

const switchMode = (key) => {
  if (key === mode.value) return
  const query = { ...route.query, mode: key }
  delete query.tab
  router.replace({ query })
}

watch(
  () => `${route.query.mode || ''}|${route.query.tab || ''}`,
  () => {
    const key = resolveMode(route.query.mode ?? route.query.tab)
    if (key === mode.value) return
    mode.value = key
    if (facade) activate(key)
  }
)

onMounted(async () => {
  try {
    await loadBaiduMapScript(BAIDU_AK)
    if (destroyed) return

    BMap = window.BMap || window.BMapGL
    adapter = useMapAdapter({ engine: 'baidu', deps: { BMap }, persist: true })
    // 与天地图/Leaflet 同一写法：map 是 scope.wrap(rawMap) 的代理壳
    scope = adapter.createScope()
    facade = scope.wrap(adapter.acquire(mapSlot.value, { initialView: DEFAULT_VIEWS[mode.value] }).map)
    facade.enableScrollWheelZoom(true)

    status.value = 'ready'
    activate(mode.value)
  } catch (error) {
    console.error('加载百度地图失败:', error)
    errorText.value = (error && error.message) || '百度地图加载失败'
    status.value = 'error'
  }
})

onBeforeUnmount(() => {
  destroyed = true
  if (coord.value) coord.value.dispose()
  if (slice.value) slice.value.dispose()
  // release 只摘引用：persist 模式下实例泊在隐藏容器里，等下次进来复用
  if (adapter) adapter.release()
  coord.value = null
  slice.value = null
  facade = null
  scope = null
})
</script>

<style scoped>
.baidu-crs-page {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.map-slot {
  position: absolute;
  inset: 0;
}

.status-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 8px 16px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.7);
  color: #fff;
  font-size: 13px;
  z-index: 1200;
  pointer-events: none;
}

.status-overlay.error {
  background: rgba(160, 30, 30, 0.85);
  pointer-events: auto;
}

/* ---- 模式一：坐标偏差对比 ---- */
.top-panels {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 999;
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.control-panel {
  background: #fff;
  padding: 12px 14px;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  font-size: 14px;
  color: #333;
}

.input-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.instructions {
  font-size: 13px;
  color: #e63946;
  margin-bottom: 8px;
  font-weight: bold;
}

.instructions p {
  margin: 0;
}

.image-panel {
  background: #fff;
  padding: 5px;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.image-panel img {
  max-width: 500px;
  display: block;
}

.control-panel input {
  padding: 4px 6px;
  border: 1px solid #ccc;
  border-radius: 4px;
  color: #333;
}

.control-panel button {
  padding: 4px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  color: #fff;
  background: #3385ff;
}

.control-panel button:hover {
  background: #2670e0;
}

.result-row {
  margin-top: 8px;
  font-size: 12px;
  color: #555;
  line-height: 1.6;
}

/* v-html 里的三个色点 */
:deep(.red) {
  color: #ff3333;
  font-weight: bold;
}

:deep(.green) {
  color: #00aa00;
  font-weight: bold;
}

:deep(.blue) {
  color: #0066ff;
  font-weight: bold;
}

/* ---- 模式二：BD09MC 切片网格 ---- */
.map-info-overlay {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 8px 12px;
  background-color: rgba(0, 0, 0, 0.65);
  color: #fff;
  border-radius: 6px;
  z-index: 999;
  font-size: 13px;
  line-height: 1.6;
  font-family: 'Courier New', monospace;
  pointer-events: none;
}

.info-row {
  white-space: nowrap;
}

.layer-control-panel {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 6px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
  z-index: 999;
  font-size: 13px;
  color: #333;
  min-width: 240px;
}

.panel-title {
  font-weight: 600;
  font-size: 14px;
  margin-bottom: 8px;
  color: #222;
  border-bottom: 1px solid #e0e0e0;
  padding-bottom: 6px;
}

.layer-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.layer-item label {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #333;
}

.opacity-slider {
  width: 60px;
  cursor: pointer;
}

.opacity-val {
  font-size: 11px;
  color: #666;
  min-width: 32px;
  text-align: right;
}

/* ---- 模式胶囊 ---- */
.mode-switcher {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
}

.mode-switcher button {
  padding: 6px 16px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #444;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, color 0.15s;
}

.mode-switcher button:hover {
  background: rgba(51, 133, 255, 0.12);
}

.mode-switcher button.active {
  background: #3385ff;
  color: #fff;
}
</style>