import { reactive } from 'vue'

const EMPTY_MANAGE = { visible: false, level: 'county', rows: [], revision: 0 }

// 路网管理弹窗的级别过滤项（比路网下拉多一个“全部”）
export const MANAGE_LEVELS = [
  { value: 'city', label: '市级' },
  { value: 'county', label: '区县' },
  { value: 'town', label: '乡镇' },
  { value: 'village', label: '街道' },
  { value: 'shp', label: 'SHP' },
  { value: 'all', label: '全部' }
]

/**
 * 路网管理弹窗：开关、级别过滤与表格数据来自管理器快照，编辑中的名称留在本地行副本
 * 保存/编译/删除只调管理器方法，管理器负责请求与刷新
 */
export function useNetworkManage({ getManager = () => window.PgrbRouteManager } = {}) {
  const manage = reactive({ ...EMPTY_MANAGE })
  let lastRevision = -1
  let unsubscribe = null

  function apply(snapshot) {
    const next = snapshot && snapshot.manage
    if (!next) return
    manage.visible = !!next.visible
    manage.level = next.level || 'county'
    // 行数据只在新一轮渲染后替换，避免输入中的名称被快照覆盖
    if (next.revision !== lastRevision) {
      lastRevision = next.revision
      manage.revision = next.revision
      manage.rows = (next.rows || []).map((row) => Object.assign({ busy: false }, row))
    }
  }

  function call(method, ...args) {
    const mgr = getManager()
    if (mgr && mgr.isInitialized && typeof mgr[method] === 'function') {
      return mgr[method](...args)
    }
    return undefined
  }

  function openManage() {
    call('openManageModal')
  }

  function closeManage() {
    call('closeManageModal')
  }

  function selectManageLevel(level) {
    if (level && manage.level !== level) call('setManageLevel', level)
  }

  function saveNetworkName(row) {
    if (!row) return
    call('saveNetworkName', row.id, row.name)
  }

  function recompileNetwork(row) {
    if (!row || row.busy) return
    row.busy = true
    Promise.resolve(call('recompileNetwork', row.id)).finally(() => {
      row.busy = false
    })
  }

  function removeNetwork(row) {
    if (!row) return
    call('deleteNetwork', row.id)
  }

  // 顶部入口：先收起管理弹窗，再打开新建子弹窗
  function openUploadModal(mode) {
    call('closeManageModal')
    call('openUploadModal', mode)
  }

  function openXzqModal() {
    call('closeManageModal')
    call('openXzqModal')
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
    manageUi: manage,
    manageLevels: MANAGE_LEVELS,
    attach,
    detach,
    openManage,
    closeManage,
    selectManageLevel,
    saveNetworkName,
    recompileNetwork,
    removeNetwork,
    openUploadModal,
    openXzqModal
  }
}
