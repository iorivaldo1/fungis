import { markRaw, watch } from 'vue'
import L from 'leaflet'
import { portalFeatureFlags, getPinShaderStyle } from '@/utils/mapConfig.js'
import { createLeafletPin3DShaderLayer } from '@/utils/leafletPin3DShaderLayer.js'

/**
 * 地图选点：起终点与多点 3D 立体模型 WebGL Shader 渲染、拖拽热区同步、悬浮编号标签、
 * 单点拾取模式与连续多点拾取（1:N 终点 / N:1 起点）。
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
  let pin3DShaderLayer = null

  // 同步远程配置（若服务端 /config/map_config.json 已配置默认 3D 模型风格）
  getPinShaderStyle().then((style) => {
    if (pin3DShaderLayer && style) {
      pin3DShaderLayer.setModelMode(style)
    }
  }).catch(() => {})

  // 响应式联动后台管理页切换的起终点 3D 模型 Shader 风格
  watch(() => portalFeatureFlags.pinShaderStyle, (nextStyle) => {
    if (pin3DShaderLayer && nextStyle) {
      pin3DShaderLayer.setModelMode(nextStyle)
    }
  })

  // 透明 3D 模型交互拖拽热区（锚点精准对齐地面落点，上方覆盖 3D 模型实体高度）
  const iconStart = L.divIcon({
    className: 'pin-3d-hit-target pin-start-hit',
    html: '<span class="pin-3d-hit-area" title="拖动调整起点位置"></span>',
    iconSize: [34, 48],
    iconAnchor: [17, 42]
  })

  const iconEnd = L.divIcon({
    className: 'pin-3d-hit-target pin-end-hit',
    html: '<span class="pin-3d-hit-area" title="拖动调整终点位置"></span>',
    iconSize: [34, 48],
    iconAnchor: [17, 42]
  })

  // 多点标记透明交互热区 + 悬浮于 3D 模型顶端上方的编号标签（D1 / S1 等）
  function createPointIcon(label, color = '#38bdf8') {
    return L.divIcon({
      className: 'pin-3d-multi-hit',
      html: `<div class="pin-3d-multi-wrap">
        <span class="pin-3d-floating-label" style="--pin-accent: ${color};">${label}</span>
      </div>`,
      iconSize: [32, 46],
      iconAnchor: [16, 40]
    })
  }

  function ensurePin3DShaderLayer(map) {
    if (!map) return null
    if (!pin3DShaderLayer) {
      pin3DShaderLayer = markRaw(createLeafletPin3DShaderLayer([], {
        pane: 'pinShaderPane',
        baseScalePx: 14.5,
        modelMode: portalFeatureFlags.pinShaderStyle || 'crystal_beacon'
      }))
    } else {
      pin3DShaderLayer.setModelMode(portalFeatureFlags.pinShaderStyle || 'crystal_beacon')
    }
    if (!map.hasLayer(pin3DShaderLayer)) {
      pin3DShaderLayer.addTo(map)
    }
    return pin3DShaderLayer
  }

  function syncPin3DShaderLayer() {
    const map = getMap()
    if (!map) return
    const items = []

    const sLon = parseFloat(startLng.value)
    const sLat = parseFloat(startLat.value)
    if (!isNaN(sLon) && !isNaN(sLat)) {
      items.push({
        id: 'start',
        type: 'start',
        lat: sLat,
        lng: sLon,
        color: '#10b981',
        scale: 1.08,
        phase: 0.0
      })
    }

    const eLon = parseFloat(endLng.value)
    const eLat = parseFloat(endLat.value)
    if (!isNaN(eLon) && !isNaN(eLat)) {
      items.push({
        id: 'end',
        type: 'end',
        lat: eLat,
        lng: eLon,
        color: '#ef4444',
        scale: 1.08,
        phase: 1.55
      })
    }

    if (Array.isArray(multiDestPoints.value)) {
      multiDestPoints.value.forEach((pt, idx) => {
        if (pt && !isNaN(pt.lat) && !isNaN(pt.lng)) {
          items.push({
            id: `dest_${idx + 1}`,
            type: 'dest',
            lat: pt.lat,
            lng: pt.lng,
            color: pt.color || ROUTE_PALETTE[idx % ROUTE_PALETTE.length],
            scale: 0.88,
            phase: 0.9 + idx * 0.75
          })
        }
      })
    }

    if (Array.isArray(multiOrigPoints.value)) {
      multiOrigPoints.value.forEach((pt, idx) => {
        if (pt && !isNaN(pt.lat) && !isNaN(pt.lng)) {
          items.push({
            id: `orig_${idx + 1}`,
            type: 'orig',
            lat: pt.lat,
            lng: pt.lng,
            color: pt.color || ROUTE_PALETTE[idx % ROUTE_PALETTE.length],
            scale: 0.88,
            phase: 0.9 + idx * 0.75
          })
        }
      })
    }

    if (items.length === 0) {
      if (pin3DShaderLayer) {
        pin3DShaderLayer.clear()
      }
      return
    }

    const layer = ensurePin3DShaderLayer(map)
    if (layer) {
      layer.setPins(items)
    }
  }

  function bindDraggablePinEvents(marker, role) {
    let lastValidLatLng = marker.getLatLng()

    marker.on('dragstart', () => {
      lastValidLatLng = marker.getLatLng()
    })

    marker.on('drag', (e) => {
      const ll = e.target.getLatLng()
      const lon = parseFloat(ll.lng.toFixed(6))
      const lat = parseFloat(ll.lat.toFixed(6))
      if (role === 'start') {
        startLng.value = lon
        startLat.value = lat
      } else {
        endLng.value = lon
        endLat.value = lat
      }
      syncPin3DShaderLayer()
    })

    marker.on('dragend', (e) => {
      const ll = e.target.getLatLng()
      const lon = parseFloat(ll.lng.toFixed(6))
      const lat = parseFloat(ll.lat.toFixed(6))
      if (!isPointInCurrentBoundary(lon, lat)) {
        const label = role === 'start' ? '起点' : '终点'
        showBoundaryWarningPopup(ll, `${label}拖拽位置超出路网边界范围`)
        marker.setLatLng(lastValidLatLng)
        const revertLon = parseFloat(lastValidLatLng.lng.toFixed(6))
        const revertLat = parseFloat(lastValidLatLng.lat.toFixed(6))
        if (role === 'start') {
          startLng.value = revertLon
          startLat.value = revertLat
        } else {
          endLng.value = revertLon
          endLat.value = revertLat
        }
      } else {
        lastValidLatLng = ll
        if (role === 'start') {
          startLng.value = lon
          startLat.value = lat
        } else {
          endLng.value = lon
          endLat.value = lat
        }
      }
      syncPin3DShaderLayer()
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
          startMarker = markRaw(L.marker([sLat, sLon], { icon: iconStart, draggable: true }).addTo(map))
          startMarker.bindTooltip('起点（支持拖拽调整）', { direction: 'top', offset: [0, -40] })
          bindDraggablePinEvents(startMarker, 'start')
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
          endMarker = markRaw(L.marker([eLat, eLon], { icon: iconEnd, draggable: true }).addTo(map))
          endMarker.bindTooltip('终点（支持拖拽调整）', { direction: 'top', offset: [0, -40] })
          bindDraggablePinEvents(endMarker, 'end')
        }
      }
    } else if (endMarker) {
      map.removeLayer(endMarker)
      endMarker = null
    }

    syncPin3DShaderLayer()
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
        pt.marker.bindTooltip(`终点 D${i + 1}: [${pt.lng}, ${pt.lat}]`, { direction: 'top', offset: [0, -38] })
      }
    })
    clearMultiRoutes()
    showResultCard.value = false
    syncPin3DShaderLayer()
  }

  function clearDestPoints() {
    const map = getMap()
    multiDestPoints.value.forEach(pt => {
      if (pt && pt.marker && map) map.removeLayer(pt.marker)
    })
    multiDestPoints.value = []
    clearMultiRoutes()
    showResultCard.value = false
    syncPin3DShaderLayer()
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
        pt.marker.bindTooltip(`起点 S${i + 1}: [${pt.lng}, ${pt.lat}]`, { direction: 'top', offset: [0, -38] })
      }
    })
    clearMultiRoutes()
    showResultCard.value = false
    syncPin3DShaderLayer()
  }

  function clearOrigPoints() {
    const map = getMap()
    multiOrigPoints.value.forEach(pt => {
      if (pt && pt.marker && map) map.removeLayer(pt.marker)
    })
    multiOrigPoints.value = []
    clearMultiRoutes()
    showResultCard.value = false
    syncPin3DShaderLayer()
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
        marker.bindTooltip(`终点 D${idx + 1}: [${lon}, ${lat}]`, { direction: 'top', offset: [0, -38] })
        multiDestPoints.value.push({ id: Date.now() + Math.random(), lng: lon, lat: lat, color, marker })
        clearMultiRoutes()
        showResultCard.value = false
        syncPin3DShaderLayer()
      } else if (isContinuousPicking.value === 'origins') {
        const idx = multiOrigPoints.value.length
        const color = ROUTE_PALETTE[idx % ROUTE_PALETTE.length]
        const marker = markRaw(L.marker([lat, lon], { icon: createPointIcon(`S${idx + 1}`, color) }).addTo(map))
        marker.bindTooltip(`起点 S${idx + 1}: [${lon}, ${lat}]`, { direction: 'top', offset: [0, -38] })
        multiOrigPoints.value.push({ id: Date.now() + Math.random(), lng: lon, lat: lat, color, marker })
        clearMultiRoutes()
        showResultCard.value = false
        syncPin3DShaderLayer()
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