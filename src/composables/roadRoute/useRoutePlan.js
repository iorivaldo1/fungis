import { ref } from 'vue'
import L from 'leaflet'
import { routeApiBase } from './api.js'
import { safeParseJson } from '@/utils/request.js'

/**
 * 路径规划域（第三阶段拆分：RoadRouteCalc 第二刀）。
 *
 * 负责：起终点状态与地图选点、起终 pin、路径图层（发光/核心/吸附虚线/示向箭头）、
 * planRoute 请求与结果卡状态。地图实例经 getMap() 注入，当前路网经 getNetworkId() 注入。
 */
export function useRoutePlan({ getMap, getNetworkId } = {}) {
  const startLng = ref('')
  const startLat = ref('')
  const endLng = ref('')
  const endLat = ref('')

  const chkDirected = ref(true)
  const pickingMode = ref(null) // 'start' | 'end' | null
  const isPlanning = ref(false)

  const showResultCard = ref(false)
  const resStatus = ref('未运行')
  const resStatusColor = ref('#38bdf8')
  const resDistance = ref('-- km')
  const resNodes = ref('-- -> --')

  let startMarker = null
  let endMarker = null
  let routeGlowLayer = null
  let routeCoreLayer = null
  let startDashLayer = null
  let endDashLayer = null
  let routeArrowLayer = null
  let currentRouteCoords = null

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

  function updateMarkers() {
    const map = getMap?.()
    if (!map) return
    const sLon = parseFloat(startLng.value)
    const sLat = parseFloat(startLat.value)
    const eLon = parseFloat(endLng.value)
    const eLat = parseFloat(endLat.value)

    if (!isNaN(sLon) && !isNaN(sLat)) {
      if (startMarker) map.removeLayer(startMarker)
      startMarker = L.marker([sLat, sLon], { icon: iconStart }).addTo(map)
    } else if (startMarker) {
      map.removeLayer(startMarker)
      startMarker = null
    }

    if (!isNaN(eLon) && !isNaN(eLat)) {
      if (endMarker) map.removeLayer(endMarker)
      endMarker = L.marker([eLat, eLon], { icon: iconEnd }).addTo(map)
    } else if (endMarker) {
      map.removeLayer(endMarker)
      endMarker = null
    }
  }

  function togglePickMode(mode) {
    if (pickingMode.value === mode) {
      resetPickingMode()
    } else {
      pickingMode.value = mode
    }
  }

  function resetPickingMode() {
    pickingMode.value = null
  }

  function handleMapClick(e) {
    if (!pickingMode.value) return

    const lon = parseFloat(e.latlng.lng.toFixed(6))
    const lat = parseFloat(e.latlng.lat.toFixed(6))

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

  function renderRouteArrows(coords, targetMap) {
    if (routeArrowLayer) {
      targetMap.removeLayer(routeArrowLayer)
      routeArrowLayer = null
    }
    if (!coords || coords.length < 2) return

    const arrowMarkers = []
    const minPixelDistance = 75 // 每隔 75 像素距离布置一个示向箭头
    let lastPixelPoint = null

    for (let i = 0; i < coords.length - 1; i++) {
      const p1LatLng = L.latLng(coords[i][1], coords[i][0])
      const p2LatLng = L.latLng(coords[i + 1][1], coords[i + 1][0])

      const pt1 = targetMap.latLngToContainerPoint(p1LatLng)
      const pt2 = targetMap.latLngToContainerPoint(p2LatLng)

      const dx = pt2.x - pt1.x
      const dy = pt2.y - pt1.y
      const segLenSq = dx * dx + dy * dy

      if (segLenSq < 100) continue // 忽视小于 10px 的微小折段

      if (!lastPixelPoint || Math.pow(pt2.x - lastPixelPoint.x, 2) + Math.pow(pt2.y - lastPixelPoint.y, 2) >= minPixelDistance * minPixelDistance) {
        const angleDeg = Math.atan2(dy, dx) * (180 / Math.PI)
        const midLatLng = L.latLng((p1LatLng.lat + p2LatLng.lat) / 2, (p1LatLng.lng + p2LatLng.lng) / 2)

        const arrowIcon = L.divIcon({
          className: 'route-arrow-icon',
          html: `<div style="transform: rotate(${angleDeg}deg); width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.8));">
                   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                     <path d="M4 3L20 12L4 21L8 12L4 3Z" fill="#ffffff" stroke="#f43f5e" stroke-width="2.5" stroke-linejoin="round"/>
                   </svg>
                 </div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        })

        const marker = L.marker(midLatLng, { icon: arrowIcon, interactive: false })
        arrowMarkers.push(marker)
        lastPixelPoint = pt2
      }
    }

    if (arrowMarkers.length > 0) {
      routeArrowLayer = L.layerGroup(arrowMarkers).addTo(targetMap)
    }
  }

  // 缩放后箭头间距需按新像素位置重算；页面在 zoomend 里调用
  function refreshArrows() {
    const map = getMap?.()
    if (map && currentRouteCoords && currentRouteCoords.length > 1) {
      renderRouteArrows(currentRouteCoords, map)
    }
  }

  function clearRouteLayers(map) {
    if (!map) return
    if (routeGlowLayer) { map.removeLayer(routeGlowLayer); routeGlowLayer = null }
    if (routeCoreLayer) { map.removeLayer(routeCoreLayer); routeCoreLayer = null }
    if (startDashLayer) { map.removeLayer(startDashLayer); startDashLayer = null }
    if (endDashLayer) { map.removeLayer(endDashLayer); endDashLayer = null }
    if (routeArrowLayer) { map.removeLayer(routeArrowLayer); routeArrowLayer = null }
  }

  function resetRoute() {
    resetPickingMode()
    startLng.value = ''
    startLat.value = ''
    endLng.value = ''
    endLat.value = ''
    updateMarkers()

    clearRouteLayers(getMap?.())
    currentRouteCoords = null
    showResultCard.value = false
    resStatus.value = '已重置'
    resStatusColor.value = '#38bdf8'
  }

  async function planRoute() {
    resetPickingMode()

    const map = getMap?.()
    const sLng = parseFloat(startLng.value)
    const sLat = parseFloat(startLat.value)
    const eLng = parseFloat(endLng.value)
    const eLat = parseFloat(endLat.value)

    if (isNaN(sLng) || isNaN(sLat) || isNaN(eLng) || isNaN(eLat)) {
      showResultCard.value = true
      resStatusColor.value = '#f87171'
      resStatus.value = '请先选点或输入有效坐标'
      resDistance.value = '-- km'
      resNodes.value = '-- -> --'
      return
    }

    clearRouteLayers(map)
    currentRouteCoords = null

    showResultCard.value = true
    resStatusColor.value = '#38bdf8'
    resStatus.value = '计算中...'
    resDistance.value = '-- km'
    resNodes.value = '-- -> --'
    isPlanning.value = true

    const payload = {
      networkId: getNetworkId?.() || null,
      startLng: sLng,
      startLat: sLat,
      endLng: eLng,
      endLat: eLat,
      directed: chkDirected.value
    }

    try {
      const response = await fetch(`${routeApiBase}/plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        throw new Error(`HTTP 错误: status ${response.status}`)
      }

      const res = await safeParseJson(response)
      isPlanning.value = false

      if (res.code === 200 && res.data && res.data.geometry) {
        resStatusColor.value = '#10b981'
        resStatus.value = '规划成功'

        const distanceKm = (res.data.totalDistance / 1000).toFixed(2)
        resDistance.value = `${distanceKm} km`
        resNodes.value = `${res.data.startNode} -> ${res.data.endNode}`

        // 1. 绘制底层红色发光光晕线
        routeGlowLayer = L.geoJSON(res.data.geometry, {
          renderer: L.canvas({ padding: 0.5 }),
          style: {
            color: '#dc2626',
            weight: 10,
            opacity: 0.6,
            lineCap: 'round',
            lineJoin: 'round'
          }
        }).addTo(map)

        // 2. 绘制上层亮红核心导向线
        routeCoreLayer = L.geoJSON(res.data.geometry, {
          renderer: L.canvas({ padding: 0.5 }),
          style: {
            color: '#f43f5e',
            weight: 5,
            opacity: 1.0,
            lineCap: 'round',
            lineJoin: 'round'
          }
        }).addTo(map)

        // 3. 提取起点与终点 Marker 到路网弧段吸附点的坐标，绘制蓝色虚线
        const routeGeo = res.data.geometry
        let startSnap = null
        let endSnap = null
        currentRouteCoords = []

        if (routeGeo && routeGeo.features && routeGeo.features.length > 0) {
          routeGeo.features.forEach(feat => {
            if (feat.geometry) {
              if (feat.geometry.type === 'LineString') {
                currentRouteCoords.push(...feat.geometry.coordinates)
              } else if (feat.geometry.type === 'MultiLineString') {
                feat.geometry.coordinates.forEach(line => {
                  currentRouteCoords.push(...line)
                })
              }
            }
          })

          if (currentRouteCoords && currentRouteCoords.length > 0) {
            const firstPt = currentRouteCoords[0]
            const lastPt = currentRouteCoords[currentRouteCoords.length - 1]
            startSnap = [firstPt[1], firstPt[0]]
            endSnap = [lastPt[1], lastPt[0]]
          }
        }

        // 绘制起点 Marker 到路网吸附点的蓝色虚线
        if (startSnap && (Math.abs(startSnap[0] - sLat) > 1e-6 || Math.abs(startSnap[1] - sLng) > 1e-6)) {
          startDashLayer = L.polyline([[sLat, sLng], startSnap], {
            color: '#38bdf8',
            weight: 2.5,
            dashArray: '6, 6',
            opacity: 0.95,
            lineCap: 'round'
          }).addTo(map)
        }

        // 绘制终点 Marker 到路网吸附点的蓝色虚线
        if (endSnap && (Math.abs(endSnap[0] - eLat) > 1e-6 || Math.abs(endSnap[1] - eLng) > 1e-6)) {
          endDashLayer = L.polyline([[eLat, eLng], endSnap], {
            color: '#38bdf8',
            weight: 2.5,
            dashArray: '6, 6',
            opacity: 0.95,
            lineCap: 'round'
          }).addTo(map)
        }

        // 4. 绘制沿路径的方向示向箭头
        if (currentRouteCoords && currentRouteCoords.length > 1) {
          renderRouteArrows(currentRouteCoords, map)
        }

        // 5. 自适应缩放居中整条路线及辅助线
        const fitGroup = L.featureGroup([
          routeCoreLayer,
          ...(startDashLayer ? [startDashLayer] : []),
          ...(endDashLayer ? [endDashLayer] : [])
        ])
        const bounds = fitGroup.getBounds()
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [60, 60], animate: true, duration: 1.2 })
        }
      } else {
        resStatusColor.value = '#ef4444'
        resStatus.value = res.msg || '路径寻找失败'
      }
    } catch (err) {
      isPlanning.value = false
      resStatusColor.value = '#ef4444'
      resStatus.value = `请求异常: ${err.message}`
      console.error('Route API error:', err)
    }
  }

  return {
    startLng,
    startLat,
    endLng,
    endLat,
    chkDirected,
    pickingMode,
    isPlanning,
    showResultCard,
    resStatus,
    resStatusColor,
    resDistance,
    resNodes,
    updateMarkers,
    togglePickMode,
    resetPickingMode,
    handleMapClick,
    refreshArrows,
    resetRoute,
    planRoute
  }
}