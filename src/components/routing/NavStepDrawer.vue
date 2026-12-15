<template>
  <!-- 从 AStar3DRoute.vue 抽出的分步导航抽屉：纯展示 + 事件外抛，地图高亮仍由父页负责 -->
  <div id="navDrawerPanel" class="nav-drawer-panel" :class="{ open }">
    <div class="nav-drawer-header">
      <div class="nav-header-left">
        <div>
          <div class="nav-drawer-title">路径导航指引</div>
          <div class="nav-drawer-subtitle">{{ subtitle }}</div>
        </div>
      </div>
      <button type="button" class="nav-close-btn" @click="emit('close')" title="收起导航面板">&times;</button>
    </div>

    <div class="nav-drawer-body">
      <!-- 分步指引头部与步骤指示器 -->
      <div class="nav-steps-header">
        <span>分步指引详情</span>
        <span class="nav-step-counter">{{ progressText }}</span>
      </div>

      <!-- 三个功能控制按钮 (前一步 - 当前步 - 后一步) -->
      <div class="nav-step-ctrl-bar">
        <button type="button" class="nav-ctrl-btn btn-prev" :disabled="currentIndex <= 0" @click="emit('prev')"
          title="切换到上一步">
          <span>◀ 前一步</span>
        </button>
        <button type="button" class="nav-ctrl-btn btn-curr"
          :disabled="!hasSteps" @click="emit('curr')" title="地图定位当前步骤">
          <span> 当前步</span>
        </button>
        <button type="button" class="nav-ctrl-btn btn-next"
          :disabled="!hasSteps || currentIndex >= steps.length - 1"
          @click="emit('next')" title="切换到下一步">
          <span>后一步 ▶</span>
        </button>
      </div>

      <!-- 三个节点容器：前一步 - 当前步 - 后一步 -->
      <div class="nav-three-steps-list">
        <div v-if="loading" class="nav-loading-placeholder">
          <div class="nav-spinner"></div>
          <div>正在解析沿途路名与转向节点...</div>
        </div>
        <div
          v-else-if="!hasSteps"
          class="nav-loading-placeholder">
          <div style="font-size: 26px; margin-bottom: 6px;"></div>
          <div style="font-weight: 600; color: #bed5cd; margin-bottom: 4px;">暂无分步指引内容</div>
          <div style="color: #64877c; font-size: 11.5px;">请完成路径规划后点击“查看详细导航指引”</div>
        </div>
        <template v-else>
          <!-- 前一步卡片 -->
          <div v-if="prevStep" class="nav-three-node-item" @click="emit('prev')">
            <div class="node-header">
              <span class="step-role-tag prev">◀ 前一步</span>
              <span class="node-click-hint">点击回退</span>
            </div>
            <div class="node-body">
              <div class="maneuver-badge" :class="getManeuverBadge(prevStep.maneuver, prevStep.icon).cls">
                {{ getManeuverBadge(prevStep.maneuver, prevStep.icon).emoji }}
              </div>
              <div class="nav-step-content">
                <div class="nav-step-main" v-html="formatStepInstruction(prevStep.instruction)"></div>
                <div class="nav-step-sub">
                  <span class="nav-step-dist">{{ prevStep.distanceText || '' }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="nav-three-node-item empty-node">
            <div class="empty-hint">🏁 已是路线起点，无前置步骤</div>
          </div>

          <!-- 当前步卡片 -->
          <div v-if="currStep" class="nav-three-node-item role-curr active" @click="emit('curr')">
            <div class="node-header">
              <span class="step-role-tag curr"> 当前步</span>
              <span class="node-click-hint">正在指引</span>
            </div>
            <div class="node-body">
              <div class="maneuver-badge" :class="getManeuverBadge(currStep.maneuver, currStep.icon).cls">
                {{ getManeuverBadge(currStep.maneuver, currStep.icon).emoji }}
              </div>
              <div class="nav-step-content">
                <div class="nav-step-main" v-html="formatStepInstruction(currStep.instruction)"></div>
                <div class="nav-step-sub">
                  <span class="nav-step-dist">{{ currStep.distanceText || '' }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 后一步卡片 -->
          <div v-if="nextStep" class="nav-three-node-item" @click="emit('next')">
            <div class="node-header">
              <span class="step-role-tag next">后一步 ▶</span>
              <span class="node-click-hint">点击前进</span>
            </div>
            <div class="node-body">
              <div class="maneuver-badge" :class="getManeuverBadge(nextStep.maneuver, nextStep.icon).cls">
                {{ getManeuverBadge(nextStep.maneuver, nextStep.icon).emoji }}
              </div>
              <div class="nav-step-content">
                <div class="nav-step-main" v-html="formatStepInstruction(nextStep.instruction)"></div>
                <div class="nav-step-sub">
                  <span class="nav-step-dist">{{ nextStep.distanceText || '' }}</span>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="nav-three-node-item empty-node">
            <div class="empty-hint">🏁 已到达目的地，无后续步骤</div>
          </div>
        </template>
      </div>
    </div>

    <div class="nav-drawer-footer">
      <button type="button" class="nav-footer-btn btn-fit-route" @click="emit('fit-route')">🔍 全览整条路线</button>
      <button type="button" class="nav-footer-btn btn-close-nav" @click="emit('close', false)">收起指引</button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  // 抽屉开关（关闭时靠 CSS translateX(-115%) 移出视口，保留在 DOM 里）
  open: { type: Boolean, default: false },
  subtitle: { type: String, default: '暂无分步指引数据' },
  progressText: { type: String, default: '步骤 1 / --' },
  loading: { type: Boolean, default: false },
  // 就是父页的 currentNavGuideCache.steps
  steps: { type: Array, default: () => [] },
  currentIndex: { type: Number, default: 0 }
})

const emit = defineEmits(['close', 'prev', 'curr', 'next', 'fit-route'])

const hasSteps = computed(() => Array.isArray(props.steps) && props.steps.length > 0)
const stepAt = (idx) => (idx >= 0 && idx < props.steps.length) ? props.steps[idx] : null
const prevStep = computed(() => stepAt(props.currentIndex - 1))
const currStep = computed(() => stepAt(props.currentIndex))
const nextStep = computed(() => stepAt(props.currentIndex + 1))

// 把【路名】包成 <strong>，供 v-html 渲染
function formatStepInstruction(instr) {
  if (!instr) return ''
  return instr.replace(/【(.*?)】/g, '<strong>$1</strong>')
}

// 转向语义 → 徽章样式与箭头
function getManeuverBadge(maneuver, icon) {
  const m = (maneuver || icon || '').toLowerCase()
  if (m === 'depart') {
    return { cls: 'badge-depart', emoji: '🟢' }
  }
  if (m === 'arrive') {
    return { cls: 'badge-arrive', emoji: '🏁' }
  }
  if (m.includes('u-turn') || m.includes('uturn')) {
    return { cls: 'badge-uturn', emoji: '' }
  }
  if (m.includes('left')) {
    return { cls: 'badge-left', emoji: m.includes('slight') ? '↖️' : (m.includes('sharp') ? '↙️' : '⬅️') }
  }
  if (m.includes('right')) {
    return { cls: 'badge-right', emoji: m.includes('slight') ? '↗️' : (m.includes('sharp') ? '↘️' : '➡️') }
  }
  return { cls: 'badge-straight', emoji: '⬆️' }
}
</script>

<style scoped>
/* ==========================================
   左侧浮动智能导航指引抽屉面板 (Nav Drawer)
   ========================================== */
.nav-drawer-panel {
  position: absolute;
  top: 16px;
  bottom: 16px;
  left: 16px;
  z-index: 2000;
  width: 380px;
  max-height: calc(100vh - 32px);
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
  box-shadow: 0 20px 44px rgba(0, 10, 9, 0.68), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  overflow: hidden;
  transform: translateX(-115%);
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  pointer-events: auto;
}

.nav-drawer-panel.open,
.nav-drawer-panel.active {
  transform: translateX(0) !important;
}

.nav-drawer-header {
  padding: 14px 16px 12px 16px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
  background: rgba(4, 18, 17, 0.78);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.nav-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.nav-drawer-title {
  font-size: 14px;
  font-weight: 700;
  color: #edf7f3;
  letter-spacing: 0.3px;
}

.nav-drawer-subtitle {
  font-size: 11px;
  color: #90afa5;
  margin-top: 2px;
}

.nav-close-btn {
  background: transparent;
  border: none;
  color: #90afa5;
  font-size: 22px;
  cursor: pointer;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: background 0.2s ease, color 0.2s ease;
}

.nav-close-btn:hover {
  color: #edf7f3;
  background: rgba(94, 206, 144, 0.14);
}

.nav-drawer-body {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.nav-drawer-body::-webkit-scrollbar {
  width: 5px;
}

.nav-drawer-body::-webkit-scrollbar-track {
  background: rgba(4, 18, 17, 0.45);
}

.nav-drawer-body::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.28);
  border-radius: 10px;
}

.nav-steps-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 700;
  color: #edf7f3;
  padding: 2px 0 6px 0;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.nav-step-counter {
  font-size: 11px;
  color: #5ece90;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  background: rgba(94, 206, 144, 0.12);
  border: 1px solid rgba(94, 206, 144, 0.32);
  border-radius: 6px;
  padding: 2px 8px;
}

.nav-step-ctrl-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px;
  background: rgba(4, 18, 17, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.16);
  border-radius: 8px;
}

.nav-ctrl-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 4px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  user-select: none;
  white-space: nowrap;
}

.nav-ctrl-btn.btn-prev,
.nav-ctrl-btn.btn-next {
  background: rgba(11, 35, 33, 0.76);
  border: 1px solid rgba(94, 206, 144, 0.18);
  color: #bed5cd;
}

.nav-ctrl-btn.btn-prev:hover:not(:disabled),
.nav-ctrl-btn.btn-next:hover:not(:disabled) {
  background: rgba(94, 206, 144, 0.16);
  border-color: rgba(94, 206, 144, 0.42);
  color: #5ece90;
  transform: translateY(-1px);
}

.nav-ctrl-btn.btn-curr {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.86) 0%, rgba(0, 102, 76, 0.7) 100%);
  border: 1px solid rgba(94, 206, 144, 0.46);
  color: #edf7f3;
}

.nav-ctrl-btn.btn-curr:hover:not(:disabled) {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  color: #031712;
  box-shadow: 0 0 12px rgba(94, 206, 144, 0.4);
  transform: translateY(-1px);
}

.nav-ctrl-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  transform: none !important;
  box-shadow: none !important;
}

.nav-three-steps-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.nav-three-node-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(11, 35, 33, 0.66);
  border: 1px solid rgba(94, 206, 144, 0.14);
  cursor: pointer;
  transition: background 0.22s ease, border-color 0.22s ease, transform 0.22s ease, box-shadow 0.22s ease;
  position: relative;
}

.nav-three-node-item:hover {
  background: rgba(94, 206, 144, 0.12);
  border-color: rgba(94, 206, 144, 0.4);
  transform: translateX(3px);
}

.node-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.step-role-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  letter-spacing: 0.2px;
}

.step-role-tag.prev {
  color: #90afa5;
  background: rgba(144, 175, 165, 0.14);
  border: 1px solid rgba(144, 175, 165, 0.24);
}

.step-role-tag.curr {
  color: #5ece90;
  background: rgba(94, 206, 144, 0.18);
  border: 1px solid rgba(94, 206, 144, 0.48);
  box-shadow: 0 0 8px rgba(94, 206, 144, 0.22);
}

.step-role-tag.next {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.node-click-hint {
  font-size: 10.5px;
  color: #64877c;
}

.nav-three-node-item:hover .node-click-hint {
  color: #5ece90;
}

.node-body {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.nav-three-node-item.role-curr {
  background: linear-gradient(150deg, rgba(0, 77, 58, 0.48) 0%, rgba(11, 35, 33, 0.84) 100%);
  border: 1.5px solid #5ece90;
  box-shadow: 0 0 18px rgba(94, 206, 144, 0.22);
}

.nav-three-node-item.role-curr:hover {
  transform: none;
  box-shadow: 0 0 22px rgba(94, 206, 144, 0.32);
}

.nav-three-node-item.empty-node {
  background: rgba(4, 18, 17, 0.52);
  border: 1px dashed rgba(94, 206, 144, 0.18);
  cursor: default;
  opacity: 0.72;
  transform: none !important;
}

.empty-hint {
  font-size: 12px;
  color: #64877c;
  text-align: center;
  padding: 8px 0;
  font-weight: 500;
}

.maneuver-badge {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  flex-shrink: 0;
  font-weight: 700;
}

.maneuver-badge.badge-depart {
  background: rgba(16, 185, 129, 0.2);
  color: #10b981;
  border: 1px solid rgba(16, 185, 129, 0.4);
}

.maneuver-badge.badge-straight {
  background: rgba(94, 206, 144, 0.18);
  color: #5ece90;
  border: 1px solid rgba(94, 206, 144, 0.42);
}

.maneuver-badge.badge-left {
  background: rgba(168, 85, 247, 0.2);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.4);
}

.maneuver-badge.badge-right {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.4);
}

.maneuver-badge.badge-uturn {
  background: rgba(244, 63, 94, 0.2);
  color: #fb7185;
  border: 1px solid rgba(244, 63, 94, 0.4);
}

.maneuver-badge.badge-arrive {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.4);
}

.nav-step-content {
  flex: 1;
  min-width: 0;
}

.nav-step-main {
  font-size: 12.5px;
  font-weight: 600;
  color: #edf7f3;
  line-height: 1.4;
}

:deep(.nav-step-main strong) {
  color: #5ece90;
}

.nav-step-sub {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-top: 4px;
  font-size: 11px;
  color: #90afa5;
}

.nav-step-dist {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: #34d399;
}

.nav-drawer-footer {
  padding: 10px 16px 12px 16px;
  border-top: 1px solid rgba(94, 206, 144, 0.14);
  background: rgba(4, 18, 17, 0.86);
  flex-shrink: 0;
  display: flex;
  gap: 10px;
}

.nav-footer-btn {
  flex: 1;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
  text-align: center;
  border: 1px solid transparent;
}

.btn-fit-route {
  background: rgba(94, 206, 144, 0.14);
  color: #5ece90;
  border-color: rgba(94, 206, 144, 0.36);
}

.btn-fit-route:hover {
  background: rgba(94, 206, 144, 0.26);
  border-color: rgba(94, 206, 144, 0.56);
  color: #edf7f3;
}

.btn-close-nav {
  background: rgba(11, 35, 33, 0.76);
  color: #bed5cd;
  border-color: rgba(94, 206, 144, 0.2);
}

.btn-close-nav:hover {
  background: rgba(94, 206, 144, 0.14);
  border-color: rgba(94, 206, 144, 0.36);
  color: #edf7f3;
}

.nav-close-btn:focus-visible,
.nav-ctrl-btn:focus-visible,
.nav-footer-btn:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.nav-loading-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 30px 10px;
  color: #90afa5;
  font-size: 12px;
}

.nav-spinner {
  width: 24px;
  height: 24px;
  border: 2.5px solid rgba(94, 206, 144, 0.2);
  border-top-color: #5ece90;
  border-radius: 50%;
  animation: navSpin 0.8s linear infinite;
}

@keyframes navSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-drawer-panel {
    transition: none;
  }
  .nav-spinner {
    animation: none;
  }
}
</style>