import { ref } from 'vue'

/**
 * 矢量文件上传（选择文件 / 选择文件夹 / 拖拽）
 *
 * 原实现：fungis_maplibre_tools.js 的 initShpPanel / initJsonPanel 用 jQuery 绑
 * click / change / dragover，再由 handleShpUpload / handleJsonUpload 解析。
 * 现在 DOM 事件交给模板，本模块只负责「FileList → GeoJSON」这一段，
 * 解析结果通过 onLoaded(geojson, name) 交给 useVectorLayers 入库。
 */

function readAsArrayBuffer(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null)
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.readAsArrayBuffer(file)
  })
}

function readAsText(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null)
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.readAsText(file)
  })
}

async function loadShp(files, emit) {
  const zipFile = files.find((f) => f.name.toLowerCase().endsWith('.zip'))

  if (zipFile) {
    if (typeof window.shp !== 'function') {
      alert('SHP 解析库未就绪，请刷新页面重试')
      return
    }
    try {
      const geojson = await window.shp(await readAsArrayBuffer(zipFile))
      if (Array.isArray(geojson)) {
        geojson.forEach((gj, idx) => emit(gj, zipFile.name + ' [' + (idx + 1) + ']'))
      } else {
        emit(geojson, zipFile.name)
      }
    } catch (err) {
      alert('SHP ZIP 文件解析失败: ' + err.message)
    }
    return
  }

  // 查找 .shp 与配套的 .dbf / .prj
  const shpFile = files.find((f) => f.name.toLowerCase().endsWith('.shp'))
  if (!shpFile) {
    alert('未检测到 .shp 或 .zip 压缩包文件')
    return
  }

  const dbfFile = files.find((f) => f.name.toLowerCase().endsWith('.dbf'))
  const prjFile = files.find((f) => f.name.toLowerCase().endsWith('.prj'))

  try {
    const [shpBuf, dbfBuf, prjText] = await Promise.all([
      readAsArrayBuffer(shpFile),
      readAsArrayBuffer(dbfFile),
      readAsText(prjFile)
    ])
    const parsedShp = window.shp.parseShp(shpBuf, prjText)
    const parsedDbf = dbfBuf ? window.shp.parseDbf(dbfBuf) : []
    emit(window.shp.combine([parsedShp, parsedDbf]), shpFile.name)
  } catch (err) {
    alert('Shapefile 解析失败: ' + err.message)
  }
}

async function loadJson(files, emit) {
  const candidates = files.filter((f) => /\.(json|geojson|topojson)$/i.test(f.name))
  for (const file of candidates) {
    try {
      emit(JSON.parse(await readAsText(file)), file.name)
    } catch (err) {
      alert(file.name + ' JSON 解析失败: ' + err.message)
    }
  }
}

export function useLayerUpload({ kind, fileInput, folderInput, onLoaded } = {}) {
  const dragging = ref(false)

  function triggerFile() {
    if (fileInput && fileInput.value) fileInput.value.click()
  }

  function triggerFolder() {
    if (folderInput && folderInput.value) folderInput.value.click()
  }

  async function handleFiles(files) {
    const list = Array.from(files || [])
    if (!list.length) return
    const emit = (geojson, name) => onLoaded?.(geojson, name)
    if (kind === 'shp') {
      await loadShp(list, emit)
    } else {
      await loadJson(list, emit)
    }
  }

  // 选完立刻清空 value，否则再次选同一文件不触发 change
  function onFileChange(e) {
    const el = e.target
    handleFiles(el.files)
    el.value = ''
  }

  function onDragOver() {
    dragging.value = true
  }

  function onDragLeave() {
    dragging.value = false
  }

  function onDrop(e) {
    dragging.value = false
    handleFiles(e.dataTransfer ? e.dataTransfer.files : null)
  }

  return { dragging, triggerFile, triggerFolder, onFileChange, onDragOver, onDragLeave, onDrop }
}