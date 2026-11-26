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
/* 共用控件与 Modal 外壳副本（父页 <style scoped> 不作用于子组件内部元素，需本地复制） */
.form-group {
  margin-bottom: 4px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  margin-bottom: 7px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  line-height: 1.2;
}

.coord-input {
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 6px 10px;
  color: #e2e8f0;
  font-size: 12px;
  font-family: 'Courier New', Courier, monospace;
  outline: none;
  transition: all 0.2s ease;
}

.coord-input:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.25);
}

.full-width-select {
  width: 100%;
  cursor: pointer;
}

/* 行政级别单选圆点样式 */
.level-radio-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 6px 0 8px 0;
  padding: 4px 6px;
  background: rgba(15, 23, 42, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
}

.level-radio-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: #94a3b8;
  transition: all 0.2s ease;
}

.level-radio-item:hover {
  color: #e2e8f0;
}

.level-radio-item.active {
  color: #38bdf8;
  font-weight: 600;
}

.level-radio-item input[type="radio"] {
  display: none;
}

.radio-dot {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.35);
  background: rgba(15, 23, 42, 0.85);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.level-radio-item:hover .radio-dot {
  border-color: rgba(56, 189, 248, 0.7);
}

.level-radio-item.active .radio-dot {
  border-color: #38bdf8;
  background: rgba(14, 165, 233, 0.15);
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.5);
}

.level-radio-item.active .radio-dot::after {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #38bdf8;
}


select.coord-input option {
  background-color: #0f172a;
  color: #f8fafc;
}

.pick-btn {
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  border-radius: 6px;
  padding: 3px 10px;
  font-size: 11.5px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pick-btn:hover {
  background: rgba(56, 189, 248, 0.3);
}

.pick-btn.active {
  background: #0284c7;
  color: #ffffff;
  border-color: #38bdf8;
  box-shadow: 0 0 10px rgba(2, 132, 199, 0.6);
}


.btn-upload-shp-badge {
  padding: 2px 10px;
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.45);
}

.btn-upload-shp-badge:hover {
  background: rgba(16, 185, 129, 0.35);
  border-color: #34d399;
  color: #ffffff;
}




.btn-submit {
  flex: 2;
  background: linear-gradient(135deg, #0284c7, #2563eb);
  border: none;
  color: #ffffff;
  font-weight: 600;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);
  transition: all 0.2s ease;
}

.btn-submit:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(2, 132, 199, 0.6);
}

.btn-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
}

.btn-reset {
  flex: 1;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  border-radius: 8px;
  padding: 9px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-reset:hover {
  background: rgba(71, 85, 105, 0.8);
  color: #ffffff;
}

/* Modal 弹窗样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(11, 17, 32, 0.75);
  backdrop-filter: blur(8px);
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-content {
  background: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 12px;
  width: 90%;
  max-width: 600px;
  padding: 20px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);
  color: #f8fafc;
}


.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.modal-title {
  font-size: 15px;
  font-weight: 700;
  color: #38bdf8;
}

.modal-close {
  font-size: 20px;
  cursor: pointer;
  color: #94a3b8;
}

.modal-close:hover {
  color: #ffffff;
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
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 6px;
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
  color: #38bdf8;
  padding: 4px;
}

.scroll-more-hint {
  text-align: center;
  font-size: 11.5px;
  color: #38bdf8;
  padding: 8px;
  background: rgba(56, 189, 248, 0.08);
  border-top: 1px dashed rgba(56, 189, 248, 0.25);
  user-select: none;
}

.scroll-more-hint.end-hint {
  color: #64748b;
  background: transparent;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.xzq-list-wrapper {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.6);
  margin-top: 8px;
}

.loading-state {
  padding: 16px;
  text-align: center;
  color: #38bdf8;
  padding: 16px;
  text-align: center;
  color: #94a3b8;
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
  background: #1e293b;
  z-index: 2;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.xzq-table th {
  padding: 8px 10px;
  text-align: left;
  color: #38bdf8;
  font-weight: 600;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  white-space: nowrap;
}

.xzq-table td {
  padding: 8px 10px;
  color: #e2e8f0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  white-space: nowrap;
}

.xzq-table tbody tr {
  cursor: pointer;
  transition: background 0.15s ease;
}

.xzq-table tbody tr:hover {
  background: rgba(56, 189, 248, 0.12);
}

.selected-summary-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  padding: 6px 10px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 6px;
  font-size: 12px;
}

.summary-label {
  color: #94a3b8;
  white-space: nowrap;
}

.summary-value {
  color: #38bdf8;
  font-weight: 700;
}

.xzq-table tbody tr.selected {
  background: rgba(2, 132, 199, 0.35);
  border-left: 3px solid #38bdf8;
}

.upload-msg {
  margin-top: 10px;
  font-size: 12px;
}

/* 实时百分比进度卡片样式 */
.xzq-progress-card {
  margin-top: 14px;
  padding: 16px;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08);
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
  color: #f1f5f9;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 8px #38bdf8;
  animation: pulseGlow 1.5s infinite;
}

@keyframes pulseGlow {
  0% {
    transform: scale(0.9);
    opacity: 0.8;
    box-shadow: 0 0 4px #38bdf8;
  }

  50% {
    transform: scale(1.3);
    opacity: 1;
    box-shadow: 0 0 12px #38bdf8;
  }

  100% {
    transform: scale(0.9);
    opacity: 0.8;
    box-shadow: 0 0 4px #38bdf8;
  }
}

.progress-timer-pill {
  padding: 3px 10px;
  border-radius: 20px;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #94a3b8;
  font-size: 11.5px;
}

.progress-timer-pill strong {
  color: #38bdf8;
  font-family: monospace;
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
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 4px;
  letter-spacing: 0.5px;
}

.stage-title-text {
  font-size: 13.5px;
  font-weight: 600;
  color: #e2e8f0;
}

.percent-num-col {
  display: flex;
  align-items: baseline;
  line-height: 1;
}

.percent-num {
  font-size: 32px;
  font-weight: 800;
  font-family: 'JetBrains Mono', 'Roboto Mono', monospace;
  background: linear-gradient(135deg, #38bdf8, #818cf8, #c084fc);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.percent-symbol {
  font-size: 16px;
  font-weight: 700;
  color: #818cf8;
  margin-left: 2px;
}

.progress-track {
  height: 8px;
  width: 100%;
  background: rgba(30, 41, 59, 0.8);
  border-radius: 6px;
  overflow: hidden;
  position: relative;
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #0284c7, #38bdf8, #818cf8, #a855f7);
  background-size: 200% 100%;
  border-radius: 6px;
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.65);
}

.progress-shimmer {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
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
  color: #94a3b8;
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
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  position: relative;
}

.step-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: 1;
  text-align: center;
  transition: all 0.3s ease;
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
  background: #1e293b;
  border: 2px solid #475569;
  color: #64748b;
  transition: all 0.3s;
}

.step-name {
  font-size: 10.5px;
  color: #64748b;
  transition: color 0.3s;
  white-space: nowrap;
}

.step-item.active .step-circle {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #38bdf8;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.6);
}

.step-item.active .step-name {
  color: #38bdf8;
  font-weight: 600;
}

.step-item.completed .step-circle {
  background: #10b981;
  border-color: #10b981;
  color: #ffffff;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
}

.step-item.completed .step-name {
  color: #10b981;
}

.step-spinner {
  width: 10px;
  height: 10px;
  border: 2px solid transparent;
  border-top-color: #38bdf8;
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
  border-color: rgba(16, 185, 129, 0.5);
  box-shadow: 0 8px 32px rgba(16, 185, 129, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  background: rgba(6, 78, 59, 0.35);
}

.success-icon {
  font-size: 16px;
}

.tag-success {
  color: #10b981 !important;
  background: rgba(16, 185, 129, 0.18) !important;
  border-color: rgba(16, 185, 129, 0.35) !important;
}

.num-success {
  background: linear-gradient(135deg, #10b981, #34d399, #6ee7b7) !important;
  -webkit-background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
}

.fill-success {
  background: linear-gradient(90deg, #059669, #10b981, #34d399) !important;
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.8) !important;
}

.build-success-action-bar {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(16, 185, 129, 0.25);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.countdown-hint {
  font-size: 12px;
  color: #a7f3d0;
}

.countdown-hint strong {
  color: #34d399;
  font-family: monospace;
  font-size: 14px;
}

.btn-enter-network {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  color: #ffffff;
  background: linear-gradient(135deg, #059669, #10b981);
  border: 1px solid #34d399;
  border-radius: 6px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.4);
  transition: all 0.2s ease;
  white-space: nowrap;
}

.btn-enter-network:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(16, 185, 129, 0.6);
}

.btn-success-done {
  background: linear-gradient(135deg, #059669, #10b981) !important;
  border-color: #34d399 !important;
  color: #ffffff !important;
}

/* 失败卡片样式 */
.xzq-progress-card.card-failed {
  border-color: rgba(239, 68, 68, 0.5);
  background: rgba(127, 29, 29, 0.2);
}

.fail-icon {
  font-size: 14px;
}

.tag-fail {
  color: #ef4444 !important;
  background: rgba(239, 68, 68, 0.15) !important;
  border-color: rgba(239, 68, 68, 0.3) !important;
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
  color: #ef4444;
}

.step-item.failed .step-name {
  color: #ef4444;
}

.build-failed-action-bar {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(239, 68, 68, 0.2);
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
  transition: all 0.2s;
}

.btn-retry-build:hover {
  background: #ef4444;
}
</style>
