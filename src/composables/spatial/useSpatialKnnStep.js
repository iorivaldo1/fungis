import { ref, computed, nextTick } from 'vue'

/**
 * 空间索引步进三页共用的「优先队列 + 步进日志 + 历史栈」。
 *
 * 队列元素的 minDist / type 结构三页一致，元素内部的字段（node / shapeId / pageIndex / tuple）
 * 由各页自己生成；本 composable 只负责排序展示、日志追加、以及 Step / Prev 的快照与回放。
 * 叠置物（包围盒、折线、高亮）由 useSpatialKnnMap 提供，通过 knnMap 注入。
 */
export function useSpatialKnnStep({ knnMap }) {
  const {
    clearHighlight,
    clearCurrentBBoxes,
    trimShapesTo,
    pushBox,
    createPolygon,
    addOverlayToBBoxLayer,
    getBoxParams,
    getShapesLen
  } = knnMap

  const pq = ref([])
  const logs = ref([])
  const canPrev = ref(false)
  const canStep = ref(false)
  const logContentRef = ref(null)

  let historyStates = []

  const displayQueue = computed(() => {
    const top10 = pq.value.slice(0, 10)
    if (pq.value.length > 10) {
      top10.push({ isMore: true })
    }
    return top10
  })

  const logMsg = (step, title, actions) => {
    logs.value.forEach(log => log.collapsed = true)
    logs.value.push({ step, title, actions, collapsed: false })
    nextTick(() => {
      if (logContentRef.value) {
        logContentRef.value.scrollTop = logContentRef.value.scrollHeight
      }
    })
  }

  const resetHistory = () => {
    historyStates = []
  }

  const getHistoryLen = () => historyStates.length

  // 进入下一步前拍快照：队列、当前步包围盒参数、永久折线数量、日志、最优候选
  const pushStepSnapshot = ({ stepCount, bestDist, bestItem }) => {
    historyStates.push({
      stepCount,
      bestDist,
      bestItem: bestItem ? { ...bestItem } : null,
      pq: pq.value.map(i => ({ ...i })),
      currBoxes: getBoxParams(),
      permanentShapesLen: getShapesLen(),
      logs: logs.value.map(i => ({ ...i }))
    })
  }

  // 回退一步：恢复队列与日志、裁掉多余的永久折线、重绘当前步包围盒
  const restoreStep = () => {
    if (historyStates.length === 0) return null
    const state = historyStates.pop()

    pq.value = state.pq.map(i => ({ ...i }))

    clearHighlight()
    clearCurrentBBoxes()

    if (state.permanentShapesLen !== undefined) {
      trimShapesTo(state.permanentShapesLen)
    }

    state.currBoxes.forEach(b => {
      if (b.type === 'polyline') {
        const pl = new window.T.Polyline(b.part, b.options)
        addOverlayToBBoxLayer(pl)
        pushBox({ p: pl, params: b })
      } else {
        pushBox({ p: createPolygon(b), params: b })
      }
    })

    logs.value = state.logs.map(i => ({ ...i }))

    return {
      stepCount: state.stepCount,
      bestDist: state.bestDist !== undefined ? state.bestDist : Infinity,
      bestItem: state.bestItem ? { ...state.bestItem } : null
    }
  }

  /**
   * 一步公共骨架：空队列收尾 → 快照 → 清叠置 → 步数自增 → 出队交给各索引的 dispatch。
   * state 由调用方持有（stepCount / bestDist / bestItem / px / py），本函数只做前后置。
   */
  const runStep = async ({ dispatch, state, emptyTitle = '队列已空', emptyAction = '未找到更多要素' }) => {
    if (pq.value.length === 0) {
      logMsg('结束', emptyTitle, [emptyAction])
      canStep.value = false
      canPrev.value = getHistoryLen() > 0
      return
    }

    canStep.value = false
    canPrev.value = false

    clearHighlight()

    pushStepSnapshot({ stepCount: state.stepCount, bestDist: state.bestDist, bestItem: state.bestItem })

    clearCurrentBBoxes()

    state.stepCount++
    await dispatch(pq.value.shift())
  }

  return {
    pq,
    logs,
    canPrev,
    canStep,
    logContentRef,
    displayQueue,
    logMsg,
    resetHistory,
    getHistoryLen,
    pushStepSnapshot,
    restoreStep,
    runStep
  }
}