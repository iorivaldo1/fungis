import { ref, computed } from 'vue'
import L from 'leaflet'
import { BoundaryRouteDecode } from '@/utils/boundary_route_decode.js'
import { safeParseJson } from '@/utils/request.js'

/**
 * 智能路径导航与分步指引。
 * 负责导航指引生成（优先命中路线自带的 guideCache）、路段高亮渲染、步骤切换与键盘翻页。
 *
 * @param {Object}   options
 * @param {Function} options.getMap                返回 Leaflet 地图实例
 * @param {Function} options.ensureMapPanes       确保 routePane / navHighlightPane 已创建
 * @param {Object}   options.routeDataRef         当前路线数据 ref（会被写入 guideCache）
 * @param {Function} options.getRouteCoords       返回当前路线坐标数组（无路线数据时的兜底）
 * @param {Object}   options.selectedNetworkId    当前选中的路网 id（ref）
 * @param {String}   options.routeDataManageApiBase 路网数据管理接口基址
 */
export function useNavGuide({
  getMap,
  ensureMapPanes,
  routeDataRef,
  getRouteCoords,
  selectedNetworkId,
  routeDataManageApiBase
}) {
  let navSegmentLayer = null
  let navHighlightMarker = null
  let navHighlightSeq = 0

  // 导航指引响应式状态
  const isNavDrawerOpen = ref(false)
  const isNavLoading = ref(false)
  const navTripSubtitle = ref('暂无分步指引数据')
  const navStepProgressText = ref('步骤 1 / --')
  const currentNavGuideCache = ref(null)
  const currentNavStepIdx = ref(0)

  // 传给导航抽屉的分步列表（抽屉内部自己算前一步/当前步/后一步）
  const navDrawerSteps = computed(() => (currentNavGuideCache.value && currentNavGuideCache.value.steps) || [])

  function openNavDrawer() {
    isNavDrawerOpen.value = true
  }

  function closeNavDrawer(skipClearHighlight = false) {
    isNavDrawerOpen.value = false
    if (!skipClearHighlight) {
      clearNavHighlight()
    }
  }

  function openAndTriggerNavGuide() {
    const routeCoords = getRouteCoords ? getRouteCoords() : null
    if (routeDataRef.value) {
      triggerNavigationGuide(routeDataRef.value)
    } else if (routeCoords && routeCoords.length > 1) {
      triggerNavigationGuide({ coordinates: routeCoords, totalDistance: 0 })
    } else {
      alert('请先完成路径规划！')
    }
  }

  function clearNavHighlight() {
    const map = getMap()
    navHighlightSeq++
    if (navSegmentLayer && map) {
      map.removeLayer(navSegmentLayer)
      navSegmentLayer = null
    }
    if (navHighlightMarker && map) {
      map.removeLayer(navHighlightMarker)
      navHighlightMarker = null
    }
  }

  function clearNavGuideContent() {
    currentNavGuideCache.value = null
    currentNavStepIdx.value = 0
    navTripSubtitle.value = '暂无分步指引数据'
    navStepProgressText.value = '步骤 1 / --'
  }

  async function triggerNavigationGuide(routeInfo) {
    console.log(' 触发导航指引, routeInfo:', routeInfo)
    if (!routeInfo || !routeInfo.coordinates || routeInfo.coordinates.length < 2) {
      alert('未检测到有效的路线几何折线，无法生成导航指引！')
      return
    }

    routeDataRef.value = routeInfo
    openNavDrawer()

    // 1. 优先命中导航步骤缓存：若已计算过导航指引，直接秒级呈现，0 次网络请求
    if (routeInfo.guideCache) {
      console.log(' 命中路线导航指引缓存，无需请求后端路名接口 ')
      currentNavGuideCache.value = routeInfo.guideCache
      currentNavStepIdx.value = 0
      clearNavHighlight()
      updateNavGuideInfo(routeInfo.guideCache)
      if (routeInfo.guideCache.steps && routeInfo.guideCache.steps.length > 0) {
        highlightNavStep(routeInfo.guideCache.steps[0], false)
      }
      return
    }

    clearNavHighlight()
    currentNavGuideCache.value = null
    currentNavStepIdx.value = 0
    isNavLoading.value = true

    navTripSubtitle.value = '正在获取沿途路段路名与转向拓扑...'
    navStepProgressText.value = '准备中...'

    let roadData = routeInfo.roadDataCache || null
    if (!roadData) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 3500)
        const resp = await fetch(`${routeDataManageApiBase}/road-names`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            networkId: selectedNetworkId.value || '',
            coordinates: routeInfo.coordinates
          }),
          signal: controller.signal
        })
        clearTimeout(timeoutId)
        if (resp.ok) {
          const json = await safeParseJson(resp)
          if (json.code === 200 && json.data) {
            roadData = json.data
            routeInfo.roadDataCache = roadData
          }
        }
      } catch (err) {
        console.warn('请求后端路名接口失败或超时，采用前端几何转角分析:', err)
      }
    }

    isNavLoading.value = false

    try {
      const guide = BoundaryRouteDecode.generateNavigationGuide(routeInfo.coordinates, roadData)
      routeInfo.guideCache = guide
      currentNavGuideCache.value = guide
      currentNavStepIdx.value = 0

      updateNavGuideInfo(guide)

      if (guide.steps && guide.steps.length > 0) {
        highlightNavStep(guide.steps[0], false)
      }
    } catch (e) {
      console.error('generateNavigationGuide 异常:', e)
    }
  }

  function updateNavGuideInfo(guide) {
    const totalDistKm = guide.distanceText || `${(guide.totalDistance / 1000).toFixed(1)}公里`
    const mainRoadsCount = guide.mainRoads ? guide.mainRoads.length : 0
    let tripSub = `全程 ${totalDistKm} · 预计用时 ${guide.estimatedMinutes}分钟`
    if (mainRoadsCount > 0) {
      tripSub += ` · 途经 ${mainRoadsCount}条主要道路`
    }
    navTripSubtitle.value = tripSub
    navStepProgressText.value = `步骤 1 / ${guide.totalSteps}`
  }

  function highlightNavStep(step, panTo = true) {
    const map = getMap()
    if (!step || !map) return

    clearNavHighlight()
    const currentSeq = ++navHighlightSeq

    const coords = step.coords && step.coords.length > 0 ? step.coords : (step.coordinate ? [step.coordinate] : null)
    const latlngs = coords ? coords.map(c => [c[1], c[0]]) : []
    const targetLatLng = step.coordinate ? [step.coordinate[1], step.coordinate[0]] : (latlngs.length > 0 ? latlngs[0] : null)

    const doRender = () => {
      const m = getMap()
      if (currentSeq !== navHighlightSeq || !m) return

      ensureMapPanes()

      if (latlngs.length > 1) {
        // (a) 底层柔和发光外晕 (20px)
        const halo = L.polyline(latlngs, {
          pane: 'navHighlightPane',
          interactive: false,
          color: '#38bdf8',
          weight: 20,
          opacity: 0.38,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'nav-step-halo'
        })

        // (b) 深色高对比隔离描边 (13px)
        const casing = L.polyline(latlngs, {
          pane: 'navHighlightPane',
          interactive: false,
          color: '#020617',
          weight: 13,
          opacity: 0.95,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'nav-step-casing'
        })

        // (c) 核心高亮金黄光带 (8px)
        const core = L.polyline(latlngs, {
          pane: 'navHighlightPane',
          interactive: false,
          color: '#fbbf24',
          weight: 8,
          opacity: 1.0,
          lineCap: 'round',
          lineJoin: 'round',
          className: 'nav-step-core'
        })

        // (d) 动态前进光流核心束 (3.5px)
        const pulse = L.polyline(latlngs, {
          pane: 'navHighlightPane',
          interactive: false,
          color: '#ffffff',
          weight: 3.5,
          opacity: 0.95,
          dashArray: '10, 16',
          lineCap: 'round',
          lineJoin: 'round',
          className: 'nav-step-flow-pulse'
        })

        navSegmentLayer = L.layerGroup([halo, casing, core, pulse]).addTo(m)
      }

      // 转向决策点雷达波动态发光标记
      if (targetLatLng) {
        const beaconIcon = L.divIcon({
          className: 'nav-pulse-beacon-container',
          html: `<div class="nav-pulse-beacon">
                   <div class="nav-pulse-ripple"></div>
                   <div class="nav-pulse-dot"></div>
                 </div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        })
        navHighlightMarker = L.marker(targetLatLng, { icon: beaconIcon }).addTo(m)
      }
    }

    let needsPan = false
    let targetZoom = map.getZoom()
    if (panTo && targetLatLng) {
      targetZoom = Math.max(map.getZoom(), 16)
      const currCenter = map.getCenter()
      const currZoom = map.getZoom()
      const dist = currCenter ? map.distance(currCenter, targetLatLng) : 999
      const zoomDiff = Math.abs(currZoom - targetZoom)

      if (dist > 5 || zoomDiff > 0.05) {
        needsPan = true
      }
    }

    if (needsPan) {
      let completed = false
      const onMoveEnd = function () {
        if (completed) return
        completed = true
        map.off('moveend', onMoveEnd)
        if (currentSeq === navHighlightSeq) {
          doRender()
        }
      }

      map.once('moveend', onMoveEnd)
      setTimeout(onMoveEnd, 850)
      map.flyTo(targetLatLng, targetZoom, { duration: 0.55 })
    } else {
      doRender()
    }
  }

  function goToNavStep(targetIdx, panTo = true) {
    if (!currentNavGuideCache.value || !currentNavGuideCache.value.steps) return
    const total = currentNavGuideCache.value.steps.length
    if (targetIdx < 0 || targetIdx >= total) return

    currentNavStepIdx.value = targetIdx
    navStepProgressText.value = `步骤 ${targetIdx + 1} / ${total}`

    const step = currentNavGuideCache.value.steps[targetIdx]
    if (step) {
      highlightNavStep(step, panTo)
    }
  }

  function prevNavStep() {
    if (currentNavStepIdx.value > 0) {
      goToNavStep(currentNavStepIdx.value - 1, true)
    }
  }

  function currNavStep() {
    if (currentNavGuideCache.value && currentNavGuideCache.value.steps) {
      const step = currentNavGuideCache.value.steps[currentNavStepIdx.value]
      if (step) {
        highlightNavStep(step, true)
      }
    }
  }

  function nextNavStep() {
    if (currentNavGuideCache.value && currentNavGuideCache.value.steps) {
      if (currentNavStepIdx.value < currentNavGuideCache.value.steps.length - 1) {
        goToNavStep(currentNavStepIdx.value + 1, true)
      }
    }
  }

  function onNavKeyDown(e) {
    if (!isNavDrawerOpen.value) return
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (currentNavStepIdx.value > 0) {
        e.preventDefault()
        goToNavStep(currentNavStepIdx.value - 1, true)
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      if (currentNavGuideCache.value && currentNavGuideCache.value.steps && currentNavStepIdx.value < currentNavGuideCache.value.steps.length - 1) {
        e.preventDefault()
        goToNavStep(currentNavStepIdx.value + 1, true)
      }
    }
  }

  return {
    isNavDrawerOpen,
    isNavLoading,
    navTripSubtitle,
    navStepProgressText,
    currentNavGuideCache,
    currentNavStepIdx,
    navDrawerSteps,
    openNavDrawer,
    closeNavDrawer,
    openAndTriggerNavGuide,
    clearNavHighlight,
    clearNavGuideContent,
    triggerNavigationGuide,
    updateNavGuideInfo,
    highlightNavStep,
    goToNavStep,
    prevNavStep,
    currNavStep,
    nextNavStep,
    onNavKeyDown
  }
}