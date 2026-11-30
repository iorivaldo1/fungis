import { reactive, computed } from 'vue'

const EMPTY_XZQ = {
  visible: false,
  levels: [],
  level: 'town',
  levelLoading: false,
  levelError: '',
  keyword: '',
  loading: false,
  loadingMore: false,
  tip: '',
  fields: [],
  rows: [],
  total: 0,
  hasMore: false,
  emptyTip: '',
  emptyTipError: false,
  selected: null,
  msg: { visible: false, color: '#38bdf8', text: '' },
  submitting: false
}

/**
 * 行政区划相交建网弹窗：级别胶囊、搜索、分页列表与选中汇总都来自管理器快照
 * 管理器负责请求、去重与飞图，composable 只转发交互并派生滚动提示
 */
export function useXzqModal({ getManager = () => window.PgrbRouteManager } = {}) {
  const xzq = reactive({
    ...EMPTY_XZQ,
    msg: Object.assign({}, EMPTY_XZQ.msg)
  })
  let unsubscribe = null

  function apply(snapshot) {
    const next = snapshot && snapshot.xzq
    if (!next) return
    xzq.visible = !!next.visible
    xzq.levels = next.levels || []
    xzq.level = next.level || 'town'
    xzq.levelLoading = !!next.levelLoading
    xzq.levelError = next.levelError || ''
    xzq.keyword = next.keyword || ''
    xzq.loading = !!next.loading
    xzq.loadingMore = !!next.loadingMore
    xzq.tip = next.tip || ''
    xzq.fields = next.fields || []
    xzq.rows = next.rows || []
    xzq.total = next.total || 0
    xzq.hasMore = !!next.hasMore
    xzq.emptyTip = next.emptyTip || ''
    xzq.emptyTipError = !!next.emptyTipError
    xzq.selected = next.selected || null
    xzq.msg = next.msg || { visible: false, color: '#38bdf8', text: '' }
    xzq.submitting = !!next.submitting
  }

  // 列表区的滚动提示由「加载中 / 还有更多 / 已到底」三种状态派生
  const hint = computed(() => {
    if (xzq.loading || !xzq.rows.length) return ''
    if (xzq.loadingMore) return '正在加载下 100 条...'
    if (xzq.hasMore) return `已展示 ${xzq.rows.length} / ${xzq.total} 条，向下滚动自动加载下 100 条...`
    return `已加载全部 ${xzq.rows.length} 条要素`
  })
  const hintEnd = computed(() => !xzq.loadingMore && !xzq.hasMore && xzq.rows.length > 0)

  function call(method, ...args) {
    const mgr = getManager()
    if (mgr && mgr.isInitialized && typeof mgr[method] === 'function') {
      return mgr[method](...args)
    }
    return undefined
  }

  // 顶部入口：先收起管理弹窗，再打开建网弹窗
  function openXzq() {
    call('closeManageModal')
    call('openXzqModal')
  }

  function closeXzq() {
    call('closeXzqModal')
  }

  function setXzqKeyword(keyword) {
    call('setXzqKeyword', keyword)
  }

  function selectXzqLevel(level) {
    call('selectXzqLevel', level)
  }

  function selectXzqItem(row) {
    if (row) call('selectXzqItem', row.id)
  }

  function submitXzqBuild() {
    call('submitXzqBuild')
  }

  function onXzqScroll(event) {
    const el = event && event.target
    if (!el) return
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 35) call('loadMoreXzq')
  }

  function attach() {
    const mgr = getManager()
    if (!mgr || typeof mgr.subscribeUi !== 'function') return
    if (unsubscribe) unsubscribe()
    unsubscribe = mgr.subscribeUi(apply)
    apply(mgr.getUiSnapshot())
  }

  function detach() {
    if (unsubscribe) {
      unsubscribe()
      unsubscribe = null
    }
  }

  return {
    xzqUi: xzq,
    xzqHint: hint,
    xzqHintEnd: hintEnd,
    attach,
    detach,
    openXzq,
    closeXzq,
    setXzqKeyword,
    selectXzqLevel,
    selectXzqItem,
    submitXzqBuild,
    onXzqScroll
  }
}
