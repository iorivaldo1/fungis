<template>
  <!-- 从 AStar3DRoute.vue 抽出的 A* 堆动画演进控制栏：纯展示 + 事件外抛，动画引擎与图层渲染仍在父页 -->
  <div id="animateCtrlBar" class="animate-ctrl-bar" v-if="visible">
    <div class="anim-bar-header">
      <div class="anim-bar-title-group">
        <span class="anim-icon"></span>
        <span class="anim-title">A* 堆动画演进</span>
        <span class="anim-badge" :class="badgeClass">{{ badgeText }}</span>
      </div>
      <div class="anim-bar-stats">
        <span>步骤: <b style="color:#fbbf24;">{{ stepIndex }}</b> / <span>{{ totalSteps }}</span></span>
        <span class="anim-stat-sep">|</span>
        <span>节点: <span style="color:#5ece90; font-family:'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums;">{{ nodeInfoText }}</span></span>
        <button type="button" class="anim-close-btn" @click="emit('clear')" title="关闭动画">&times;</button>
      </div>
    </div>
    <div class="anim-progress-track">
      <div class="anim-progress-fill" :style="{ width: progressPercent + '%' }"></div>
    </div>
    <div class="anim-bar-body">
      <div class="anim-ctrl-group">
        <button type="button" class="anim-ctrl-btn" :disabled="stepIndex <= 1" @click="emit('first')"
          title="跳转到第1步 (起点吸附)">⏮ 第一步</button>
        <button type="button" class="anim-ctrl-btn" :disabled="stepIndex <= 1" @click="emit('prev')"
          title="上一步 (后退1步)">◀ 上一步</button>
        <button type="button" class="anim-ctrl-btn" @click="emit('toggle')" title="暂停/播放">{{ running &&
          !paused ? '⏸️ 暂停' : '▶️ 播放' }}</button>
        <button type="button" class="anim-ctrl-btn" :disabled="stepIndex >= totalSteps" @click="emit('next')"
          title="下一步 (前进1步)">下一步 ▶</button>
        <button type="button" class="anim-ctrl-btn" :disabled="stepIndex >= totalSteps"
          @click="emit('last')" title="跳转到最后一步 (生成最终最优路径)">最后一步 ⏭</button>
        <button type="button" class="anim-ctrl-btn" @click="emit('replay')" title="从头重播">🔁 重播</button>
        <button type="button" class="anim-ctrl-btn btn-anim-stop" @click="emit('clear')" title="清除动画">⏹️
          清除</button>
      </div>
      <div class="anim-speed-group">
        <span class="anim-label">速度:</span>
        <input type="range" min="0" max="150" step="5" :value="speedMs" @input="onSpeedInput" />
        <span class="anim-speed-badge">{{ speedBadgeText }}</span>
      </div>
      <div class="anim-legend-group">
        <span class="legend-item"><span class="legend-red-dot"></span> 出堆顶点(本步红)</span>
        <span class="legend-item"><span class="legend-blue-dot"></span> 堆顶/已出堆顶点(蓝)</span>
        <span class="legend-item"><span class="legend-green-line"></span> 堆顶连线(绿)</span>
        <span class="legend-item"><span class="legend-gold-dot"></span><span class="legend-gold-line"></span>
          未选分支/边(浅暗黄)</span>
        <span class="legend-item"><span class="legend-cyan-line"></span> 最优路径</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  // 父页 showAnimBar
  visible: { type: Boolean, default: false },
  stepIndex: { type: Number, default: 0 },
  totalSteps: { type: Number, default: 0 },
  // 父页 animBadgeText / animBadgeClass（anim-badge-idle|push|pop|top|edge|done）
  badgeText: { type: String, default: '准备中' },
  badgeClass: { type: String, default: 'anim-badge-idle' },
  // 父页 animNodeInfoText
  nodeInfoText: { type: String, default: '--' },
  running: { type: Boolean, default: false },
  paused: { type: Boolean, default: false },
  // 父页 animSpeedMs（0 表示即时出全量）
  speedMs: { type: Number, default: 40 }
})

const emit = defineEmits(['first', 'prev', 'toggle', 'next', 'last', 'replay', 'clear', 'speed-change'])

const progressPercent = computed(() => {
  if (!props.totalSteps || props.totalSteps <= 0) return 0
  return Math.min(100, Math.round((props.stepIndex / props.totalSteps) * 100))
})

const speedBadgeText = computed(() => {
  return props.speedMs === 0 ? '0ms (即时)' : `${props.speedMs}ms`
})

function onSpeedInput(e) {
  emit('speed-change', Number(e.target.value))
}
</script>

<style scoped>
/* 悬浮动画演进控制栏 */
.animate-ctrl-bar {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1050;
  width: 780px;
  max-width: calc(100vw - 360px);
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.95) 0%, rgba(6, 22, 26, 0.98) 100%);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(94, 206, 144, 0.26);
  border-radius: 14px;
  box-shadow: 0 20px 48px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(94, 206, 144, 0.08);
  padding: 12px 18px;
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: animBarSlideUp 0.3s ease forwards;
}

@keyframes animBarSlideUp {
  from {
    opacity: 0;
    transform: translate(-50%, 20px);
  }

  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

.anim-bar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.anim-bar-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.anim-icon {
  font-size: 16px;
}

.anim-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #edf7f3;
  letter-spacing: 0.3px;
}

.anim-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 9999px;
  font-weight: 600;
}

.anim-badge-idle {
  background: rgba(144, 175, 165, 0.14);
  color: #90afa5;
  border: 1px solid rgba(144, 175, 165, 0.28);
}

.anim-badge-push {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.5);
  animation: badgePulse 1.2s infinite;
}

.anim-badge-pop {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.5);
  animation: badgePulse 1.2s infinite;
}

.anim-badge-top {
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
  border: 1px solid rgba(59, 130, 246, 0.5);
  animation: badgePulse 1.2s infinite;
}

.anim-badge-edge {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.5);
  animation: badgePulse 1.2s infinite;
}

.anim-badge-done {
  background: rgba(94, 206, 144, 0.2);
  color: #5ece90;
  border: 1px solid rgba(94, 206, 144, 0.5);
}

@keyframes badgePulse {
  0%,
  100% {
    opacity: 0.85;
  }

  50% {
    opacity: 1;
    filter: brightness(1.18);
  }
}

.anim-bar-stats {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: #bed5cd;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
}

.anim-stat-sep {
  color: rgba(94, 206, 144, 0.26);
}

.anim-close-btn {
  background: none;
  border: none;
  color: #90afa5;
  font-size: 18px;
  cursor: pointer;
  padding: 0 4px;
  line-height: 1;
  transition: color 0.15s ease;
}

.anim-close-btn:hover {
  color: #f87171;
}

.anim-progress-track {
  width: 100%;
  height: 5px;
  background: rgba(4, 18, 17, 0.82);
  border: 1px solid rgba(94, 206, 144, 0.14);
  border-radius: 4px;
  overflow: hidden;
}

.anim-progress-fill {
  width: 0%;
  height: 100%;
  background: linear-gradient(90deg, #f59e0b, #34d399, #5ece90);
  border-radius: 4px;
  transition: width 0.08s linear;
}

.anim-bar-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.anim-ctrl-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.anim-ctrl-btn {
  background: rgba(11, 35, 33, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.2);
  color: #edf7f3;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.anim-ctrl-btn:hover {
  background: rgba(94, 206, 144, 0.18);
  border-color: rgba(94, 206, 144, 0.46);
  color: #5ece90;
}

.anim-ctrl-btn:focus-visible,
.anim-close-btn:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.anim-ctrl-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  pointer-events: none;
  filter: grayscale(0.8);
}

.btn-anim-stop:hover {
  background: rgba(239, 68, 68, 0.2) !important;
  border-color: rgba(239, 68, 68, 0.44) !important;
  color: #f87171 !important;
}

.anim-speed-group {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #bed5cd;
}

.anim-speed-group input[type="range"] {
  width: 75px;
  cursor: pointer;
  accent-color: #5ece90;
}

.anim-speed-badge {
  font-size: 10.5px;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  background: rgba(94, 206, 144, 0.14);
  color: #5ece90;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid rgba(94, 206, 144, 0.32);
  display: inline-block;
  min-width: 62px;
  text-align: center;
  white-space: nowrap;
}

.anim-legend-group {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11px;
  color: #90afa5;
}

@media (prefers-reduced-motion: reduce) {
  .animate-ctrl-bar,
  .anim-badge-push,
  .anim-badge-pop,
  .anim-badge-top,
  .anim-badge-edge {
    animation: none;
  }
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.legend-gold-line {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #f59e0b;
  border-radius: 2px;
}

.legend-gold-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  background: #d97706;
  border-radius: 50%;
}

.legend-red-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  background: #ef4444;
  border-radius: 50%;
}

.legend-green-line {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #10b981;
  border-radius: 2px;
}

.legend-blue-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  background: #3b82f6;
  border-radius: 50%;
}

.legend-cyan-line {
  display: inline-block;
  width: 14px;
  height: 3px;
  background: #38bdf8;
  box-shadow: 0 0 6px #38bdf8;
  border-radius: 2px;
}
</style>
