import { parseSbn, coordToBin } from '@/utils/sbnIndexParser.mjs'

export const mapConfig = {}

export const meta = {
  variantClass: 'spatial-knn-page--sbn',
  queueTitle: 'SBN 优先队列',
  queueSubtitle: '(升序)',
  queueItemTitle: '点击在地图上高亮该范围',
  logTitle: 'SBN 索引算法分析日志',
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
    highlightPolyline,
    getMap
  } = map
  const { pq, logs, logMsg, canStep, canPrev, resetHistory, runStep } = step

  let sbnParsedData = null
  let sbnTreeRoot = null

  const fetchShapeChunk = async (shapeId) => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8085'
      // SBN 中的 featureId 为 1-based 存储，请求后端 .shp 记录时转换为 0-based 索引 (shapeId - 1)
      const shpRecordIndex = shapeId > 0 ? shapeId - 1 : shapeId
      const response = await fetch(`${baseUrl}/get_geo_pg/shp_record/${shpRecordIndex}`)
      if (!response.ok) {
        return null
      }
      const buffer = await response.arrayBuffer()
      return new DataView(buffer)
    } catch (err) {
      return null
    }
  }

  const getShapeExactDistanceAsync = async (shapeId, entryRealBBox, px, py) => {
    const chunkDataView = await fetchShapeChunk(shapeId)
    if (chunkDataView) {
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
    }

    // 备用降级逻辑：如无后端接口，使用 SBN 还原的实数 MBR 几何质心/包围盒距离作为参考
    if (entryRealBBox) {
      return distToBBox(px, py, entryRealBBox.xmin, entryRealBBox.ymin, entryRealBBox.xmax, entryRealBBox.ymax)
    }
    return null
  }

  const getShapeCoordinatesAsync = async (shapeId, entryRealBBox) => {
    const chunkDataView = await fetchShapeChunk(shapeId)
    if (chunkDataView) {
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
    }

    // 备用：基于 realBBox 绘制外包框代替
    if (entryRealBBox) {
      return [[
        new window.T.LngLat(entryRealBBox.xmin, entryRealBBox.ymin),
        new window.T.LngLat(entryRealBBox.xmax, entryRealBBox.ymin),
        new window.T.LngLat(entryRealBBox.xmax, entryRealBBox.ymax),
        new window.T.LngLat(entryRealBBox.xmin, entryRealBBox.ymax),
        new window.T.LngLat(entryRealBBox.xmin, entryRealBBox.ymin)
      ]]
    }
    return null
  }

  const handleQueueItemClick = async (item) => {
    if (item.isMore || item.isNull) return
    if (item.type === 'node' && item.node.nodeBBox) {
      const b = item.node.nodeBBox
      highlightBBox(b.xmin, b.ymin, b.xmax, b.ymax)
    } else if (item.type === 'shape') {
      if ((item.isFinal || item.isFetched) && item.parts) {
        highlightPolyline(item.parts)
      } else if (item.entryRealBBox) {
        const b = item.entryRealBBox
        highlightBBox(b.xmin, b.ymin, b.xmax, b.ymax)
      } else {
        const parts = await getShapeCoordinatesAsync(item.shapeId, item.entryRealBBox)
        if (parts) highlightPolyline(parts)
      }
    }
  }

  const initAlgorithm = () => {
    state.stepCount = 0
    pq.value = []
    state.bestDist = Infinity
    state.bestItem = null

    const bounds = sbnParsedData.header.bounds
    const cx = (bounds.xmin + bounds.xmax) / 2
    const cy = (bounds.ymin + bounds.ymax) / 2
    getMap().centerAndZoom(new window.T.LngLat(cx, cy), 9)

    const binX = coordToBin(state.px, bounds.xmin, bounds.xmax)
    const binY = coordToBin(state.py, bounds.ymin, bounds.ymax)

    const d = distToBBox(state.px, state.py, bounds.xmin, bounds.ymin, bounds.xmax, bounds.ymax)
    pq.value.push({ type: 'node', node: sbnTreeRoot, minDist: d, path: 'Slot_0 (Root)', nodeStack: ['node' + (sbnTreeRoot.targetNodeIndex || 1)] })

    // 绘制根节点包围盒 MBR
    drawBBox(bounds.xmin, bounds.ymin, bounds.xmax, bounds.ymax, '#2196F3', 2)

    logMsg(0, "SBN 空间网格初始化", [
      `目标点 P(${state.px}, ${state.py})`,
      `SBN 映射全局包围盒 X:[${bounds.xmin.toFixed(2)}, ${bounds.xmax.toFixed(2)}], Y:[${bounds.ymin.toFixed(2)}, ${bounds.ymax.toFixed(2)}]`,
      `<b>256×256 归一化网格坐标:</b> Bin(${binX}, ${binY})`,
      `根节点 Slot 0 (Node #${sbnTreeRoot.targetNodeIndex || 1}) 入队，MinDist = ${d.toFixed(4)}`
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

    if (!sbnTreeRoot) {
      ui.loading.value = true
      ui.startBtnText.value = "加载 SBN 索引..."

      const sbnUrl = `${import.meta.env.BASE_URL || '/'}sbn/ya_river.sbn`.replace(/\/+/g, '/')
      fetch(sbnUrl).then(r => {
        if (!r.ok) {
          throw new Error(`HTTP 请求失败, 状态码: ${r.status}`)
        }
        return r.arrayBuffer()
      }).then(sbnBuf => {
        const result = parseSbn(sbnBuf)
        if (!result || !result.logicalTreeRoot) {
          throw new Error('SBN 二进制索引数据结构解析失败')
        }
        sbnParsedData = result
        sbnTreeRoot = result.logicalTreeRoot

        ui.startBtnText.value = "开始分析"
        ui.loading.value = false

        initAlgorithm()
      }).catch(err => {
        console.error(err)
        alert(`加载文件失败，请确保 ${sbnUrl} 文件存在。`)
        ui.startBtnText.value = "开始分析"
        ui.loading.value = false
      })
    } else {
      initAlgorithm()
    }
  }

  const dispatch = async (topItem) => {
    if (topItem.type === 'shape' && topItem.isFetched) {
      logMsg(state.stepCount, `<span class="log-highlight" style="color: #d32f2f; font-weight: bold;">🎉 触底！找到最近河流要素</span>`, [
        `出队要素: <b>Shape ID = ${topItem.shapeId}</b>`,
        `该要素真实精确几何距离 = <b>${topItem.minDist.toFixed(4)}</b>`,
        `<span style="color:#d32f2f;">基于优先队列升序单调性，堆中剩余所有节点/BBox 的最近可能距离 (>= ${topItem.minDist.toFixed(4)}) 绝对无法超越此要素的真实几何距离。寻找成功！</span>`
      ])
      canStep.value = false

      if (topItem.parts) highlightPolyline(topItem.parts)

      topItem.isFinal = true
      pq.value.unshift(topItem)
      canPrev.value = true
      return
    }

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

      const realDist = await getShapeExactDistanceAsync(topItem.shapeId, topItem.entryRealBBox, state.px, state.py)
      const parts = await getShapeCoordinatesAsync(topItem.shapeId, topItem.entryRealBBox)

      let actions = [
        `<b>解算 Shape_${topItem.shapeId} 坐标折线精确几何距离:</b> ${realDist !== null ? realDist.toFixed(4) : 'N/A'}`
      ]

      const fetchedFeature = {
        type: 'shape',
        shapeId: topItem.shapeId,
        entryRealBBox: topItem.entryRealBBox,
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

      const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? (i.isNull ? 'NullSlot' : 'Node_' + i.node.targetNodeIndex) : (i.isFetched ? `要素_${i.shapeId}` : `包围盒_${i.shapeId}`))).join(', ') + (pq.value.length > 5 ? ' ...' : '')
      actions.push(`<b>Shape_${topItem.shapeId} 精确解算完成，重新入堆按距离升序排列，队列前 5 名:</b> ${top5Str}`)

      logMsg(state.stepCount, `要素精确距离解算 (Shape Fetch)`, actions)

      canStep.value = true
      canPrev.value = true
      return
    }

    const node = topItem.node

    // 如果遇到 Null Node (-1 / 0xFFFFFFFF 占位符卡槽)
    if (node.isNull) {
      logMsg(state.stepCount, `短路剪枝 (Null Node)`, [
        `出队槽位: ${topItem.path} (target_node_index = -1)`,
        `<span style="color:#e65100; font-weight:bold;">命中空插槽！该象限无派生子节点，触发零磁盘 I/O 零 CPU 算法短路剪枝！</span>`
      ])
      canStep.value = true
      canPrev.value = true
      return
    }

    if (node.nodeBBox) {
      drawBBox(node.nodeBBox.xmin, node.nodeBBox.ymin, node.nodeBBox.xmax, node.nodeBBox.ymax, '#e41a1c', 3)
    }

    let actions = [
      `<b>展开 SBN 节点</b>: ${topItem.path} (target_node_index = ${node.targetNodeIndex})`,
      `解析包含 ${node.children.length} 个堆子分支, ${node.entries.length} 个直接挂载要素 (FeatureEntries)`
    ]

    node.children.forEach((child) => {
      if (child.isNull) {
        actions.push(`子槽位 Slot_${child.slotIdx} (${child.path}) 为空节点 (-1) $\\rightarrow$ <span style="color:#999;">剪枝忽略</span>`)
      } else {
        const b = child.nodeBBox
        const d = distToBBox(state.px, state.py, b.xmin, b.ymin, b.xmax, b.ymax)
        const childName = 'node' + child.targetNodeIndex
        const childStack = topItem.nodeStack ? [...topItem.nodeStack, childName] : [childName]
        pq.value.push({ type: 'node', node: child, minDist: d, path: `${topItem.path} -> Slot_${child.slotIdx}`, nodeStack: childStack })
        drawBBox(b.xmin, b.ymin, b.xmax, b.ymax, '#2196F3', 1)
        actions.push(`子节点 Slot_${child.slotIdx} (Node #${child.targetNodeIndex}) 入队, MinDist=${d.toFixed(4)}`)
      }
    })

    for (const entry of node.entries) {
      const sid = entry.featureId
      const d = distToBBox(state.px, state.py, entry.realBBox.xmin, entry.realBBox.ymin, entry.realBBox.xmax, entry.realBBox.ymax)
      pq.value.push({
        type: 'shape',
        shapeId: sid,
        entryRealBBox: entry.realBBox,
        minDist: d,
        isFetched: false
      })
      drawBBox(entry.realBBox.xmin, entry.realBBox.ymin, entry.realBBox.xmax, entry.realBBox.ymax, '#ff9800', 1)
      actions.push(`包围盒 Shape_${sid} (BinBBox: [${entry.binBBox.xmin}, ${entry.binBBox.ymin}, ${entry.binBBox.xmax}, ${entry.binBBox.ymax}]) 入队, BBox 下界距离=${d.toFixed(4)}`)
    }

    pq.value.sort((a, b) => a.minDist - b.minDist)

    const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? (i.isNull ? 'NullSlot' : 'Node_' + i.node.targetNodeIndex) : 'Shape_' + i.shapeId)).join(', ') + (pq.value.length > 5 ? ' ...' : '')
    actions.push(`<b>优先队列前5名:</b> ${top5Str}`)

    logMsg(state.stepCount, "SBN 二叉分流与分支展开", actions)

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
    const dist = item.minDist === Infinity ? '∞' : item.minDist.toFixed(4)
    if (item.type === 'node') {
      const stack = item.nodeStack ? item.nodeStack.slice().reverse() : ['node0']
      return { lines: stack.map(n => String(n)), dist }
    }
    return {
      text: item.isFinal || item.isFetched ? `要素: Shape_${item.shapeId}` : `包围盒: Shape_${item.shapeId}`,
      dist
    }
  }

  const itemClass = (item) => [item.type, {
    'final-result': item.isFinal || item.isFetched,
    'null-node': item.isNull
  }]

  return { initAlgorithm, handleStart, handleStep, handleQueueItemClick, describe, itemClass }
}