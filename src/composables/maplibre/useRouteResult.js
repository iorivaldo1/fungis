/**
 * 路径规划结果卡（去 jQuery 刀 2）：请求态、结果文案、单/多路线显隐与多路线卡片列表
 *
 * 管理器仍是唯一持有者（fetch、路径图层、吸附引线、fitBounds），本模块只做两件事：
 * 1. 把快照里的 result / planning 落到响应式 state，模板纯渲染；
 * 2. 把「开始规划 / 重置 / 选中某条路线」转成管理器方法调用。
 *
 * 结果区的展开/收起保留旧版 200ms 滑入滑出：显隐由模板 ref 上的 Web Animations 承担，
 * 不用 v-show —— .route-result-section 的基线是 display:flex，空串恢复会被样式表压回。
 */
import { computed, reactive } from 'vue'

const EMPTY_RESULT = {
  visible: false,
  statusText: '未运行',
  statusColor: '#94a3b8',
  singleVisible: true,
  navActionVisible: false,
  multiVisible: false,
  multiRoutes: [],
  selectedIdx: 0,
  distanceText: '-- km',
  nodesText: '-- → --'
}

function sameRoutes(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].idx !== b[i].idx || a[i].label !== b[i].label || a[i].color !== b[i].color || a[i].distText !== b[i].distText) {
      return false
    }
  }
  return true
}

// 等价于旧版 jQuery slideDown / slideUp(200)：先量高度再动画，结束后清掉临时内联样式
function slide(el, show) {
  if (!el || typeof el.animate !== 'function') {
    if (el) el.style.display = show ? 'flex' : 'none'
    return
  }
  if (typeof el.getAnimations === 'function') {
    el.getAnimations().forEach((anim) => anim.cancel())
  }
  el.style.overflow = 'hidden'
  const height = el.scrollHeight
  const frames = show
    ? [{ height: '0px', opacity: 0 }, { height: `${height}px`, opacity: 1 }]
    : [{ height: `${height}px`, opacity: 1 }, { height: '0px', opacity: 0 }]
  if (show) el.style.display = 'flex'
  const anim = el.animate(frames, { duration: 200, easing: 'ease' })
  anim.finished.then(() => {
    el.style.height = ''
    el.style.overflow = ''
    if (!show) el.style.display = 'none'
  }).catch(() => {})
}

export function useRouteResult({ getManager = () => window.PgrbRouteManager, sectionRef = null } = {}) {
  const ui = reactive({ ...EMPTY_RESULT, planning: false })
  let unsubscribe = null
  let lastVisible = null

  function apply(snapshot) {
    if (!snapshot) return
    const result = snapshot.result || EMPTY_RESULT
    ui.planning = !!snapshot.planning
    ui.visible = !!result.visible
    ui.statusText = result.statusText
    ui.statusColor = result.statusColor
    ui.singleVisible = result.singleVisible
    ui.navActionVisible = result.navActionVisible
    ui.multiVisible = result.multiVisible
    ui.selectedIdx = result.selectedIdx || 0
    ui.distanceText = result.distanceText
    ui.nodesText = result.nodesText
    // 拖拽 / 逐字输入时快照按帧推送，列表内容未变就不换引用
    const routes = result.multiRoutes || []
    if (!sameRoutes(ui.multiRoutes, routes)) ui.multiRoutes = routes

    const el = sectionRef && sectionRef.value
    if (el && lastVisible !== ui.visible) {
      if (lastVisible === null) {
        // 首次对齐不播动画，避免面板一展开就滑一次
        el.style.display = ui.visible ? 'flex' : 'none'
      } else {
        slide(el, ui.visible)
      }
      lastVisible = ui.visible
    }
  }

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
    lastVisible = null
  }

  const initialized = () => {
    const mgr = getManager()
    return mgr && mgr.isInitialized ? mgr : null
  }

  function plan() {
    const mgr = initialized()
    if (mgr) mgr.planRoute()
  }

  function reset() {
    const mgr = initialized()
    if (mgr) mgr.resetRoute()
  }

  function focus(idx) {
    const mgr = initialized()
    if (mgr) mgr.focusRoute(idx)
  }

  const planLabel = computed(() => (ui.planning ? '计算中...' : '开始规划路径'))

  return { resultUi: ui, attach, detach, plan, reset, focus, planLabel }
}