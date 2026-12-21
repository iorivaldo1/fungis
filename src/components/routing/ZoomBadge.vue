<template>
  <div class="routing-zoom-badge" aria-label="当前缩放级别">
    <span class="zoom-label">Zoom</span>
    <span class="zoom-num">{{ value }}</span>
  </div>
</template>

<script setup>
defineProps({
  value: {
    type: [String, Number],
    default: '--'
  }
})
</script>

<style scoped>
.routing-zoom-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.22);
  color: #edf7f3;
  font-size: 12px;
  box-shadow: 0 8px 24px rgba(0, 10, 9, 0.45);
  pointer-events: none;
  user-select: none;
  white-space: nowrap;
}

.zoom-label {
  font-size: 11px;
  color: #90afa5;
  letter-spacing: 0.04em;
  font-weight: 500;
}

.zoom-num {
  font-weight: 700;
  color: #5ece90;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 13.5px;
}
</style>
