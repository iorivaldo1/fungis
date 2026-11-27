import { reactive } from 'vue'
import { wgs84ToGcj02, gcj02ToBd09, bd09mcToLngLat } from '@/utils/baiduUtils'

/**
 * 百度坐标偏差对比模式（原 views/Baidu/CoordCal.vue 的脚本部分）
 *
 * 逻辑没有改：输入 WGS84 → GCJ02 → BD09 → BD09MC（正球体投影后再反算），
 * 三个点各画「一个圆 + 空图标 marker + 文字标注」，靠圆的大小直观看出偏移量。
 *
 * 与旧页的差别只有生命周期：
 * - 地图实例不再自己 new，由 useMapAdapter 的 baidu 引擎托管（两模式共享一份 BMap）；
 * - activate() 装回记录点与 zoomend 监听，deactivate() 整组摘掉；
 *   记录点留在内存里，切回来还在（等价旧 TabShell keep-alive 的观感）。
 */

const BD09MC_R = 6370996.81
const EMPTY_ICON =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='

export const COORD_DEFAULT_VIEW = { center: [104, 30.7], zoom: 8 }

const MAP_STYLE = {
  styleJson: [{ featureType: 'poi', elementType: 'all', stylers: { visibility: 'off' } }]
}

// BD-09 经纬度 → BD09MC（正球体投影，旧页用于复现「正球体」这一路偏差）
const bd09ToBd09mcSphere = (lng, lat) => {
  const x = (lng * Math.PI) / 180.0 * BD09MC_R
  const latClamped = Math.max(-85.05112878, Math.min(85.05112878, lat))
  const y = Math.log(Math.tan(Math.PI / 4.0 + (latClamped * Math.PI) / 360.0)) * BD09MC_R
  return { x, y }
}

const wgs84ToBd09mcSphere = (lng, lat) => {
  const gcj = wgs84ToGcj02(lng, lat)
  const bd = gcj02ToBd09(gcj[0], gcj[1])
  return bd09ToBd09mcSphere(bd[0], bd[1])
}

/**
 * @param {Object} options
 * @param {Object} options.map   useMapAdapter 的 wrap 代理（addOverlay / addEventListener 会被托管）
 * @param {Object} options.BMap  百度地图命名空间（脚本异步加载，由页面注入）
 */
export function createCoordMode({ map, BMap }) {
  const state = reactive({
    lng: 103.00776047764998,
    lat: 29.98998525259998,
    resultHtml: ''
  })

  /** 记录点是纯数据，切走时连 overlay 一起拆掉，切回来再按数据重建 */
  const records = []
  let view = null
  let active = false

  const radius = () => {
    const zoom = map && typeof map.getZoom === 'function' ? map.getZoom() : 8
    const metersPerPixel = Math.pow(2, 18 - zoom) * 0.6
    return metersPerPixel * 8
  }

  const onZoomEnd = () => {
    const next = radius()
    records.forEach((record) => {
      ;(record.overlays || []).forEach((item) => item.circle.setRadius(next))
    })
  }

  const createItem = (point, { stroke, fill, label, offset, style }) => {
    const circle = new BMap.Circle(point, radius(), {
      strokeColor: stroke,
      strokeWeight: 1,
      fillColor: fill,
      fillOpacity: 0.8
    })
    const labelOverlay = new BMap.Label(label, { offset: new BMap.Size(offset[0], offset[1]) })
    labelOverlay.setStyle({
      border: 'none',
      borderRadius: '3px',
      fontSize: '11px',
      padding: '2px 6px',
      ...style
    })
    const marker = new BMap.Marker(point, {
      icon: new BMap.Icon(EMPTY_ICON, new BMap.Size(1, 1))
    })
    marker.setLabel(labelOverlay)
    return { point, circle, marker }
  }

  /**
   * 按数据重建一组 overlay 并落图。
   * BMap 的 overlay 被 removeOverlay() 后内部状态就废了，同一对象不能再 add 回去，
   * 所以每次激活都重建，而不是把旧实例攒着反复装。
   */
  const mountRecord = (record) => {
    record.overlays = record.specs.map((spec) => {
      const point = new BMap.Point(spec.lng, spec.lat)
      const item = createItem(point, spec)
      item.circle.addEventListener('rightclick', () => removeEntry(record))
      item.marker.addEventListener('rightclick', () => removeEntry(record))
      return item
    })
    record.overlays.forEach((item) => {
      map.addOverlay(item.circle)
      map.addOverlay(item.marker)
    })
  }

  const unmountRecord = (record) => {
    ;(record.overlays || []).forEach((item) => {
      map.removeOverlay(item.circle)
      map.removeOverlay(item.marker)
    })
    record.overlays = null
  }

  const removeEntry = (record) => {
    unmountRecord(record)
    const idx = records.indexOf(record)
    if (idx > -1) records.splice(idx, 1)
  }

  const addPoint = () => {
    const lng = Number(state.lng)
    const lat = Number(state.lat)
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      window.alert('请输入有效的经纬度数值')
      return
    }

    const gcj = wgs84ToGcj02(lng, lat)
    const bd09 = gcj02ToBd09(gcj[0], gcj[1])
    const mc = wgs84ToBd09mcSphere(lng, lat)
    const mcBack = bd09mcToLngLat(mc.x, mc.y)

    state.resultHtml =
      '<span class="red">● 原始(WGS84)</span><br>' +
      '<span class="green">● 转换(BD-09)</span><br>' +
      '<span class="blue">● 正球体(BD-09MC)</span>'

    const specs = [
      {
        lng,
        lat,
        stroke: '#ff3333',
        fill: '#ff3333',
        label: 'WGS84',
        offset: [10, -10],
        style: { backgroundColor: 'rgba(255,200,200,0.9)', color: '#cc0000' }
      },
      {
        lng: bd09[0],
        lat: bd09[1],
        stroke: '#00aa00',
        fill: '#00cc00',
        label: 'BD-09',
        offset: [10, -10],
        style: { backgroundColor: 'rgba(200,255,200,0.9)', color: '#006600' }
      },
      {
        lng: mcBack.lng,
        lat: mcBack.lat,
        stroke: '#0055ff',
        fill: '#0077ff',
        label: '正球体',
        offset: [10, 8],
        style: { backgroundColor: 'rgba(200,220,255,0.9)', color: '#003399' }
      }
    ]

    const record = { specs, overlays: null }
    records.push(record)
    if (active) mountRecord(record)

    map.setViewport(
      specs.map((spec) => new BMap.Point(spec.lng, spec.lat)),
      { margins: [50, 50, 50, 50] }
    )
  }

  const activate = () => {
    if (active) return
    active = true
    if (typeof map.setMapStyleV2 === 'function') map.setMapStyleV2(MAP_STYLE)
    const target = view || COORD_DEFAULT_VIEW
    map.centerAndZoom(new BMap.Point(target.center[0], target.center[1]), target.zoom)
    records.forEach(mountRecord)
    map.addEventListener('zoomend', onZoomEnd)
  }

  const deactivate = () => {
    if (!active) return
    active = false
    map.removeEventListener('zoomend', onZoomEnd)
    const center = map.getCenter()
    if (center) view = { center: [center.lng, center.lat], zoom: map.getZoom() }
    records.forEach(unmountRecord)
  }

  const dispose = () => {
    deactivate()
    records.length = 0
  }

  return { state, addPoint, activate, deactivate, dispose }
}