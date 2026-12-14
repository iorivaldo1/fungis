import { BoundaryRouteDecode } from '@/utils/boundary_route_decode.js'
import { safeParseJson } from '@/utils/request.js'

/**
 * 路径规划编排：入口自检与清理 → 按范式（1:1 / 1:N / N:1）分派请求 → 结果交给渲染层。
 *
 * 本 composable 只做请求编排与状态机推进，图层绘制、标记同步、导航指引、动画演进
 * 全部通过参数注入既有实现，因此除 BoundaryRouteDecode 外无其他依赖。
 */
export function useRoutePlan({
  pgrbApiBase,
  selectedNetworkId,
  currentParadigm,
  startLng,
  startLat,
  endLng,
  endLat,
  multiDestPoints,
  multiOrigPoints,
  showResultCard,
  resStatus,
  resStatusColor,
  resDistance,
  resNodes,
  isPlanning,
  currentRouteData,
  currentNavGuideCache,
  isPointInCurrentBoundary,
  showBoundaryWarningPopup,
  resetPickingMode,
  stopContinuousPicking,
  clearSingleRouteLayers,
  clearMultiRoutes,
  renderMultiRoutesResult,
  renderRouteResult,
  clearAnimateLayers,
  clearNavHighlight,
  clearNavGuideContent,
  closeNavDrawer
}) {
  async function planRoute() {
    resetPickingMode()
    stopContinuousPicking()

    clearSingleRouteLayers()
    clearMultiRoutes()
    clearAnimateLayers()
    clearNavHighlight()
    clearNavGuideContent()
    closeNavDrawer(true)
    currentRouteData.value = null
    currentNavGuideCache.value = null

    const isDirected = true

    if (!selectedNetworkId.value) {
      alert('请先选择有效的路网！')
      return
    }

    // ========================================================
    // 规划范式 1: 1 对 N (单起点 -> 多终点)
    // ========================================================
    if (currentParadigm.value === '1_to_n') {
      const sLng = parseFloat(startLng.value)
      const sLat = parseFloat(startLat.value)

      if (isNaN(sLng) || isNaN(sLat)) {
        alert('请先在地图上选定或输入有效的中心起点坐标！')
        return
      }

      if (!isPointInCurrentBoundary(sLng, sLat)) {
        showBoundaryWarningPopup([sLat, sLng], '起点坐标超出路网边界范围')
        return
      }

      if (!multiDestPoints.value || multiDestPoints.value.length === 0) {
        alert('请点击“➕ 在地图上连续选终点”，至少添加 1 个目标终点！')
        return
      }

      clearSingleRouteLayers()
      clearMultiRoutes()

      showResultCard.value = true
      resStatusColor.value = '#38bdf8'
      resStatus.value = '1对N 多目标规划中...'
      isPlanning.value = true

      const t0 = performance.now()
      try {
        const planRes = await fetch(`${pgrbApiBase}/plan-batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            networkId: selectedNetworkId.value,
            mode: '1_to_n',
            center: { lng: sLng, lat: sLat },
            points: multiDestPoints.value.map((d, i) => ({ id: d.id, idx: i, lng: d.lng, lat: d.lat })),
            directed: isDirected
          })
        }).then(r => safeParseJson(r))

        const t1 = performance.now()
        const calcCostMs = (t1 - t0).toFixed(1)

        if (planRes && planRes.code === 200 && planRes.data && planRes.data.routes) {
          const routes = planRes.data.routes.map(r => ({
            destId: r.id,
            destIdx: r.idx,
            destPoint: r.point,
            color: (multiDestPoints.value[r.idx] && multiDestPoints.value[r.idx].color) || null,
            label: `D${r.idx + 1}`,
            totalDistance: r.totalDistance,
            startNode: r.startNode,
            endNode: r.endNode,
            geometry: r.geometry
          }))
          renderMultiRoutesResult(routes, `${planRes.data.costTimeMs || calcCostMs} ms 服务端算路 `, '1_to_n')
        } else {
          isPlanning.value = false
          resStatusColor.value = '#ef4444'
          resStatus.value = (planRes && planRes.message) || '1对N 规划失败'
        }
      } catch (e) {
        isPlanning.value = false
        resStatusColor.value = '#ef4444'
        resStatus.value = '服务端算路请求异常: ' + e.message
      }
      return
    }

    // ========================================================
    // 规划范式 2: N 对 1 (多起点 -> 单终点)
    // ========================================================
    if (currentParadigm.value === 'n_to_1') {
      const eLng = parseFloat(endLng.value)
      const eLat = parseFloat(endLat.value)

      if (isNaN(eLng) || isNaN(eLat)) {
        alert('请先在地图上选定或输入有效的目标终点坐标！')
        return
      }

      if (!isPointInCurrentBoundary(eLng, eLat)) {
        showBoundaryWarningPopup([eLat, eLng], '终点坐标超出路网边界范围')
        return
      }

      if (!multiOrigPoints.value || multiOrigPoints.value.length === 0) {
        alert('请点击“➕ 在地图上连续选起点”，至少添加 1 个起点！')
        return
      }

      clearSingleRouteLayers()
      clearMultiRoutes()

      showResultCard.value = true
      resStatusColor.value = '#38bdf8'
      resStatus.value = 'N对1 多起点汇聚中...'
      isPlanning.value = true

      const t0 = performance.now()
      try {
        const planRes = await fetch(`${pgrbApiBase}/plan-batch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            networkId: selectedNetworkId.value,
            mode: 'n_to_1',
            center: { lng: eLng, lat: eLat },
            points: multiOrigPoints.value.map((o, i) => ({ id: o.id, idx: i, lng: o.lng, lat: o.lat })),
            directed: isDirected
          })
        }).then(r => safeParseJson(r))

        const t1 = performance.now()
        const calcCostMs = (t1 - t0).toFixed(1)

        if (planRes && planRes.code === 200 && planRes.data && planRes.data.routes) {
          const routes = planRes.data.routes.map(r => ({
            origId: r.id,
            origIdx: r.idx,
            origPoint: r.point,
            color: (multiOrigPoints.value[r.idx] && multiOrigPoints.value[r.idx].color) || null,
            label: `S${r.idx + 1}`,
            totalDistance: r.totalDistance,
            startNode: r.startNode,
            endNode: r.endNode,
            geometry: r.geometry
          }))
          renderMultiRoutesResult(routes, `${planRes.data.costTimeMs || calcCostMs} ms 服务端算路 `, 'n_to_1')
        } else {
          isPlanning.value = false
          resStatusColor.value = '#ef4444'
          resStatus.value = (planRes && planRes.message) || 'N对1 汇聚规划失败'
        }
      } catch (e) {
        isPlanning.value = false
        resStatusColor.value = '#ef4444'
        resStatus.value = '服务端算路请求异常: ' + e.message
      }
      return
    }

    // ========================================================
    // 规划范式 3: 经典 1 对 1 (单起点 -> 单终点)
    // ========================================================
    const sLng = parseFloat(startLng.value)
    const sLat = parseFloat(startLat.value)
    const eLng = parseFloat(endLng.value)
    const eLat = parseFloat(endLat.value)

    if (isNaN(sLng) || isNaN(sLat) || isNaN(eLng) || isNaN(eLat)) {
      alert('请先在地图上点击选点或输入有效的起点与终点经纬度坐标！')
      return
    }

    if (!isPointInCurrentBoundary(sLng, sLat)) {
      showBoundaryWarningPopup([sLat, sLng], '起点坐标超出边界范围')
      return
    }

    if (!isPointInCurrentBoundary(eLng, eLat)) {
      showBoundaryWarningPopup([eLat, eLng], '终点坐标超出边界范围')
      return
    }

    clearSingleRouteLayers()
    clearMultiRoutes()

    showResultCard.value = true
    resStatusColor.value = '#38bdf8'
    resStatus.value = '计算中...'
    resDistance.value = '-- km'
    resNodes.value = '-- -> --'
    isPlanning.value = true

    const t0 = performance.now()
    try {
      const planResp = await fetch(`${pgrbApiBase}/plan-binary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          networkId: selectedNetworkId.value,
          startLng: sLng,
          startLat: sLat,
          endLng: eLng,
          endLat: eLat,
          directed: isDirected
        })
      })

      let planRes
      if (planResp.ok) {
        const arrayBuf = await planResp.arrayBuffer()
        if (BoundaryRouteDecode.isPGRP(arrayBuf)) {
          planRes = BoundaryRouteDecode.decodeRoutePath(arrayBuf)
          console.log(`[PGRP Route]  路径二进制解码成功: 距离 ${(planRes.data.totalDistance / 1000).toFixed(2)} km, 点数 ${planRes.data.coordCount}, 字节 ${arrayBuf.byteLength} B`)
        } else {
          const decodedText = new TextDecoder().decode(arrayBuf).trim()
          try {
            planRes = decodedText ? JSON.parse(decodedText) : null
          } catch {
            planRes = { code: planResp.status, message: decodedText || `HTTP ${planResp.status}` }
          }
        }
      } else {
        try {
          const errBuf = await planResp.arrayBuffer()
          if (BoundaryRouteDecode.isPGRP(errBuf)) {
            planRes = BoundaryRouteDecode.decodeRoutePath(errBuf)
          } else {
            planRes = JSON.parse(new TextDecoder().decode(errBuf))
          }
        } catch (e) {
          planRes = { code: planResp.status, message: `HTTP ${planResp.status}` }
        }
      }

      const t1 = performance.now()
      const calcCostMs = (t1 - t0).toFixed(1)

      if (planRes && planRes.code === 200 && planRes.data) {
        renderRouteResult(planRes, `${planRes.data.costTimeMs || calcCostMs} ms PGRP二进制算路 `)
      } else {
        isPlanning.value = false
        resStatusColor.value = '#ef4444'
        resStatus.value = (planRes && (planRes.message || planRes.msg)) ? (planRes.message || planRes.msg) : '起点与终点之间未找到连通路径 (服务端算路)'
      }
    } catch (e) {
      isPlanning.value = false
      resStatusColor.value = '#ef4444'
      resStatus.value = '服务端算路请求异常: ' + e.message
    }
  }

  return { planRoute }
}