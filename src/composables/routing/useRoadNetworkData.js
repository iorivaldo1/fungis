import L from 'leaflet'
import { BoundaryRouteDecode } from '@/utils/boundary_route_decode.js'

/**
 * 路网数据加载：路网列表拉取与补全、级别过滤、当前路网元数据/边界流解析与高亮框渲染。
 *
 * 元数据与边界对象只在内部维护，通过 getNetworkMeta / getNetworkBoundary 暴露给
 * 父页的边界判定函数（isPointInCurrentBoundary）读取，避免父页持有跨模块可变状态。
 */
export function useRoadNetworkData({
  getMap,
  networksList,
  editableNetworks,
  networksLoading,
  selectedNetworkId,
  selectedLevelFilter,
  filteredNetworksList,
  getNetworkLevel,
  getXzqHighlightLayer,
  setXzqHighlightLayer,
  resetRoute,
  flyMapToBounds,
  flyMapToCenter,
  pgrbApiBase,
  routeDataManageApiBase,
  xzqApiBase
}) {
  let currentNetworkLoadSeq = 0
  let currentNetworkMeta = null
  let currentNetworkBoundary = null
  const xzqListCache = new Map()

  function getNetworkMeta() {
    return currentNetworkMeta
  }

  function getNetworkBoundary() {
    return currentNetworkBoundary
  }

  async function loadRoadNetworkRange(networkId) {
    const map = getMap()
    const loadSeq = ++currentNetworkLoadSeq
    currentNetworkMeta = null
    currentNetworkBoundary = null

    // 1. 切换区域/路网时立即重置并清除已有路径、起终点标注与结果面板
    resetRoute()

    // 2. 切换路网时立即移除旧边界，避免移动时残留漂移
    const oldHighlight = getXzqHighlightLayer()
    if (oldHighlight && map) {
      map.removeLayer(oldHighlight)
      setXzqHighlightLayer(null)
    }
    if (!networkId) return

    try {
      const targetNet = Array.isArray(networksList.value) ? networksList.value.find(n => n.id === networkId) : null
      const metaUrl = `${pgrbApiBase}/meta?networkId=${encodeURIComponent(networkId)}`
      const boundaryUrl = `${pgrbApiBase}/boundary-binary?networkId=${encodeURIComponent(networkId)}`
      console.log(`[PGRB Meta]  从服务端获取轻量元数据与统一边界流 (零全量拓扑下载，杜绝泄露): ${networkId}`)

      const [metaResp, boundaryResp] = await Promise.all([
        fetch(metaUrl),
        fetch(boundaryUrl)
      ])

      if (!metaResp.ok) {
        throw new Error(`获取服务端路网元数据失败 HTTP ${metaResp.status}`)
      }
      const res = await metaResp.json()
      if (res.code !== 200 || !res.data) {
        throw new Error(`元数据响应异常: ${res.message || res.msg || '未知错误'}`)
      }

      if (loadSeq !== currentNetworkLoadSeq || selectedNetworkId.value !== networkId) return

      const meta = res.data
      currentNetworkMeta = meta

      // 解析边界二进制流 (由 Header.version 统筹，体积缩减 80%+)
      if (boundaryResp.ok) {
        const boundaryBuf = await boundaryResp.arrayBuffer()
        if (boundaryBuf && boundaryBuf.byteLength >= 8) {
          try {
            currentNetworkBoundary = BoundaryRouteDecode.decodeBoundary(boundaryBuf)
            console.log(`[PGRB Boundary] ✅ 边界二进制解码成功: ${currentNetworkBoundary.ringCount} 环, ${currentNetworkBoundary.totalPointCount} 顶点, 体积 ${(boundaryBuf.byteLength / 1024).toFixed(1)} KB`)
          } catch (bErr) {
            console.warn(`[PGRB Boundary] 边界流解码异常:`, bErr)
          }
        }
      }

      console.log(`[PGRB v${meta.version || 4}] 服务端常驻内存图就绪: ${meta.nodeCount} 节点, ${meta.edgeCount} 边${meta.boundaryPointCount > 0 ? `, 边界点: ${meta.boundaryPointCount}` : ''}${meta.boundaryRingCount ? `, 边界环: ${meta.boundaryRingCount}` : ''} `)

      // 2. 地图平滑移动/缩放至路网 BBOX 范围
      if (meta.bbox && map) {
        const bounds = L.latLngBounds(
          [meta.bbox.minLat, meta.bbox.minLng],
          [meta.bbox.maxLat, meta.bbox.maxLng]
        )
        await flyMapToBounds(bounds, { padding: [50, 50], duration: 0.8 })
      } else if (targetNet && targetNet.centerLat && targetNet.centerLng) {
        const zoom = targetNet.defaultZoom || 15
        await flyMapToCenter(targetNet.centerLat, targetNet.centerLng, zoom, 0.8)
      }

      if (loadSeq !== currentNetworkLoadSeq || selectedNetworkId.value !== networkId) return

      // 3. 待地图平移到位后，直接利用解析出的边界 GeoJSON 渲染高亮虚线框
      let boundaryGeo = currentNetworkBoundary ? currentNetworkBoundary.geojson : meta.boundaryGeoJSON
      if (!boundaryGeo && selectedNetworkId.value === networkId) {
        try {
          const xzqBResp = await fetch(`${xzqApiBase}/boundary?networkId=${encodeURIComponent(networkId)}`).then(r => r.json())
          if (xzqBResp.code === 200 && xzqBResp.data && xzqBResp.data.geojson) {
            const rawGj = xzqBResp.data.geojson
            boundaryGeo = typeof rawGj === 'string' ? JSON.parse(rawGj) : rawGj
          }
        } catch (e) { }
      }
      if (map && selectedNetworkId.value === networkId && boundaryGeo) {
        const prevHighlight = getXzqHighlightLayer()
        if (prevHighlight) {
          map.removeLayer(prevHighlight)
        }
        setXzqHighlightLayer(L.geoJSON(boundaryGeo, {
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
    } catch (err) {
      console.error('[PGRB Meta] 服务端元数据或边界加载失败:', err)
    }
  }

  async function getXzqListByLevel(level) {
    if (xzqListCache.has(level)) {
      return xzqListCache.get(level)
    }
    try {
      const res = await fetch(`${xzqApiBase}/list?level=${level}`).then(r => r.json())
      if (res.code === 200 && res.data && Array.isArray(res.data.list)) {
        xzqListCache.set(level, res.data.list)
        return res.data.list
      }
    } catch (e) {
      console.error(`加载 ${level} 行政区划列表失败:`, e)
    }
    return []
  }

  async function enrichNetworksWithFullName(rawList) {
    if (!Array.isArray(rawList)) return []

    const levelsNeeded = new Set()
    for (const net of rawList) {
      if (net.id && net.id.startsWith('xzq_')) {
        const parts = net.id.split('_')
        if (parts.length >= 3) {
          levelsNeeded.add(parts[1])
        }
      }
    }

    await Promise.all(Array.from(levelsNeeded).map(lvl => getXzqListByLevel(lvl)))

    return rawList.map(net => {
      if (net.name && (net.name.includes('市') || net.name.includes('州'))) {
        return { ...net }
      }

      if (net.id && net.id.startsWith('xzq_')) {
        const parts = net.id.split('_')
        if (parts.length >= 3) {
          const lvl = parts[1] // 'county' | 'town' | 'village'
          let featId = parts.slice(2).join('_')
          if (featId.endsWith('_3d')) {
            featId = featId.slice(0, -3)
          }
          const list = xzqListCache.get(lvl) || []

          const matchItem = list.find(item =>
            String(item.id) === String(featId) ||
            item.name === net.name ||
            (item.fields && Object.values(item.fields).some(v => v === net.name))
          )

          if (matchItem && matchItem.fields) {
            const full = Object.values(matchItem.fields).filter(v => v && typeof v === 'string' && v.trim() !== '').join('')
            if (full) {
              return { ...net, name: full }
            }
          }
        }
      } else if (net.id === 'shjd_road' && (!net.name || !net.name.includes('市'))) {
        return { ...net, name: '成都市成华区沙河街道' }
      }

      return { ...net }
    })
  }

  async function fetchRoadNetworks(targetSelectId = null, autoSwitchMap = true) {
    networksLoading.value = true
    try {
      let listData = []
      try {
        const pgrbRes = await fetch(`${pgrbApiBase}/list?level=all`).then(r => r.json())
        if (pgrbRes.code === 200 && Array.isArray(pgrbRes.data) && pgrbRes.data.length > 0) {
          listData = pgrbRes.data.map(p => {
            let lvl = p.level
            if (p.networkId && p.networkId.startsWith('xzq_city_')) lvl = 'city'
            else if (p.networkId && p.networkId.startsWith('xzq_county_')) lvl = 'county'
            else if (p.networkId && p.networkId.startsWith('xzq_town_')) lvl = 'town'
            else if (p.networkId && (p.networkId.startsWith('xzq_village_') || p.networkId.startsWith('xzq_street_'))) lvl = 'village'
            else if (p.networkId && (p.networkId.startsWith('shp_') || p.level === 'shp')) lvl = 'shp'
            const cleanName = String(p.networkName || '').replace(/[\s\(\（]*3D(?:立体分层)?[\)\）]*/g, '').trim()
            return {
              id: p.networkId,
              networkId: p.networkId,
              name: cleanName,
              networkName: cleanName,
              level: lvl,
              fileName: p.fileName,
              filePath: p.filePath,
              fileSize: p.fileSize,
              fileSizeFmt: p.fileSizeFmt,
              nodeCount: p.nodeCount,
              edgeCount: p.edgeCount,
              pointCount: p.pointCount,
              boundaryPointCount: p.boundaryPointCount,
              centerLng: p.centerLng,
              centerLat: p.centerLat,
              defaultZoom: p.defaultZoom || 15,
              buildTime: p.buildTime,
              roadTable: `3d_road.${p.networkId}_base`,
              nodedTable: `3d_road.${p.networkId}_base_noded`
            }
          })
        }
      } catch (e) {
        console.warn('获取服务端 PGRB 列表失败，回退到历史 networks 接口:', e)
      }

      // 始终补充检测 PostgreSQL 中已构建但可能尚未落盘 .pgrb 的 3D 路网，避免路网丢失
      try {
        const response = await fetch(`${routeDataManageApiBase}/networks?mode=3d`)
        const res = await response.json()
        if (res.code === 200 && Array.isArray(res.data)) {
          const pgrbIds = new Set(listData.map(item => item.id))
          const uncompiled3d = res.data.filter(net => {
            const is3d = (net.roadTable && net.roadTable.includes('3d_road')) ||
              (net.id && (net.id.endsWith('_3d') || net.id.includes('3d_')))
            return is3d && !pgrbIds.has(net.id)
          })
          for (const net of uncompiled3d) {
            let lvl = net.level
            if (net.id && net.id.startsWith('xzq_city_')) lvl = 'city'
            else if (net.id && net.id.startsWith('xzq_county_')) lvl = 'county'
            else if (net.id && net.id.startsWith('xzq_town_')) lvl = 'town'
            else if (net.id && (net.id.startsWith('xzq_village_') || net.id.startsWith('xzq_street_'))) lvl = 'village'
            else if (net.id && (net.id.startsWith('shp_') || net.level === 'shp')) lvl = 'shp'
            const cleanName = String(net.name || net.id).replace(/[\s\(\（]*3D(?:立体分层)?[\)\）]*/g, '').trim()
            listData.push({
              ...net,
              networkId: net.id,
              level: lvl,
              name: cleanName,
              networkName: cleanName
            })
            // 异步触发生成 .pgrb 二进制加速文件
            fetch(`${pgrbApiBase}/recompile?networkId=${encodeURIComponent(net.id)}`, { method: 'POST' }).catch(() => { })
          }
        }
      } catch (e) {
        console.warn('同步检测 PostgreSQL 3D 路网失败:', e)
      }

      if (listData.length > 0) {
        const enrichedList = await enrichNetworksWithFullName(listData)
        networksList.value = enrichedList
        editableNetworks.value = enrichedList.map(net => ({
          ...net,
          editingName: net.name || net.id
        }))

        if (!autoSwitchMap) {
          return
        }

        let targetNet = null
        if (targetSelectId) {
          targetNet = enrichedList.find(n => n.id === targetSelectId)
        } else if (selectedNetworkId.value) {
          targetNet = enrichedList.find(n => n.id === selectedNetworkId.value)
        }

        if (targetNet) {
          selectedLevelFilter.value = getNetworkLevel(targetNet)
          selectedNetworkId.value = targetNet.id
        } else {
          const currentMatch = enrichedList.filter(n => getNetworkLevel(n) === selectedLevelFilter.value)
          if (currentMatch.length > 0) {
            selectedNetworkId.value = currentMatch[0].id
          } else {
            const firstNet = enrichedList[0]
            selectedLevelFilter.value = getNetworkLevel(firstNet)
            selectedNetworkId.value = firstNet.id
          }
        }
        loadRoadNetworkRange(selectedNetworkId.value)
      } else {
        networksList.value = []
        editableNetworks.value = []
        if (autoSwitchMap) {
          selectedNetworkId.value = ''
          loadRoadNetworkRange(null)
        }
      }
    } catch (err) {
      console.error('获取路网配置列表异常:', err)
      networksList.value = []
      editableNetworks.value = []
      if (autoSwitchMap) {
        selectedNetworkId.value = ''
        loadRoadNetworkRange(null)
      }
    } finally {
      networksLoading.value = false
    }
  }

  function onLevelFilterChange() {
    const currentFiltered = filteredNetworksList.value
    if (currentFiltered.length > 0) {
      const exists = currentFiltered.some(net => net.id === selectedNetworkId.value)
      if (!exists) {
        selectedNetworkId.value = currentFiltered[0].id
        loadRoadNetworkRange(selectedNetworkId.value)
      }
    } else {
      selectedNetworkId.value = ''
      loadRoadNetworkRange(null)
    }
  }

  function onNetworkChange() {
    loadRoadNetworkRange(selectedNetworkId.value)
  }

  return {
    getNetworkMeta,
    getNetworkBoundary,
    loadRoadNetworkRange,
    getXzqListByLevel,
    enrichNetworksWithFullName,
    fetchRoadNetworks,
    onLevelFilterChange,
    onNetworkChange
  }
}