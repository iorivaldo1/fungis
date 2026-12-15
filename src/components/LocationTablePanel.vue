<template>
  <div class="hud-panel location-table-panel">
    <div v-if="points.length === 0" class="hud-empty">
      暂无定位点记录。在“坐标定位”或点击查询弹窗中添加点位后将在此展示。
    </div>

    <template v-else>
      <div class="table-wrap hud-scroll">
        <table class="location-table">
          <thead>
            <tr>
              <th class="col-id">ID</th>
              <th class="col-coord">坐标</th>
              <th class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in points"
              :key="item.id"
              :id="`loc-row-${item.id}`"
              :class="{ 'is-hidden': !item.visible, 'is-selected': activeId === item.id }"
              @click="onRowClick(item)"
            >
              <td class="col-id">
                <span class="id-code">#{{ item.id }}</span>
              </td>
              <td class="col-coord" :title="formatCoordFull(item)">
                {{ formatCoord(item) }}
              </td>
              <td class="col-actions" @click.stop>
                <div class="row-actions">
                  <button
                    type="button"
                    class="hud-icon-btn"
                    :class="{ 'is-dim': !item.visible }"
                    :title="item.visible ? '隐藏标记' : '显示标记'"
                    @click="onToggleVisible(item)"
                  >
                    <svg v-if="item.visible" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" x2="22" y1="2" y2="22" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    class="hud-icon-btn"
                    :class="{ active: copiedRowId === item.id }"
                    :title="copiedRowId === item.id ? '已复制' : '复制坐标'"
                    @click="onCopyItem(item)"
                  >
                    <svg v-if="copiedRowId === item.id" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <svg v-else viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    class="hud-icon-btn"
                    title="外部地图导航"
                    @click.stop="onOpenNav(item)"
                  >
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <polygon points="3 11 22 2 13 21 11 13 3 11" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    class="hud-icon-btn danger"
                    title="删除记录"
                    @click="onDelete(item)"
                  >
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="table-footer">
        <span class="footer-meta">共 {{ points.length }} 个点位 · 点击行聚焦</span>
        <button type="button" class="hud-btn hud-btn-ghost-danger footer-clear" @click="onClearAll">
          清空全部
        </button>
      </div>
    </template>

    <!-- 地图导航选择弹窗（同步升级为深灰精密风格） -->
    <Teleport to="body">
      <div v-if="showNavModal" class="nav-modal-mask" @click="closeNavModal">
        <div class="nav-modal-content" @click.stop>
          <div class="nav-modal-header">
            <div class="nav-title">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="3 11 22 2 13 21 11 13 3 11" />
              </svg>
              <span>地图导航 · 点位 #{{ activeNavItem?.id }}</span>
            </div>
            <button type="button" class="nav-close-btn" aria-label="关闭" @click="closeNavModal">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div class="nav-modal-body">
            <div class="nav-target-info">
              {{ activeNavItem ? formatCoordFull(activeNavItem) : '' }}
            </div>

            <div class="nav-app-grid">
              <a :href="navUrls.amap" target="_blank" rel="noopener noreferrer" class="nav-app-item" @click="closeNavModal">
                <span class="app-mark amap">高德</span>
                <div class="app-info">
                  <span class="app-name">高德地图</span>
                  <span class="app-desc">唤起 App / Web 导航</span>
                </div>
                <svg class="app-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10" /></svg>
              </a>

              <a :href="navUrls.baidu" target="_blank" rel="noopener noreferrer" class="nav-app-item" @click="closeNavModal">
                <span class="app-mark baidu">百度</span>
                <div class="app-info">
                  <span class="app-name">百度地图</span>
                  <span class="app-desc">唤起 App / Web 路线规划</span>
                </div>
                <svg class="app-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10" /></svg>
              </a>

              <a :href="navUrls.tencent" target="_blank" rel="noopener noreferrer" class="nav-app-item" @click="closeNavModal">
                <span class="app-mark tencent">腾讯</span>
                <div class="app-info">
                  <span class="app-name">腾讯地图</span>
                  <span class="app-desc">唤起腾讯地图路线导航</span>
                </div>
                <svg class="app-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10" /></svg>
              </a>

              <a :href="navUrls.apple" target="_blank" rel="noopener noreferrer" class="nav-app-item" @click="closeNavModal">
                <span class="app-mark apple">Apple</span>
                <div class="app-info">
                  <span class="app-name">Apple 地图</span>
                  <span class="app-desc">iOS / macOS 原生导航</span>
                </div>
                <svg class="app-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M7 7h10v10" /></svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onUnmounted } from 'vue'
import { getMapNavUrls } from '@/utils/coordTransform.js'
import { copyText } from '@/utils/clipboard'

const props = defineProps({
  points: {
    type: Array,
    default: () => []
  },
  theme: {
    type: String,
    default: 'dark'
  },
  defaultCollapsed: {
    type: Boolean,
    default: false
  },
  selectedId: {
    type: [Number, String],
    default: null
  }
})

const emit = defineEmits(['toggle-visible', 'delete-item', 'focus-item', 'clear-all'])

const showNavModal = ref(false)
const activeNavItem = ref(null)
const navUrls = ref({})
const copiedRowId = ref(null)
let copyTimer = null

const formatCoord = (item) => {
  if (item.rawX !== undefined && item.rawY !== undefined) {
    return `${Number(item.rawX).toFixed(4)}, ${Number(item.rawY).toFixed(4)}`
  }
  return `${Number(item.longitude).toFixed(4)}, ${Number(item.latitude).toFixed(4)}`
}

const formatCoordFull = (item) => {
  if (item.rawX !== undefined && item.rawY !== undefined) {
    return `${item.rawX}, ${item.rawY}`
  }
  return `${item.longitude}, ${item.latitude}`
}

const onToggleVisible = (item) => {
  emit('toggle-visible', item)
}

const onDelete = (item) => {
  emit('delete-item', item)
}

const onCopyItem = async (item) => {
  const ok = await copyText(formatCoordFull(item))
  if (ok) {
    copiedRowId.value = item.id
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedRowId.value = null
    }, 1500)
  }
}

const activeId = ref(props.selectedId)

const onRowClick = (item) => {
  activeId.value = item.id
  emit('focus-item', item)
}

const onClearAll = () => {
  emit('clear-all')
}

const scrollToItem = (id) => {
  if (id === null || id === undefined) return
  activeId.value = id
  const performScroll = () => {
    const rowEl = document.getElementById(`loc-row-${id}`)
    if (rowEl) {
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      rowEl.classList.remove('row-pulse-highlight')
      void rowEl.offsetWidth
      rowEl.classList.add('row-pulse-highlight')
    }
  }
  nextTick(() => {
    performScroll()
    setTimeout(performScroll, 80)
  })
}

watch(() => props.selectedId, (newId) => {
  if (newId !== null && newId !== undefined) {
    scrollToItem(newId)
  }
})

defineExpose({
  scrollToItem,
  setActiveId: (id) => { activeId.value = id },
  expand: () => {}
})

const onOpenNav = (item) => {
  activeNavItem.value = item
  const lng = item.longitude ?? item.rawX ?? 0
  const lat = item.latitude ?? item.rawY ?? 0
  navUrls.value = getMapNavUrls(lng, lat, `定位点 #${item.id}`)
  showNavModal.value = true
}

const closeNavModal = () => {
  showNavModal.value = false
  activeNavItem.value = null
}

onUnmounted(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<style scoped>
.table-wrap {
  max-height: 300px;
  overflow-y: auto;
  border-radius: var(--hud-radius-md);
  background: var(--hud-surface-recessed, rgba(4, 18, 17, 0.72));
  border: 1px solid var(--hud-border);
}

.location-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  text-align: left;
}

.location-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 7px 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--hud-text-muted);
  background: rgba(6, 24, 23, 0.96);
  border-bottom: 1px solid var(--hud-border);
}

.location-table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--hud-divider);
  color: var(--hud-text-secondary);
  vertical-align: middle;
}

.location-table tbody tr {
  cursor: pointer;
  transition: background-color 0.14s var(--hud-ease);
}

.location-table tbody tr:last-child td {
  border-bottom: 0;
}

.location-table tbody tr:hover {
  background: rgba(94, 206, 144, 0.08);
}

.location-table tr.is-hidden {
  opacity: 0.42;
}

.location-table tr.is-selected td {
  background: var(--hud-accent-soft);
  color: #edf7f3;
}

.col-id {
  width: 44px;
}

.id-code {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--hud-accent);
}

.col-coord {
  font-family: var(--hud-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 142px;
}

.col-actions {
  width: 112px;
  text-align: right;
  white-space: nowrap;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
}

.table-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.footer-meta {
  font-size: 11px;
  color: var(--hud-text-subtle);
  white-space: nowrap;
}

.footer-clear {
  height: 28px;
  padding: 0 10px;
  font-size: 12px;
}

@keyframes rowPulse {
  0% {
    background-color: rgba(94, 206, 144, 0.36);
  }
  100% {
    background-color: rgba(94, 206, 144, 0.14);
  }
}

.location-table tr.row-pulse-highlight td {
  animation: rowPulse 1.1s ease-out;
}

/* ---------- 导航选择弹窗（深邃翠绿暗夜风） ---------- */
.nav-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(2, 12, 10, 0.70);
  backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.nav-modal-content {
  width: 100%;
  max-width: 372px;
  border-radius: 14px;
  background: linear-gradient(155deg, rgba(8, 28, 26, 0.96) 0%, rgba(6, 22, 26, 0.98) 100%);
  border: 1px solid rgba(94, 206, 144, 0.20);
  color: #edf7f3;
  box-shadow: 0 24px 52px rgba(0, 10, 9, 0.72), inset 0 1px 0 rgba(164, 236, 198, 0.06);
  overflow: hidden;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.nav-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 14px 13px 16px;
  background: rgba(4, 18, 17, 0.65);
  border-bottom: 1px solid rgba(94, 206, 144, 0.14);
}

.nav-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: #edf7f3;
}

.nav-title svg {
  color: #5ece90;
}

.nav-close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #90afa5;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.nav-close-btn:hover {
  background: rgba(94, 206, 144, 0.14);
  color: #edf7f3;
}

.nav-close-btn:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 1px;
}

.nav-modal-body {
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.nav-target-info {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: #bed5cd;
  background: rgba(4, 18, 17, 0.76);
  border: 1px solid rgba(94, 206, 144, 0.16);
  padding: 8px 10px;
  border-radius: 6px;
  word-break: break-all;
}

.nav-app-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-app-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  text-decoration: none;
  color: #edf7f3;
  background: rgba(11, 35, 33, 0.65);
  border: 1px solid rgba(94, 206, 144, 0.14);
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.nav-app-item:hover {
  background: rgba(94, 206, 144, 0.12);
  border-color: rgba(94, 206, 144, 0.36);
}

.nav-app-item:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 1px;
}

.app-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 28px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
  border: 1px solid rgba(94, 206, 144, 0.22);
  background: rgba(4, 18, 17, 0.85);
  color: #edf7f3;
}

.app-mark.amap { color: #38bdf8; border-color: rgba(56, 189, 248, 0.32); }
.app-mark.baidu { color: #60a5fa; border-color: rgba(96, 165, 250, 0.32); }
.app-mark.tencent { color: #5ece90; border-color: rgba(94, 206, 144, 0.36); }

.app-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}

.app-name {
  font-size: 13px;
  font-weight: 600;
}

.app-desc {
  font-size: 11px;
  color: #90afa5;
}

.app-arrow {
  color: #64877c;
  flex-shrink: 0;
}

.nav-app-item:hover .app-arrow {
  color: #5ece90;
}
</style>
