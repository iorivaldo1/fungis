import { ref } from 'vue'
import L from 'leaflet'

/**
 * 地图相机与图层容器。
 * 统一管理缩放徽章、视野飞行、路线视野适配与自定义 pane 创建。
 * 通过 getMap() 取实例，避免与父页 onMounted 中的地图初始化时序耦合。
 *
 * @param {Object}   options
 * @param {Function} options.getMap      返回 Leaflet 地图实例（可能为 null）
 * @param {Object}   options.routeDataRef 当前路线数据 ref（{ coordinates } 结构）
 */
export function useMapCamera({ getMap, routeDataRef }) {
  const zoomValue = ref('--')

  function updateZoomDisplay() {
    const map = getMap()
    if (!map) return
    const z = map.getZoom()
    zoomValue.value = Number.isInteger(z) ? z : z.toFixed(1)
  }

  // 地图分层管理 (Panes) 确保渲染物理层级稳定
  function ensureMapPanes() {
    const map = getMap()
    if (!map) return
    if (!map.getPane('routePane')) {
      const routePane = map.createPane('routePane')
      routePane.style.zIndex = '450'
    }
    if (!map.getPane('navHighlightPane')) {
      const navPane = map.createPane('navHighlightPane')
      navPane.style.zIndex = '550'
      navPane.style.pointerEvents = 'none'
    }
    if (!map.getPane('pinShaderPane')) {
      const pinPane = map.createPane('pinShaderPane')
      pinPane.style.zIndex = '580'
      pinPane.style.pointerEvents = 'none'
    }
  }

  function flyMapToBounds(bounds, options = { padding: [50, 50], duration: 0.8, maxZoom: 17 }) {
    return new Promise((resolve) => {
      const map = getMap()
      if (!map || !bounds || (typeof bounds.isValid === 'function' && !bounds.isValid())) {
        resolve()
        return
      }
      let resolved = false
      const onMoveEnd = () => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }
      map.once('moveend', onMoveEnd)
      map.fitBounds(bounds, {
        padding: options.padding || [50, 50],
        maxZoom: options.maxZoom !== undefined ? options.maxZoom : 17,
        animate: true,
        duration: options.duration || 0.8
      })
      setTimeout(() => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }, (options.duration || 0.8) * 1000 + 100)
    })
  }

  function flyMapToCenter(lat, lng, zoom = 15, duration = 0.8) {
    return new Promise((resolve) => {
      const map = getMap()
      if (!map || lat == null || lng == null) {
        resolve()
        return
      }
      let resolved = false
      const onMoveEnd = () => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }
      map.once('moveend', onMoveEnd)
      map.setView([lat, lng], zoom, { animate: true, duration: duration })
      setTimeout(() => {
        if (!resolved) {
          resolved = true
          map.off('moveend', onMoveEnd)
          resolve()
        }
      }, duration * 1000 + 100)
    })
  }

  function fitCurrentRouteBounds() {
    const map = getMap()
    const routeData = routeDataRef ? routeDataRef.value : null
    if (routeData && routeData.coordinates && routeData.coordinates.length > 0 && map) {
      const latlngs = routeData.coordinates.map(c => [c[1], c[0]])
      map.fitBounds(L.latLngBounds(latlngs), { padding: [80, 80] })
    }
  }

  return {
    zoomValue,
    updateZoomDisplay,
    ensureMapPanes,
    flyMapToBounds,
    flyMapToCenter,
    fitCurrentRouteBounds
  }
}