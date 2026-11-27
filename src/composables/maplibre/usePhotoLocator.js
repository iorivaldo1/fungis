import { ref } from 'vue'

/**
 * 照片 EXIF GPS 空间定位
 *
 * 原实现：fungis_maplibre_tools.js 的 initPhotoUpload / handlePhotoFiles。
 * jQuery 只做了三件事：转发 input.click()、读 files 后清空 value、fadeIn/fadeOut 预览浮层。
 * 现改为：input 走模板 @change，预览浮层用 previewVisible 驱动 display（CSS 默认 display:none，
 * 不能直接 v-show，否则恢复成 '' 会被样式表压回 none）。
 */

const PHOTO_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>'

// EXIF 存的是 [度, 分, 秒] 三个有理数 + 半球标记
function toDecimal(arr, ref) {
  const d = arr[0].numerator / arr[0].denominator
  const m = arr[1].numerator / arr[1].denominator
  const s = arr[2].numerator / arr[2].denominator
  let dec = d + m / 60 + s / 3600
  if (ref === 'S' || ref === 'W') dec = -dec
  return dec
}

export function usePhotoLocator({ getMap, fileInput } = {}) {
  const previewVisible = ref(false)
  const preview = ref({ name: '', url: '', date: '', lng: '', lat: '' })

  const markers = []
  const objectUrls = []

  function openPicker() {
    if (fileInput && fileInput.value) fileInput.value.click()
  }

  function openPreview(record) {
    preview.value = {
      name: record.name,
      url: record.url,
      date: record.date,
      lng: record.lng.toFixed(6),
      lat: record.lat.toFixed(6)
    }
    previewVisible.value = true
  }

  function closePreview() {
    previewVisible.value = false
  }

  function addPhotoMarker(map, file, lat, lng, date, boundsPts) {
    const url = URL.createObjectURL(file)
    objectUrls.push(url)

    const el = document.createElement('div')
    el.className = 'mlgl-photo-marker'
    el.innerHTML = PHOTO_ICON

    const record = { name: file.name, url, date, lng, lat }

    // 点标记开预览；stopPropagation 避免顺带触发地图 click
    el.addEventListener('click', function (ev) {
      ev.stopPropagation()
      openPreview(record)
    })

    markers.push(new window.maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map))
    boundsPts.push([lng, lat])

    // 首张直接飞过去，多张则收拢到全部照片的范围
    if (boundsPts.length === 1) {
      map.flyTo({ center: [lng, lat], zoom: 15 })
    } else {
      map.fitBounds(window.turf.bbox(window.turf.multiPoint(boundsPts)), { padding: 80, maxZoom: 16 })
    }
  }

  function handleFiles(files) {
    const list = Array.from(files || []).filter((f) => f.type && f.type.startsWith('image/'))
    if (!list.length) return

    const map = getMap?.()
    if (!map || !window.maplibregl) return
    if (typeof window.EXIF === 'undefined' || !window.turf) {
      alert('EXIF 解析库未就绪，请刷新页面后重试')
      return
    }

    const boundsPts = []
    list.forEach((file) => {
      // getData 是回调式的，多张照片的落点顺序取决于解码完成顺序，fold 时以 boundsPts 会聚
      window.EXIF.getData(file, function () {
        const latArr = window.EXIF.getTag(this, 'GPSLatitude')
        const latRef = window.EXIF.getTag(this, 'GPSLatitudeRef')
        const lngArr = window.EXIF.getTag(this, 'GPSLongitude')
        const lngRef = window.EXIF.getTag(this, 'GPSLongitudeRef')
        if (!latArr || !lngArr) return

        const date = window.EXIF.getTag(this, 'DateTimeOriginal') || '未知拍摄时间'
        addPhotoMarker(map, file, toDecimal(latArr, latRef), toDecimal(lngArr, lngRef), date, boundsPts)
      })
    })
  }

  // 读完即刻清空 value，保证同一张照片能被重复选择
  function onFileChange(e) {
    const el = e.target
    if (el.files && el.files.length) handleFiles(el.files)
    el.value = ''
  }

  function dispose() {
    markers.forEach((m) => {
      try { m.remove() } catch (e) { }
    })
    markers.length = 0
    objectUrls.forEach((u) => {
      try { URL.revokeObjectURL(u) } catch (e) { }
    })
    objectUrls.length = 0
    previewVisible.value = false
  }

  return { previewVisible, preview, openPicker, onFileChange, closePreview, dispose }
}