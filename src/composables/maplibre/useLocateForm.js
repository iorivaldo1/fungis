import { computed, reactive } from 'vue'

/**
 * 多系坐标定位表单：坐标系 / 格式 / 分带号 / 度分秒输入都收敛成状态，
 * 表单行的显隐与标签文案由 computed 派生，不再用 jQuery 逐行 show/hide。
 */
export function useLocateForm({ onLocate } = {}) {
  const form = reactive({
    crs: 'WGS84',
    format: 'degree',
    zone: '34',
    x: '',
    y: '',
    dmsXdeg: '',
    dmsXmin: '',
    dmsXsec: '',
    dmsYdeg: '',
    dmsYmin: '',
    dmsYsec: ''
  })

  const isDms = computed(() => form.crs === 'WGS84' && form.format === 'dms')

  const view = computed(() => ({
    showFormat: form.crs === 'WGS84',
    showZone: form.crs === 'CGCS2000',
    showDecimal: !isDms.value,
    showDms: isDms.value,
    // 原实现在 WGS84 分支没有复位标签，从 CGCS2000 切回会残留 X/Y，这里一并修正
    labelX: form.crs === 'CGCS2000' ? 'X (东向):' : '经度:',
    labelY: form.crs === 'CGCS2000' ? 'Y (北向):' : '纬度:'
  }))

  function parseDMS(deg, min, sec) {
    const d = parseFloat(deg || 0)
    const m = Math.abs(parseFloat(min || 0))
    const s = Math.abs(parseFloat(sec || 0))
    const sign = (d < 0 || Object.is(d, -0)) ? -1 : 1
    return sign * (Math.abs(d) + m / 60 + s / 3600)
  }

  function doLocate() {
    const crs = form.crs
    let x, y

    if (isDms.value) {
      x = parseDMS(form.dmsXdeg, form.dmsXmin, form.dmsXsec)
      y = parseDMS(form.dmsYdeg, form.dmsYmin, form.dmsYsec)
    } else {
      x = parseFloat(form.x)
      y = parseFloat(form.y)
    }

    if (isNaN(x) || isNaN(y)) {
      alert('请输入有效的坐标数值')
      return
    }

    let lng, lat
    if (crs === 'WGS84') {
      lng = x
      lat = y
    } else if (crs === 'BD09') {
      if (typeof window.bd09ToWgs84 === 'function') {
        const w = window.bd09ToWgs84(x, y)
        lng = w[0]
        lat = w[1]
      }
    } else if (crs === 'CGCS2000') {
      const zone = parseInt(form.zone, 10)
      const centralMeridian = zone * 3
      const projStr = '+proj=tmerc +lat_0=0 +lon_0=' + centralMeridian
        + ' +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs'
      // 带号前缀的 X（如 34550531.46）只取 6 位东向值
      const actualX = x > 10000000 ? x % 1000000 : x
      try {
        const [wLng, wLat] = window.proj4(projStr, 'EPSG:4326', [actualX, y])
        lng = wLng
        lat = wLat
      } catch (err) {
        alert('CGCS2000 坐标转换失败，请检查输入数值')
        return
      }
    }

    if (typeof lng !== 'number' || typeof lat !== 'number' || isNaN(lng) || isNaN(lat)) {
      alert('计算所得经纬度超出全球范围')
      return
    }
    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      alert('计算所得经纬度超出全球范围')
      return
    }

    onLocate?.({ lng, lat, rawX: x, rawY: y, crs })
  }

  function clearForm() {
    form.x = ''
    form.y = ''
    form.dmsXdeg = ''
    form.dmsXmin = ''
    form.dmsXsec = ''
    form.dmsYdeg = ''
    form.dmsYmin = ''
    form.dmsYsec = ''
  }

  return { form, view, doLocate, clearForm }
}