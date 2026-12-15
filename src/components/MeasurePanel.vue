<template>
  <div class="hud-panel measure-control-panel">
    <!-- 量算模式双列分段卡片 -->
    <div class="hud-field">
      <span class="hud-field-label">量算模式</span>
      <div class="measure-grid">
        <button
          type="button"
          class="measure-card"
          :class="{ active: activeTool === 'distance' }"
          :aria-pressed="activeTool === 'distance'"
          @click="toggleDistance"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="4 20 10 8 16 16 22 4" />
            <circle cx="4" cy="20" r="1.5" fill="currentColor" />
            <circle cx="10" cy="8" r="1.5" fill="currentColor" />
            <circle cx="16" cy="16" r="1.5" fill="currentColor" />
            <circle cx="22" cy="4" r="1.5" fill="currentColor" />
          </svg>
          <span>距离量算</span>
        </button>

        <button
          type="button"
          class="measure-card"
          :class="{ active: activeTool === 'area' }"
          :aria-pressed="activeTool === 'area'"
          @click="toggleArea"
        >
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="12 3 4 9 7 21 17 21 20 9" />
          </svg>
          <span>面积量算</span>
        </button>
      </div>
    </div>

    <!-- 状态提示条 -->
    <div v-if="activeTool === 'distance'" class="hud-notice is-info">
      测距模式已启用：点击地图依次添加节点，双击结束测量。
    </div>
    <div v-else-if="activeTool === 'area'" class="hud-notice is-info">
      测面模式已启用：点击地图依次绘制多边形顶点，双击完成面积计算。
    </div>
    <div v-else class="hud-notice">
      选择“距离量算”或“面积量算”后，直接在地图上点击绘制。
    </div>

    <!-- 清除按钮 -->
    <button type="button" class="hud-btn hud-btn-ghost-danger clear-btn" @click="clearMeasure">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 6h18" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </svg>
      <span>清除测量图层</span>
    </button>
  </div>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { waitForTiandituComponents } from '@/utils/tiandituToken.js'
import { createPolylineTool, createPolygonTool } from '@/utils/tdtDrawTools.js'

const props = defineProps({
  map: {
    type: Object,
    default: null
  },
  title: {
    type: String,
    default: '测量工具'
  },
  theme: {
    type: String,
    default: 'dark'
  },
  defaultCollapsed: {
    type: Boolean,
    default: false
  }
})

const activeTool = ref(null)

let lineTool = null
let polygonTool = null
let boundMap = null
let isDisposed = false
let initSeq = 0

const destroyTools = () => {
  try { lineTool?.destroy?.() } catch {}
  try { polygonTool?.destroy?.() } catch {}
  try {
    lineTool?.clear?.()
    lineTool?.close?.()
  } catch {}
  try {
    polygonTool?.clear?.()
    polygonTool?.close?.()
  } catch {}
  lineTool = null
  polygonTool = null
  boundMap = null
  activeTool.value = null
}

const createToolsSync = (mapInstance) => {
  if (!mapInstance || !window.T) return false

  if (boundMap && boundMap !== mapInstance) {
    destroyTools()
  }

  if (!lineTool) {
    lineTool = createPolylineTool(mapInstance, {
      color: '#38bdf8',
      weight: 3,
      opacity: 0.9,
      showLabel: true
    })
    lineTool?.addEventListener?.('draw', () => {
      if (activeTool.value === 'distance') {
        activeTool.value = null
      }
    })
  }

  if (!polygonTool) {
    polygonTool = createPolygonTool(mapInstance, {
      color: '#38bdf8',
      weight: 3,
      opacity: 0.9,
      fillColor: '#38bdf8',
      fillOpacity: 0.22,
      showLabel: true
    })
    polygonTool?.addEventListener?.('draw', () => {
      if (activeTool.value === 'area') {
        activeTool.value = null
      }
    })
  }

  boundMap = mapInstance
  return Boolean(lineTool && polygonTool)
}

const prepareTools = async (mapInstance) => {
  if (!mapInstance || !window.T) return false
  const currentSeq = ++initSeq

  await waitForTiandituComponents(1500)
  if (isDisposed || currentSeq !== initSeq || props.map !== mapInstance) {
    return false
  }
  return createToolsSync(mapInstance)
}

watch(() => props.map, (newMap, oldMap) => {
  if (oldMap && oldMap !== newMap) {
    destroyTools()
  }
  if (newMap) {
    prepareTools(newMap)
  }
}, { immediate: true })

const toggleDistance = () => {
  if (!props.map) return
  if (!createToolsSync(props.map)) return

  if (activeTool.value === 'distance') {
    lineTool?.close?.()
    activeTool.value = null
  } else {
    polygonTool?.close?.()
    lineTool?.open?.()
    activeTool.value = 'distance'
  }
}

const toggleArea = () => {
  if (!props.map) return
  if (!createToolsSync(props.map)) return

  if (activeTool.value === 'area') {
    polygonTool?.close?.()
    activeTool.value = null
  } else {
    lineTool?.close?.()
    polygonTool?.open?.()
    activeTool.value = 'area'
  }
}

const clearMeasure = () => {
  try { lineTool?.clear?.() } catch {}
  try { polygonTool?.clear?.() } catch {}
  try { lineTool?.close?.() } catch {}
  try { polygonTool?.close?.() } catch {}
  activeTool.value = null
}

const closeTools = () => {
  try { lineTool?.close?.() } catch {}
  try { polygonTool?.close?.() } catch {}
  activeTool.value = null
}

onUnmounted(() => {
  isDisposed = true
  destroyTools()
})

defineExpose({
  clearMeasure,
  closeTools
})
</script>

<style scoped>
.measure-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.measure-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px 10px;
  border-radius: var(--hud-radius-md);
  border: 1px solid var(--hud-border-strong);
  background: var(--hud-surface);
  color: var(--hud-text-secondary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s var(--hud-ease), border-color 0.15s var(--hud-ease), color 0.15s var(--hud-ease);
}

.measure-card:hover:not(.active) {
  background: var(--hud-hover);
  color: var(--hud-text);
}

.measure-card.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.90) 0%, rgba(0, 102, 76, 0.76) 100%);
  border-color: var(--hud-accent-border);
  color: #edf7f3;
  font-weight: 600;
}

.measure-card:focus-visible {
  outline: 2px solid var(--hud-accent);
  outline-offset: 1px;
}

.measure-card.active svg {
  color: var(--hud-accent);
}

.clear-btn {
  width: 100%;
}
</style>
