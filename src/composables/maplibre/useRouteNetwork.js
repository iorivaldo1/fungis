/**
 * 路网级别胶囊 + 路网下拉 + 图层控制面板（去 jQuery 刀 4）
 *
 * 路网级别与下拉选项由 PgrbRouteManager 通过快照推送（级别过滤、加载态、空提示都算业务数据）；
 * 图层控制面板的展开状态属于纯界面状态，留在本模块的 ref 里；
 * 背景道路切片开关的真实状态归 WmtsRoadManager（roadsVisible），本模块只转发 setVisible。
 *
 * 面板基线是绝对定位卡片、无 display 规则，因此显隐用内联 :style 的 block/none，
 * 保留样式表里 layerPanelSlideUp 入场动画。
 */
import { reactive, ref, computed } from 'vue'

const EMPTY_NETWORK = {
  level: 'county',
  loading: false,
  selectedId: '',
  emptyTip: '',
  options: []
}

// 级别胶囊的固定枚举（模板 v-for 渲染，避免手写五份 label/input）
export const ROUTE_LEVELS = [
  { value: 'city', label: '市级', id: 'levelItemCity' },
  { value: 'county', label: '区县', id: 'levelItemCounty' },
  { value: 'town', label: '乡镇', id: 'levelItemTown' },
  { value: 'village', label: '街道', id: 'levelItemVillage' },
  { value: 'shp', label: 'SHP', id: 'levelItemShp' }
]

// 选项列表相同时不换引用，避免下拉每次快照都整列重建
function sameOptions(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].value !== b[i].value || a[i].label !== b[i].label) return false
  }
  return true
}

export function useRouteNetwork({
  getManager = () => window.PgrbRouteManager,
  getWmts = () => window.WmtsRoadManager
} = {}) {
  const network = reactive({ ...EMPTY_NETWORK })
  const layerVisible = ref(false)
  const roadsVisible = ref(false)
  let unsubscribe = null

  function apply(snapshot) {
    if (!snapshot) return
    const net = snapshot.network || EMPTY_NETWORK
    network.level = net.level || 'county'
    network.loading = !!net.loading
    network.selectedId = net.selectedId || ''
    network.emptyTip = net.emptyTip || ''
    const options = net.options || []
    if (!sameOptions(network.options, options)) network.options = options
  }

  function call(method, ...args) {
    const mgr = getManager()
    if (mgr && mgr.isInitialized && typeof mgr[method] === 'function') mgr[method](...args)
  }

  function applyRoads(visible) {
    const wmts = getWmts()
    if (wmts && typeof wmts.setVisible === 'function') wmts.setVisible(visible)
  }

  // 点击 #layerControlContainer 之外收起面板（展开按钮在容器内，不会自我关闭）
  function onDocumentClick(event) {
    if (!layerVisible.value) return
    const target = event && event.target
    if (target && typeof target.closest === 'function' && target.closest('#layerControlContainer')) return
    layerVisible.value = false
  }

  function attach() {
    const mgr = getManager()
    if (mgr && typeof mgr.subscribeUi === 'function') {
      if (typeof unsubscribe === 'function') unsubscribe()
      unsubscribe = mgr.subscribeUi(apply)
      apply(mgr.getUiSnapshot())
    }
    const wmts = getWmts()
    if (wmts && typeof wmts.roadsVisible === 'boolean') roadsVisible.value = wmts.roadsVisible
    document.addEventListener('click', onDocumentClick)
  }

  function detach() {
    if (typeof unsubscribe === 'function') {
      unsubscribe()
      unsubscribe = null
    }
    document.removeEventListener('click', onDocumentClick)
  }

  // 下拉双向绑定：用户选择只写回管理器，值本身仍来自快照
  const selectedNetworkId = computed({
    get: () => network.selectedId,
    set: (value) => call('selectNetwork', value)
  })

  function selectLevel(level) {
    if (level && network.level !== level) call('setLevelFilter', level)
  }

  function onRoadsChange(event) {
    if (!event || !event.target) return
    const checked = !!event.target.checked
    if (roadsVisible.value === checked) return
    roadsVisible.value = checked
    applyRoads(checked)
  }

  return {
    networkUi: network,
    layerVisible,
    roadsVisible,
    routeLevels: ROUTE_LEVELS,
    selectedNetworkId,
    attach,
    detach,
    selectLevel,
    toggleLayerPanel: () => { layerVisible.value = !layerVisible.value },
    closeLayerPanel: () => { layerVisible.value = false },
    onRoadsChange
  }
}