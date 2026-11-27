import { parseQix } from '@/utils/spatialIndexParser.mjs'

export const mapConfig = {
  zoom: 6,
  southWest: [101.9642680901, 28.862478591599995],
  northEast: [103.4113808093, 30.922261509850014]
}

export const meta = {
  variantClass: 'spatial-knn-page--qix',
  queueTitle: '优先队列',
  queueSubtitle: '(升序)',
  queueItemTitle: '点击在地图上高亮该范围/要素',
  logTitle: '步进分析日志',
  emptyTitle: '队列已空',
  emptyAction: '未找到更多要素'
}

export function createEngine({ map, step, state, ui }) {
  const {
    distToBBox,
    distToSegment,
    drawBBox,
    addOverlayToBBoxLayer,
    pushShape,
    highlightBBox,
    highlightPolyline
  } = map
  const { pq, logs, logMsg, canStep, canPrev, resetHistory, runStep } = step

  let qixRoot = null

  const assignSpatialNodeIds = (node, slotId = 1) => {
    if (!node) return
    node.nodeId = slotId

    if (node.children && node.children.length > 0) {
      const xmid = (node.bbox_xmin + node.bbox_xmax) / 2
      const ymid = (node.bbox_ymin + node.bbox_ymax) / 2

      const usedSlots = new Set()

      node.children.forEach((child) => {
        const cx = (child.bbox_xmin + child.bbox_xmax) / 2
        const cy = (child.bbox_ymin + child.bbox_ymax) / 2

        // QuadTree 四象限划分: NW (0), NE (1), SW (2), SE (3)
        let quadOffset = 0
        if (cx >= xmid && cy >= ymid) {
          quadOffset = 1 // NE
        } else if (cx < xmid && cy < ymid) {
          quadOffset = 2 // SW
        } else if (cx >= xmid && cy < ymid) {
          quadOffset = 3 // SE
        } else {
          quadOffset = 0 // NW
        }

        let childSlot = 4 * slotId - 2 + quadOffset
        while (usedSlots.has(childSlot)) {
          childSlot++
        }
        usedSlots.add(childSlot)

        assignSpatialNodeIds(child, childSlot)
      })
    }
  }

  const fetchShapeChunk = async (shapeId) => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8085'
      const response = await fetch(`${baseUrl}/get_geo_pg/shp_record/${shapeId}`)
      if (!response.ok) {
        console.warn('Failed to fetch shape chunk from backend:', response.status)
        return null
      }
      const buffer = await response.arrayBuffer()
      return new DataView(buffer)
    } catch (err) {
      console.error('Failed to fetch shape chunk:', err)
      return null
    }
  }

  const getShapeBBoxAsync = async (shapeId, px, py) => {
    const chunkDataView = await fetchShapeChunk(shapeId)
    if (!chunkDataView || chunkDataView.byteLength < 44) return null

    const xmin = chunkDataView.getFloat64(12, true)
    const ymin = chunkDataView.getFloat64(20, true)
    const xmax = chunkDataView.getFloat64(28, true)
    const ymax = chunkDataView.getFloat64(36, true)
    const bbox = { xmin, ymin, xmax, ymax }
    const d = distToBBox(px, py, xmin, ymin, xmax, ymax)
    return { bbox, dist: d }
  }

  const getShapeExactDistanceAsync = async (shapeId, px, py) => {
    const chunkDataView = await fetchShapeChunk(shapeId)
    if (!chunkDataView) return null

    const shapeType = chunkDataView.getInt32(8, true)

    if (shapeType === 3 || shapeType === 5) {
      const numParts = chunkDataView.getInt32(44, true)
      const numPoints = chunkDataView.getInt32(48, true)
      const partsOffset = 52
      const pointsOffset = partsOffset + numParts * 4
      let minDist = Infinity

      for (let i = 0; i < numParts; i++) {
        const startIdx = chunkDataView.getInt32(partsOffset + i * 4, true)
        const endIdx = (i === numParts - 1) ? numPoints : chunkDataView.getInt32(partsOffset + (i + 1) * 4, true)

        for (let j = startIdx; j < endIdx - 1; j++) {
          const x1 = chunkDataView.getFloat64(pointsOffset + j * 16, true)
          const y1 = chunkDataView.getFloat64(pointsOffset + j * 16 + 8, true)
          const x2 = chunkDataView.getFloat64(pointsOffset + (j + 1) * 16, true)
          const y2 = chunkDataView.getFloat64(pointsOffset + (j + 1) * 16 + 8, true)
          const d = distToSegment(px, py, x1, y1, x2, y2)
          if (d < minDist) minDist = d
        }
      }
      return minDist === Infinity ? null : minDist
    }
    return null
  }

  const getShapeCoordinatesAsync = async (shapeId) => {
    const chunkDataView = await fetchShapeChunk(shapeId)
    if (!chunkDataView) return null

    const shapeType = chunkDataView.getInt32(8, true)

    if (shapeType === 3 || shapeType === 5) {
      const numParts = chunkDataView.getInt32(44, true)
      const numPoints = chunkDataView.getInt32(48, true)
      const partsOffset = 52
      const pointsOffset = partsOffset + numParts * 4

      let parts = []
      for (let i = 0; i < numParts; i++) {
        const startIdx = chunkDataView.getInt32(partsOffset + i * 4, true)
        const endIdx = (i === numParts - 1) ? numPoints : chunkDataView.getInt32(partsOffset + (i + 1) * 4, true)

        let part = []
        for (let j = startIdx; j < endIdx; j++) {
          const x = chunkDataView.getFloat64(pointsOffset + j * 16, true)
          const y = chunkDataView.getFloat64(pointsOffset + j * 16 + 8, true)
          part.push(new window.T.LngLat(x, y))
        }
        parts.push(part)
      }
      return parts
    }
    return null
  }

  const handleQueueItemClick = async (item) => {
    if (item.isMore) return
    if (item.type === 'node' && item.node) {
      highlightBBox(item.node.bbox_xmin, item.node.bbox_ymin, item.node.bbox_xmax, item.node.bbox_ymax)
    } else if (item.type === 'shape') {
      if ((item.isFinal || item.isFetched) && item.parts) {
        highlightPolyline(item.parts)
      } else if (item.bbox) {
        highlightBBox(item.bbox.xmin, item.bbox.ymin, item.bbox.xmax, item.bbox.ymax)
      } else {
        const parts = await getShapeCoordinatesAsync(item.shapeId)
        if (parts) highlightPolyline(parts)
      }
    }
  }

  const initAlgorithm = () => {
    state.stepCount = 0
    pq.value = []
    state.bestDist = Infinity
    state.bestItem = null

    const d = distToBBox(state.px, state.py, qixRoot.bbox_xmin, qixRoot.bbox_ymin, qixRoot.bbox_xmax, qixRoot.bbox_ymax)
    pq.value.push({ type: 'node', node: qixRoot, minDist: d, nodeStack: [`node${qixRoot.nodeId}`] })

    // 绘制根节点包围盒 MBR
    drawBBox(qixRoot.bbox_xmin, qixRoot.bbox_ymin, qixRoot.bbox_xmax, qixRoot.bbox_ymax, '#2196F3', 2)

    logMsg(0, "初始化", [
      `设定目标点 P(${state.px}, ${state.py})`,
      `根节点 node${qixRoot.nodeId} 入队，MinDist = ${d.toFixed(4)}`
    ])

    canStep.value = true
    canPrev.value = false
  }

  const handleStart = () => {
    state.px = ui.inputX.value
    state.py = ui.inputY.value

    map.clearMap()
    resetHistory()
    logs.value = []

    map.setMarker(state.px, state.py)

    if (!qixRoot) {
      ui.loading.value = true
      ui.startBtnText.value = "加载大文件中..."

      const qixUrl = `${import.meta.env.BASE_URL || '/'}qix/ya_river.qix`.replace(/\/+/g, '/')
      fetch(qixUrl).then(r => {
        if (!r.ok) {
          throw new Error(`HTTP 请求失败, 状态码: ${r.status}`)
        }
        return r.arrayBuffer()
      }).then(qixBuf => {
        if (parseQix) {
          const result = parseQix(new Uint8Array(qixBuf))
          if (!result || !result.root_node) {
            throw new Error('QIX 数据结构解析失败，文件可能无效或为空')
          }
          qixRoot = result.root_node
          assignSpatialNodeIds(qixRoot)
        }

        ui.startBtnText.value = "开始分析"
        ui.loading.value = false

        initAlgorithm()
      }).catch(err => {
        console.error(err)
        alert(`加载文件失败，请确保 ${qixUrl} 文件存在且可访问。`)
        ui.startBtnText.value = "开始分析"
        ui.loading.value = false
      })
    } else {
      initAlgorithm()
    }
  }

  const dispatch = async (topItem) => {
    // 1. 如果出队的是已经完成精确几何计算的要素 (isFetched === true)
    if (topItem.type === 'shape' && topItem.isFetched) {
      logMsg(state.stepCount, `<span class="log-highlight" style="color: #d32f2f; font-weight: bold;">🎉 触底！找到最近要素</span>`, [
        `出队要素: <b>Shape ID = ${topItem.shapeId}</b>`,
        `该要素真实精确几何距离 = <b>${topItem.minDist.toFixed(4)}</b>`,
        `<span style="color:#d32f2f;">基于优先队列升序单调性，堆中剩余所有节点/BBox 的最近可能距离 (>= ${topItem.minDist.toFixed(4)}) 绝对无法超越此要素的真实几何距离。寻找成功！</span>`
      ])
      topItem.isFinal = true
      pq.value.unshift(topItem)
      canStep.value = false
      canPrev.value = true

      if (topItem.parts) highlightPolyline(topItem.parts)
      return
    }

    // 2. 如果出队的是未核算的包围盒 (isFetched === false)
    if (topItem.type === 'shape') {
      if (topItem.minDist > state.bestDist) {
        logMsg(state.stepCount, `<span style="color:#d32f2f; font-weight:bold;">🎉 触发数学完备早停剪枝！寻找成功！</span>`, [
          `堆顶包围盒: <b>Shape_${topItem.shapeId}</b> (BBox 下界距离 = ${topItem.minDist.toFixed(4)})`,
          `当前最优真实几何要素: <b>Shape_${state.bestItem.shapeId}</b>, 真实距离 = <b>${state.bestDist.toFixed(4)}</b>`,
          `<span style="color:#d32f2f; font-weight:bold;">基于小顶堆单调性，堆中剩余所有节点/BBox的最近可能距离 (>= ${topItem.minDist.toFixed(4)}) 绝对无法超越 ${state.bestDist.toFixed(4)}。提前结束！</span>`
        ])
        canStep.value = false
        canPrev.value = true
        if (state.bestItem && state.bestItem.parts) highlightPolyline(state.bestItem.parts)
        pq.value.unshift(topItem)
        if (state.bestItem) {
          pq.value.unshift({ ...state.bestItem, isFinal: true })
        }
        return
      }

      const realDist = await getShapeExactDistanceAsync(topItem.shapeId, state.px, state.py)
      const parts = await getShapeCoordinatesAsync(topItem.shapeId)

      let actions = [
        `<b>解算 Shape_${topItem.shapeId} 坐标折线精确几何距离:</b> ${realDist !== null ? realDist.toFixed(4) : 'N/A'}`
      ]

      const fetchedFeature = {
        type: 'shape',
        shapeId: topItem.shapeId,
        bbox: topItem.bbox,
        minDist: realDist !== null ? realDist : topItem.minDist,
        isFetched: true,
        parts: parts
      }

      if (realDist !== null && realDist < state.bestDist) {
        state.bestDist = realDist
        state.bestItem = fetchedFeature
        actions.push(`<span style="color:#4caf50; font-weight:bold;">刷新最佳候选记录! 当前 Best_Dist = ${state.bestDist.toFixed(4)}</span>`)
      } else {
        actions.push(`真实距离 (${realDist !== null ? realDist.toFixed(4) : 'N/A'}) 大于当前最佳值 (${state.bestDist.toFixed(4)}), 淘汰此项。`)
      }

      if (parts) {
        parts.forEach(part => {
          const options = { color: "#00bcd4", weight: 3, opacity: 0.8, lineStyle: "dashed" }
          const polyline = new window.T.Polyline(part, options)
          addOverlayToBBoxLayer(polyline)
          pushShape({
            p: polyline,
            params: { type: 'polyline', part: part, options: options }
          })
        })
        highlightPolyline(parts)
      }

      pq.value.push(fetchedFeature)
      pq.value.sort((a, b) => a.minDist - b.minDist)

      const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? `Node #${i.node.nodeId}` : (i.isFetched ? `要素_${i.shapeId}` : `包围盒_${i.shapeId}`))).join(', ') + (pq.value.length > 5 ? ' ...' : '')
      actions.push(`<b>Shape_${topItem.shapeId} 精确解算完成，重新入堆按距离升序排列，队列前 5 名:</b> ${top5Str}`)

      logMsg(state.stepCount, `要素精确距离解算 (Shape Fetch)`, actions)

      canStep.value = true
      canPrev.value = true
      return
    }

    // 3. 如果出队的是 Node 节点
    const node = topItem.node
    drawBBox(node.bbox_xmin, node.bbox_ymin, node.bbox_xmax, node.bbox_ymax, '#e41a1c', 3)

    let actions = [
      `<b>出队展开</b>节点: node${node.nodeId} (MinDist=${topItem.minDist.toFixed(4)})`,
      `解析发现 ${node.children.length} 个子节点, ${node.shape_ids.length} 个直接挂载要素包围盒`
    ]

    node.children.forEach((child) => {
      const d = distToBBox(state.px, state.py, child.bbox_xmin, child.bbox_ymin, child.bbox_xmax, child.bbox_ymax)
      const childStack = topItem.nodeStack ? [...topItem.nodeStack, `node${child.nodeId}`] : [`node${child.nodeId}`]
      pq.value.push({ type: 'node', node: child, minDist: d, nodeStack: childStack })
      drawBBox(child.bbox_xmin, child.bbox_ymin, child.bbox_xmax, child.bbox_ymax, '#2196F3', 1)
      actions.push(`子节点 node${child.nodeId} 入队, MinDist=${d.toFixed(4)}`)
    })

    for (const sid of node.shape_ids) {
      const res = await getShapeBBoxAsync(sid, state.px, state.py)
      if (res) {
        pq.value.push({
          type: 'shape',
          shapeId: sid,
          bbox: res.bbox,
          minDist: res.dist,
          isFetched: false,
          nodeId: node.nodeId
        })
        drawBBox(res.bbox.xmin, res.bbox.ymin, res.bbox.xmax, res.bbox.ymax, '#ff9800', 1)
        actions.push(`包围盒 Shape_${sid} 入队, BBox 下界距离=${res.dist.toFixed(4)}`)
      }
    }

    pq.value.sort((a, b) => a.minDist - b.minDist)

    const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? (i.nodeStack ? i.nodeStack[i.nodeStack.length - 1] : `node${i.node.nodeId}`) : (i.isFetched ? `要素_${i.shapeId}` : `包围盒_${i.shapeId}`))).join(', ') + (pq.value.length > 5 ? ' ...' : '')
    actions.push(`<b>队列前5名:</b> ${top5Str}`)

    logMsg(state.stepCount, "分支展开 (Branch Expansion)", actions)

    canStep.value = true
    canPrev.value = true
  }

  const handleStep = () => runStep({
    dispatch,
    state,
    emptyTitle: meta.emptyTitle,
    emptyAction: meta.emptyAction
  })

  const describe = (item) => {
    const dist = item.minDist.toFixed(4)
    if (item.type === 'node') {
      const stack = item.nodeStack ? item.nodeStack.slice().reverse() : [`node${item.node.nodeId}`]
      return { lines: stack.map(n => (typeof n === 'object' ? `node${n.nodeId}` : n)), dist }
    }
    return {
      text: item.isFinal || item.isFetched ? `要素: Shape_${item.shapeId}` : `包围盒: Shape_${item.shapeId}`,
      dist
    }
  }

  const itemClass = (item) => [item.type, { 'final-result': item.isFinal || item.isFetched }]

  return { initAlgorithm, handleStart, handleStep, handleQueueItemClick, describe, itemClass }
}