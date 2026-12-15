import { ref, reactive } from 'vue'
import L from 'leaflet'
import { routeApiBase } from './api.js'
import { safeParseJson } from '@/utils/request.js'

/**
 * 路网数据集域（第三阶段拆分：RoadRouteCalc 第二刀）。
 *
 * 负责：路网列表/管理弹窗/上传弹窗、背景路网图层的加载与显隐。
 * 地图实例通过 getMap() 访问器注入（项目既定 getMap 模式），
 * 内部不持有 map，避免与页面装配时序耦合。
 */
export function useRoadNetwork({ getMap, onNetworkSwitch } = {}) {
  const networksList = ref([])
  const editableNetworks = ref([])
  const networksLoading = ref(true)
  const rangeLoading = ref(false)
  const rangeError = ref('')
  const selectedNetworkId = ref('')
  const chkShowRoads = ref(true)

  const showManageModal = ref(false)
  const showUploadModal = ref(false)
  const isUploading = ref(false)
  const uploadMsg = reactive({
    show: false,
    text: '',
    color: ''
  })

  let roadNetworkLayer = null
  let roadCanvasRenderer = null
  let rangeLoadSeq = 0
  let rangeAbortController = null

  function getRoadCanvasRenderer() {
    if (!roadCanvasRenderer) {
      roadCanvasRenderer = L.canvas({ padding: 0.5 })
    }
    return roadCanvasRenderer
  }

  function abortPendingRange() {
    if (rangeAbortController) {
      rangeAbortController.abort()
      rangeAbortController = null
    }
  }

  function redrawRoadLayer() {
    if (roadCanvasRenderer && roadCanvasRenderer._map && typeof roadCanvasRenderer.redraw === 'function') {
      roadCanvasRenderer.redraw()
    }
  }

  function focusNetworkCenter(networkId) {
    const map = getMap?.()
    if (!map || !networkId) return
    const net = networksList.value.find(n => n.id === networkId)
    if (net && Number.isFinite(Number(net.centerLat)) && Number.isFinite(Number(net.centerLng))) {
      const z = Number.isFinite(Number(net.defaultZoom)) ? Math.min(Number(net.defaultZoom), 14) : 13
      map.setView([Number(net.centerLat), Number(net.centerLng)], z, { animate: false })
    }
  }

  function toggleRoadNetworkVisibility() {
    const map = getMap?.()
    if (!roadNetworkLayer || !map) return
    if (chkShowRoads.value) {
      if (!map.hasLayer(roadNetworkLayer)) {
        map.addLayer(roadNetworkLayer)
        redrawRoadLayer()
      }
    } else {
      if (map.hasLayer(roadNetworkLayer)) {
        map.removeLayer(roadNetworkLayer)
      }
    }
  }

  async function fetchRoadNetworks() {
    networksLoading.value = true
    rangeError.value = ''
    try {
      const response = await fetch(`${routeApiBase}/networks`)
      const res = await safeParseJson(response)
      if (res.code === 200 && Array.isArray(res.data) && res.data.length > 0) {
        networksList.value = res.data
        editableNetworks.value = res.data.map(net => ({
          ...net,
          editingName: net.name || net.id
        }))
        if (!selectedNetworkId.value || !res.data.some(n => n.id === selectedNetworkId.value)) {
          selectedNetworkId.value = res.data[0].id
        }
        focusNetworkCenter(selectedNetworkId.value)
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
      const map = getMap?.()
      if (roadNetworkLayer && map) {
        map.removeLayer(roadNetworkLayer)
        roadNetworkLayer = null
      }
    } finally {
      networksLoading.value = false
    }
  }

  function onNetworkChange() {
    // 切路网时清掉上一批起终点与路径（由页面注入，composable 不反向依赖 useRoutePlan）
    onNetworkSwitch?.()
    focusNetworkCenter(selectedNetworkId.value)
    loadRoadNetworkRange(selectedNetworkId.value)
  }

  async function loadRoadNetworkRange(networkId) {
    abortPendingRange()
    const loadSeq = ++rangeLoadSeq
    const controller = new AbortController()
    rangeAbortController = controller
    rangeLoading.value = true
    rangeError.value = ''

    const map = getMap?.()
    if (roadNetworkLayer && map) {
      map.removeLayer(roadNetworkLayer)
      roadNetworkLayer = null
    }
    const url = `${routeApiBase}/range` + (networkId ? `?networkId=${encodeURIComponent(networkId)}` : '')
    try {
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const res = await safeParseJson(response)
      if (loadSeq !== rangeLoadSeq) return
      const activeMap = getMap?.()
      if (res.code === 200 && res.data && activeMap) {
        roadNetworkLayer = L.geoJSON(res.data, {
          renderer: getRoadCanvasRenderer(),
          style: {
            color: '#5ece90',
            weight: 1.8,
            opacity: 0.78,
            lineCap: 'round',
            lineJoin: 'round'
          }
        })
        if (chkShowRoads.value) {
          roadNetworkLayer.addTo(activeMap)
        }
        const bounds = roadNetworkLayer.getBounds()
        if (bounds && bounds.isValid()) {
          activeMap.fitBounds(bounds, { padding: [40, 40], maxZoom: 15, animate: true, duration: 0.8 })
        }
        const featureCount = (res.data && res.data.features) ? res.data.features.length : 0
        console.log(`[路网切换成功] 当前切换至路网 ID: ${networkId}, 查得渲染要素总数: ${featureCount} 条`)
      } else if (res.code !== 200) {
        rangeError.value = res.msg || '路网矢量数据加载失败'
      }
    } catch (err) {
      if (err?.name === 'AbortError') return
      if (loadSeq !== rangeLoadSeq) return
      rangeError.value = `路网图层加载失败: ${err.message || '网络异常'}`
      console.error('加载路网背景 route_range 异常:', err)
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
    editableNetworks.value = networksList.value.map(net => ({
      ...net,
      editingName: net.name || net.id
    }))
    showManageModal.value = true
  }

  function openUploadFromManage() {
    showManageModal.value = false
    // 表单字段与文件选择器都已内聚到 ShpUploadModal，打开时由它自己重置
    uploadMsg.show = false
    showUploadModal.value = true
  }

  async function saveNetworkName(net) {
    const newName = net.editingName ? net.editingName.trim() : ''
    if (!newName) {
      alert('路网名称不能为空！')
      return
    }

    try {
      const url = `${routeApiBase}/update-name?networkId=${encodeURIComponent(net.id)}&name=${encodeURIComponent(newName)}`
      const response = await fetch(url, { method: 'POST' })
      const res = await safeParseJson(response)
      if (res.code === 200) {
        alert(`✅ ${res.msg || '名称更新成功！'}`)
        fetchRoadNetworks()
      } else {
        alert(`❌ 更新失败: ${res.msg}`)
      }
    } catch (err) {
      alert(`❌ 请求异常: ${err.message}`)
    }
  }

  async function deleteNetwork(net) {
    if (!confirm(`⚠️ 危险操作确认：\n确认要彻底删除路网【${net.name}】及其 PostgreSQL 数据库物理表 (${net.id}_base 和 ${net.id}_base_noded) 吗？\n此操作不可撤销！`)) {
      return
    }

    try {
      const response = await fetch(`${routeApiBase}/delete?networkId=${encodeURIComponent(net.id)}`, { method: 'POST' })
      const res = await safeParseJson(response)
      if (res.code === 200) {
        alert(`✅ ${res.msg || '删除成功！'}`)
        fetchRoadNetworks()
      } else {
        alert(`❌ 删除失败: ${res.msg}`)
      }
    } catch (err) {
      alert(`❌ 请求异常: ${err.message}`)
    }
  }

  async function submitUpload(payload = {}) {
    const files = payload.files || []
    const netId = (payload.netId || '').trim()
    const netName = (payload.netName || '').trim()
    const encoding = payload.encoding || 'GBK'

    if (!files || files.length === 0) {
      alert('请先选择包含 .shp 文件的本地文件夹！')
      return
    }
    if (!netId) {
      alert('请输入路网标识 Code（例: cd_road）！')
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(netId)) {
      alert('路网标识 Code 格式不合法，仅支持字母、数字和下划线！')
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
      alert('选择的文件夹中未找到核心 .shp 空间图形主文件，请选择包含 Shapefile 的文件夹！')
      return
    }
    if (!hasDbf) {
      alert('选择的文件夹中缺少 .dbf 属性文件！Shapefile 图层必须包含配套的 .dbf 属性表。')
      return
    }

    // 客户端前端预检 .prj 文件坐标系
    if (prjFile) {
      try {
        const prjText = await prjFile.text()
        if (prjText && (prjText.includes('PROJCS') || prjText.includes('Mercator') || prjText.includes('Gauss_Kruger') || prjText.includes('UTM'))) {
          const confirmGo = confirm('⚠️ 投影预检提醒：\n检测到 .prj 文件定义为平面投影坐标系 (如高斯克吕格/墨卡托米制坐标)。\npgRouting 建图要求坐标系必须为 WGS84 经纬度 (EPSG:4326)，直接上传可能会导致服务端校验失败。\n是否仍要继续上传？')
          if (!confirmGo) return
        }
      } catch (e) {
        // 忽略读取异常，由服务端执行强校验
      }
    }

    formData.append('networkId', netId)
    formData.append('networkName', netName || netId)
    formData.append('encoding', encoding)

    uploadMsg.show = true
    uploadMsg.color = '#38bdf8'
    uploadMsg.text = '⏳ 正在转换并构建拓扑路网中（拆线、打断节点、构建拓扑），请稍候...'
    isUploading.value = true

    try {
      const response = await fetch(`${routeApiBase}/upload-shp-folder`, {
        method: 'POST',
        body: formData
      })
      isUploading.value = false

      if (response.status === 413) {
        uploadMsg.color = '#ef4444'
        uploadMsg.text = '❌ 上传失败 (HTTP 413 Content Too Large)：矢量文件夹体积超过服务器反向代理限制！\n【解决办法】：请在服务器 Nginx 配置文件 (/etc/nginx/nginx.conf) 的 http / server / location 块中设置:\n    client_max_body_size 500M;\n然后运行 sudo nginx -s reload 重新加载 Nginx 配置。'
        return
      }

      let res
      try {
        res = await response.json()
      } catch (e) {
        uploadMsg.color = '#ef4444'
        uploadMsg.text = `❌ 服务器响应异常 (HTTP ${response.status})：未能获取正确的 JSON 响应。\n可能是 Nginx / 网关代理拦截了请求 (如超时或文件体积受限)。`
        return
      }

      if (res.code === 200) {
        uploadMsg.color = '#10b981'
        uploadMsg.text = `✅ ${res.data ? res.data.msg : (res.msg || '路网构建成功！')}`
        setTimeout(() => {
          showUploadModal.value = false
          fetchRoadNetworks()
        }, 1500)
      } else {
        uploadMsg.color = '#ef4444'
        uploadMsg.text = `${res.msg || '构建失败'}`
      }
    } catch (err) {
      isUploading.value = false
      uploadMsg.color = '#ef4444'
      uploadMsg.text = `❌ 网络请求异常: ${err.message}`
      console.error('Upload Error:', err)
    }
  }

  return {
    networksList,
    editableNetworks,
    networksLoading,
    rangeLoading,
    rangeError,
    selectedNetworkId,
    chkShowRoads,
    showManageModal,
    showUploadModal,
    isUploading,
    uploadMsg,
    fetchRoadNetworks,
    onNetworkChange,
    loadRoadNetworkRange,
    toggleRoadNetworkVisibility,
    redrawRoadLayer,
    abortPendingRange,
    openManageModal,
    openUploadFromManage,
    saveNetworkName,
    deleteNetwork,
    submitUpload
  }
}