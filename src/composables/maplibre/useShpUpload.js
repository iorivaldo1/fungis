import { reactive } from 'vue'

const EMPTY_UPLOAD = {
  visible: false,
  mode: 'folder',
  summary: { visible: false, color: '#38bdf8', text: '' },
  msg: { visible: false, color: '#38bdf8', text: '' },
  form: { id: '', name: '', encoding: 'GBK' },
  submitting: false,
  submitText: '上传并编译为 V3 路网'
}

/**
 * 上传 SHP 建网弹窗：模式切换、表单值、文件校验提示与进度文案都来自管理器快照
 * 原生 file input 的 ref 与清空时机归 ShpUploadModal（浏览器不允许程序化写入 selected file）
 */
export function useShpUpload({ getManager = () => window.PgrbRouteManager } = {}) {
  const upload = reactive({
    ...EMPTY_UPLOAD,
    summary: Object.assign({}, EMPTY_UPLOAD.summary),
    msg: Object.assign({}, EMPTY_UPLOAD.msg),
    form: Object.assign({}, EMPTY_UPLOAD.form)
  })
  let unsubscribe = null

  function apply(snapshot) {
    const next = snapshot && snapshot.upload
    if (!next) return
    upload.visible = !!next.visible
    upload.mode = next.mode === 'files' ? 'files' : 'folder'
    upload.summary = next.summary || { visible: false, color: '#38bdf8', text: '' }
    upload.msg = next.msg || { visible: false, color: '#38bdf8', text: '' }
    upload.form = next.form || { id: '', name: '', encoding: 'GBK' }
    upload.submitting = !!next.submitting
    upload.submitText = next.submitText || '上传并编译为 V3 路网'
  }

  function call(method, ...args) {
    const mgr = getManager()
    if (mgr && mgr.isInitialized && typeof mgr[method] === 'function') {
      return mgr[method](...args)
    }
    return undefined
  }

  // 顶部入口：先收起管理弹窗，再打开上传弹窗（原生 input 由组件在 visible 上升沿清空）
  function openShpUpload(mode = 'folder') {
    call('closeManageModal')
    call('openUploadModal', mode)
  }

  function closeShpUpload() {
    call('closeUploadModal')
  }

  function switchUploadMode(mode) {
    call('switchUploadMode', mode)
  }

  function onShpFilesChange(files, mode) {
    call('handleShpFilesChange', files || null, mode)
  }

  function setUploadForm(patch) {
    call('setUploadForm', patch)
  }

  function submitUploadShp() {
    call('submitUploadShp')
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
    uploadUi: upload,
    attach,
    detach,
    openShpUpload,
    closeShpUpload,
    switchUploadMode,
    onShpFilesChange,
    setUploadForm,
    submitUploadShp
  }
}
