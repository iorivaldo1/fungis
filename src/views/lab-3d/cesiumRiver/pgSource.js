/**
 * 数据源三：PostGIS 数据库按视窗查询（原 Cesium/DBRiver.vue）
 *
 * 差异全部收在这里：叠加 hydro:ya_river_label 注记瓦片、相机停稳后按可视范围
 * 调 /get_geo_pg/geo/ya_rivers_bbox 增量拉取河流要素（已加载的河道不再重复请求）。
 */
import { api, getToken } from '@/utils/request.js'
import { resolveApiBaseUrl } from '../terrain/utilsTianditu.js'
import {
  setRiverWidth,
  calculateCartesianLength,
  computeRiverPhaseOffset,
  createRiverFlowController,
  createWaterAppearance
} from './shared.js'

export const meta = {
  // key 沿用旧路由的 ?tab=db，保证书签与 redirect 落地值不变
  key: 'db',
  label: 'PostGIS 数据库',
  description: '后端 PostGIS 实时查询河流要素渲染',
  shouldAnimate: true,
  logPicked: true,
  infoLines: [
    '1. 加载数据库河流数据 (API)',
    '2. 使用按真实河长归一化的物理等速 Shader 与独立时间驱动水流',
    '3. 自动计算河流中心点添加标签',
    '4. 显示相机参数（Heading, Pitch, Height等）和点击位置经纬度'
  ]
}

export function setup({ Cesium, viewer }) {
  const primitives = []
  const loadedRiverIds = new Set()
  const flowController = createRiverFlowController(viewer)
  let currentFetchId = 0
  let disposed = false
  let initialTimer = null
  let useWfsFallback = false

  const apiBaseUrl = resolveApiBaseUrl()
  const west = Cesium.Math.toRadians(101.9642680901);
  const south = Cesium.Math.toRadians(28.862478591599995);
  const east = Cesium.Math.toRadians(103.4113808093);
  const north = Cesium.Math.toRadians(30.922261509850014);

  const wmtsLabelProvider = new Cesium.WebMapTileServiceImageryProvider({
    url: `${apiBaseUrl}/geoserver/gwc/service/wmts`,
    layer: "hydro:ya_river_label",
    style: "",
    format: "image/png",
    tileMatrixSetID: "EPSG:900913",
    tileMatrixLabels: ["EPSG:900913:0", "EPSG:900913:1", "EPSG:900913:2", "EPSG:900913:3", "EPSG:900913:4", "EPSG:900913:5", "EPSG:900913:6",
      "EPSG:900913:7", "EPSG:900913:8", "EPSG:900913:9", "EPSG:900913:10", "EPSG:900913:11", "EPSG:900913:12", "EPSG:900913:13", "EPSG:900913:14",
      "EPSG:900913:15", "EPSG:900913:16", "EPSG:900913:17"],
    rectangle: new Cesium.Rectangle(west, south, east, north),
    maximumLevel: 18,
  });

  const labelLayer = viewer.imageryLayers.addImageryProvider(wmtsLabelProvider);

  const fetchRiversViaWfs = async (minLng, minLat, maxLng, maxLat) => {
    const params = new URLSearchParams({
      service: 'WFS',
      version: '1.0.0',
      request: 'GetFeature',
      typeName: 'hydro:ya_river',
      outputFormat: 'application/json',
      maxFeatures: '150',
      bbox: `${minLng},${minLat},${maxLng},${maxLat},EPSG:4326`
    });
    const response = await fetch(`${apiBaseUrl}/geoserver/hydro/ows?${params.toString()}`);
    if (!response.ok) {
      throw new Error(`WFS 河流请求失败: HTTP ${response.status}`);
    }
    const geojson = await response.json();
    const features = Array.isArray(geojson?.features) ? geojson.features : [];
    return features.map((feature, index) => ({
      id: feature?.properties?.rivId ?? feature?.id ?? `wfs_${index}`,
      name: feature?.properties?.name || 'Unknown',
      level: Number(feature?.properties?.level) || 2,
      geometry: feature?.geometry || null
    }));
  };

  const fetchRiversInView = async () => {
    if (!viewer || disposed) return;
    const rectangle = viewer.camera.computeViewRectangle();
    if (!rectangle) return;

    const minLng = Cesium.Math.toDegrees(rectangle.west);
    const minLat = Cesium.Math.toDegrees(rectangle.south);
    const maxLng = Cesium.Math.toDegrees(rectangle.east);
    const maxLat = Cesium.Math.toDegrees(rectangle.north);
    if (![minLng, minLat, maxLng, maxLat].every(Number.isFinite)) return;

    const fetchId = ++currentFetchId;

    try {
      let rivers = null;

      if (!useWfsFallback && getToken()) {
        const params = new URLSearchParams({
          minLng: String(minLng),
          minLat: String(minLat),
          maxLng: String(maxLng),
          maxLat: String(maxLat)
        });
        const result = await api.get(
          `${apiBaseUrl}/get_geo_pg/geo/ya_rivers_bbox?${params.toString()}`,
          { allowUnauthorized: true }
        );
        if (fetchId !== currentFetchId || disposed) return;
        if (result && result.code === 200 && Array.isArray(result.data)) {
          rivers = result.data;
        } else if (result?.unauthorized) {
          useWfsFallback = true;
        }
      } else {
        useWfsFallback = true;
      }

      if (!rivers) {
        rivers = await fetchRiversViaWfs(minLng, minLat, maxLng, maxLat);
        if (fetchId !== currentFetchId || disposed) return;
      }

      rivers.forEach(riv => {
        if (!riv.geometry) return;
        if (loadedRiverIds.has(riv.id)) return;
        loadedRiverIds.add(riv.id);

        let geom
        try {
          geom = typeof riv.geometry === 'string' ? JSON.parse(riv.geometry) : riv.geometry
        } catch {
          return
        }
        if (!geom || !Array.isArray(geom.coordinates)) return

        const coordJson = geom.coordinates;
        const lineStrings = geom.type === 'MultiLineString' ? coordJson : [coordJson];
        const rivLevel = riv.level || 2;
        const rivName = riv.name || 'Unknown';

        // 先汇总同一条河所有子段的总弧长与起始偏移，让 MultiLineString 接力传递同一道移动光
        const preparedSegments = []
        let totalLength = 0
        lineStrings.forEach((pls) => {
          if (!Array.isArray(pls) || pls.length < 2) return;
          const pts = [];
          let prevLng = Number.NaN;
          let prevLat = Number.NaN;
          pls.forEach(pl => {
            const lng = Number(pl[0]);
            const lat = Number(pl[1]);
            if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
            if (lng === prevLng && lat === prevLat) return;
            pts.push(lng, lat);
            prevLng = lng;
            prevLat = lat;
          });
          if (pts.length < 4) return;

          const positions = Cesium.Cartesian3.fromDegreesArray(pts);
          const segmentLength = calculateCartesianLength(positions, Cesium);
          if (segmentLength < 1e-3) return;

          preparedSegments.push({
            positions,
            segmentOffset: totalLength,
            segmentLength,
          });
          totalLength += segmentLength;
        });

        if (preparedSegments.length === 0) return;

        const phaseOffset = computeRiverPhaseOffset(riv.id);

        preparedSegments.forEach(({ positions, segmentOffset, segmentLength }, segIndex) => {
          const appearance = createWaterAppearance(Cesium, {
            totalLength,
            segmentOffset,
            segmentLength,
            phaseOffset,
            flowController,
          });

          const instance = new Cesium.GeometryInstance({
            geometry: new Cesium.GroundPolylineGeometry({
              positions,
              width: setRiverWidth(rivLevel, 15)
            }),
            id: `${rivName}_${riv.id}_${segIndex}`
          });

          const primitive = new Cesium.GroundPolylinePrimitive({
            geometryInstances: instance,
            appearance,
          })
          viewer.scene.primitives.add(primitive);
          primitives.push(primitive);
        });
      });
    } catch (error) {
      console.error("Error loading river data by bbox:", error);
    }
  };

  // 相机停稳后按新视窗增量拉取；首屏延迟 1s 等相机稳定
  viewer.camera.moveEnd.addEventListener(fetchRiversInView);
  initialTimer = setTimeout(fetchRiversInView, 1000);

  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(
      102.46, 29.05, 5822.97
    ),
    orientation: {
      heading: Cesium.Math.toRadians(344.42),
      pitch: Cesium.Math.toRadians(-53.61),
      roll: 0.0,
    },
  });

  return {
    dispose() {
      disposed = true
      if (initialTimer) {
        clearTimeout(initialTimer)
        initialTimer = null
      }
      flowController.dispose()
      viewer.camera.moveEnd.removeEventListener(fetchRiversInView)
      viewer.imageryLayers.remove(labelLayer, true)
      primitives.forEach(p => viewer.scene.primitives.remove(p))
      primitives.length = 0
      loadedRiverIds.clear()
    }
  }
}