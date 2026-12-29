<template>
  <transition name="drawer-slide">
    <div v-if="cardMode && activeModel" class="building-card" :class="{ 'is-night': isNight }">
      <div class="card-header">
        <div class="card-title">
          <span class="card-title-icon">🏢</span>
          <span>{{ cardTitle }}</span>
        </div>
        <button
          type="button"
          class="close-card-btn"
          title="关闭"
          aria-label="关闭"
          :disabled="isBusy"
          @click="handleClose"
        >✕</button>
      </div>

      <div class="card-body">
        <template v-if="cardMode === 'selected' || cardMode === 'edit-geometry'">
          <div class="info-row">
            <span class="info-label">建筑编号</span>
            <span class="info-val font-mono">{{ activeModel.gid }}</span>
          </div>

          <div class="info-row">
            <span class="info-label">数据来源</span>
            <span class="badge" :class="sourceBadge.cls">{{ sourceBadge.text }}</span>
          </div>
        </template>

        <template v-if="cardMode === 'creating' || cardMode === 'edit-geometry'">
          <div class="info-row">
            <span class="info-label">占地面积</span>
            <span class="info-val font-mono">{{ formatArea(activeModel.areaSqm) }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">外环顶点数</span>
            <span class="info-val font-mono">{{ activeModel.vertexCount }} 个</span>
          </div>
          <div v-if="activeModel.isSelfIntersecting" class="warn-bar">
            多边形存在自相交，请拖动顶点修正后再保存
          </div>
        </template>

        <div class="info-row">
          <span class="info-label">立面风格</span>
          <span class="info-val">{{ styleLabel }}</span>
        </div>

        <div class="floor-edit-section">
          <div class="floor-edit-label">设定建筑总层数</div>
          <div class="floor-stepper">
            <button
              type="button"
              class="step-btn"
              title="减少 1 层"
              :disabled="isBusy || activeModel.floors <= 1"
              @click="$emit('change-floors', -1)"
            >−</button>
            <input
              :value="activeModel.floors"
              type="number"
              min="1"
              max="150"
              class="floor-input"
              :disabled="isBusy"
              @input="onFloorInput"
            />
            <span class="floor-unit">层</span>
            <button
              type="button"
              class="step-btn"
              title="增加 1 层"
              :disabled="isBusy || activeModel.floors >= 150"
              @click="$emit('change-floors', 1)"
            >+</button>
          </div>
          <div class="height-calc-tip">
            换算总高：<strong class="height-val">{{ activeModel.height }}</strong> 米（标准 3.0 米/层）
          </div>
        </div>
      </div>

      <!-- 选中态按钮区：保存层数 + 编辑轮廓 / 删除建筑（内联二次确认） -->
      <div v-if="cardMode === 'selected'" class="card-footer">
        <button
          type="button"
          class="save-btn"
          :disabled="isBusy"
          @click="$emit('save-floors')"
        >
          {{ isBusy ? (busyText || '正在保存...') : '保存层数修改' }}
        </button>

        <div v-if="!confirmingDelete" class="secondary-actions">
          <button
            type="button"
            class="outline-btn"
            :disabled="isBusy"
            @click="$emit('edit-geometry')"
          >编辑轮廓</button>
          <button
            type="button"
            class="danger-outline-btn"
            :disabled="isBusy"
            @click="confirmingDelete = true"
          >删除建筑</button>
        </div>

        <div v-else class="delete-confirm-bar">
          <span class="delete-confirm-text">确认软删除该建筑？</span>
          <div class="delete-confirm-btns">
            <button type="button" class="outline-btn sm" :disabled="isBusy" @click="confirmingDelete = false">
              取消
            </button>
            <button type="button" class="danger-solid-btn sm" :disabled="isBusy" @click="confirmDelete">
              {{ isBusy ? '删除中...' : '确认删除' }}
            </button>
          </div>
        </div>
      </div>

      <!-- 新增态按钮区 -->
      <div v-else-if="cardMode === 'creating'" class="card-footer">
        <div class="dual-actions">
          <button type="button" class="outline-btn" :disabled="isBusy" @click="$emit('cancel-draft')">
            重新绘制
          </button>
          <button
            type="button"
            class="save-btn"
            :disabled="isBusy || activeModel.isSelfIntersecting"
            @click="$emit('save-create')"
          >
            {{ isBusy ? (busyText || '新增中...') : '确认新增建筑' }}
          </button>
        </div>
      </div>

      <!-- 轮廓编辑态按钮区 -->
      <div v-else-if="cardMode === 'edit-geometry'" class="card-footer">
        <div class="dual-actions">
          <button type="button" class="outline-btn" :disabled="isBusy" @click="$emit('cancel-draft')">
            取消
          </button>
          <button
            type="button"
            class="save-btn"
            :disabled="isBusy || activeModel.isSelfIntersecting"
            @click="$emit('save-geometry')"
          >
            {{ isBusy ? (busyText || '保存中...') : '保存轮廓与层数' }}
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  cardMode: { type: String, default: null },
  selectedBuilding: { type: Object, default: null },
  selectedStyleLabel: { type: String, default: '' },
  draftBuilding: { type: Object, default: null },
  draftStyleLabel: { type: String, default: '' },
  isBusy: { type: Boolean, default: false },
  busyText: { type: String, default: '' },
  isNight: { type: Boolean, default: false }
})

const emit = defineEmits([
  'close',
  'change-floors',
  'input-floors',
  'save-floors',
  'edit-geometry',
  'delete-building',
  'cancel-draft',
  'save-create',
  'save-geometry'
])

const confirmingDelete = ref(false)

watch(
  () => [props.cardMode, props.selectedBuilding?.gid],
  () => {
    confirmingDelete.value = false
  }
)

const activeModel = computed(() =>
  props.cardMode === 'selected' ? props.selectedBuilding : props.draftBuilding
)

const styleLabel = computed(() =>
  props.cardMode === 'selected' ? props.selectedStyleLabel : props.draftStyleLabel
)

const cardTitle = computed(() => {
  if (props.cardMode === 'creating') return '新增建筑参数设置'
  if (props.cardMode === 'edit-geometry') return '编辑建筑轮廓与层数'
  return '建筑高度与层数编辑'
})

const sourceBadge = computed(() => {
  const src = activeModel.value?.height_src
  if (src === 'created') return { text: '用户新增', cls: 'badge-created' }
  if (src === 'edited') return { text: '用户已修改', cls: 'badge-edited' }
  return { text: '原始预估', cls: 'badge-baked' }
})

const formatArea = (sqm) => {
  const num = Number(sqm) || 0
  if (num >= 10000) return `${(num / 10000).toFixed(2)} 万㎡`
  return `${Math.round(num)} ㎡`
}

const onFloorInput = (e) => {
  emit('input-floors', e.target.value)
}

const handleClose = () => {
  if (props.cardMode === 'creating' || props.cardMode === 'edit-geometry') {
    emit('cancel-draft')
  } else {
    emit('close')
  }
}

const confirmDelete = () => {
  confirmingDelete.value = false
  emit('delete-building')
}
</script>

<style scoped>
.building-card {
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  width: 372px;
  max-width: calc(100% - 104px);
  z-index: 1015;
  padding: 16px 18px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(226, 232, 240, 0.9);
  box-shadow: 0 14px 32px -6px rgba(0, 0, 0, 0.25);
  color: #1e293b;
  user-select: none;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f1f5f9;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14.5px;
  font-weight: 700;
  color: #0f172a;
}

.card-title-icon {
  font-size: 16px;
}

.close-card-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #f1f5f9;
  color: #64748b;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
}

.close-card-btn:hover:not([disabled]) {
  background: #e2e8f0;
  color: #0f172a;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
}

.info-label {
  color: #64748b;
}

.info-val {
  color: #334155;
  font-size: 13px;
}

.font-mono {
  font-family: 'JetBrains Mono', 'Courier New', Courier, monospace;
}

.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
}

.badge-baked {
  background: #f1f5f9;
  color: #475569;
}

.badge-edited {
  background: #dbeafe;
  color: #1d4ed8;
}

.badge-created {
  background: #dcfce7;
  color: #15803d;
}

.warn-bar {
  padding: 6px 10px;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  font-size: 12px;
  font-weight: 600;
}

.floor-edit-section {
  margin-top: 2px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #edf2f7;
}

.floor-edit-label {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  margin-bottom: 8px;
}

.floor-stepper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.step-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 20px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  transition: transform 0.1s, background-color 0.1s;
}

.step-btn:hover:not([disabled]) {
  background: #f1f5f9;
}

.step-btn:active:not([disabled]) {
  transform: scale(0.94);
}

.step-btn[disabled] {
  opacity: 0.4;
  cursor: not-allowed;
}

.floor-input {
  width: 64px;
  height: 38px;
  text-align: center;
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  outline: none;
}

.floor-input:focus {
  border-color: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
}

.floor-unit {
  font-size: 14px;
  font-weight: 600;
  color: #64748b;
  margin-left: -4px;
}

.height-calc-tip {
  margin-top: 8px;
  text-align: center;
  font-size: 12px;
  color: #64748b;
}

.height-val {
  color: #2563eb;
  font-size: 14px;
}

.card-footer {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.save-btn {
  width: 100%;
  height: 40px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.3px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35);
  transition: background-color 0.15s, transform 0.1s;
}

.save-btn:hover:not([disabled]) {
  background: #1d4ed8;
}

.save-btn:active:not([disabled]) {
  transform: scale(0.98);
}

.save-btn[disabled] {
  opacity: 0.55;
  cursor: not-allowed;
}

.secondary-actions,
.dual-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.outline-btn,
.danger-outline-btn,
.danger-solid-btn {
  height: 38px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}

.outline-btn.sm,
.danger-solid-btn.sm {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
  border-radius: 8px;
}

.outline-btn {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
}

.outline-btn:hover:not([disabled]) {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

.danger-outline-btn {
  border: 1px solid #fecaca;
  background: #fff5f5;
  color: #dc2626;
}

.danger-outline-btn:hover:not([disabled]) {
  background: #fee2e2;
  border-color: #f87171;
}

.danger-solid-btn {
  border: none;
  background: #dc2626;
  color: #ffffff;
}

.danger-solid-btn:hover:not([disabled]) {
  background: #b91c1c;
}

.outline-btn[disabled],
.danger-outline-btn[disabled],
.danger-solid-btn[disabled] {
  opacity: 0.55;
  cursor: not-allowed;
}

.delete-confirm-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px 6px 12px;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fecaca;
}

.delete-confirm-text {
  font-size: 12px;
  font-weight: 600;
  color: #b91c1c;
}

.delete-confirm-btns {
  display: flex;
  gap: 6px;
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  transform: translate(-50%, 24px);
  opacity: 0;
}

/* 蓝调夜景自适应 */
.building-card.is-night {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.95) 0%, rgba(6, 22, 26, 0.97) 100%);
  border-color: rgba(94, 206, 144, 0.24);
  box-shadow: 0 14px 34px rgba(0, 10, 9, 0.68);
  color: #edf7f3;
}

.building-card.is-night .card-header {
  border-bottom-color: rgba(94, 206, 144, 0.16);
}

.building-card.is-night .card-title,
.building-card.is-night .info-val {
  color: #edf7f3;
}

.building-card.is-night .info-label,
.building-card.is-night .floor-edit-label,
.building-card.is-night .floor-unit,
.building-card.is-night .height-calc-tip {
  color: #90afa5;
}

.building-card.is-night .close-card-btn {
  background: rgba(11, 35, 33, 0.78);
  color: #bed5cd;
}

.building-card.is-night .close-card-btn:hover:not([disabled]) {
  background: rgba(94, 206, 144, 0.16);
  color: #edf7f3;
}

.building-card.is-night .badge-baked {
  background: rgba(11, 35, 33, 0.8);
  color: #bed5cd;
}

.building-card.is-night .badge-edited {
  background: rgba(16, 185, 129, 0.22);
  color: #5ece90;
}

.building-card.is-night .badge-created {
  background: rgba(52, 211, 153, 0.28);
  color: #a7f3d0;
}

.building-card.is-night .warn-bar {
  background: rgba(127, 29, 29, 0.36);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fca5a5;
}

.building-card.is-night .floor-edit-section {
  background: rgba(4, 18, 17, 0.72);
  border-color: rgba(94, 206, 144, 0.18);
}

.building-card.is-night .step-btn,
.building-card.is-night .floor-input {
  background: rgba(4, 18, 17, 0.88);
  border-color: rgba(94, 206, 144, 0.28);
  color: #edf7f3;
}

.building-card.is-night .step-btn:hover:not([disabled]) {
  background: rgba(94, 206, 144, 0.16);
}

.building-card.is-night .height-val {
  color: #5ece90;
}

.building-card.is-night .save-btn {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  color: #031712;
  font-weight: 700;
  box-shadow: 0 4px 14px rgba(52, 211, 153, 0.32);
}

.building-card.is-night .save-btn:hover:not([disabled]) {
  background: linear-gradient(160deg, #74dda2 0%, #4ade9a 100%);
}

.building-card.is-night .outline-btn {
  background: rgba(4, 18, 17, 0.72);
  border-color: rgba(94, 206, 144, 0.28);
  color: #d1fae5;
}

.building-card.is-night .outline-btn:hover:not([disabled]) {
  background: rgba(94, 206, 144, 0.14);
  border-color: rgba(94, 206, 144, 0.5);
}

.building-card.is-night .danger-outline-btn {
  background: rgba(127, 29, 29, 0.28);
  border-color: rgba(248, 113, 113, 0.42);
  color: #fca5a5;
}

.building-card.is-night .danger-outline-btn:hover:not([disabled]) {
  background: rgba(127, 29, 29, 0.44);
}

.building-card.is-night .delete-confirm-bar {
  background: rgba(127, 29, 29, 0.3);
  border-color: rgba(248, 113, 113, 0.42);
}

.building-card.is-night .delete-confirm-text {
  color: #fecaca;
}
</style>
