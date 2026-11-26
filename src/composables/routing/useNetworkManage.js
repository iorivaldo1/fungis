import L from 'leaflet'

/**
 * 路网管理：管理弹窗/建网弹窗/SHP 上传弹窗的开关，路网改名·重编译·删除，
 * SHP 上传建网（上传 → 编译 V4 两段式），以及行政区划列表的分页加载、去重与选中高亮。
 *
 * 所有表单状态与列表状态仍由父页持有（模板直接双向绑定），
 * 本 composable 只维护文件选择过程中产生的临时对象（detectedShpFile / detectedMatchedFiles）。
 */
export function useNetworkManage({
  getMap,
  /* 列表与选中 */
  networksList,
  editableNetworks,
  selectedLevelFilter,
  /* 管理弹窗 */
  showManageModal,
  manageLevelFilter,
  /* 建网弹窗与区划列表 */
  showXzqModal,
  xzqLevels,
  currentLevel,
  xzqFields,
  xzqList,
  xzqSearchKeyword,
  xzqListLoading,
  isXzqLoadingMore,
  selectedXzqItem,
  xzqPage,
  xzqPageSize,
  xzqTotal,
  xzqHasMore,
  xzqMsg,
  /* SHP 上传弹窗 */
  showUploadModal,
  uploadMode,
  uploadNetId,
  uploadNetName,
  uploadEncoding,
  isUploadingShp,
  uploadSubmitText,
  uploadMsg,
  shpFilesSummary,
  /* 外部能力 */
  getXzqItemFullName,
  getNetworkLevel,
  getExistingXzqIdSet,
  getExistingXzqNameSet,
  fetchRoadNetworks,
  flyMapToBounds,
  getXzqHighlightLayer,
  setXzqHighlightLayer,
  pgrbApiBase,
  routeDataManageApiBase,
  xzqApiBase
}) {
  let detectedShpFile = null
  let detectedMatchedFiles = []

  function openManageModal() {
    editableNetworks.value = networksList.value.map(net => ({
      ...net,
      editingName: net.name || net.id
    }))
    manageLevelFilter.value = selectedLevelFilter.value || 'county'
    showManageModal.value = true
  }

  function openXzqFromManage() {
    showManageModal.value = false
    xzqMsg.show = false
    selectedXzqItem.value = null
    xzqSearchKeyword.value = ''
    showXzqModal.value = true
    initXzqLevels()
  }

  function openUploadModal(mode = 'folder') {
    uploadMode.value = mode
    showManageModal.value = false
    showXzqModal.value = false
    showUploadModal.value = true
    uploadMsg.show = false
    shpFilesSummary.show = false
    uploadNetId.value = ''
    uploadNetName.value = ''
    uploadEncoding.value = 'GBK'
    detectedShpFile = null
    detectedMatchedFiles = []
    isUploadingShp.value = false
    uploadSubmitText.value = '⏳ 处理中...'
    // file input 由 v-if 重新挂载，无需再手动清空（清空逻辑见 ShpUploadModal 内 watch(uploadMode)）
  }

  function openUploadFromManage(mode = 'folder') {
    showManageModal.value = false
    openUploadModal(mode)
  }

  function switchUploadMode(mode) {
    if (uploadMode.value === mode) return
    uploadMode.value = mode
    detectedShpFile = null
    detectedMatchedFiles = []
    shpFilesSummary.show = false
    uploadNetId.value = ''
    uploadNetName.value = ''
    // 切换方案后 file input 由 ShpUploadModal 内部 watch(uploadMode) 清空
  }

  function handleShpFilesChange(e, mode = uploadMode.value) {
    const files = e.target.files
    if (!files || files.length === 0) {
      detectedShpFile = null
      detectedMatchedFiles = []
      shpFilesSummary.show = false
      return
    }

    const shpRelatedExtensions = ['.shp', '.dbf', '.shx', '.prj', '.cpg', '.sbn', '.sbx']
    detectedMatchedFiles = []
    detectedShpFile = null

    for (let i = 0; i < files.length; i++) {
      const f = files[i]
      const name = f.name.toLowerCase()
      const ext = name.substring(name.lastIndexOf('.'))
      if (shpRelatedExtensions.includes(ext)) {
        detectedMatchedFiles.push(f)
        if (ext === '.shp' && !detectedShpFile) {
          detectedShpFile = f
        }
      }
    }

    if (!detectedShpFile) {
      shpFilesSummary.show = true
      shpFilesSummary.color = '#ef4444'
      shpFilesSummary.text = mode === 'folder'
        ? '⚠️ 未在选择的文件夹中检测到 .shp 主图层文件，请确认选择的是正确的 Shapefile 目录！'
        : '⚠️ 未包含 .shp 主图层文件，请确保多选的文件中含有 .shp 几何主文件！'
      return
    }

    const rawBaseName = detectedShpFile.name.replace(/\.shp$/i, '')
    const cleanId = 'shp_' + rawBaseName.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_+|_+$/g, '')

    if (!uploadNetId.value || uploadNetId.value.startsWith('shp_')) {
      uploadNetId.value = cleanId
    }
    if (!uploadNetName.value || uploadNetName.value.endsWith('(SHP)')) {
      uploadNetName.value = `${rawBaseName} (SHP)`
    }

    const foundExts = new Set(detectedMatchedFiles.map(f => {
      const n = f.name.toLowerCase()
      return n.substring(n.lastIndexOf('.'))
    }))

    const requiredCore = ['.shp', '.dbf', '.shx', '.prj']
    const missingCore = requiredCore.filter(ext => !foundExts.has(ext))

    if (mode === 'files' && missingCore.length > 0) {
      shpFilesSummary.show = true
      shpFilesSummary.color = '#f59e0b'
      shpFilesSummary.text = `⚠️ 核心文件未齐备：已选择 [ ${Array.from(foundExts).join(', ')} ]，缺少必备文件 [ ${missingCore.join(', ')} ]，请多选至少包含这 4 个基本文件！`
      return
    }

    shpFilesSummary.show = true
    shpFilesSummary.color = '#10b981'
    if (missingCore.length === 0) {
      shpFilesSummary.text = `✅ 4个核心要素文件已齐备: ${detectedShpFile.name} (含 ${Array.from(foundExts).join(', ')}，共 ${detectedMatchedFiles.length} 个文件)`
    } else {
      shpFilesSummary.text = `✅ 检测到主矢量文件: ${detectedShpFile.name} (含配套格式: ${Array.from(foundExts).join(', ')}，共 ${detectedMatchedFiles.length} 个相关文件)`
    }
  }

  async function submitShpUpload() {
    if (!detectedShpFile || detectedMatchedFiles.length === 0) {
      alert(uploadMode.value === 'folder' ? '请先选择包含有效 .shp 矢量文件的本地文件夹！' : '请先多选包含 .shp、.dbf、.shx、.prj 核心文件的文件列表！')
      return
    }

    if (uploadMode.value === 'files') {
      const foundExts = new Set(detectedMatchedFiles.map(f => f.name.toLowerCase().substring(f.name.lastIndexOf('.'))))
      const requiredCore = ['.shp', '.dbf', '.shx', '.prj']
      const missingCore = requiredCore.filter(ext => !foundExts.has(ext))
      if (missingCore.length > 0) {
        alert(`⚠️ 缺少必需的核心 Shapefile 文件：${missingCore.join(', ')}！\nShapefile 构网必须同时包含 .shp、.dbf、.shx、.prj 这 4 个基本文件。`)
        return
      }
    }

    const netId = uploadNetId.value.trim()
    const netName = uploadNetName.value.trim() || netId
    const encoding = uploadEncoding.value || 'GBK'

    if (!netId) {
      alert('请输入路网唯一标识 Code！')
      return
    }
    if (!/^[a-zA-Z0-9_]+$/.test(netId)) {
      alert('路网标识 Code 仅支持英文字母、数字和下划线！')
      return
    }

    isUploadingShp.value = true
    uploadSubmitText.value = '⏳ 上传中...'
    uploadMsg.show = true
    uploadMsg.color = '#38bdf8'
    uploadMsg.text = '⏳ [步骤 1/2] 正在上传 Shapefile 并在 PostGIS 中生成拓扑节点...'

    try {
      const formData = new FormData()
      for (const f of detectedMatchedFiles) {
        formData.append('files', f)
      }
      formData.append('networkId', netId)
      formData.append('networkName', netName)
      formData.append('encoding', encoding)

      const uploadRes = await fetch(`${routeDataManageApiBase}/upload-shp-folder`, {
        method: 'POST',
        body: formData
      }).then(r => r.json())

      if (uploadRes.code !== 200) {
        throw new Error(uploadRes.msg || '上传并在 PostGIS 构建拓扑失败')
      }

      uploadSubmitText.value = '⏳ 编译 V4...'
      uploadMsg.text = '⏳ [步骤 2/2] PostGIS 拓扑构建成功，正在编译落盘为 V4 紧凑二进制路网与统一多环边界...'
      const compileParams = new URLSearchParams()
      compileParams.append('networkId', netId)
      compileParams.append('level', 'shp')

      const compileRes = await fetch(`${pgrbApiBase}/recompile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: compileParams
      }).then(r => r.json())

      if (compileRes.code !== 200) {
        throw new Error(compileRes.msg || '编译 V4 PGRB 失败')
      }

      const sizeFmt = compileRes.data && compileRes.data.fileSizeFmt ? compileRes.data.fileSizeFmt : '就绪'
      uploadMsg.color = '#10b981'
      uploadMsg.text = `✅ 路网创建并落盘成功！最新文件体积: ${sizeFmt}`

      setTimeout(() => {
        showUploadModal.value = false
        selectedLevelFilter.value = 'shp'
        fetchRoadNetworks(netId)
      }, 1200)
    } catch (err) {
      console.error('SHP Upload and Build Error:', err)
      isUploadingShp.value = false
      uploadSubmitText.value = ' 上传并编译为 V4 路网'
      uploadMsg.color = '#ef4444'
      uploadMsg.text = `❌ ${err.message}`
    }
  }

  async function saveNetworkName(net) {
    const newName = net.editingName ? net.editingName.trim() : ''
    if (!newName) {
      alert('路网名称不能为空！')
      return
    }

    try {
      const formData = new URLSearchParams()
      formData.append('networkId', net.id)
      formData.append('networkName', newName)
      const res = await fetch(`${pgrbApiBase}/update-name`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      }).then(r => r.json())
      if (res.code === 200) {
        alert(`✅ ${res.msg || '名称更新成功！'}`)
        fetchRoadNetworks(net.id)
      } else {
        alert(`❌ 更新失败: ${res.msg}`)
      }
    } catch (err) {
      alert(`❌ 请求异常: ${err.message}`)
    }
  }

  async function recompileNetwork(net) {
    if (!confirm(`确认要重新编译路网【${net.name || net.id}】并刷新服务器磁盘 .pgrb 文件吗？`)) {
      return
    }
    try {
      const formData = new URLSearchParams()
      formData.append('networkId', net.id)
      const lvl = getNetworkLevel(net)
      if (lvl) formData.append('level', lvl)
      const res = await fetch(`${pgrbApiBase}/recompile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      }).then(r => r.json())
      if (res.code === 200) {
        alert(`✅ 重新编译落盘成功！最新文件体积: ${res.data ? res.data.fileSizeFmt : '就绪'}`)
        fetchRoadNetworks(net.id)
      } else {
        alert(`❌ 重新编译失败: ${res.msg}`)
      }
    } catch (err) {
      alert(`❌ 重新编译异常: ${err.message}`)
    }
  }

  async function deleteNetwork(net) {
    if (!confirm(`⚠️ 删除确认：路网【${net.name || net.id}】\n\n点击【确定】将彻底删除服务器磁盘 .pgrb 文件并级联清理 PostgreSQL 拓扑表 (${net.id}_base 和 ${net.id}_base_noded)\n点击【取消】中止操作。`)) {
      return
    }

    try {
      const formData = new URLSearchParams()
      formData.append('networkId', net.id)
      formData.append('deleteDbTable', 'true')
      const res = await fetch(`${pgrbApiBase}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      }).then(r => r.json())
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

  async function initXzqLevels() {
    try {
      const res = await fetch(`${xzqApiBase}/levels`).then(r => r.json())
      if (res.code === 200 && Array.isArray(res.data) && res.data.length > 0) {
        xzqLevels.value = res.data
        currentLevel.value = res.data[0].key
        loadXzqList(currentLevel.value)
      }
    } catch (err) {
      console.error('Fetch XZQ levels error:', err)
    }
  }

  async function switchXzqLevel(levelKey) {
    currentLevel.value = levelKey
    xzqSearchKeyword.value = ''
    selectedXzqItem.value = null
    loadXzqList(levelKey)
  }

  async function loadXzqList(level, isAppend = false) {
    if (!isAppend) {
      xzqPage.value = 1
      xzqList.value = []
      xzqListLoading.value = true
    } else {
      isXzqLoadingMore.value = true
    }

    try {
      const kw = encodeURIComponent(xzqSearchKeyword.value || '')
      const url = `${xzqApiBase}/list?level=${level}&page=${xzqPage.value}&pageSize=${xzqPageSize.value}&keyword=${kw}`
      const res = await fetch(url).then(r => r.json())

      if (res.code === 200 && res.data) {
        xzqFields.value = res.data.fields || []
        const rawList = res.data.list || []
        xzqTotal.value = res.data.total || 0

        const existingIdSet = getExistingXzqIdSet(level)
        const existingNameSet = getExistingXzqNameSet(level)

        const deduplicatedList = rawList.filter(item => {
          const itemId = String(item.id || '').trim().toLowerCase()
          if (itemId && existingIdSet.has(itemId)) return false

          const fullName = getXzqItemFullName(item)
          if (fullName && existingNameSet.has(fullName.trim().toLowerCase())) return false
          if (item.name && existingNameSet.has(item.name.trim().toLowerCase())) return false

          return true
        })

        if (isAppend) {
          xzqList.value = [...xzqList.value, ...deduplicatedList]
        } else {
          xzqList.value = deduplicatedList
        }
        xzqHasMore.value = xzqList.value.length < xzqTotal.value
      }
    } catch (err) {
      console.error('Fetch XZQ list error:', err)
    } finally {
      xzqListLoading.value = false
      isXzqLoadingMore.value = false
    }
  }

  async function onSelectXzqItem(item) {
    const map = getMap()
    selectedXzqItem.value = item
    const prevHighlight = getXzqHighlightLayer()
    if (prevHighlight && map) {
      map.removeLayer(prevHighlight)
      setXzqHighlightLayer(null)
    }

    try {
      const res = await fetch(`${xzqApiBase}/detail?level=${currentLevel.value}&featureId=${item.id}`).then(r => r.json())
      if (res.code === 200 && res.data && map) {
        const detail = res.data
        const geoData = detail.geojson ? (typeof detail.geojson === 'string' ? JSON.parse(detail.geojson) : detail.geojson) : null

        if (detail.bbox && Array.isArray(detail.bbox) && detail.bbox.length === 4) {
          const bounds = L.latLngBounds(
            [detail.bbox[1], detail.bbox[0]],
            [detail.bbox[3], detail.bbox[2]]
          )
          await flyMapToBounds(bounds, { padding: [50, 50], duration: 0.8 })
        }

        if (map && geoData && selectedXzqItem.value && selectedXzqItem.value.id === item.id) {
          const cur = getXzqHighlightLayer()
          if (cur) map.removeLayer(cur)
          setXzqHighlightLayer(L.geoJSON(geoData, {
            renderer: L.svg({ padding: 2.0 }),
            style: {
              stroke: true,
              color: '#38bdf8',
              weight: 3,
              opacity: 1.0,
              dashArray: '8, 8',
              fill: false,
              fillOpacity: 0
            }
          }).addTo(map))
        }
      }
    } catch (err) {
      console.error('Fetch detail error:', err)
    }
  }

  return {
    openManageModal,
    openXzqFromManage,
    openUploadModal,
    openUploadFromManage,
    switchUploadMode,
    handleShpFilesChange,
    submitShpUpload,
    saveNetworkName,
    recompileNetwork,
    deleteNetwork,
    initXzqLevels,
    switchXzqLevel,
    loadXzqList,
    onSelectXzqItem
  }
}