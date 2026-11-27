import { ref } from 'vue'

/**
 * 空间几何量算（测距 / 测面）
 *
 * 原实现：fungis_maplibre_tools.js 的 initMeasure / startMeasure / stopMeasure /
 * clearMeasure / updateMeasureLayers / addMeasureBadge，用 jQuery 切按钮 active 与
 * 写提示文案，并把 points / rubberPoint / markers 挂在单例上。
 * 现改为状态驱动：`activeTool` 派生按钮 active，`tip` 直接绑到提示框，
 * 矢量数据写进 measure-source，距离/面积气泡仍用 Marker。
 */

const SOURCE_ID = 'measure-source'

const TIP_IDLE = '选择上方测距或测面工具开始测量。'
const TIP_DISTANCE = '📏 测距中：点击地图添加转折点，双击结束测距 (Esc取消)'
const TIP_AREA = '📐 测面中：点击地图添加多边形顶点，双击闭合测面 (Esc取消)'
const TIP_DONE = '测量已完成。可点击清除按钮重置。'

function formatDistance(km) {
  return km >= 1 ? km.toFixed(2) + ' km' : Math.round(km * 1000) + ' m'
}

export function useMeasure({ getMap } = {}) {
  const activeTool = ref(null)
  const tip = ref(TIP_IDLE)

  let points = []
  let rubberPoint = null
  // 决定「面是否闭合绘制」的形态：与 activeTool 分开存，双击结束后图面要留在图上
  // （只在 start / clear 时改写，stop 不动它）
  let mode = null
  const badges = []
  let bound = false

  function setupSource(map) {
    if (map.getSource(SOURCE_ID)) return

    map.addSource(SOURCE_ID, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    })

    map.addLayer({
      id: 'measure-fill',
      type: 'fill',
      source: SOURCE_ID,
      paint: { 'fill-color': '#fbbf24', 'fill-opacity': 0.25 },
      filter: ['==', '$type', 'Polygon']
    })

    map.addLayer({
      id: 'measure-line',
      type: 'line',
      source: SOURCE_ID,
      paint: { 'line-color': '#fbbf24', 'line-width': 2.5, 'line-dasharray': [2, 1] }
    })

    map.addLayer({
      id: 'measure-points',
      type: 'circle',
      source: SOURCE_ID,
      paint: {
        'circle-radius': 5,
        'circle-color': '#fbbf24',
        'circle-stroke-color': '#0f172a',
        'circle-stroke-width': 2
      },
      filter: ['==', '$type', 'Point']
    })
  }

  // 把已确定的顶点 + 橡皮筋点重绘进 measure-source
  function updateLayers() {
    const map = getMap?.()
    if (!map) return
    const source = map.getSource(SOURCE_ID)
    if (!source) return

    const features = []
    const pts = points.slice()
    if (rubberPoint) pts.push(rubberPoint)

    if (pts.length >= 2) {
      if (mode === 'area' && pts.length >= 3) {
        features.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [pts.concat([pts[0]])] }
        })
      }
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: pts }
      })
    }

    points.forEach((p) => {
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: p } })
    })

    source.setData({ type: 'FeatureCollection', features })
  }

  function addBadge(lngLat, text, isTotal) {
    const map = getMap?.()
    if (!map || !window.maplibregl) return
    const el = document.createElement('div')
    el.className = 'mlgl-measure-badge'
    if (isTotal) {
      el.style.background = '#0284c7'
      el.style.borderColor = '#38bdf8'
      el.style.color = '#ffffff'
    }
    el.innerText = text
    badges.push(new window.maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map))
  }

  function start(tool) {
    const map = getMap?.()
    if (!map) return
    activeTool.value = tool
    mode = tool
    points = []
    rubberPoint = null
    map.getCanvas().style.cursor = 'crosshair'
    tip.value = tool === 'distance' ? TIP_DISTANCE : TIP_AREA
    updateLayers()
  }

  // 再点同一个工具按钮 = 结束本次量算
  function toggle(tool) {
    if (activeTool.value === tool) {
      stop()
    } else {
      start(tool)
    }
  }

  function stop() {
    const map = getMap?.()
    if (map && map.getCanvas()) map.getCanvas().style.cursor = ''
    activeTool.value = null
    rubberPoint = null
    tip.value = TIP_DONE
    updateLayers()
  }

  function clear() {
    stop()
    points = []
    mode = null
    // 气泡是 Marker，不在 geojson 里，必须逐个摘
    badges.forEach((m) => {
      try { m.remove() } catch (e) { }
    })
    badges.length = 0
    const map = getMap?.()
    if (map && map.getSource(SOURCE_ID)) {
      map.getSource(SOURCE_ID).setData({ type: 'FeatureCollection', features: [] })
    }
    tip.value = TIP_IDLE
  }

  function onMapClick(e) {
    if (!activeTool.value) return
    const pt = [e.lngLat.lng, e.lngLat.lat]
    points.push(pt)
    updateLayers()

    // 测距时在每个转折点标注累计段距离
    if (activeTool.value === 'distance' && points.length > 1) {
      const line = window.turf.lineString(points)
      addBadge(pt, formatDistance(window.turf.length(line, { units: 'kilometers' })))
    }
  }

  function onMouseMove(e) {
    if (!activeTool.value || points.length === 0) return
    rubberPoint = [e.lngLat.lng, e.lngLat.lat]
    updateLayers()
  }

  function onDblClick(e) {
    if (!activeTool.value || points.length < 2) return
    e.preventDefault()

    if (activeTool.value === 'distance') {
      const totalKm = window.turf.length(window.turf.lineString(points), { units: 'kilometers' })
      addBadge(points[points.length - 1], '总长: ' + formatDistance(totalKm), true)
    } else if (activeTool.value === 'area' && points.length >= 3) {
      const poly = window.turf.polygon([points.concat([points[0]])])
      const areaSqM = window.turf.area(poly)
      const areaText = areaSqM >= 1000000
        ? '总面积: ' + (areaSqM / 1000000).toFixed(3) + ' km²'
        : '总面积: ' + Math.round(areaSqM) + ' m² (' + (areaSqM * 0.0015).toFixed(2) + ' 亩)'
      addBadge(window.turf.center(poly).geometry.coordinates, areaText, true)
    }

    stop()
  }

  // 地图实例就绪后调用一次（量算事件与 measure-source 都挂在实例上）
  function bind() {
    const map = getMap?.()
    if (!map || bound) return
    bound = true
    setupSource(map)
    map.on('click', onMapClick)
    map.on('mousemove', onMouseMove)
    map.on('dblclick', onDblClick)
  }

  function dispose() {
    const map = getMap?.()
    if (map && bound) {
      map.off('click', onMapClick)
      map.off('mousemove', onMouseMove)
      map.off('dblclick', onDblClick)
      if (map.getCanvas()) map.getCanvas().style.cursor = ''
    }
    bound = false
    activeTool.value = null
    mode = null
    rubberPoint = null
    points = []
    badges.forEach((m) => {
      try { m.remove() } catch (e) { }
    })
    badges.length = 0
  }

  return { activeTool, tip, bind, start, stop, toggle, clear, dispose }
}