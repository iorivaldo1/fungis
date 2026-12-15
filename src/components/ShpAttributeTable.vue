<template>
  <Teleport to="body">
    <div 
      v-if="visible" 
      ref="dialogRef"
      class="shp-table-modal" 
      :class="[theme, { isMaximized, isMoving: dragging || resizing }]"
      :style="modalStyle"
    >
      <!-- 拖拽 Header 头部 -->
      <div class="modal-header" @mousedown="startDrag">
        <div class="modal-title">
          <span class="icon">📋</span>
          <span class="title-text">{{ layer?.name || 'SHP 图层' }} - 属性表</span>
          <span class="count-badge" v-if="features.length > 0">
            ({{ filteredFeatures.length }} / {{ features.length }} 条记录)
          </span>
        </div>

        <div class="modal-actions" @mousedown.stop>
          <input 
            type="text" 
            v-model="searchQuery" 
            placeholder="🔍 搜索属性..." 
            class="search-input"
          />
          <button 
            class="action-btn toggle-vis-btn" 
            :class="{ active: layer?.visible }"
            @click="toggleLayerVisibility" 
            :title="layer?.visible ? '隐藏全部背景点（仅看选中点）' : '显示全图层所有点'"
          >
            {{ layer?.visible ? '👁️ 显示全部点' : '🕶️ 仅看选中点' }}
          </button>
          <button class="action-btn" @click="toggleMaximize" :title="isMaximized ? '还原' : '最大化'">
            {{ isMaximized ? '❐' : '□' }}
          </button>
          <button class="action-btn close-btn" @click="handleClose" title="关闭">×</button>
        </div>
      </div>

      <!-- 表格主体 -->
      <div class="modal-body">
        <div v-if="columns.length === 0 && features.length > 0" class="no-dbf-banner">
          💡 提示：只打开了 <code>.shp</code> 图形文件。如需查看 DBF 属性数据，请在打开文件时按住 <b>Ctrl</b> 或 <b>Shift</b> 键多选 <code>.shp</code> + <code>.dbf</code> 文件，或上传包含 <code>.dbf</code> 的 <code>.zip</code> 压缩包。
        </div>

        <div v-if="features.length === 0" class="empty-tip">
          该图层暂无属性表数据
        </div>
        <div v-else class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-num">#</th>
                <th v-for="col in effectiveColumns" :key="col" class="col-header">
                  <div class="header-cell-content">
                    <span class="col-title" :title="col">{{ col }}</span>
                    <button 
                      v-if="columns.length > 0"
                      class="label-toggle-btn"
                      :class="{ active: activeLabelField === col }"
                      @click.stop="toggleFieldLabel(col)"
                      :title="activeLabelField === col ? '关闭地图文字标注' : `在地图上生成 [${col}] 字段标注`"
                    >
                      🏷️
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr 
                v-for="(row, idx) in paginatedDisplayRows" 
                :key="idx" 
                class="table-row"
                :class="{ 'is-selected': activeFeature === row.rawFeature }"
                @click="handleRowClick(row.rawFeature)"
              >
                <td class="col-num">{{ (currentPage - 1) * pageSize + idx + 1 }}</td>
                <td v-for="col in effectiveColumns" :key="col" class="col-cell" :title="row.props[col]">
                  {{ (row.props[col] !== undefined && row.props[col] !== null) ? row.props[col] : '-' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 分页与 Footer -->
      <div class="modal-footer">
        <div class="pagination">
          <button :disabled="currentPage === 1" @click="currentPage--" class="page-btn">上一页</button>
          <span class="page-info">第 {{ currentPage }} / {{ totalPages }} 页</span>
          <button :disabled="currentPage >= totalPages" @click="currentPage++" class="page-btn">下一页</button>
          <select v-model="pageSize" class="page-select">
            <option :value="10">10 条/页</option>
            <option :value="20">20 条/页</option>
            <option :value="50">50 条/页</option>
            <option :value="100">100 条/页</option>
          </select>
        </div>
      </div>

      <!-- 拖拽缩放 Handle (右下角 resize) -->
      <div class="resize-handle" @mousedown.stop.prevent="startResize" title="按住拖拽缩放"></div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, reactive, nextTick, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  layer: {
    type: Object,
    default: () => null
  },
  theme: {
    type: String,
    default: 'light' // 'light' | 'dark'
  }
})

const emit = defineEmits(['update:visible', 'close', 'focus-feature', 'toggle-label-field', 'toggle-layer'])

const toggleLayerVisibility = () => {
  if (props.layer) {
    props.layer.visible = !props.layer.visible
    emit('toggle-layer', props.layer)
  }
}

const searchQuery = ref('')
const currentPage = ref(1)
const pageSize = ref(20)
const isMaximized = ref(false)
const activeLabelField = ref(null)

const toggleFieldLabel = (col) => {
  if (activeLabelField.value === col) {
    activeLabelField.value = null
    emit('toggle-label-field', { layer: props.layer, field: null })
  } else {
    activeLabelField.value = col
    emit('toggle-label-field', { layer: props.layer, field: col })
  }
}

// 模态框位置与尺寸初始设定：宽度按视口比例自适应，高度随表格内容自适应（避免大片空白）
const getInitialLayout = () => {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(Math.max(760, Math.round(vw * 0.9)), Math.max(360, vw - 20))
  return {
    width,
    x: Math.max(10, Math.round((vw - width) / 2)),
    y: Math.max(10, Math.round(vh * 0.08))
  }
}

const pos = reactive(getInitialLayout())
// 弹窗根元素引用（模板 ref="dialogRef"），用于测量实际高度与滚动定位
const dialogRef = ref(null)
// 用户手动拖拽缩放后的固定高度；null 表示高度随内容自适应
const customHeight = ref(null)

const measureHeight = () => dialogRef.value?.offsetHeight || 320

// 视口尺寸变化时把弹窗重新收束到可视区域内，避免出现外层滚动条
const clampToViewport = () => {
  const vw = window.innerWidth
  const vh = window.innerHeight
  pos.width = Math.min(pos.width, Math.max(360, vw - 20))
  if (customHeight.value) {
    customHeight.value = Math.min(customHeight.value, Math.max(260, vh - 20))
  }
  const h = customHeight.value || measureHeight()
  pos.x = Math.max(0, Math.min(pos.x, Math.max(0, vw - pos.width)))
  pos.y = Math.max(0, Math.min(pos.y, Math.max(0, vh - h)))
}

onMounted(() => {
  window.addEventListener('resize', clampToViewport)
  clampToViewport()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', clampToViewport)
})

const modalStyle = computed(() => {
  const heightStyle = customHeight.value ? `${customHeight.value}px` : 'auto'
  // 最大化只改变宽度与位置，高度仍随内容自适应，避免底部出现大片空白
  if (isMaximized.value) {
    return {
      top: '10px',
      left: '10px',
      width: 'calc(100vw - 20px)',
      height: heightStyle,
      maxHeight: 'calc(100vh - 20px)',
      transform: 'none'
    }
  }
  return {
    top: '0px',
    left: '0px',
    transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
    width: `${pos.width}px`,
    height: heightStyle,
    maxHeight: 'calc(100vh - 20px)'
  }
})

// 提取 features 与 columns
const features = computed(() => {
  if (!props.layer || !props.layer.geojson || !props.layer.geojson.features) return []
  return props.layer.geojson.features
})

const columns = computed(() => {
  if (features.value.length === 0) return []
  const keysSet = new Set()
  features.value.forEach(f => {
    if (f.properties) {
      Object.keys(f.properties).forEach(k => keysSet.add(k))
    }
  })
  return Array.from(keysSet)
})

const effectiveColumns = computed(() => {
  if (columns.value.length > 0) {
    return columns.value
  }
  return ['要素类型 (Type)', '节点数 (Vertices)', '数据提示 (Note)']
})

function getVertexCount(geometry) {
  if (!geometry || !geometry.coordinates) return 0
  let count = 0
  function countPoints(coords) {
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      count++
    } else if (Array.isArray(coords)) {
      coords.forEach(countPoints)
    }
  }
  countPoints(geometry.coordinates)
  return count
}

// 模糊搜索过滤
const filteredFeatures = computed(() => {
  if (!searchQuery.value.trim()) return features.value
  const q = searchQuery.value.trim().toLowerCase()
  return features.value.filter(f => {
    if (!f.properties || Object.keys(f.properties).length === 0) {
      const typeStr = String(f.geometry?.type || '').toLowerCase()
      return typeStr.includes(q)
    }
    return Object.values(f.properties).some(val => 
      String(val).toLowerCase().includes(q)
    )
  })
})

const displayRows = computed(() => {
  return filteredFeatures.value.map(f => {
    if (columns.value.length > 0) {
      return { rawFeature: f, props: f.properties || {} }
    }
    const typeName = f.geometry?.type || 'Unknown'
    const vCount = getVertexCount(f.geometry)
    return {
      rawFeature: f,
      props: {
        '要素类型 (Type)': typeName,
        '节点数 (Vertices)': `${vCount} 个节点`,
        '数据提示 (Note)': '建议包含 .dbf 文件一起打开以加载属性表'
      }
    }
  })
})

// 分页数据
const totalPages = computed(() => {
  return Math.max(1, Math.ceil(displayRows.value.length / pageSize.value))
})

const paginatedDisplayRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  return displayRows.value.slice(start, start + pageSize.value)
})

// 根据列数估算合适宽度（每列约 96px，加 # 列与内边距），并夹在视口范围内
const computeAutoWidth = () => {
  const vw = window.innerWidth
  const cols = effectiveColumns.value.length || 3
  const target = 120 + cols * 96
  return Math.min(Math.max(560, target), Math.round(vw * 0.92), Math.max(360, vw - 20))
}

watch(() => props.visible, (newVal) => {
  if (newVal) {
    currentPage.value = 1
    searchQuery.value = ''
    // 根据列数自适应弹窗宽度：列少时收窄避免大片空白，列多时放宽避免横向拖动条
    pos.width = computeAutoWidth()
    customHeight.value = null
    pos.x = Math.max(10, Math.round((window.innerWidth - pos.width) / 2))
    pos.y = Math.max(10, Math.round(window.innerHeight * 0.08))
  }
})

watch([searchQuery, pageSize], () => {
  currentPage.value = 1
})

// 拖拽窗口移动 (Drag Move - 60FPS RAF Optimization)
const dragging = ref(false)
const resizing = ref(false)
let dragStart = { x: 0, y: 0 }
let initialPos = { x: 0, y: 0 }
let resizeStart = { x: 0, y: 0 }
let initialSize = { w: 0, h: 0 }
let rafId = null

const startDrag = (e) => {
  if (isMaximized.value) return
  dragging.value = true
  dragStart = { x: e.clientX, y: e.clientY }
  initialPos = { x: pos.x, y: pos.y }

  window.addEventListener('mousemove', onDrag, { passive: true })
  window.addEventListener('mouseup', stopDrag)
}

const onDrag = (e) => {
  if (!dragging.value) return
  if (rafId) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    const dx = e.clientX - dragStart.x
    const dy = e.clientY - dragStart.y
    const h = customHeight.value || measureHeight()
    pos.x = Math.max(0, Math.min(window.innerWidth - pos.width, initialPos.x + dx))
    pos.y = Math.max(0, Math.min(window.innerHeight - h, initialPos.y + dy))
  })
}

const stopDrag = () => {
  dragging.value = false
  if (rafId) cancelAnimationFrame(rafId)
  window.removeEventListener('mousemove', onDrag)
  window.removeEventListener('mouseup', stopDrag)
}

// 拖拽缩放尺寸 (Resize Window - 60FPS RAF Optimization)
const startResize = (e) => {
  if (isMaximized.value) return
  resizing.value = true
  resizeStart = { x: e.clientX, y: e.clientY }
  initialSize = { w: pos.width, h: customHeight.value || measureHeight() }

  window.addEventListener('mousemove', onResize, { passive: true })
  window.addEventListener('mouseup', stopResize)
}

const onResize = (e) => {
  if (!resizing.value) return
  if (rafId) cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(() => {
    const dw = e.clientX - resizeStart.x
    const dh = e.clientY - resizeStart.y
    pos.width = Math.max(380, Math.min(window.innerWidth - pos.x - 10, initialSize.w + dw))
    customHeight.value = Math.max(260, Math.min(window.innerHeight - pos.y - 10, initialSize.h + dh))
  })
}

const stopResize = () => {
  resizing.value = false
  if (rafId) cancelAnimationFrame(rafId)
  window.removeEventListener('mousemove', onResize)
  window.removeEventListener('mouseup', stopResize)
}

const toggleMaximize = () => {
  isMaximized.value = !isMaximized.value
}

const handleClose = () => {
  emit('update:visible', false)
  emit('close')
}

const activeFeature = ref(null)

const handleRowClick = (feature) => {
  activeFeature.value = feature
  emit('focus-feature', feature)
}

// 查找要素在当前数据集中的索引
const findFeatureIndex = (target) => {
  if (!target || !displayRows.value.length) return -1

  // 1. 严格全等引用匹配
  let idx = displayRows.value.findIndex(r => r.rawFeature === target)
  if (idx !== -1) return idx

  // 2. 关键属性匹配 (优先 clean_id, id, OBJECTID, FID, name 等)
  if (target.properties && Object.keys(target.properties).length > 0) {
    const tProps = target.properties
    const uniqueKeys = ['clean_id', 'id', 'OBJECTID', 'FID', 'fid', 'gid', 'name']
    for (const key of uniqueKeys) {
      if (tProps[key] !== undefined && tProps[key] !== null) {
        idx = displayRows.value.findIndex(r => r.props && r.props[key] === tProps[key])
        if (idx !== -1) return idx
      }
    }

    const targetPropsJson = JSON.stringify(tProps)
    idx = displayRows.value.findIndex(r => r.props && JSON.stringify(r.props) === targetPropsJson)
    if (idx !== -1) return idx
  }

  // 3. 几何坐标匹配
  if (target.geometry && target.geometry.coordinates) {
    const coordsStr = JSON.stringify(target.geometry.coordinates)
    idx = displayRows.value.findIndex(r => 
      r.rawFeature?.geometry?.coordinates && 
      JSON.stringify(r.rawFeature.geometry.coordinates) === coordsStr
    )
    if (idx !== -1) return idx
  }

  return -1
}

// 核心定位函数：供外部联动调用，自动翻页、选中行、滚动并高亮
const locateFeature = (targetFeature) => {
  if (!targetFeature) return

  // 1. 查找要素所在索引，若因搜索词过滤未找到则清空搜索框后重试
  let idx = findFeatureIndex(targetFeature)
  if (idx === -1 && searchQuery.value.trim()) {
    searchQuery.value = ''
    idx = findFeatureIndex(targetFeature)
  }

  if (idx === -1) return

  // 2. 计算要素所在的页码并自动翻页
  const targetPage = Math.floor(idx / pageSize.value) + 1
  currentPage.value = targetPage

  // 3. 选中要素并关联激活
  const matchedRow = displayRows.value[idx]
  activeFeature.value = matchedRow ? matchedRow.rawFeature : targetFeature

  // 4. 等待 DOM 渲染后平滑滚动到该行并触发脉冲高亮
  const performScroll = () => {
    const selectedRow = dialogRef.value?.querySelector('.table-row.is-selected')
    if (selectedRow) {
      selectedRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      selectedRow.classList.remove('row-pulse-highlight')
      void selectedRow.offsetWidth
      selectedRow.classList.add('row-pulse-highlight')
    }
  }

  nextTick(() => {
    performScroll()
    setTimeout(performScroll, 120)
  })
}

defineExpose({
  locateFeature
})
</script>

<style scoped>
.shp-table-modal {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 3000;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  user-select: none;
  will-change: transform;
}

.shp-table-modal.isMoving {
  transition: none !important;
}

/* Light Theme Styling */
.shp-table-modal.light {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #1e293b;
}

.shp-table-modal.light .modal-header {
  background: #f1f5f9;
  border-bottom: 1px solid #e2e8f0;
}

.shp-table-modal.light .modal-title {
  color: #0f172a;
}

.shp-table-modal.light .count-badge {
  color: #64748b;
}

.shp-table-modal.light .search-input {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #1e293b;
}

.shp-table-modal.light .action-btn {
  background: #e2e8f0;
  color: #475569;
}

.shp-table-modal.light .action-btn:hover {
  background: #cbd5e1;
  color: #0f172a;
}

.shp-table-modal.light .data-table th {
  background: #f8fafc;
  color: #475569;
  border-bottom: 2px solid #e2e8f0;
  border-right: 1px solid #f1f5f9;
}

.shp-table-modal.light .data-table td {
  border-bottom: 1px solid #f1f5f9;
  border-right: 1px solid #f8fafc;
  color: #334155;
}

.shp-table-modal.light .table-row:hover {
  background: #f1f5f9;
}

.shp-table-modal.light .modal-footer {
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

.shp-table-modal.light .page-btn {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #334155;
}

.shp-table-modal.light .page-btn:hover:not(:disabled) {
  background: #3b82f6;
  color: #ffffff;
  border-color: #3b82f6;
}

.shp-table-modal.light .page-select {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #334155;
}

/* Dark Theme Styling (Emerald Terrain Dark) */
.shp-table-modal.dark {
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.96) 0%, rgba(6, 22, 26, 0.98) 100%);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(94, 206, 144, 0.20);
  box-shadow: 0 24px 52px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(164, 236, 198, 0.06);
  color: #edf7f3;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.shp-table-modal.dark .modal-header {
  background: rgba(4, 18, 17, 0.72);
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.shp-table-modal.dark .modal-title {
  color: #edf7f3;
}

.shp-table-modal.dark .count-badge {
  color: #90afa5;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}

.shp-table-modal.dark .search-input {
  background: rgba(4, 18, 17, 0.80);
  border: 1px solid rgba(94, 206, 144, 0.24);
  color: #edf7f3;
}

.shp-table-modal.dark .search-input:focus {
  border-color: #5ece90;
  box-shadow: 0 0 0 2px rgba(94, 206, 144, 0.16);
}

.shp-table-modal.dark .action-btn {
  background: rgba(11, 35, 33, 0.76);
  border: 1px solid rgba(94, 206, 144, 0.16);
  color: #bed5cd;
}

.shp-table-modal.dark .action-btn:hover {
  background: rgba(94, 206, 144, 0.14);
  border-color: rgba(94, 206, 144, 0.34);
  color: #edf7f3;
}

.toggle-vis-btn {
  font-size: 11px;
  padding: 0 8px;
  height: 24px;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
  flex-shrink: 0;
  min-width: max-content;
}

.shp-table-modal.dark .toggle-vis-btn.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.90) 0%, rgba(0, 102, 76, 0.76) 100%) !important;
  color: #5ece90 !important;
  border: 1px solid rgba(94, 206, 144, 0.40) !important;
}

.shp-table-modal.light .toggle-vis-btn.active {
  background: #eff6ff !important;
  color: #2563eb !important;
  border: 1px solid #3b82f6 !important;
}

.shp-table-modal.dark .data-table th {
  background: rgba(6, 24, 23, 0.96);
  color: #90afa5;
  border-bottom: 1px solid rgba(94, 206, 144, 0.18);
  border-right: 1px solid rgba(94, 206, 144, 0.08);
}

.shp-table-modal.dark .data-table td {
  border-bottom: 1px solid rgba(94, 206, 144, 0.10);
  border-right: 1px solid rgba(94, 206, 144, 0.06);
  color: #bed5cd;
}

.shp-table-modal.dark .table-row:hover {
  background: rgba(94, 206, 144, 0.10);
}

.shp-table-modal.dark .modal-footer {
  background: rgba(4, 18, 17, 0.76);
  border-top: 1px solid rgba(94, 206, 144, 0.14);
}

.shp-table-modal.dark .page-btn {
  background: rgba(11, 35, 33, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.22);
  color: #edf7f3;
}

.shp-table-modal.dark .page-btn:hover:not(:disabled) {
  background: linear-gradient(160deg, #5ece90 0%, #34d399 100%);
  border-color: #a7f3d0;
  color: #031712;
}

.shp-table-modal.dark .page-select {
  background: rgba(4, 18, 17, 0.85);
  border: 1px solid rgba(94, 206, 144, 0.22);
  color: #edf7f3;
}

/* 统一 box-sizing，避免带 padding/border 的控件被挤出容器 */
.modal-header *,
.modal-footer * {
  box-sizing: border-box;
}

/* Header：grid 两栏布局，操作区独占右侧一列，结构性避免重叠 */
.modal-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  cursor: move;
  flex-shrink: 0;
}

.modal-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
}

.title-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  min-width: 0;
}

.count-badge {
  font-size: 12px;
  font-weight: normal;
  white-space: nowrap;
  flex-shrink: 0;
}

.modal-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  flex-shrink: 0;
}

/* 操作区所有子项不参与压缩，避免文字溢出压到隔壁控件 */
.modal-actions > * {
  flex: 0 0 auto;
  max-width: 100%;
}

.search-input {
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 12px;
  outline: none;
  width: 150px;
  max-width: 32vw;
  box-sizing: border-box;
}

.action-btn {
  border: none;
  border-radius: 4px;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  line-height: 1;
}

.close-btn {
  font-size: 18px;
}

/* Body：flex-basis 用 auto，使弹窗高度能按内容自然撑开 */
.modal-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

.no-dbf-banner {
  padding: 8px 12px;
  background: #eff6ff;
  border-bottom: 1px solid #bfdbfe;
  color: #1e40af;
  font-size: 12px;
  line-height: 1.5;
}

.shp-table-modal.dark .no-dbf-banner {
  background: rgba(94, 206, 144, 0.12);
  border-bottom: 1px solid rgba(94, 206, 144, 0.28);
  color: #c8f5dc;
}

.empty-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  font-size: 14px;
  color: #90afa5;
}

.table-container {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(94, 206, 144, 0.30) transparent;
}

/* 细窄滚动条，尽量不遮挡表格内容 */
.table-container::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.table-container::-webkit-scrollbar-track {
  background: transparent;
}

.table-container::-webkit-scrollbar-thumb {
  background: rgba(94, 206, 144, 0.24);
  border-radius: 999px;
}

.table-container::-webkit-scrollbar-thumb:hover {
  background: rgba(94, 206, 144, 0.44);
}

.table-container::-webkit-scrollbar-corner {
  background: transparent;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
  user-select: text;
}

.header-cell-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.col-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.label-toggle-btn {
  background: none;
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  padding: 1px 3px;
  opacity: 0.6;
  transition: all 0.2s;
  flex-shrink: 0;
}

.label-toggle-btn:hover {
  opacity: 1;
  background: rgba(94, 206, 144, 0.16);
}

.label-toggle-btn.active {
  opacity: 1;
  background: rgba(94, 206, 144, 0.24);
  border-color: #5ece90;
  box-shadow: 0 0 6px rgba(94, 206, 144, 0.38);
}

.data-table th,
.data-table td {
  padding: 6px 10px;
  white-space: nowrap;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.data-table th {
  position: sticky;
  top: 0;
  z-index: 10;
  font-weight: 600;
}

.col-num {
  width: 44px;
  min-width: 44px;
  text-align: center;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
}

.table-row {
  cursor: pointer;
  transition: background 0.15s;
}

@keyframes shpRowPulse {
  0% {
    background-color: rgba(94, 206, 144, 0.48) !important;
    box-shadow: inset 0 0 16px rgba(94, 206, 144, 0.65);
  }
  50% {
    background-color: rgba(94, 206, 144, 0.28) !important;
    box-shadow: inset 0 0 8px rgba(94, 206, 144, 0.42);
  }
  100% {
    background-color: rgba(94, 206, 144, 0.18) !important;
    box-shadow: none;
  }
}

.table-row.row-pulse-highlight {
  animation: shpRowPulse 1.2s ease-out;
}

.table-row.is-selected {
  background: rgba(94, 206, 144, 0.18) !important;
  color: #5ece90 !important;
  font-weight: 600;
}

/* Footer & Pagination */
.modal-footer {
  padding: 8px 14px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
}

.pagination {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}

.page-btn {
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
}

.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-select {
  padding: 3px 6px;
  border-radius: 4px;
  font-size: 12px;
}

/* Resize handle at bottom right corner */
.resize-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 14px;
  height: 14px;
  cursor: se-resize;
  z-index: 30;
}

.resize-handle::after {
  content: '';
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 6px;
  height: 6px;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  opacity: 0.5;
}
</style>
