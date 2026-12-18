<template>
  <div v-if="open" class="modal-backdrop" @click.self="handleClose">
    <div class="import-modal" role="dialog" aria-label="导入 FBX / GLB 资产">
      <div class="modal-header">
        <div>
          <h3>添加 3D 模型 / 动作资产</h3>
          <p class="modal-sub">
            浏览器端拆分 FBX / GLB 网格与骨骼动作，4MB 分片上传至云端对象存储
          </p>
        </div>
        <button type="button" class="close-btn" :disabled="uploading" @click="handleClose">
          ×
        </button>
      </div>

      <!-- Cloud storage connection status bar -->
      <div class="status-banner" :class="storageStatus?.connected ? 'ok' : 'warn'">
        <span class="status-text">
          <template v-if="checkingStatus">正在检测云服务器连接...</template>
          <template v-else-if="storageStatus?.connected">
            已连接云端存储（{{ storageStatus.displayLabel }}）
            <span v-if="storageStatus.authRequired" class="auth-tag">
              {{ hasVerifiedToken ? '已解锁上传权限' : '需验证管理员口令' }}
            </span>
          </template>
          <template v-else>
            {{ storageStatus?.error || '无法连接到云端存储接口' }}
          </template>
        </span>
        <button type="button" class="mini-ghost-btn" :disabled="checkingStatus" @click="probeStorage">
          重测
        </button>
      </div>

      <!-- Admin token unlock strip when required -->
      <div
        v-if="storageStatus?.connected && storageStatus.authRequired && !hasVerifiedToken"
        class="token-strip"
      >
        <input
          v-model="tokenInput"
          type="password"
          class="field-input"
          placeholder="输入管理员口令（GLB_STORAGE_TOKEN）..."
          @keydown.enter="handleVerifyToken"
        />
        <button
          type="button"
          class="primary-btn"
          :disabled="verifyingToken || !tokenInput.trim()"
          @click="handleVerifyToken"
        >
          {{ verifyingToken ? '校验中...' : '验证口令' }}
        </button>
      </div>

      <div class="import-body">
        <!-- Left: Dropzone + 3D preview -->
        <div class="import-left">
          <label
            class="file-dropzone"
            :class="{ 'has-file': Boolean(parsed), 'is-drag': dragActive }"
            @dragover.prevent="dragActive = true"
            @dragleave="dragActive = false"
            @drop.prevent="onFileDrop"
          >
            <input
              type="file"
              accept=".fbx,.glb"
              class="hidden-file-input"
              @change="onFileSelect"
            />
            <span v-if="parsing">正在解析 3D 文件与骨骼层级...</span>
            <span v-else-if="parsed">
              已加载：<strong>{{ parsed.fileName }}</strong>（{{ formatFileSize(parsed.fileSizeBytes) }}）· 点击更换
            </span>
            <span v-else>
              拖拽 <strong>.fbx</strong> 或 <strong>.glb</strong> 文件至此，或点击选择本地文件
            </span>
          </label>

          <div class="preview-wrap">
            <FbxPreviewCanvas
              ref="previewCanvasRef"
              :parsed="parsed"
              :clip-index="clipIndex"
              :is-playing="previewPlaying"
              @preview-ready="handlePreviewReady"
            />
            <button
              v-if="parsed && parsed.clips.length > 0"
              type="button"
              class="preview-play-btn"
              @click="previewPlaying = !previewPlaying"
            >
              {{ previewPlaying ? '暂停预览' : '继续预览' }}
            </button>
          </div>
        </div>

        <!-- Right: Split & naming configuration -->
        <div class="import-right">
          <div v-if="!parsed" class="right-placeholder">
            解析文件后可在此配置拆分选项：支持同时保存独立角色模型与动作骨骼 GLB、截取或自定义模型预览封面，并指定动作分类。
          </div>

          <template v-else>
            <div class="meta-chips">
              <span>网格：{{ parsed.meshCount }}</span>
              <span>骨骼：{{ parsed.boneCount }}</span>
              <span>动画轨：{{ parsed.clips.length }}</span>
            </div>

            <div v-if="parsed.repairNotes?.length" class="repair-note-line">
              <span class="repair-note-label">兼容修复</span>
              <span class="repair-note-sep">·</span>
              <span>{{ parsed.repairNotes.join(' · ') }}</span>
            </div>

            <!-- Save model section -->
            <div class="config-card">
              <label class="check-title">
                <input
                  v-model="saveModel"
                  type="checkbox"
                  :disabled="!parsed.hasModel"
                />
                <span>保存角色模型（Mesh + Rig GLB）</span>
              </label>
              <template v-if="saveModel">
                <input
                  v-model.trim="modelName"
                  type="text"
                  class="field-input"
                  placeholder="模型名称（仅限中英文、数字、下划线）"
                />

                <!-- Model cover thumbnail preview & capture controls -->
                <div class="cover-editor">
                  <div class="cover-preview-frame">
                    <img
                      v-if="thumbnailDataUrl"
                      :src="thumbnailDataUrl"
                      alt="模型预览封面"
                      class="cover-preview-img"
                      referrerpolicy="no-referrer"
                    />
                    <div v-else class="cover-preview-empty">
                      <span>{{ capturingThumb ? '截图中...' : '待生成' }}</span>
                    </div>
                  </div>

                  <div class="cover-editor-body">
                    <div class="cover-meta-line">
                      <span class="cover-meta-title">模型预览图</span>
                      <span class="cover-meta-sep">·</span>
                      <span class="cover-meta-detail">{{ thumbnailSourceLabel }}</span>
                      <template v-if="thumbnailSizeBytes > 0">
                        <span class="cover-meta-sep">·</span>
                        <span class="cover-meta-size">{{ formatFileSize(thumbnailSizeBytes) }}</span>
                      </template>
                    </div>
                    <p class="cover-hint">
                      在左侧旋转或缩放 3D 预览后可重拍当前视角，或上传自定义封面
                    </p>
                    <div class="cover-actions">
                      <button
                        type="button"
                        class="cover-btn"
                        :disabled="capturingThumb || uploading"
                        @click="captureFromPreview('manual')"
                      >
                        {{ capturingThumb ? '截图中...' : '重拍当前视角' }}
                      </button>
                      <button
                        type="button"
                        class="cover-btn"
                        :disabled="capturingThumb || uploading"
                        @click="triggerCustomThumbPicker"
                      >
                        上传封面图
                      </button>
                      <button
                        v-if="thumbnailSource === 'custom'"
                        type="button"
                        class="cover-btn subtle"
                        :disabled="capturingThumb || uploading"
                        @click="captureFromPreview('auto')"
                      >
                        恢复 3D 截图
                      </button>
                    </div>
                    <input
                      ref="customThumbInputRef"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      class="hidden-file-input"
                      @change="onCustomThumbSelect"
                    />
                  </div>
                </div>
              </template>
            </div>

            <!-- Save animation section -->
            <div class="config-card">
              <label class="check-title">
                <input
                  v-model="saveAnimation"
                  type="checkbox"
                  :disabled="parsed.clips.length === 0"
                />
                <span>保存骨骼动作（纯 Animation GLB）</span>
              </label>

              <template v-if="saveAnimation">
                <select
                  v-if="parsed.clips.length > 1"
                  v-model.number="clipIndex"
                  class="field-input"
                >
                  <option
                    v-for="clip in parsed.clips"
                    :key="clip.index"
                    :value="clip.index"
                  >
                    {{ clip.name }} ({{ clip.duration.toFixed(2) }}s / {{ clip.trackCount }} 轨)
                  </option>
                </select>

                <input
                  v-model.trim="animationName"
                  type="text"
                  class="field-input"
                  placeholder="动作名称"
                />

                <div class="cat-select-row">
                  <label>动作分类</label>
                  <select v-model="animationCategoryId" class="field-input">
                    <option value="">自动识别</option>
                    <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                      {{ cat.label }}
                    </option>
                  </select>
                </div>
              </template>
            </div>

            <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>

            <div v-if="uploadProgress" class="upload-progress-box">
              <div class="up-top">
                <span>{{ uploadProgress.label }}</span>
                <span>{{ uploadProgress.percent }}%</span>
              </div>
              <div class="up-track">
                <div class="up-bar" :style="{ width: uploadProgress.percent + '%' }" />
              </div>
              <div class="up-meta">
                分片 {{ uploadProgress.chunkIndex }}/{{ uploadProgress.totalChunks }} ·
                {{ formatFileSize(uploadProgress.loadedBytes) }} / {{ formatFileSize(uploadProgress.totalBytes) }}
              </div>
            </div>
          </template>
        </div>
      </div>

      <div class="modal-footer">
        <button type="button" class="secondary-btn" :disabled="uploading" @click="handleClose">
          关闭
        </button>
        <button
          type="button"
          class="primary-btn"
          :disabled="!canSubmit"
          @click="handleSubmit"
        >
          {{ uploading ? '拆分上传中...' : '拆分并上传到云端' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import FbxPreviewCanvas from './FbxPreviewCanvas.vue'
import {
  checkRemoteStorageStatus,
  formatFileSize,
  getAdminToken,
  uploadSplitAssets,
  verifyAdminToken
} from '../core/assetCatalog.js'
import { isValidAssetName, parseAssetFile } from '../core/fbxSplitter.js'
import { getAllCategories } from '../core/animationCategories.js'
import { imageFileToThumbnail } from '../core/thumbnailImageUtils.js'
import { putCachedThumbnail } from '../core/modelThumbnailCache.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  categoryStore: { type: Object, required: true }
})

const emit = defineEmits(['close', 'uploaded', 'assign-category'])

const previewCanvasRef = ref(null)
const customThumbInputRef = ref(null)

const storageStatus = ref(null)
const checkingStatus = ref(false)
const tokenInput = ref('')
const verifyingToken = ref(false)
const hasVerifiedToken = ref(Boolean(getAdminToken()))

const dragActive = ref(false)
const parsing = ref(false)
const parsed = ref(null)
const previewPlaying = ref(true)

const saveModel = ref(false)
const saveAnimation = ref(false)
const modelName = ref('')
const animationName = ref('')
const clipIndex = ref(0)
const animationCategoryId = ref('')

const thumbnailDataUrl = ref(null)
const thumbnailBlob = ref(null)
const thumbnailSource = ref(null) // 'auto' | 'manual' | 'custom' | null
const thumbnailSizeBytes = ref(0)
const capturingThumb = ref(false)

const uploading = ref(false)
const uploadProgress = ref(null)
const errorMsg = ref('')

const categories = computed(() => getAllCategories(props.categoryStore))

const thumbnailSourceLabel = computed(() => {
  if (thumbnailSource.value === 'custom') return '自定义封面'
  if (thumbnailSource.value === 'manual') return '当前视角重拍'
  if (thumbnailSource.value === 'auto') return '自动截取'
  return '待截取'
})

const canSubmit = computed(() => {
  if (!parsed.value || uploading.value) return false
  if (!storageStatus.value?.connected) return false
  if (storageStatus.value.authRequired && !hasVerifiedToken.value) return false
  if (!saveModel.value && !saveAnimation.value) return false
  if (saveModel.value && !isValidAssetName(modelName.value)) return false
  if (saveAnimation.value && !isValidAssetName(animationName.value)) return false
  return true
})

function resetThumbnailState() {
  thumbnailDataUrl.value = null
  thumbnailBlob.value = null
  thumbnailSource.value = null
  thumbnailSizeBytes.value = 0
  capturingThumb.value = false
}

function disposeParsed() {
  if (parsed.value) {
    parsed.value.dispose?.()
    parsed.value = null
  }
  resetThumbnailState()
}

async function captureFromPreview(source = 'auto') {
  if (!previewCanvasRef.value?.captureThumbnail || !parsed.value?.hasModel) return
  capturingThumb.value = true
  try {
    const result = await previewCanvasRef.value.captureThumbnail()
    thumbnailDataUrl.value = result.dataUrl
    thumbnailBlob.value = result.blob
    thumbnailSource.value = source
    thumbnailSizeBytes.value = result.sizeBytes
  } catch (err) {
    if (source === 'manual') {
      errorMsg.value = err?.message || '截取 3D 预览图失败'
    }
  } finally {
    capturingThumb.value = false
  }
}

function handlePreviewReady() {
  if (!parsed.value?.hasModel) return
  if (thumbnailSource.value === 'custom') return
  void captureFromPreview('auto')
}

function triggerCustomThumbPicker() {
  customThumbInputRef.value?.click()
}

async function onCustomThumbSelect(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  errorMsg.value = ''
  capturingThumb.value = true
  try {
    const result = await imageFileToThumbnail(file)
    thumbnailDataUrl.value = result.dataUrl
    thumbnailBlob.value = result.blob
    thumbnailSource.value = 'custom'
    thumbnailSizeBytes.value = result.sizeBytes
  } catch (err) {
    errorMsg.value = err?.message || '处理自定义封面图失败'
  } finally {
    capturingThumb.value = false
  }
}

async function probeStorage() {
  checkingStatus.value = true
  try {
    storageStatus.value = await checkRemoteStorageStatus()
    hasVerifiedToken.value = Boolean(getAdminToken())
  } finally {
    checkingStatus.value = false
  }
}

async function handleVerifyToken() {
  errorMsg.value = ''
  verifyingToken.value = true
  try {
    await verifyAdminToken(tokenInput.value)
    hasVerifiedToken.value = true
    tokenInput.value = ''
  } catch (err) {
    errorMsg.value = err?.message || '口令验证失败'
  } finally {
    verifyingToken.value = false
  }
}

async function processFile(file) {
  if (!file) return
  errorMsg.value = ''
  parsing.value = true
  disposeParsed()
  try {
    const res = await parseAssetFile(file)
    parsed.value = res
    saveModel.value = res.hasModel
    saveAnimation.value = res.clips.length > 0
    modelName.value = res.defaultModelName
    animationName.value = res.defaultAnimationName
    clipIndex.value = 0
    animationCategoryId.value = ''
    previewPlaying.value = true
  } catch (err) {
    errorMsg.value = err?.message || '解析 3D 文件失败'
  } finally {
    parsing.value = false
  }
}

function onFileSelect(e) {
  const file = e.target.files?.[0]
  if (file) processFile(file)
  e.target.value = ''
}

function onFileDrop(e) {
  dragActive.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) processFile(file)
}

async function handleSubmit() {
  if (!canSubmit.value || !parsed.value) return
  errorMsg.value = ''
  uploading.value = true
  uploadProgress.value = null

  try {
    // Ensure a preview thumbnail exists if the user submits immediately after load
    if (saveModel.value && !thumbnailBlob.value && previewCanvasRef.value?.captureThumbnail) {
      await captureFromPreview('auto')
    }

    const exported = await parsed.value.exportGlbs({
      saveModel: saveModel.value,
      saveAnimation: saveAnimation.value,
      modelName: modelName.value,
      animationName: animationName.value,
      clipIndex: clipIndex.value
    })

    const capturedDataUrl = saveModel.value ? thumbnailDataUrl.value : null
    const { saved, catalog } = await uploadSplitAssets(
      {
        modelGlb: exported.modelGlb,
        modelName: saveModel.value ? modelName.value : undefined,
        modelThumbnailBlob: saveModel.value ? thumbnailBlob.value : undefined,
        animationGlb: exported.animationGlb,
        animationName: saveAnimation.value ? animationName.value : undefined
      },
      (p) => {
        uploadProgress.value = p
      }
    )

    if (saved.model && capturedDataUrl) {
      const uploadedModel = catalog.models?.find((m) => m.name === saved.model)
      if (uploadedModel?.url) {
        await putCachedThumbnail(uploadedModel.url, capturedDataUrl)
      }
    }

    if (saved.animation && animationCategoryId.value) {
      emit('assign-category', {
        animName: saved.animation,
        categoryId: animationCategoryId.value
      })
    }

    emit('uploaded', { saved, catalog })
    disposeParsed()
    emit('close')
  } catch (err) {
    hasVerifiedToken.value = Boolean(getAdminToken())
    errorMsg.value = err?.message || '上传失败，请稍后重试'
  } finally {
    uploading.value = false
    uploadProgress.value = null
  }
}

function handleClose() {
  if (uploading.value) return
  disposeParsed()
  errorMsg.value = ''
  emit('close')
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      errorMsg.value = ''
      hasVerifiedToken.value = Boolean(getAdminToken())
      probeStorage()
    } else {
      disposeParsed()
    }
  }
)

watch(
  () => saveModel.value,
  (val) => {
    if (val && parsed.value?.hasModel && !thumbnailBlob.value) {
      void captureFromPreview('auto')
    }
  }
)

onBeforeUnmount(() => {
  disposeParsed()
})
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 62;
  background: rgba(2, 10, 8, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}

.import-modal {
  width: min(880px, 100%);
  max-height: min(680px, 92vh);
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: #061714;
  border: 1px solid rgba(94, 206, 144, 0.3);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.68);
  color: #e2e8f0;
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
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

.close-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #94a3b8;
  font-size: 20px;
  cursor: pointer;
}

.close-btn:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #ecfdf5;
}

.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 18px;
  font-size: 12px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.12);
}

.status-banner.ok {
  background: rgba(16, 185, 129, 0.1);
  color: #a7f3d0;
}

.status-banner.warn {
  background: rgba(245, 158, 11, 0.1);
  color: #fcd34d;
}

.auth-tag {
  margin-left: 8px;
  padding: 1px 7px;
  border-radius: 5px;
  background: rgba(6, 22, 19, 0.8);
  border: 1px solid rgba(94, 206, 144, 0.3);
  font-size: 11px;
}

.mini-ghost-btn {
  padding: 3px 10px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.28);
  background: rgba(11, 34, 30, 0.8);
  color: #cbd5e1;
  font-size: 11.5px;
  cursor: pointer;
}

.token-strip {
  display: flex;
  gap: 8px;
  padding: 10px 18px;
  background: rgba(10, 31, 27, 0.72);
  border-bottom: 1px solid rgba(94, 206, 144, 0.12);
}

.import-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 14px;
  padding: 14px 18px;
  overflow-y: auto;
}

.import-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}

.file-dropzone {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1.5px dashed rgba(94, 206, 144, 0.34);
  background: rgba(10, 30, 26, 0.72);
  color: #a7f3d0;
  font-size: 12px;
  text-align: center;
  cursor: pointer;
}

.file-dropzone.is-drag,
.file-dropzone:hover {
  border-color: #5ece90;
  background: rgba(16, 48, 42, 0.88);
}

.hidden-file-input {
  display: none;
}

.preview-wrap {
  position: relative;
  flex: 1;
  min-height: 270px;
}

.preview-play-btn {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid rgba(94, 206, 144, 0.35);
  background: rgba(6, 22, 19, 0.92);
  color: #a7f3d0;
  font-size: 11.5px;
  cursor: pointer;
}

.import-right {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.right-placeholder {
  padding: 28px 16px;
  border-radius: 10px;
  border: 1px dashed rgba(94, 206, 144, 0.2);
  color: #7da69b;
  font-size: 12.5px;
  line-height: 1.6;
}

.meta-chips {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.meta-chips span {
  padding: 3px 9px;
  border-radius: 6px;
  background: rgba(11, 34, 30, 0.9);
  border: 1px solid rgba(94, 206, 144, 0.2);
  color: #6ee7b7;
  font-size: 11.5px;
}

.repair-note-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 11.5px;
  line-height: 1.45;
  color: #7da69b;
}

.repair-note-label {
  color: #5ece90;
  font-weight: 500;
}

.repair-note-sep {
  color: #475569;
}

.config-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  background: rgba(10, 30, 26, 0.85);
  border: 1px solid rgba(94, 206, 144, 0.16);
}

.check-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: #ecfdf5;
  cursor: pointer;
}

.field-input {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.24);
  background: rgba(6, 21, 18, 0.95);
  color: #ecfdf5;
  font-size: 12.5px;
  outline: none;
  box-sizing: border-box;
}

.field-input:focus {
  border-color: #5ece90;
}

.cat-select-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: #94a3b8;
}

.cat-select-row label {
  flex-shrink: 0;
}

.error-box {
  padding: 9px 11px;
  border-radius: 8px;
  background: rgba(248, 113, 113, 0.14);
  border: 1px solid rgba(248, 113, 113, 0.36);
  color: #fca5a5;
  font-size: 12px;
}

.upload-progress-box {
  padding: 10px 12px;
  border-radius: 9px;
  background: rgba(11, 34, 30, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.28);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.up-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #a7f3d0;
}

.up-track {
  height: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.up-bar {
  height: 100%;
  background: linear-gradient(90deg, #34d399, #5ece90);
  transition: width 0.15s ease;
}

.up-meta {
  font-size: 11px;
  color: #7da69b;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid rgba(94, 206, 144, 0.14);
}

.secondary-btn {
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.25);
  background: rgba(11, 34, 30, 0.9);
  color: #cbd5e1;
  font-size: 12.5px;
  cursor: pointer;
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
  white-space: nowrap;
}

.primary-btn:disabled,
.secondary-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.cover-editor {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 2px;
  padding-top: 10px;
  border-top: 1px solid rgba(94, 206, 144, 0.12);
}

.cover-preview-frame {
  width: 66px;
  height: 88px;
  flex-shrink: 0;
  border-radius: 7px;
  background: #071513;
  border: 1px solid rgba(94, 206, 144, 0.24);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cover-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-preview-empty {
  font-size: 11px;
  color: #6b8f86;
  text-align: center;
  padding: 4px;
}

.cover-editor-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cover-meta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 11.5px;
  line-height: 1.3;
}

.cover-meta-title {
  font-weight: 600;
  color: #d1fae5;
}

.cover-meta-sep {
  color: #475569;
}

.cover-meta-detail {
  color: #6ee7b7;
}

.cover-meta-size {
  color: #7da69b;
  font-variant-numeric: tabular-nums;
}

.cover-hint {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: #7da69b;
}

.cover-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.cover-btn {
  height: 27px;
  padding: 0 10px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.32);
  background: rgba(11, 34, 30, 0.92);
  color: #a7f3d0;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.cover-btn:hover:not(:disabled) {
  background: rgba(52, 211, 153, 0.18);
  border-color: rgba(94, 206, 144, 0.56);
}

.cover-btn.subtle {
  color: #94a3b8;
  border-color: rgba(94, 206, 144, 0.18);
}

.cover-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .import-body {
    grid-template-columns: 1fr;
  }
}
</style>
