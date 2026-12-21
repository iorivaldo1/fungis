<template>
  <!-- 路径规划控制面板：从 RoadRouteCalc.vue 原样迁出，逻辑仍在父页 -->
  <div class="route-panel">
    <div class="panel-header">
      <span class="panel-title">pgRouting 道路路径规划</span>
    </div>

    <div class="form-group">
      <div class="form-label">
        <span>🌐 选择路网数据集</span>
        <button
          type="button"
          class="pick-btn btn-manage-badge"
          @click="emit('manage')"
        >
          ⚙️ 路网管理
        </button>
      </div>
      <select
        v-model="selectedNetworkId"
        class="coord-input full-width-select"
        @change="emit('network-change')"
      >
        <option v-if="networksLoading" value="">加载路网配置中...</option>
        <option v-else-if="networksList.length === 0" value="">暂无可用路网配置</option>
        <option
          v-for="net in networksList"
          :key="net.id"
          :value="net.id"
        >
          {{ formatNetworkOption(net) }}
        </option>
      </select>
      <div v-if="selectedNetwork" class="network-meta-line">
        <span>{{ selectedNetwork.levelLabel || '基础路网' }}</span>
        <span aria-hidden="true">·</span>
        <span v-if="selectedNetwork.edgeCount !== null" class="meta-num">{{ selectedNetwork.edgeCount.toLocaleString() }} 条边</span>
        <span v-else>边数待补充</span>
        <template v-if="selectedNetwork.nodeCount !== null">
          <span aria-hidden="true">·</span>
          <span class="meta-num">{{ selectedNetwork.nodeCount.toLocaleString() }} 节点</span>
        </template>
      </div>
      <div v-if="selectedNetwork?.isLegacyTruncatedRisk" class="network-meta-warn">
        旧版矢量接口会截断至前 3,000 条，当前已改用完整 WMTS 切片与边界遮罩。
      </div>
    </div>

    <div class="form-group">
      <div class="form-label">
        <span>📍 起点 (经度, 纬度)</span>
        <button
          type="button"
          class="pick-btn btn-manage-badge"
          :class="{ active: pickingMode === 'start' }"
          @click="emit('pick', 'start')"
        >
          {{ pickingMode === 'start' ? '📍 正在选点...' : '🎯 地图选点' }}
        </button>
      </div>
      <div class="coord-row">
        <div class="coord-field">
          <span class="coord-tag">经度</span>
          <input
            type="text"
            inputmode="decimal"
            v-model.number="startLng"
            class="coord-input"
            placeholder="例: 104.114"
            @change="emit('update-markers')"
          />
        </div>
        <div class="coord-field">
          <span class="coord-tag">纬度</span>
          <input
            type="text"
            inputmode="decimal"
            v-model.number="startLat"
            class="coord-input"
            placeholder="例: 30.632"
            @change="emit('update-markers')"
          />
        </div>
      </div>
    </div>

    <div class="form-group">
      <div class="form-label">
        <span>🏁 终点 (经度, 纬度)</span>
        <button
          type="button"
          class="pick-btn btn-manage-badge"
          :class="{ active: pickingMode === 'end' }"
          @click="emit('pick', 'end')"
        >
          {{ pickingMode === 'end' ? '🏁 正在选点...' : '🎯 地图选点' }}
        </button>
      </div>
      <div class="coord-row">
        <div class="coord-field">
          <span class="coord-tag">经度</span>
          <input
            type="text"
            inputmode="decimal"
            v-model.number="endLng"
            class="coord-input"
            placeholder="例: 104.120"
            @change="emit('update-markers')"
          />
        </div>
        <div class="coord-field">
          <span class="coord-tag">纬度</span>
          <input
            type="text"
            inputmode="decimal"
            v-model.number="endLat"
            class="coord-input"
            placeholder="例: 30.638"
            @change="emit('update-markers')"
          />
        </div>
      </div>
    </div>

    <label class="option-row">
      <input type="checkbox" v-model="chkShowBaseMap" @change="emit('toggle-basemap')" />
      <span>🗺️ 显示天地图底图</span>
    </label>

    <label class="option-row">
      <input type="checkbox" v-model="chkShowRoads" @change="emit('toggle-roads')" />
      <span>显示路网切片与边界</span>
    </label>

    <label class="option-row">
      <input type="checkbox" v-model="chkDirected" />
      <span>🧭 有向路径规划 (考虑单行道)</span>
    </label>

    <div class="action-row">
      <button
        type="button"
        class="btn-submit"
        :disabled="isPlanning"
        @click="emit('plan')"
      >
        {{ isPlanning ? '计算中...' : '开始规划路径' }}
      </button>
      <button type="button" class="btn-reset" @click="emit('reset')">
        重置
      </button>
    </div>

    <button
      type="button"
      class="btn-cross-compare"
      title="将当前起终点带入 PGRB A* 分层算路页进行对比"
      @click="emit('compare-astar')"
    >
      带入 A* 分层对比
    </button>

    <!-- 结果反馈区域 -->
    <div class="result-card" :class="{ show: showResultCard }">
      <div class="result-item">
        <span class="result-key">计算状态:</span>
        <span class="result-val" :style="{ color: resStatusColor }">{{ resStatus }}</span>
      </div>
      <div class="result-item">
        <span class="result-key">全线总里程:</span>
        <span class="result-val">{{ resDistance }}</span>
      </div>
      <div class="result-item">
        <span class="result-key">拓扑匹配节点:</span>
        <span class="result-val">{{ resNodes }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * 路径规划控制面板（第三阶段拆分：RoadRouteCalc 第一刀）。
 *
 * 只搬模板与样式，状态与动作全部留在父页：
 * - 双向绑定字段走 defineModel（startLng/Lat、endLng/Lat 在子组件模板里用 .number 承接原生输入）；
 * - 纯展示字段走 props；按钮一律 emit 外抛，父页决定怎么做。
 */
const emit = defineEmits([
  'manage',
  'network-change',
  'pick',
  'update-markers',
  'toggle-basemap',
  'toggle-roads',
  'plan',
  'reset',
  'compare-astar'
])

const selectedNetworkId = defineModel('selectedNetworkId', { type: [String, Number], default: '' })
const startLng = defineModel('startLng', { type: [String, Number], default: '' })
const startLat = defineModel('startLat', { type: [String, Number], default: '' })
const endLng = defineModel('endLng', { type: [String, Number], default: '' })
const endLat = defineModel('endLat', { type: [String, Number], default: '' })
const chkShowBaseMap = defineModel('chkShowBaseMap', { type: Boolean, default: false })
const chkShowRoads = defineModel('chkShowRoads', { type: Boolean, default: true })
const chkDirected = defineModel('chkDirected', { type: Boolean, default: true })

defineProps({
  networksLoading: { type: Boolean, default: false },
  networksList: { type: Array, default: () => [] },
  selectedNetwork: { type: Object, default: null },
  pickingMode: { type: String, default: null },
  isPlanning: { type: Boolean, default: false },
  showResultCard: { type: Boolean, default: false },
  resStatus: { type: String, default: '未运行' },
  resStatusColor: { type: String, default: '#5ece90' },
  resDistance: { type: String, default: '-- km' },
  resNodes: { type: String, default: '-- -> --' }
})

function formatNetworkOption(net) {
  const name = net.name || net.id
  const lvl = net.levelLabel || '基础路网'
  if (net.edgeCount !== null && net.edgeCount !== undefined) {
    return `${name} · ${lvl} · ${Number(net.edgeCount).toLocaleString()} 边`
  }
  return `${name} · ${lvl}`
}
</script>

<style scoped>
/* 路径规划浮动控制面板 */
.route-panel {
  position: absolute;
  top: 62px;
  right: 20px;
  z-index: 1000;
  width: 340px;
  max-height: calc(100% - 82px);
  overflow-y: auto;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(6, 22, 26, 0.97) 100%);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(94, 206, 144, 0.22);
  border-radius: 14px;
  padding: 18px;
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  box-shadow: 0 18px 40px rgba(0, 10, 9, 0.62), inset 0 1px 0 rgba(94, 206, 144, 0.08);
}

.btn-cross-compare {
  width: 100%;
  margin-top: 8px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.24);
  background: transparent;
  color: #a7f3d0;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.btn-cross-compare:hover {
  background: rgba(94, 206, 144, 0.12);
  border-color: rgba(94, 206, 144, 0.45);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: #edf7f3;
  display: flex;
  align-items: center;
  gap: 6px;
}

.form-group {
  margin-bottom: 12px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: #90afa5;
  margin-bottom: 7px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  line-height: 1.2;
}

.coord-row {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  box-sizing: border-box;
}

.coord-field {
  flex: 1;
  display: flex;
  align-items: center;
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.coord-field:focus-within {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
  background: rgba(4, 20, 19, 0.94);
}

.coord-tag {
  padding: 6px 8px;
  font-size: 11px;
  font-weight: 600;
  color: #90afa5;
  background: rgba(11, 35, 33, 0.76);
  border-right: 1px solid rgba(94, 206, 144, 0.14);
  user-select: none;
  white-space: nowrap;
}

.coord-field .coord-input {
  flex: 1;
  background: transparent;
  border: none;
  border-radius: 0;
  padding: 6px 8px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  outline: none;
  min-width: 0;
  width: 100%;
  box-shadow: none;
}

/* 隐藏 number/text 输入框原生的加减微调按钮 */
.coord-input::-webkit-outer-spin-button,
.coord-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.coord-input {
  flex: 1;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  padding: 7px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  -moz-appearance: textfield;
  appearance: textfield;
}

.coord-input::placeholder {
  color: #64877c;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
}

.full-width-select,
.full-width-input {
  width: 100%;
  box-sizing: border-box;
}

select.coord-input {
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

select.coord-input option {
  background-color: #061817;
  color: #edf7f3;
}

.pick-btn {
  background: rgba(94, 206, 144, 0.12);
  border: 1px solid rgba(94, 206, 144, 0.32);
  color: #5ece90;
  border-radius: 6px;
  padding: 3px 10px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pick-btn:hover {
  background: rgba(94, 206, 144, 0.22);
  border-color: rgba(94, 206, 144, 0.5);
  color: #edf7f3;
}

.pick-btn:focus-visible,
.btn-submit:focus-visible,
.btn-reset:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.pick-btn.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.92) 0%, rgba(0, 102, 76, 0.78) 100%);
  color: #edf7f3;
  border-color: rgba(94, 206, 144, 0.65);
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.3);
}

.btn-manage-badge {
  padding: 2px 10px;
  background: rgba(94, 206, 144, 0.14);
  color: #5ece90;
  border-color: rgba(94, 206, 144, 0.34);
}

.option-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0;
  font-size: 12px;
  color: #bed5cd;
  cursor: pointer;
}

.option-row input {
  cursor: pointer;
  accent-color: #5ece90;
}

.action-row {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.btn-submit {
  flex: 2;
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border: 1px solid rgba(116, 221, 162, 0.5);
  color: #031712;
  font-weight: 700;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.btn-submit:hover {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(94, 206, 144, 0.38);
}

.btn-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
}

.btn-reset {
  flex: 1;
  background: rgba(11, 35, 33, 0.76);
  border: 1px solid rgba(94, 206, 144, 0.2);
  color: #bed5cd;
  font-weight: 600;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.btn-reset:hover {
  background: rgba(94, 206, 144, 0.14);
  border-color: rgba(94, 206, 144, 0.36);
  color: #edf7f3;
}

/* 结果展示卡片 */
.result-card {
  margin-top: 14px;
  background: rgba(4, 18, 17, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.18);
  border-radius: 9px;
  padding: 10px 12px;
  font-size: 12px;
  display: none;
}

.result-card.show {
  display: block;
}

.result-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
}

.result-item:last-child {
  margin-bottom: 0;
}

.result-key {
  color: #90afa5;
}

.network-meta-line {
  margin-top: 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #90afa5;
  line-height: 1.4;
}

.meta-num {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  color: #bed5cd;
}

.network-meta-warn {
  margin-top: 5px;
  font-size: 11px;
  line-height: 1.45;
  color: #fde68a;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid rgba(245, 158, 11, 0.34);
  background: rgba(245, 158, 11, 0.08);
}

.result-val {
  color: #5ece90;
  font-weight: 700;
  text-align: right;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}
</style>