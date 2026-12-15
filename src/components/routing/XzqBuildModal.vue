<template>
    <!-- 行政区划相交新建路网 Modal 弹窗 -->
    <div v-if="visible" class="modal-overlay" @mousedown="mousedownGuard"
      @click="overlayClick(() => emit('close'), $event)">
      <div class="modal-content">
        <div class="modal-header">
          <span class="modal-title">🏛️ 行政区划相交新建路网 (3D 立体分层)</span>
          <span class="modal-close" @click="emit('close')">&times;</span>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label class="form-label"> 选择行政区划级别</label>
            <div class="xzq-level-container">
              <button v-for="lvl in xzqLevels" :key="lvl.key" type="button" class="pick-btn xzq-lvl-btn"
                :class="{ active: currentLevel === lvl.key }" @click="emit('switch-level', lvl.key)">
                {{ lvl.name }}
              </button>
              <div v-if="xzqLevels.length === 0" class="loading-hint">⏳ 加载级别中...</div>
            </div>
            <div v-if="currentLevelExistingCount > 0" class="existing-filter-tip">
              🛡️ 已自动过滤当前级别已在数据库中建图的 {{ currentLevelExistingCount }} 个行政区，防止重复建图
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">🔍 搜索或选择要素</label>
            <input type="text" v-model="xzqSearchKeyword" class="coord-input full-width-input"
              placeholder="输入关键字快速多列模糊匹配过滤..." />
            <div class="xzq-list-wrapper" @scroll="emit('scroll', $event)">
              <div v-if="xzqListLoading" class="loading-state">⏳ 正在加载行政区划列表中...</div>
              <template v-else-if="xzqList.length > 0">
                <table class="xzq-table">
                  <thead>
                    <tr>
                      <th v-for="f in xzqFields" :key="f">{{ f }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in xzqList" :key="item.id"
                      :class="{ selected: selectedXzqItem && selectedXzqItem.id === item.id }"
                      @click="emit('select-item', item)">
                      <td v-for="f in xzqFields" :key="f">
                        {{ (item.fields && item.fields[f]) || item[f] || item.name || item.id || '-' }}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div v-if="isXzqLoadingMore" class="scroll-more-hint">
                  ⏳ 正在加载下 100 条...
                </div>
                <div v-else-if="xzqHasMore" class="scroll-more-hint">
                  ⬇️ 已展示 {{ xzqList.length }} / {{ xzqTotal }} 条，向下滚动自动加载下 100 条...
                </div>
                <div v-else-if="xzqList.length > 0" class="scroll-more-hint end-hint">
                  ✓ 已加载全部 {{ xzqList.length }} 条要素
                </div>
              </template>
              <div v-else class="empty-state">未检索到匹配的行政区划要素（可能已全部建图）</div>
            </div>
            <div v-if="selectedXzqItem" class="selected-summary-bar">
              <span class="summary-label">📌 选中完整名称：</span>
              <span class="summary-value">{{ getXzqItemFullName(selectedXzqItem) }}</span>
            </div>
          </div>

          <!-- 市级/行政区 3D 路网实时百分比构建进度卡片 -->
          <div v-if="isXzqBuilding" class="xzq-progress-card"
            :class="{ 'card-success': isBuildFinishedSuccess, 'card-failed': isBuildFailed }">
            <div class="progress-card-top">
              <div class="progress-task-title">
                <span v-if="isBuildFinishedSuccess" class="success-icon">🎉</span>
                <span v-else-if="isBuildFailed" class="fail-icon">❌</span>
                <span v-else class="pulse-dot"></span>
                <span>{{ isBuildFinishedSuccess ? '路网构建成功！' : (isBuildFailed ? '路网构建中断' : '正在构建【' + xzqBuildTargetName +
                  '】') }}</span>
              </div>
              <div class="progress-timer-pill">
                ⏱️ {{ isBuildFinishedSuccess ? '总耗时' : '已耗时' }}: <strong>{{ xzqBuildElapsedSec }}</strong>s
              </div>
            </div>

            <!-- 百分比大数字与阶段标题 -->
            <div class="progress-info-row">
              <div class="stage-col">
                <div class="stage-tag" :class="{ 'tag-success': isBuildFinishedSuccess, 'tag-fail': isBuildFailed }">
                  {{ isBuildFinishedSuccess ? '全部就绪' : (isBuildFailed ? '计算中断' : '步骤 ' + xzqBuildCurrentStep + ' / 6')
                  }}
                </div>
                <div class="stage-title-text">{{ xzqBuildStageTitle }}</div>
              </div>
              <div class="percent-num-col">
                <span class="percent-num"
                  :class="{ 'num-success': isBuildFinishedSuccess, 'num-fail': isBuildFailed }">{{
                    xzqBuildPercent }}</span>
                <span class="percent-symbol">%</span>
              </div>
            </div>

            <!-- 动态流光进度条 -->
            <div class="progress-track">
              <div class="progress-fill" :class="{ 'fill-success': isBuildFinishedSuccess, 'fill-fail': isBuildFailed }"
                :style="{ width: xzqBuildPercent + '%' }">
                <div v-if="!isBuildFinishedSuccess && !isBuildFailed" class="progress-shimmer"></div>
              </div>
            </div>

            <!-- 详细提示文字 -->
            <div class="progress-detail-row">
              <span class="detail-icon">{{ isBuildFinishedSuccess ? '✅' : (isBuildFailed ? '⚠️' : '') }}</span>
              <span class="detail-text">{{ xzqBuildStageDetail }}</span>
            </div>

            <!-- 6大阶段步骤时间轴 -->
            <div class="progress-stepper">
              <div v-for="(step, idx) in xzqBuildSteps" :key="step.key" class="step-item" :class="{
                completed: xzqBuildCurrentStep > idx + 1 || xzqBuildPercent === 100,
                active: xzqBuildCurrentStep === idx + 1 && xzqBuildPercent < 100 && !isBuildFailed,
                failed: isBuildFailed && xzqBuildCurrentStep === idx + 1,
                pending: xzqBuildCurrentStep < idx + 1 && xzqBuildPercent < 100
              }">
                <div class="step-circle">
                  <span v-if="xzqBuildCurrentStep > idx + 1 || xzqBuildPercent === 100">✓</span>
                  <span v-else-if="isBuildFailed && xzqBuildCurrentStep === idx + 1">✕</span>
                  <span v-else-if="xzqBuildCurrentStep === idx + 1" class="step-spinner"></span>
                  <span v-else>{{ idx + 1 }}</span>
                </div>
                <div class="step-name">{{ step.name }}</div>
              </div>
            </div>

            <!-- 构建成功后的操作引导区 -->
            <div v-if="isBuildFinishedSuccess" class="build-success-action-bar">
              <div class="countdown-hint">
                ✨ 将在 <strong>{{ buildSuccessCountdown }}</strong> 秒后自动载入并居中路网...
              </div>
              <button type="button" class="btn-enter-network" @click="emit('enter-network')">
                立即进入路网
              </button>
            </div>

            <!-- 构建失败后的重试按钮 -->
            <div v-if="isBuildFailed" class="build-failed-action-bar">
              <button type="button" class="btn-retry-build" @click="emit('retry')">
                重新尝试构建
              </button>
            </div>
          </div>

          <div v-if="xzqMsg.show && !isXzqBuilding" class="upload-msg" :style="{ color: xzqMsg.color }">
            {{ xzqMsg.text }}
          </div>
        </div>
        <div class="modal-footer">
          <button v-if="!isBuildFinishedSuccess" type="button" class="btn-submit" :disabled="isXzqBuilding"
            @click="emit('submit')">
            {{ isXzqBuilding ? '⏳ 拓扑构建中 (' + xzqBuildPercent + '%)...' : ' 开始相交构建路网' }}
          </button>
          <button v-else type="button" class="btn-submit btn-success-done" @click="emit('enter-network')">
            ✓ 完成并进入路网 ({{ buildSuccessCountdown }}s)
          </button>
        </div>
      </div>
    </div>

</template>

<script setup>
const visible = defineModel('visible', { type: Boolean, default: false })
const xzqSearchKeyword = defineModel('xzqSearchKeyword', { type: String, default: '' })

defineProps({
  // 父页遮罩交互函数（与其它 Modal 共用同一套实现）
  overlayClick: { type: Function, required: true },
  mousedownGuard: { type: Function, default: null },
  // 行政区划级别与列表数据
  xzqLevels: { type: Array, default: () => [] },
  currentLevel: { type: String, default: '' },
  currentLevelExistingCount: { type: Number, default: 0 },
  xzqFields: { type: Array, default: () => [] },
  xzqList: { type: Array, default: () => [] },
  xzqListLoading: { type: Boolean, default: false },
  isXzqLoadingMore: { type: Boolean, default: false },
  xzqHasMore: { type: Boolean, default: false },
  xzqTotal: { type: Number, default: 0 },
  selectedXzqItem: { type: Object, default: null },
  xzqMsg: { type: Object, default: () => ({}) },
  getXzqItemFullName: { type: Function, required: true },
  // 拓扑构建进度
  isXzqBuilding: { type: Boolean, default: false },
  isBuildFinishedSuccess: { type: Boolean, default: false },
  isBuildFailed: { type: Boolean, default: false },
  xzqBuildTargetName: { type: String, default: '' },
  xzqBuildElapsedSec: { type: Number, default: 0 },
  xzqBuildCurrentStep: { type: Number, default: 0 },
  xzqBuildStageTitle: { type: String, default: '' },
  xzqBuildStageDetail: { type: String, default: '' },
  xzqBuildPercent: { type: Number, default: 0 },
  xzqBuildSteps: { type: Array, default: () => [] },
  buildSuccessCountdown: { type: Number, default: 0 }
})

const emit = defineEmits(['close', 'switch-level', 'select-item', 'scroll', 'submit', 'enter-network', 'retry'])
</script>

<style scoped>
/* 共用控件与 Modal 外壳副本 */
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

.coord-input {
  background: rgba(4, 18, 17, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  padding: 7px 10px;
  color: #edf7f3;
  font-size: 12px;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.coord-input::placeholder {
  color: #64877c;
}

.coord-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.22);
}

.full-width-input,
.full-width-select {
  width: 100%;
}

.pick-btn {
  background: rgba(94, 206, 144, 0.12);
  border: 1px solid rgba(94, 206, 144, 0.34);
  color: #5ece90;
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  display: inline-flex;
  align-items: center;
  justify-content: center;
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
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.3);
}

.btn-submit {
  flex: 2;
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border: 1px solid rgba(116, 221, 162, 0.5);
  color: #031712;
  font-weight: 700;
  border-radius: 8px;
  padding: 9px 14px;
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

.pick-btn:focus-visible,
.btn-submit:focus-visible,
.btn-enter-network:focus-visible,
.btn-retry-build:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

/* Modal 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(3, 14, 13, 0.78);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-content {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.96) 0%, rgba(6, 22, 26, 0.98) 100%);
  border: 1px solid rgba(94, 206, 144, 0.22);
  border-radius: 14px;
  width: 90%;
  max-width: 600px;
  padding: 20px;
  box-shadow: 0 24px 52px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.modal-title {
  font-size: 15px;
  font-weight: 700;
  color: #edf7f3;
}

.modal-close {
  font-size: 20px;
  cursor: pointer;
  color: #90afa5;
  transition: color 0.18s ease;
}

.modal-close:hover {
  color: #edf7f3;
}

.modal-footer {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

/* 行政区划相交 Modal 特有样式 */
.existing-filter-tip {
  margin-top: 8px;
  padding: 6px 12px;
  font-size: 12px;
  color: #5ece90;
  background: rgba(94, 206, 144, 0.1);
  border: 1px solid rgba(94, 206, 144, 0.28);
  border-radius: 7px;
  display: flex;
  align-items: center;
  gap: 6px;
  line-height: 1.4;
}

.xzq-level-container {
  display: flex;
  gap: 10px;
}

.xzq-lvl-btn {
  flex: 1;
  padding: 6px;
}

.loading-hint {
  font-size: 12px;
  color: #5ece90;
  padding: 4px;
}

.scroll-more-hint {
  text-align: center;
  font-size: 11.5px;
  color: #5ece90;
  padding: 8px;
  background: rgba(94, 206, 144, 0.08);
  border-top: 1px dashed rgba(94, 206, 144, 0.24);
  user-select: none;
}

.scroll-more-hint.end-hint {
  color: #64877c;
  background: transparent;
  border-top: 1px solid rgba(94, 206, 144, 0.1);
}

.xzq-list-wrapper {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid rgba(94, 206, 144, 0.2);
  border-radius: 7px;
  background: rgba(4, 18, 17, 0.72);
  margin-top: 8px;
}

.xzq-list-wrapper::-webkit-scrollbar {
  width: 5px;
}

.xzq-list-wrapper::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.26);
  border-radius: 6px;
}

.loading-state,
.empty-state {
  padding: 16px;
  text-align: center;
  color: #90afa5;
  font-size: 12px;
}

.xzq-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.xzq-table thead {
  position: sticky;
  top: 0;
  background: #07201e;
  z-index: 2;
  box-shadow: 0 1px 4px rgba(0, 10, 9, 0.45);
}

.xzq-table th {
  padding: 8px 10px;
  text-align: left;
  color: #5ece90;
  font-weight: 600;
  border-bottom: 1px solid rgba(94, 206, 144, 0.18);
  white-space: nowrap;
}

.xzq-table td {
  padding: 8px 10px;
  color: #edf7f3;
  border-bottom: 1px solid rgba(94, 206, 144, 0.08);
  white-space: nowrap;
}

.xzq-table tbody tr {
  cursor: pointer;
  transition: background 0.15s ease;
}

.xzq-table tbody tr:hover {
  background: rgba(94, 206, 144, 0.12);
}

.selected-summary-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 6px 10px;
  background: rgba(94, 206, 144, 0.1);
  border: 1px solid rgba(94, 206, 144, 0.3);
  border-radius: 7px;
  font-size: 12px;
}

.summary-label {
  color: #90afa5;
  white-space: nowrap;
}

.summary-value {
  color: #5ece90;
  font-weight: 700;
}

.xzq-table tbody tr.selected {
  background: rgba(0, 96, 72, 0.42);
  border-left: 3px solid #5ece90;
}

.upload-msg {
  margin-top: 10px;
  font-size: 12px;
  padding: 8px 12px;
  background: rgba(4, 18, 17, 0.8);
  border: 1px solid rgba(94, 206, 144, 0.16);
  border-radius: 7px;
}

/* 实时百分比进度卡片样式 */
.xzq-progress-card {
  margin-top: 14px;
  padding: 16px;
  background: rgba(4, 18, 17, 0.86);
  border: 1px solid rgba(94, 206, 144, 0.32);
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 10, 9, 0.52), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  animation: cardFadeIn 0.3s ease-out;
}

@keyframes cardFadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.progress-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  font-size: 13px;
}

.progress-task-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: #edf7f3;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #5ece90;
  box-shadow: 0 0 8px #5ece90;
  animation: pulseGlow 1.5s infinite;
}

@keyframes pulseGlow {
  0% {
    transform: scale(0.9);
    opacity: 0.8;
    box-shadow: 0 0 4px #5ece90;
  }

  50% {
    transform: scale(1.3);
    opacity: 1;
    box-shadow: 0 0 12px #5ece90;
  }

  100% {
    transform: scale(0.9);
    opacity: 0.8;
    box-shadow: 0 0 4px #5ece90;
  }
}

.progress-timer-pill {
  padding: 3px 10px;
  border-radius: 20px;
  background: rgba(11, 35, 33, 0.86);
  border: 1px solid rgba(94, 206, 144, 0.22);
  color: #90afa5;
  font-size: 11.5px;
}

.progress-timer-pill strong {
  color: #5ece90;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 13px;
}

.progress-info-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 8px;
}

.stage-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stage-tag {
  align-self: flex-start;
  padding: 2px 7px;
  font-size: 10.5px;
  font-weight: 700;
  color: #5ece90;
  background: rgba(94, 206, 144, 0.14);
  border: 1px solid rgba(94, 206, 144, 0.34);
  border-radius: 4px;
  letter-spacing: 0.5px;
}

.stage-title-text {
  font-size: 13.5px;
  font-weight: 600;
  color: #edf7f3;
}

.percent-num-col {
  display: flex;
  align-items: baseline;
  line-height: 1;
}

.percent-num {
  font-size: 32px;
  font-weight: 800;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  background: linear-gradient(135deg, #5ece90, #34d399, #a7f3d0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.percent-symbol {
  font-size: 16px;
  font-weight: 700;
  color: #5ece90;
  margin-left: 2px;
}

.progress-track {
  height: 8px;
  width: 100%;
  background: rgba(11, 35, 33, 0.85);
  border-radius: 6px;
  overflow: hidden;
  position: relative;
  box-shadow: inset 0 1px 3px rgba(0, 10, 9, 0.55);
  border: 1px solid rgba(94, 206, 144, 0.14);
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #059669, #34d399, #5ece90, #a7f3d0);
  background-size: 200% 100%;
  border-radius: 6px;
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.55);
}

.progress-shimmer {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
  animation: shimmerMove 2s infinite linear;
}

@keyframes shimmerMove {
  0% {
    transform: translateX(-100%);
  }

  100% {
    transform: translateX(100%);
  }
}

.progress-detail-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 12px;
  color: #90afa5;
}

.detail-icon {
  font-size: 13px;
}

.detail-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.progress-stepper {
  display: flex;
  justify-content: space-between;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(94, 206, 144, 0.14);
  position: relative;
}

.step-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: 1;
  text-align: center;
  transition: color 0.3s ease;
}

.step-circle {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(11, 35, 33, 0.85);
  border: 2px solid rgba(94, 206, 144, 0.28);
  color: #64877c;
  transition: all 0.3s;
}

.step-name {
  font-size: 10.5px;
  color: #64877c;
  transition: color 0.3s;
  white-space: nowrap;
}

.step-item.active .step-circle {
  background: rgba(94, 206, 144, 0.18);
  border-color: #5ece90;
  color: #5ece90;
  box-shadow: 0 0 10px rgba(94, 206, 144, 0.5);
}

.step-item.active .step-name {
  color: #5ece90;
  font-weight: 600;
}

.step-item.completed .step-circle {
  background: #34d399;
  border-color: #34d399;
  color: #031712;
  box-shadow: 0 0 8px rgba(52, 211, 153, 0.45);
}

.step-item.completed .step-name {
  color: #34d399;
}

.step-spinner {
  width: 10px;
  height: 10px;
  border: 2px solid transparent;
  border-top-color: #5ece90;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

/* 成功卡片样式 */
.xzq-progress-card.card-success {
  border-color: rgba(52, 211, 153, 0.5);
  box-shadow: 0 8px 32px rgba(16, 185, 129, 0.2), inset 0 1px 0 rgba(94, 206, 144, 0.14);
  background: rgba(6, 52, 42, 0.52);
}

.success-icon {
  font-size: 16px;
}

.tag-success {
  color: #34d399 !important;
  background: rgba(16, 185, 129, 0.18) !important;
  border-color: rgba(52, 211, 153, 0.4) !important;
}

.num-success {
  background: linear-gradient(135deg, #10b981, #34d399, #6ee7b7) !important;
  -webkit-background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
}

.fill-success {
  background: linear-gradient(90deg, #059669, #10b981, #34d399) !important;
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.7) !important;
}

.build-success-action-bar {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(52, 211, 153, 0.25);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.countdown-hint {
  font-size: 12px;
  color: #bed5cd;
}

.countdown-hint strong {
  color: #5ece90;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 14px;
}

.btn-enter-network {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  color: #031712;
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border: 1px solid rgba(116, 221, 162, 0.55);
  border-radius: 6px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.34);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  white-space: nowrap;
}

.btn-enter-network:hover {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(94, 206, 144, 0.44);
}

.btn-success-done {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%) !important;
  border-color: rgba(116, 221, 162, 0.55) !important;
  color: #031712 !important;
}

/* 失败卡片样式 */
.xzq-progress-card.card-failed {
  border-color: rgba(239, 68, 68, 0.5);
  background: rgba(127, 29, 29, 0.22);
}

.fail-icon {
  font-size: 14px;
}

.tag-fail {
  color: #f87171 !important;
  background: rgba(239, 68, 68, 0.16) !important;
  border-color: rgba(239, 68, 68, 0.34) !important;
}

.num-fail {
  background: linear-gradient(135deg, #ef4444, #f87171) !important;
  -webkit-background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
}

.fill-fail {
  background: linear-gradient(90deg, #dc2626, #ef4444) !important;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.6) !important;
}

.step-item.failed .step-circle {
  background: rgba(239, 68, 68, 0.2);
  border-color: #ef4444;
  color: #f87171;
}

.step-item.failed .step-name {
  color: #f87171;
}

.build-failed-action-bar {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(239, 68, 68, 0.22);
  display: flex;
  justify-content: flex-end;
}

.btn-retry-build {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 600;
  color: #ffffff;
  background: rgba(239, 68, 68, 0.8);
  border: 1px solid #ef4444;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s ease;
}

.btn-retry-build:hover {
  background: #ef4444;
}

@media (prefers-reduced-motion: reduce) {
  .xzq-progress-card,
  .pulse-dot,
  .progress-shimmer,
  .step-spinner {
    animation: none;
  }
}
</style>
