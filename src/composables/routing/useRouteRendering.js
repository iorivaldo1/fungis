import L from 'leaflet'

/**
 * 路线渲染层：单路线/多路线图层组的绘制、清理、显隐切换与视野聚焦。
 *
 * 图层句柄与当前路线坐标全部收在本 composable 内，父页通过 getRouteCoords() 读取
 * 坐标（导航指引、缩放重绘箭头），规划请求编排（planRoute）仍留在父页。
 */
export function useRouteRendering({
  getMap,
  chkShowRoute,
  startLng,
  startLat,
  endLng,
  endLat,
  currentRouteData,
  ensureMapPanes,
  triggerNavigationGuide,
  clearNavHighlight,
  clearNavGuideContent,
  isNavDrawerOpen,
  isPlanning,
  resStatus,
  resStatusColor,
  resDistance,
  resNodes,
  resMultiCount,
  resMultiExtremes,
  multiRouteListItems,
  selectedRouteIdx,
  ROUTE_PALETTE
}) {
  let routeCasingLayer = null
  let routeGlowLayer = null
  let routeCoreLayer = null
  let startDashLayer = null
  let endDashLayer = null
  let routeArrowLayer = null
  let currentRouteCoords = null
  let multiRouteLayers = []

  function getRouteCoords() {
    return currentRouteCoords
  }

  function renderRouteArrows(coords, targetMap) {
    if (routeArrowLayer) {
      targetMap.removeLayer(routeArrowLayer)
      routeArrowLayer = null
    }
    if (!coords || coords.length < 2) return

    const arrowMarkers = []
    const minPixelDistance = 75
    let lastPixelPoint = null

    for (let i = 0; i < coords.length - 1; i++) {
      const p1LatLng = L.latLng(coords[i][1], coords[i][0])
      const p2LatLng = L.latLng(coords[i + 1][1], coords[i + 1][0])

      const pt1 = targetMap.latLngToContainerPoint(p1LatLng)
      const pt2 = targetMap.latLngToContainerPoint(p2LatLng)

      const dx = pt2.x - pt1.x
      const dy = pt2.y - pt1.y
      const segLenSq = dx * dx + dy * dy

      if (segLenSq < 100) continue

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

  function updateRouteVisibility() {
    const map = getMap()
    const isVisible = chkShowRoute.value
      // 1:1 单路线图层
      ;[routeCasingLayer, routeGlowLayer, routeCoreLayer, startDashLayer, endDashLayer, routeArrowLayer].forEach(layer => {
        if (layer && map) {
          if (isVisible) {
            if (!map.hasLayer(layer)) map.addLayer(layer)
          } else {
            if (map.hasLayer(layer)) map.removeLayer(layer)
          }
        }
      })
    // 1:N 与 N:1 多路线图层
    if (Array.isArray(multiRouteLayers)) {
      multiRouteLayers.forEach(r => {
        if (r.glowLayer && map) {
          if (isVisible) {
            if (!map.hasLayer(r.glowLayer)) map.addLayer(r.glowLayer)
          } else {
            if (map.hasLayer(r.glowLayer)) map.removeLayer(r.glowLayer)
          }
        }
        if (r.coreLayer && map) {
          if (isVisible) {
            if (!map.hasLayer(r.coreLayer)) map.addLayer(r.coreLayer)
          } else {
            if (map.hasLayer(r.coreLayer)) map.removeLayer(r.coreLayer)
          }
        }
        if (Array.isArray(r.dashLayers)) {
          r.dashLayers.forEach(d => {
            if (d && map) {
              if (isVisible) {
                if (!map.hasLayer(d)) map.addLayer(d)
              } else {
                if (map.hasLayer(d)) map.removeLayer(d)
              }
            }
          })
        }
      })
    }
  }

  function clearSingleRouteLayers() {
    const map = getMap()
    if (map) {
      if (routeCasingLayer) { map.removeLayer(routeCasingLayer); routeCasingLayer = null }
      if (routeGlowLayer) { map.removeLayer(routeGlowLayer); routeGlowLayer = null }
      if (routeCoreLayer) { map.removeLayer(routeCoreLayer); routeCoreLayer = null }
      if (startDashLayer) { map.removeLayer(startDashLayer); startDashLayer = null }
      if (endDashLayer) { map.removeLayer(endDashLayer); endDashLayer = null }
      if (routeArrowLayer) { map.removeLayer(routeArrowLayer); routeArrowLayer = null }
    }
    currentRouteCoords = null
  }

  function clearMultiRoutes() {
    const map = getMap()
    if (multiRouteLayers && multiRouteLayers.length > 0) {
      multiRouteLayers.forEach(r => {
        if (r.glowLayer && map && map.hasLayer(r.glowLayer)) map.removeLayer(r.glowLayer)
        if (r.coreLayer && map && map.hasLayer(r.coreLayer)) map.removeLayer(r.coreLayer)
        if (Array.isArray(r.dashLayers)) {
          r.dashLayers.forEach(d => {
            if (d && map && map.hasLayer(d)) map.removeLayer(d)
          })
        }
      })
      multiRouteLayers = []
    }
    multiRouteListItems.value = []
    selectedRouteIdx.value = null
  }

  function renderRouteResult(res, engineType = '') {
    const map = getMap()
    isPlanning.value = false
    clearMultiRoutes()

    if (res.code === 200 && res.data && res.data.geometry) {
      resStatusColor.value = '#10b981'
      resStatus.value = engineType ? `计算成功 (${engineType})` : '计算成功'
      resDistance.value = `${(res.data.totalDistance / 1000).toFixed(2)} km`
      resNodes.value = `${res.data.startNode || '-'} -> ${res.data.endNode || '-'}`

      clearSingleRouteLayers()

      const geojson = res.data.geometry
      currentRouteCoords = (geojson.type === 'FeatureCollection' && geojson.features && geojson.features[0])
        ? geojson.features[0].geometry.coordinates
        : (geojson.geometry ? geojson.geometry.coordinates : geojson.coordinates)

      ensureMapPanes()

      const navClickFn = function (e) {
        if (e && e.originalEvent) {
          e.originalEvent.stopPropagation()
        }
        console.log('路线被点击，弹出导航指引')
        if (currentRouteData.value) {
          triggerNavigationGuide(currentRouteData.value)
        }
      }

      // 1. 深色外边框高对比描边层 (Casing Layer, weight 12)
      routeCasingLayer = L.geoJSON(geojson, {
        pane: 'routePane',
        style: {
          color: '#07162c',
          weight: 12,
          opacity: 0.85,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'route-interactive-line'
        },
        onEachFeature: function (feat, layer) {
          layer.on('click', navClickFn)
        }
      }).addTo(map)

      // 2. 科技蓝柔和流光外晕层 (Glow Layer, weight 16)
      routeGlowLayer = L.geoJSON(geojson, {
        pane: 'routePane',
        style: {
          color: '#0284c7',
          weight: 16,
          opacity: 0.35,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'route-interactive-line'
        },
        onEachFeature: function (feat, layer) {
          layer.on('click', navClickFn)
        }
      }).addTo(map)

      // 3. 核心高饱和亮蓝主干层 (Core Layer, weight 6)
      routeCoreLayer = L.geoJSON(geojson, {
        pane: 'routePane',
        style: {
          color: '#38bdf8',
          weight: 6,
          opacity: 1.0,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'route-interactive-line'
        },
        onEachFeature: function (feat, layer) {
          layer.on('click', navClickFn)
        }
      }).addTo(map)

      routeCasingLayer.on('click', navClickFn)
      routeCoreLayer.on('click', navClickFn)
      routeGlowLayer.on('click', navClickFn)

      // 缓存当前路线数据供导航使用
      currentRouteData.value = {
        coordinates: currentRouteCoords,
        totalDistance: res.data.totalDistance,
        geometry: geojson,
        startNode: res.data.startNode,
        endNode: res.data.endNode
      }

      // 3. 绘制起止点引线
      if (currentRouteCoords && currentRouteCoords.length > 0) {
        const firstCoord = currentRouteCoords[0]
        const lastCoord = currentRouteCoords[currentRouteCoords.length - 1]

        const sLngVal = parseFloat(startLng.value)
        const sLatVal = parseFloat(startLat.value)
        const eLngVal = parseFloat(endLng.value)
        const eLatVal = parseFloat(endLat.value)

        if (!isNaN(sLngVal) && !isNaN(sLatVal)) {
          startDashLayer = L.polyline(
            [[sLatVal, sLngVal], [firstCoord[1], firstCoord[0]]],
            { pane: 'routePane', color: '#10b981', weight: 2.5, dashArray: '4, 6', opacity: 0.85 }
          ).addTo(map)
        }

        if (!isNaN(eLngVal) && !isNaN(eLatVal)) {
          endDashLayer = L.polyline(
            [[eLatVal, eLngVal], [lastCoord[1], lastCoord[0]]],
            { pane: 'routePane', color: '#ef4444', weight: 2.5, dashArray: '4, 6', opacity: 0.85 }
          ).addTo(map)
        }

        // 4. 沿路网绘制方向箭头
        renderRouteArrows(currentRouteCoords, map)

        // 5. 聚焦到规划路径范围
        const allPoints = [[sLatVal, sLngVal], [eLatVal, eLngVal], ...currentRouteCoords.map(c => [c[1], c[0]])]
        const validPoints = allPoints.filter(p => !isNaN(p[0]) && !isNaN(p[1]))
        if (validPoints.length > 0) {
          map.fitBounds(L.latLngBounds(validPoints), { padding: [60, 60] })
        }
      }
      updateRouteVisibility()
    } else {
      resStatusColor.value = '#ef4444'
      resStatus.value = `计算失败: ${res.msg || '无连通路径'}`
      resDistance.value = '-- km'
      resNodes.value = '-- -> --'
    }
  }

  function renderMultiRoutesResult(routes, calcCostStr, paradigm) {
    const map = getMap()
    isPlanning.value = false
    clearSingleRouteLayers()
    clearMultiRoutes()

    if (!Array.isArray(routes) || routes.length === 0) {
      resStatusColor.value = '#ef4444'
      resStatus.value = '未找到有效连通路径'
      return
    }

    resStatusColor.value = '#10b981'
    resStatus.value = calcCostStr ? `规划成功 (${calcCostStr})` : '规划成功'

    resMultiCount.value = `${routes.length} 条有效路径`

    let minDist = Infinity
    let maxDist = -Infinity
    let allLatLngs = []
    const listItems = []

    routes.forEach((rt, idx) => {
      const color = rt.color || ROUTE_PALETTE[idx % ROUTE_PALETTE.length]
      const label = rt.label || (paradigm === '1_to_n' ? `D${idx + 1}` : `S${idx + 1}`)
      const distKm = (rt.totalDistance / 1000).toFixed(2)
      if (rt.totalDistance < minDist) minDist = rt.totalDistance
      if (rt.totalDistance > maxDist) maxDist = rt.totalDistance

      const geojson = rt.geometry
      const coords = (geojson.type === 'FeatureCollection' && geojson.features && geojson.features[0])
        ? geojson.features[0].geometry.coordinates
        : (geojson.geometry ? geojson.geometry.coordinates : (geojson.coordinates || []))

      ensureMapPanes()

      const handleMultiRouteClick = (e) => {
        if (e && e.originalEvent) e.originalEvent.stopPropagation()
        focusRoute(idx)
        triggerNavigationGuide({
          coordinates: coords,
          totalDistance: rt.totalDistance,
          geometry: geojson,
          name: `路线 ${idx + 1}`
        })
      }

      // 1. 发光外轮廓
      const glow = L.geoJSON(geojson, {
        pane: 'routePane',
        style: { color: color, weight: 14, opacity: 0.35, lineCap: 'round', lineJoin: 'round', className: 'route-interactive-line' },
        onEachFeature: (feat, layer) => {
          layer.on('click', handleMultiRouteClick)
        }
      }).addTo(map)

      // 2. 核心流光层
      const core = L.geoJSON(geojson, {
        pane: 'routePane',
        style: { color: color, weight: 5, opacity: 0.95, lineCap: 'round', lineJoin: 'round', className: 'route-interactive-line' },
        onEachFeature: (feat, layer) => {
          layer.on('click', handleMultiRouteClick)
        }
      }).addTo(map)

      core.on('click', handleMultiRouteClick)
      glow.on('click', handleMultiRouteClick)

      const tooltipText = paradigm === '1_to_n'
        ? `中心起点 ➔ 终点 ${label}: ${distKm} km`
        : `起点 ${label} ➔ 汇聚终点: ${distKm} km`
      core.bindTooltip(tooltipText, { sticky: true })

      // 绘制起终点虚线引线
      const dashLayers = []
      if (coords && coords.length > 0) {
        const firstCoord = [coords[0][1], coords[0][0]]
        const lastCoord = [coords[coords.length - 1][1], coords[coords.length - 1][0]]

        if (paradigm === '1_to_n') {
          const sLngVal = parseFloat(startLng.value)
          const sLatVal = parseFloat(startLat.value)
          if (!isNaN(sLngVal) && !isNaN(sLatVal)) {
            allLatLngs.push([sLatVal, sLngVal])
            const sDash = L.polyline([[sLatVal, sLngVal], firstCoord], { pane: 'routePane', color: '#10b981', weight: 2.5, dashArray: '4, 6', opacity: 0.85 }).addTo(map)
            dashLayers.push(sDash)
          }
          if (rt.destPoint && !isNaN(rt.destPoint.lat) && !isNaN(rt.destPoint.lng)) {
            allLatLngs.push([rt.destPoint.lat, rt.destPoint.lng])
            const dDash = L.polyline([[rt.destPoint.lat, rt.destPoint.lng], lastCoord], { pane: 'routePane', color: color, weight: 2.5, dashArray: '4, 6', opacity: 0.85 }).addTo(map)
            dashLayers.push(dDash)
          }
        } else if (paradigm === 'n_to_1') {
          const eLngVal = parseFloat(endLng.value)
          const eLatVal = parseFloat(endLat.value)
          if (rt.origPoint && !isNaN(rt.origPoint.lat) && !isNaN(rt.origPoint.lng)) {
            allLatLngs.push([rt.origPoint.lat, rt.origPoint.lng])
            const oDash = L.polyline([[rt.origPoint.lat, rt.origPoint.lng], firstCoord], { pane: 'routePane', color: color, weight: 2.5, dashArray: '4, 6', opacity: 0.85 }).addTo(map)
            dashLayers.push(oDash)
          }
          if (!isNaN(eLngVal) && !isNaN(eLatVal)) {
            allLatLngs.push([eLatVal, eLngVal])
            const eDash = L.polyline([lastCoord, [eLatVal, eLngVal]], { pane: 'routePane', color: '#ef4444', weight: 2.5, dashArray: '4, 6', opacity: 0.85 }).addTo(map)
            dashLayers.push(eDash)
          }
        }
      }

      coords.forEach(c => allLatLngs.push([c[1], c[0]]))
      multiRouteLayers.push({ id: idx, glowLayer: glow, coreLayer: core, dashLayers: dashLayers, coords: coords, totalDistance: rt.totalDistance })

      listItems.push({
        id: idx,
        label,
        color,
        distKm,
        nodeCount: rt.path ? rt.path.length : '-'
      })
    })

    const minKm = (minDist / 1000).toFixed(2)
    const maxKm = (maxDist / 1000).toFixed(2)
    resMultiExtremes.value = `${minKm} km / ${maxKm} km`
    multiRouteListItems.value = listItems

    // 默认选择第一条多路线并准备导航数据
    if (routes.length > 0) {
      const first = routes[0]
      const firstCoords = (first.geometry.type === 'FeatureCollection' && first.geometry.features && first.geometry.features[0])
        ? first.geometry.features[0].geometry.coordinates
        : (first.geometry.geometry ? first.geometry.geometry.coordinates : (first.geometry.coordinates || []))
      currentRouteData.value = {
        coordinates: firstCoords,
        totalDistance: first.totalDistance,
        geometry: first.geometry,
        name: '路线 1'
      }
      clearNavHighlight()
      clearNavGuideContent()
    }

    if (allLatLngs.length > 0) {
      map.fitBounds(L.latLngBounds(allLatLngs), { padding: [50, 50] })
    }
    updateRouteVisibility()
  }

  function focusRoute(idx) {
    const map = getMap()
    selectedRouteIdx.value = idx
    multiRouteLayers.forEach((r, i) => {
      if (i === idx) {
        r.glowLayer.setStyle({ weight: 16, opacity: 0.8 })
        r.coreLayer.setStyle({ weight: 7, opacity: 1.0 })
        if (Array.isArray(r.dashLayers)) {
          r.dashLayers.forEach(d => { if (d && d.setStyle) d.setStyle({ opacity: 1.0, weight: 3 }) })
        }
        if (r.coords && r.coords.length > 0) {
          const pts = r.coords.map(c => [c[1], c[0]])
          if (Array.isArray(r.dashLayers)) {
            r.dashLayers.forEach(d => {
              if (d && d.getLatLngs) {
                const dPts = d.getLatLngs()
                if (dPts && dPts.length > 0) pts.push(dPts[0], dPts[dPts.length - 1])
              }
            })
          }
          const bounds = L.latLngBounds(pts)
          map.fitBounds(bounds, { padding: [60, 60] })
        }
        currentRouteData.value = {
          coordinates: r.coords,
          totalDistance: r.totalDistance,
          geometry: r.coreLayer.toGeoJSON ? r.coreLayer.toGeoJSON() : null,
          name: `路线 ${idx + 1}`
        }
        clearNavHighlight()
        clearNavGuideContent()
        if (isNavDrawerOpen.value) {
          triggerNavigationGuide(currentRouteData.value)
        }
      } else {
        r.glowLayer.setStyle({ weight: 6, opacity: 0.2 })
        r.coreLayer.setStyle({ weight: 3, opacity: 0.4 })
        if (Array.isArray(r.dashLayers)) {
          r.dashLayers.forEach(d => { if (d && d.setStyle) d.setStyle({ opacity: 0.25, weight: 1.5 }) })
        }
      }
    })
  }

  return {
    getRouteCoords,
    renderRouteArrows,
    updateRouteVisibility,
    clearSingleRouteLayers,
    clearMultiRoutes,
    renderRouteResult,
    renderMultiRoutesResult,
    focusRoute
  }
}