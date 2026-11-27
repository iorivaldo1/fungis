import { ref, computed } from 'vue'

/**
 * 矢量图层注册表（SHP / JSON 共用）
 *
 * 原实现：fungis_maplibre_tools.js 的 addGeoJsonLayer / removeShpLayer / removeJsonLayer /
 * renderShpLayerList / renderJsonLayerList / _renderGenericLayerList，用 jQuery 拼卡片 DOM。
 * 现改为状态驱动：卡片由 VectorLayerList.vue 的 v-for 渲染，本模块只管
 * 「记录」与「MapLibre source/layer」两端。
 *
 * 记录只存纯数据（不带 geojson，避免大数据被 Vue 深代理），source/layer 的 id
 * 单独放在 Map 里按 id 挂摘。
 */

const PALETTE = ['#38bdf8', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#eab308']

// 显隐需要同步的四个图层（label 图层按需创建，未创建时跳过）
const TOGGLE_KEYS = ['fillId', 'lineId', 'circleId', 'labelId']

export function useVectorLayers({ getMap } = {}) {
  const layers = ref([])
  const handles = new Map()
  let shpCounter = 1
  let jsonCounter = 1

  const shpLayers = computed(() => layers.value.filter((l) => l.kind === 'shp'))
  const jsonLayers = computed(() => layers.value.filter((l) => l.kind === 'json'))

  const find = (id) => layers.value.find((l) => l.id === id)

  function add(kind, geojson, name) {
    if (!geojson || !geojson.features || !geojson.features.length) {
      alert(name + ' 中未提取到有效几何要素')
      return null
    }
    const map = getMap?.()
    if (!map) {
      alert(name + ' 加载失败：地图尚未就绪')
      return null
    }

    const id = (kind === 'shp' ? 'shp_' : 'json_') + (kind === 'shp' ? shpCounter++ : jsonCounter++)
    const srcId = 'src_' + id
    const fillId = 'fill_' + id
    const lineId = 'line_' + id
    const circleId = 'circle_' + id
    const labelId = 'label_' + id
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)]

    map.addSource(srcId, { type: 'geojson', data: geojson })

    map.addLayer({
      id: fillId,
      type: 'fill',
      source: srcId,
      paint: { 'fill-color': color, 'fill-opacity': 0.35 },
      filter: ['==', '$type', 'Polygon']
    })

    map.addLayer({
      id: lineId,
      type: 'line',
      source: srcId,
      paint: { 'line-color': color, 'line-width': 2 }
    })

    map.addLayer({
      id: circleId,
      type: 'circle',
      source: srcId,
      paint: {
        'circle-color': color,
        'circle-radius': 5,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 1.5
      },
      filter: ['==', '$type', 'Point']
    })

    // 计算 BoundingBox 并聚焦视野
    let bbox = null
    if (window.turf && window.turf.bbox) {
      try {
        bbox = window.turf.bbox(geojson)
        map.fitBounds(bbox, { padding: 60, maxZoom: 16 })
      } catch (e) { }
    }

    handles.set(id, { srcId, fillId, lineId, circleId, labelId })
    layers.value.push({
      id,
      kind,
      name,
      color,
      visible: true,
      propFields: Object.keys(geojson.features[0].properties || {}),
      labelField: '',
      bbox
    })

    // 取回数组里的响应式代理，后续 mutate 才能触发视图更新
    return layers.value[layers.value.length - 1]
  }

  function setVisible(id, visible) {
    const map = getMap?.()
    const handle = handles.get(id)
    const record = find(id)
    if (!map || !handle || !record) return
    record.visible = visible
    const visibility = visible ? 'visible' : 'none'
    TOGGLE_KEYS.forEach((key) => {
      if (map.getLayer(handle[key])) map.setLayoutProperty(handle[key], 'visibility', visibility)
    })
  }

  function focus(id) {
    const map = getMap?.()
    const record = find(id)
    if (!map || !record || !record.bbox) return
    map.fitBounds(record.bbox, { padding: 60, maxZoom: 16 })
  }

  // 属性标注：换字段时先摘旧 label 图层再按需重建
  function setLabelField(id, field) {
    const map = getMap?.()
    const handle = handles.get(id)
    const record = find(id)
    if (!map || !handle || !record) return
    record.labelField = field
    if (map.getLayer(handle.labelId)) map.removeLayer(handle.labelId)
    if (!field) return
    map.addLayer({
      id: handle.labelId,
      type: 'symbol',
      source: handle.srcId,
      layout: {
        'text-field': ['get', field],
        'text-size': 11,
        'text-anchor': 'center',
        'text-allow-overlap': false
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': '#0f172a',
        'text-halo-width': 1.5
      }
    })
  }

  function remove(id) {
    const map = getMap?.()
    const handle = handles.get(id)
    if (!handle) return
    if (map) {
      // 倒序摘除，label 在最上层
      ['labelId', 'circleId', 'lineId', 'fillId'].forEach((key) => {
        if (map.getLayer(handle[key])) map.removeLayer(handle[key])
      })
      if (map.getSource(handle.srcId)) map.removeSource(handle.srcId)
    }
    handles.delete(id)
    layers.value = layers.value.filter((l) => l.id !== id)
  }

  function clearAll(kind) {
    layers.value.filter((l) => l.kind === kind).forEach((l) => remove(l.id))
  }

  function dispose() {
    layers.value.slice().forEach((l) => remove(l.id))
    handles.clear()
  }

  return { shpLayers, jsonLayers, add, remove, clearAll, setVisible, focus, setLabelField, dispose }
}