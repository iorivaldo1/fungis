<template>
  <!-- 从 AStar3DRoute.vue 抽出的路径规划结果卡片：纯展示，聚焦路线/打开导航指引外抛 -->
  <div class="result-card" :class="{ show: visible }">
    <div class="result-item">
      <span class="result-key">计算状态:</span>
      <span class="result-val" :style="{ color: statusColor }">{{ statusText }}</span>
    </div>

    <!-- 单路线结果项 (1:1) -->
    <template v-if="paradigm === '1_to_1'">
      <div class="result-item">
        <span class="result-key">全线总里程:</span>
        <span class="result-val">{{ distanceText }}</span>
      </div>
      <div class="result-item">
        <span class="result-key">拓扑匹配节点:</span>
        <span class="result-val">{{ nodesText }}</span>
      </div>
    </template>

    <!-- 多路线汇总与列表 (1:N 与 N:1) -->
    <div v-else style="border-top: 1px dashed rgba(255,255,255,0.15); margin-top: 8px; padding-top: 8px;">
      <div class="result-item">
        <span class="result-key">已规划路线数:</span>
        <span class="result-val" style="color: #38bdf8;">{{ multiCount }}</span>
      </div>
      <div class="result-item">
        <span class="result-key">最优 / 最远路线:</span>
        <span class="result-val" style="color: #10b981;">{{ multiExtremes }}</span>
      </div>
      <div style="margin-top: 6px; font-size: 11px; color: #94a3b8;">
        路线列表 (点击居中聚焦高亮):
      </div>
      <div class="multi-route-card-list">
        <div v-for="rt in routeItems" :key="rt.id" class="multi-route-card-item"
          :class="{ selected: selectedRouteIdx === rt.id }" @click="emit('focus-route', rt.id)">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="point-tag-badge" :style="{ background: rt.color }">{{ rt.label }}</span>
            <span style="color: #e2e8f0; font-weight: 600;">路线 {{ rt.id + 1 }}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="color: #38bdf8; font-weight: 700; font-family: monospace;">{{ rt.distKm }} km</span>
            <span style="font-size: 10px; color: #94a3b8;">({{ rt.nodeCount }}节点)</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 查看详细导航指引按钮入口 -->
    <div class="result-action-row" v-if="hasRoute" style="margin-top: 10px;">
      <button type="button" class="btn-nav-guide" @click="emit('open-nav-guide')">
        <span> 查看详细导航指引</span>
        <span class="nav-guide-arrow">➔</span>
      </button>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  // 父页 showResultCard（控制 .show 显隐，保持原 display:none 语义）
  visible: { type: Boolean, default: false },
  // 父页 resStatus / resStatusColor
  statusText: { type: String, default: '未运行' },
  statusColor: { type: String, default: '#38bdf8' },
  // 父页 currentParadigm：1_to_1 显示单路线结果，其余显示多路线汇总
  paradigm: { type: String, default: '1_to_1' },
  // 父页 resDistance / resNodes
  distanceText: { type: String, default: '-- km' },
  nodesText: { type: String, default: '-- -> --' },
  // 父页 resMultiCount / resMultiExtremes / multiRouteListItems / selectedRouteIdx
  multiCount: { type: String, default: '0 条' },
  multiExtremes: { type: String, default: '-- / --' },
  routeItems: { type: Array, default: () => [] },
  selectedRouteIdx: { type: Number, default: null },
  // 父页是否已有 currentRouteData（决定导航指引入口按钮）
  hasRoute: { type: Boolean, default: false }
})

const emit = defineEmits(['focus-route', 'open-nav-guide'])
</script>

<style scoped>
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

/* 多路线结果卡片列表 */
.multi-route-card-list {
  margin-top: 6px;
  max-height: 180px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.multi-route-card-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 6px;
  cursor: pointer;
  font-size: 11px;
  transition: all 0.18s ease;
}

.multi-route-card-item:hover {
  background: rgba(56, 189, 248, 0.15);
  border-color: rgba(56, 189, 248, 0.4);
  transform: translateX(2px);
}

.multi-route-card-item.selected {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.22);
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.35);
}

/* 结果展示卡片 */
.result-card {
  margin-top: 6px;
  background: rgba(30, 41, 59, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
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
  color: #94a3b8;
}

.result-val {
  color: #38bdf8;
  font-weight: 700;
  font-family: 'Courier New', Courier, monospace;
}

.btn-nav-guide {
  width: 100%;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.25), rgba(99, 102, 241, 0.25));
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #38bdf8;
  padding: 8px 12px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 12.5px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition: all 0.25s ease;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.btn-nav-guide:hover {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.4), rgba(99, 102, 241, 0.4));
  border-color: #38bdf8;
  color: #ffffff;
  transform: translateY(-1px);
  box-shadow: 0 0 15px rgba(56, 189, 248, 0.4);
}
</style>
