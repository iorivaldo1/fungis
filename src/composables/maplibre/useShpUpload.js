import { reactive, ref } from 'vue'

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
 * 原生 file input 只在打开弹窗时清空（浏览器不允许程序化写入 selected file）
 */
export function useShpUpload({ getManager = () => window.PgrbRouteManager } = {}) {
  const upload = reactive({
    ...EMPTY_UPLOAD,
    summary: Object.assign({}, EMPTY_UPLOAD.summary),
    msg: Object.assign({}, EMPTY_UPLOAD.msg),
    form: Object.assign({}, EMPTY_UPLOAD.form)
  })
  const folderInput = ref(null)
  const filesInput = ref(null)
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

  function clearNativeInputs() {
    if (folderInput.value) folderInput.value.value = ''
    if (filesInput.value) filesInput.value.value = ''
  }

  // 顶部入口：先收起管理弹窗，再打开上传弹窗并清掉上一次选择的文件
  function openShpUpload(mode = 'folder') {
    call('closeManageModal')
    call('openUploadModal', mode)
    clearNativeInputs()
  }

  function closeShpUpload() {
    call('closeUploadModal')
  }

  function switchUploadMode(mode) {
    call('switchUploadMode', mode)
  }

  function onShpFilesChange(event, mode) {
    call('handleShpFilesChange', event && event.target ? event.target.files : null, mode)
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
    folderInput,
    filesInput,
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
