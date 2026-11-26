import L from 'leaflet'

/**
 * 边界守卫：GeoJSON 射线法点在面内判定、当前路网边界（含 bbox 兜底）判定，
 * 以及越界点的地图气泡提示。
 *
 * 路网边界对象由 useRoadNetworkData 维护，这里只通过 getter 读取，保持无耦合。
 */
export function useBoundaryGuard({ getMap, getNetworkBoundary, getNetworkMeta }) {
  function isPointInGeoJSONPolygon(pt, ring) {
    const x = pt[0], y = pt[1]
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1]
      const xj = ring[j][0], yj = ring[j][1]
      const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)
      if (intersect) inside = !inside
    }
    return inside
  }

  function isPointInGeoJSONBoundary(lng, lat, geojson) {
    if (!geojson) return true
    const geom = geojson.type === 'Feature' ? geojson.geometry : (geojson.type === 'FeatureCollection' ? (geojson.features[0] && geojson.features[0].geometry) : geojson)
    if (!geom) return true

    const pt = [lng, lat]
    if (geom.type === 'Polygon') {
      if (!geom.coordinates || geom.coordinates.length === 0) return true
      if (!isPointInGeoJSONPolygon(pt, geom.coordinates[0])) return false
      for (let i = 1; i < geom.coordinates.length; i++) {
        if (isPointInGeoJSONPolygon(pt, geom.coordinates[i])) return false
      }
      return true
    } else if (geom.type === 'MultiPolygon') {
      if (!geom.coordinates || geom.coordinates.length === 0) return true
      for (const poly of geom.coordinates) {
        if (poly && poly.length > 0 && isPointInGeoJSONPolygon(pt, poly[0])) {
          let inHole = false
          for (let i = 1; i < poly.length; i++) {
            if (isPointInGeoJSONPolygon(pt, poly[i])) {
              inHole = true
              break
            }
          }
          if (!inHole) return true
        }
      }
      return false
    }
    return true
  }

  function isPointInCurrentBoundary(lng, lat) {
    const boundary = getNetworkBoundary()
    const meta = getNetworkMeta()
    if (boundary && typeof boundary.contains === 'function') {
      return boundary.contains(lng, lat)
    }
    if (meta && meta.bbox) {
      const b = meta.bbox
      return (lng >= b.minLng && lng <= b.maxLng && lat >= b.minLat && lat <= b.maxLat)
    }
    return true
  }

  function showBoundaryWarningPopup(latlng, message) {
    const map = getMap()
    if (!map) return
    const popup = L.popup({
      closeButton: false,
      autoClose: true,
      closeOnClick: true,
      className: 'boundary-warning-popup',
      offset: [0, -8]
    })
      .setLatLng(latlng)
      .setContent(`<div style="display:flex; align-items:center; gap:8px; color:#fecdd3; font-weight:600; font-size:12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; white-space: nowrap;">
      <span style="display:inline-flex; align-items:center; justify-content:center; width:20px; height:20px; border-radius:50%; background:rgba(239,68,68,0.25); color:#f87171; flex-shrink:0;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
      </span>
      <span>${message}</span>
    </div>`)
      .openOn(map)

    setTimeout(() => {
      if (map && map.hasLayer(popup)) {
        map.closePopup(popup)
      }
    }, 2500)
  }

  return { isPointInGeoJSONPolygon, isPointInGeoJSONBoundary, isPointInCurrentBoundary, showBoundaryWarningPopup }
}