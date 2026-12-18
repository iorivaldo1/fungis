<template>
  <aside v-if="open" class="model-picker-drawer" aria-label="3D 模型库">
    <div class="picker-header">
      <div class="picker-title-row">
        <h3>3D 模型库</h3>
        <span class="picker-badge">{{ models.length }}</span>
      </div>
      <div class="picker-header-actions">
        <button
          type="button"
          class="picker-icon-btn"
          title="重新加载列表与预览"
          @click="handleRefresh"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        </button>
        <button
          type="button"
          class="picker-icon-btn"
          title="收起模型库"
          @click="$emit('close')"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>

    <div class="picker-search-wrap">
      <svg class="search-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        v-model.trim="searchQuery"
        type="text"
        class="picker-search-input"
        placeholder="搜索模型名称..."
      />
      <button
        v-if="searchQuery"
        type="button"
        class="search-clear-btn"
        @click="searchQuery = ''"
      >
        ×
      </button>
    </div>

    <p class="picker-tip">
      按住拖拽卡片到舞台任意位置投放
    </p>

    <div class="picker-grid-scroll">
      <div v-if="filteredModels.length === 0" class="picker-empty">
        <p>{{ models.length === 0 ? '暂无可用 3D 模型' : '没有匹配的模型' }}</p>
        <button
          v-if="models.length === 0"
          type="button"
          class="picker-empty-btn"
          @click="$emit('open-import')"
        >
          上传 FBX / GLB 模型
        </button>
      </div>

      <div v-else class="picker-grid">
        <div
          v-for="model in filteredModels"
          :key="model.id"
          class="model-card"
          :class="{ 'is-active': activeModelIds.has(model.id) }"
          draggable="true"
          @dragstart="onDragStart($event, model)"
        >
          <div class="model-thumb-box">
            <img
              v-if="thumbnails[model.id]"
              :src="thumbnails[model.id]"
              :alt="model.name"
              class="model-thumb-img"
              draggable="false"
            />
            <div v-else-if="failedThumbIds[model.id]" class="thumb-placeholder error">
              <span>预览失败</span>
              <button
                type="button"
                class="retry-mini-btn"
                @click.stop="retryThumbnail(model)"
              >
                重试
              </button>
            </div>
            <div v-else class="thumb-placeholder">
              <span class="thumb-spinner" />
            </div>

            <span v-if="activeModelIds.has(model.id)" class="onstage-tag">
              在台
            </span>
          </div>

          <div class="model-card-footer">
            <span class="model-name" :title="model.name">{{ model.name }}</span>
            <span class="model-source">{{ model.source === 'remote' ? '云端' : '内置' }}</span>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import {
  getMemoryCachedThumbnail,
  getCachedThumbnail,
  putCachedThumbnail
} from '../core/modelThumbnailCache.js'
import { createModelThumbnailSession } from '../core/modelThumbnailRenderer.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  models: { type: Array, default: () => [] },
  stageInstances: { type: Array, default: () => [] }
})

const emit = defineEmits(['close', 'select-model', 'refresh-catalog', 'open-import'])

const searchQuery = ref('')
const thumbnails = ref({})
const failedThumbIds = ref({})

let renderRunId = 0
let activeSession = null

const activeModelIds = computed(() => new Set(props.stageInstances.map((i) => i.modelId)))

const filteredModels = computed(() => {
  const q = searchQuery.value.toLowerCase()
  if (!q) return props.models
  return props.models.filter((m) => m.name.toLowerCase().includes(q))
})

function onDragStart(e, model) {
  if (!e.dataTransfer) return
  e.dataTransfer.effectAllowed = 'copy'
  e.dataTransfer.setData('application/x-fungis-model-id', model.id)
  e.dataTransfer.setData('text/plain', model.id)
}

function disposeSession() {
  if (activeSession) {
    activeSession.dispose()
    activeSession = null
  }
}

async function generateMissingThumbnails(list) {
  const currentRun = ++renderRunId
  const pending = []

  // First pass: fill from memory or IndexedDB cache
  for (const model of list) {
    if (thumbnails.value[model.id]) continue
    const mem = getMemoryCachedThumbnail(model.url)
    if (mem) {
      thumbnails.value = { ...thumbnails.value, [model.id]: mem }
      continue
    }
    const idb = await getCachedThumbnail(model.url)
    if (currentRun !== renderRunId) return
    if (idb) {
      thumbnails.value = { ...thumbnails.value, [model.id]: idb }
    } else if (!failedThumbIds.value[model.id]) {
      pending.push(model)
    }
  }

  if (!pending.length || currentRun !== renderRunId) return

  disposeSession()
  const session = createModelThumbnailSession()
  activeSession = session

  try {
    for (const model of pending) {
      if (currentRun !== renderRunId) break
      try {
        const dataUrl = await session.renderThumbnail(model)
        if (currentRun !== renderRunId) break
        await putCachedThumbnail(model.url, dataUrl)
        thumbnails.value = { ...thumbnails.value, [model.id]: dataUrl }
      } catch (err) {
        if (currentRun !== renderRunId) break
        console.warn(`[ModelPickerModal] 渲染缩略图失败 (${model.name}):`, err)
        failedThumbIds.value = { ...failedThumbIds.value, [model.id]: true }
      }
    }
  } finally {
    if (activeSession === session) {
      disposeSession()
    }
  }
}

async function retryThumbnail(model) {
  const nextFailed = { ...failedThumbIds.value }
  delete nextFailed[model.id]
  failedThumbIds.value = nextFailed
  await generateMissingThumbnails([model])
}

function handleRefresh() {
  failedThumbIds.value = {}
  emit('refresh-catalog')
  if (props.open) {
    generateMissingThumbnails(props.models)
  }
}

watch(
  () => [props.open, props.models],
  ([isOpen, list]) => {
    if (isOpen && list?.length) {
      generateMissingThumbnails(list)
    } else if (!isOpen) {
      renderRunId += 1
      disposeSession()
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  renderRunId += 1
  disposeSession()
})
</script>

<style scoped>
.model-picker-drawer {
  position: absolute;
  top: 64px;
  left: 16px;
  bottom: 92px;
  width: 296px;
  z-index: 24;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  background: rgba(6, 22, 19, 0.95);
  border: 1px solid rgba(94, 206, 144, 0.26);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  color: #e2e8f0;
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.picker-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.picker-title-row h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  color: #ecfdf5;
}

.picker-badge {
  padding: 1px 7px;
  border-radius: 6px;
  background: rgba(52, 211, 153, 0.18);
  border: 1px solid rgba(94, 206, 144, 0.3);
  color: #6ee7b7;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.picker-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.picker-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
}

.picker-icon-btn:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #ecfdf5;
}

.picker-search-wrap {
  position: relative;
  margin: 10px 12px 6px;
}

.search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: #64748b;
  pointer-events: none;
}

.picker-search-input {
  width: 100%;
  height: 32px;
  padding: 0 28px 0 30px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.22);
  background: rgba(10, 31, 27, 0.92);
  color: #ecfdf5;
  font-size: 12px;
  outline: none;
  box-sizing: border-box;
}

.picker-search-input:focus {
  border-color: rgba(94, 206, 144, 0.55);
}

.picker-search-input::placeholder {
  color: #6b8f86;
}

.search-clear-btn {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 14px;
}

.picker-tip {
  margin: 0 14px 8px;
  font-size: 11px;
  color: #7da69b;
}

.picker-grid-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 2px 12px 12px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) transparent;
}

.picker-grid-scroll::-webkit-scrollbar {
  width: 5px;
}

.picker-grid-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.picker-grid-scroll::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.3);
  border-radius: 999px;
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.model-card {
  display: flex;
  flex-direction: column;
  border-radius: 10px;
  background: rgba(10, 30, 26, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.16);
  overflow: hidden;
  cursor: grab;
  transition: border-color 0.16s ease, transform 0.14s ease, background-color 0.16s ease;
}

.model-card:hover {
  border-color: rgba(94, 206, 144, 0.5);
  background: rgba(14, 41, 36, 0.96);
  transform: translateY(-1px);
}

.model-card.is-active {
  border-color: rgba(52, 211, 153, 0.72);
  box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.25);
}

.model-thumb-box {
  position: relative;
  aspect-ratio: 3 / 4;
  background: #071513;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.model-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.thumb-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: #6b8f86;
  font-size: 11px;
}

.thumb-spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2px solid rgba(94, 206, 144, 0.2);
  border-top-color: #5ece90;
  animation: picker-spin 0.8s linear infinite;
}

@keyframes picker-spin {
  to {
    transform: rotate(360deg);
  }
}

.retry-mini-btn {
  padding: 2px 8px;
  border-radius: 5px;
  border: 1px solid rgba(94, 206, 144, 0.35);
  background: rgba(15, 45, 39, 0.9);
  color: #a7f3d0;
  font-size: 10.5px;
  cursor: pointer;
}

.onstage-tag {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(6, 28, 23, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.5);
  color: #6ee7b7;
  font-size: 10px;
  font-weight: 600;
}

.model-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding: 6px 8px;
  border-top: 1px solid rgba(94, 206, 144, 0.1);
}

.model-name {
  font-size: 11.5px;
  font-weight: 500;
  color: #e2e8f0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-source {
  font-size: 10px;
  color: #6b8f86;
  flex-shrink: 0;
}

.picker-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px 16px;
  color: #7da69b;
  font-size: 12.5px;
  text-align: center;
}

.picker-empty-btn {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.42);
  background: rgba(52, 211, 153, 0.16);
  color: #a7f3d0;
  font-size: 12px;
  cursor: pointer;
}
</style>
