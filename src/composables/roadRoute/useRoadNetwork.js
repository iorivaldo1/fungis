import { ref, reactive, computed } from 'vue'
import L from 'leaflet'
import { routeApiBase, pgrbApiBase, xzqApiBase, wmtsRoadTileUrl } from './api.js'
import { safeParseJson } from '@/utils/request.js'
import { BoundaryRouteDecode } from '@/utils/boundary_route_decode.js'
import { createLeafletBoundaryShaderLayer } from '@/utils/leafletBoundaryShaderLayer.js'

const LEGACY_RANGE_LIMIT = 3000

const LEVEL_LABELS = {
  province: '省级',
  city: '市级',
  county: '区县',
  town: '乡镇',
  village: '村社/街道',
  shp: '自定义SHP',
  custom: '自定义',
  legacy: '基础路网'
}

function inferNetworkLevel(net, pgrbInfo) {
  const id = String(net?.id || '')
  if (id.startsWith('xzq_province_')) return 'province'
  if (id.startsWith('xzq_city_')) return 'city'
  if (id.startsWith('xzq_county_')) return 'county'
  if (id.startsWith('xzq_town_')) return 'town'
  if (id.startsWith('xzq_village_') || id.startsWith('xzq_street_')) return 'village'
  if (id.startsWith('shp_') || pgrbInfo?.level === 'shp' || net?.level === 'shp') return 'shp'
  if (pgrbInfo?.level && LEVEL_LABELS[pgrbInfo.level]) return pgrbInfo.level
  if (net?.level && LEVEL_LABELS[net.level]) return net.level
  if (pgrbInfo) return 'custom'
  return 'legacy'
}

function toFiniteCount(val) {
  if (val === null || val === undefined || val === '') return null
  const num = Number(val)
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null
}

function enrichNetworkRecord(net, pgrbMap) {
  const id = String(net?.id || '')
  const pgrbInfo = pgrbMap.get(id) || null
  const level = inferNetworkLevel(net, pgrbInfo)
  const edgeCount = toFiniteCount(pgrbInfo?.edgeCount ?? net?.edgeCount)
  const nodeCount = toFiniteCount(pgrbInfo?.nodeCount ?? net?.nodeCount)
  return {
    ...net,
    id,
    level,
    levelLabel: LEVEL_LABELS[level] || '基础路网',
    edgeCount,
    nodeCount,
    hasPgrbMeta: Boolean(pgrbInfo),
    isLegacyTruncatedRisk: edgeCount !== null && edgeCount > LEGACY_RANGE_LIMIT
  }
}

/**
 * 路网数据集域（WMTS 切片 + PGRB 边界光效版）。
 *
 * 彻底替换被后端硬截断在 3,000 条的 /data-manage/range 矢量底图：
 * - 使用 GeoServer WMTS `basemap:sc_road` 提供完整、流畅的道路底图切片；
 * - 使用 `/pgrb/meta` + `/pgrb/boundary-binary`（兜底 `/xzq/boundary`）渲染区域边界流光轮廓；
 * - 保留全部路网（2D/3D/自定义 SHP）并一次性并发合并 `/pgrb/list` 补齐级别与边数；
 * - 移除全部原生 alert()/confirm() 阻塞弹窗，改为内联提示与行内二次确认。
 */
export function useRoadNetwork({ getMap, onNetworkSwitch } = {}) {
  const networksList = ref([])
  const editableNetworks = ref([])
  const networksLoading = ref(true)
  const rangeLoading = ref(false)
  const rangeError = ref('')
  const truncationWarning = ref('')
  const coverageNotice = ref('')
  const selectedNetworkId = ref('')
  const chkShowRoads = ref(true)

  const showManageModal = ref(false)
  const showUploadModal = ref(false)
  const isUploading = ref(false)
  const pendingDeleteNetworkId = ref(null)
  const pendingPrjConfirm = ref(false)
  const uploadMsg = reactive({
    show: false,
    text: '',
    color: ''
  })
  const manageNotice = reactive({
    show: false,
    type: 'info', // 'info' | 'success' | 'warning' | 'error'
    text: ''
  })

  let wmtsRoadLayer = null
  let boundaryHighlightLayer = null
  let rangeLoadSeq = 0
  let rangeAbortController = null
  let pendingUploadFormData = null
  let manageNoticeTimer = null

  const selectedNetwork = computed(() => {
    if (!selectedNetworkId.value) return null
    return networksList.value.find(n => n.id === selectedNetworkId.value) || null
  })

  function setManageNotice(type, text, autoClearMs = 0) {
    if (manageNoticeTimer) {
      clearTimeout(manageNoticeTimer)
      manageNoticeTimer = null
    }
    manageNotice.show = true
    manageNotice.type = type
    manageNotice.text = text
    if (autoClearMs > 0) {
      manageNoticeTimer = setTimeout(() => {
        manageNotice.show = false
        manageNoticeTimer = null
      }, autoClearMs)
    }
  }

  function clearManageNotice() {
    if (manageNoticeTimer) {
      clearTimeout(manageNoticeTimer)
      manageNoticeTimer = null
    }
    manageNotice.show = false
    manageNotice.text = ''
  }

  function abortPendingRange() {
    if (rangeAbortController) {
      rangeAbortController.abort()
      rangeAbortController = null
    }
  }

  function initRoadTileLayer() {
    const map = getMap?.()
    if (!map) return
    if (!wmtsRoadLayer) {
      wmtsRoadLayer = L.tileLayer(wmtsRoadTileUrl, {
        minZoom: 1,
        maxZoom: 18,
        opacity: 0.85,
        zIndex: 300
      })
    }
    if (chkShowRoads.value && !map.hasLayer(wmtsRoadLayer)) {
      wmtsRoadLayer.addTo(map)
    }
  }

  function clearBoundaryLayer(targetMap) {
    const map = targetMap || getMap?.()
    if (boundaryHighlightLayer && map) {
      try {
        map.removeLayer(boundaryHighlightLayer)
      } catch {
        // 忽略已卸载图层
      }
    }
    boundaryHighlightLayer = null
  }

  function redrawRoadLayer() {
    if (wmtsRoadLayer && typeof wmtsRoadLayer.redraw === 'function') {
      wmtsRoadLayer.redraw()
    }
    if (boundaryHighlightLayer && typeof boundaryHighlightLayer._onResize === 'function') {
      boundaryHighlightLayer._onResize()
    }
  }

  function flyMapToBounds(map, bounds, options = { padding: [50, 50], duration: 0.8, maxZoom: 17 }) {
    return new Promise((resolve) => {
      if (!map || !bounds || (typeof bounds.isValid === 'function' && !bounds.isValid())) {
        resolve()
        return
      }
      let resolved = false
      const onMoveEnd = () => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }
      map.once('moveend', onMoveEnd)
      map.fitBounds(bounds, {
        padding: options.padding || [50, 50],
        maxZoom: options.maxZoom !== undefined ? options.maxZoom : 17,
        animate: true,
        duration: options.duration || 0.8
      })
      setTimeout(() => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }, (options.duration || 0.8) * 1000 + 100)
    })
  }

  function flyMapToCenter(map, lat, lng, zoom = 15, duration = 0.8) {
    return new Promise((resolve) => {
      if (!map || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
        resolve()
        return
      }
      let resolved = false
      const onMoveEnd = () => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }
      map.once('moveend', onMoveEnd)
      map.setView([Number(lat), Number(lng)], zoom, { animate: true, duration })
      setTimeout(() => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }, duration * 1000 + 100)
    })
  }

  function focusNetworkCenter(networkId, duration = 0.8) {
    const map = getMap?.()
    if (!map || !networkId) return Promise.resolve()
    const net = networksList.value.find(n => n.id === networkId)
    if (net && Number.isFinite(Number(net.centerLat)) && Number.isFinite(Number(net.centerLng))) {
      const z = Number.isFinite(Number(net.defaultZoom)) ? Number(net.defaultZoom) : 15
      return flyMapToCenter(map, net.centerLat, net.centerLng, z, duration)
    }
    return Promise.resolve()
  }

  function toggleRoadNetworkVisibility() {
    const map = getMap?.()
    if (!map) return
    if (!wmtsRoadLayer) {
      initRoadTileLayer()
    }
    if (chkShowRoads.value) {
      if (wmtsRoadLayer && !map.hasLayer(wmtsRoadLayer)) {
        map.addLayer(wmtsRoadLayer)
      }
      if (boundaryHighlightLayer && !map.hasLayer(boundaryHighlightLayer)) {
        boundaryHighlightLayer.addTo(map)
      }
    } else {
      if (wmtsRoadLayer && map.hasLayer(wmtsRoadLayer)) {
        map.removeLayer(wmtsRoadLayer)
      }
      if (boundaryHighlightLayer && map.hasLayer(boundaryHighlightLayer)) {
        map.removeLayer(boundaryHighlightLayer)
      }
    }
  }

  function syncEditableNetworks() {
    editableNetworks.value = networksList.value.map(net => ({
      ...net,
      editingName: net.name || net.id
    }))
  }

  function updateNetworkStats(networkId, stats = {}) {
    const idx = networksList.value.findIndex(n => n.id === networkId)
    if (idx === -1) return
    const current = networksList.value[idx]
    const edgeCount = toFiniteCount(stats.edgeCount ?? current.edgeCount)
    const nodeCount = toFiniteCount(stats.nodeCount ?? current.nodeCount)
    const updated = {
      ...current,
      edgeCount,
      nodeCount,
      hasPgrbMeta: stats.hasPgrbMeta ?? current.hasPgrbMeta,
      isLegacyTruncatedRisk: edgeCount !== null && edgeCount > LEGACY_RANGE_LIMIT
    }
    networksList.value[idx] = updated
    const editIdx = editableNetworks.value.findIndex(n => n.id === networkId)
    if (editIdx !== -1) {
      editableNetworks.value[editIdx] = {
        ...updated,
        editingName: editableNetworks.value[editIdx].editingName
      }
    }
  }

  async function fetchRoadNetworks() {
    networksLoading.value = true
    rangeError.value = ''
    try {
      const [networksResult, pgrbResult] = await Promise.allSettled([
        fetch(`${routeApiBase}/networks`).then(safeParseJson),
        fetch(`${pgrbApiBase}/list?level=all`).then(safeParseJson)
      ])

      if (networksResult.status !== 'fulfilled') {
        throw networksResult.reason || new Error('网络异常')
      }

      const res = networksResult.value
      const pgrbMap = new Map()
      if (pgrbResult.status === 'fulfilled' && pgrbResult.value?.code === 200 && Array.isArray(pgrbResult.value.data)) {
        for (const item of pgrbResult.value.data) {
          const pid = String(item?.networkId || item?.id || '')
          if (pid) pgrbMap.set(pid, item)
        }
      }

      if (res.code === 200 && Array.isArray(res.data) && res.data.length > 0) {
        networksList.value = res.data.map(net => enrichNetworkRecord(net, pgrbMap))
        syncEditableNetworks()
        if (!selectedNetworkId.value || !networksList.value.some(n => n.id === selectedNetworkId.value)) {
          selectedNetworkId.value = networksList.value[0].id
        }
        initRoadTileLayer()
        loadRoadNetworkRange(selectedNetworkId.value)
      } else {
        networksList.value = []
        editableNetworks.value = []
        rangeError.value = '暂无可用路网配置'
      }
    } catch (err) {
      console.error('获取路网配置列表异常:', err)
      networksList.value = []
      editableNetworks.value = []
      rangeError.value = `路网配置加载失败: ${err.message || '网络异常'}`
      clearBoundaryLayer()
    } finally {
      networksLoading.value = false
    }
  }

  function onNetworkChange() {
    onNetworkSwitch?.()
    loadRoadNetworkRange(selectedNetworkId.value)
  }

  async function fetchXzqBoundaryFallback(networkId, signal) {
    try {
      const resp = await fetch(`${xzqApiBase}/boundary?networkId=${encodeURIComponent(networkId)}`, { signal })
      if (!resp.ok) return null
      const json = await safeParseJson(resp)
      if (json.code === 200 && json.data && json.data.geojson) {
        const raw = json.data.geojson
        return typeof raw === 'string' ? JSON.parse(raw) : raw
      }
    } catch (err) {
      if (err?.name === 'AbortError') throw err
    }
    return null
  }

  async function loadRoadNetworkRange(networkId) {
    abortPendingRange()
    const loadSeq = ++rangeLoadSeq
    const controller = new AbortController()
    rangeAbortController = controller
    rangeLoading.value = true
    rangeError.value = ''
    truncationWarning.value = ''
    coverageNotice.value = ''

    const map = getMap?.()
    clearBoundaryLayer(map)
    initRoadTileLayer()

    if (!networkId) {
      rangeLoading.value = false
      return
    }

    const activeNet = networksList.value.find(n => n.id === networkId) || null
    let meta = null
    let boundaryGeo = null
    let metaFailed = false

    try {
      const metaUrl = `${pgrbApiBase}/meta?networkId=${encodeURIComponent(networkId)}`
      const boundaryUrl = `${pgrbApiBase}/boundary-binary?networkId=${encodeURIComponent(networkId)}`

      const [metaResult, boundaryResult] = await Promise.allSettled([
        fetch(metaUrl, { signal: controller.signal }),
        fetch(boundaryUrl, { signal: controller.signal })
      ])

      if (loadSeq !== rangeLoadSeq) return

      if (metaResult.status === 'fulfilled' && metaResult.value.ok) {
        const metaJson = await safeParseJson(metaResult.value)
        if (metaJson.code === 200 && metaJson.data) {
          meta = metaJson.data
          updateNetworkStats(networkId, {
            edgeCount: meta.edgeCount,
            nodeCount: meta.nodeCount,
            hasPgrbMeta: true
          })
        } else {
          metaFailed = true
        }
      } else {
        if (metaResult.status === 'rejected' && metaResult.reason?.name === 'AbortError') return
        metaFailed = true
      }

      if (boundaryResult.status === 'fulfilled' && boundaryResult.value.ok) {
        const buf = await boundaryResult.value.arrayBuffer()
        if (buf && buf.byteLength >= 8) {
          try {
            const decoded = BoundaryRouteDecode.decodeBoundary(buf)
            boundaryGeo = decoded?.geojson || null
          } catch (decodeErr) {
            console.warn('[pgRouting] 边界二进制流解码异常，将尝试回退 GeoJSON 边界:', decodeErr)
          }
        }
      } else if (boundaryResult.status === 'rejected' && boundaryResult.reason?.name === 'AbortError') {
        return
      }

      if (!boundaryGeo && meta?.boundaryGeoJSON) {
        boundaryGeo = meta.boundaryGeoJSON
      }

      if (!boundaryGeo) {
        boundaryGeo = await fetchXzqBoundaryFallback(networkId, controller.signal)
      }

      if (loadSeq !== rangeLoadSeq) return
      const activeMap = getMap?.()
      if (!activeMap) return

      // 与 PGRB A* 页面保持一致：仅在拿到最终元数据/边界后执行一次平滑飞行，到位后再渲染光效边界
      if (meta?.bbox &&
        Number.isFinite(Number(meta.bbox.minLat)) &&
        Number.isFinite(Number(meta.bbox.minLng)) &&
        Number.isFinite(Number(meta.bbox.maxLat)) &&
        Number.isFinite(Number(meta.bbox.maxLng))
      ) {
        const bounds = L.latLngBounds(
          [Number(meta.bbox.minLat), Number(meta.bbox.minLng)],
          [Number(meta.bbox.maxLat), Number(meta.bbox.maxLng)]
        )
        await flyMapToBounds(activeMap, bounds, { padding: [50, 50], maxZoom: 17, duration: 0.8 })
      } else if (boundaryGeo) {
        try {
          const tempBounds = L.geoJSON(boundaryGeo).getBounds()
          if (tempBounds && tempBounds.isValid()) {
            await flyMapToBounds(activeMap, tempBounds, { padding: [50, 50], maxZoom: 17, duration: 0.8 })
          } else {
            await focusNetworkCenter(networkId, 0.8)
          }
        } catch {
          await focusNetworkCenter(networkId, 0.8)
        }
      } else {
        await focusNetworkCenter(networkId, 0.8)
      }

      if (loadSeq !== rangeLoadSeq) return

      if (boundaryGeo) {
        boundaryHighlightLayer = createLeafletBoundaryShaderLayer(boundaryGeo, {
          haloColor: [0.02, 0.56, 0.44],
          coreColor: [0.37, 0.85, 0.62],
          lineWidth: 16.0,
          speed: 58.0
        })
        if (chkShowRoads.value) {
          boundaryHighlightLayer.addTo(activeMap)
        }
      }

      const finalEdgeCount = toFiniteCount(meta?.edgeCount ?? activeNet?.edgeCount)
      if (finalEdgeCount !== null && finalEdgeCount > LEGACY_RANGE_LIMIT) {
        truncationWarning.value =
          `该路网共 ${finalEdgeCount.toLocaleString()} 条边（旧版矢量接口会截断至前 ${LEGACY_RANGE_LIMIT.toLocaleString()} 条），已切换为完整 WMTS 切片与边界遮罩`
      } else if (metaFailed) {
        coverageNotice.value = boundaryGeo
          ? '该路网暂无 PGRB 元数据，已使用 WMTS 切片与行政边界回退显示'
          : '该路网暂无 PGRB 元数据与边界轮廓；若超出四川 WMTS 覆盖范围，请直接通过路径规划查看结果'
      }
    } catch (err) {
      if (err?.name === 'AbortError') return
      if (loadSeq !== rangeLoadSeq) return
      rangeError.value = `路网边界加载失败: ${err.message || '网络异常'}`
      console.error('加载 pgRouting 路网元数据与边界异常:', err)
    } finally {
      if (loadSeq === rangeLoadSeq) {
        rangeLoading.value = false
        if (rangeAbortController === controller) {
          rangeAbortController = null
        }
      }
    }
  }

  function openManageModal() {
    syncEditableNetworks()
    pendingDeleteNetworkId.value = null
    clearManageNotice()
    showManageModal.value = true
  }

  function openUploadFromManage() {
    showManageModal.value = false
    pendingDeleteNetworkId.value = null
    clearManageNotice()
    pendingPrjConfirm.value = false
    pendingUploadFormData = null
    uploadMsg.show = false
    showUploadModal.value = true
  }

  async function saveNetworkName(net) {
    const newName = net.editingName ? net.editingName.trim() : ''
    if (!newName) {
      setManageNotice('warning', '路网名称不能为空')
      return
    }

    try {
      const url = `${routeApiBase}/update-name?networkId=${encodeURIComponent(net.id)}&name=${encodeURIComponent(newName)}`
      const response = await fetch(url, { method: 'POST' })
      const res = await safeParseJson(response)
      if (res.code === 200) {
        setManageNotice('success', res.msg || `已更新「${net.id}」显示名称`, 3200)
        fetchRoadNetworks()
      } else {
        setManageNotice('error', `更新失败: ${res.msg || '服务端拒绝请求'}`)
      }
    } catch (err) {
      setManageNotice('error', `请求异常: ${err.message || '网络异常'}`)
    }
  }

  function requestDeleteNetwork(net) {
    if (!net?.id) return
    pendingDeleteNetworkId.value = net.id
    clearManageNotice()
  }

  function cancelDeleteNetwork() {
    pendingDeleteNetworkId.value = null
  }

  async function confirmDeleteNetwork(net) {
    if (!net?.id) return
    pendingDeleteNetworkId.value = null
    try {
      const response = await fetch(`${routeApiBase}/delete?networkId=${encodeURIComponent(net.id)}`, { method: 'POST' })
      const res = await safeParseJson(response)
      if (res.code === 200) {
        setManageNotice('success', res.msg || `已删除路网「${net.name || net.id}」`, 3600)
        fetchRoadNetworks()
      } else {
        setManageNotice('error', `删除失败: ${res.msg || '服务端拒绝请求'}`)
      }
    } catch (err) {
      setManageNotice('error', `请求异常: ${err.message || '网络异常'}`)
    }
  }

  function showUploadError(text) {
    uploadMsg.show = true
    uploadMsg.color = '#f87171'
    uploadMsg.text = text
  }

  async function executeUploadFormData(formData) {
    pendingPrjConfirm.value = false
    pendingUploadFormData = null

    uploadMsg.show = true
    uploadMsg.color = '#7dd3fc'
    uploadMsg.text = '正在转换并构建拓扑路网（拆线、打断节点、构建拓扑），请稍候...'
    isUploading.value = true

    try {
      const response = await fetch(`${routeApiBase}/upload-shp-folder`, {
        method: 'POST',
        body: formData
      })
      isUploading.value = false

      if (response.status === 413) {
        showUploadError('上传失败 (HTTP 413)：矢量文件夹体积超过服务器反向代理限制，请联系管理员调大 Nginx client_max_body_size 后重试。')
        return
      }

      let res
      try {
        res = await response.json()
      } catch {
        showUploadError(`服务器响应异常 (HTTP ${response.status})：未返回有效的 JSON 数据，可能是网关超时或文件体积受限。`)
        return
      }

      if (res.code === 200) {
        uploadMsg.color = '#5ece90'
        uploadMsg.text = res.data ? (res.data.msg || '路网构建成功') : (res.msg || '路网构建成功')
        setTimeout(() => {
          showUploadModal.value = false
          fetchRoadNetworks()
        }, 1200)
      } else {
        showUploadError(res.msg || '路网构建失败')
      }
    } catch (err) {
      isUploading.value = false
      showUploadError(`网络请求异常: ${err.message || '未知错误'}`)
      console.error('Upload Error:', err)
    }
  }

  async function submitUpload(payload = {}) {
    const files = payload.files || []
    const netId = (payload.netId || '').trim()
    const netName = (payload.netName || '').trim()
    const encoding = payload.encoding || 'GBK'

    pendingPrjConfirm.value = false
    pendingUploadFormData = null

    if (!files || files.length === 0) {
      showUploadError('请先选择包含 .shp 文件的本地文件夹')
      return
    }
    if (!netId) {
      showUploadError('请输入路网标识 Code（例: cd_road）')
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(netId)) {
      showUploadError('路网标识 Code 格式不合法，仅支持字母、数字和下划线')
      return
    }

    const shpRelatedExtensions = ['.shp', '.dbf', '.shx', '.prj', '.cpg', '.sbn', '.sbx']
    let hasShp = false
    let hasDbf = false
    let prjFile = null
    const formData = new FormData()

    for (let i = 0; i < files.length; i++) {
      const fname = files[i].name.toLowerCase()
      const ext = fname.substring(fname.lastIndexOf('.'))
      if (shpRelatedExtensions.includes(ext)) {
        formData.append('files', files[i])
        if (ext === '.shp') hasShp = true
        if (ext === '.dbf') hasDbf = true
        if (ext === '.prj') prjFile = files[i]
      }
    }

    if (!hasShp) {
      showUploadError('所选文件夹中未找到核心 .shp 空间图形主文件')
      return
    }
    if (!hasDbf) {
      showUploadError('所选文件夹中缺少配套的 .dbf 属性文件')
      return
    }

    formData.append('networkId', netId)
    formData.append('networkName', netName || netId)
    formData.append('encoding', encoding)

    // 前端预检 .prj 投影定义：命中平面投影时使用内联确认条，不使用浏览器 confirm()
    if (prjFile) {
      try {
        const prjText = await prjFile.text()
        if (prjText && (prjText.includes('PROJCS') || prjText.includes('Mercator') || prjText.includes('Gauss_Kruger') || prjText.includes('UTM'))) {
          pendingUploadFormData = formData
          pendingPrjConfirm.value = true
          uploadMsg.show = true
          uploadMsg.color = '#fbbf24'
          uploadMsg.text = '检测到 .prj 文件为平面投影坐标系（高斯克吕格/墨卡托等）。pgRouting 建图要求 WGS84 经纬度 (EPSG:4326)，直接上传可能校验失败，是否仍继续上传？'
          return
        }
      } catch {
        // 忽略读取异常，交由服务端执行校验
      }
    }

    await executeUploadFormData(formData)
  }

  function confirmPrjUpload() {
    if (!pendingUploadFormData) return
    executeUploadFormData(pendingUploadFormData)
  }

  function cancelPrjUpload() {
    pendingPrjConfirm.value = false
    pendingUploadFormData = null
    uploadMsg.show = false
    uploadMsg.text = ''
  }

  function dismissRoadNotice() {
    truncationWarning.value = ''
    coverageNotice.value = ''
  }

  function disposeRoadLayers() {
    abortPendingRange()
    if (manageNoticeTimer) {
      clearTimeout(manageNoticeTimer)
      manageNoticeTimer = null
    }
    const map = getMap?.()
    clearBoundaryLayer(map)
    if (wmtsRoadLayer && map) {
      try {
        map.removeLayer(wmtsRoadLayer)
      } catch {
        // 忽略已卸载图层
      }
    }
    wmtsRoadLayer = null
  }

  return {
    networksList,
    editableNetworks,
    selectedNetwork,
    networksLoading,
    rangeLoading,
    rangeError,
    truncationWarning,
    coverageNotice,
    selectedNetworkId,
    chkShowRoads,
    showManageModal,
    showUploadModal,
    isUploading,
    pendingDeleteNetworkId,
    pendingPrjConfirm,
    uploadMsg,
    manageNotice,
    initRoadTileLayer,
    fetchRoadNetworks,
    onNetworkChange,
    loadRoadNetworkRange,
    toggleRoadNetworkVisibility,
    redrawRoadLayer,
    abortPendingRange,
    dismissRoadNotice,
    openManageModal,
    openUploadFromManage,
    clearManageNotice,
    saveNetworkName,
    requestDeleteNetwork,
    cancelDeleteNetwork,
    confirmDeleteNetwork,
    submitUpload,
    confirmPrjUpload,
    cancelPrjUpload,
    disposeRoadLayers
  }
}