<template>
  <div class="hud-panel shp-control-panel">
    <!-- 隐藏的文件 / 文件夹选择器 -->
    <input
      type="file"
      ref="fileInputRef"
      @change="handleFileInputChange"
      accept=".shp,.dbf,.prj,.cpg,.shx,.zip"
      multiple
      style="display: none;"
    />
    <input
      type="file"
      ref="folderInputRef"
      @change="handleFileInputChange"
      webkitdirectory
      style="display: none;"
    />

    <!-- 拖拽导入区 -->
    <div
      class="hud-dropzone"
      :class="{ dragging: isDraggingOver }"
      @dragover.prevent="isDraggingOver = true"
      @dragleave.prevent="isDraggingOver = false"
      @drop.prevent="handleDrop"
    >
      <div class="dropzone-actions">
        <button type="button" class="hud-btn hud-btn-primary drop-primary" @click="triggerFileInput" :disabled="isLoading">
          <svg v-if="isLoading" class="spin-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span>{{ isLoading ? '正在解析...' : '选择 SHP / ZIP' }}</span>
        </button>

        <button type="button" class="hud-btn" @click="triggerFolderInput" :disabled="isLoading" title="选择包含 SHP 的文件夹">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
          </svg>
          <span>文件夹</span>
        </button>
      </div>
      <div class="dropzone-hint">拖拽 .shp / .dbf / .prj 或 ZIP 压缩包至此</div>
    </div>

    <!-- 内联错误提示 -->
    <div v-if="errorMsg" class="hud-notice is-error" role="alert">
      {{ errorMsg }}
    </div>

    <!-- 空状态 -->
    <div v-if="layers.length === 0" class="hud-empty">
      暂未加载 SHP 矢量图层。支持多选同名辅助文件（.dbf / .prj）或直接拖入文件夹与 ZIP 包。
    </div>

    <!-- 已加载图层列表 -->
    <div v-else class="hud-section">
      <div class="hud-section-head">
        <span class="hud-section-title">已加载图层</span>
        <span class="layer-total">{{ layers.length }} 个图层</span>
      </div>

      <div class="vector-layer-list">
        <div v-for="layer in layers" :key="layer.id" class="vector-layer-item">
          <div class="layer-top-row">
            <label class="hud-switch sm" title="显示/隐藏整个图层">
              <input
                type="checkbox"
                v-model="layer.visible"
                @change="handleToggleVisible(layer)"
              />
              <span class="hud-switch-track"></span>
            </label>

            <span class="color-swatch" :style="{ backgroundColor: layer.color }"></span>

            <div class="layer-meta" :title="layer.name">
              <span class="layer-name">{{ layer.name }}</span>
              <span class="layer-count">{{ layer.featureCount }} 要素</span>
            </div>

            <div class="layer-actions">
              <button
                type="button"
                class="hud-icon-btn"
                :class="{ active: isTableVisible && activeTableLayer?.id === layer.id }"
                title="查看/关闭属性表"
                @click="handleToggleTable(layer)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </button>
              <button
                type="button"
                class="hud-icon-btn"
                title="定位到图层范围"
                @click="handleFocus(layer)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="12" y1="8" x2="12" y2="16" />
                  <line x1="8" y1="12" x2="16" y2="12" />
                </svg>
              </button>
              <button
                type="button"
                class="hud-icon-btn danger"
                title="删除图层"
                @click="handleDelete(layer)"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
              </button>
            </div>
          </div>

          <!-- 样式控制：面填充 / 边界线 -->
          <div class="layer-style-grid">
            <div class="style-row" :class="{ 'is-disabled': !layer.supportsFill }">
              <label class="hud-switch sm" title="显示/隐藏面填充">
                <input
                  type="checkbox"
                  v-model="layer.style.fill.show"
                  :disabled="!layer.supportsFill"
                  @change="handleStyleCommit(layer)"
                />
                <span class="hud-switch-track"></span>
              </label>
              <span class="style-label">面</span>
              <div class="hud-segmented sm style-seg">
                <button
                  type="button"
                  class="hud-seg-btn"
                  :class="{ active: layer.style.fill.colorMode !== SHP_COLOR_MODES.RANDOM }"
                  :disabled="!layer.supportsFill"
                  @click="setColorMode(layer, 'fill', SHP_COLOR_MODES.UNIFORM)"
                >统一</button>
                <button
                  type="button"
                  class="hud-seg-btn"
                  :class="{ active: layer.style.fill.colorMode === SHP_COLOR_MODES.RANDOM }"
                  :disabled="!layer.supportsFill"
                  @click="setColorMode(layer, 'fill', SHP_COLOR_MODES.RANDOM)"
                >随机</button>
              </div>
              <input
                type="range"
                class="hud-slider"
                min="0"
                max="1"
                step="0.05"
                v-model.number="layer.style.fill.opacity"
                :disabled="!layer.supportsFill || !layer.style.fill.show"
                title="面填充透明度"
                @input="handleStyleInput(layer)"
                @change="handleStyleCommit(layer)"
              />
              <span class="opacity-val">{{ Math.round((layer.style.fill.opacity || 0) * 100) }}%</span>
            </div>

            <div class="style-row" :class="{ 'is-disabled': !layer.supportsStroke }">
              <label class="hud-switch sm" title="显示/隐藏边界线">
                <input
                  type="checkbox"
                  v-model="layer.style.stroke.show"
                  :disabled="!layer.supportsStroke"
                  @change="handleStyleCommit(layer)"
                />
                <span class="hud-switch-track"></span>
              </label>
              <span class="style-label">边</span>
              <div class="hud-segmented sm style-seg">
                <button
                  type="button"
                  class="hud-seg-btn"
                  :class="{ active: layer.style.stroke.colorMode !== SHP_COLOR_MODES.RANDOM }"
                  :disabled="!layer.supportsStroke"
                  @click="setColorMode(layer, 'stroke', SHP_COLOR_MODES.UNIFORM)"
                >统一</button>
                <button
                  type="button"
                  class="hud-seg-btn"
                  :class="{ active: layer.style.stroke.colorMode === SHP_COLOR_MODES.RANDOM }"
                  :disabled="!layer.supportsStroke"
                  @click="setColorMode(layer, 'stroke', SHP_COLOR_MODES.RANDOM)"
                >随机</button>
              </div>
              <input
                type="range"
                class="hud-slider"
                min="0"
                max="1"
                step="0.05"
                v-model.number="layer.style.stroke.opacity"
                :disabled="!layer.supportsStroke || !layer.style.stroke.show"
                title="边界线透明度"
                @input="handleStyleInput(layer)"
                @change="handleStyleCommit(layer)"
              />
              <span class="opacity-val">{{ Math.round((layer.style.stroke.opacity || 0) * 100) }}%</span>
            </div>
          </div>
        </div>
      </div>

      <button type="button" class="hud-btn hud-btn-ghost-danger clear-all-btn" @click="handleClearAll">
        清空全部 SHP 图层
      </button>
    </div>

    <!-- 可拖拽与缩放的 SHP 属性表弹窗 -->
    <ShpAttributeTable
      ref="shpTableRef"
      v-model:visible="isTableVisible"
      :layer="activeTableLayer"
      theme="dark"
      @focus-feature="handleFocusFeature"
      @toggle-label-field="handleToggleLabelField"
      @toggle-layer="handleToggleVisible"
    />

    <!-- SHP 坐标系确认与设置弹窗 -->
    <ShpCrsModal
      v-model:visible="isCrsModalVisible"
      :layer-data="currentCrsLayer"
      :default-crs="defaultCrs"
      theme="dark"
      @confirm="handleCrsConfirm"
      @cancel="handleCrsCancel"
    />
  </div>
</template>

<script setup>
import { ref, nextTick } from 'vue'
import shp, { parseShp, parseDbf, combine } from 'shpjs'
import { ensureWgs84GeoJson, getDefaultLayerStyle, SHP_COLOR_MODES } from '@/utils/shpMapRenderer.js'
import ShpAttributeTable from '@/components/ShpAttributeTable.vue'
import ShpCrsModal from '@/components/ShpCrsModal.vue'

const props = defineProps({
  title: {
    type: String,
    default: 'SHP 图层管理'
  },
  theme: {
    type: String,
    default: 'dark'
  },
  defaultCollapsed: {
    type: Boolean,
    default: false
  },
  defaultCrs: {
    type: String,
    default: 'wgs84' // 'wgs84' | 'bd09' | 'gcj02'
  }
})

const emit = defineEmits(['add-layer', 'toggle-layer', 'delete-layer', 'focus-layer', 'clear-all', 'focus-feature', 'toggle-label-field', 'change-layer-style'])

const isLoading = ref(false)
const layers = ref([])
const errorMsg = ref('')

const colorPalette = [
  '#38bdf8', '#10b981', '#f59e0b', '#a78bfa', '#f43f5e',
  '#06b6d4', '#84cc16', '#fb923c', '#818cf8', '#ec4899'
]
let colorIndex = 0

const getRandomColor = () => {
  const color = colorPalette[colorIndex % colorPalette.length]
  colorIndex++
  return color
}

const isDraggingOver = ref(false)
const fileInputRef = ref(null)
const folderInputRef = ref(null)

const isCrsModalVisible = ref(false)
const currentCrsLayer = ref(null)
const pendingShpQueue = ref([])

const triggerFileInput = () => {
  errorMsg.value = ''
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
    fileInputRef.value.click()
  }
}

const triggerFolderInput = () => {
  errorMsg.value = ''
  if (folderInputRef.value) {
    folderInputRef.value.value = ''
    folderInputRef.value.click()
  }
}

const handleFileInputChange = (event) => {
  const files = Array.from(event.target.files || [])
  if (files.length > 0) {
    processSelectedFiles(files)
  }
}

const handleDrop = async (event) => {
  isDraggingOver.value = false
  errorMsg.value = ''
  const items = Array.from(event.dataTransfer.items || [])
  const fileList = []

  const readEntry = async (entry) => {
    if (entry.isFile) {
      return new Promise(resolve => entry.file(f => { fileList.push(f); resolve() }))
    } else if (entry.isDirectory) {
      const reader = entry.createReader()
      const entries = await new Promise(resolve => reader.readEntries(resolve))
      for (const child of entries) {
        await readEntry(child)
      }
    }
  }

  for (const item of items) {
    if (item.webkitGetAsEntry) {
      const entry = item.webkitGetAsEntry()
      if (entry) await readEntry(entry)
    } else if (item.kind === 'file') {
      const file = item.getAsFile()
      if (file) fileList.push(file)
    }
  }

  if (fileList.length > 0) {
    processSelectedFiles(fileList)
  }
}

const processSelectedFiles = async (files) => {
  if (!files || files.length === 0) return

  errorMsg.value = ''
  isLoading.value = true
  try {
    const zipFiles = files.filter(f => f.name.toLowerCase().endsWith('.zip'))
    const shpFiles = files.filter(f => f.name.toLowerCase().endsWith('.shp'))
    const dbfFiles = files.filter(f => f.name.toLowerCase().endsWith('.dbf'))
    const prjFiles = files.filter(f => f.name.toLowerCase().endsWith('.prj'))

    if (zipFiles.length === 0 && shpFiles.length === 0) {
      errorMsg.value = '未检测到有效的 .shp 或 .zip 文件'
      return
    }

    const parseZipFn = shp.parseZip || (shp.default && shp.default.parseZip) || shp
    const parseShpFn = parseShp || shp.parseShp || (shp.default && shp.default.parseShp)
    const parseDbfFn = parseDbf || shp.parseDbf || (shp.default && shp.default.parseDbf)
    const combineFn = combine || shp.combine || (shp.default && shp.default.combine)

    const parsedQueue = []

    for (const zipFile of zipFiles) {
      const buffer = await zipFile.arrayBuffer()
      const parsed = await parseZipFn(buffer)
      const geojsonList = Array.isArray(parsed) ? parsed : [parsed]

      geojsonList.forEach((rawGeojson, idx) => {
        if (!rawGeojson || !rawGeojson.features) return
        const layerName = rawGeojson.fileName || zipFile.name.replace(/\.zip$/i, '') + (geojsonList.length > 1 ? `_${idx + 1}` : '')
        const geojson = ensureWgs84GeoJson(rawGeojson)
        parsedQueue.push({
          name: layerName,
          rawGeojson: geojson
        })
      })
    }

    if (shpFiles.length > 0) {
      for (const shpFile of shpFiles) {
        const baseName = shpFile.name.replace(/\.shp$/i, '')
        const matchingDbf = dbfFiles.find(f => f.name.replace(/\.dbf$/i, '') === baseName) || dbfFiles[0]
        const matchingPrj = prjFiles.find(f => f.name.replace(/\.prj$/i, '') === baseName) || prjFiles[0]

        const shpBuf = await shpFile.arrayBuffer()
        const dbfBuf = matchingDbf ? await matchingDbf.arrayBuffer() : null
        const prjStr = matchingPrj ? await matchingPrj.text() : null

        let rawGeojson = null

        try {
          rawGeojson = await shp({
            shp: shpBuf,
            dbf: dbfBuf,
            prj: prjStr
          })
        } catch {
          if (parseShpFn) {
            const geometries = parseShpFn(shpBuf, prjStr)
            const properties = (dbfBuf && parseDbfFn) ? parseDbfFn(dbfBuf) : []
            rawGeojson = combineFn ? combineFn([geometries, properties]) : {
              type: 'FeatureCollection',
              features: (Array.isArray(geometries) ? geometries : [geometries]).map((g, i) => ({
                type: 'Feature',
                geometry: g,
                properties: (properties && properties[i]) || {}
              }))
            }
          }
        }

        if (rawGeojson && rawGeojson.features) {
          const geojson = ensureWgs84GeoJson(rawGeojson, prjStr)
          parsedQueue.push({
            name: shpFile.name,
            rawGeojson: geojson
          })
        }
      }
    }

    if (parsedQueue.length > 0) {
      pendingShpQueue.value = parsedQueue
      processNextPendingShp()
    }
  } catch (err) {
    console.error('解析 SHP 文件失败:', err)
    errorMsg.value = '解析 SHP 文件失败：' + (err.message || '格式不支持或编码错误')
  } finally {
    isLoading.value = false
  }
}

const processNextPendingShp = () => {
  if (pendingShpQueue.value.length === 0) {
    currentCrsLayer.value = null
    isCrsModalVisible.value = false
    return
  }

  currentCrsLayer.value = pendingShpQueue.value.shift()
  isCrsModalVisible.value = true
}

const handleCrsConfirm = ({ fileName, geojson }) => {
  if (geojson && geojson.features && geojson.features.length > 0) {
    addParsedLayer(fileName, geojson)
  } else {
    errorMsg.value = `图层 ${fileName} 未包含有效要素`
  }

  if (pendingShpQueue.value.length > 0) {
    processNextPendingShp()
  }
}

const handleCrsCancel = () => {
  if (pendingShpQueue.value.length > 0) {
    processNextPendingShp()
  } else {
    currentCrsLayer.value = null
  }
}

const addParsedLayer = (name, geojson) => {
  const isPurePoint = geojson.features && geojson.features.length > 0 &&
    geojson.features.every(f => f.geometry && (f.geometry.type === 'Point' || f.geometry.type === 'MultiPoint'))
  const id = 'shp_layer_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)
  const layer = {
    id,
    name,
    featureCount: geojson.features ? geojson.features.length : 0,
    visible: !isPurePoint,
    color: getRandomColor(),
    style: getDefaultLayerStyle(),
    supportsFill: (geojson.features || []).some(f => f.geometry && f.geometry.type.includes('Polygon')),
    supportsStroke: (geojson.features || []).some(f => f.geometry && (f.geometry.type.includes('Polygon') || f.geometry.type.includes('LineString'))),
    geojson
  }
  layers.value.push(layer)
  emit('add-layer', layer)
}

const isTableVisible = ref(false)
const activeTableLayer = ref(null)
const shpTableRef = ref(null)

const locateFeature = (layer, feature) => {
  if (!layer) return
  if (activeTableLayer.value?.id !== layer.id) {
    activeTableLayer.value = layer
  }
  isTableVisible.value = true

  nextTick(() => {
    if (shpTableRef.value?.locateFeature) {
      shpTableRef.value.locateFeature(feature)
    }
  })
}

const handleToggleVisible = (layer) => {
  emit('toggle-layer', layer)
}

const handleToggleTable = (layer) => {
  if (activeTableLayer.value?.id === layer.id) {
    isTableVisible.value = !isTableVisible.value
  } else {
    activeTableLayer.value = layer
    isTableVisible.value = true
  }
}

const handleFocus = (layer) => {
  emit('focus-layer', layer)
}

const handleFocusFeature = (feature) => {
  emit('focus-feature', feature)
}

const handleToggleLabelField = (data) => {
  emit('toggle-label-field', data)
}

const setColorMode = (layer, part, mode) => {
  const target = layer.style[part]
  if (target.colorMode === mode) return
  target.colorMode = mode
  handleStyleCommit(layer)
}

const styleTimers = {}
const handleStyleInput = (layer) => {
  clearTimeout(styleTimers[layer.id])
  styleTimers[layer.id] = setTimeout(() => {
    emit('change-layer-style', layer)
  }, 120)
}

const handleStyleCommit = (layer) => {
  clearTimeout(styleTimers[layer.id])
  emit('change-layer-style', layer)
}

const handleDelete = (layer) => {
  if (activeTableLayer.value?.id === layer.id) {
    isTableVisible.value = false
    activeTableLayer.value = null
  }
  layers.value = layers.value.filter(l => l.id !== layer.id)
  emit('delete-layer', layer)
}

const handleClearAll = () => {
  errorMsg.value = ''
  isTableVisible.value = false
  activeTableLayer.value = null
  layers.value = []
  emit('clear-all')
}

defineExpose({
  locateFeature,
  openTable: handleToggleTable
})
</script>

<style scoped>
.hud-dropzone {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: var(--hud-radius-md);
  background: var(--hud-surface-recessed, rgba(4, 18, 17, 0.72));
  border: 1px dashed var(--hud-border-strong);
  transition: border-color 0.16s var(--hud-ease), background-color 0.16s var(--hud-ease);
}

.hud-dropzone.dragging {
  border-color: var(--hud-accent);
  background: var(--hud-accent-soft);
}

.dropzone-actions {
  display: flex;
  gap: 6px;
}

.drop-primary {
  flex: 1;
}

.dropzone-hint {
  font-size: 11px;
  color: var(--hud-text-subtle);
  text-align: center;
  line-height: 1.35;
}

.layer-total {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--hud-text-subtle);
}

.vector-layer-list {
  display: flex;
  flex-direction: column;
  border-radius: var(--hud-radius-md);
  background: var(--hud-surface-recessed, rgba(4, 18, 17, 0.68));
  border: 1px solid var(--hud-border);
  overflow: hidden;
}

.vector-layer-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-bottom: 1px solid var(--hud-divider);
}

.vector-layer-item:last-child {
  border-bottom: 0;
}

.layer-top-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.color-swatch {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

.layer-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}

.layer-name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--hud-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.layer-count {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--hud-text-muted);
}

.layer-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.layer-style-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--hud-divider);
}

.style-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.style-row.is-disabled {
  opacity: 0.42;
}

.style-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--hud-text-muted);
  width: 16px;
  flex-shrink: 0;
}

.style-seg {
  flex-shrink: 0;
}

.opacity-val {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--hud-text-secondary);
  width: 32px;
  text-align: right;
  flex-shrink: 0;
}

.clear-all-btn {
  width: 100%;
  margin-top: 2px;
}

.spin-icon {
  animation: hud-spin 0.9s linear infinite;
}

@keyframes hud-spin {
  to { transform: rotate(360deg); }
}
</style>
