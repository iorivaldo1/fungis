import { ref } from 'vue'

/**
 * 浏览器实时定位：按钮的 active 态改为状态驱动，marker 由本模块持有，
 * 页面卸载时 dispose() 摘掉，避免路由往返后残留一个指向旧地图的 marker。
 */
export function useCurrentLocation({ getMap } = {}) {
  const locating = ref(false)
  let marker = null

  function locate() {
    if (!navigator.geolocation) {
      alert('您的浏览器不支持 Geolocation 地理定位功能')
      return
    }
    const map = getMap?.()
    const maplibregl = window.maplibregl
    if (!map || !maplibregl) return

    locating.value = true
    navigator.geolocation.getCurrentPosition((position) => {
      locating.value = false
      const lng = position.coords.longitude
      const lat = position.coords.latitude

      if (!marker) {
        const el = document.createElement('div')
        el.className = 'mlgl-user-location-marker'
        el.innerHTML = '<div class="mlgl-user-location-pulse"></div><div class="mlgl-user-location-dot"></div>'
        marker = new maplibregl.Marker({ element: el })
          .setLngLat([lng, lat])
          .addTo(map)
      } else {
        marker.setLngLat([lng, lat])
      }

      map.flyTo({ center: [lng, lat], zoom: 16, speed: 1.4 })
    }, (err) => {
      locating.value = false
      alert('获取当前设备位置失败: ' + err.message)
    }, {
      enableHighAccuracy: true,
      timeout: 8000
    })
  }

  function dispose() {
    if (marker) {
      marker.remove()
      marker = null
    }
  }

  return { locating, locate, dispose }
}