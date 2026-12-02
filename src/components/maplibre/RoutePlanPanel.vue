<template>
  <!-- 路径规划控制面板：模式/选点/坐标/多点集合全部来自快照，动作与结果卡事件逐层外抛 -->
  <div class="route-panel" id="routePanel" :style="{ display: visible ? 'flex' : 'none' }">
    <!-- 1. 顶部操作栏：全宽级别分段切换 + 极简关闭按钮 -->
    <div class="panel-top-row">
      <div class="level-pill-group" role="radiogroup" aria-label="行政区划级别筛选">
        <label v-for="lv in routeLevels" :key="lv.value" class="level-radio-item" :id="lv.id"
          :class="{ active: networkUi.level === lv.value }">
          <input type="radio" name="levelFilter" :value="lv.value"
            :checked="networkUi.level === lv.value" @change="$emit('select-level', lv.value)">
          <span class="pill-text">{{ lv.label }}</span>
        </label>
      </div>
      <button type="button" id="btnCloseRoutePanel" class="panel-close-btn" title="收起面板" aria-label="收起路径规划面板"
        @click="$emit('close')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>

    <!-- 2. 路网选择行：定制化深色下拉框 + 路网管理快捷按钮 -->
    <div class="network-select-row">
      <div class="compact-select-wrap">
        <select id="selRoadNetwork" class="compact-select" aria-label="选择规划路网区域" v-model="selectedNetworkId">
          <option v-if="!networkUi.options.length" value="">{{ networkUi.loading ? '加载路网配置中...' : (networkUi.emptyTip || '暂无可选路网') }}</option>
          <option v-for="opt in networkUi.options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
        <svg class="select-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </div>
      <button type="button" id="btnManageNetworks" class="btn-network-manage-icon" title="路网数据集管理"
        @click="$emit('open-manage')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
          <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
          <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
        </svg>
        <span>路网</span>
      </button>
    </div>

    <!-- 3. 规划模式三段式分段控制器 -->
    <div class="paradigm-segmented-bar" role="tablist" aria-label="路径规划模式">
      <button type="button" role="tab" :aria-selected="ui.paradigm === '1_to_1'"
        class="paradigm-item" :class="{ active: ui.paradigm === '1_to_1' }" id="paradigm1to1"
        @click="$emit('select-paradigm', '1_to_1')">
        <span class="paradigm-main">1 对 1</span>
        <span class="sub-label">点对点</span>
      </button>
      <button type="button" role="tab" :aria-selected="ui.paradigm === '1_to_n'"
        class="paradigm-item" :class="{ active: ui.paradigm === '1_to_n' }" id="paradigm1toN"
        @click="$emit('select-paradigm', '1_to_n')">
        <span class="paradigm-main">1 对 N</span>
        <span class="sub-label">1起多终</span>
      </button>
      <button type="button" role="tab" :aria-selected="ui.paradigm === 'n_to_1'"
        class="paradigm-item" :class="{ active: ui.paradigm === 'n_to_1' }" id="paradigmNto1"
        @click="$emit('select-paradigm', 'n_to_1')">
        <span class="paradigm-main">N 对 1</span>
        <span class="sub-label">多起1终</span>
      </button>
    </div>

    <!-- 4. 一体化起终点轨道容器（单层表面 + 细发丝分隔，消除嵌套卡片） -->
    <div class="waypoints-direct-container" :class="{ 'has-both-legs': showSingleStart && showSingleEnd }">
      <!-- 起点选点行 (1:1 / 1:N) -->
      <div class="waypoint-click-row" id="groupSingleStart" title="在地图上点击选取起点"
        :class="{ 'has-coord': hasStart, 'is-picking': ui.pickingMode === 'start' }"
        :style="{ display: showSingleStart ? 'flex' : 'none' }"
        @click="$emit('toggle-pick', 'start')">
        <div class="waypoint-row-left">
          <span class="waypoint-badge start">起</span>
          <span class="waypoint-text" id="textStartCoord">{{ startText }}</span>
        </div>
        <button type="button" id="btnPickStart" class="btn-waypoint-pick"
          :class="{ active: ui.pickingMode === 'start' }" title="在地图上点选起点"
          @click.stop="$emit('toggle-pick', 'start')">{{ pickLabel('start') }}</button>
        <span id="labelSingleStart" style="display: none;">起点</span>
      </div>

      <!-- 终点选点行 (1:1 / N:1) -->
      <div class="waypoint-click-row" id="groupSingleEnd" title="在地图上点击选取终点"
        :class="{ 'has-coord': hasEnd, 'is-picking': ui.pickingMode === 'end' }"
        :style="{ display: showSingleEnd ? 'flex' : 'none' }"
        @click="$emit('toggle-pick', 'end')">
        <div class="waypoint-row-left">
          <span class="waypoint-badge end">终</span>
          <span class="waypoint-text" id="textEndCoord">{{ endText }}</span>
        </div>
        <button type="button" id="btnPickEnd" class="btn-waypoint-pick"
          :class="{ active: ui.pickingMode === 'end' }" title="在地图上点选终点"
          @click.stop="$emit('toggle-pick', 'end')">{{ pickLabel('end') }}</button>
        <span id="labelSingleEnd" style="display: none;">终点</span>
      </div>

      <!-- 集成底部微操作条：互换起终点 + 精确坐标输入 -->
      <div class="waypoint-toolbar-row">
        <button type="button" id="btnSwapWaypoints" class="btn-waypoint-tool" title="互换起点和终点"
          @click="$emit('swap-waypoints')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M7 4v16"></path>
            <path d="M3 8l4-4 4 4"></path>
            <path d="M17 20V4"></path>
            <path d="M13 16l4 4 4-4"></path>
          </svg>
          <span>互换起终点</span>
        </button>
        <button type="button" id="btnOpenCoordModal" class="btn-waypoint-tool" title="精确输入经纬度坐标"
          @click="coordModalOpen = true">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="8"></circle>
            <line x1="22" y1="12" x2="18" y2="12"></line>
            <line x1="6" y1="12" x2="2" y2="12"></line>
            <line x1="12" y1="6" x2="12" y2="2"></line>
            <line x1="12" y1="22" x2="12" y2="18"></line>
          </svg>
          <span>输入坐标</span>
        </button>
      </div>
    </div>

    <!-- 弹出式坐标精确输入浮层 -->
    <div id="coordInputModal" class="coord-input-modal" role="dialog" aria-label="输入起终点坐标"
      :style="{ display: coordModalOpen ? 'flex' : 'none' }">
      <div class="coord-modal-header">
        <span class="coord-modal-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9"></circle>
            <line x1="22" y1="12" x2="18" y2="12"></line>
            <line x1="6" y1="12" x2="2" y2="12"></line>
            <line x1="12" y1="6" x2="12" y2="2"></line>
            <line x1="12" y1="22" x2="12" y2="18"></line>
          </svg>
          <span>精确坐标输入</span>
        </span>
        <button type="button" id="btnCloseCoordModal" class="coord-modal-close" title="关闭" aria-label="关闭坐标输入窗口"
          @click="coordModalOpen = false">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="coord-modal-body">
        <div class="coord-input-group">
          <div class="coord-group-label">
            <span class="waypoint-badge start mini">起</span>
            <span>起点经纬度 (WGS84)</span>
          </div>
          <div class="coord-inputs-row">
            <input type="text" inputmode="decimal" id="startLng" class="compact-coord-input" placeholder="经度 Lng"
              :value="ui.coord.startLng" @input="$emit('coord-input', 'startLng', $event)">
            <span class="coord-split">,</span>
            <input type="text" inputmode="decimal" id="startLat" class="compact-coord-input" placeholder="纬度 Lat"
              :value="ui.coord.startLat" @input="$emit('coord-input', 'startLat', $event)">
          </div>
        </div>
        <div class="coord-input-group">
          <div class="coord-group-label">
            <span class="waypoint-badge end mini">终</span>
            <span>终点经纬度 (WGS84)</span>
          </div>
          <div class="coord-inputs-row">
            <input type="text" inputmode="decimal" id="endLng" class="compact-coord-input" placeholder="经度 Lng"
              :value="ui.coord.endLng" @input="$emit('coord-input', 'endLng', $event)">
            <span class="coord-split">,</span>
            <input type="text" inputmode="decimal" id="endLat" class="compact-coord-input" placeholder="纬度 Lat"
              :value="ui.coord.endLat" @input="$emit('coord-input', 'endLat', $event)">
          </div>
        </div>
      </div>
      <div class="coord-modal-footer">
        <button type="button" id="btnClearCoordInputs" class="btn-coord-clear" @click="$emit('clear-coords')">清空</button>
        <button type="button" id="btnConfirmCoordModal" class="btn-coord-confirm" @click="coordModalOpen = false">完成</button>
      </div>
    </div>

    <!-- 多起点管理容器 (N:1 显示，其余范式隐藏) -->
    <div class="form-group multi-points-section" id="groupMultiOrigins" :style="{ display: showMultiOrig ? 'flex' : 'none' }">
      <div class="form-label compact-label">
        <span class="multi-section-title">
          起点集合
          <span class="multi-section-sep" aria-hidden="true">·</span>
          <b id="origPointsCount" class="multi-count-num is-origin">{{ ui.origs.length }}</b> 个
        </span>
        <button type="button" id="btnClearOrigins" class="btn-multi-clear" @click="$emit('clear-origs')">清空</button>
      </div>
      <div class="multi-action-bar">
        <button type="button" id="btnContinuousPickOrigins" class="btn-multi-pick"
          :class="{ active: ui.continuousPicking === 'origins' }" @click="$emit('toggle-continuous', 'origins')">
          <span>{{ continuousLabel('origins') }}</span>
        </button>
      </div>
      <div class="multi-points-card" id="origPointsList">
        <div v-if="ui.origs.length === 0" class="empty-points-tip">暂未添加起点，点击上方按钮在地图连续选点</div>
        <div v-for="(pt, idx) in ui.origs" :key="pt.id" class="multi-point-row">
          <div class="multi-point-main">
            <span class="point-tag-badge" :style="{ background: pt.color }">S{{ idx + 1 }}</span>
            <span class="point-coords-text">{{ pt.lng.toFixed(5) }}, {{ pt.lat.toFixed(5) }}</span>
          </div>
          <button type="button" class="btn-del-point" aria-label="移除该起点" @click.stop="$emit('remove-orig', idx)">&times;</button>
        </div>
      </div>
    </div>

    <!-- 多终点管理容器 (1:N 显示，其余范式隐藏) -->
    <div class="form-group multi-points-section" id="groupMultiDestinations" :style="{ display: showMultiDest ? 'flex' : 'none' }">
      <div class="form-label compact-label">
        <span class="multi-section-title">
          终点集合
          <span class="multi-section-sep" aria-hidden="true">·</span>
          <b id="destPointsCount" class="multi-count-num is-dest">{{ ui.dests.length }}</b> 个
        </span>
        <button type="button" id="btnClearDests" class="btn-multi-clear" @click="$emit('clear-dests')">清空</button>
      </div>
      <div class="multi-action-bar">
        <button type="button" id="btnContinuousPickDests" class="btn-multi-pick"
          :class="{ active: ui.continuousPicking === 'dests' }" @click="$emit('toggle-continuous', 'dests')">
          <span>{{ continuousLabel('dests') }}</span>
        </button>
      </div>
      <div class="multi-points-card" id="destPointsList">
        <div v-if="ui.dests.length === 0" class="empty-points-tip">暂未添加终点，点击上方按钮在地图连续选点</div>
        <div v-for="(pt, idx) in ui.dests" :key="pt.id" class="multi-point-row">
          <div class="multi-point-main">
            <span class="point-tag-badge" :style="{ background: pt.color }">D{{ idx + 1 }}</span>
            <span class="point-coords-text">{{ pt.lng.toFixed(5) }}, {{ pt.lat.toFixed(5) }}</span>
          </div>
          <button type="button" class="btn-del-point" aria-label="移除该终点" @click.stop="$emit('remove-dest', idx)">&times;</button>
        </div>
      </div>
    </div>

    <!-- 5. 操作按钮行：唯一高权重主按钮 + 次级演进分析 + 轻量重置 -->
    <div class="route-panel-actions">
      <button type="button" id="btnPlanRoute" class="btn-primary-plan" :disabled="resultUi.planning" @click="$emit('plan')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <polygon points="6 4 20 12 6 20 6 4"></polygon>
        </svg>
        <span>{{ planLabel }}</span>
      </button>
      <button type="button" id="btnAnimateRoute" class="btn-secondary-animate" title="单路径 A* 堆拓展演进分析"
        :disabled="animUi.busy" @click="$emit('animate')">
        <span>{{ animUi.label }}</span>
      </button>
      <button type="button" id="btnResetRoute" class="btn-tertiary-reset" title="重置清空" aria-label="重置起终点与路径"
        @click="$emit('reset')">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
          <path d="M3 3v5h5"></path>
        </svg>
      </button>
    </div>

    <!-- 6. 路线显隐与规划结果模块 (点击“开始规划路径”后动态展开) -->
    <RouteResultPanel :ui="resultUi" :route-visible="routeVisible"
      @route-visible-change="$emit('route-visible-change', $event)"
      @open-nav="$emit('open-nav')"
      @focus-route="$emit('focus-route', $event)" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import RouteResultPanel from '@/components/maplibre/RouteResultPanel.vue'

defineProps({
  visible: { type: Boolean, default: false },
  ui: { type: Object, required: true },
  networkUi: { type: Object, required: true },
  resultUi: { type: Object, required: true },
  animUi: { type: Object, required: true },
  routeLevels: { type: Array, default: () => [] },
  hasStart: { type: Boolean, default: false },
  hasEnd: { type: Boolean, default: false },
  startText: { type: String, default: '' },
  endText: { type: String, default: '' },
  showSingleStart: { type: Boolean, default: true },
  showSingleEnd: { type: Boolean, default: true },
  showMultiOrig: { type: Boolean, default: false },
  showMultiDest: { type: Boolean, default: false },
  planLabel: { type: String, default: '开始规划路径' },
  routeVisible: { type: Boolean, default: true },
  pickLabel: { type: Function, required: true },
  continuousLabel: { type: Function, required: true }
})

defineEmits([
  'close', 'select-level', 'open-manage', 'select-paradigm', 'toggle-pick', 'swap-waypoints',
  'coord-input', 'clear-coords', 'toggle-continuous', 'clear-origs', 'clear-dests',
  'remove-orig', 'remove-dest', 'plan', 'animate', 'reset',
  'route-visible-change', 'open-nav', 'focus-route'
])

// 路网下拉仍走父页的可写 computed（写回即管理器 selectNetwork）
const selectedNetworkId = defineModel('selectedNetworkId', { type: String, default: '' })

// 坐标浮层是纯界面态，随面板一起下沉到组件
const coordModalOpen = ref(false)
</script>
