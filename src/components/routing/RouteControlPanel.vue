<template>
    <!-- 路径规划控制面板 -->
    <div class="route-panel">
      <!-- 顶部固定栏：面板标题与模式 Badge -->
      <div class="route-panel-header">
        <div class="panel-header">
          <span class="panel-title" title="二维底图上的高架/立交 Z 层立体拓扑算路">立体分层路径规划</span>
          <span class="mode-badge" :class="paradigmBadgeClass">{{ paradigmBadgeText }}</span>
        </div>
      </div>

      <!-- 主体滚动区 -->
      <div class="route-panel-body">
        <!-- 选择路网数据集 -->
        <div class="form-group">
          <div class="form-label">
            <span> 选择路网数据集</span>
            <button type="button" class="pick-btn btn-manage-badge" @click="emit('open-manage')">
              ⚙️ 路网管理
            </button>
          </div>
          <!-- 行政级别单选切换 (市级、区县、乡镇、街道、SHP) -->
          <div class="level-radio-group">
            <label class="level-radio-item" :class="{ active: selectedLevelFilter === 'city' }">
              <input type="radio" name="levelFilter" value="city" v-model="selectedLevelFilter"
                @change="emit('level-change')" />
              <span class="radio-dot"></span>
              <span class="radio-text">市级</span>
            </label>
            <label class="level-radio-item" :class="{ active: selectedLevelFilter === 'county' }">
              <input type="radio" name="levelFilter" value="county" v-model="selectedLevelFilter"
                @change="emit('level-change')" />
              <span class="radio-dot"></span>
              <span class="radio-text">区县</span>
            </label>
            <label class="level-radio-item" :class="{ active: selectedLevelFilter === 'town' }">
              <input type="radio" name="levelFilter" value="town" v-model="selectedLevelFilter"
                @change="emit('level-change')" />
              <span class="radio-dot"></span>
              <span class="radio-text">乡镇</span>
            </label>
            <label class="level-radio-item" :class="{ active: selectedLevelFilter === 'village' }">
              <input type="radio" name="levelFilter" value="village" v-model="selectedLevelFilter"
                @change="emit('level-change')" />
              <span class="radio-dot"></span>
              <span class="radio-text">街道</span>
            </label>
            <label class="level-radio-item" :class="{ active: selectedLevelFilter === 'shp' }">
              <input type="radio" name="levelFilter" value="shp" v-model="selectedLevelFilter"
                @change="emit('level-change')" />
              <span class="radio-dot"></span>
              <span class="radio-text">SHP</span>
            </label>
          </div>

          <select v-model="selectedNetworkId" class="coord-input full-width-select" @change="emit('network-change')">
            <option v-if="networksLoading" value="">加载路网配置中...</option>
            <option v-else-if="filteredNetworksList.length === 0" value="">
              {{ selectedLevelFilter === 'shp' ? '当前暂无自定义 SHP 路网配置，请在“路网管理”中上传添加' : '当前级别暂无 3D 立体路网配置' }}
            </option>
            <option v-for="net in filteredNetworksList" :key="net.id" :value="net.id">
              {{ net.name }}
            </option>
          </select>
        </div>

        <!-- 寻路范式单选切换 (1:1 / 1:N / N:1) -->
        <div class="form-group">
          <div class="form-label">
            <span> 规划范式</span>
          </div>
          <div class="paradigm-selector-group">
            <div class="paradigm-item" :class="{ active: currentParadigm === '1_to_1' }"
              @click="emit('switch-paradigm', '1_to_1')">
              <span>1 对 1</span>
              <span style="font-size: 10px; opacity: 0.8;">(点对点)</span>
            </div>
            <div class="paradigm-item" :class="{ active: currentParadigm === '1_to_n' }"
              @click="emit('switch-paradigm', '1_to_n')">
              <span>1 对 N</span>
              <span style="font-size: 10px; opacity: 0.8;">(1起多终)</span>
            </div>
            <div class="paradigm-item" :class="{ active: currentParadigm === 'n_to_1' }"
              @click="emit('switch-paradigm', 'n_to_1')">
              <span>N 对 1</span>
              <span style="font-size: 10px; opacity: 0.8;">(多起1终)</span>
            </div>
          </div>
        </div>

        <!-- 单起点坐标输入与选点 (1:1 与 1:N 显示) -->
        <div class="form-group" v-if="currentParadigm === '1_to_1' || currentParadigm === '1_to_n'">
          <div class="form-label">
            <span>📍 起点 (经度, 纬度)</span>
            <button type="button" class="pick-btn btn-manage-badge" :class="{ active: pickingMode === 'start' }"
              @click="emit('toggle-pick', 'start')">
              {{ pickingMode === 'start' ? '📍 正在选点...' : ' 地图选点' }}
            </button>
          </div>
          <div class="coord-row">
            <div class="coord-field">
              <span class="coord-tag">经度</span>
              <input type="text" inputmode="decimal" v-model.number="startLng" class="coord-input"
                placeholder="例: 104.114" @change="emit('update-markers')" />
            </div>
            <div class="coord-field">
              <span class="coord-tag">纬度</span>
              <input type="text" inputmode="decimal" v-model.number="startLat" class="coord-input"
                placeholder="例: 30.632" @change="emit('update-markers')" />
            </div>
          </div>
        </div>

        <!-- 多起点管理容器 (N:1 显示) -->
        <div class="form-group" v-if="currentParadigm === 'n_to_1'">
          <div class="form-label">
            <span>📍 起点集合 (已选 <b style="color:#10b981;">{{ multiOrigPoints.length }}</b> 个)</span>
          </div>
          <div class="multi-action-bar">
            <button type="button" class="btn-multi-pick" :class="{ active: isContinuousPicking === 'origins' }"
              @click="emit('toggle-continuous', 'origins')">
              <span>{{ isContinuousPicking === 'origins' ? '⏹️ 点击地图选点 (点击完成)' : '➕ 在地图上连续选起点' }}</span>
            </button>
            <button type="button" class="btn-multi-clear" @click="emit('clear-origins')">清空</button>
          </div>
          <div class="multi-points-card">
            <div v-if="multiOrigPoints.length === 0"
              style="color: #64877c; font-size: 11px; text-align: center; padding: 10px 0;">
              暂未添加起点，请点击上方按钮在地图选点
            </div>
            <div v-else v-for="(pt, idx) in multiOrigPoints" :key="pt.id" class="multi-point-row">
              <div style="display: flex; align-items: center; gap: 6px;">
                <span class="point-tag-badge" :style="{ background: pt.color }">S{{ idx + 1 }}</span>
                <span class="point-coords-text">{{ pt.lng.toFixed(4) }}, {{ pt.lat.toFixed(4) }}</span>
              </div>
              <button type="button" class="btn-del-point" @click="emit('remove-origin', idx)" title="删除此起点">&times;</button>
            </div>
          </div>
        </div>

        <!-- 单终点坐标输入与选点 (1:1 与 N:1 显示) -->
        <div class="form-group" v-if="currentParadigm === '1_to_1' || currentParadigm === 'n_to_1'">
          <div class="form-label">
            <span>🏁 终点 (经度, 纬度)</span>
            <button type="button" class="pick-btn btn-manage-badge" :class="{ active: pickingMode === 'end' }"
              @click="emit('toggle-pick', 'end')">
              {{ pickingMode === 'end' ? '🏁 正在选点...' : ' 地图选点' }}
            </button>
          </div>
          <div class="coord-row">
            <div class="coord-field">
              <span class="coord-tag">经度</span>
              <input type="text" inputmode="decimal" v-model.number="endLng" class="coord-input"
                placeholder="例: 104.120" @change="emit('update-markers')" />
            </div>
            <div class="coord-field">
              <span class="coord-tag">纬度</span>
              <input type="text" inputmode="decimal" v-model.number="endLat" class="coord-input" placeholder="例: 30.638"
                @change="emit('update-markers')" />
            </div>
          </div>
        </div>

        <!-- 多终点管理容器 (1:N 显示) -->
        <div class="form-group" v-if="currentParadigm === '1_to_n'">
          <div class="form-label">
            <span>🏁 终点集合 (已选 <b style="color:#5ece90;">{{ multiDestPoints.length }}</b> 个)</span>
          </div>
          <div class="multi-action-bar">
            <button type="button" class="btn-multi-pick" :class="{ active: isContinuousPicking === 'dests' }"
              @click="emit('toggle-continuous', 'dests')">
              <span>{{ isContinuousPicking === 'dests' ? '⏹️ 点击地图选点 (点击完成)' : '➕ 在地图上连续选终点' }}</span>
            </button>
            <button type="button" class="btn-multi-clear" @click="emit('clear-dests')">清空</button>
          </div>
          <div class="multi-points-card">
            <div v-if="multiDestPoints.length === 0"
              style="color: #64877c; font-size: 11px; text-align: center; padding: 10px 0;">
              暂未添加终点，请点击上方按钮在地图选点
            </div>
            <div v-else v-for="(pt, idx) in multiDestPoints" :key="pt.id" class="multi-point-row">
              <div style="display: flex; align-items: center; gap: 6px;">
                <span class="point-tag-badge" :style="{ background: pt.color }">D{{ idx + 1 }}</span>
                <span class="point-coords-text">{{ pt.lng.toFixed(4) }}, {{ pt.lat.toFixed(4) }}</span>
              </div>
              <button type="button" class="btn-del-point" @click="emit('remove-dest', idx)" title="删除此终点">&times;</button>
            </div>
          </div>
        </div>

        <label class="option-row">
          <input type="checkbox" v-model="chkShowRoute" @change="emit('toggle-route-visibility')" />
          <span> 显示规划路径</span>
        </label>

        <label class="option-row">
          <input type="checkbox" v-model="chkShowBaseMap" @change="emit('toggle-base-map')" />
          <span>显示天地图底图</span>
        </label>

        <label class="option-row">
          <input type="checkbox" v-model="chkShowRoads" @change="emit('toggle-road-layer')" />
          <span> 显示数据源 (WMTS 瓦片)</span>
        </label>

        <!-- 结果反馈区域（已抽到 components/routing/RouteResultPanel.vue） -->
        <RouteResultPanel
          :visible="showResultCard"
          :status-text="resStatus"
          :status-color="resStatusColor"
          :paradigm="currentParadigm"
          :distance-text="resDistance"
          :nodes-text="resNodes"
          :multi-count="resMultiCount"
          :multi-extremes="resMultiExtremes"
          :route-items="multiRouteListItems"
          :selected-route-idx="selectedRouteIdx"
          :has-route="!!currentRouteData"
          @focus-route="emit('focus-route', $event)"
          @open-nav-guide="emit('open-nav-guide')"
        />
      </div>

      <!-- 底部固定操作区：规划与重置按钮常驻可见 -->
      <div class="route-panel-footer">
        <div class="action-row" style="margin-bottom: 8px;">
          <button type="button" class="btn-animate-action"
            :disabled="currentParadigm !== '1_to_1' || isPlanning || isAnalyzing"
            :title="currentParadigm !== '1_to_1' ? '1对N和N对1模式暂不支持路径演进分析 (仅支持1对1单路径模式)' : ' 分析1对1路径演进过程'"
            @click="emit('analyze')">
            {{ isAnalyzing ? '⏳ 分析计算中...' : ' 分析路径' }}
          </button>
        </div>
        <div class="action-row">
          <button type="button" class="btn-submit" :disabled="isPlanning || isAnalyzing" @click="emit('plan')">
            {{ isPlanning ? '计算中...' : '开始规划路径' }}
          </button>
          <button type="button" class="btn-reset" @click="emit('reset')">
            重置
          </button>
        </div>
        <button
          type="button"
          class="btn-cross-compare"
          title="将当前起终点带入 pgRouting 道路算路页进行对比"
          @click="emit('compare-pgrouting')"
        >
          带入 pgRouting 对比
        </button>
      </div>
    </div>
</template>

<script setup>
import RouteResultPanel from '@/components/routing/RouteResultPanel.vue'

// —— 双向绑定（父页 v-model:xxx 承接原有 ref）——
const selectedLevelFilter = defineModel('selectedLevelFilter', { type: String, default: 'city' })
const selectedNetworkId = defineModel('selectedNetworkId', { type: [String, Number], default: '' })
const startLng = defineModel('startLng', { type: [Number, String], default: '' })
const startLat = defineModel('startLat', { type: [Number, String], default: '' })
const endLng = defineModel('endLng', { type: [Number, String], default: '' })
const endLat = defineModel('endLat', { type: [Number, String], default: '' })
const chkShowRoute = defineModel('chkShowRoute', { type: Boolean, default: true })
const chkShowBaseMap = defineModel('chkShowBaseMap', { type: Boolean, default: true })
const chkShowRoads = defineModel('chkShowRoads', { type: Boolean, default: true })

const props = defineProps({
  // 面板头部
  paradigmBadgeText: { type: String, default: '' },
  paradigmBadgeClass: { type: String, default: '' },
  currentParadigm: { type: String, default: '1_to_1' },
  // 路网下拉
  networksLoading: { type: Boolean, default: false },
  filteredNetworksList: { type: Array, default: () => [] },
  // 选点状态
  pickingMode: { type: String, default: null },
  isContinuousPicking: { type: [String, Boolean], default: false },
  multiOrigPoints: { type: Array, default: () => [] },
  multiDestPoints: { type: Array, default: () => [] },
  // 按钮状态
  isPlanning: { type: Boolean, default: false },
  isAnalyzing: { type: Boolean, default: false },
  // 结果区（透传给 RouteResultPanel）
  showResultCard: { type: Boolean, default: false },
  resStatus: { type: String, default: '' },
  resStatusColor: { type: String, default: '#5ece90' },
  resDistance: { type: String, default: '' },
  resNodes: { type: String, default: '' },
  resMultiCount: { type: String, default: '' },
  resMultiExtremes: { type: String, default: '' },
  multiRouteListItems: { type: Array, default: () => [] },
  selectedRouteIdx: { type: Number, default: null },
  currentRouteData: { type: Object, default: null }
})

const emit = defineEmits([
  'open-manage', 'level-change', 'network-change', 'switch-paradigm',
  'toggle-pick', 'update-markers', 'toggle-continuous',
  'clear-origins', 'remove-origin', 'clear-dests', 'remove-dest',
  'toggle-route-visibility', 'toggle-base-map', 'toggle-road-layer',
  'plan', 'reset', 'analyze', 'focus-route', 'open-nav-guide', 'compare-pgrouting'
])
</script>

<style scoped>
/* 路径规划浮动控制面板 */
.route-panel {
  position: absolute;
  top: 62px;
  bottom: 16px;
  right: 16px;
  z-index: 1000;
  width: 350px;
  max-height: calc(100vh - 78px);
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.94) 0%, rgba(6, 22, 26, 0.97) 100%);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(94, 206, 144, 0.22);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  padding: 0;
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  box-shadow: 0 20px 44px rgba(0, 10, 9, 0.66), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  overflow: hidden;
}

.route-panel-header {
  padding: 14px 16px 12px 16px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
  background: rgba(4, 18, 17, 0.78);
  flex-shrink: 0;
}

.route-panel-header .panel-header {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.route-panel-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.route-panel-body::-webkit-scrollbar {
  width: 5px;
}

.route-panel-body::-webkit-scrollbar-track {
  background: rgba(4, 18, 17, 0.45);
}

.route-panel-body::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.28);
  border-radius: 10px;
}

.route-panel-body::-webkit-scrollbar-thumb:hover {
  background: rgba(94, 206, 144, 0.52);
}

.route-panel-footer {
  padding: 10px 16px 12px 16px;
  border-top: 1px solid rgba(94, 206, 144, 0.14);
  background: rgba(4, 18, 17, 0.86);
  flex-shrink: 0;
  box-shadow: 0 -8px 20px rgba(0, 10, 9, 0.42);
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

.mode-badge {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 9999px;
  font-weight: 600;
  letter-spacing: 0.3px;
  transition: all 0.25s ease;
}

.mode-badge.badge-3d {
  color: #5ece90;
  background: rgba(94, 206, 144, 0.14);
  border: 1px solid rgba(94, 206, 144, 0.36);
}

.mode-badge.badge-1ton {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.38);
}

.mode-badge.badge-nto1 {
  color: #34d399;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(16, 185, 129, 0.38);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 14px;
  font-weight: 700;
  color: #edf7f3;
  display: flex;
  align-items: center;
  gap: 6px;
}

.form-group {
  margin-bottom: 4px;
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

/* 寻路范式切换 (1:1 / 1:N / N:1) */
.paradigm-selector-group {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 6px;
  background: rgba(4, 18, 17, 0.78);
  padding: 4px;
  border-radius: 10px;
  border: 1px solid rgba(94, 206, 144, 0.18);
  margin: 4px 0 6px 0;
}

.paradigm-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6px 4px;
  font-size: 11.5px;
  color: #90afa5;
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  font-weight: 500;
  border: 1px solid transparent;
  user-select: none;
  text-align: center;
}

.paradigm-item:hover {
  color: #edf7f3;
  background: rgba(94, 206, 144, 0.1);
}

.paradigm-item.active {
  color: #edf7f3;
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.9) 0%, rgba(0, 102, 76, 0.76) 100%);
  border-color: rgba(94, 206, 144, 0.48);
  font-weight: 700;
  box-shadow: 0 4px 12px rgba(0, 10, 9, 0.28);
}

/* 多点动态列表卡片 */
.multi-points-card {
  background: rgba(4, 18, 17, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.16);
  border-radius: 8px;
  padding: 6px 8px;
  margin-top: 6px;
  max-height: 120px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.multi-points-card::-webkit-scrollbar {
  width: 4px;
}

.multi-points-card::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.26);
  border-radius: 6px;
}

.multi-point-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(11, 35, 33, 0.74);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11.5px;
  border: 1px solid rgba(94, 206, 144, 0.14);
}

.point-tag-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
  color: #ffffff;
  min-width: 24px;
}

.point-coords-text {
  color: #bed5cd;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
}

.btn-del-point {
  background: none;
  border: none;
  color: #f87171;
  cursor: pointer;
  font-size: 14px;
  padding: 1px 4px;
  border-radius: 4px;
  transition: background 0.15s ease, color 0.15s ease;
  line-height: 1;
}

.btn-del-point:hover {
  background: rgba(239, 68, 68, 0.22);
  color: #fecaca;
}

.multi-action-bar {
  display: flex;
  gap: 6px;
  margin-top: 4px;
}

.btn-multi-pick {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 8px;
  font-size: 11.5px;
  font-weight: 600;
  background: rgba(94, 206, 144, 0.12);
  border: 1px solid rgba(94, 206, 144, 0.34);
  border-radius: 6px;
  color: #5ece90;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.btn-multi-pick:hover {
  background: rgba(94, 206, 144, 0.2);
  border-color: rgba(94, 206, 144, 0.5);
  color: #edf7f3;
}

.btn-multi-pick.active {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  color: #031712;
  border-color: #74dda2;
  font-weight: 700;
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.45);
  animation: pulsePicking 1.5s infinite;
}

@keyframes pulsePicking {
  0%,
  100% {
    box-shadow: 0 0 10px rgba(94, 206, 144, 0.45);
  }

  50% {
    box-shadow: 0 0 18px rgba(94, 206, 144, 0.78);
  }
}

.btn-multi-clear {
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #f87171;
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.btn-multi-clear:hover {
  background: rgba(239, 68, 68, 0.26);
  color: #fee2e2;
}

.coord-row {
  display: flex;
  gap: 8px;
  align-items: center;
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

.coord-input {
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  padding: 6px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.coord-input::placeholder {
  color: #64877c;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
}

.full-width-select {
  width: 100%;
  cursor: pointer;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

/* 行政级别单选圆点样式 */
.level-radio-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 8px 0;
  padding: 5px 7px;
  background: rgba(4, 18, 17, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.16);
  border-radius: 7px;
}

.level-radio-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: #90afa5;
  transition: color 0.2s ease;
}

.level-radio-item:hover {
  color: #edf7f3;
}

.level-radio-item.active {
  color: #5ece90;
  font-weight: 600;
}

.level-radio-item input[type="radio"] {
  display: none;
}

.radio-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1.5px solid rgba(94, 206, 144, 0.35);
  background: rgba(4, 18, 17, 0.88);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
  flex-shrink: 0;
}

.level-radio-item:hover .radio-dot {
  border-color: rgba(94, 206, 144, 0.7);
}

.level-radio-item.active .radio-dot {
  border-color: #5ece90;
  background: rgba(94, 206, 144, 0.16);
  box-shadow: 0 0 8px rgba(94, 206, 144, 0.45);
}

.level-radio-item.active .radio-dot::after {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #5ece90;
}

.full-width-input {
  width: 100%;
}

select.coord-input option {
  background-color: #061817;
  color: #edf7f3;
}

.pick-btn {
  background: rgba(94, 206, 144, 0.12);
  border: 1px solid rgba(94, 206, 144, 0.34);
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
  border-color: rgba(94, 206, 144, 0.52);
  color: #edf7f3;
}

.pick-btn.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.92) 0%, rgba(0, 102, 76, 0.78) 100%);
  color: #edf7f3;
  border-color: rgba(94, 206, 144, 0.65);
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.32);
}

.btn-manage-badge {
  padding: 2px 10px;
  background: rgba(94, 206, 144, 0.14);
  color: #5ece90;
  border-color: rgba(94, 206, 144, 0.34);
}

.btn-upload-shp-badge {
  padding: 2px 10px;
  background: rgba(16, 185, 129, 0.16);
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.42);
}

.btn-upload-shp-badge:hover {
  background: rgba(16, 185, 129, 0.3);
  border-color: #5ece90;
  color: #edf7f3;
}

.option-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0;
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
  margin-top: 0;
}

.btn-animate-action {
  width: 100%;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.38);
  color: #fbbf24;
  font-weight: 600;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s ease;
}

.btn-animate-action:hover:not(:disabled) {
  background: rgba(245, 158, 11, 0.24);
  border-color: rgba(251, 191, 36, 0.65);
  color: #fef3c7;
  transform: translateY(-1px);
}

.btn-animate-action:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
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

.btn-submit:hover:not(:disabled) {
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

.pick-btn:focus-visible,
.btn-multi-pick:focus-visible,
.btn-multi-clear:focus-visible,
.btn-animate-action:focus-visible,
.btn-submit:focus-visible,
.btn-reset:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .btn-multi-pick.active {
    animation: none;
  }
}
</style>
