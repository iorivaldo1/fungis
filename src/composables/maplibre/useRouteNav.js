/**
 * 导航抽屉 + A* 堆演进动画控制条 + 路线显隐（去 jQuery 刀 3）
 *
 * 管理器仍是唯一持有者（导航路名请求、分段高亮、WebGL 信标、动画帧步进与定时器），
 * 本模块只做两件事：
 * 1. 把快照里的 nav / anim / routeVisible 落到响应式 state，模板纯渲染；
 * 2. 把抽屉按钮、步骤切换、动画播放/步进/速度、显隐勾选转成管理器方法调用。
 *
 * 抽屉的展开/收起继续用旧的 CSS 过渡（.nav-drawer-panel 靠 transform 位移，.open 归零），
 * 因此这里只驱动 class，不碰 display；动画控制条的基线是 display:flex，只能写内联 :style。
 */
import { reactive, ref } from 'vue'

const EMPTY_NAV = {
  visible: false,
  subtitle: '正在分析路线拓扑...',
  progressText: '步骤 1 / --',
  prevDisabled: true,
  nextDisabled: true,
  cards: []
}

const EMPTY_ANIM = {
  visible: false,
  busy: false,
  label: '分析演进',
  playing: false,
  playLabel: '播放',
  badgeText: '准备中',
  badgeCls: 'anim-badge-idle',
  stepCur: 0,
  stepTotal: 0,
  progress: 0,
  speedMs: 40,
  nodeInfoText: '--'
}

// 步骤切换只换三张卡，内容相同时不换引用，避免整列重绘
function sameCards(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const x = a[i]
    const y = b[i]
    if (x.key !== y.key || x.empty !== y.empty || x.emptyText !== y.emptyText
      || x.roleTagText !== y.roleTagText || x.roleCls !== y.roleCls
      || x.badgeText !== y.badgeText || x.badgeCls !== y.badgeCls
      || x.instruction !== y.instruction || x.distText !== y.distText
      || x.targetIdx !== y.targetIdx) {
      return false
    }
  }
  return true
}

export function useRouteNav({ getManager = () => window.PgrbRouteManager } = {}) {
  const nav = reactive({ ...EMPTY_NAV })
  const anim = reactive({ ...EMPTY_ANIM })
  const routeVisible = ref(true)
  let unsubscribe = null

  function apply(snapshot) {
    if (!snapshot) return
    const navData = snapshot.nav || EMPTY_NAV
    nav.visible = !!navData.visible
    nav.subtitle = navData.subtitle
    nav.progressText = navData.progressText
    nav.prevDisabled = !!navData.prevDisabled
    nav.nextDisabled = !!navData.nextDisabled
    const cards = navData.cards || []
    if (!sameCards(nav.cards, cards)) nav.cards = cards

    const animData = snapshot.anim || EMPTY_ANIM
    anim.visible = !!animData.visible
    anim.busy = !!animData.busy
    anim.label = animData.label
    anim.playing = !!animData.playing
    anim.playLabel = animData.playLabel
    anim.badgeText = animData.badgeText
    anim.badgeCls = animData.badgeCls
    anim.stepCur = animData.stepCur
    anim.stepTotal = animData.stepTotal
    anim.progress = animData.progress
    anim.speedMs = animData.speedMs
    anim.nodeInfoText = animData.nodeInfoText || '--'

    routeVisible.value = snapshot.routeVisible !== false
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
  }

  function call(method, ...args) {
    const mgr = getManager()
    if (mgr && mgr.isInitialized && typeof mgr[method] === 'function') mgr[method](...args)
  }

  function goStep(idx) {
    if (typeof idx === 'number') call('goToNavStep', idx, true)
  }

  function onSpeedInput(event) {
    if (event && event.target) call('setAnimSpeed', event.target.value)
  }

  function onRouteVisibleChange(event) {
    if (event && event.target) call('setRouteVisible', event.target.checked)
  }

  return {
    navUi: nav,
    animUi: anim,
    routeVisible,
    attach,
    detach,
    // 抽屉
    openDrawer: () => call('openNavDrawer'),
    closeDrawer: () => call('closeNavDrawer'),
    fitRoute: () => call('fitNavRoute'),
    prevStep: () => call('navPrevStep'),
    nextStep: () => call('navNextStep'),
    currStep: () => call('navCurrStep'),
    goStep,
    // 动画控制条
    startAnimation: () => call('startRouteAnimation'),
    closeAnimBar: () => call('stopAndClearAnimation'),
    stopAnim: () => call('stopAndClearAnimation'),
    togglePlay: () => call('toggleAnimPlayPause'),
    firstStep: () => {
      call('pauseAnim')
      call('renderUpToStep', 1)
    },
    prevAnim: () => call('stepAnim', -1),
    nextAnim: () => call('stepAnim', 1),
    lastStep: () => call('jumpAnimLast'),
    replay: () => call('replayAnim'),
    onSpeedInput,
    // 路线显隐
    onRouteVisibleChange
  }
}