<template>
  <aside class="camera-panel" :class="{ 'is-open': expanded }">
    <button
      type="button"
      class="camera-toggle-btn"
      :title="expanded ? '收起相机参数' : '展开相机参数'"
      @click="expanded = !expanded"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
      <span>相机参数</span>
      <span v-if="!expanded && telemetry" class="cam-mini-dist">
        {{ telemetry.distance.toFixed(1) }}m
      </span>
      <svg
        class="chevron-icon"
        :class="{ rotated: expanded }"
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </button>

    <div v-if="expanded && telemetry" class="camera-body">
      <div class="cam-row">
        <span class="cam-key">Position</span>
        <span class="cam-val">
          {{ telemetry.position.map((v) => v.toFixed(2)).join(', ') }}
        </span>
      </div>
      <div class="cam-row">
        <span class="cam-key">Target</span>
        <span class="cam-val">
          {{ telemetry.target.map((v) => v.toFixed(2)).join(', ') }}
        </span>
      </div>
      <div class="cam-grid">
        <div class="cam-cell">
          <span class="cam-key">距离</span>
          <span class="cam-val">{{ telemetry.distance.toFixed(2) }} m</span>
        </div>
        <div class="cam-cell">
          <span class="cam-key">FOV</span>
          <span class="cam-val">{{ telemetry.fov.toFixed(1) }}°</span>
        </div>
        <div class="cam-cell">
          <span class="cam-key">俯仰角</span>
          <span class="cam-val">{{ telemetry.polarDeg.toFixed(1) }}°</span>
        </div>
        <div class="cam-cell">
          <span class="cam-key">方位角</span>
          <span class="cam-val">{{ telemetry.azimuthDeg.toFixed(1) }}°</span>
        </div>
        <div class="cam-cell">
          <span class="cam-key">裁剪面</span>
          <span class="cam-val">{{ telemetry.near }} / {{ telemetry.far }}</span>
        </div>
        <div class="cam-cell">
          <span class="cam-key">宽高比</span>
          <span class="cam-val">{{ telemetry.aspect.toFixed(2) }}</span>
        </div>
      </div>

      <div class="cam-actions">
        <button type="button" class="cam-action-btn" @click="copyJson">
          {{ copied ? '已复制 JSON' : '复制 JSON' }}
        </button>
        <button type="button" class="cam-action-btn primary" @click="$emit('reset-camera')">
          复位视角
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  telemetry: { type: Object, default: null }
})

defineEmits(['reset-camera'])

// Collapsed by default to keep the 3D stage unobstructed
const expanded = ref(false)
const copied = ref(false)
let copyTimer = 0

async function copyJson() {
  if (!props.telemetry) return
  try {
    await navigator.clipboard.writeText(JSON.stringify(props.telemetry, null, 2))
    copied.value = true
    clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<style scoped>
.camera-panel {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 22;
  border-radius: 12px;
  background: rgba(6, 22, 19, 0.93);
  border: 1px solid rgba(94, 206, 144, 0.24);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
  color: #e2e8f0;
  min-width: 148px;
}

.camera-panel.is-open {
  width: 248px;
}

.camera-toggle-btn {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border: none;
  background: transparent;
  color: #a7f3d0;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.camera-toggle-btn:hover {
  color: #ecfdf5;
}

.cam-mini-dist {
  margin-left: auto;
  font-size: 11px;
  color: #6ee7b7;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.chevron-icon {
  margin-left: auto;
  color: #64748b;
  transition: transform 0.18s ease;
}

.cam-mini-dist + .chevron-icon {
  margin-left: 2px;
}

.chevron-icon.rotated {
  transform: rotate(180deg);
}

.camera-body {
  padding: 0 12px 12px;
  border-top: 1px solid rgba(94, 206, 144, 0.14);
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
}

.cam-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}

.cam-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.cam-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(11, 33, 29, 0.86);
  border: 1px solid rgba(94, 206, 144, 0.14);
}

.cam-key {
  font-size: 10.5px;
  color: #7da69b;
}

.cam-val {
  font-size: 11.5px;
  color: #ecfdf5;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}

.cam-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 2px;
}

.cam-action-btn {
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.24);
  background: rgba(12, 37, 32, 0.9);
  color: #cbd5e1;
  font-size: 11.5px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.cam-action-btn:hover {
  background: rgba(52, 211, 153, 0.18);
  color: #ecfdf5;
}

.cam-action-btn.primary {
  background: rgba(52, 211, 153, 0.18);
  border-color: rgba(94, 206, 144, 0.42);
  color: #6ee7b7;
}
</style>
