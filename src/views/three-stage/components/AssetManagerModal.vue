<template>
  <div v-if="open" class="modal-backdrop" @click.self="handleClose">
    <div class="manager-modal" role="dialog" aria-label="资产与分类管理">
      <div class="modal-header">
        <div>
          <h3>资产、预览图与本地缓存管理</h3>
          <p class="modal-sub">管理云端模型封面、动作分类标签及 IndexedDB 离线缓存</p>
        </div>
        <button type="button" class="close-btn" @click="handleClose">×</button>
      </div>

      <!-- Tabs + Cache summary -->
      <div class="manager-toolbar">
        <div class="tab-group">
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'animations' }"
            @click="activeTab = 'animations'"
          >
            动作管理 ({{ animations.length }})
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'models' }"
            @click="activeTab = 'models'"
          >
            模型管理 ({{ models.length }})
          </button>
        </div>

        <div class="cache-strip">
          <span class="cache-meta">
            本地缓存：{{ cacheStats.count }} 项 · {{ formatFileSize(cacheStats.totalBytes) }}
          </span>
          <button
            type="button"
            class="mini-danger-btn"
            :disabled="clearingCache || batchRunning"
            @click="handleClearCache"
          >
            {{ clearingCache ? '清理中...' : '清空缓存' }}
          </button>
        </div>
      </div>

      <!-- Optional inline token unlock when writing or deleting remote assets -->
      <div v-if="needTokenPrompt" class="token-bar">
        <input
          v-model="tokenInput"
          type="password"
          class="field-input"
          placeholder="上传预览图或删除云端资产需要验证管理员口令..."
          @keydown.enter="handleUnlockToken"
        />
        <button
          type="button"
          class="primary-btn"
          :disabled="verifyingToken || !tokenInput.trim()"
          @click="handleUnlockToken"
        >
          {{ verifyingToken ? '验证中...' : '验证解锁' }}
        </button>
      </div>

      <div v-if="statusError" class="error-strip">{{ statusError }}</div>

      <!-- Animations & Categories tab -->
      <div v-if="activeTab === 'animations'" class="manager-body">
        <div class="custom-cat-box">
          <div class="section-label">自定义动作分类</div>
          <div class="cat-add-row">
            <input
              v-model.trim="newCategoryLabel"
              type="text"
              class="field-input"
              placeholder="新增分类名称（如：武术、特技）..."
              @keydown.enter="handleAddCategory"
            />
            <button
              type="button"
              class="primary-btn"
              :disabled="!newCategoryLabel"
              @click="handleAddCategory"
            >
              新增分类
            </button>
          </div>
          <div v-if="categoryStore.customCategories.length > 0" class="custom-cat-chips">
            <span
              v-for="cat in categoryStore.customCategories"
              :key="cat.id"
              class="custom-chip"
            >
              {{ cat.label }}
              <button type="button" @click="$emit('delete-category', cat.id)">×</button>
            </span>
          </div>
        </div>

        <input
          v-model.trim="searchQuery"
          type="text"
          class="field-input"
          placeholder="筛选动作名称..."
        />

        <div class="asset-table-scroll">
          <div
            v-for="anim in filteredAnimations"
            :key="anim.id"
            class="asset-row"
          >
            <div class="asset-info">
              <span class="asset-name" :title="anim.name">{{ anim.name }}</span>
              <span class="asset-meta">
                {{ anim.source === 'remote' ? '云端' : '内置' }}
                <template v-if="anim.sizeBytes"> · {{ formatFileSize(anim.sizeBytes) }}</template>
              </span>
            </div>

            <div class="asset-controls">
              <select
                class="cat-select"
                :value="resolveAnimationCategoryId(anim.name, categoryStore)"
                @change="onCategoryChange(anim.name, $event.target.value)"
              >
                <option v-for="cat in allCategories" :key="cat.id" :value="cat.id">
                  {{ cat.label }}
                </option>
              </select>

              <button
                v-if="hasManualCategoryOverride(anim.name, categoryStore)"
                type="button"
                class="mini-ghost-btn"
                title="恢复自动分类"
                @click="$emit('set-category-override', { animName: anim.name, categoryId: null })"
              >
                重置
              </button>

              <button
                v-if="anim.source === 'remote'"
                type="button"
                class="mini-danger-btn"
                :disabled="deletingKey === anim.id"
                @click="handleDeleteRemote('animations', anim)"
              >
                {{ deletingKey === anim.id ? '删除中' : '删除' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Models & Cloud Thumbnail Backfill tab -->
      <div v-else class="manager-body">
        <!-- Cloud thumbnail batch backfill toolbar -->
        <div v-if="remoteModels.length > 0" class="backfill-bar">
          <div class="backfill-summary">
            <span class="backfill-title">云端预览图</span>
            <span class="meta-sep">·</span>
            <span class="backfill-count">
              已覆盖 {{ modelsWithCloudThumb.length }} / {{ remoteModels.length }}
            </span>
            <span class="meta-sep">·</span>
            <span :class="modelsMissingCloudThumb.length > 0 ? 'warn-text' : 'ok-text'">
              {{
                modelsMissingCloudThumb.length > 0
                  ? `缺失 ${modelsMissingCloudThumb.length} 项`
                  : '全部已配置'
              }}
            </span>
          </div>

          <div class="backfill-actions">
            <template v-if="!batchRunning">
              <button
                type="button"
                class="primary-btn compact"
                :disabled="modelsMissingCloudThumb.length === 0 || Boolean(busySingleModelId)"
                @click="startBatchBackfill(modelsMissingCloudThumb)"
              >
                一键补齐缺失 ({{ modelsMissingCloudThumb.length }})
              </button>
              <button
                type="button"
                class="mini-ghost-btn"
                :disabled="remoteModels.length === 0 || Boolean(busySingleModelId)"
                @click="startBatchBackfill(remoteModels)"
              >
                全部重生成
              </button>
            </template>
            <button
              v-else
              type="button"
              class="mini-danger-btn"
              @click="cancelBatchBackfill"
            >
              停止补齐
            </button>
          </div>
        </div>

        <!-- Live batch progress strip -->
        <div v-if="batchProgress" class="backfill-progress">
          <div class="bp-top">
            <span class="bp-label">{{ batchProgress.headline }}</span>
            <span class="bp-stage">{{ batchProgress.stageText }}</span>
          </div>
          <div class="bp-track">
            <div class="bp-bar" :style="{ width: batchProgress.percent + '%' }" />
          </div>
          <div class="bp-meta">
            <span>成功 {{ batchProgress.succeeded }}</span>
            <span class="meta-sep">·</span>
            <span :class="{ 'err-text': batchProgress.failed > 0 }">失败 {{ batchProgress.failed }}</span>
            <template v-if="batchProgress.skipped > 0">
              <span class="meta-sep">·</span>
              <span>跳过 {{ batchProgress.skipped }}</span>
            </template>
          </div>
        </div>

        <input
          v-model.trim="searchQuery"
          type="text"
          class="field-input"
          placeholder="筛选模型名称..."
        />

        <input
          ref="rowThumbInputRef"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class="hidden-file-input"
          @change="onRowCustomThumbSelected"
        />

        <div class="asset-table-scroll">
          <div
            v-for="model in filteredModels"
            :key="model.id"
            class="asset-row"
          >
            <div class="model-row-left">
              <div class="row-thumb-box">
                <img
                  v-if="getRowThumbSrc(model)"
                  :src="getRowThumbSrc(model)"
                  :alt="model.name"
                  class="row-thumb-img"
                  loading="lazy"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  @error="onRowThumbError(model)"
                />
                <svg
                  v-else
                  class="row-thumb-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  aria-hidden="true"
                >
                  <path d="M12 2L3 7v10l9 5 9-5V7l-9-5z" />
                  <path d="M3 7l9 5 9-5" />
                  <path d="M12 12v10" />
                </svg>
              </div>

              <div class="asset-info">
                <span class="asset-name" :title="model.name">{{ model.name }}</span>
                <span class="asset-meta">
                  {{ model.source === 'remote' ? '云端' : '内置' }}
                  <template v-if="model.sizeBytes"> · {{ formatFileSize(model.sizeBytes) }}</template>
                  <template v-if="model.source === 'remote'">
                    ·
                    <span :class="model.hasThumbnail ? 'ok-text' : 'warn-text'">
                      {{ model.hasThumbnail ? '已有封面' : '缺预览图' }}
                    </span>
                  </template>
                  <template v-if="rowStatusMap[model.id]">
                    · <span class="row-status-text">{{ rowStatusMap[model.id] }}</span>
                  </template>
                </span>
              </div>
            </div>

            <div class="asset-controls">
              <template v-if="model.source === 'remote'">
                <button
                  type="button"
                  class="mini-ghost-btn"
                  :disabled="batchRunning || busySingleModelId === model.id || deletingKey === model.id"
                  :title="model.hasThumbnail ? '离屏重新渲染并更新云端封面' : '离屏渲染并上传云端封面'"
                  @click="regenerateSingleModel(model)"
                >
                  {{
                    busySingleModelId === model.id
                      ? '处理中...'
                      : model.hasThumbnail
                        ? '重拍'
                        : '生成预览'
                  }}
                </button>
                <button
                  type="button"
                  class="mini-ghost-btn"
                  :disabled="batchRunning || busySingleModelId === model.id || deletingKey === model.id"
                  title="上传自定义封面图片"
                  @click="triggerRowCustomThumb(model)"
                >
                  换封面
                </button>
                <button
                  type="button"
                  class="mini-danger-btn"
                  :disabled="batchRunning || busySingleModelId === model.id || deletingKey === model.id"
                  @click="handleDeleteRemote('models', model)"
                >
                  {{ deletingKey === model.id ? '删除中' : '删除' }}
                </button>
              </template>
              <span v-else class="builtin-tag">内置只读</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import {
  clearAllCachedGlbs,
  deleteCachedGlb,
  getCacheStats
} from '../core/assetCache.js'
import {
  clearAllCachedThumbnails,
  deleteCachedThumbnail,
  getCachedThumbnail,
  getMemoryCachedThumbnail,
  putCachedThumbnail
} from '../core/modelThumbnailCache.js'
import {
  checkRemoteStorageStatus,
  deleteRemoteAsset,
  fetchAssetCatalog,
  formatFileSize,
  getAdminToken,
  isThumbnailEndpointUnsupportedError,
  uploadModelThumbnail,
  verifyAdminToken
} from '../core/assetCatalog.js'
import {
  getAllCategories,
  hasManualCategoryOverride,
  resolveAnimationCategoryId
} from '../core/animationCategories.js'
import { createModelThumbnailSession } from '../core/modelThumbnailRenderer.js'
import { imageFileToThumbnail } from '../core/thumbnailImageUtils.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  initialTab: { type: String, default: 'animations' },
  models: { type: Array, default: () => [] },
  animations: { type: Array, default: () => [] },
  categoryStore: { type: Object, required: true }
})

const emit = defineEmits([
  'close',
  'catalog-updated',
  'create-category',
  'delete-category',
  'set-category-override',
  'cache-cleared',
  'toast'
])

const activeTab = ref('animations')
const searchQuery = ref('')
const newCategoryLabel = ref('')
const cacheStats = ref({ count: 0, totalBytes: 0 })
const clearingCache = ref(false)
const deletingKey = ref(null)
const statusError = ref('')
const needTokenPrompt = ref(false)
const tokenInput = ref('')
const verifyingToken = ref(false)

const rowThumbInputRef = ref(null)
const pendingCustomModel = ref(null)
const livePreviewOverrides = ref({})
const localCachedThumbs = ref({})
const failedRowRemoteThumbs = ref({})
const rowStatusMap = ref({})

const batchRunning = ref(false)
const batchProgress = ref(null)
const busySingleModelId = ref(null)

let batchAbortController = null
let singleAbortController = null
let activeThumbSession = null
let batchRunSeq = 0

const allCategories = computed(() => getAllCategories(props.categoryStore))

const remoteModels = computed(() => props.models.filter((m) => m.source === 'remote'))

const modelsWithCloudThumb = computed(() =>
  remoteModels.value.filter((m) => Boolean(m.hasThumbnail && m.thumbnailUrl))
)

const modelsMissingCloudThumb = computed(() =>
  remoteModels.value.filter((m) => !m.hasThumbnail || !m.thumbnailUrl)
)

const filteredAnimations = computed(() => {
  const q = searchQuery.value.toLowerCase()
  if (!q) return props.animations
  return props.animations.filter((a) => a.name.toLowerCase().includes(q))
})

const filteredModels = computed(() => {
  const q = searchQuery.value.toLowerCase()
  if (!q) return props.models
  return props.models.filter((m) => m.name.toLowerCase().includes(q))
})

function getRowThumbSrc(model) {
  if (livePreviewOverrides.value[model.id]) {
    return livePreviewOverrides.value[model.id]
  }
  if (model.thumbnailUrl && !failedRowRemoteThumbs.value[model.id]) {
    return model.thumbnailUrl
  }
  return localCachedThumbs.value[model.id] || null
}

function onRowThumbError(model) {
  if (model.thumbnailUrl && !failedRowRemoteThumbs.value[model.id]) {
    failedRowRemoteThumbs.value = { ...failedRowRemoteThumbs.value, [model.id]: true }
  }
}

async function hydrateLocalRowThumbs() {
  const next = {}
  for (const m of props.models) {
    if (m.thumbnailUrl && !failedRowRemoteThumbs.value[m.id]) continue
    const mem = getMemoryCachedThumbnail(m.url)
    if (mem) {
      next[m.id] = mem
      continue
    }
    const idb = await getCachedThumbnail(m.url)
    if (idb) {
      next[m.id] = idb
    }
  }
  localCachedThumbs.value = next
}

function disposeActiveSession() {
  if (activeThumbSession) {
    activeThumbSession.dispose()
    activeThumbSession = null
  }
}

function cancelBatchBackfill() {
  batchRunSeq += 1
  if (batchAbortController) {
    batchAbortController.abort()
    batchAbortController = null
  }
  if (singleAbortController) {
    singleAbortController.abort()
    singleAbortController = null
  }
  disposeActiveSession()
  if (batchRunning.value) {
    batchRunning.value = false
    if (batchProgress.value) {
      batchProgress.value = {
        ...batchProgress.value,
        stageText: '已手动停止'
      }
    }
  }
}

async function ensureWriteAuthorized() {
  if (getAdminToken()) return true
  const status = await checkRemoteStorageStatus()
  if (!status.connected) {
    statusError.value = status.error || '无法连接到云端存储接口'
    return false
  }
  if (status.authRequired && !getAdminToken()) {
    needTokenPrompt.value = true
    statusError.value = '请先验证管理员口令后再执行云端写入操作'
    return false
  }
  return true
}

async function startBatchBackfill(targetList) {
  if (batchRunning.value || busySingleModelId.value || !targetList?.length) return
  statusError.value = ''

  const authorized = await ensureWriteAuthorized()
  if (!authorized) return

  const queue = [...targetList]
  const total = queue.length
  const runSeq = ++batchRunSeq
  batchAbortController = new AbortController()
  const signal = batchAbortController.signal

  batchRunning.value = true
  rowStatusMap.value = {}
  batchProgress.value = {
    headline: `准备补齐 ${total} 个模型预览图...`,
    stageText: '初始化离屏渲染器',
    percent: 0,
    succeeded: 0,
    failed: 0,
    skipped: 0
  }

  disposeActiveSession()
  const session = createModelThumbnailSession()
  activeThumbSession = session

  let succeeded = 0
  let failed = 0
  let skipped = 0
  let endpointUnsupported = false

  try {
    for (let i = 0; i < queue.length; i++) {
      if (runSeq !== batchRunSeq || signal.aborted) break
      const model = queue[i]
      const indexLabel = `${i + 1} / ${total}`

      const updateStage = (stageText, itemFrac = 0) => {
        if (runSeq !== batchRunSeq) return
        const overall = Math.min(99, Math.round(((i + itemFrac) / total) * 100))
        batchProgress.value = {
          headline: `正在处理 ${indexLabel} · ${model.name}`,
          stageText,
          percent: overall,
          succeeded,
          failed,
          skipped
        }
      }

      rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '处理中...' }
      updateStage('准备加载模型', 0.05)

      try {
        const rendered = await session.renderThumbnailAsset(model, signal, (p) => {
          if (p.stage === 'downloading') {
            const pct = typeof p.percent === 'number' ? p.percent : null
            updateStage(
              pct !== null ? `下载模型 ${pct}%` : '下载模型中...',
              pct !== null ? (pct / 100) * 0.65 : 0.25
            )
          } else if (p.stage === 'rendering') {
            updateStage('离屏 3D 渲染中...', 0.72)
          }
        })

        if (runSeq !== batchRunSeq || signal.aborted) break

        await putCachedThumbnail(model.url, rendered.dataUrl)
        livePreviewOverrides.value = {
          ...livePreviewOverrides.value,
          [model.id]: rendered.dataUrl
        }

        updateStage(`上传封面 (${formatFileSize(rendered.sizeBytes)})`, 0.86)
        await uploadModelThumbnail(model.name, rendered.blob)

        succeeded += 1
        rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '已上传封面' }
      } catch (err) {
        if (err?.name === 'AbortError' || runSeq !== batchRunSeq || signal.aborted) {
          break
        }
        failed += 1
        const msg = err?.message || '处理失败'
        rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '失败' }

        if (isThumbnailEndpointUnsupportedError(err)) {
          endpointUnsupported = true
          skipped = Math.max(0, total - i - 1)
          statusError.value = msg
          break
        }

        if (msg.includes('口令')) {
          needTokenPrompt.value = true
          skipped = Math.max(0, total - i - 1)
          statusError.value = msg
          break
        }

        statusError.value = `部分模型补齐失败（最近错误：${model.name} - ${msg}）`
      }
    }

    if (runSeq === batchRunSeq) {
      const doneHeadline = endpointUnsupported
        ? '后端接口未就绪，已停止批量任务'
        : signal.aborted
          ? `已停止（已完成 ${succeeded} / ${total}）`
          : `批量补齐完成（共 ${total} 项）`

      batchProgress.value = {
        headline: doneHeadline,
        stageText: failed === 0 && !signal.aborted ? '全部完成' : '请查看状态提示',
        percent: signal.aborted || endpointUnsupported ? batchProgress.value?.percent || 0 : 100,
        succeeded,
        failed,
        skipped
      }
    }

    if (succeeded > 0) {
      const catalog = await fetchAssetCatalog()
      emit('catalog-updated', catalog)
      emit('toast', `已为 ${succeeded} 个模型生成并上传云端预览图`)
      await refreshCacheStats()
    }
  } finally {
    if (activeThumbSession === session) {
      disposeActiveSession()
    }
    if (runSeq === batchRunSeq) {
      batchRunning.value = false
      batchAbortController = null
    }
  }
}

async function regenerateSingleModel(model) {
  if (batchRunning.value || busySingleModelId.value) return
  statusError.value = ''

  const authorized = await ensureWriteAuthorized()
  if (!authorized) return

  busySingleModelId.value = model.id
  rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '加载模型中...' }

  const controller = new AbortController()
  singleAbortController = controller
  const session = createModelThumbnailSession()
  try {
    const rendered = await session.renderThumbnailAsset(model, controller.signal, (p) => {
      if (p.stage === 'downloading') {
        const pct = typeof p.percent === 'number' ? ` ${p.percent}%` : ''
        rowStatusMap.value = { ...rowStatusMap.value, [model.id]: `下载中${pct}` }
      } else if (p.stage === 'rendering') {
        rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '渲染封面中...' }
      }
    })
    if (controller.signal.aborted) return

    await putCachedThumbnail(model.url, rendered.dataUrl)
    livePreviewOverrides.value = {
      ...livePreviewOverrides.value,
      [model.id]: rendered.dataUrl
    }

    rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '上传封面中...' }
    await uploadModelThumbnail(model.name, rendered.blob)

    rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '封面已更新' }
    const catalog = await fetchAssetCatalog()
    emit('catalog-updated', catalog)
    emit('toast', `已更新「${model.name}」的云端预览图`)
    await refreshCacheStats()
  } catch (err) {
    if (err?.name === 'AbortError' || controller.signal.aborted) return
    const msg = err?.message || '生成预览图失败'
    statusError.value = msg
    rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '更新失败' }
    if (msg.includes('口令')) {
      needTokenPrompt.value = true
    }
  } finally {
    session.dispose()
    if (singleAbortController === controller) {
      singleAbortController = null
    }
    busySingleModelId.value = null
  }
}

async function triggerRowCustomThumb(model) {
  if (batchRunning.value || busySingleModelId.value) return
  statusError.value = ''
  const authorized = await ensureWriteAuthorized()
  if (!authorized) return

  pendingCustomModel.value = model
  rowThumbInputRef.value?.click()
}

async function onRowCustomThumbSelected(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  const model = pendingCustomModel.value
  pendingCustomModel.value = null
  if (!file || !model) return

  statusError.value = ''
  busySingleModelId.value = model.id
  rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '裁切封面中...' }

  try {
    const normalized = await imageFileToThumbnail(file)
    await putCachedThumbnail(model.url, normalized.dataUrl)
    livePreviewOverrides.value = {
      ...livePreviewOverrides.value,
      [model.id]: normalized.dataUrl
    }

    rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '上传封面中...' }
    await uploadModelThumbnail(model.name, normalized.blob)

    rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '封面已替换' }
    const catalog = await fetchAssetCatalog()
    emit('catalog-updated', catalog)
    emit('toast', `已替换「${model.name}」的云端预览图`)
  } catch (err) {
    const msg = err?.message || '替换封面失败'
    statusError.value = msg
    rowStatusMap.value = { ...rowStatusMap.value, [model.id]: '上传失败' }
    if (msg.includes('口令')) {
      needTokenPrompt.value = true
    }
  } finally {
    busySingleModelId.value = null
  }
}

async function refreshCacheStats() {
  cacheStats.value = await getCacheStats()
}

function handleAddCategory() {
  if (!newCategoryLabel.value) return
  emit('create-category', newCategoryLabel.value)
  newCategoryLabel.value = ''
}

function onCategoryChange(animName, categoryId) {
  emit('set-category-override', { animName, categoryId })
}

async function handleUnlockToken() {
  statusError.value = ''
  verifyingToken.value = true
  try {
    await verifyAdminToken(tokenInput.value)
    tokenInput.value = ''
    needTokenPrompt.value = false
    emit('toast', '管理员口令已解锁')
  } catch (err) {
    statusError.value = err?.message || '口令校验失败'
  } finally {
    verifyingToken.value = false
  }
}

async function handleDeleteRemote(type, asset) {
  statusError.value = ''
  deletingKey.value = asset.id
  try {
    const { catalog } = await deleteRemoteAsset(type, asset.name)
    await deleteCachedGlb(asset.url)
    if (type === 'models') {
      await deleteCachedThumbnail(asset.url)
    }
    emit('catalog-updated', catalog)
    await refreshCacheStats()
  } catch (err) {
    const msg = err?.message || '删除失败'
    statusError.value = msg
    if (msg.includes('口令')) {
      needTokenPrompt.value = true
    }
  } finally {
    deletingKey.value = null
  }
}

async function handleClearCache() {
  clearingCache.value = true
  try {
    await clearAllCachedGlbs()
    await clearAllCachedThumbnails()
    localCachedThumbs.value = {}
    livePreviewOverrides.value = {}
    await refreshCacheStats()
    emit('cache-cleared')
  } finally {
    clearingCache.value = false
  }
}

function handleClose() {
  cancelBatchBackfill()
  emit('close')
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      activeTab.value = props.initialTab === 'models' ? 'models' : 'animations'
      statusError.value = ''
      searchQuery.value = ''
      batchProgress.value = null
      rowStatusMap.value = {}
      failedRowRemoteThumbs.value = {}
      void refreshCacheStats()
      void hydrateLocalRowThumbs()
    } else {
      cancelBatchBackfill()
    }
  }
)

watch(
  () => props.models,
  () => {
    if (props.open) {
      failedRowRemoteThumbs.value = {}
      void hydrateLocalRowThumbs()
    }
  }
)

onBeforeUnmount(() => {
  cancelBatchBackfill()
})
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 62;
  background: rgba(2, 10, 8, 0.74);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
}

.manager-modal {
  width: min(820px, 100%);
  max-height: min(680px, 90vh);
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

.manager-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 18px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.tab-group {
  display: flex;
  gap: 6px;
}

.tab-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.18);
  background: rgba(11, 33, 29, 0.9);
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.tab-btn.is-active {
  background: rgba(52, 211, 153, 0.2);
  border-color: rgba(94, 206, 144, 0.55);
  color: #6ee7b7;
}

.cache-strip {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cache-meta {
  font-size: 11.5px;
  color: #7da69b;
  font-variant-numeric: tabular-nums;
}

.token-bar {
  display: flex;
  gap: 8px;
  padding: 10px 18px;
  background: rgba(10, 31, 27, 0.8);
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.error-strip {
  padding: 8px 18px;
  background: rgba(248, 113, 113, 0.14);
  color: #fca5a5;
  font-size: 12px;
  line-height: 1.45;
}

.manager-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px;
}

.backfill-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(10, 30, 26, 0.88);
  border: 1px solid rgba(94, 206, 144, 0.2);
}

.backfill-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.backfill-title {
  font-weight: 600;
  color: #ecfdf5;
}

.backfill-count {
  color: #a7f3d0;
}

.meta-sep {
  color: #475569;
}

.ok-text {
  color: #6ee7b7;
}

.warn-text {
  color: #fbbf24;
}

.err-text {
  color: #fca5a5;
}

.backfill-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.backfill-progress {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(11, 34, 30, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.28);
}

.bp-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}

.bp-label {
  color: #ecfdf5;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bp-stage {
  color: #6ee7b7;
  font-size: 11.5px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.bp-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.bp-bar {
  height: 100%;
  background: linear-gradient(90deg, #34d399, #5ece90);
  transition: width 0.2s ease;
}

.bp-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #7da69b;
  font-variant-numeric: tabular-nums;
}

.hidden-file-input {
  display: none;
}

.custom-cat-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(10, 30, 26, 0.8);
  border: 1px solid rgba(94, 206, 144, 0.16);
}

.section-label {
  font-size: 12px;
  font-weight: 600;
  color: #a7f3d0;
}

.cat-add-row {
  display: flex;
  gap: 8px;
}

.custom-cat-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.custom-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(52, 211, 153, 0.14);
  border: 1px solid rgba(94, 206, 144, 0.3);
  color: #a7f3d0;
  font-size: 11.5px;
}

.custom-chip button {
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  padding: 0;
  font-size: 13px;
}

.custom-chip button:hover {
  color: #fca5a5;
}

.field-input {
  width: 100%;
  height: 33px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.24);
  background: rgba(6, 21, 18, 0.95);
  color: #ecfdf5;
  font-size: 12.5px;
  outline: none;
  box-sizing: border-box;
}

.asset-table-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.35) transparent;
}

.asset-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 11px;
  border-radius: 9px;
  background: rgba(10, 30, 26, 0.85);
  border: 1px solid rgba(94, 206, 144, 0.14);
}

.model-row-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.row-thumb-box {
  width: 36px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 6px;
  background: #071513;
  border: 1px solid rgba(94, 206, 144, 0.2);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.row-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.row-thumb-icon {
  color: rgba(94, 206, 144, 0.45);
}

.asset-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.asset-name {
  font-size: 12.5px;
  color: #ecfdf5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.asset-meta {
  font-size: 11px;
  color: #7da69b;
  font-variant-numeric: tabular-nums;
}

.row-status-text {
  color: #a7f3d0;
}

.asset-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cat-select {
  height: 28px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.24);
  background: rgba(6, 21, 18, 0.95);
  color: #d1fae5;
  font-size: 11.5px;
}

.mini-ghost-btn {
  height: 28px;
  padding: 0 9px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.25);
  background: transparent;
  color: #a7f3d0;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}

.mini-ghost-btn:hover:not(:disabled) {
  background: rgba(52, 211, 153, 0.14);
  border-color: rgba(94, 206, 144, 0.45);
}

.mini-danger-btn {
  height: 28px;
  padding: 0 9px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.34);
  background: rgba(248, 113, 113, 0.12);
  color: #fca5a5;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}

.mini-danger-btn:hover:not(:disabled) {
  background: rgba(248, 113, 113, 0.24);
}

.mini-ghost-btn:disabled,
.mini-danger-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.builtin-tag {
  font-size: 11px;
  color: #6b8f86;
}

.primary-btn {
  height: 33px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid rgba(94, 206, 144, 0.55);
  background: linear-gradient(135deg, #10b981, #059669);
  color: #031510;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.primary-btn.compact {
  height: 28px;
  padding: 0 11px;
  border-radius: 6px;
  font-size: 11.5px;
}

.primary-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}
</style>
