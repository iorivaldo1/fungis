import { ref, watch } from 'vue'

/**
 * 地图点击拾取 → 三系坐标换算 → 点击查询面板数值
 *
 * 原实现：fungis_maplibre_tools.js 的 initClickInfo，用 jQuery 把结果写进
 * #valWgsLng 等 7 个 DOM 节点。现改为状态驱动：模板绑定 info.*，标记仍由本模块持有，
 * 拾取成功通过 onPicked 通知页面展开面板（面板显隐归 useFungisPanels）。
 */
export function useClickInfo({ getMap, onPicked } = {}) {
  const enabled = ref(false)
  const info = ref({
    wgsLng: '--', wgsLat: '--',
    bdLng: '--', bdLat: '--',
    projZone: '--', projX: '--', projY: '--'
  })

  let marker = null
  let bound = false

  function removeMarker() {
    if (marker) {
      marker.remove()
      marker = null
    }
  }

  // 关闭拾取时清掉残留红点
  watch(enabled, (val) => {
    if (!val) removeMarker()
  })

  function toBaidu(lng, lat) {
    if (typeof window.wgs84togcj02 !== 'function' || typeof window.gcj02tobd09 !== 'function') {
      return null
    }
    const gcj = window.wgs84togcj02(lng, lat)
    return window.gcj02tobd09(gcj[0], gcj[1])
  }

  // CGCS2000：按 3 度带高斯投影（与原实现同式）
  function toCgcs2000(lng, lat) {
    try {
      const zone = Math.floor((lng + 1.5) / 3)
      const centralMeridian = zone * 3
      const projStr = '+proj=tmerc +lat_0=0 +lon_0=' + centralMeridian + ' +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs'
      const [x, y] = window.proj4('EPSG:4326', projStr, [lng, lat])
      return {
        zone: zone + '带 (中央经线 ' + centralMeridian + '°)',
        x: x.toFixed(2),
        y: y.toFixed(2)
      }
    } catch (err) {
      console.error('CGCS2000 计算失败:', err)
      return null
    }
  }

  function onMapClick(e) {
    if (!enabled.value) return
    const map = getMap?.()
    if (!map) return

    const lng = e.lngLat.lng
    const lat = e.lngLat.lat

    removeMarker()
    const el = document.createElement('div')
    el.className = 'mlgl-click-marker'
    marker = new window.maplibregl.Marker({ element: el })
      .setLngLat([lng, lat])
      .addTo(map)

    const bd = toBaidu(lng, lat)
    const cgcs = toCgcs2000(lng, lat)

    info.value = {
      wgsLng: lng.toFixed(6),
      wgsLat: lat.toFixed(6),
      bdLng: bd ? bd[0].toFixed(6) : '--',
      bdLat: bd ? bd[1].toFixed(6) : '--',
      projZone: cgcs ? cgcs.zone : '--',
      projX: cgcs ? cgcs.x : '--',
      projY: cgcs ? cgcs.y : '--'
    }

    onPicked?.()
  }

  // 地图实例就绪后调用一次（地图点击事件挂在实例上）
  function bind() {
    const map = getMap?.()
    if (!map || bound) return
    bound = true
    map.on('click', onMapClick)
  }

  return { enabled, info, bind }
}