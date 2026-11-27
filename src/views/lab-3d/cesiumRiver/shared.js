/**
 * Cesium 水系 3 合 1 公共件（第三阶段 3.2-E）
 *
 * 三页原本各自复制了同一份「天地图 / tooMap 底图模型注册」与整段水流 Shader，
 * 合并为单页 + 三数据源后收敛到这里；数据源差异（加载方式、图层、相机）仍留在各自 source 文件。
 */
import { getTiandituToken } from '@/utils/tiandituToken.js'

export const RIVER_BILLBOARD_IMG = '/icon1.svg'

/** 天地图影像（含注记）底图模型：token 取 window.TMAP_AUTHKEY，未就绪时异步补齐 */
async function registerTiandituModel(viewer, Cesium) {
  const token = window.TMAP_AUTHKEY || await getTiandituToken()
  const tiandituModel = new Cesium.ProviderViewModel({
    name: "天地图影像",
    tooltip: "天地图影像及中文标注数据",
    iconUrl: '/tdtLOGO.png',
    creationFunction: function () {
      const tk = window.TMAP_AUTHKEY || token || '73a87062ca36baaed0feebe7989f453a'
      const mapsources = []
      const yx = new Cesium.WebMapTileServiceImageryProvider({
        url: `https://t0.tianditu.gov.cn/img_w/wmts?service=wmts&request=GetTile&version=1.0.0&LAYER=img&tileMatrixSet=w&TileMatrix={TileMatrix}&TileRow={TileRow}&TileCol={TileCol}&style=default&format=tiles&tk=${tk}`,
        layer: "tdtBasicLayer",
        style: "default",
        format: "image/jpeg",
        tileMatrixSetID: "GoogleMapsCompatible",
        show: false
      })
      const zj = new Cesium.WebMapTileServiceImageryProvider({
        url: `https://t0.tianditu.gov.cn/cia_w/wmts?service=wmts&request=GetTile&version=1.0.0&LAYER=cia&tileMatrixSet=w&TileMatrix={TileMatrix}&TileRow={TileRow}&TileCol={TileCol}&style=default&format=tiles&tk=${tk}`,
        layer: "tiandituImgMarker",
        style: "default",
        format: "image/jpeg",
        tileMatrixSetID: "tiandituImgMarker",
        show: true,
        maximumLevel: 16
      })
      mapsources.push(yx, zj)
      return mapsources
    }
  })
  viewer.baseLayerPicker.viewModel.imageryProviderViewModels.push(tiandituModel)
}

/** tooMap（四川省地理信息公共服务平台）底图模型 */
function registerToomapModel(viewer, Cesium) {
  const toomapModel = new Cesium.ProviderViewModel({
    name: "tooMap",
    tooltip: "tooMap",
    iconUrl: '/toomap.png',
    creationFunction: function () {
      const mapsources = []
      const yx = new Cesium.WebMapTileServiceImageryProvider({
        url: "https://www.scgis.net/services/newtianditudom/WMTS?ak=2d2ff68e27AXNpzlye66b334f70181f1",
        layer: "defaultLayer",
        style: "default",
        format: "image/png",
        tileMatrixSetID: "GetTileMatrix",
        crs: "EPSG:4326",
        tileMatrixLabels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'],
        tilingScheme: new Cesium.GeographicTilingScheme(),
        minimumLevel: 1,
        maximumLevel: 18,
      })
      const zj = new Cesium.WebMapTileServiceImageryProvider({
        url: "https://www.scgis.net/services/newtianditudomdlg/WMTS?ak=2d2ff68e27AXNpzlye66b334f70181f1",
        layer: "defaultLayer",
        style: "default",
        format: "image/png",
        tileMatrixSetID: "GetTileMatrix",
        crs: "EPSG:4326",
        tileMatrixLabels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'],
        tilingScheme: new Cesium.GeographicTilingScheme(),
        minimumLevel: 1,
        maximumLevel: 18,
      })
      mapsources.push(yx, zj)
      return mapsources
    }
  })
  viewer.baseLayerPicker.viewModel.imageryProviderViewModels.push(toomapModel)
}

/**
 * 注册两个底图模型。与原三页时序一致：天地图模型要等 token，不 await；
 * tooMap 同步压入，保证底图选择器里立刻可见。
 */
export function registerImageryViewModels(viewer, Cesium) {
  registerTiandituModel(viewer, Cesium)
  registerToomapModel(viewer, Cesium)
}

/** 河流线宽：按等级放大，缺等级时用各数据源自己的兜底值（SHP 5 / DB 15） */
export function setRiverWidth(level, fallback = 5) {
  return level ? level * 5 : fallback
}

export function calculatePolylineLength(positions, Cesium) {
  let length = 0
  for (let i = 0; i < positions.length - 1; i++) {
    const p1 = Cesium.Cartesian3.fromDegrees(positions[i][0], positions[i][1]);
    const p2 = Cesium.Cartesian3.fromDegrees(positions[i + 1][0], positions[i + 1][1]);
    length += Cesium.Cartesian3.distance(p1, p2);
  }
  return length;
}

/** 折线中点（按弧长取半），用于把河流名称标签挂到线中间 */
export function calMidPointOnPolyline(paths, totalLength, Cesium) {
  const targetLength = totalLength / 2;
  let currentLength = 0;

  for (let i = 0; i < paths.length - 1; i++) {
    const p1 = Cesium.Cartesian3.fromDegrees(paths[i][0], paths[i][1]);
    const p2 = Cesium.Cartesian3.fromDegrees(paths[i + 1][0], paths[i + 1][1]);
    const segmentLength = Cesium.Cartesian3.distance(p1, p2);

    if (currentLength + segmentLength >= targetLength) {
      const remaining = targetLength - currentLength;
      const ratio = remaining / segmentLength;
      // 短线段忽略曲率，直接线性插值
      const lon = paths[i][0] + (paths[i + 1][0] - paths[i][0]) * ratio;
      const lat = paths[i][1] + (paths[i + 1][1] - paths[i][1]) * ratio;
      return [lon, lat];
    }
    currentLength += segmentLength;
  }
  return paths[Math.floor(paths.length / 2)]; // Fallback
}

/** 水流材质 + 贴地折线外观：GeoJSON 与 PostGIS 两个数据源共用 */
export function createWaterAppearance(Cesium) {
  const source = `czm_material czm_getMaterial(czm_materialInput materialInput)
        {
            czm_material material = czm_getDefaultMaterial(materialInput);
            vec2 st = materialInput.st;
            vec4 colorImage = texture(image, vec2(fract((st.s - speed * czm_frameNumber * 0.001)), st.t));
            material.alpha = colorImage.a * color.a;
            material.diffuse = colorImage.rgb * 1.5 ;   
            return material;
        }`;

  const material = new Cesium.Material({
    fabric: {
      uniforms: {
        color: Cesium.Color.fromCssColorString("#7ffeff"),
        image: "/images/spriteLine.png",
        speed: 2,
      },
      source,
    },
    translucent: function () {
      return true;
    },
  });

  return new Cesium.PolylineMaterialAppearance({
    material: material
  });
}