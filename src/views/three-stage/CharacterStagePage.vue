<template>
  <div class="character-stage-page">
    <!-- Full-viewport 3D Three.js stage -->
    <StageViewer
      ref="stageRef"
      :instances="stageInstances"
      :models="models"
      :animations="animations"
      :selected-instance-id="selectedInstanceId"
      :global-is-playing="globalIsPlaying"
      :active-combo="activeCombo"
      :left-clearance="pickerOpen ? 320 : 20"
      @select-instance="handleSelectInstance"
      @move-instance="handleMoveInstance"
      @drop-model="handleDropModel"
      @anchor-change="popoverAnchor = $event"
      @camera-change="cameraTelemetry = $event"
      @download-progress="downloadTasks = Array.isArray($event) ? $event : []"
      @combo-step-change="activeComboStatus = $event"
      @combo-complete="handleComboComplete"
      @stage-error="showToast($event)"
    />

    <!-- Top-left compact title & onstage summary pill (no pulsating dots) -->
    <header class="stage-top-badge">
      <div class="badge-brand">
        <span class="badge-title">3D 角色动作展示台</span>
        <span class="badge-sep">·</span>
        <span class="badge-count">在台 {{ stageInstances.length }} / 模型 {{ models.length }}</span>
      </div>
      <span v-if="catalogSourceHint" class="badge-hint">{{ catalogSourceHint }}</span>
    </header>

    <!-- Top-right default-collapsed CameraPanel -->
    <CameraPanel
      :telemetry="cameraTelemetry"
      @reset-camera="stageRef?.resetCamera?.()"
    />

    <!-- Empty-state guidance when no local/remote models are found -->
    <div v-if="!catalogLoading && models.length === 0" class="empty-stage-card">
      <h4>暂无已加载的 3D 角色模型</h4>
      <p>
        未能从云端存储读取模型目录，且本地 <code>public/models</code> 目录为空。你可以重试连接云端或直接导入本地 FBX / GLB 模型。
      </p>
      <div class="empty-actions">
        <button type="button" class="empty-btn" @click="refreshCatalog">
          重新获取目录
        </button>
        <button type="button" class="empty-btn primary" @click="importModalOpen = true">
          导入 FBX / GLB
        </button>
      </div>
    </div>

    <!-- Left slide-out 3D Model Gallery -->
    <ModelPickerModal
      :open="pickerOpen"
      :models="models"
      :stage-instances="stageInstances"
      @close="pickerOpen = false"
      @select-model="handlePickModel"
      @refresh-catalog="refreshCatalog"
      @open-import="importModalOpen = true"
      @open-manager-models="openManagerModal('models')"
    />

    <!-- Floating 4-orb action hub over selected character -->
    <ModelActionPopover
      :instance="selectedInstance"
      :anchor="popoverAnchor"
      :models="models"
      :animations="animations"
      :category-store="categoryStore"
      @toggle-play="handleToggleInstancePlay"
      @switch-model="handleSwitchModel"
      @switch-animation="handleSwitchAnimation"
      @rotate-instance="handleRotateInstance"
      @reset-rotation="handleResetRotation"
      @remove-instance="handleRemoveInstance"
      @open-combo="openComboForInstance"
      @open-manager="openManagerModal('animations')"
    />

    <!-- Bottom collapsible single-row ControlDock -->
    <ControlDock
      :is-playing="globalIsPlaying"
      :picker-open="pickerOpen"
      :collapsed="dockCollapsed"
      :model-count="models.length"
      :combo-preset-count="comboPresets.length"
      :download-tasks="downloadTasks"
      :active-combo-status="activeComboStatus"
      :toast-message="toastMessage"
      @toggle-play-all="globalIsPlaying = !globalIsPlaying"
      @toggle-picker="pickerOpen = !pickerOpen"
      @open-combo="openComboBuilder"
      @stop-combo="stopCombo"
      @open-import="importModalOpen = true"
      @open-manager="openManagerModal('animations')"
      @toggle-collapse="dockCollapsed = !dockCollapsed"
    />

    <!-- Modals -->
    <ComboBuilderModal
      :open="comboModalOpen"
      :animations="animations"
      :category-store="categoryStore"
      :presets="comboPresets"
      :target-instance-id="comboTargetInstance?.id || null"
      :target-model-label="comboTargetModelLabel"
      @close="comboModalOpen = false"
      @execute-combo="handleExecuteCombo"
      @save-preset="handleSaveComboPreset"
      @delete-preset="handleDeleteComboPreset"
    />

    <AssetImportModal
      :open="importModalOpen"
      :category-store="categoryStore"
      @close="importModalOpen = false"
      @uploaded="handleAssetsUploaded"
      @assign-category="handleSetCategoryOverride"
    />

    <AssetManagerModal
      :open="managerModalOpen"
      :initial-tab="managerInitialTab"
      :models="models"
      :animations="animations"
      :category-store="categoryStore"
      @close="managerModalOpen = false"
      @catalog-updated="applyCatalog"
      @create-category="handleCreateCategory"
      @delete-category="handleDeleteCategory"
      @set-category-override="handleSetCategoryOverride"
      @cache-cleared="showToast('已清空本地 GLB 与缩略图缓存')"
      @toast="showToast($event)"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import StageViewer from './components/StageViewer.vue'
import ControlDock from './components/ControlDock.vue'
import CameraPanel from './components/CameraPanel.vue'
import ModelPickerModal from './components/ModelPickerModal.vue'
import ModelActionPopover from './components/ModelActionPopover.vue'
import ComboBuilderModal from './components/ComboBuilderModal.vue'
import AssetImportModal from './components/AssetImportModal.vue'
import AssetManagerModal from './components/AssetManagerModal.vue'
import {
  MODEL_ASSETS,
  ANIMATION_ASSETS,
  fetchAssetCatalog
} from './core/assetCatalog.js'
import {
  createCustomCategory,
  deleteCustomCategory,
  loadAnimationCategoryStore,
  saveAnimationCategoryStore,
  setAnimationCategoryOverride
} from './core/animationCategories.js'
import {
  deleteComboPreset,
  loadComboPresets,
  saveComboPresets,
  upsertComboPreset
} from './core/comboPresets.js'

const stageRef = ref(null)
const models = ref([...MODEL_ASSETS])
const animations = ref([...ANIMATION_ASSETS])
const catalogLoading = ref(true)
const catalogSourceHint = ref('')

const stageInstances = ref([])
const selectedInstanceId = ref(null)
const popoverAnchor = ref(null)
const cameraTelemetry = ref(null)
const downloadTasks = ref([])

const globalIsPlaying = ref(true)
const pickerOpen = ref(false)
const dockCollapsed = ref(false)
const comboModalOpen = ref(false)
const importModalOpen = ref(false)
const managerModalOpen = ref(false)
const managerInitialTab = ref('animations')

const categoryStore = ref(loadAnimationCategoryStore())
const comboPresets = ref(loadComboPresets())
const activeCombo = ref(null)
const activeComboStatus = ref(null)
const comboTargetId = ref(null)

const toastMessage = ref('')
let toastTimer = 0
let instanceSeq = 1

const selectedInstance = computed(() =>
  stageInstances.value.find((i) => i.id === selectedInstanceId.value) || null
)

const comboTargetInstance = computed(() => {
  if (comboTargetId.value) {
    const found = stageInstances.value.find((i) => i.id === comboTargetId.value)
    if (found) return found
  }
  return selectedInstance.value || stageInstances.value[0] || null
})

const comboTargetModelLabel = computed(() => {
  const inst = comboTargetInstance.value
  if (!inst) return '舞台上暂无角色'
  return models.value.find((m) => m.id === inst.modelId)?.name || '角色'
})

function showToast(msg, duration = 2600) {
  toastMessage.value = msg
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastMessage.value = ''
  }, duration)
}

function nextInstanceId() {
  return `char_${Date.now().toString(36)}_${instanceSeq++}`
}

function pickDefaultAnimationId(animList) {
  if (!animList.length) return null
  const preferred = animList.find((a) => a.name === '街舞')
  return preferred ? preferred.id : animList[0].id
}

function ensureInitialCharacter() {
  if (stageInstances.value.length > 0 || models.value.length === 0) return
  const firstModel = models.value[0]
  const firstAnimId = pickDefaultAnimationId(animations.value)
  stageInstances.value = [
    {
      id: nextInstanceId(),
      modelId: firstModel.id,
      animationId: firstAnimId,
      position: [0, 0, 0],
      rotationY: 0,
      isPlaying: true
    }
  ]
}

function applyCatalog(catalog) {
  models.value = catalog.models || []
  animations.value = catalog.animations || []
  catalogSourceHint.value = catalog.remoteConnected ? '云端同步' : ''

  // Remove instances whose model was deleted from cloud
  const validModelIds = new Set(models.value.map((m) => m.id))
  const validAnimIds = new Set(animations.value.map((a) => a.id))
  stageInstances.value = stageInstances.value
    .filter((inst) => validModelIds.has(inst.modelId))
    .map((inst) =>
      inst.animationId && !validAnimIds.has(inst.animationId)
        ? { ...inst, animationId: null }
        : inst
    )

  if (selectedInstanceId.value && !stageInstances.value.some((i) => i.id === selectedInstanceId.value)) {
    selectedInstanceId.value = null
  }
  ensureInitialCharacter()
}

async function refreshCatalog() {
  catalogLoading.value = true
  try {
    const catalog = await fetchAssetCatalog()
    applyCatalog(catalog)
  } catch (err) {
    showToast(err?.message || '拉取云端资源目录失败')
    ensureInitialCharacter()
  } finally {
    catalogLoading.value = false
  }
}

function handleSelectInstance(id) {
  selectedInstanceId.value = id
}

function handleMoveInstance({ id, position }) {
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === id ? { ...inst, position } : inst
  )
}

function spawnModelAt(modelId, position) {
  const defaultAnimId = pickDefaultAnimationId(animations.value)
  const newInst = {
    id: nextInstanceId(),
    modelId,
    animationId: defaultAnimId,
    position,
    rotationY: 0,
    isPlaying: true
  }
  stageInstances.value = [...stageInstances.value, newInst]
  selectedInstanceId.value = newInst.id
}

function handleDropModel({ modelId, position }) {
  spawnModelAt(modelId, position)
  const name = models.value.find((m) => m.id === modelId)?.name || '模型'
  showToast(`已将「${name}」放置到舞台`)
}

function handlePickModel(model) {
  if (selectedInstanceId.value) {
    handleSwitchModel({ instanceId: selectedInstanceId.value, modelId: model.id })
    showToast(`已切换角色为「${model.name}」`)
    return
  }
  // Place neatly offset from existing characters
  const count = stageInstances.value.length
  const angle = count * 1.15
  const radius = count === 0 ? 0 : Math.min(4.2, 1.45 + Math.floor(count / 4) * 1.1)
  const pos = count === 0 ? [0, 0, 0] : [Math.cos(angle) * radius, 0, Math.sin(angle) * radius]
  spawnModelAt(model.id, pos)
  showToast(`已添加「${model.name}」到舞台`)
}

function handleToggleInstancePlay(instanceId) {
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === instanceId ? { ...inst, isPlaying: !inst.isPlaying } : inst
  )
}

function handleSwitchModel({ instanceId, modelId }) {
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === instanceId ? { ...inst, modelId } : inst
  )
}

function handleSwitchAnimation({ instanceId, animationId }) {
  if (activeCombo.value?.instanceId === instanceId) {
    activeCombo.value = null
    activeComboStatus.value = null
  }
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === instanceId ? { ...inst, animationId, isPlaying: true } : inst
  )
}

function handleRotateInstance({ instanceId, deltaRad }) {
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === instanceId ? { ...inst, rotationY: (inst.rotationY || 0) + deltaRad } : inst
  )
}

function handleResetRotation(instanceId) {
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === instanceId ? { ...inst, rotationY: 0 } : inst
  )
}

function handleRemoveInstance(instanceId) {
  if (activeCombo.value?.instanceId === instanceId) {
    activeCombo.value = null
    activeComboStatus.value = null
  }
  stageInstances.value = stageInstances.value.filter((inst) => inst.id !== instanceId)
  if (selectedInstanceId.value === instanceId) {
    selectedInstanceId.value = null
  }
}

function openComboBuilder() {
  if (stageInstances.value.length === 0) {
    showToast('请先向舞台添加一个 3D 角色')
    return
  }
  comboTargetId.value = selectedInstanceId.value || stageInstances.value[0].id
  comboModalOpen.value = true
}

function openComboForInstance(instanceId) {
  comboTargetId.value = instanceId
  comboModalOpen.value = true
}

function handleExecuteCombo({ instanceId, loop, steps }) {
  globalIsPlaying.value = true
  stageInstances.value = stageInstances.value.map((inst) =>
    inst.id === instanceId ? { ...inst, isPlaying: true } : inst
  )
  activeCombo.value = {
    instanceId,
    loop,
    steps,
    runToken: Date.now()
  }
  comboModalOpen.value = false
  showToast(`开始播放 ${steps.length} 段连招`)
}

function stopCombo() {
  activeCombo.value = null
  activeComboStatus.value = null
}

function handleComboComplete(instanceId) {
  if (activeCombo.value?.instanceId === instanceId) {
    activeCombo.value = null
    activeComboStatus.value = null
    showToast('连招播放完成')
  }
}

function handleSaveComboPreset(incoming) {
  comboPresets.value = upsertComboPreset(comboPresets.value, incoming)
  saveComboPresets(comboPresets.value)
  showToast(`已保存连招预设「${incoming.name}」`)
}

function handleDeleteComboPreset(id) {
  comboPresets.value = deleteComboPreset(comboPresets.value, id)
  saveComboPresets(comboPresets.value)
}

function handleCreateCategory(label) {
  const next = createCustomCategory(categoryStore.value, label)
  categoryStore.value = next
  saveAnimationCategoryStore(next)
}

function handleDeleteCategory(categoryId) {
  const next = deleteCustomCategory(categoryStore.value, categoryId)
  categoryStore.value = next
  saveAnimationCategoryStore(next)
}

function handleSetCategoryOverride({ animName, categoryId }) {
  const next = setAnimationCategoryOverride(categoryStore.value, animName, categoryId)
  categoryStore.value = next
  saveAnimationCategoryStore(next)
}

function openManagerModal(tab = 'animations') {
  managerInitialTab.value = tab === 'models' ? 'models' : 'animations'
  managerModalOpen.value = true
}

function handleAssetsUploaded({ saved, catalog }) {
  applyCatalog(catalog)
  if (saved.thumbnailWarning) {
    showToast(saved.thumbnailWarning, 4200)
    return
  }
  const parts = []
  if (saved.model) parts.push(`模型「${saved.model}」${saved.thumbnail ? '（含预览图）' : ''}`)
  if (saved.animation) parts.push(`动作「${saved.animation}」`)
  showToast(`上传成功：${parts.join('、')}`)
}

function onKeyDown(e) {
  const tag = e.target?.tagName?.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    globalIsPlaying.value = !globalIsPlaying.value
  } else if (e.key === 'h' || e.key === 'H') {
    dockCollapsed.value = !dockCollapsed.value
  } else if (e.key === 'Escape') {
    if (comboModalOpen.value) comboModalOpen.value = false
    else if (importModalOpen.value) importModalOpen.value = false
    else if (managerModalOpen.value) managerModalOpen.value = false
    else if (selectedInstanceId.value) selectedInstanceId.value = null
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  refreshCatalog()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  clearTimeout(toastTimer)
})
</script>

<style scoped>
.character-stage-page {
  position: relative;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  background: #061210;
  color: #e2e8f0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.stage-top-badge {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 22;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 14px;
  border-radius: 10px;
  background: rgba(6, 22, 19, 0.93);
  border: 1px solid rgba(94, 206, 144, 0.24);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
  pointer-events: auto;
}

.badge-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
}

.badge-title {
  font-weight: 600;
  color: #ecfdf5;
}

.badge-sep {
  color: #475569;
}

.badge-count {
  color: #7da69b;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.badge-hint {
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(52, 211, 153, 0.16);
  border: 1px solid rgba(94, 206, 144, 0.34);
  color: #6ee7b7;
  font-size: 10.5px;
  font-weight: 500;
}

.empty-stage-card {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 20;
  width: min(400px, calc(100vw - 40px));
  padding: 22px;
  border-radius: 14px;
  background: rgba(6, 22, 19, 0.96);
  border: 1px solid rgba(94, 206, 144, 0.28);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.58);
  text-align: center;
}

.empty-stage-card h4 {
  margin: 0 0 8px;
  font-size: 15px;
  color: #ecfdf5;
}

.empty-stage-card p {
  margin: 0 0 16px;
  font-size: 12.5px;
  line-height: 1.6;
  color: #8bb3a8;
}

.empty-stage-card code {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(15, 45, 39, 0.9);
  color: #6ee7b7;
  font-size: 11.5px;
}

.empty-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.empty-btn {
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.3);
  background: rgba(11, 34, 30, 0.92);
  color: #cbd5e1;
  font-size: 12.5px;
  cursor: pointer;
}

.empty-btn.primary {
  background: linear-gradient(135deg, #10b981, #059669);
  border-color: rgba(94, 206, 144, 0.55);
  color: #031510;
  font-weight: 600;
}
</style>
