<template>
  <!-- 移动端专用地图页：全屏铺满，无侧边栏、无任何业务 UI -->
  <div class="mobile-map-page">
    <div ref="mapContainer" class="mobile-map"></div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// 天地图开发者令牌（与国家天地图服务共用）
const TDT_TK = '73a87062ca36baaed0feebe7989f453a'

// 初始定位：成都市，zoom 10
const CHENGDU_CENTER = [30.572815, 104.066801]
const INIT_ZOOM = 10
const MIN_ZOOM = 3
const MAX_ZOOM = 17

const mapContainer = ref(null)
let map = null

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

  createTdtLayer('vec').addTo(map)
  createTdtLayer('cva').addTo(map)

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

/* 去掉 Leaflet 默认的聚焦描边，保持页面干净 */
.mobile-map:focus,
.mobile-map :deep(.leaflet-container:focus) {
  outline: none;
}
</style>
