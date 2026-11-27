import { ref } from 'vue'

/**
 * 定位结果台账：记录只存纯数据放入响应式数组，Marker 单独存在非响应式 Map 里。
 * 一是避免 maplibre 实例被 Vue 深代理，二是显隐/删除要精确控制每个 marker 的挂摘。
 */
export function useLocationTable({ getMap } = {}) {
  const records = ref([])
  const markers = new Map()
  let idCounter = 1

  function createMarker(record) {
    const map = getMap?.()
    const maplibregl = window.maplibregl
    if (!map || !maplibregl) return null
    const el = document.createElement('div')
    el.className = 'mlgl-locate-marker'
    el.innerHTML = '<div class="mlgl-locate-dot"></div><div class="mlgl-locate-label">'
      + '<span style="color:#38bdf8;font-weight:bold;">ID: ' + record.id + '</span> ('
      + record.rawX.toFixed(2) + ', ' + record.rawY.toFixed(2) + ')</div>'
    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([record.lng, record.lat])
      .addTo(map)
    markers.set(record.id, marker)
    return marker
  }

  // 登记一条定位结果：建 marker → 飞行到点 → 入表
  function add({ lng, lat, rawX, rawY, crs }) {
    const record = { id: idCounter++, lng, lat, rawX, rawY, crs, visible: true }
    createMarker(record)
    records.value.push(record)
    const map = getMap?.()
    if (map) map.flyTo({ center: [lng, lat], zoom: 15 })
    return record.id
  }

  // 显隐：marker 若因地图未就绪没建成功，切换时补建
  function toggleVisible(record) {
    record.visible = !record.visible
    if (record.visible) {
      let marker = markers.get(record.id)
      if (!marker) marker = createMarker(record)
      if (marker && getMap?.()) marker.addTo(getMap())
    } else {
      const marker = markers.get(record.id)
      if (marker) marker.remove()
    }
  }

  function focus(record) {
    const map = getMap?.()
    if (map) map.flyTo({ center: [record.lng, record.lat], zoom: 15 })
  }

  function remove(record) {
    const marker = markers.get(record.id)
    if (marker) {
      marker.remove()
      markers.delete(record.id)
    }
    records.value = records.value.filter((item) => item.id !== record.id)
  }

  function clearAll() {
    markers.forEach((marker) => marker.remove())
    markers.clear()
    records.value = []
  }

  return { records, add, toggleVisible, focus, remove, clearAll }
}