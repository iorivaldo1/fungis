import { parseGist } from '@/utils/spatialIndexParser.mjs'
import { getToken } from '@/utils/request.js'

export const mapConfig = {}

export const meta = {
  variantClass: 'spatial-knn-page--gist',
  queueTitle: 'GiST 优先队列',
  queueSubtitle: '(升序小顶堆)',
  queueItemTitle: '点击在地图上高亮该范围/要素',
  logTitle: 'PostGIS GiST KNN 步进与 SQL 执行日志',
  emptyTitle: '队列已空',
  emptyAction: '已完成全图 GiST 索引搜寻'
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

  let pageMap = new Map() // pageIndex -> Page Object
  let relFilePath = ''

  const parseGeoJsonParts = (geoJsonStr) => {
    if (!geoJsonStr) return null
    try {
      const geo = typeof geoJsonStr === 'string' ? JSON.parse(geoJsonStr) : geoJsonStr
      let parts = []
      if (geo.type === 'LineString') {
        const part = geo.coordinates.map(pt => new window.T.LngLat(pt[0], pt[1]))
        parts.push(part)
      } else if (geo.type === 'MultiLineString') {
        parts = geo.coordinates.map(line => line.map(pt => new window.T.LngLat(pt[0], pt[1])))
      }
      return parts.length > 0 ? parts : null
    } catch (err) {
      return null
    }
  }

  const fetchFeatureByTid = async (op_blkid, ip_posid) => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8085'
      const headers = {}
      const token = getToken()
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
      const res = await fetch(`${baseUrl}/get_geo_pg/geo/ya_river_by_tid/${op_blkid}/${ip_posid}`, { headers })
      if (!res.ok) return null
      const json = await res.json()
      return json && json.data ? json.data : null
    } catch (err) {
      return null
    }
  }

  const getTupleExactDistanceAsync = async (op_blkid, ip_posid, bbox, px, py) => {
    const river = await fetchFeatureByTid(op_blkid, ip_posid)
    if (river && river.geometry) {
      const parts = parseGeoJsonParts(river.geometry)
      if (parts) {
        let minDist = Infinity
        parts.forEach(part => {
          for (let i = 0; i < part.length - 1; i++) {
            const d = distToSegment(px, py, part[i].lng, part[i].lat, part[i + 1].lng, part[i + 1].lat)
            if (d < minDist) minDist = d
          }
        })
        return { dist: minDist === Infinity ? null : minDist, river, parts }
      }
    }

    // 备用降级逻辑：使用 16 字节 Tuple BBox 估计
    if (bbox) {
      const d = distToBBox(px, py, bbox.xmin, bbox.ymin, bbox.xmax, bbox.ymax)
      return { dist: d, river: null, parts: null }
    }
    return { dist: null, river: null, parts: null }
  }

  const handleQueueItemClick = async (item) => {
    if (item.isMore) return
    if (item.type === 'node' && item.bbox) {
      highlightBBox(item.bbox.xmin, item.bbox.ymin, item.bbox.xmax, item.bbox.ymax)
    } else if (item.type === 'tuple') {
      if ((item.isFinal || item.isFetched) && item.parts) {
        highlightPolyline(item.parts)
      } else if (item.bbox) {
        highlightBBox(item.bbox.xmin, item.bbox.ymin, item.bbox.xmax, item.bbox.ymax)
      } else {
        const res = await getTupleExactDistanceAsync(item.op_blkid, item.ip_posid, item.bbox, state.px, state.py)
        if (res && res.parts) highlightPolyline(res.parts)
        else if (item.bbox) highlightBBox(item.bbox.xmin, item.bbox.ymin, item.bbox.xmax, item.bbox.ymax)
      }
    }
  }

  const initAlgorithm = () => {
    state.stepCount = 0
    pq.value = []
    state.bestDist = Infinity
    state.bestItem = null

    const rootPage = pageMap.get(0)
    if (!rootPage) {
      alert("未找到 GiST 根节点 Page 0！")
      return
    }

    pq.value.push({
      type: 'node',
      pageIndex: 0,
      minDist: 0.0,
      bbox: null,
      path: 'Page 0 (Root Page)'
    })

    logMsg(0, "PostgreSQL GiST KNN 搜索初始化", [
      `<b>执行 KNN 搜索 SQL:</b><br><code style="background:#f5f5f5; color:#c62828; padding:2px 4px;">SELECT name, geom &lt;-&gt; ST_SetSRID(ST_Point(${state.px}, ${state.py}), 4326) AS dist FROM ya_data.rivers ORDER BY dist LIMIT 1;</code>`,
      `<b>动态读取实时 GiST 索引二进制流 SQL:</b><br><code style="background:#f5f5f5; color:#1565c6; padding:2px 4px;">SELECT pg_read_binary_file(pg_relation_filepath(i.indexrelid)) FROM pg_index i JOIN pg_class c ON c.oid = i.indrelid WHERE c.relname = 'rivers';</code>`,
      `PostgreSQL 数据库内核中定位物理索引文件: <b>${relFilePath || 'PostgreSQL 动态索引流'}</b>`,
      `<b>压入根节点:</b> 物理页 Page 0 压入优先队列 (MinDist = 0.0000)`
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

    if (pageMap.size === 0) {
      ui.loading.value = true
      ui.startBtnText.value = "从 PostgreSQL 拉取 GiST 索引..."

      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8085'
      const headers = {}
      const token = getToken()
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
      fetch(`${baseUrl}/get_geo_pg/geo/gist_index`, { headers }).then(async r => {
        relFilePath = r.headers.get("X-PG-Index-RelPath") || ''
        if (!r.ok) {
          let errorMsg = `HTTP 请求失败, 状态码: ${r.status}`
          try {
            const errJson = await r.json()
            if (errJson && errJson.msg) errorMsg = errJson.msg
          } catch (e) {}
          throw new Error(errorMsg)
        }
        return r.arrayBuffer()
      }).then(buf => {
        const parsedPages = parseGist(new Uint8Array(buf))
        if (!parsedPages || parsedPages.length === 0) {
          throw new Error('GiST 物理索引解析失败，无有效 8KB 页数据')
        }
        pageMap.clear()
        parsedPages.forEach(p => pageMap.set(p.pageIndex, p))

        ui.startBtnText.value = "开始分析"
        ui.loading.value = false

        initAlgorithm()
      }).catch(err => {
        console.error(err)
        alert(`加载物理索引失败: ${err.message}`)
        ui.startBtnText.value = "开始分析"
        ui.loading.value = false
      })
    } else {
      initAlgorithm()
    }
  }

  const dispatch = async (topItem) => {
    // 1. 如果出队的是已经完成 CTID 回表的物理要素 (isFetched === true)
    if (topItem.type === 'tuple' && topItem.isFetched) {
      logMsg(state.stepCount, `<span style="color:#d32f2f; font-weight:bold;">🎉 触发数学完备早停剪枝！寻找成功！</span>`, [
        `堆顶已回表要素: <b>CTID(${topItem.op_blkid}, ${topItem.ip_posid})</b> (精确折线距离 = <b>${topItem.minDist.toFixed(6)}</b>)`,
        `数据表中记录名: <b>${topItem.riverName}</b>`,
        `<span style="color:#d32f2f; font-weight:bold;">基于小顶堆单调性，堆中剩余所有节点/BBox的最近可能距离 (>= ${topItem.minDist.toFixed(6)}) 绝对无法超越此要素的真实距离。SQL 引擎触发 Early Stopping 完美剪枝提前结束！</span>`
      ])
      topItem.isFinal = true
      pq.value.unshift(topItem)
      canStep.value = false
      canPrev.value = true
      if (topItem.parts) highlightPolyline(topItem.parts)
      return
    }

    // 2. 如果出队的是未回表的 CTID 包围盒 (isFetched === false / undefined)
    if (topItem.type === 'tuple') {
      const blkid = topItem.op_blkid
      const posid = topItem.ip_posid

      // 早停判定（Early Stopping Check）：如果堆顶的 BBox 最短下界距离 > 当前找到的最好真实几何距离
      if (topItem.minDist > state.bestDist) {
        logMsg(state.stepCount, `<span style="color:#d32f2f; font-weight:bold;">🎉 触发数学完备早停剪枝！寻找成功！</span>`, [
          `堆顶元素: <b>CTID(${blkid}, ${posid})</b> (BBox 下界距离 = ${topItem.minDist.toFixed(6)})`,
          `当前最优真实几何要素: <b>${state.bestItem.riverName} (CTID: ${state.bestItem.op_blkid},${state.bestItem.ip_posid})</b>, 真实距离 = <b>${state.bestDist.toFixed(6)}</b>`,
          `<span style="color:#d32f2f; font-weight:bold;">基于小顶堆单调性，堆中剩余所有节点/BBox的最近可能距离 (>= ${topItem.minDist.toFixed(6)}) 绝对无法超越 ${state.bestDist.toFixed(6)}。SQL 引擎触发 Early Stopping 完美剪枝提前结束！</span>`
        ])
        canStep.value = false
        canPrev.value = true
        if (state.bestItem) {
          if (state.bestItem.parts) highlightPolyline(state.bestItem.parts)
          pq.value.unshift(topItem)
          const finalItem = {
            type: 'tuple',
            op_blkid: state.bestItem.op_blkid,
            ip_posid: state.bestItem.ip_posid,
            minDist: state.bestDist,
            isFetched: true,
            isFinal: true,
            parts: state.bestItem.parts,
            bbox: state.bestItem.bbox,
            pageIndex: state.bestItem.pageIndex,
            riverName: state.bestItem.riverName
          }
          pq.value.unshift(finalItem)
        }
        return
      }

      // 发起物理 CTID 回表
      const res = await getTupleExactDistanceAsync(blkid, posid, topItem.bbox, state.px, state.py)
      const exactDist = res.dist
      const riverName = res.river ? (res.river.name || `GID_${res.river.id}`) : `TID(${blkid},${posid})`

      let actions = [
        `<b>物理 CTID 回表 SQL:</b><br><code style="background:#f5f5f5; color:#2e7d32; padding:2px 4px;">SELECT ctid, name, ST_AsGeoJSON(geom) FROM ya_data.rivers WHERE ctid = '(${blkid},${posid})'::tid;</code>`,
        `数据表中记录名: <b>${riverName}</b>`,
        `<b>PostGIS ST_Distance 精确折线距离算数:</b> ${exactDist !== null ? exactDist.toFixed(6) : 'N/A'}`
      ]

      const fetchedFeature = {
        type: 'tuple',
        op_blkid: blkid,
        ip_posid: posid,
        bbox: topItem.bbox,
        minDist: exactDist !== null ? exactDist : topItem.minDist,
        pageIndex: topItem.pageIndex,
        isFetched: true,
        riverName,
        parts: res.parts
      }

      if (exactDist !== null && exactDist < state.bestDist) {
        state.bestDist = exactDist
        state.bestItem = fetchedFeature
        actions.push(`<span style="color:#4caf50; font-weight:bold;">刷新最佳候选记录! 当前 Best_Dist = ${state.bestDist.toFixed(6)}</span>`)
      } else {
        actions.push(`真实距离 (${exactDist !== null ? exactDist.toFixed(6) : 'N/A'}) 大于当前最佳值 (${state.bestDist.toFixed(6)}), 淘汰此项。`)
      }

      if (res.parts) {
        res.parts.forEach(part => {
          const options = { color: "#00bcd4", weight: 3, opacity: 0.8, lineStyle: "dashed" }
          const polyline = new window.T.Polyline(part, options)
          addOverlayToBBoxLayer(polyline)
          pushShape({
            p: polyline,
            params: { type: 'polyline', part: part, options: options }
          })
        })
        highlightPolyline(res.parts)
      }

      // 将回表查出精确几何距离的要素重新按 exactDist 插入优先队列并严格升序排序
      pq.value.push(fetchedFeature)
      pq.value.sort((a, b) => a.minDist - b.minDist)

      const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? 'Page_' + i.pageIndex : (i.isFetched ? `要素(${i.op_blkid},${i.ip_posid})` : `包围盒(${i.op_blkid},${i.ip_posid})`))).join(', ') + (pq.value.length > 5 ? ' ...' : '')
      actions.push(`<b>CTID 回表完成，重新入堆按距离升序排列，队列前 5 名:</b> ${top5Str}`)

      logMsg(state.stepCount, `CTID 回表重核 (Heap Fetch)`, actions)

      canStep.value = true
      canPrev.value = true
      return
    }

    // 2. 如果出队的是索引物理页节点
    const pageIdx = topItem.pageIndex
    const currPage = pageMap.get(pageIdx)

    if (!currPage) {
      logMsg(state.stepCount, `读取 Page ${pageIdx} 失败`, [`索引中不存在物理页 Page ${pageIdx}`])
      canStep.value = true
      canPrev.value = true
      return
    }

    if (currPage.isLeaf) {
      // ---- 2.1 叶子物理页展开 (Leaf Node Page) ----
      if (topItem.bbox) {
        drawBBox(topItem.bbox.xmin, topItem.bbox.ymin, topItem.bbox.xmax, topItem.bbox.ymax, '#e41a1c', 3)
      }

      let actions = [
        `<b>进入底层叶子物理页:</b> Page ${pageIdx} (包含 <code>F_LEAF = 0x0001</code> 标志位)`,
        `页内保存 <b>${currPage.tuples.length}</b> 个指向数据表 Heap 的 CTID 物理行指针与其 16 字节 Index BBox`
      ]

      currPage.tuples.forEach(tuple => {
        const b = { xmin: tuple.data.x_min, ymin: tuple.data.y_min, xmax: tuple.data.x_max, ymax: tuple.data.y_max }
        const d = distToBBox(state.px, state.py, b.xmin, b.ymin, b.xmax, b.ymax)
        pq.value.push({
          type: 'tuple',
          op_blkid: tuple.target_block,
          ip_posid: tuple.data.ip_posid,
          bbox: b,
          minDist: d,
          pageIndex: pageIdx
        })
        drawBBox(b.xmin, b.ymin, b.xmax, b.ymax, '#ff9800', 1)
      })

      pq.value.sort((a, b) => a.minDist - b.minDist)

      const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? 'Page_' + i.pageIndex : `CTID(${i.op_blkid},${i.ip_posid})`)).join(', ') + (pq.value.length > 5 ? ' ...' : '')
      actions.push(`<b>全页面 CTID 行指针 BBox 入堆后优先队列前 5 名:</b> ${top5Str}`)

      logMsg(state.stepCount, `叶子物理页展开 (Leaf Page ${pageIdx})`, actions)
    } else {
      // ---- 2.2 内部物理页展开 (Internal Node Page, 如 Page 0) ----
      let actions = [
        `<b>解包内部节点物理页:</b> Page ${pageIdx} (Root Page)`,
        `页内下挂 <b>${currPage.tuples.length}</b> 个子物理页指针 (Downlink Tuples)`
      ]

      currPage.tuples.forEach(tuple => {
        const targetChildPage = tuple.target_block
        const b = { xmin: tuple.data.x_min, ymin: tuple.data.y_min, xmax: tuple.data.x_max, ymax: tuple.data.y_max }
        const d = distToBBox(state.px, state.py, b.xmin, b.ymin, b.xmax, b.ymax)
        pq.value.push({
          type: 'node',
          pageIndex: targetChildPage,
          bbox: b,
          minDist: d,
          path: `Page 0 -> Page ${targetChildPage}`
        })
        drawBBox(b.xmin, b.ymin, b.xmax, b.ymax, '#2196F3', 2)
        actions.push(`子节点 Page ${targetChildPage} 入队, 16 字节 Tuple BBox 最短距离 = ${d.toFixed(6)}`)
      })

      pq.value.sort((a, b) => a.minDist - b.minDist)

      const top5Str = pq.value.slice(0, 5).map(i => (i.type === 'node' ? 'Page_' + i.pageIndex : `CTID(${i.op_blkid},${i.ip_posid})`)).join(', ') + (pq.value.length > 5 ? ' ...' : '')
      actions.push(`<b>优先队列前 5 名:</b> ${top5Str}`)

      logMsg(state.stepCount, `内部节点页展开 (Internal Page ${pageIdx})`, actions)
    }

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
    const dist = item.minDist === Infinity ? '∞' : item.minDist.toFixed(6)
    if (item.type === 'node') {
      return { text: `索引页: Page ${item.pageIndex}`, dist }
    }
    const text = item.isFinal || item.isFetched
      ? `要素: CTID(${item.op_blkid},${item.ip_posid})`
      : `包围盒: CTID(${item.op_blkid},${item.ip_posid})`
    const tag = item.pageIndex !== undefined && item.type === 'tuple' ? `Page ${item.pageIndex}` : ''
    return { text, dist, tag }
  }

  const itemClass = (item) => [item.type, { 'final-result': item.isFinal || item.isFetched }]

  return { initAlgorithm, handleStart, handleStep, handleQueueItemClick, describe, itemClass }
}