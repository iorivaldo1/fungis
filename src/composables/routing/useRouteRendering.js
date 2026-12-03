import L from 'leaflet'
import { watch } from 'vue'
import { portalFeatureFlags, getRouteShaderStyle } from '@/utils/mapConfig.js'
import { createLeafletRouteShaderLayer } from '@/utils/leafletRouteShaderLayer.js'

/**
 * 路线渲染层：单路线/多路线 WebGL Shader 动态流光渲染、交互热区绑定、清理、显隐切换与视野聚焦。
 *
 * 图层句柄与当前路线坐标全部收在本 composable 内，父页通过 getRouteCoords() 读取坐标。
 * 原静态方向箭头图标已全面移除，行进方向由 Shader 单向流光实时表达。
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
  let routeCoreLayer = null
  let routeShaderLayer = null
  let startDashLayer = null
  let endDashLayer = null
  let routeArrowLayer = null
  let currentRouteCoords = null
  let multiRouteLayers = []

  // 同步远程配置（若服务端 /config/map_config.json 已配置默认风格）
  getRouteShaderStyle().then((style) => {
    if (routeShaderLayer && style) {
      routeShaderLayer.setEffectMode(style)
    }
  }).catch(() => {})

  // 响应式联动后台管理页切换的规划路径 Shader 动效风格
  watch(() => portalFeatureFlags.routeShaderStyle, (nextStyle) => {
    if (routeShaderLayer && nextStyle) {
      routeShaderLayer.setEffectMode(nextStyle)
    }
  })

  // 导航抽屉展开时柔和压暗规划路径底线，突出当前高亮导航路段
  if (isNavDrawerOpen) {
    watch(isNavDrawerOpen, (open) => {
      if (routeShaderLayer) {
        routeShaderLayer.setGlobalOpacity(open ? 0.34 : 1.0)
      }
      if (routeCasingLayer && routeCasingLayer.setStyle) {
        routeCasingLayer.setStyle({ opacity: 0.01 })
      }
    })
  }

  function ensureRouteShaderLayer(map) {
    if (!map) return null
    if (!routeShaderLayer) {
      routeShaderLayer = createLeafletRouteShaderLayer([], {
        pane: 'routeShaderPane',
        baseWidth: 20.0,
        liftPx: 8.5,
        effectMode: portalFeatureFlags.routeShaderStyle || 'flow_pulse',
        globalOpacity: (isNavDrawerOpen && isNavDrawerOpen.value) ? 0.34 : 1.0
      })
    } else {
      routeShaderLayer.setEffectMode(portalFeatureFlags.routeShaderStyle || 'flow_pulse')
      routeShaderLayer.setGlobalOpacity((isNavDrawerOpen && isNavDrawerOpen.value) ? 0.34 : 1.0)
    }
    if (chkShowRoute.value && !map.hasLayer(routeShaderLayer)) {
      routeShaderLayer.addTo(map)
    }
    return routeShaderLayer
  }

  function getRouteCoords() {
    return currentRouteCoords
  }

  // 静态方向箭头已移除（方向由 WebGL Shader 单向流光表达），保留空安全函数兼容既有缩放监听调用
  function renderRouteArrows(_coords, targetMap) {
    if (routeArrowLayer && targetMap && targetMap.hasLayer(routeArrowLayer)) {
      targetMap.removeLayer(routeArrowLayer)
    }
    routeArrowLayer = null
  }

  function updateRouteVisibility() {
    const map = getMap()
    const isVisible = chkShowRoute.value
    // 1:1 单路线图层 + 规划路径 WebGL Shader 图层
    ;[routeCasingLayer, routeCoreLayer, routeShaderLayer, startDashLayer, endDashLayer, routeArrowLayer].forEach(layer => {
      if (layer && map) {
        if (isVisible) {
          if (!map.hasLayer(layer)) map.addLayer(layer)
        } else {
          if (map.hasLayer(layer)) map.removeLayer(layer)
        }
      }
    })
    // 1:N 与 N:1 多路线热区与吸附引线图层
    if (Array.isArray(multiRouteLayers)) {
      multiRouteLayers.forEach(r => {
        if (r.casingLayer && map) {
          if (isVisible) {
            if (!map.hasLayer(r.casingLayer)) map.addLayer(r.casingLayer)
          } else {
            if (map.hasLayer(r.casingLayer)) map.removeLayer(r.casingLayer)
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
      if (routeCoreLayer) { map.removeLayer(routeCoreLayer); routeCoreLayer = null }
      if (startDashLayer) { map.removeLayer(startDashLayer); startDashLayer = null }
      if (endDashLayer) { map.removeLayer(endDashLayer); endDashLayer = null }
      if (routeArrowLayer) { map.removeLayer(routeArrowLayer); routeArrowLayer = null }
    }
    if (routeShaderLayer) {
      routeShaderLayer.clear()
      if (map && map.hasLayer(routeShaderLayer)) {
        map.removeLayer(routeShaderLayer)
      }
    }
    currentRouteCoords = null
  }

  function clearMultiRoutes() {
    const map = getMap()
    if (multiRouteLayers && multiRouteLayers.length > 0) {
      multiRouteLayers.forEach(r => {
        if (r.casingLayer && map && map.hasLayer(r.casingLayer)) map.removeLayer(r.casingLayer)
        if (r.coreLayer && map && map.hasLayer(r.coreLayer)) map.removeLayer(r.coreLayer)
        if (Array.isArray(r.dashLayers)) {
          r.dashLayers.forEach(d => {
            if (d && map && map.hasLayer(d)) map.removeLayer(d)
          })
        }
      })
      multiRouteLayers = []
    }
    if (routeShaderLayer) {
      routeShaderLayer.clear()
      if (map && map.hasLayer(routeShaderLayer)) {
        map.removeLayer(routeShaderLayer)
      }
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
        if (currentRouteData.value) {
          triggerNavigationGuide(currentRouteData.value)
        }
      }

      // 1. 透明点击热区底线（地面投影锚线已由 2.5D Shader Pass 0 负责，避免暗色描边遮挡底层道路）
      routeCasingLayer = L.geoJSON(geojson, {
        pane: 'routePane',
        style: {
          color: '#07162c',
          weight: 12,
          opacity: 0.01,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'route-interactive-line'
        },
        onEachFeature: function (feat, layer) {
          layer.on('click', navClickFn)
        }
      }).addTo(map)

      // 2. 透明宽热区交互层（保留点击弹出导航指引与悬浮指针体验）
      routeCoreLayer = L.geoJSON(geojson, {
        pane: 'routePane',
        style: {
          color: '#38bdf8',
          weight: 14,
          opacity: 0.01,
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

      // 3. 规划路径动态流光 WebGL Shader 视觉层
      const shaderLayer = ensureRouteShaderLayer(map)
      if (shaderLayer && Array.isArray(currentRouteCoords) && currentRouteCoords.length >= 2) {
        shaderLayer.setRoutes([{
          coords: currentRouteCoords,
          color: '#38bdf8',
          weight: 1.0,
          opacity: 1.0,
          selected: true
        }])
      }

      // 缓存当前路线数据供导航使用
      currentRouteData.value = {
        coordinates: currentRouteCoords,
        totalDistance: res.data.totalDistance,
        geometry: geojson,
        startNode: res.data.startNode,
        endNode: res.data.endNode
      }

      // 4. 绘制起止点吸附引线并聚焦视野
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
    const shaderRoutes = []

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

      // 1. 透明热区底线（地面投影锚线由 2.5D Shader Pass 0 绘制，保持底层道路清晰可见）
      const casing = L.geoJSON(geojson, {
        pane: 'routePane',
        style: { color: '#07162c', weight: 10, opacity: 0.01, lineCap: 'round', lineJoin: 'round', className: 'route-interactive-line' },
        onEachFeature: (feat, layer) => {
          layer.on('click', handleMultiRouteClick)
        }
      }).addTo(map)

      // 2. 透明宽热区层（响应点击切换聚焦、导航指引及悬浮 Tooltip）
      const core = L.geoJSON(geojson, {
        pane: 'routePane',
        style: { color: color, weight: 14, opacity: 0.01, lineCap: 'round', lineJoin: 'round', className: 'route-interactive-line' },
        onEachFeature: (feat, layer) => {
          layer.on('click', handleMultiRouteClick)
        }
      }).addTo(map)

      core.on('click', handleMultiRouteClick)
      casing.on('click', handleMultiRouteClick)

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
      multiRouteLayers.push({
        id: idx,
        color,
        casingLayer: casing,
        coreLayer: core,
        dashLayers,
        coords,
        totalDistance: rt.totalDistance
      })

      if (coords && coords.length >= 2) {
        shaderRoutes.push({
          coords,
          color,
          weight: 0.9,
          opacity: 0.92,
          selected: false
        })
      }

      listItems.push({
        id: idx,
        label,
        color,
        distKm,
        nodeCount: rt.path ? rt.path.length : '-'
      })
    })

    // 3. 合批送入 LeafletRouteShaderLayer 渲染全部多路线动态流光
    const shaderLayer = ensureRouteShaderLayer(map)
    if (shaderLayer) {
      shaderLayer.setRoutes(shaderRoutes)
    }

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
    const shaderRoutes = []

    multiRouteLayers.forEach((r, i) => {
      const isSelected = (i === idx)
      if (r.casingLayer && r.casingLayer.setStyle) {
        r.casingLayer.setStyle({ weight: isSelected ? 12 : 8, opacity: 0.01 })
      }
      if (r.coords && r.coords.length >= 2) {
        shaderRoutes.push({
          coords: r.coords,
          color: r.color,
          weight: isSelected ? 1.08 : 0.6,
          opacity: isSelected ? 1.0 : 0.36,
          selected: isSelected
        })
      }

      if (isSelected) {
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
        if (Array.isArray(r.dashLayers)) {
          r.dashLayers.forEach(d => { if (d && d.setStyle) d.setStyle({ opacity: 0.25, weight: 1.5 }) })
        }
      }
    })

    if (routeShaderLayer) {
      routeShaderLayer.setRoutes(shaderRoutes)
    }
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