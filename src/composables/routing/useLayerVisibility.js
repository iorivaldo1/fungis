/**
 * 图层显隐：底图（天地图 vec+cva 图层组）与 GeoServer WMTS 道路瓦片的开关。
 *
 * 图层实例在 onMounted 中创建，父页通过 getter 提供，避免 composable 与初始化时序耦合。
 */
export function useLayerVisibility({ getMap, getBaseMapGroup, getWmtsRoadLayer, chkShowBaseMap, chkShowRoads }) {
  function toggleBaseMap() {
    const map = getMap()
    const baseMapGroup = getBaseMapGroup()
    if (!map || !baseMapGroup) return
    if (chkShowBaseMap.value) {
      if (!map.hasLayer(baseMapGroup)) map.addLayer(baseMapGroup)
    } else {
      if (map.hasLayer(baseMapGroup)) map.removeLayer(baseMapGroup)
    }
  }

  function toggleRoadLayer() {
    const map = getMap()
    const wmtsRoadLayer = getWmtsRoadLayer()
    if (!map || !wmtsRoadLayer) return
    if (chkShowRoads.value) {
      if (!map.hasLayer(wmtsRoadLayer)) map.addLayer(wmtsRoadLayer)
    } else {
      if (map.hasLayer(wmtsRoadLayer)) map.removeLayer(wmtsRoadLayer)
    }
  }

  return { toggleBaseMap, toggleRoadLayer }
}