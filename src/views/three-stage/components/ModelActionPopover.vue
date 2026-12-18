<template>
  <div
    v-if="instance && anchor"
    class="action-popover-anchor"
    :style="{ left: anchor.x + 'px', top: anchor.y + 'px' }"
    @pointerdown.stop
  >
    <!-- Sub-panel floating above (or below when near top edge) the 4 orbs -->
    <div
      v-if="activeTab === 'model'"
      class="sub-panel model-sub-panel"
      :class="{ 'is-below': openPanelBelow }"
    >
      <div class="sub-header">
        <span class="sub-title">切换角色模型</span>
        <button
          type="button"
          class="sub-danger-btn"
          title="从舞台移除当前角色"
          @click="$emit('remove-instance', instance.id)"
        >
          移除角色
        </button>
      </div>
      <div class="sub-model-grid">
        <button
          v-for="m in models"
          :key="m.id"
          type="button"
          class="sub-model-item"
          :class="{ 'is-current': m.id === instance.modelId }"
          @click="$emit('switch-model', { instanceId: instance.id, modelId: m.id })"
        >
          <div class="sub-thumb">
            <img v-if="thumbMap[m.id]" :src="thumbMap[m.id]" :alt="m.name" />
            <span v-else class="sub-thumb-fallback">{{ m.name.slice(0, 2) }}</span>
          </div>
          <span class="sub-model-name">{{ m.name }}</span>
        </button>
      </div>
    </div>

    <div
      v-else-if="activeTab === 'action'"
      class="sub-panel action-sub-panel"
      :class="{ 'is-below': openPanelBelow }"
    >
      <div class="sub-header">
        <div class="sub-title-line">
          <span class="sub-title">{{ currentModelName }}</span>
          <span class="sub-sep">·</span>
          <span class="sub-current-anim">{{ currentAnimName }}</span>
        </div>
        <div class="sub-header-btns">
          <button
            type="button"
            class="sub-mini-btn"
            title="为此角色编排动作连招"
            @click="$emit('open-combo', instance.id)"
          >
            连招
          </button>
          <button
            type="button"
            class="sub-mini-icon"
            title="管理动作分类"
            @click="$emit('open-manager')"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="4" y1="21" x2="4" y2="14" />
              <line x1="4" y1="10" x2="4" y2="3" />
              <line x1="12" y1="21" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12" y2="3" />
              <line x1="20" y1="21" x2="20" y2="16" />
              <line x1="20" y1="12" x2="20" y2="3" />
              <line x1="1" y1="14" x2="7" y2="14" />
              <line x1="9" y1="8" x2="15" y2="8" />
              <line x1="17" y1="16" x2="23" y2="16" />
            </svg>
          </button>
          <button type="button" class="sub-mini-icon" @click="activeTab = null">
            ×
          </button>
        </div>
      </div>

      <!-- Horizontal wheel-scrollable category pills with dark custom scrollbar -->
      <div
        ref="catStripRef"
        class="cat-strip"
        @wheel.prevent="onCatStripWheel"
      >
        <button
          type="button"
          class="cat-chip"
          :class="{ 'is-active': selectedCategory === 'all' }"
          @click="selectedCategory = 'all'"
        >
          全部 <span>{{ animations.length }}</span>
        </button>
        <button
          v-for="cat in categoriesWithCount"
          :key="cat.id"
          type="button"
          class="cat-chip"
          :class="{ 'is-active': selectedCategory === cat.id }"
          @click="selectedCategory = cat.id"
        >
          {{ cat.label }} <span>{{ cat.count }}</span>
        </button>
      </div>

      <div class="anim-search-box">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          v-model.trim="animSearch"
          type="text"
          placeholder="搜索动作名称..."
        />
      </div>

      <div class="anim-list-scroll">
        <button
          type="button"
          class="anim-row"
          :class="{ 'is-current': !instance.animationId }"
          @click="$emit('switch-animation', { instanceId: instance.id, animationId: null })"
        >
          <span class="anim-row-name">静置（默认姿态）</span>
          <span class="anim-row-cat">无动作</span>
        </button>
        <button
          v-for="anim in filteredAnimations"
          :key="anim.id"
          type="button"
          class="anim-row"
          :class="{ 'is-current': instance.animationId === anim.id }"
          @click="$emit('switch-animation', { instanceId: instance.id, animationId: anim.id })"
        >
          <span class="anim-row-name" :title="anim.name">{{ anim.name }}</span>
          <span class="anim-row-cat">{{ getAnimCatLabel(anim.name) }}</span>
        </button>
        <div v-if="filteredAnimations.length === 0" class="anim-empty">
          没有匹配的动作
        </div>
      </div>
    </div>

    <div
      v-else-if="activeTab === 'rotate'"
      class="sub-panel rotate-sub-panel"
      :class="{ 'is-below': openPanelBelow }"
    >
      <div class="sub-header">
        <span class="sub-title">旋转角度设置</span>
        <span class="rot-current-deg">当前 {{ currentDeg }}°</span>
      </div>
      <div class="rot-presets">
        <button
          v-for="deg in [15, 30, 45, 90, 180]"
          :key="deg"
          type="button"
          class="rot-preset-btn"
          :class="{ 'is-active': stepDeg === deg }"
          @click="setStepDeg(deg)"
        >
          {{ deg }}°
        </button>
      </div>
      <div class="rot-custom-row">
        <label>步进角度</label>
        <input
          type="number"
          min="1"
          max="360"
          :value="stepDeg"
          @input="onStepInput"
        />
        <span>°</span>
      </div>
      <div class="rot-action-row">
        <button type="button" class="rot-btn" @click="rotateBy(-stepDeg)">
          ↺ -{{ stepDeg }}°
        </button>
        <button type="button" class="rot-btn" @click="rotateBy(stepDeg)">
          ↻ +{{ stepDeg }}°
        </button>
        <button type="button" class="rot-btn subtle" @click="$emit('reset-rotation', instance.id)">
          归零
        </button>
      </div>
    </div>

    <!-- 4 circular control orbs -->
    <div class="orb-row">
      <button
        type="button"
        class="orb-btn"
        :class="{ 'is-active': instance.isPlaying }"
        :title="instance.isPlaying ? '暂停该角色动作' : '继续播放动作'"
        @click="$emit('toggle-play', instance.id)"
      >
        <svg v-if="instance.isPlaying" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
        <svg v-else width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="7 4 20 12 7 20 7 4" />
        </svg>
        <span class="orb-label">{{ instance.isPlaying ? '暂停' : '播放' }}</span>
      </button>

      <button
        type="button"
        class="orb-btn"
        :class="{ 'is-active': activeTab === 'model' }"
        title="切换角色模型或移除"
        @click="toggleTab('model')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        </svg>
        <span class="orb-label">模型</span>
      </button>

      <button
        type="button"
        class="orb-btn"
        :class="{ 'is-active': activeTab === 'action' }"
        title="切换动作或编排连招"
        @click="toggleTab('action')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
        <span class="orb-label">动作</span>
      </button>

      <button
        type="button"
        class="orb-btn"
        :class="{ 'is-active': activeTab === 'rotate' }"
        :title="`单击旋转 +${stepDeg}°，右键设置角度`"
        @click="rotateBy(stepDeg)"
        @contextmenu.prevent="toggleTab('rotate')"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="23 4 23 10 17 10" />
          <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
        </svg>
        <span class="orb-label" @click.stop="toggleTab('rotate')">{{ stepDeg }}°</span>
      </button>

      <button
        type="button"
        class="orb-btn is-danger"
        title="从当前舞台移除该模型"
        @click="$emit('remove-instance', instance.id)"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
          <path d="M10 11v6" />
          <path d="M14 11v6" />
          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
        </svg>
        <span class="orb-label">移除</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import {
  getAllCategories,
  getCategoryLabel,
  resolveAnimationCategoryId
} from '../core/animationCategories.js'
import {
  getMemoryCachedThumbnail,
  getCachedThumbnail,
  putCachedThumbnail
} from '../core/modelThumbnailCache.js'
import { createModelThumbnailSession } from '../core/modelThumbnailRenderer.js'

const ROTATE_STEP_KEY = 'fungis-three-stage-rotate-step'

const props = defineProps({
  instance: { type: Object, default: null },
  anchor: { type: Object, default: null },
  models: { type: Array, default: () => [] },
  animations: { type: Array, default: () => [] },
  categoryStore: { type: Object, required: true }
})

const emit = defineEmits([
  'toggle-play',
  'switch-model',
  'switch-animation',
  'rotate-instance',
  'reset-rotation',
  'remove-instance',
  'open-combo',
  'open-manager'
])

const activeTab = ref(null)
const selectedCategory = ref('all')
const animSearch = ref('')
const catStripRef = ref(null)
const thumbMap = ref({})

const savedStep = Number(localStorage.getItem(ROTATE_STEP_KEY))
const stepDeg = ref(Number.isFinite(savedStep) && savedStep >= 1 && savedStep <= 360 ? savedStep : 45)

const openPanelBelow = computed(() => {
  const y = props.anchor?.y ?? 0
  if (activeTab.value === 'model') return y < 520
  if (activeTab.value === 'action') return y < 400
  if (activeTab.value === 'rotate') return y < 220
  return false
})

const allCategories = computed(() => getAllCategories(props.categoryStore))

const categoriesWithCount = computed(() => {
  const counts = new Map()
  for (const a of props.animations) {
    const cid = resolveAnimationCategoryId(a.name, props.categoryStore)
    counts.set(cid, (counts.get(cid) || 0) + 1)
  }
  return allCategories.value
    .map((c) => ({ ...c, count: counts.get(c.id) || 0 }))
    .filter((c) => c.count > 0)
})

const filteredAnimations = computed(() => {
  const q = animSearch.value.toLowerCase()
  return props.animations.filter((a) => {
    if (selectedCategory.value !== 'all') {
      const cid = resolveAnimationCategoryId(a.name, props.categoryStore)
      if (cid !== selectedCategory.value) return false
    }
    if (q && !a.name.toLowerCase().includes(q)) return false
    return true
  })
})

const currentModelName = computed(() => {
  if (!props.instance) return ''
  return props.models.find((m) => m.id === props.instance.modelId)?.name || '角色'
})

const currentAnimName = computed(() => {
  if (!props.instance?.animationId) return '静置'
  return props.animations.find((a) => a.id === props.instance.animationId)?.name || '动作'
})

const currentDeg = computed(() => {
  if (!props.instance) return 0
  const raw = Math.round(((props.instance.rotationY || 0) * 180) / Math.PI) % 360
  return raw < 0 ? raw + 360 : raw
})

function getAnimCatLabel(animName) {
  const cid = resolveAnimationCategoryId(animName, props.categoryStore)
  return getCategoryLabel(cid, allCategories.value)
}

function toggleTab(tab) {
  activeTab.value = activeTab.value === tab ? null : tab
}

function setStepDeg(deg) {
  stepDeg.value = deg
  localStorage.setItem(ROTATE_STEP_KEY, String(deg))
}

function onStepInput(e) {
  const val = Number(e.target.value)
  if (Number.isFinite(val) && val >= 1 && val <= 360) {
    setStepDeg(Math.round(val))
  }
}

function rotateBy(deg) {
  if (!props.instance) return
  emit('rotate-instance', {
    instanceId: props.instance.id,
    deltaRad: (deg * Math.PI) / 180
  })
}

function onCatStripWheel(e) {
  if (!catStripRef.value) return
  catStripRef.value.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX
}

let thumbRunId = 0
let thumbSession = null

function disposeThumbSession() {
  if (thumbSession) {
    thumbSession.dispose()
    thumbSession = null
  }
}

async function hydrateThumbs() {
  const runId = ++thumbRunId
  const next = { ...thumbMap.value }
  const missing = []

  for (const m of props.models) {
    if (next[m.id]) continue
    const mem = getMemoryCachedThumbnail(m.url)
    if (mem) {
      next[m.id] = mem
      continue
    }
    const idb = await getCachedThumbnail(m.url)
    if (runId !== thumbRunId) return
    if (idb) {
      next[m.id] = idb
    } else {
      missing.push(m)
    }
  }
  thumbMap.value = next

  if (!missing.length || runId !== thumbRunId) return

  disposeThumbSession()
  const session = createModelThumbnailSession()
  thumbSession = session
  try {
    for (const m of missing) {
      if (runId !== thumbRunId) break
      try {
        const dataUrl = await session.renderThumbnail(m)
        if (runId !== thumbRunId) break
        await putCachedThumbnail(m.url, dataUrl)
        thumbMap.value = { ...thumbMap.value, [m.id]: dataUrl }
      } catch {
        // Keep initials fallback if a thumbnail fails
      }
    }
  } finally {
    if (thumbSession === session) {
      disposeThumbSession()
    }
  }
}

watch(
  () => props.instance?.id,
  () => {
    activeTab.value = null
  }
)

watch(
  () => activeTab.value,
  (tab) => {
    if (tab === 'model') {
      hydrateThumbs()
    } else {
      thumbRunId += 1
      disposeThumbSession()
    }
  }
)

onBeforeUnmount(() => {
  thumbRunId += 1
  disposeThumbSession()
})
</script>

<style scoped>
.action-popover-anchor {
  position: absolute;
  transform: translate(-50%, -100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  z-index: 26;
  pointer-events: none;
}

.orb-row,
.sub-panel {
  pointer-events: auto;
}

.orb-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.32);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
}

.orb-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 1px solid rgba(94, 206, 144, 0.22);
  background: rgba(11, 34, 30, 0.92);
  color: #cbd5e1;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.14s ease;
}

.orb-btn:hover {
  background: rgba(52, 211, 153, 0.18);
  border-color: rgba(94, 206, 144, 0.52);
  color: #ecfdf5;
  transform: translateY(-1px);
}

.orb-btn.is-active {
  background: rgba(52, 211, 153, 0.22);
  border-color: rgba(94, 206, 144, 0.72);
  color: #6ee7b7;
}

.orb-btn.is-danger {
  border-color: rgba(248, 113, 113, 0.3);
  color: #fca5a5;
}

.orb-btn.is-danger:hover {
  background: rgba(248, 113, 113, 0.2);
  border-color: rgba(248, 113, 113, 0.65);
  color: #fee2e2;
}

.orb-label {
  font-size: 9.5px;
  line-height: 1;
}

.sub-panel {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  transform: translateX(-50%);
  border-radius: 13px;
  background: rgba(6, 21, 18, 0.96);
  border: 1px solid rgba(94, 206, 144, 0.3);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.6);
  color: #e2e8f0;
  overflow: hidden;
}

.sub-panel.is-below {
  bottom: auto;
  top: calc(100% + 10px);
}

.action-sub-panel {
  width: 316px;
}

.model-sub-panel {
  width: 372px;
  max-width: calc(100vw - 32px);
}

.rotate-sub-panel {
  width: 256px;
  padding-bottom: 10px;
}

.sub-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.sub-title-line {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 12.5px;
}

.sub-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #ecfdf5;
  white-space: nowrap;
}

.sub-sep {
  color: #475569;
}

.sub-current-anim {
  color: #5ece90;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sub-header-btns {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.sub-mini-btn {
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.35);
  background: rgba(52, 211, 153, 0.15);
  color: #a7f3d0;
  font-size: 11px;
  cursor: pointer;
}

.sub-mini-btn:hover {
  background: rgba(52, 211, 153, 0.28);
}

.sub-mini-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 15px;
}

.sub-mini-icon:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #ecfdf5;
}

.sub-danger-btn {
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.35);
  background: rgba(248, 113, 113, 0.12);
  color: #fca5a5;
  font-size: 11px;
  cursor: pointer;
}

.sub-danger-btn:hover {
  background: rgba(248, 113, 113, 0.24);
}

.cat-strip {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 8px 10px 6px;
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) rgba(6, 21, 18, 0.9);
}

.cat-strip::-webkit-scrollbar {
  height: 4px;
}

.cat-strip::-webkit-scrollbar-track {
  background: rgba(6, 21, 18, 0.9);
}

.cat-strip::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.35);
  border-radius: 999px;
}

.cat-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid rgba(94, 206, 144, 0.16);
  background: rgba(11, 33, 29, 0.85);
  color: #94a3b8;
  font-size: 11.5px;
  cursor: pointer;
}

.cat-chip span {
  font-size: 10.5px;
  opacity: 0.78;
}

.cat-chip.is-active {
  background: rgba(52, 211, 153, 0.2);
  border-color: rgba(94, 206, 144, 0.5);
  color: #6ee7b7;
}

.anim-search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 12px;
  border-top: 1px solid rgba(94, 206, 144, 0.1);
  border-bottom: 1px solid rgba(94, 206, 144, 0.12);
  color: #6b8f86;
}

.anim-search-box input {
  flex: 1;
  border: none;
  background: transparent;
  color: #ecfdf5;
  font-size: 12px;
  outline: none;
}

.anim-search-box input::placeholder {
  color: #6b8f86;
}

.anim-list-scroll {
  max-height: 224px;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) rgba(6, 21, 18, 0.9);
}

.anim-list-scroll::-webkit-scrollbar {
  width: 5px;
}

.anim-list-scroll::-webkit-scrollbar-track {
  background: rgba(6, 21, 18, 0.9);
}

.anim-list-scroll::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.35);
  border-radius: 999px;
}

.anim-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #dbeafe;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.anim-row:hover {
  background: rgba(94, 206, 144, 0.11);
}

.anim-row.is-current {
  background: rgba(52, 211, 153, 0.18);
  border-color: rgba(94, 206, 144, 0.42);
  color: #a7f3d0;
}

.anim-row-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.anim-row-cat {
  font-size: 10.5px;
  color: #7da69b;
  flex-shrink: 0;
}

.anim-empty {
  padding: 18px;
  text-align: center;
  color: #6b8f86;
  font-size: 12px;
}

.sub-model-grid {
  max-height: min(444px, calc(100vh - 220px));
  overflow-y: auto;
  padding: 9px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) rgba(6, 21, 18, 0.9);
}

.sub-model-grid::-webkit-scrollbar {
  width: 5px;
}

.sub-model-grid::-webkit-scrollbar-track {
  background: rgba(6, 21, 18, 0.9);
}

.sub-model-grid::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.35);
  border-radius: 999px;
}

.sub-model-item {
  display: flex;
  flex-direction: column;
  padding: 0;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.16);
  background: rgba(10, 31, 27, 0.9);
  color: #e2e8f0;
  overflow: hidden;
  cursor: pointer;
}

.sub-model-item:hover {
  border-color: rgba(94, 206, 144, 0.5);
}

.sub-model-item.is-current {
  border-color: #5ece90;
  box-shadow: 0 0 0 1px rgba(94, 206, 144, 0.3);
}

.sub-thumb {
  aspect-ratio: 4 / 4;
  background: #071513;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sub-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.sub-thumb-fallback {
  font-size: 13px;
  font-weight: 600;
  color: #5ece90;
}

.sub-model-name {
  padding: 5px 7px;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
  box-sizing: border-box;
  text-align: left;
}

.rot-current-deg {
  font-size: 11.5px;
  color: #6ee7b7;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.rot-presets {
  display: flex;
  gap: 5px;
  padding: 9px 12px 6px;
}

.rot-preset-btn {
  flex: 1;
  height: 26px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.18);
  background: rgba(11, 33, 29, 0.9);
  color: #cbd5e1;
  font-size: 11px;
  cursor: pointer;
}

.rot-preset-btn.is-active {
  background: rgba(52, 211, 153, 0.22);
  border-color: rgba(94, 206, 144, 0.55);
  color: #a7f3d0;
}

.rot-custom-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 8px;
  font-size: 11.5px;
  color: #94a3b8;
}

.rot-custom-row input {
  width: 64px;
  height: 26px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.25);
  background: rgba(10, 31, 27, 0.95);
  color: #ecfdf5;
  font-size: 12px;
  outline: none;
}

.rot-action-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 6px;
  padding: 0 12px;
}

.rot-btn {
  height: 29px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid rgba(94, 206, 144, 0.34);
  background: rgba(52, 211, 153, 0.15);
  color: #a7f3d0;
  font-size: 11.5px;
  cursor: pointer;
}

.rot-btn:hover {
  background: rgba(52, 211, 153, 0.28);
}

.rot-btn.subtle {
  background: rgba(11, 33, 29, 0.9);
  border-color: rgba(94, 206, 144, 0.2);
  color: #94a3b8;
}
</style>
