<template>
  <div v-if="open" class="modal-backdrop" @click.self="$emit('close')">
    <div class="combo-modal" role="dialog" aria-label="动作连招编排">
      <div class="modal-header">
        <div>
          <h3>动作连招编排</h3>
          <p class="modal-sub">
            目标角色：<span class="highlight">{{ targetModelLabel }}</span> · 顺序衔接过渡播放
          </p>
        </div>
        <button type="button" class="close-btn" @click="$emit('close')">×</button>
      </div>

      <div class="combo-body">
        <!-- Left column: categorized animation library -->
        <div class="combo-col library-col">
          <div class="col-title">动作库（点击加入序列）</div>
          <div class="cat-pills">
            <button
              type="button"
              class="pill-btn"
              :class="{ 'is-active': selectedCat === 'all' }"
              @click="selectedCat = 'all'"
            >
              全部
            </button>
            <button
              v-for="cat in categories"
              :key="cat.id"
              type="button"
              class="pill-btn"
              :class="{ 'is-active': selectedCat === cat.id }"
              @click="selectedCat = cat.id"
            >
              {{ cat.label }}
            </button>
          </div>
          <input
            v-model.trim="searchQuery"
            type="text"
            class="field-input"
            placeholder="搜索动作名称..."
          />
          <div class="library-list">
            <button
              v-for="anim in filteredAnimations"
              :key="anim.id"
              type="button"
              class="lib-item"
              @click="appendStep(anim)"
            >
              <span class="lib-name">{{ anim.name }}</span>
              <span class="lib-add">+ 加入</span>
            </button>
            <div v-if="filteredAnimations.length === 0" class="empty-tip">
              暂无匹配动作
            </div>
          </div>
        </div>

        <!-- Right column: presets + active sequence editor -->
        <div class="combo-col queue-col">
          <div class="presets-section">
            <div class="col-title">已保存连招预设</div>
            <div v-if="presets.length === 0" class="preset-empty">
              暂无预设，可在下方编排并保存
            </div>
            <div v-else class="preset-chips">
              <div
                v-for="preset in presets"
                :key="preset.id"
                class="preset-chip"
                :class="{ 'is-selected': editingPresetId === preset.id }"
              >
                <button
                  type="button"
                  class="preset-load-btn"
                  @click="loadPreset(preset)"
                >
                  {{ preset.name }} ({{ preset.steps.length }})
                </button>
                <button
                  type="button"
                  class="preset-del-btn"
                  title="删除预设"
                  @click="$emit('delete-preset', preset.id)"
                >
                  ×
                </button>
              </div>
            </div>
          </div>

          <div class="queue-header">
            <div class="col-title">连招队列 ({{ steps.length }} 段)</div>
            <button
              v-if="steps.length > 0"
              type="button"
              class="text-danger-btn"
              @click="steps = []"
            >
              清空队列
            </button>
          </div>

          <div class="queue-list">
            <div v-if="steps.length === 0" class="queue-empty">
              从左侧点击动作即可按顺序添加到连招队列
            </div>
            <div
              v-for="(step, idx) in steps"
              :key="step.id"
              class="queue-row"
            >
              <span class="step-index">{{ idx + 1 }}</span>
              <span class="step-name" :title="step.animationName">{{ step.animationName }}</span>
              <div class="step-actions">
                <button type="button" :disabled="idx === 0" @click="moveStep(idx, -1)">↑</button>
                <button type="button" :disabled="idx === steps.length - 1" @click="moveStep(idx, 1)">↓</button>
                <button type="button" title="复制一段" @click="duplicateStep(idx)">⧉</button>
                <button type="button" class="del" @click="removeStep(idx)">×</button>
              </div>
            </div>
          </div>

          <div class="save-preset-row">
            <input
              v-model.trim="comboName"
              type="text"
              class="field-input"
              placeholder="输入连招名称以保存预设..."
            />
            <button
              type="button"
              class="secondary-btn"
              :disabled="!comboName || steps.length === 0"
              @click="handleSavePreset"
            >
              保存预设
            </button>
          </div>

          <div class="queue-footer">
            <label class="loop-toggle">
              <input v-model="loop" type="checkbox" />
              <span>循环播放整套连招</span>
            </label>
            <div class="footer-btns">
              <button type="button" class="secondary-btn" @click="$emit('close')">
                取消
              </button>
              <button
                type="button"
                class="primary-btn"
                :disabled="steps.length === 0 || !targetInstanceId"
                @click="handleExecute"
              >
                执行连招
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import {
  getAllCategories,
  resolveAnimationCategoryId
} from '../core/animationCategories.js'
import { createStepId } from '../core/comboPresets.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  animations: { type: Array, default: () => [] },
  categoryStore: { type: Object, required: true },
  presets: { type: Array, default: () => [] },
  targetInstanceId: { type: String, default: null },
  targetModelLabel: { type: String, default: '未选择角色' }
})

const emit = defineEmits(['close', 'execute-combo', 'save-preset', 'delete-preset'])

const selectedCat = ref('all')
const searchQuery = ref('')
const comboName = ref('')
const editingPresetId = ref(null)
const steps = ref([])
const loop = ref(true)

const categories = computed(() => getAllCategories(props.categoryStore))

const filteredAnimations = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return props.animations.filter((a) => {
    if (selectedCat.value !== 'all') {
      if (resolveAnimationCategoryId(a.name, props.categoryStore) !== selectedCat.value) {
        return false
      }
    }
    if (q && !a.name.toLowerCase().includes(q)) return false
    return true
  })
})

function appendStep(anim) {
  steps.value.push({
    id: createStepId(),
    animationId: anim.id,
    animationName: anim.name
  })
}

function moveStep(index, dir) {
  const next = index + dir
  if (next < 0 || next >= steps.value.length) return
  const arr = [...steps.value]
  const [item] = arr.splice(index, 1)
  arr.splice(next, 0, item)
  steps.value = arr
}

function duplicateStep(index) {
  const orig = steps.value[index]
  if (!orig) return
  const arr = [...steps.value]
  arr.splice(index + 1, 0, {
    ...orig,
    id: createStepId()
  })
  steps.value = arr
}

function removeStep(index) {
  steps.value.splice(index, 1)
}

function loadPreset(preset) {
  editingPresetId.value = preset.id
  comboName.value = preset.name
  loop.value = preset.loop !== false
  steps.value = preset.steps.map((s) => ({
    ...s,
    id: createStepId()
  }))
}

function handleSavePreset() {
  if (!comboName.value || steps.value.length === 0) return
  emit('save-preset', {
    id: editingPresetId.value || undefined,
    name: comboName.value,
    loop: loop.value,
    steps: steps.value.map((s) => ({
      id: s.id,
      animationId: s.animationId,
      animationName: s.animationName
    }))
  })
}

function handleExecute() {
  if (!props.targetInstanceId || steps.value.length === 0) return
  emit('execute-combo', {
    instanceId: props.targetInstanceId,
    loop: loop.value,
    steps: steps.value.map((s) => ({ ...s }))
  })
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      searchQuery.value = ''
    }
  }
)
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(2, 10, 8, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.combo-modal {
  width: min(860px, 100%);
  max-height: min(640px, 90vh);
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: #061714;
  border: 1px solid rgba(94, 206, 144, 0.3);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
  color: #e2e8f0;
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.16);
}

.modal-header h3 {
  margin: 0;
  font-size: 15px;
  color: #ecfdf5;
}

.modal-sub {
  margin: 3px 0 0;
  font-size: 12px;
  color: #7da69b;
}

.highlight {
  color: #6ee7b7;
  font-weight: 600;
}

.close-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #94a3b8;
  font-size: 19px;
  cursor: pointer;
}

.close-btn:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #ecfdf5;
}

.combo-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1fr 1.15fr;
}

.combo-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  min-height: 0;
}

.library-col {
  border-right: 1px solid rgba(94, 206, 144, 0.14);
}

.col-title {
  font-size: 12px;
  font-weight: 600;
  color: #a7f3d0;
}

.cat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.pill-btn {
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid rgba(94, 206, 144, 0.18);
  background: rgba(11, 33, 29, 0.9);
  color: #94a3b8;
  font-size: 11.5px;
  cursor: pointer;
}

.pill-btn.is-active {
  background: rgba(52, 211, 153, 0.2);
  border-color: rgba(94, 206, 144, 0.55);
  color: #6ee7b7;
}

.field-input {
  width: 100%;
  height: 34px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.24);
  background: rgba(10, 31, 27, 0.95);
  color: #ecfdf5;
  font-size: 12.5px;
  outline: none;
  box-sizing: border-box;
}

.field-input:focus {
  border-color: rgba(94, 206, 144, 0.6);
}

.library-list,
.queue-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) transparent;
}

.lib-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.12);
  background: rgba(10, 30, 26, 0.72);
  color: #e2e8f0;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}

.lib-item:hover {
  border-color: rgba(94, 206, 144, 0.45);
  background: rgba(16, 46, 40, 0.92);
}

.lib-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lib-add {
  color: #5ece90;
  font-size: 11px;
  flex-shrink: 0;
}

.presets-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preset-empty {
  font-size: 11.5px;
  color: #6b8f86;
}

.preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip {
  display: inline-flex;
  align-items: center;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.25);
  background: rgba(11, 34, 30, 0.9);
  overflow: hidden;
}

.preset-chip.is-selected {
  border-color: #5ece90;
}

.preset-load-btn {
  padding: 4px 8px;
  border: none;
  background: transparent;
  color: #a7f3d0;
  font-size: 11.5px;
  cursor: pointer;
}

.preset-del-btn {
  padding: 4px 7px;
  border: none;
  border-left: 1px solid rgba(94, 206, 144, 0.16);
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
}

.preset-del-btn:hover {
  color: #fca5a5;
}

.queue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.text-danger-btn {
  border: none;
  background: transparent;
  color: #fca5a5;
  font-size: 11.5px;
  cursor: pointer;
}

.queue-empty,
.empty-tip {
  padding: 26px 12px;
  text-align: center;
  color: #6b8f86;
  font-size: 12px;
  border: 1px dashed rgba(94, 206, 144, 0.18);
  border-radius: 10px;
}

.queue-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 8px;
  background: rgba(11, 34, 30, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.18);
}

.step-index {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: rgba(52, 211, 153, 0.2);
  color: #6ee7b7;
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.step-name {
  flex: 1;
  font-size: 12px;
  color: #ecfdf5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.step-actions {
  display: flex;
  gap: 3px;
}

.step-actions button {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.2);
  background: rgba(6, 22, 19, 0.9);
  color: #cbd5e1;
  font-size: 11.5px;
  cursor: pointer;
}

.step-actions button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.step-actions button.del:hover {
  border-color: rgba(248, 113, 113, 0.5);
  color: #fca5a5;
}

.save-preset-row {
  display: flex;
  gap: 8px;
}

.queue-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(94, 206, 144, 0.14);
}

.loop-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #cbd5e1;
  cursor: pointer;
}

.footer-btns {
  display: flex;
  gap: 8px;
}

.secondary-btn {
  height: 34px;
  padding: 0 13px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.26);
  background: rgba(11, 34, 30, 0.9);
  color: #cbd5e1;
  font-size: 12.5px;
  cursor: pointer;
  white-space: nowrap;
}

.secondary-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.primary-btn {
  height: 34px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.55);
  background: linear-gradient(135deg, #10b981, #059669);
  color: #031510;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.primary-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .combo-body {
    grid-template-columns: 1fr;
  }
  .library-col {
    border-right: none;
    border-bottom: 1px solid rgba(94, 206, 144, 0.14);
  }
}
</style>
