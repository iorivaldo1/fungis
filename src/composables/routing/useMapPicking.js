import { markRaw } from 'vue'
import L from 'leaflet'

/**
 * 地图选点：起终点标注同步、单点拾取模式、连续多点拾取（1:N 终点 / N:1 起点）。
 *
 * 选点状态（pickingMode / isContinuousPicking / multiOrigPoints / multiDestPoints）
 * 仍由父页持有（模板与请求编排都要读），本 composable 只负责地图交互与标记同步，
 * 起终点标记与图标实例内部维护。
 */
export function useMapPicking({
  getMap,
  startLng,
  startLat,
  endLng,
  endLat,
  pickingMode,
  isContinuousPicking,
  multiDestPoints,
  multiOrigPoints,
  currentParadigm,
  ROUTE_PALETTE,
  isPointInCurrentBoundary,
  showBoundaryWarningPopup,
  clearMultiRoutes,
  showResultCard,
  resetRoute
}) {
  let startMarker = null
  let endMarker = null

  const iconStart = L.divIcon({
    className: 'pin-start',
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  })

  const iconEnd = L.divIcon({
    className: 'pin-end',
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  })

  function createPointIcon(label, color = '#38bdf8') {
    return L.divIcon({
      className: 'custom-multi-pin',
      html: `<div style="
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      background: ${color};
      border: 2px solid #ffffff;
      border-radius: 50%;
      color: #ffffff;
      font-size: 10.5px;
      font-weight: 800;
      box-shadow: 0 0 10px ${color}, 0 2px 5px rgba(0,0,0,0.6);
    ">${label}</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    })
  }

  function updateMarkers() {
    const map = getMap()
    if (!map) return
    const sLon = parseFloat(startLng.value)
    const sLat = parseFloat(startLat.value)
    const eLon = parseFloat(endLng.value)
    const eLat = parseFloat(endLat.value)

    if (!isNaN(sLon) && !isNaN(sLat)) {
      if (!isPointInCurrentBoundary(sLon, sLat)) {
        showBoundaryWarningPopup([sLat, sLon], '起点坐标超出路网边界范围')
        startLng.value = ''
        startLat.value = ''
        if (startMarker) { map.removeLayer(startMarker); startMarker = null }
      } else {
        if (startMarker) {
          startMarker.setLatLng([sLat, sLon])
          if (!map.hasLayer(startMarker)) startMarker.addTo(map)
        } else {
          startMarker = markRaw(L.marker([sLat, sLon], { icon: iconStart }).addTo(map))
        }
      }
    } else if (startMarker) {
      map.removeLayer(startMarker)
      startMarker = null
    }

    if (!isNaN(eLon) && !isNaN(eLat)) {
      if (!isPointInCurrentBoundary(eLon, eLat)) {
        showBoundaryWarningPopup([eLat, eLon], '终点坐标超出路网边界范围')
        endLng.value = ''
        endLat.value = ''
        if (endMarker) { map.removeLayer(endMarker); endMarker = null }
      } else {
        if (endMarker) {
          endMarker.setLatLng([eLat, eLon])
          if (!map.hasLayer(endMarker)) endMarker.addTo(map)
        } else {
          endMarker = markRaw(L.marker([eLat, eLon], { icon: iconEnd }).addTo(map))
        }
      }
    } else if (endMarker) {
      map.removeLayer(endMarker)
      endMarker = null
    }
  }

  function togglePickMode(mode) {
    if (pickingMode.value === mode) {
      resetPickingMode()
    } else {
      stopContinuousPicking()
      pickingMode.value = mode
    }
  }

  function resetPickingMode() {
    pickingMode.value = null
  }

  function switchParadigm(newParadigm) {
    if (currentParadigm.value === newParadigm) return
    currentParadigm.value = newParadigm
    resetRoute()
  }

  function toggleContinuousPicking(type) {
    if (isContinuousPicking.value === type) {
      stopContinuousPicking()
    } else {
      isContinuousPicking.value = type
      resetPickingMode()
    }
  }

  function stopContinuousPicking() {
    isContinuousPicking.value = false
  }

  function removeDestPoint(idx) {
    const target = multiDestPoints.value[idx]
    if (target && target.marker) {
      const map = getMap()
      if (map) map.removeLayer(target.marker)
    }
    multiDestPoints.value.splice(idx, 1)
    multiDestPoints.value.forEach((pt, i) => {
      pt.color = ROUTE_PALETTE[i % ROUTE_PALETTE.length]
      if (pt.marker) {
        pt.marker.setLatLng([pt.lat, pt.lng])
        pt.marker.setIcon(createPointIcon(`D${i + 1}`, pt.color))
        pt.marker.bindTooltip(`终点 D${i + 1}: [${pt.lng}, ${pt.lat}]`, { direction: 'top', offset: [0, -12] })
      }
    })
    clearMultiRoutes()
    showResultCard.value = false
  }

  function clearDestPoints() {
    const map = getMap()
    multiDestPoints.value.forEach(pt => {
      if (pt && pt.marker && map) map.removeLayer(pt.marker)
    })
    multiDestPoints.value = []
    clearMultiRoutes()
    showResultCard.value = false
  }

  function removeOrigPoint(idx) {
    const target = multiOrigPoints.value[idx]
    if (target && target.marker) {
      const map = getMap()
      if (map) map.removeLayer(target.marker)
    }
    multiOrigPoints.value.splice(idx, 1)
    multiOrigPoints.value.forEach((pt, i) => {
      pt.color = ROUTE_PALETTE[i % ROUTE_PALETTE.length]
      if (pt.marker) {
        pt.marker.setLatLng([pt.lat, pt.lng])
        pt.marker.setIcon(createPointIcon(`S${i + 1}`, pt.color))
        pt.marker.bindTooltip(`起点 S${i + 1}: [${pt.lng}, ${pt.lat}]`, { direction: 'top', offset: [0, -12] })
      }
    })
    clearMultiRoutes()
    showResultCard.value = false
  }

  function clearOrigPoints() {
    const map = getMap()
    multiOrigPoints.value.forEach(pt => {
      if (pt && pt.marker && map) map.removeLayer(pt.marker)
    })
    multiOrigPoints.value = []
    clearMultiRoutes()
    showResultCard.value = false
  }

  function handleMapClick(e) {
    const map = getMap()
    if (!map) return
    const lon = parseFloat(e.latlng.lng.toFixed(6))
    const lat = parseFloat(e.latlng.lat.toFixed(6))

    // 1. 连续选点模式
    if (isContinuousPicking.value) {
      if (!isPointInCurrentBoundary(lon, lat)) {
        showBoundaryWarningPopup(e.latlng, '不能超出边界范围选点')
        return
      }

      if (isContinuousPicking.value === 'dests') {
        const idx = multiDestPoints.value.length
        const color = ROUTE_PALETTE[idx % ROUTE_PALETTE.length]
        const marker = markRaw(L.marker([lat, lon], { icon: createPointIcon(`D${idx + 1}`, color) }).addTo(map))
        marker.bindTooltip(`终点 D${idx + 1}: [${lon}, ${lat}]`, { direction: 'top', offset: [0, -12] })
        multiDestPoints.value.push({ id: Date.now() + Math.random(), lng: lon, lat: lat, color, marker })
        clearMultiRoutes()
        showResultCard.value = false
      } else if (isContinuousPicking.value === 'origins') {
        const idx = multiOrigPoints.value.length
        const color = ROUTE_PALETTE[idx % ROUTE_PALETTE.length]
        const marker = markRaw(L.marker([lat, lon], { icon: createPointIcon(`S${idx + 1}`, color) }).addTo(map))
        marker.bindTooltip(`起点 S${idx + 1}: [${lon}, ${lat}]`, { direction: 'top', offset: [0, -12] })
        multiOrigPoints.value.push({ id: Date.now() + Math.random(), lng: lon, lat: lat, color, marker })
        clearMultiRoutes()
        showResultCard.value = false
      }
      return
    }

    // 2. 经典 1:1 单选模式
    if (!pickingMode.value) return

    if (!isPointInCurrentBoundary(lon, lat)) {
      const pointName = pickingMode.value === 'start' ? '起点' : '终点'
      showBoundaryWarningPopup(e.latlng, `不能超出边界范围设置${pointName}`)
      resetPickingMode()
      return
    }

    if (pickingMode.value === 'start') {
      startLng.value = lon
      startLat.value = lat
    } else if (pickingMode.value === 'end') {
      endLng.value = lon
      endLat.value = lat
    }

    updateMarkers()
    resetPickingMode()
  }

  return {
    updateMarkers,
    togglePickMode,
    resetPickingMode,
    switchParadigm,
    toggleContinuousPicking,
    stopContinuousPicking,
    removeDestPoint,
    clearDestPoints,
    removeOrigPoint,
    clearOrigPoints,
    handleMapClick
  }
}