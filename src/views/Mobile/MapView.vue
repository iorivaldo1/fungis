<template>
  <!-- 移动端专用地图页：全屏铺满，无侧边栏、无任何业务 UI -->
  <div class="mobile-map-page">
    <div v-show="!is3D" ref="mapContainer" class="mobile-map"></div>

    <!-- 3D 地图容器（MapLibre GL）：与 Leaflet 容器互斥显示，实例常驻不销毁 -->
    <div v-show="is3D" ref="glContainer" class="mobile-map gl-map"></div>

    <!-- 3D 模式下显示当前缩放级别（右上角，白底黑字圆形） -->
    <div v-if="is3D" class="zoom-badge">{{ zoomText }}</div>

    <!-- 2D / 3D 切换：进入 3D 后按钮文字变为 2D；两种状态都是白底黑字 -->
    <button
      type="button"
      class="mode-btn"
      :disabled="is3DLoading"
      :aria-label="is3D ? '切换到 2D 地图' : '切换到 3D 地图'"
      @click="toggle3D"
    >{{ is3DLoading ? '···' : (is3D ? '2D' : '3D') }}</button>

    <!-- 底图切换：矢量 <-> 影像（纯图标，无文字）；3D 模式只展示矢量要素，故隐藏 -->
    <button
      v-if="!is3D"
      type="button"
      class="layer-btn"
      :aria-label="isSatellite ? '切换到矢量底图A' : '切换到影像底图'"
      @click="toggleBaseLayer"
    >
      <!-- 卫星图标：代表影像底图 -->
      <svg v-if="!isSatellite" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M13 7 9 3 4.5 7.5l4 4" />
        <path d="M17 11l4 4-4.5 4.5-4-4" />
        <path d="M7.5 11.5l5 5L18 11l-5-5z" />
        <path d="M16 8l3-3" />
        <path d="M9 21a6 6 0 0 0-6-6" />
        <path d="M9 16a1 1 0 0 0-1-1" />
      </svg>
      <!-- 线条图标：代表矢量底图 -->
      <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 18.5 9 8l4 6.5 2.5-3.5 5 7.5" />
        <circle cx="9" cy="8" r="1.3" />
        <circle cx="15.5" cy="11" r="1.3" />
      </svg>
    </button>

    <!-- 定位按钮：获取设备当前位置并居中显示 -->
    <button
      type="button"
      class="locate-btn"
      :class="{ locating: isLocating }"
      aria-label="定位到当前位置"
      @click="locateToCurrentPosition"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.2v2.6M12 19.2v2.6M2.2 12h2.6M19.2 12h2.6" />
      </svg>
    </button>

    <!-- 定位失败 / 不支持时的轻提示 -->
    <div v-if="locateError" class="locate-tip">{{ locateError }}</div>

    <!-- 定位结果：坐标保留 6 位小数 -->
    <div v-if="locatedPoint && !is3D" class="coord-badge">
      <span class="coord-row">经度 {{ locatedPoint.lngText }}</span>
      <span class="coord-row">纬度 {{ locatedPoint.latText }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  loadMaplibre,
  build3dStyle,
  describeTile3dSource,
  TILE_3D_MINZOOM,
  TILE_3D_MAXZOOM,
  BUILDING_MIN_ZOOM
} from '@/utils/map3d'

// 天地图开发者令牌（与国家天地图服务共用）
const TDT_TK = '73a87062ca36baaed0feebe7989f453a'

// 初始定位：成都市，zoom 10
const CHENGDU_CENTER = [30.572815, 104.066801]
const INIT_ZOOM = 10
const MIN_ZOOM = 3
const MAX_ZOOM = 17

const mapContainer = ref(null)
// 3D 画布容器（MapLibre GL）
const glContainer = ref(null)
// 当前是否处于 3D 模式
const is3D = ref(false)
// 3D 首次加载资源时的 loading 态
const is3DLoading = ref(false)
// 3D 当前缩放级别（右上角徽章展示，保留 1 位小数）
const zoomLevel = ref(INIT_ZOOM)
const zoomText = computed(() => zoomLevel.value.toFixed(1))
// 当前定位点（经纬度 + 6 位小数字符串）
const locatedPoint = ref(null)
// 是否正在获取设备定位（用于按钮动画/防重复点击）
const isLocating = ref(false)
// 定位失败提示文案
const locateError = ref('')
// 当前底图是否为影像（true = img/cia，false = vec/cva）
const isSatellite = ref(false)
let map = null
// MapLibre GL 实例：首次进 3D 时创建，之后常驻复用（避免反复重建 WebGL 上下文）
let glMap = null
let locateMarker = null
// 3D 定位点（MapLibre Marker）：与 2D 共用 .locate-dot 结构，动画样式完全复用
let locateMarker3d = null
// loadMaplibre() 的模块级引用：updateLocateMarker3d 需要在 enter3D 之外构造 Marker
let maplibreglLib = null
let errorTimer = null

// 底图图层实例：矢量底图+注记 / 影像底图+注记
let vecLayer = null
let cvaLayer = null
let imgLayer = null
let ciaLayer = null

/**
 * 构造天地图经纬度版（_c）WMTS 瓦片地址
 * 说明：天地图 c 矩阵集第 1 级即为全球 2 列瓦片，
 *       Leaflet 在 L.CRS.EPSG4326 下 zoom 0 同样是 2 列瓦片，
 *       因此需要 zoomOffset = 1 让层级对齐。
 */
const buildTdtUrl = (layer) => {
  return (
    `https://t{s}.tianditu.gov.cn/${layer}_c/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0` +
    `&LAYER=${layer}&STYLE=default&TILEMATRIXSET=c` +
    `&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${TDT_TK}`
  )
}

// 创建天地图瓦片图层：vec = 矢量底图，cva = 矢量注记
const createTdtLayer = (layer) => {
  return L.tileLayer(buildTdtUrl(layer), {
    subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    zoomOffset: 1
  })
}

// 移动端横竖屏切换 / 地址栏收放后需要重新计算画布尺寸
const handleResize = () => {
  if (map) map.invalidateSize({ animate: false })
  if (glMap) glMap.resize()
}

// 坐标统一格式化为 6 位小数
const formatCoord = (value) => value.toFixed(6)

// 维护定位点标记（首次创建，后续复用，避免点击时反复增删图层）
const updateLocateMarker = (latlng) => {
  if (!locateMarker) {
    locateMarker = L.marker(latlng, {
      icon: L.divIcon({
        className: 'locate-dot-icon',
        html: '<div class="locate-dot"></div>',
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      }),
      interactive: false,
      keyboard: false
    }).addTo(map)
  } else {
    locateMarker.setLatLng(latlng)
  }
}

// 3D 定位点：用 MapLibre Marker 承载与 2D 相同的 .locate-dot 节点
const updateLocateMarker3d = (lng, lat) => {
  if (!glMap || !maplibreglLib) return

  if (!locateMarker3d) {
    const el = document.createElement('div')
    el.className = 'locate-dot-icon'
    el.innerHTML = '<div class="locate-dot"></div>'
    locateMarker3d = new maplibreglLib.Marker({ element: el, anchor: 'center' })
      .setLngLat([lng, lat])
      .addTo(glMap)
  } else {
    locateMarker3d.setLngLat([lng, lat])
  }
}

// 点击地图定位：视角居中到该点（保持当前缩放级别）并展示 6 位小数坐标
const handleMapClick = (e) => {
  if (!map) return

  const latlng = e.latlng
  map.setView(latlng, map.getZoom())
  updateLocateMarker(latlng)

  locatedPoint.value = {
    lng: latlng.lng,
    lat: latlng.lat,
    lngText: formatCoord(latlng.lng),
    latText: formatCoord(latlng.lat)
  }
}

// 轻提示（定位失败等），2.6s 后自动消失
const showLocateError = (message) => {
  locateError.value = message
  if (errorTimer) clearTimeout(errorTimer)
  errorTimer = setTimeout(() => {
    locateError.value = ''
  }, 2600)
}

// 定位按钮：获取设备 GPS 当前位置，居中并展示坐标
const locateToCurrentPosition = () => {
  if (isLocating.value) return

  if (!navigator.geolocation) {
    showLocateError('当前浏览器不支持定位')
    return
  }

  isLocating.value = true
  navigator.geolocation.getCurrentPosition(
    (position) => {
      isLocating.value = false
      if (!map) return

      const { latitude, longitude } = position.coords
      const latlng = L.latLng(latitude, longitude)

      // 定位到当前位置：过小的缩放级别放大到 15 级，便于看清周边
      map.setView(latlng, Math.max(map.getZoom(), 15))
      updateLocateMarker(latlng)

      // 3D 模式下同步平移画布，保证两套视图中心一致
      if (glMap) {
        glMap.easeTo({
          center: [longitude, latitude],
          zoom: Math.min(Math.max(glMap.getZoom(), 14), TILE_3D_MAXZOOM)
        })
        // 3D 画布上同样落一个闪烁红点
        updateLocateMarker3d(longitude, latitude)
      }

      locatedPoint.value = {
        lng: longitude,
        lat: latitude,
        lngText: formatCoord(longitude),
        latText: formatCoord(latitude)
      }
    },
    (error) => {
      isLocating.value = false
      const errorMap = {
        1: '定位权限被拒绝',
        2: '无法获取位置信息',
        3: '定位超时，请重试'
      }
      showLocateError(errorMap[error.code] || '定位失败')
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  )
}

// 切换底图：矢量（vec + cva） <-> 影像（img + cia）
const toggleBaseLayer = () => {
  if (!map) return

  isSatellite.value = !isSatellite.value

  if (isSatellite.value) {
    if (map.hasLayer(vecLayer)) map.removeLayer(vecLayer)
    if (map.hasLayer(cvaLayer)) map.removeLayer(cvaLayer)

    // 影像图层首次切换时才创建，避免首屏多余瓦片请求
    if (!imgLayer) imgLayer = createTdtLayer('img')
    if (!ciaLayer) ciaLayer = createTdtLayer('cia')

    imgLayer.addTo(map)
    ciaLayer.addTo(map)
  } else {
    if (imgLayer && map.hasLayer(imgLayer)) map.removeLayer(imgLayer)
    if (ciaLayer && map.hasLayer(ciaLayer)) map.removeLayer(ciaLayer)

    vecLayer.addTo(map)
    cvaLayer.addTo(map)
  }
}

// 3D 缩放变化 → 同步右上角徽章
const handleZoomChange = () => {
  if (glMap) zoomLevel.value = glMap.getZoom()
}

/**
 * 进入 3D：首次调用按需加载 maplibre-gl 与矢量样式，之后只切换显隐
 *
 * 坐标系说明：Leaflet 用 EPSG:4326、MapLibre 用 Web Mercator，但两者同一 z 级的
 * 世界宽度都是 512 × 2^z 像素，所以 center / zoom 可以 1:1 直接搬，无需换算。
 */
const enter3D = async () => {
  if (!glContainer.value) return

  const center = map ? map.getCenter() : L.latLng(CHENGDU_CENTER)
  const zoom = Math.min(map ? map.getZoom() : INIT_ZOOM, TILE_3D_MAXZOOM)

  // 必须先让容器可见再建图，否则画布尺寸为 0
  is3D.value = true
  await nextTick()

  if (!glMap) {
    const maplibregl = await loadMaplibre()
    maplibreglLib = maplibregl
    const { style, hiddenIconLayers } = build3dStyle()
    console.log('[3D] 瓦片源:', describeTile3dSource())
    if (hiddenIconLayers.length) {
      console.log('[3D] 已隐藏纯图标图层（本地无 sprite）:', hiddenIconLayers.join(', '))
    }

    glMap = new maplibregl.Map({
      container: glContainer.value,
      style,
      center: [center.lng, center.lat],
      zoom,
      // 切到 3D 就直接给俯仰角，否则用户看到的仍是一张平的矢量图
      pitch: 50,
      bearing: -12,
      minZoom: TILE_3D_MINZOOM,
      maxZoom: TILE_3D_MAXZOOM,
      maxPitch: 60,
      attributionControl: false,
      // 关闭内置的 CJK 本地渲染，中文/英文统一从项目内的字体切片取，与模板页一致
      localIdeographFontFamily: false,
      antialias: true,
      dragRotate: true,
      pitchWithRotate: true,
      touchPitch: true
    })

    // 建筑体块（6V1RLN）只存在于 z15，低于该级别 3D 视图里只有绿地/水体
    if (zoom < BUILDING_MIN_ZOOM) {
      showLocateError('放大到 15 级查看 3D 建筑')
    }

    zoomLevel.value = glMap.getZoom()
    glMap.on('zoom', handleZoomChange)

    // 瓦片源配错时给出明确线索，避免只看到白屏
    let tileSourceWarned = false
    glMap.on('error', (e) => {
      if (tileSourceWarned) return
      const msg = (e && e.error && e.error.message) || ''
      const src = describeTile3dSource()

      if (msg.includes('404') || msg.includes('Failed to fetch')) {
        tileSourceWarned = true
        console.warn('[3D] 瓦片请求失败（404/网络）。当前源:', src.url)
        return
      }

      // 返回内容不是 MVT：典型场景是 nginx 未配 /tiles_mb/ 反代，
      // 请求落到 SPA 兜底后拿到 index.html（4~5KB），MapLibre 解析失败但不报 UI 错误
      if (/Unimplemented type|not valid|Failed to parse|Could not parse/i.test(msg)) {
        tileSourceWarned = true
        console.error(
          '[3D] 瓦片源返回的不是 MVT 数据，地图会只剩背景色。\n' +
          '  当前源: ' + src.url + '\n' +
          '  自查: curl -I "<瓦片URL>"，Content-Type 应为 application/x-protobuf；\n' +
          '        若返回 text/html（约 4~5KB），说明后端没就绪（静态目录不存在或 Martin/nginx 未配）。\n' +
          '  原始错误: ' + msg
        )
      }
    })
  } else {
    glMap.resize()
    glMap.jumpTo({ center: [center.lng, center.lat], zoom })
    zoomLevel.value = zoom
  }

  // 从 2D 带过来的定位点：3D 侧补一个同款闪烁红点，避免切换后标记凭空消失
  if (locatedPoint.value) {
    updateLocateMarker3d(locatedPoint.value.lng, locatedPoint.value.lat)
  }
}

/** 退出 3D：把 3D 视图的中心与层级同步回 Leaflet */
const exit3D = () => {
  const center = glMap ? glMap.getCenter() : null
  const zoom = glMap ? glMap.getZoom() : null

  is3D.value = false
  nextTick(() => {
    if (!map) return
    if (center && typeof zoom === 'number') {
      map.setView(
        [center.lat, center.lng],
        Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM),
        { animate: false }
      )
    }
    map.invalidateSize({ animate: false })
  })
}

// 2D / 3D 切换按钮
const toggle3D = async () => {
  if (is3DLoading.value) return

  if (is3D.value) {
    exit3D()
    return
  }

  is3DLoading.value = true
  try {
    await enter3D()
  } catch (err) {
    console.error('[3D] 初始化失败:', err)
    if (glMap) {
      glMap.remove()
      glMap = null
    }
    is3D.value = false
    showLocateError('3D 底图加载失败，已保持 2D')
  } finally {
    is3DLoading.value = false
  }
}

onMounted(() => {
  if (!mapContainer.value) return

  map = L.map(mapContainer.value, {
    crs: L.CRS.EPSG4326,
    center: CHENGDU_CENTER,
    zoom: INIT_ZOOM,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    zoomControl: false,        // 移动端手势缩放，不放置控件
    attributionControl: false // 暂不展示版权信息控件
  })

  vecLayer = createTdtLayer('vec').addTo(map)
  cvaLayer = createTdtLayer('cva').addTo(map)

  // 点击地图触发定位
  map.on('click', handleMapClick)

  // 首帧布局完成后校正一次尺寸，避免容器高度计算偏差导致瓦片缺失
  map.whenReady(() => {
    handleResize()
  })
  requestAnimationFrame(handleResize)

  window.addEventListener('resize', handleResize)
  window.addEventListener('orientationchange', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('orientationchange', handleResize)
  if (errorTimer) {
    clearTimeout(errorTimer)
    errorTimer = null
  }
  if (glMap) {
    glMap.remove()
    glMap = null
  }
  if (map) {
    map.remove()
    map = null
  }
})
</script>

<style scoped>
.mobile-map-page {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: #e8eef3;
  -webkit-tap-highlight-color: transparent;
}

.mobile-map {
  width: 100%;
  height: 100%;
}

/* 3D 画布：底色与 2D 页一致，避免切换瞬间闪白 */
.gl-map {
  background-color: #e8eef3;
}

/* 2D / 3D 切换按钮（右侧竖排中间，白底圆形，文字 3D / 2D） */
.mode-btn {
  position: absolute;
  right: 16px;
  bottom: calc(68px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.5px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.mode-btn:active {
  transform: scale(0.94);
}

/* 3D 缩放级别徽章（右上角，白底黑字，不拦截触摸） */
.zoom-badge {
  position: absolute;
  top: calc(16px + env(safe-area-inset-top, 0px));
  right: 16px;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  pointer-events: none;
}

.mode-btn[disabled] {
  opacity: 0.6;
}

/* 底图切换按钮（右侧竖排最上，与定位按钮同尺寸圆形，仅图标） */
.layer-btn {
  position: absolute;
  right: 16px;
  bottom: calc(120px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.layer-btn:active {
  transform: scale(0.94);
}

/* 影像模式下也保持白底，仅图标切换为线条 */

/* 定位按钮（右下角准星） */
.locate-btn {
  position: absolute;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.locate-btn:active {
  transform: scale(0.94);
}

.locate-btn.locating {
  color: #3b82f6;
  animation: locate-pulse 1s ease-in-out infinite;
}

@keyframes locate-pulse {
  0%, 100% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 0 rgba(59, 130, 246, 0.5); }
  50% { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28), 0 0 0 10px rgba(59, 130, 246, 0); }
}

/* 定位提示（按钮上方） */
.locate-tip {
  position: absolute;
  right: 16px;
  bottom: calc(172px + env(safe-area-inset-bottom, 0px));
  z-index: 1000;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.86);
  color: #f8fafc;
  font-size: 12px;
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: none;
}

/* 点击定位后的坐标显示（单行、底部悬浮，不拦截地图手势） */
.coord-badge {
  position: absolute;
  /* 右侧预留 76px（按钮 44px + 右距 16px + 间隔 16px），避免与右侧按钮重叠 */
  left: calc((100% - 76px) / 2);
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 1000;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.82);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.15);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
  color: #f8fafc;
  font-size: 12px;
  font-family: 'Courier New', Courier, monospace;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.coord-row {
  line-height: 1.2;
}

/* 经度与纬度之间的分隔线 */
.coord-row + .coord-row {
  padding-left: 8px;
  border-left: 1px solid rgba(255, 255, 255, 0.25);
}

/* 定位点标记（2D 的 Leaflet divIcon 与 3D 的 MapLibre Marker 共用同一套 DOM/样式） */
.mobile-map :deep(.locate-dot-icon) {
  background: transparent;
  border: none;
}

.mobile-map :deep(.locate-dot) {
  position: relative;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ef4444;
  border: 2px solid #ffffff;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.9);
  box-sizing: border-box;
  /* 向外扩散的光环，形成“闪烁”提示 */
  animation: locate-dot-pulse 1.6s ease-out infinite;
}

@keyframes locate-dot-pulse {
  0%   { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 0 rgba(239, 68, 68, 0.6); }
  70%  { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 14px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 10px rgba(239, 68, 68, 0.9), 0 0 0 0 rgba(239, 68, 68, 0); }
}

/* 去掉 Leaflet 默认的聚焦描边，保持页面干净 */
.mobile-map:focus,
.mobile-map :deep(.leaflet-container:focus) {
  outline: none;
}
</style>
