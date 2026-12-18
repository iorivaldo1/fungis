<template>
  <div v-if="open" class="modal-backdrop" @click.self="$emit('close')">
    <div class="manager-modal" role="dialog" aria-label="资产与分类管理">
      <div class="modal-header">
        <div>
          <h3>资产、分类与本地缓存管理</h3>
          <p class="modal-sub">管理云端模型/动作、自定义动作分类标签及 IndexedDB 离线缓存</p>
        </div>
        <button type="button" class="close-btn" @click="$emit('close')">×</button>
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
            :disabled="clearingCache"
            @click="handleClearCache"
          >
            {{ clearingCache ? '清理中...' : '清空缓存' }}
          </button>
        </div>
      </div>

      <!-- Optional inline token unlock when deleting remote assets -->
      <div v-if="needTokenPrompt" class="token-bar">
        <input
          v-model="tokenInput"
          type="password"
          class="field-input"
          placeholder="删除云端文件需要验证管理员口令..."
          @keydown.enter="handleUnlockToken"
        />
        <button
          type="button"
          class="primary-btn"
          :disabled="verifyingToken || !tokenInput.trim()"
          @click="handleUnlockToken"
        >
          {{ verifyingToken ? '验证中...' : '解锁删除' }}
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

      <!-- Models tab -->
      <div v-else class="manager-body">
        <input
          v-model.trim="searchQuery"
          type="text"
          class="field-input"
          placeholder="筛选模型名称..."
        />

        <div class="asset-table-scroll">
          <div
            v-for="model in filteredModels"
            :key="model.id"
            class="asset-row"
          >
            <div class="asset-info">
              <span class="asset-name" :title="model.name">{{ model.name }}</span>
              <span class="asset-meta">
                {{ model.source === 'remote' ? '云端' : '内置' }}
                <template v-if="model.sizeBytes"> · {{ formatFileSize(model.sizeBytes) }}</template>
              </span>
            </div>

            <div class="asset-controls">
              <button
                v-if="model.source === 'remote'"
                type="button"
                class="mini-danger-btn"
                :disabled="deletingKey === model.id"
                @click="handleDeleteRemote('models', model)"
              >
                {{ deletingKey === model.id ? '删除中' : '删除' }}
              </button>
              <span v-else class="builtin-tag">内置只读</span>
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
  clearAllCachedGlbs,
  deleteCachedGlb,
  getCacheStats
} from '../core/assetCache.js'
import {
  clearAllCachedThumbnails,
  deleteCachedThumbnail
} from '../core/modelThumbnailCache.js'
import {
  deleteRemoteAsset,
  formatFileSize,
  verifyAdminToken
} from '../core/assetCatalog.js'
import {
  getAllCategories,
  hasManualCategoryOverride,
  resolveAnimationCategoryId
} from '../core/animationCategories.js'

const props = defineProps({
  open: { type: Boolean, default: false },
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
  'cache-cleared'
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

const allCategories = computed(() => getAllCategories(props.categoryStore))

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
    await refreshCacheStats()
    emit('cache-cleared')
  } finally {
    clearingCache.value = false
  }
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      statusError.value = ''
      searchQuery.value = ''
      refreshCacheStats()
    }
  }
)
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
  width: min(760px, 100%);
  max-height: min(650px, 90vh);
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
}

.manager-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 18px;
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
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.25);
  background: transparent;
  color: #a7f3d0;
  font-size: 11.5px;
  cursor: pointer;
}

.mini-danger-btn {
  height: 28px;
  padding: 0 9px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.34);
  background: rgba(248, 113, 113, 0.12);
  color: #fca5a5;
  font-size: 11.5px;
  cursor: pointer;
}

.mini-danger-btn:hover {
  background: rgba(248, 113, 113, 0.24);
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

.primary-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}
</style>
