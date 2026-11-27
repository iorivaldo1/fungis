/**
 * 路径规划面板（去 jQuery 刀 1）：规划模式、起终点选点、坐标输入、多起点/多终点集合
 *
 * PgrbRouteManager 仍是地图侧的唯一持有者（图钉、引线、路网请求），本模块只做两件事：
 * 1. 把管理器推来的 UI 快照落到响应式 state，模板纯渲染；
 * 2. 把模板事件转成管理器方法调用，不回写 DOM —— 输入框不再是坐标的存储。
 */
import { computed, reactive } from 'vue'

const EMPTY_COORD = { startLng: '', startLat: '', endLng: '', endLat: '' }

function samePoints(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].lng !== b[i].lng || a[i].lat !== b[i].lat || a[i].color !== b[i].color) {
      return false
    }
  }
  return true
}

const toNum = (v) => {
  const n = parseFloat(v)
  return Number.isNaN(n) ? NaN : n
}

export function useRoutePanel({ getManager = () => window.PgrbRouteManager } = {}) {
  const ui = reactive({
    paradigm: '1_to_1',
    pickingMode: null,
    continuousPicking: false,
    coord: { ...EMPTY_COORD },
    dests: [],
    origs: []
  })
  let unsubscribe = null

  function apply(snapshot) {
    if (!snapshot) return
    ui.paradigm = snapshot.paradigm
    ui.pickingMode = snapshot.pickingMode || null
    ui.continuousPicking = snapshot.continuousPicking || false
    Object.assign(ui.coord, snapshot.coord || EMPTY_COORD)
    // 拖拽图钉时快照按帧推送，数组内容未变就不换引用，避免整列表重渲染
    const dests = snapshot.dests || []
    if (!samePoints(ui.dests, dests)) ui.dests = dests
    const origs = snapshot.origs || []
    if (!samePoints(ui.origs, origs)) ui.origs = origs
  }

  // 管理器懒初始化：页面在首次 init 之后调用 attach 建桥
  function attach() {
    const mgr = getManager()
    if (!mgr || typeof mgr.subscribeUi !== 'function') return
    if (typeof unsubscribe === 'function') unsubscribe()
    unsubscribe = mgr.subscribeUi(apply)
    apply(mgr.getUiSnapshot())
  }

  function detach() {
    if (typeof unsubscribe === 'function') {
      unsubscribe()
      unsubscribe = null
    }
  }

  const initialized = () => {
    const mgr = getManager()
    return mgr && mgr.isInitialized ? mgr : null
  }

  const hasStart = computed(() => !Number.isNaN(toNum(ui.coord.startLng)) && !Number.isNaN(toNum(ui.coord.startLat)))
  const hasEnd = computed(() => !Number.isNaN(toNum(ui.coord.endLng)) && !Number.isNaN(toNum(ui.coord.endLat)))
  const startText = computed(() => hasStart.value
    ? `${toNum(ui.coord.startLng).toFixed(5)}, ${toNum(ui.coord.startLat).toFixed(5)}`
    : '在地图上点击选起点')
  const endText = computed(() => hasEnd.value
    ? `${toNum(ui.coord.endLng).toFixed(5)}, ${toNum(ui.coord.endLat).toFixed(5)}`
    : '在地图上点击选终点')

  // 1 对 1 两行都显示；1 对 N 只留起点行 + 终点集合；N 对 1 只留终点行 + 起点集合
  const showSingleStart = computed(() => ui.paradigm !== 'n_to_1')
  const showSingleEnd = computed(() => ui.paradigm !== '1_to_n')
  const showMultiDest = computed(() => ui.paradigm === '1_to_n')
  const showMultiOrig = computed(() => ui.paradigm === 'n_to_1')

  const pickLabel = (mode) => (ui.pickingMode === mode ? '正在选点...' : '地图选点')
  const continuousLabel = (target) => {
    const on = ui.continuousPicking === target
    if (target === 'dests') return on ? '正在连续选终点 (点击地图添加)' : '+ 在地图上连续选终点'
    return on ? '正在连续选起点 (点击地图添加)' : '+ 在地图上连续选起点'
  }

  function selectParadigm(paradigm) {
    const mgr = initialized()
    if (mgr) mgr.switchParadigm(paradigm)
  }

  function togglePick(mode) {
    const mgr = initialized()
    if (mgr) mgr.togglePickMode(mode)
  }

  function toggleContinuous(target) {
    const mgr = initialized()
    if (mgr) mgr.toggleContinuousPicking(target)
  }

  function clearDests() {
    const mgr = initialized()
    if (mgr) mgr.clearDestPoints()
  }

  function clearOrigs() {
    const mgr = initialized()
    if (mgr) mgr.clearOrigPoints()
  }

  function removeDest(idx) {
    const mgr = initialized()
    if (mgr) mgr.removeDestPoint(idx)
  }

  function removeOrig(idx) {
    const mgr = initialized()
    if (mgr) mgr.removeOrigPoint(idx)
  }

  // 输入框每次敲键只更新对应字段，图钉与引线由 setRouteCoords 内的 updateMarkers 重算
  function setCoord(key, value) {
    const mgr = initialized()
    if (mgr) mgr.setRouteCoords({ [key]: value })
  }

  function clearCoords() {
    const mgr = initialized()
    if (mgr) mgr.setRouteCoords({ ...EMPTY_COORD })
  }

  function swapWaypoints() {
    const mgr = initialized()
    if (!mgr) return
    const c = mgr.routeCoords
    mgr.setRouteCoords({
      startLng: c.endLng,
      startLat: c.endLat,
      endLng: c.startLng,
      endLat: c.startLat
    })
  }

  return {
    ui,
    attach,
    detach,
    hasStart,
    hasEnd,
    startText,
    endText,
    showSingleStart,
    showSingleEnd,
    showMultiDest,
    showMultiOrig,
    pickLabel,
    continuousLabel,
    selectParadigm,
    togglePick,
    toggleContinuous,
    clearDests,
    clearOrigs,
    removeDest,
    removeOrig,
    setCoord,
    clearCoords,
    swapWaypoints
  }
}