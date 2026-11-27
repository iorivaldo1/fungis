/**
 * 数据源一：GeoServer WMTS 瓦片（原 Cesium/WMTS_River.vue）
 *
 * 差异全部收在这里：叠加 hydro:ya_river 瓦片图层、把相机压到雅安上空俯视。
 * 公共面板、底图注册、点击/相机信息由 CesiumRiverPage 统一负责。
 */
export const meta = {
  key: 'wmts',
  label: 'WMTS 瓦片',
  description: '雅安河流 GeoServer WMTS 图层叠加，聚焦雅安区域',
  shouldAnimate: false,
  logPicked: false,
  infoLines: [
    '1. 加载Geoserver发布的WMTS河流图层(Label和Feature)',
    '2. 限制显示范围，聚焦雅安河流区域',
    '3. 基于Cesium Viewer展示三维地形与影像',
    '4. 有四川全部河流数据，服务器资源有限，只显示雅安河流',
    '5. 显示相机参数（Heading, Pitch, Height等）和点击位置经纬度'
  ]
}

export function setup({ Cesium, viewer }) {
  const west = Cesium.Math.toRadians(101.9642680901);
  const south = Cesium.Math.toRadians(28.862478591599995);
  const east = Cesium.Math.toRadians(103.4113808093);
  const north = Cesium.Math.toRadians(30.922261509850014);

  const wmtsProvider = new Cesium.WebMapTileServiceImageryProvider({
    url: `${import.meta.env.VITE_API_BASE_URL}/geoserver/gwc/service/wmts`,
    layer: "hydro:ya_river",
    style: "",
    format: "image/png",
    tileMatrixSetID: "EPSG:900913",
    tileMatrixLabels: ["EPSG:900913:0", "EPSG:900913:1", "EPSG:900913:2", "EPSG:900913:3", "EPSG:900913:4", "EPSG:900913:5", "EPSG:900913:6",
      "EPSG:900913:7", "EPSG:900913:8", "EPSG:900913:9", "EPSG:900913:10", "EPSG:900913:11", "EPSG:900913:12", "EPSG:900913:13", "EPSG:900913:14",
      "EPSG:900913:15", "EPSG:900913:16", "EPSG:900913:17"],
    rectangle: new Cesium.Rectangle(west, south, east, north),
    maximumLevel: 18,
  });

  const layer = viewer.imageryLayers.addImageryProvider(wmtsProvider);

  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(
      102.708731,
      30.563719,
      30000
    ),
    orientation: {
      heading: Cesium.Math.toRadians(0.0),
      pitch: Cesium.Math.toRadians(-80),
      roll: 0.0,
    },
  });

  return {
    dispose() {
      viewer.imageryLayers.remove(layer, true);
    }
  }
}