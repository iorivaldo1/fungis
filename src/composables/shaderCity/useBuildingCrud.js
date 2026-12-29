import { ref, computed } from 'vue'
import {
  BUILDING_MIN_ZOOM,
  BUILDING_HIGHLIGHT_LAYER_ID,
  DYNAMIC_BUILDING_SOURCE_ID,
  DYNAMIC_BUILDING_LAYER_NAME,
  DYNAMIC_BUILDING_PICKABLE_LAYER_IDS,
  DEFAULT_BUILDING_HEIGHT,
  refreshDynamicBuildingTiles,
  setHiddenBuildingIds
} from '@/utils/map3d'
import { describeBuildingStyleByFloors } from '@/utils/buildingFacades'
import {
  fetchBuildingDetail,
  createBuilding,
  updateBuilding,
  deleteBuilding,
  restoreBuilding
} from '@/utils/buildingApi'
import {
  BUILDING_MIN_AREA_SQM,
  BUILDING_MAX_AREA_SQM,
  buildOrientedRectRing,
  computeRingAreaSqm,
  hasSelfIntersection,
  extractEditableRing,
  buildGeoJsonFromRing,
  translateRing,
  translateExtraRings,
  computeRingMidpoints
} from '@/utils/buildingGeometry'

const DRAFT_SOURCE_ID = 'building-draft-source'
const DRAFT_HANDLES_SOURCE_ID = 'building-draft-handles-source'
const DRAFT_FILL_LAYER_ID = 'building-draft-fill'
const DRAFT_EXTRUSION_LAYER_ID = 'building-draft-extrusion'
const DRAFT_LINE_LAYER_ID = 'building-draft-line'
const DRAFT_MIDPOINTS_LAYER_ID = 'building-draft-midpoints'
const DRAFT_VERTICES_LAYER_ID = 'building-draft-vertices'

const DRAFT_LAYER_IDS = [
  DRAFT_FILL_LAYER_ID,
  DRAFT_EXTRUSION_LAYER_ID,
  DRAFT_LINE_LAYER_ID,
  DRAFT_MIDPOINTS_LAYER_ID,
  DRAFT_VERTICES_LAYER_ID
]

const DEFAULT_CREATE_FLOORS = 6
const DEFAULT_EDIT_ZOOM = 16.5
const CLOSE_SNAP_PX = 12
const UNDO_DELETE_TTL_MS = 10000

const EMPTY_FC = { type: 'FeatureCollection', features: [] }

function getDraftPalette(isNight) {
  if (isNight) {
    return {
      fillColor: '#34d399',
      extrusionColor: '#34d399',
      lineColor: '#6ee7b7',
      vertexFill: '#051c19',
      vertexStroke: '#6ee7b7',
      midpointFill: 'rgba(110, 231, 183, 0.72)',
      midpointStroke: '#051c19',
      invalidColor: '#f87171'
    }
  }
  return {
    fillColor: '#2563eb',
    extrusionColor: '#3b82f6',
    lineColor: '#1d4ed8',
    vertexFill: '#ffffff',
    vertexStroke: '#1d4ed8',
    midpointFill: 'rgba(37, 99, 235, 0.65)',
    midpointStroke: '#ffffff',
    invalidColor: '#dc2626'
  }
}

export function useBuildingCrud({
  getMap,
  isNight3D,
  ensureBuildingModeReady,
  showTip
} = {}) {
  const isEditingBuilding = ref(false)
  /** 'select' | 'draw-rect' | 'draw-polygon' | 'edit-geometry' */
  const editTool = ref('select')
  /** null | 'selected' | 'creating' | 'edit-geometry' */
  const cardMode = ref(null)
  const isBusy = ref(false)
  const busyText = ref('')
  const isTopDownView = ref(false)

  const selectedBuilding = ref(null)
  const selectedBuildingId = ref(null)

  const draftBuilding = ref(null)
  const drawPointCount = ref(0)
  const lastDeletedBuilding = ref(null)

  const selectedBuildingStyleLabel = computed(() =>
    selectedBuilding.value ? describeBuildingStyleByFloors(selectedBuilding.value.floors) : ''
  )
  const draftBuildingStyleLabel = computed(() =>
    draftBuilding.value ? describeBuildingStyleByFloors(draftBuilding.value.floors) : ''
  )

  // 非响应式几何/拖拽运行时状态
  let draftRing = [] // 开放顶点数组 [[lng, lat], ...]
  let draftInnerRings = []
  let draftExtraPolygons = []
  let drawPoints = [] // 绘制进行中的点击序列
  let hoverPoint = null // 鼠标当前经纬度
  let savedCamera = null // { pitch, bearing }

  const hiddenIds = new Set()
  let undoTimer = null
  let isListenersBound = false

  // 拖拽状态：{ kind: 'vertex' | 'midpoint' | 'move', index?, startLngLat?, origRing?, origInner?, origExtra? }
  let dragState = null
  let suppressNextClick = false

  const clampFloors = (val) => {
    const num = parseInt(val, 10)
    if (Number.isNaN(num) || num < 1) return 1
    return Math.min(150, num)
  }

  const calcHeight = (floors) => parseFloat((floors * 3.0).toFixed(1))

  const getMapSafe = () => (typeof getMap === 'function' ? getMap() : null)

  // =====================================================================
  // 草稿图层挂载与日夜主题同步
  // =====================================================================
  function syncDraftExtrusionOpacity() {
    const map = getMapSafe()
    if (!map || !map.getLayer(DRAFT_EXTRUSION_LAYER_ID)) return
    const pitch = typeof map.getPitch === 'function' ? map.getPitch() : 0
    const isTop = pitch < 5
    isTopDownView.value = isTop
    try {
      // 俯视编辑时降低拉伸体透明度，避免遮挡顶点与边中点拖拽手柄
      map.setPaintProperty(DRAFT_EXTRUSION_LAYER_ID, 'fill-extrusion-opacity', isTop ? 0.14 : 0.72)
    } catch {}
  }

  function syncDraftTheme(isNight = Boolean(isNight3D && isNight3D.value)) {
    const map = getMapSafe()
    if (!map) return
    const palette = getDraftPalette(isNight)
    const isInvalid = Boolean(draftBuilding.value && draftBuilding.value.isSelfIntersecting)
    const accent = isInvalid ? palette.invalidColor : palette.fillColor
    const lineAccent = isInvalid ? palette.invalidColor : palette.lineColor
    const extAccent = isInvalid ? palette.invalidColor : palette.extrusionColor

    try {
      if (map.getLayer(DRAFT_FILL_LAYER_ID)) {
        map.setPaintProperty(DRAFT_FILL_LAYER_ID, 'fill-color', accent)
      }
      if (map.getLayer(DRAFT_EXTRUSION_LAYER_ID)) {
        map.setPaintProperty(DRAFT_EXTRUSION_LAYER_ID, 'fill-extrusion-color', extAccent)
      }
      if (map.getLayer(DRAFT_LINE_LAYER_ID)) {
        map.setPaintProperty(DRAFT_LINE_LAYER_ID, 'line-color', lineAccent)
      }
      if (map.getLayer(DRAFT_VERTICES_LAYER_ID)) {
        map.setPaintProperty(DRAFT_VERTICES_LAYER_ID, 'circle-color', palette.vertexFill)
        map.setPaintProperty(DRAFT_VERTICES_LAYER_ID, 'circle-stroke-color', isInvalid ? palette.invalidColor : palette.vertexStroke)
      }
      if (map.getLayer(DRAFT_MIDPOINTS_LAYER_ID)) {
        map.setPaintProperty(DRAFT_MIDPOINTS_LAYER_ID, 'circle-color', palette.midpointFill)
        map.setPaintProperty(DRAFT_MIDPOINTS_LAYER_ID, 'circle-stroke-color', palette.midpointStroke)
      }
    } catch {}
  }

  function mountDraftLayers() {
    const map = getMapSafe()
    if (!map) return
    const palette = getDraftPalette(Boolean(isNight3D && isNight3D.value))

    if (!map.getSource(DRAFT_SOURCE_ID)) {
      map.addSource(DRAFT_SOURCE_ID, { type: 'geojson', data: EMPTY_FC })
    }
    if (!map.getSource(DRAFT_HANDLES_SOURCE_ID)) {
      map.addSource(DRAFT_HANDLES_SOURCE_ID, { type: 'geojson', data: EMPTY_FC })
    }

    if (!map.getLayer(DRAFT_FILL_LAYER_ID)) {
      map.addLayer({
        id: DRAFT_FILL_LAYER_ID,
        type: 'fill',
        source: DRAFT_SOURCE_ID,
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: {
          'fill-color': palette.fillColor,
          'fill-opacity': 0.28
        }
      })
    }

    if (!map.getLayer(DRAFT_EXTRUSION_LAYER_ID)) {
      map.addLayer({
        id: DRAFT_EXTRUSION_LAYER_ID,
        type: 'fill-extrusion',
        source: DRAFT_SOURCE_ID,
        filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['>', ['coalesce', ['get', 'height'], 0], 0]],
        paint: {
          'fill-extrusion-color': palette.extrusionColor,
          'fill-extrusion-base': 0,
          'fill-extrusion-height': ['coalesce', ['get', 'height'], 0],
          'fill-extrusion-opacity': 0.14,
          'fill-extrusion-vertical-gradient': true
        }
      })
    }

    if (!map.getLayer(DRAFT_LINE_LAYER_ID)) {
      map.addLayer({
        id: DRAFT_LINE_LAYER_ID,
        type: 'line',
        source: DRAFT_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round'
        },
        paint: {
          'line-color': palette.lineColor,
          'line-width': 2.6,
          'line-dasharray': [2, 1]
        }
      })
    }

    if (!map.getLayer(DRAFT_MIDPOINTS_LAYER_ID)) {
      map.addLayer({
        id: DRAFT_MIDPOINTS_LAYER_ID,
        type: 'circle',
        source: DRAFT_HANDLES_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'midpoint'],
        paint: {
          'circle-radius': 5,
          'circle-color': palette.midpointFill,
          'circle-stroke-color': palette.midpointStroke,
          'circle-stroke-width': 1.5
        }
      })
    }

    if (!map.getLayer(DRAFT_VERTICES_LAYER_ID)) {
      map.addLayer({
        id: DRAFT_VERTICES_LAYER_ID,
        type: 'circle',
        source: DRAFT_HANDLES_SOURCE_ID,
        filter: ['==', ['get', 'kind'], 'vertex'],
        paint: {
          'circle-radius': 7,
          'circle-color': palette.vertexFill,
          'circle-stroke-color': palette.vertexStroke,
          'circle-stroke-width': 2.5
        }
      })
    }

    syncDraftExtrusionOpacity()
    syncDraftTheme()
    renderDraftGeometry()
  }

  function clearDraftSources() {
    const map = getMapSafe()
    if (!map) return
    const src = map.getSource(DRAFT_SOURCE_ID)
    if (src) src.setData(EMPTY_FC)
    const hSrc = map.getSource(DRAFT_HANDLES_SOURCE_ID)
    if (hSrc) hSrc.setData(EMPTY_FC)
  }

  function updateDraftMetrics() {
    if (!draftBuilding.value) return
    const areaSqm = computeRingAreaSqm(draftRing)
    const isSelfIntersecting = hasSelfIntersection(draftRing)
    draftBuilding.value.areaSqm = Math.round(areaSqm)
    draftBuilding.value.vertexCount = draftRing.length
    draftBuilding.value.isSelfIntersecting = isSelfIntersecting
    syncDraftTheme()
  }

  function renderDraftGeometry() {
    const map = getMapSafe()
    if (!map) return
    const src = map.getSource(DRAFT_SOURCE_ID)
    const hSrc = map.getSource(DRAFT_HANDLES_SOURCE_ID)
    if (!src || !hSrc) return

    const draftFeatures = []
    const handleFeatures = []

    // 1. 已成形的草稿（creating / edit-geometry 阶段）
    if (draftRing.length >= 3 && (cardMode.value === 'creating' || cardMode.value === 'edit-geometry')) {
      const geom = buildGeoJsonFromRing(draftRing, draftInnerRings, draftExtraPolygons)
      const h = draftBuilding.value ? draftBuilding.value.height : 0
      if (geom) {
        draftFeatures.push({
          type: 'Feature',
          properties: { height: h },
          geometry: geom
        })
        const closed = [...draftRing, draftRing[0]]
        draftFeatures.push({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: closed }
        })
      }

      draftRing.forEach((pt, idx) => {
        handleFeatures.push({
          type: 'Feature',
          properties: { kind: 'vertex', index: idx },
          geometry: { type: 'Point', coordinates: pt }
        })
      })
      computeRingMidpoints(draftRing).forEach((mp) => {
        handleFeatures.push({
          type: 'Feature',
          properties: { kind: 'midpoint', insertAfterIndex: mp.insertAfterIndex },
          geometry: { type: 'Point', coordinates: [mp.lng, mp.lat] }
        })
      })
    } else if (editTool.value === 'draw-rect' && drawPoints.length > 0) {
      // 2. 定向矩形绘制预览
      if (drawPoints.length === 1 && hoverPoint) {
        draftFeatures.push({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: [drawPoints[0], hoverPoint] }
        })
      } else if (drawPoints.length === 2 && hoverPoint) {
        const previewRing = buildOrientedRectRing(drawPoints[0], drawPoints[1], hoverPoint)
        if (previewRing.length === 4) {
          const closed = [...previewRing, previewRing[0]]
          draftFeatures.push({
            type: 'Feature',
            properties: { height: 0 },
            geometry: { type: 'Polygon', coordinates: [closed] }
          })
          draftFeatures.push({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: closed }
          })
        } else {
          draftFeatures.push({
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: [drawPoints[0], drawPoints[1]] }
          })
        }
      }
      drawPoints.forEach((pt, idx) => {
        handleFeatures.push({
          type: 'Feature',
          properties: { kind: 'vertex', index: idx },
          geometry: { type: 'Point', coordinates: pt }
        })
      })
    } else if (editTool.value === 'draw-polygon' && drawPoints.length > 0) {
      // 3. 自由多边形绘制预览
      const pts = hoverPoint ? [...drawPoints, hoverPoint] : [...drawPoints]
      if (pts.length >= 2) {
        draftFeatures.push({
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: pts }
        })
      }
      if (pts.length >= 3) {
        draftFeatures.push({
          type: 'Feature',
          properties: { height: 0 },
          geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] }
        })
      }
      drawPoints.forEach((pt, idx) => {
        handleFeatures.push({
          type: 'Feature',
          properties: { kind: 'vertex', index: idx },
          geometry: { type: 'Point', coordinates: pt }
        })
      })
    }

    src.setData({ type: 'FeatureCollection', features: draftFeatures })
    hSrc.setData({ type: 'FeatureCollection', features: handleFeatures })
  }

  // =====================================================================
  // 高亮、隐藏与相机辅助
  // =====================================================================
  function syncSelectedHighlightFilter(featureId) {
    const map = getMapSafe()
    if (!map || !map.getLayer(BUILDING_HIGHLIGHT_LAYER_ID)) return
    try {
      if (featureId === null || featureId === undefined) {
        map.setFilter(BUILDING_HIGHLIGHT_LAYER_ID, ['==', ['id'], -1])
      } else {
        const numericId = Number(featureId)
        map.setFilter(
          BUILDING_HIGHLIGHT_LAYER_ID,
          ['==', ['id'], Number.isNaN(numericId) ? featureId : numericId]
        )
      }
    } catch {}
  }

  function applyHiddenIds() {
    const map = getMapSafe()
    if (!map) return
    setHiddenBuildingIds(map, Array.from(hiddenIds))
  }

  function enterTopDownCamera() {
    const map = getMapSafe()
    if (!map) return
    const curPitch = map.getPitch()
    const curBearing = map.getBearing()
    if (!savedCamera && curPitch >= 5) {
      savedCamera = { pitch: curPitch, bearing: curBearing }
    }
    map.easeTo({
      pitch: 0,
      zoom: Math.max(map.getZoom(), DEFAULT_EDIT_ZOOM),
      duration: 450
    })
    isTopDownView.value = true
  }

  function restore3DCamera() {
    const map = getMapSafe()
    if (!map) return
    const targetPitch = savedCamera ? savedCamera.pitch : 50
    const targetBearing = savedCamera ? savedCamera.bearing : -12
    map.easeTo({
      pitch: targetPitch,
      bearing: targetBearing,
      duration: 450
    })
    isTopDownView.value = false
  }

  function toggleTopDownView() {
    const map = getMapSafe()
    if (!map) return
    if (map.getPitch() < 5) {
      restore3DCamera()
    } else {
      enterTopDownCamera()
    }
  }

  function waitForMapIdle(timeoutMs = 1200) {
    const map = getMapSafe()
    if (!map) return Promise.resolve()
    return new Promise((resolve) => {
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(timer)
        try {
          map.off('idle', finish)
        } catch {}
        resolve()
      }
      const timer = setTimeout(finish, timeoutMs)
      map.once('idle', finish)
    })
  }

  function restoreMapInteractions() {
    const map = getMapSafe()
    if (!map) return
    dragState = null
    try {
      if (map.dragPan && !map.dragPan.isEnabled()) map.dragPan.enable()
      if (map.doubleClickZoom && !map.doubleClickZoom.isEnabled()) map.doubleClickZoom.enable()
      map.getCanvas().style.cursor = ''
    } catch {}
  }

  function updateDoubleClickZoomForTool() {
    const map = getMapSafe()
    if (!map || !map.doubleClickZoom) return
    if (isEditingBuilding.value && editTool.value === 'draw-polygon' && !cardMode.value) {
      map.doubleClickZoom.disable()
    } else {
      map.doubleClickZoom.enable()
    }
  }

  function resetDraftState({ unhideGid = null } = {}) {
    if (unhideGid !== null && unhideGid !== undefined) {
      hiddenIds.delete(String(unhideGid))
      applyHiddenIds()
    }
    draftRing = []
    draftInnerRings = []
    draftExtraPolygons = []
    drawPoints = []
    drawPointCount.value = 0
    hoverPoint = null
    draftBuilding.value = null
    restoreMapInteractions()
    clearDraftSources()
    syncDraftTheme()
  }

  function closeSelectionCard() {
    const map = getMapSafe()
    if (selectedBuildingId.value !== null && map) {
      try {
        map.setFeatureState(
          {
            source: DYNAMIC_BUILDING_SOURCE_ID,
            sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
            id: selectedBuildingId.value
          },
          { selected: false }
        )
      } catch {}
    }
    syncSelectedHighlightFilter(null)
    selectedBuildingId.value = null
    selectedBuilding.value = null
    if (cardMode.value === 'selected') {
      cardMode.value = null
    }
  }

  // =====================================================================
  // 工具模式切换
  // =====================================================================
  function setEditTool(nextTool) {
    if (isBusy.value) return
    const prevDraftGid = cardMode.value === 'edit-geometry' && draftBuilding.value ? draftBuilding.value.gid : null
    if (prevDraftGid !== null) {
      resetDraftState({ unhideGid: prevDraftGid })
    } else {
      resetDraftState()
    }

    if (nextTool !== 'select') {
      closeSelectionCard()
    }

    cardMode.value = null
    editTool.value = nextTool
    updateDoubleClickZoomForTool()

    const map = getMapSafe()
    if (map) {
      if (nextTool === 'draw-rect' || nextTool === 'draw-polygon') {
        map.getCanvas().style.cursor = 'crosshair'
        enterTopDownCamera()
      } else {
        map.getCanvas().style.cursor = ''
      }
    }

    if (nextTool === 'draw-rect') {
      showTip?.('矩形绘制：点击第1点 → 第2点定边向 → 第3点拉宽度')
    } else if (nextTool === 'draw-polygon') {
      showTip?.('多边形绘制：依次点击顶点，双击/点首点/回车闭合')
    }
  }

  function toggleBuildingEdit() {
    if (isBusy.value) return
    if (isEditingBuilding.value) {
      exitBuildingEdit()
    } else {
      enterBuildingEdit()
    }
  }

  function enterBuildingEdit() {
    const map = getMapSafe()
    isEditingBuilding.value = true
    editTool.value = 'select'
    cardMode.value = null
    mountDraftLayers()
    if (map) {
      if (map.getZoom() < BUILDING_MIN_ZOOM) {
        map.easeTo({ zoom: Math.max(map.getZoom(), 15.6), duration: 600 })
      }
    }
    const switchedMode = ensureBuildingModeReady?.()
    if (switchedMode) {
      showTip?.('已切回真实高度模式，可选择/新增/编辑/删除建筑')
    } else {
      showTip?.('已开启建筑编辑：点击建筑修改，或使用顶部工具新增')
    }
  }

  function exitBuildingEdit() {
    if (isBusy.value) return
    const prevDraftGid = cardMode.value === 'edit-geometry' && draftBuilding.value ? draftBuilding.value.gid : null
    resetDraftState({ unhideGid: prevDraftGid })
    closeSelectionCard()
    cardMode.value = null
    editTool.value = 'select'
    isEditingBuilding.value = false
    updateDoubleClickZoomForTool()
    restoreMapInteractions()
    if (savedCamera) {
      restore3DCamera()
      savedCamera = null
    }
  }

  // =====================================================================
  // 建筑选择与草稿完成
  // =====================================================================
  function selectBuildingFromFeature(feature) {
    const map = getMapSafe()
    if (!map || !feature) return
    const rawId = feature.id != null ? feature.id : (feature.properties && feature.properties.gid)
    if (rawId === null || rawId === undefined) return

    const gid = String(rawId)
    const props = feature.properties || {}
    const featState =
      feature.id != null
        ? map.getFeatureState({
            source: DYNAMIC_BUILDING_SOURCE_ID,
            sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
            id: feature.id
          })
        : null

    const currentHeight = parseFloat(featState?.height ?? props.height) || DEFAULT_BUILDING_HEIGHT
    const currentFloors =
      parseInt(featState?.floors ?? props.floors, 10) || Math.max(1, Math.round(currentHeight / 3))

    if (selectedBuildingId.value !== null) {
      try {
        map.setFeatureState(
          {
            source: DYNAMIC_BUILDING_SOURCE_ID,
            sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
            id: selectedBuildingId.value
          },
          { selected: false }
        )
      } catch {}
    }

    selectedBuildingId.value = feature.id != null ? feature.id : gid
    selectedBuilding.value = {
      gid,
      height: currentHeight,
      floors: currentFloors,
      height_src: featState?.floors != null ? 'edited' : (props.height_src || 'baked')
    }
    cardMode.value = 'selected'

    try {
      map.setFeatureState(
        {
          source: DYNAMIC_BUILDING_SOURCE_ID,
          sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
          id: selectedBuildingId.value
        },
        { selected: true }
      )
    } catch {}
    syncSelectedHighlightFilter(selectedBuildingId.value)
  }

  function finishDrawingToDraft(ring) {
    if (!ring || ring.length < 3) {
      showTip?.('顶点数不足，至少需要 3 个有效顶点')
      return
    }
    const areaSqm = computeRingAreaSqm(ring)
    if (areaSqm < BUILDING_MIN_AREA_SQM) {
      showTip?.(`建筑占地面积过小（${areaSqm.toFixed(1)}㎡），请画大一些`)
      return
    }
    if (areaSqm > BUILDING_MAX_AREA_SQM) {
      showTip?.(`建筑占地面积过大（${Math.round(areaSqm)}㎡），上限 500,000㎡`)
      return
    }

    draftRing = ring.map((pt) => [pt[0], pt[1]])
    draftInnerRings = []
    draftExtraPolygons = []
    drawPoints = []
    drawPointCount.value = 0
    hoverPoint = null

    draftBuilding.value = {
      gid: null,
      floors: DEFAULT_CREATE_FLOORS,
      height: calcHeight(DEFAULT_CREATE_FLOORS),
      areaSqm: Math.round(areaSqm),
      vertexCount: draftRing.length,
      isSelfIntersecting: hasSelfIntersection(draftRing)
    }
    cardMode.value = 'creating'
    updateDoubleClickZoomForTool()
    const map = getMapSafe()
    if (map) map.getCanvas().style.cursor = ''
    renderDraftGeometry()
    syncDraftTheme()
  }

  async function startEditSelectedGeometry() {
    if (isBusy.value || !selectedBuilding.value) return
    const target = { ...selectedBuilding.value }
    isBusy.value = true
    busyText.value = '读取精确轮廓...'
    try {
      const detail = await fetchBuildingDetail(target.gid)
      if (!detail || !detail.geojson) {
        showTip?.('未获取到该建筑的完整几何轮廓')
        return
      }
      const { ring, innerRings, extraPolygons } = extractEditableRing(detail.geojson)
      if (ring.length < 3) {
        showTip?.('该建筑几何结构无法直接编辑')
        return
      }

      closeSelectionCard()
      hiddenIds.add(String(target.gid))
      applyHiddenIds()

      draftRing = ring
      draftInnerRings = innerRings
      draftExtraPolygons = extraPolygons
      const floors = clampFloors(detail.floors ?? target.floors)
      const height = Number(detail.height) > 0 ? parseFloat(Number(detail.height).toFixed(1)) : calcHeight(floors)

      draftBuilding.value = {
        gid: String(target.gid),
        floors,
        height,
        height_src: detail.height_src || target.height_src,
        areaSqm: Math.round(computeRingAreaSqm(draftRing)),
        vertexCount: draftRing.length,
        isSelfIntersecting: hasSelfIntersection(draftRing)
      }
      editTool.value = 'edit-geometry'
      cardMode.value = 'edit-geometry'
      updateDoubleClickZoomForTool()
      enterTopDownCamera()
      renderDraftGeometry()
      syncDraftTheme()
      showTip?.('可拖拽顶点、拖边中点加点、右键删点或拖建筑整体平移')
    } catch (err) {
      showTip?.(err?.message || '读取建筑轮廓失败')
    } finally {
      isBusy.value = false
      busyText.value = ''
    }
  }

  function cancelDraftOrRedraw() {
    if (isBusy.value) return
    if (cardMode.value === 'creating') {
      const keepTool = editTool.value === 'draw-polygon' ? 'draw-polygon' : 'draw-rect'
      resetDraftState()
      cardMode.value = null
      editTool.value = keepTool
      updateDoubleClickZoomForTool()
      const map = getMapSafe()
      if (map) map.getCanvas().style.cursor = 'crosshair'
      showTip?.('已清空草稿，可重新绘制')
      return
    }
    if (cardMode.value === 'edit-geometry') {
      const gid = draftBuilding.value ? draftBuilding.value.gid : null
      resetDraftState({ unhideGid: gid })
      cardMode.value = null
      editTool.value = 'select'
      updateDoubleClickZoomForTool()
      showTip?.('已取消轮廓编辑')
    }
  }

  // =====================================================================
  // 层数联动控制
  // =====================================================================
  function changeSelectedFloors(delta) {
    if (isBusy.value || !selectedBuilding.value) return
    const next = clampFloors((selectedBuilding.value.floors || 1) + delta)
    selectedBuilding.value.floors = next
    selectedBuilding.value.height = calcHeight(next)
  }

  function setSelectedFloors(val) {
    if (isBusy.value || !selectedBuilding.value) return
    const next = clampFloors(val)
    selectedBuilding.value.floors = next
    selectedBuilding.value.height = calcHeight(next)
  }

  function changeDraftFloors(delta) {
    if (isBusy.value || !draftBuilding.value) return
    const next = clampFloors((draftBuilding.value.floors || 1) + delta)
    draftBuilding.value.floors = next
    draftBuilding.value.height = calcHeight(next)
    renderDraftGeometry()
  }

  function setDraftFloors(val) {
    if (isBusy.value || !draftBuilding.value) return
    const next = clampFloors(val)
    draftBuilding.value.floors = next
    draftBuilding.value.height = calcHeight(next)
    renderDraftGeometry()
  }

  // =====================================================================
  // CRUD 持久化操作
  // =====================================================================
  async function saveSelectedFloors() {
    if (!selectedBuilding.value || isBusy.value) return
    const building = selectedBuilding.value
    const buildingId = selectedBuildingId.value
    const { gid, floors, height } = building

    isBusy.value = true
    busyText.value = '正在保存层数...'
    try {
      const updated = await updateBuilding(gid, { floors, height })
      if (!selectedBuilding.value || selectedBuilding.value.gid !== gid || selectedBuildingId.value !== buildingId) {
        showTip?.('保存成功，但当前选中建筑已切换')
        return
      }
      if (building.height_src !== 'created') {
        building.height_src = (updated && updated.height_src) || 'edited'
      }
      const map = getMapSafe()
      if (map) {
        try {
          map.setFeatureState(
            {
              source: DYNAMIC_BUILDING_SOURCE_ID,
              sourceLayer: DYNAMIC_BUILDING_LAYER_NAME,
              id: buildingId
            },
            { height, floors, selected: true }
          )
        } catch {}
      }
      showTip?.('保存成功！刷新后仍生效')
    } catch (err) {
      showTip?.(err?.message || '保存失败，请重试')
    } finally {
      isBusy.value = false
      busyText.value = ''
    }
  }

  function validateDraftForSave() {
    if (!draftBuilding.value || draftRing.length < 3) {
      showTip?.('请先绘制有效的建筑轮廓')
      return false
    }
    if (hasSelfIntersection(draftRing)) {
      showTip?.('多边形边界存在自相交，请拖动顶点修正后再保存')
      return false
    }
    const areaSqm = computeRingAreaSqm(draftRing)
    if (areaSqm < BUILDING_MIN_AREA_SQM) {
      showTip?.(`建筑占地面积过小（${areaSqm.toFixed(1)}㎡，最小 4㎡）`)
      return false
    }
    if (areaSqm > BUILDING_MAX_AREA_SQM) {
      showTip?.(`建筑占地面积过大（${Math.round(areaSqm)}㎡，上限 500,000㎡）`)
      return false
    }
    return true
  }

  async function saveDraftCreate() {
    if (isBusy.value || !validateDraftForSave()) return
    const geometry = buildGeoJsonFromRing(draftRing, draftInnerRings, draftExtraPolygons)
    if (!geometry) {
      showTip?.('生成 GeoJSON 失败')
      return
    }
    const { floors, height } = draftBuilding.value

    isBusy.value = true
    busyText.value = '正在新增建筑...'
    try {
      const created = await createBuilding({ geometry, floors, height })
      const map = getMapSafe()
      refreshDynamicBuildingTiles(map)
      await waitForMapIdle(1200)
      resetDraftState()
      cardMode.value = null
      editTool.value = 'select'
      updateDoubleClickZoomForTool()
      showTip?.(`新增成功（编号 ${created?.gid ?? ''}）`)
    } catch (err) {
      showTip?.(err?.message || '新增建筑失败')
    } finally {
      isBusy.value = false
      busyText.value = ''
    }
  }

  async function saveDraftUpdateGeometry() {
    if (isBusy.value || !draftBuilding.value || !draftBuilding.value.gid) return
    if (!validateDraftForSave()) return
    const geometry = buildGeoJsonFromRing(draftRing, draftInnerRings, draftExtraPolygons)
    if (!geometry) {
      showTip?.('生成 GeoJSON 失败')
      return
    }
    const { gid, floors, height } = draftBuilding.value

    isBusy.value = true
    busyText.value = '正在保存轮廓...'
    try {
      await updateBuilding(gid, { geometry, floors, height })
      const map = getMapSafe()
      refreshDynamicBuildingTiles(map, { clearIds: [gid] })
      await waitForMapIdle(1200)
      resetDraftState({ unhideGid: gid })
      cardMode.value = null
      editTool.value = 'select'
      updateDoubleClickZoomForTool()
      showTip?.('轮廓与层数已保存！')
    } catch (err) {
      showTip?.(err?.message || '保存轮廓失败')
    } finally {
      isBusy.value = false
      busyText.value = ''
    }
  }

  function clearUndoToast() {
    if (undoTimer) {
      clearTimeout(undoTimer)
      undoTimer = null
    }
    lastDeletedBuilding.value = null
  }

  async function deleteSelectedBuilding() {
    if (isBusy.value || !selectedBuilding.value) return
    const gid = String(selectedBuilding.value.gid)

    isBusy.value = true
    busyText.value = '正在删除建筑...'
    try {
      await deleteBuilding(gid)
      // 乐观隐藏旧 MVT 要素，实现零闪烁消失
      hiddenIds.add(gid)
      applyHiddenIds()
      closeSelectionCard()

      const map = getMapSafe()
      refreshDynamicBuildingTiles(map, { clearIds: [gid] })

      clearUndoToast()
      lastDeletedBuilding.value = { gid }
      undoTimer = setTimeout(() => {
        clearUndoToast()
      }, UNDO_DELETE_TTL_MS)

      await waitForMapIdle(1500)
      hiddenIds.delete(gid)
      applyHiddenIds()
      showTip?.('已删除建筑（10 秒内可点击撤销）')
    } catch (err) {
      hiddenIds.delete(gid)
      applyHiddenIds()
      showTip?.(err?.message || '删除建筑失败')
    } finally {
      isBusy.value = false
      busyText.value = ''
    }
  }

  async function undoLastDelete() {
    if (isBusy.value || !lastDeletedBuilding.value) return
    const gid = lastDeletedBuilding.value.gid
    isBusy.value = true
    busyText.value = '正在恢复建筑...'
    try {
      await restoreBuilding(gid)
      hiddenIds.delete(gid)
      applyHiddenIds()
      const map = getMapSafe()
      refreshDynamicBuildingTiles(map, { clearIds: [gid] })
      clearUndoToast()
      await waitForMapIdle(1200)
      showTip?.(`已恢复建筑 ${gid}`)
    } catch (err) {
      showTip?.(err?.message || '恢复失败')
    } finally {
      isBusy.value = false
      busyText.value = ''
    }
  }

  // =====================================================================
  // 地图鼠标与键盘事件处理
  // =====================================================================
  function handleBuildingEnter() {
    if (!isEditingBuilding.value || editTool.value !== 'select' || cardMode.value === 'creating' || cardMode.value === 'edit-geometry') return
    const map = getMapSafe()
    if (map && !dragState) map.getCanvas().style.cursor = 'pointer'
  }

  function handleBuildingLeave() {
    if (editTool.value !== 'select' || dragState) return
    const map = getMapSafe()
    if (map) map.getCanvas().style.cursor = ''
  }

  function handleMapClick(e) {
    if (suppressNextClick) {
      suppressNextClick = false
      return
    }
    const map = getMapSafe()
    if (!isEditingBuilding.value || isBusy.value || !map) return

    // 1. 矩形 3 点绘制
    if (editTool.value === 'draw-rect' && !cardMode.value) {
      const lngLat = [e.lngLat.lng, e.lngLat.lat]
      if (drawPoints.length === 0) {
        drawPoints = [lngLat]
        drawPointCount.value = 1
        renderDraftGeometry()
        return
      }
      if (drawPoints.length === 1) {
        const p0px = map.project(drawPoints[0])
        if (Math.hypot(e.point.x - p0px.x, e.point.y - p0px.y) < 8) return
        drawPoints = [drawPoints[0], lngLat]
        drawPointCount.value = 2
        renderDraftGeometry()
        return
      }
      if (drawPoints.length === 2) {
        const rectRing = buildOrientedRectRing(drawPoints[0], drawPoints[1], lngLat)
        if (rectRing.length !== 4) {
          showTip?.('宽度过窄，请向垂直方向移动后再点击')
          return
        }
        finishDrawingToDraft(rectRing)
        return
      }
      return
    }

    // 2. 自由多边形绘制
    if (editTool.value === 'draw-polygon' && !cardMode.value) {
      // 点击首个顶点附近时闭合
      if (drawPoints.length >= 3) {
        const firstPx = map.project(drawPoints[0])
        if (Math.hypot(e.point.x - firstPx.x, e.point.y - firstPx.y) <= CLOSE_SNAP_PX) {
          finishDrawingToDraft(drawPoints)
          return
        }
      }
      // 防止连续双击产生重复零距离点
      if (drawPoints.length > 0) {
        const lastPx = map.project(drawPoints[drawPoints.length - 1])
        if (Math.hypot(e.point.x - lastPx.x, e.point.y - lastPx.y) < 4) return
      }
      drawPoints.push([e.lngLat.lng, e.lngLat.lat])
      drawPointCount.value = drawPoints.length
      renderDraftGeometry()
      return
    }

    // 3. 普通选择模式：点选建筑或点击空白取消选择
    if (editTool.value === 'select' && !cardMode.value || (editTool.value === 'select' && cardMode.value === 'selected')) {
      const activeLayers = DYNAMIC_BUILDING_PICKABLE_LAYER_IDS.filter((id) => map.getLayer(id))
      if (!activeLayers.length) return
      const features = map.queryRenderedFeatures(e.point, { layers: activeLayers })
      if (features && features.length > 0) {
        selectBuildingFromFeature(features[0])
      } else {
        closeSelectionCard()
      }
    }
  }

  function handleMapDblClick(e) {
    if (!isEditingBuilding.value || isBusy.value) return
    if (editTool.value === 'draw-polygon' && !cardMode.value) {
      if (e.preventDefault) e.preventDefault()
      if (drawPoints.length >= 3) {
        finishDrawingToDraft(drawPoints)
      }
    }
  }

  function handleMapMouseMove(e) {
    const map = getMapSafe()
    if (!isEditingBuilding.value || !map) return

    // 拖拽顶点 / 边中点 / 整体平移
    if (dragState) {
      const lng = e.lngLat.lng
      const lat = e.lngLat.lat
      if (dragState.kind === 'vertex') {
        draftRing[dragState.index] = [lng, lat]
      } else if (dragState.kind === 'move') {
        const dLng = lng - dragState.startLngLat[0]
        const dLat = lat - dragState.startLngLat[1]
        draftRing = translateRing(dragState.origRing, dLng, dLat)
        const shifted = translateExtraRings(dragState.origInner, dragState.origExtra, dLng, dLat)
        draftInnerRings = shifted.innerRings
        draftExtraPolygons = shifted.extraPolygons
      }
      updateDraftMetrics()
      renderDraftGeometry()
      return
    }

    // 绘制中实时更新橡皮筋
    if (!cardMode.value && (editTool.value === 'draw-rect' || editTool.value === 'draw-polygon') && drawPoints.length > 0) {
      hoverPoint = [e.lngLat.lng, e.lngLat.lat]
      renderDraftGeometry()
      return
    }

    // 草稿态悬停手柄光标提示
    if ((cardMode.value === 'creating' || cardMode.value === 'edit-geometry') && draftRing.length >= 3) {
      const vLayers = [DRAFT_VERTICES_LAYER_ID, DRAFT_MIDPOINTS_LAYER_ID].filter((id) => map.getLayer(id))
      if (vLayers.length) {
        const hits = map.queryRenderedFeatures(e.point, { layers: vLayers })
        if (hits && hits.length > 0) {
          map.getCanvas().style.cursor = 'grab'
          return
        }
      }
      const fLayers = [DRAFT_FILL_LAYER_ID, DRAFT_EXTRUSION_LAYER_ID].filter((id) => map.getLayer(id))
      if (fLayers.length) {
        const hits = map.queryRenderedFeatures(e.point, { layers: fLayers })
        if (hits && hits.length > 0) {
          map.getCanvas().style.cursor = 'move'
          return
        }
      }
      map.getCanvas().style.cursor = ''
    }
  }

  function handleMapMouseDown(e) {
    const map = getMapSafe()
    if (!isEditingBuilding.value || isBusy.value || !map) return
    if (e.originalEvent && e.originalEvent.button !== 0) return
    if (cardMode.value !== 'creating' && cardMode.value !== 'edit-geometry') return
    if (draftRing.length < 3) return

    // 1. 命中顶点手柄 -> 拖拽顶点
    if (map.getLayer(DRAFT_VERTICES_LAYER_ID)) {
      const vHits = map.queryRenderedFeatures(e.point, { layers: [DRAFT_VERTICES_LAYER_ID] })
      if (vHits && vHits.length > 0) {
        const idx = Number(vHits[0].properties.index)
        if (Number.isInteger(idx) && idx >= 0 && idx < draftRing.length) {
          e.preventDefault()
          map.dragPan.disable()
          map.getCanvas().style.cursor = 'grabbing'
          dragState = { kind: 'vertex', index: idx }
          return
        }
      }
    }

    // 2. 命中边中点手柄 -> 插入新顶点并立即拖拽
    if (map.getLayer(DRAFT_MIDPOINTS_LAYER_ID)) {
      const mHits = map.queryRenderedFeatures(e.point, { layers: [DRAFT_MIDPOINTS_LAYER_ID] })
      if (mHits && mHits.length > 0) {
        const afterIdx = Number(mHits[0].properties.insertAfterIndex)
        if (Number.isInteger(afterIdx) && afterIdx >= 0 && afterIdx < draftRing.length) {
          e.preventDefault()
          const insertIdx = afterIdx + 1
          draftRing.splice(insertIdx, 0, [e.lngLat.lng, e.lngLat.lat])
          map.dragPan.disable()
          map.getCanvas().style.cursor = 'grabbing'
          dragState = { kind: 'vertex', index: insertIdx }
          updateDraftMetrics()
          renderDraftGeometry()
          return
        }
      }
    }

    // 3. 命中草稿本体 -> 整块平移
    const bodyLayers = [DRAFT_FILL_LAYER_ID, DRAFT_EXTRUSION_LAYER_ID].filter((id) => map.getLayer(id))
    if (bodyLayers.length) {
      const bodyHits = map.queryRenderedFeatures(e.point, { layers: bodyLayers })
      if (bodyHits && bodyHits.length > 0) {
        e.preventDefault()
        map.dragPan.disable()
        map.getCanvas().style.cursor = 'grabbing'
        dragState = {
          kind: 'move',
          startLngLat: [e.lngLat.lng, e.lngLat.lat],
          origRing: draftRing.map((pt) => [pt[0], pt[1]]),
          origInner: draftInnerRings.map((r) => r.map((pt) => [pt[0], pt[1]])),
          origExtra: draftExtraPolygons.map((poly) => poly.map((r) => r.map((pt) => [pt[0], pt[1]])))
        }
      }
    }
  }

  function handleWindowMouseUp() {
    if (!dragState) return
    dragState = null
    suppressNextClick = true
    setTimeout(() => {
      suppressNextClick = false
    }, 60)
    const map = getMapSafe()
    if (map) {
      try {
        if (map.dragPan && !map.dragPan.isEnabled()) map.dragPan.enable()
        map.getCanvas().style.cursor = ''
      } catch {}
    }
  }

  function handleMapContextMenu(e) {
    const map = getMapSafe()
    if (!isEditingBuilding.value || isBusy.value || !map) return
    if (cardMode.value !== 'creating' && cardMode.value !== 'edit-geometry') return
    if (!map.getLayer(DRAFT_VERTICES_LAYER_ID)) return

    const vHits = map.queryRenderedFeatures(e.point, { layers: [DRAFT_VERTICES_LAYER_ID] })
    if (!vHits || !vHits.length) return
    if (e.originalEvent) e.originalEvent.preventDefault()
    if (draftRing.length <= 3) {
      showTip?.('多边形至少需要保留 3 个顶点')
      return
    }
    const idx = Number(vHits[0].properties.index)
    if (Number.isInteger(idx) && idx >= 0 && idx < draftRing.length) {
      draftRing.splice(idx, 1)
      updateDraftMetrics()
      renderDraftGeometry()
      showTip?.('已删除顶点')
    }
  }

  function handleKeyDown(evt) {
    if (!isEditingBuilding.value || isBusy.value) return
    if (evt.target && (evt.target.tagName === 'INPUT' || evt.target.tagName === 'TEXTAREA')) {
      return
    }
    if (evt.key === 'Escape') {
      if (cardMode.value === 'creating' || cardMode.value === 'edit-geometry') {
        cancelDraftOrRedraw()
      } else if (!cardMode.value && (editTool.value === 'draw-rect' || editTool.value === 'draw-polygon')) {
        if (drawPoints.length > 0) {
          drawPoints = []
          drawPointCount.value = 0
          hoverPoint = null
          renderDraftGeometry()
          showTip?.('已清空当前绘制点')
        } else {
          setEditTool('select')
        }
      } else if (cardMode.value === 'selected') {
        closeSelectionCard()
      }
    } else if (evt.key === 'Backspace' && !cardMode.value && (editTool.value === 'draw-rect' || editTool.value === 'draw-polygon')) {
      if (drawPoints.length > 0) {
        evt.preventDefault()
        drawPoints.pop()
        drawPointCount.value = drawPoints.length
        renderDraftGeometry()
      }
    } else if (evt.key === 'Enter' && !cardMode.value && editTool.value === 'draw-polygon' && drawPoints.length >= 3) {
      evt.preventDefault()
      finishDrawingToDraft(drawPoints)
    }
  }

  function bindMapEvents() {
    const map = getMapSafe()
    if (!map || isListenersBound) return
    isListenersBound = true

    map.on('click', handleMapClick)
    map.on('dblclick', handleMapDblClick)
    map.on('mousemove', handleMapMouseMove)
    map.on('mousedown', handleMapMouseDown)
    map.on('contextmenu', handleMapContextMenu)
    map.on('pitch', syncDraftExtrusionOpacity)
    DYNAMIC_BUILDING_PICKABLE_LAYER_IDS.forEach((layerId) => {
      map.on('mouseenter', layerId, handleBuildingEnter)
      map.on('mouseleave', layerId, handleBuildingLeave)
    })

    window.addEventListener('mouseup', handleWindowMouseUp)
    window.addEventListener('keydown', handleKeyDown)
  }

  function dispose() {
    clearUndoToast()
    restoreMapInteractions()
    const map = getMapSafe()
    if (map && isListenersBound) {
      try {
        map.off('click', handleMapClick)
        map.off('dblclick', handleMapDblClick)
        map.off('mousemove', handleMapMouseMove)
        map.off('mousedown', handleMapMouseDown)
        map.off('contextmenu', handleMapContextMenu)
        map.off('pitch', syncDraftExtrusionOpacity)
        DYNAMIC_BUILDING_PICKABLE_LAYER_IDS.forEach((layerId) => {
          map.off('mouseenter', layerId, handleBuildingEnter)
          map.off('mouseleave', layerId, handleBuildingLeave)
        })
      } catch {}
    }
    window.removeEventListener('mouseup', handleWindowMouseUp)
    window.removeEventListener('keydown', handleKeyDown)
    isListenersBound = false
    hiddenIds.clear()
    if (map) {
      setHiddenBuildingIds(map, [])
      clearDraftSources()
    }
  }

  return {
    // state
    isEditingBuilding,
    editTool,
    cardMode,
    isBusy,
    busyText,
    isTopDownView,
    selectedBuilding,
    selectedBuildingStyleLabel,
    draftBuilding,
    draftBuildingStyleLabel,
    drawPointCount,
    lastDeletedBuilding,
    // lifecycle
    mountDraftLayers,
    bindMapEvents,
    syncDraftTheme,
    dispose,
    // actions
    toggleBuildingEdit,
    exitBuildingEdit,
    setEditTool,
    toggleTopDownView,
    closeSelectionCard,
    changeSelectedFloors,
    setSelectedFloors,
    changeDraftFloors,
    setDraftFloors,
    saveSelectedFloors,
    startEditSelectedGeometry,
    cancelDraftOrRedraw,
    saveDraftCreate,
    saveDraftUpdateGeometry,
    deleteSelectedBuilding,
    undoLastDelete,
    clearUndoToast,
    DRAFT_LAYER_IDS
  }
}
