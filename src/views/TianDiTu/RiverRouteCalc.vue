<template>
  <div class="river-route-page" :class="{ 'is-picking': isRouting }">
    <div ref="mapSlot" class="river-map-canvas"></div>

    <!-- 右侧统一深翠暗色控制面板 -->
    <aside class="river-panel" @click.stop>
      <div class="panel-header">
        <span class="panel-title">水系溯源分析</span>
        <span class="panel-mode" :class="{ 'is-active': isRouting }">
          {{ isRouting ? '拾取中' : '浏览模式' }}
        </span>
      </div>

      <p class="panel-desc">
        在地图上点击任意蓝线河段，沿下游拓扑追踪至干流出口并计算汇入节点。
      </p>

      <div class="action-grid">
        <button
          type="button"
          class="btn-primary"
          :class="{ 'is-cancel': isRouting }"
          :disabled="mapLoading || !!mapError"
          @click="toggleRiverRoute"
        >
          {{ isRouting ? '退出查询模式' : '开始溯源查询' }}
        </button>

        <button
          type="button"
          class="btn-secondary"
          :disabled="layerLoading || (!wmtsReady && !layerError)"
          @click="toggleLayer"
        >
          {{ isWmtsVisible ? '隐藏水系图层' : '显示水系图层' }}
        </button>
      </div>

      <div class="utility-row">
        <button
          type="button"
          class="btn-ghost"
          :disabled="routeNodes.length === 0"
          @click="fitRoute"
        >
          视野适配路线
        </button>
        <button
          type="button"
          class="btn-ghost"
          :disabled="routeNodes.length === 0 && !queryError"
          @click="clearRoute"
        >
          清空结果
        </button>
      </div>

      <!-- 图例说明 -->
      <div class="legend-row">
        <span class="legend-item">
          <i class="legend-swatch is-start" />
          起点
        </span>
        <span class="legend-item">
          <i class="legend-swatch is-junction" />
          汇入
        </span>
        <span class="legend-item">
          <i class="legend-swatch is-end" />
          终点
        </span>
        <span class="legend-item">
          <i class="legend-swatch is-flow" />
          流向动画
        </span>
      </div>

      <!-- 加载 / 错误内联反馈 -->
      <div v-if="mapLoading" class="inline-state">
        <span class="inline-spinner" />
        <span>正在初始化天地图与水系服务...</span>
      </div>
      <div v-else-if="mapError" class="inline-state is-error">
        <span>{{ mapError }}</span>
        <button type="button" class="inline-retry" @click="initRiverMap">重试</button>
      </div>
      <div v-else-if="isQuerying" class="inline-state">
        <span class="inline-spinner" />
        <span>正在追踪下游水系拓扑路径...</span>
      </div>
      <div v-else-if="queryError" class="inline-state is-error">
        <span>{{ queryError }}</span>
        <button v-if="canRetryQuery" type="button" class="inline-retry" @click="retryQuery">重试</button>
      </div>

      <!-- 溯源汇总指标 -->
      <div v-if="routeSummary" class="summary-strip">
        <div class="summary-cell">
          <span class="summary-label">途经河段</span>
          <span class="summary-val">{{ routeSummary.segmentCount }} 段</span>
        </div>
        <div class="summary-cell">
          <span class="summary-label">溯源总长</span>
          <span class="summary-val">{{ formatDistance(routeSummary.totalLengthKm) }}</span>
        </div>
        <div class="summary-cell">
          <span class="summary-label">计算来源</span>
          <span class="summary-val">{{ routeSummary.source === 'postgis' ? 'PostGIS' : 'WFS' }}</span>
        </div>
      </div>

      <!-- 路径节点列表 -->
      <div class="nodes-section">
        <div class="nodes-header">
          <span>河流路径节点</span>
          <span v-if="routeNodes.length > 0" class="nodes-count">{{ routeNodes.length }} 个</span>
        </div>

        <div v-if="routeNodes.length === 0" class="nodes-empty">
          <span v-if="isRouting">请点击地图中的蓝色河道开始计算下游路径。</span>
          <span v-else>点击上方「开始溯源查询」后选择任意河段查看汇流节点。</span>
        </div>

        <div v-else class="nodes-list">
          <div
            v-for="item in routeNodes"
            :key="item.code"
            class="node-row"
            :class="`is-${item.kind}`"
          >
            <span class="node-code">{{ item.code }}</span>
            <div class="node-content">
              <div class="node-title">{{ item.label }} · {{ item.riverName }}</div>
              <div class="node-meta">
                <span>位置进度 {{ item.pct }}%</span>
              </div>
            </div>
            <button
              type="button"
              class="node-locate-btn"
              @click="locateNode(item.code)"
            >
              定位
            </button>
          </div>
        </div>
      </div>

      <!-- 可折叠说明区（不再使用 z-index: 9999 浮窗） -->
      <div class="info-fold">
        <button
          type="button"
          class="info-toggle"
          @click="showPageInfo = !showPageInfo"
        >
          <span>服务与接口说明</span>
          <span>{{ showPageInfo ? '收起' : '展开' }}</span>
        </button>
        <div v-if="showPageInfo" class="info-body">
          <div>1. 底图与叠加层采用天地图 + GeoServer WMTS（hydro:ya_river）</div>
          <div>2. 登录态优先调用 PostGIS 接口 /get_geo_pg/geo/ya_river_route</div>
          <div>3. 游客态或鉴权失效时自动回退至公开 WFS 拓扑追踪</div>
        </div>
      </div>
    </aside>

    <!-- 左下角统一缩放状态条 -->
    <div class="river-bottom-left">
      <ZoomBadge :value="zoomValue" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, onActivated, onDeactivated } from 'vue'
import { RiverRouteTool } from '../../../public/js/river_route.js'
import { loadTiandituScript } from '@/utils/tiandituToken.js'
import { useMapAdapter } from '@/composables/map/useMapAdapter.js'
import { resolveApiBaseUrl } from '@/views/lab-3d/terrain/utilsTianditu.js'
import ZoomBadge from '@/components/routing/ZoomBadge.vue'

const mapSlot = ref(null)
const zoomValue = ref('--')
const showPageInfo = ref(false)

const mapLoading = ref(true)
const mapError = ref('')
const layerLoading = ref(false)
const layerError = ref('')
const wmtsReady = ref(false)
const isWmtsVisible = ref(true)

const isRouting = ref(false)
const isQuerying = ref(false)
const queryError = ref('')
const canRetryQuery = ref(false)

const routeNodes = ref([])
const routeSummary = ref(null)

let map = null
let wmtsLayer = null
let riverRouteTool = null
let zoomListener = null
let disposed = false

// 会话级共享天地图实例：空间索引三页与本页共用一份，切路由不重建
const mapAdapter = useMapAdapter({ engine: 'tdt', persist: true })
const mapScope = mapAdapter.createScope()

const apiBaseUrl = resolveApiBaseUrl()
const baseUrl = apiBaseUrl + '/geoserver/gwc/service/wmts?'
const imageURL = baseUrl +
  'Request=GetTile' +
  '&Service=WMTS' +
  '&Version=1.0.0' +
  '&LAYER=hydro%3Aya_river' +
  '&STYLE=' +
  '&Format=image%2Fpng' +
  '&TILEMATRIXSET=EPSG%3A900913' +
  '&TILEMATRIX=EPSG%3A900913%3A{z}' +
  '&TILEROW={y}' +
  '&TILECOL={x}'

const capsUrl = apiBaseUrl + '/geoserver/gwc/service/wmts?service=WMTS&version=1.0.0&request=GetCapabilities'

function formatDistance(km) {
  const n = Number(km)
  if (!Number.isFinite(n) || n <= 0) return '--'
  if (n < 1) return `${Math.round(n * 1000)} m`
  return `${n.toFixed(2)} km`
}

function updateZoomDisplay() {
  if (!map || typeof map.getZoom !== 'function') return
  const z = map.getZoom()
  if (!Number.isFinite(z)) return
  zoomValue.value = Number.isInteger(z) ? z : z.toFixed(1)
}

function addWmtsLayer(bounds) {
  if (!map || disposed) return
  if (wmtsLayer) {
    try {
      map.removeLayer(wmtsLayer)
    } catch {
      // ignore
    }
    wmtsLayer = null
  }
  const lay = new window.T.TileLayer(imageURL, {
    minZoom: 1,
    maxZoom: 18,
    bounds
  })
  lay.setZIndex(1000)
  if (isWmtsVisible.value) {
    map.addLayer(lay)
  }
  wmtsLayer = lay
  wmtsReady.value = true
  layerLoading.value = false
}

function loadCapabilitiesLayer() {
  layerLoading.value = true
  layerError.value = ''

  fetch(capsUrl)
    .then(res => {
      if (!res.ok) throw new Error(`GetCapabilities 请求失败: HTTP ${res.status}`)
      return res.text()
    })
    .then(xmlText => {
      if (!map || disposed) return
      const xml = new DOMParser().parseFromString(xmlText, 'text/xml')
      const wmtsLayers = Array.from(xml.getElementsByTagNameNS('*', 'Layer'))
      let bbox = null
      for (const layerEl of wmtsLayers) {
        const identEl = Array.from(layerEl.children).find(el => el.localName === 'Identifier')
        const ident = identEl?.textContent?.trim() || ''
        if (ident === 'hydro:ya_river' || ident === 'ya_river') {
          const bbEl = Array.from(layerEl.children).find(el => el.localName === 'WGS84BoundingBox')
          if (bbEl) {
            const lowerEl = Array.from(bbEl.children).find(el => el.localName === 'LowerCorner')
            const upperEl = Array.from(bbEl.children).find(el => el.localName === 'UpperCorner')
            const lower = lowerEl?.textContent?.trim().split(/\s+/).map(Number)
            const upper = upperEl?.textContent?.trim().split(/\s+/).map(Number)
            if (lower?.length === 2 && upper?.length === 2 && lower.every(Number.isFinite) && upper.every(Number.isFinite)) {
              bbox = { minx: lower[0], miny: lower[1], maxx: upper[0], maxy: upper[1] }
              break
            }
          }
        }
      }

      if (!bbox) throw new Error('未在 WMTS Capabilities 中找到 hydro:ya_river 范围')
      const fBounds = new window.T.LngLatBounds(
        new window.T.LngLat(bbox.minx, bbox.miny),
        new window.T.LngLat(bbox.maxx, bbox.maxy)
      )
      addWmtsLayer(fBounds)
    })
    .catch(err => {
      if (!map || disposed) return
      console.warn('GetCapabilities 解析失败，使用四川兜底范围:', err)
      layerError.value = '已使用默认范围加载水系图层'
      const fallbackBounds = new window.T.LngLatBounds(
        new window.T.LngLat(97.35, 26.05),
        new window.T.LngLat(108.55, 34.33)
      )
      addWmtsLayer(fallbackBounds)
    })
}

async function initRiverMap() {
  mapLoading.value = true
  mapError.value = ''
  try {
    await loadTiandituScript()
    if (disposed || !mapSlot.value) return

    if (!map) {
      map = mapScope.wrap(
        mapAdapter.acquire(mapSlot.value, {
          initialView: { center: [103.01, 29.99], zoom: 15 }
        }).map
      )
      zoomListener = () => updateZoomDisplay()
      map.addEventListener('zoomend', zoomListener)
    }

    updateZoomDisplay()
    loadCapabilitiesLayer()

    if (!riverRouteTool) {
      riverRouteTool = new RiverRouteTool(map, {
        apiUrl: apiBaseUrl + '/get_geo_pg/geo/ya_river_route',
        wfsUrl: apiBaseUrl + '/geoserver/hydro/ows',
        onLoadingChange: (loading) => {
          isQuerying.value = loading
          if (loading) {
            queryError.value = ''
            canRetryQuery.value = false
          }
        },
        onRoutingStateChange: (active) => {
          isRouting.value = active
        },
        onRouteResult: (payload) => {
          queryError.value = ''
          canRetryQuery.value = false
          routeNodes.value = payload.items || []
          routeSummary.value = {
            segmentCount: payload.segmentCount || 0,
            totalLengthKm: payload.totalLengthKm || 0,
            source: payload.source || 'wfs'
          }
        },
        onError: (message) => {
          queryError.value = message || '水系路径查询失败'
          canRetryQuery.value = Boolean(riverRouteTool?.lastQueryCoord)
        },
        onClear: () => {
          routeNodes.value = []
          routeSummary.value = null
        }
      })
    }
    mapLoading.value = false
  } catch (error) {
    console.error('加载天地图资源失败:', error)
    mapLoading.value = false
    mapError.value = '天地图资源加载失败，请检查网络后重试'
  }
}

function toggleLayer() {
  if (!wmtsLayer || !map) {
    loadCapabilitiesLayer()
    return
  }
  if (isWmtsVisible.value) {
    map.removeLayer(wmtsLayer)
    isWmtsVisible.value = false
  } else {
    map.addLayer(wmtsLayer)
    isWmtsVisible.value = true
  }
}

function toggleRiverRoute() {
  if (!riverRouteTool) return
  if (isRouting.value) {
    riverRouteTool.setRouting(false)
  } else {
    queryError.value = ''
    riverRouteTool.setRouting(true)
  }
}

function clearRoute() {
  queryError.value = ''
  canRetryQuery.value = false
  riverRouteTool?.clearRouteOverlays()
}

function retryQuery() {
  queryError.value = ''
  riverRouteTool?.retryLastQuery()
}

function locateNode(code) {
  riverRouteTool?.locatePoint(code)
}

function fitRoute() {
  riverRouteTool?.fitCurrentRoute()
}

onMounted(() => {
  initRiverMap()
})

onActivated(() => {
  if (mapSlot.value) {
    mapAdapter.attach(mapSlot.value)
    mapAdapter.resize()
    mapScope.show()
    updateZoomDisplay()
  }
  riverRouteTool?.resume()
})

onDeactivated(() => {
  riverRouteTool?.pause()
  mapScope.hide()
  if (mapSlot.value) {
    mapAdapter.detach(mapSlot.value)
  }
})

onUnmounted(() => {
  disposed = true
  if (map && zoomListener) {
    try {
      map.removeEventListener('zoomend', zoomListener)
    } catch {
      // ignore
    }
    zoomListener = null
  }
  if (riverRouteTool) {
    riverRouteTool.dispose()
    riverRouteTool = null
  }
  mapAdapter.release()
  map = null
  wmtsLayer = null
})
</script>

<style scoped>
.river-route-page {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: #041311;
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.river-map-canvas {
  position: relative;
  width: 100%;
  height: 100%;
}

.river-route-page.is-picking .river-map-canvas {
  cursor: crosshair;
}

.river-panel {
  position: absolute;
  top: 20px;
  right: 20px;
  z-index: 1000;
  width: 340px;
  max-height: calc(100% - 40px);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 14px;
  background: rgba(6, 22, 19, 0.94);
  border: 1px solid rgba(94, 206, 144, 0.24);
  box-shadow: 0 18px 40px rgba(0, 10, 9, 0.6);
  color: #edf7f3;
  overflow-y: auto;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.16);
}

.panel-title {
  font-size: 15px;
  font-weight: 700;
  color: #edf7f3;
}

.panel-mode {
  font-size: 12px;
  color: #90afa5;
}

.panel-mode.is-active {
  color: #6ee7b7;
  font-weight: 600;
}

.panel-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: #b4cec5;
}

.action-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.utility-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.btn-primary,
.btn-secondary,
.btn-ghost {
  height: 36px;
  padding: 0 12px;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.btn-primary {
  border: 1px solid rgba(94, 206, 144, 0.55);
  background: #34d399;
  color: #032118;
}

.btn-primary:hover:not(:disabled) {
  background: #5ece90;
}

.btn-primary.is-cancel {
  background: rgba(248, 113, 113, 0.18);
  border-color: rgba(248, 113, 113, 0.5);
  color: #fecaca;
}

.btn-primary.is-cancel:hover:not(:disabled) {
  background: rgba(248, 113, 113, 0.28);
}

.btn-secondary {
  border: 1px solid rgba(94, 206, 144, 0.28);
  background: rgba(14, 42, 36, 0.9);
  color: #dbf6de;
}

.btn-secondary:hover:not(:disabled) {
  border-color: rgba(94, 206, 144, 0.5);
  background: rgba(20, 56, 48, 0.95);
}

.btn-ghost {
  height: 32px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: transparent;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 500;
}

.btn-ghost:hover:not(:disabled) {
  border-color: rgba(94, 206, 144, 0.35);
  color: #ecfdf5;
}

.btn-primary:disabled,
.btn-secondary:disabled,
.btn-ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.legend-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  color: #90afa5;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.legend-swatch {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.legend-swatch.is-start { background: #10b981; }
.legend-swatch.is-junction { background: #f59e0b; }
.legend-swatch.is-end { background: #f87171; }
.legend-swatch.is-flow { background: #38bdf8; }

.inline-state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 9px;
  background: rgba(12, 37, 32, 0.92);
  border: 1px solid rgba(94, 206, 144, 0.24);
  font-size: 12px;
  color: #a7f3d0;
}

.inline-state.is-error {
  background: rgba(48, 16, 18, 0.85);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fecaca;
}

.inline-spinner {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid rgba(94, 206, 144, 0.28);
  border-top-color: #5ece90;
  animation: river-spin 0.8s linear infinite;
}

.inline-retry {
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(248, 113, 113, 0.16);
  color: #fef2f2;
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
}

.summary-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 10px;
  border-radius: 10px;
  background: rgba(11, 32, 28, 0.88);
  border: 1px solid rgba(94, 206, 144, 0.18);
}

.summary-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.summary-label {
  font-size: 11px;
  color: #90afa5;
}

.summary-val {
  font-size: 13px;
  font-weight: 700;
  color: #5ece90;
  font-variant-numeric: tabular-nums;
}

.nodes-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nodes-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.nodes-count {
  color: #90afa5;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.nodes-empty {
  padding: 14px 12px;
  border-radius: 9px;
  background: rgba(10, 29, 25, 0.72);
  border: 1px dashed rgba(94, 206, 144, 0.22);
  color: #90afa5;
  font-size: 12px;
  line-height: 1.5;
}

.nodes-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}

.node-row {
  display: grid;
  grid-template-columns: 38px 1fr auto;
  align-items: center;
  gap: 8px;
  padding: 8px 9px;
  border-radius: 9px;
  background: rgba(12, 34, 30, 0.86);
  border: 1px solid rgba(94, 206, 144, 0.14);
}

.node-code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 22px;
  border-radius: 6px;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: rgba(94, 206, 144, 0.14);
  color: #6ee7b7;
}

.node-row.is-junction .node-code {
  background: rgba(245, 158, 11, 0.16);
  color: #fcd34d;
}

.node-row.is-end .node-code {
  background: rgba(248, 113, 113, 0.16);
  color: #fca5a5;
}

.node-content {
  min-width: 0;
}

.node-title {
  font-size: 12px;
  font-weight: 600;
  color: #ecfdf5;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.node-meta {
  font-size: 11px;
  color: #90afa5;
  font-variant-numeric: tabular-nums;
}

.node-locate-btn {
  padding: 4px 9px;
  border-radius: 6px;
  border: 1px solid rgba(94, 206, 144, 0.35);
  background: rgba(94, 206, 144, 0.14);
  color: #d1fae5;
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
}

.node-locate-btn:hover {
  background: rgba(94, 206, 144, 0.28);
}

.info-fold {
  border-top: 1px solid rgba(94, 206, 144, 0.14);
  padding-top: 10px;
}

.info-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: transparent;
  border: none;
  padding: 0;
  color: #90afa5;
  font-size: 12px;
  cursor: pointer;
}

.info-toggle:hover {
  color: #dbf6de;
}

.info-body {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
  line-height: 1.5;
  color: #9fb8af;
}

.river-bottom-left {
  position: absolute;
  left: 20px;
  bottom: 20px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
}

@keyframes river-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 768px) {
  .river-panel {
    top: auto;
    right: 12px;
    left: 12px;
    bottom: 12px;
    width: auto;
    max-height: 52%;
  }
  .river-bottom-left {
    left: 12px;
    top: 16px;
    bottom: auto;
  }
}
</style>
