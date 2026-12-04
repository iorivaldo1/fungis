/**
 * 数据源二：本地 GeoJSON + 水流 Shader（原 Cesium/ShapeFileRiver.vue）
 *
 * 差异全部收在这里：读 /data/rivers.json、按要素生成贴地水流折线 + 名称标签/图标、
 * 相机切到雅安—凉山交界的斜视视角。
 */
import {
  setRiverWidth,
  calculateCartesianLength,
  calMidPointOnPolyline,
  computeRiverPhaseOffset,
  createRiverFlowController,
  createWaterAppearance,
  RIVER_BILLBOARD_IMG
} from './shared.js'

export const meta = {
  key: 'shp',
  label: '本地 GeoJSON + 水流 Shader',
  description: '本地 GeoJSON 河流数据 + 自定义水流着色器',
  shouldAnimate: false,
  logPicked: true,
  infoLines: [
    '1. 加载GeoJSON河流数据',
    '2. 使用按真实河长归一化的物理等速 Shader 与独立时间驱动水流',
    '3. 自动计算河流中心点添加标签',
    '4. 显示相机参数（Heading, Pitch, Height等）和点击位置经纬度'
  ]
}

export async function setup({ Cesium, viewer }) {
  const primitives = []
  const entities = []
  const flowController = createRiverFlowController(viewer)
  let disposed = false

  try {
    const response = await fetch("/data/rivers.json");
    const data = await response.json();
    if (disposed) {
      flowController.dispose()
      return { dispose() {} }
    }

    data.features.forEach((feature, idx) => {
      const pls = feature.geometry?.paths?.[0];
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

      const rivLevel = feature.attributes.level;
      const rivName = feature.attributes.name;
      const positions = Cesium.Cartesian3.fromDegreesArray(pts);
      const totalLen = calculateCartesianLength(positions, Cesium);
      if (totalLen < 1e-3) return;

      const appearance = createWaterAppearance(Cesium, {
        totalLength: totalLen,
        segmentOffset: 0,
        segmentLength: totalLen,
        phaseOffset: computeRiverPhaseOffset(`${rivName}_${idx}`),
        flowController,
      });

      const instance = new Cesium.GeometryInstance({
        geometry: new Cesium.GroundPolylineGeometry({
          positions,
          width: setRiverWidth(rivLevel, 5)
        }),
        id: rivName
      });

      const primitive = new Cesium.GroundPolylinePrimitive({
        geometryInstances: instance,
        appearance,
      })
      viewer.scene.primitives.add(primitive);
      primitives.push(primitive);

      // Label：挂在折线弧长中点
      const midPoint = calMidPointOnPolyline(pls, totalLen, Cesium);

      entities.push(viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(midPoint[0], midPoint[1]),
        label: {
          text: rivName,
          font: "16px sans-serif",
          showBackground: true,
          backgroundColor: Cesium.Color.fromBytes(0, 70, 24),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY, // Ensure visibility
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 500000), // Increase distance
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -10)
        },
        billboard: {
          image: RIVER_BILLBOARD_IMG,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 500000),
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          scale: 0.12,
        },
      }));
    });

    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(
        102.82, 28.13,
        120873.04
      ),
      orientation: {
        heading: Cesium.Math.toRadians(347.29),
        pitch: Cesium.Math.toRadians(-25.37),
        roll: 0.0,
      },
    });

  } catch (error) {
    console.error("Error loading river data:", error);
  }

  return {
    dispose() {
      // 数据未回来就被切走时，先置位，让 after-fetch 分支不再往场景里塞东西
      disposed = true
      flowController.dispose()
      primitives.forEach(p => viewer.scene.primitives.remove(p))
      entities.forEach(e => viewer.entities.remove(e))
      primitives.length = 0
      entities.length = 0
    }
  }
}