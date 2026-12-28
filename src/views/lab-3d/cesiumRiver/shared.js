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
    iconUrl: '/basemap-sc.png',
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
    const p1 = Cesium.Cartesian3.fromDegrees(Number(positions[i][0]), Number(positions[i][1]));
    const p2 = Cesium.Cartesian3.fromDegrees(Number(positions[i + 1][0]), Number(positions[i + 1][1]));
    length += Cesium.Cartesian3.distance(p1, p2);
  }
  return length;
}

/** 直接按 Cartesian3 顶点数组计算折线真实地理弧长（米），避免重复坐标转换 */
export function calculateCartesianLength(cartesians, Cesium) {
  if (!Array.isArray(cartesians) || cartesians.length < 2) return 0
  let length = 0
  for (let i = 0; i < cartesians.length - 1; i++) {
    length += Cesium.Cartesian3.distance(cartesians[i], cartesians[i + 1])
  }
  return length
}

/** 折线中点（按弧长取半），用于把河流名称标签挂到线中间 */
export function calMidPointOnPolyline(paths, totalLength, Cesium) {
  const targetLength = totalLength / 2;
  let currentLength = 0;

  for (let i = 0; i < paths.length - 1; i++) {
    const p1 = Cesium.Cartesian3.fromDegrees(Number(paths[i][0]), Number(paths[i][1]));
    const p2 = Cesium.Cartesian3.fromDegrees(Number(paths[i + 1][0]), Number(paths[i + 1][1]));
    const segmentLength = Cesium.Cartesian3.distance(p1, p2);

    if (currentLength + segmentLength >= targetLength) {
      const remaining = targetLength - currentLength;
      const ratio = segmentLength > 0 ? remaining / segmentLength : 0;
      // 短线段忽略曲率，直接线性插值
      const lon = Number(paths[i][0]) + (Number(paths[i + 1][0]) - Number(paths[i][0])) * ratio;
      const lat = Number(paths[i][1]) + (Number(paths[i + 1][1]) - Number(paths[i][1])) * ratio;
      return [lon, lat];
    }
    currentLength += segmentLength;
  }
  return paths[Math.floor(paths.length / 2)]; // Fallback
}

/** 单段定长移动光物理参数（全水系等物理流速 米/秒 与 固定物理光带长度 米） */
export const DEFAULT_RIVER_FLOW_SPEED = 800.0
export const DEFAULT_RIVER_PULSE_LENGTH = 2200.0
const RIVER_FLOW_MATERIAL_TYPE = 'RiverSinglePulseFlowV2'

// 全局单次预加载并缓存水纹贴图，避免每条河各自触发 Cesium fetchImage 引发并发失败与未捕获 Event({})
const spriteImageCache = new Map()

function loadSharedSpriteImage(url) {
  if (!url || typeof Image === 'undefined') return Promise.resolve(null)
  const existing = spriteImageCache.get(url)
  if (existing) return existing

  const promise = new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        spriteImageCache.set(url, Promise.resolve(img))
        resolve(img)
      } else {
        spriteImageCache.delete(url)
        resolve(null)
      }
    }
    img.onerror = () => {
      spriteImageCache.delete(url)
      resolve(null)
    }
    img.src = url
  })

  spriteImageCache.set(url, promise)
  return promise
}

/** 基于河道标识生成 [0, 1) 确定性错峰相位，避免所有河流脉冲齐步走 */
export function computeRiverPhaseOffset(seed) {
  const str = String(seed ?? '')
  let hash = 2166136261
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return ((hash >>> 0) % 10000) / 10000
}

/** 注册单一共享 GLSL 程序的单段定长移动光材质，避免每条河重复编译着色器 */
function ensureRiverFlowMaterialRegistered(Cesium) {
  if (Cesium.Material._materialCache.getMaterial(RIVER_FLOW_MATERIAL_TYPE)) {
    return
  }

  // GLSL 源码严格使用纯 ASCII，避免严格驱动/编译器因非 ASCII 注释报错
  const source = `czm_material czm_getMaterial(czm_materialInput materialInput)
      {
          czm_material material = czm_getDefaultMaterial(materialInput);
          vec2 st = materialInput.st;

          float safeTotal = max(totalLength, 10.0);
          float safeSeg = max(segmentLength, 1.0);
          float distMeters = segmentOffset + st.s * safeSeg;

          float headMeters = mod(flowSpeed * uTime + phaseOffset * safeTotal, safeTotal);
          float behindMeters = mod(headMeters - distMeters, safeTotal);

          float activeLen = min(max(pulseLength, 50.0), safeTotal * 0.85);

          vec4 baseSample = texture(image, vec2(0.64, st.t));
          vec4 finalSample = baseSample;

          if (behindMeters <= activeLen) {
              float u = clamp(behindMeters / max(activeLen, 1.0), 0.0, 1.0);
              float pulseS = mix(0.62, 0.30, u);
              vec4 pulseSample = texture(image, vec2(pulseS, st.t));
              float tailFade = 1.0 - smoothstep(0.78, 1.0, u);
              finalSample = mix(baseSample, pulseSample, tailFade);
          }

          material.alpha = finalSample.a * color.a;
          material.diffuse = finalSample.rgb * 1.5;
          return material;
      }`;

  // 模板中使用 Material.DefaultImageId，防止每次 Material.fromType 隐式触发重复网络请求
  Cesium.Material._materialCache.addMaterial(RIVER_FLOW_MATERIAL_TYPE, {
    fabric: {
      type: RIVER_FLOW_MATERIAL_TYPE,
      uniforms: {
        color: Cesium.Color.fromCssColorString('#7ffeff'),
        image: Cesium.Material.DefaultImageId,
        totalLength: 10000.0,
        segmentOffset: 0.0,
        segmentLength: 10000.0,
        pulseLength: DEFAULT_RIVER_PULSE_LENGTH,
        flowSpeed: DEFAULT_RIVER_FLOW_SPEED,
        phaseOffset: 0.0,
        uTime: 0.0,
      },
      source,
    },
    translucent: true,
  })
}

/**
 * 帧率无关的独立单河周期时钟控制器：
 * 绑定到 scene.preUpdate，按真实耗时 dt 推进每条河流各自独立的 uTime，
 * 并按该条河自身完整循环周期 T_river = totalLength / flowSpeed 取模回绕，
 * 确保任意长短河道物理流速完全一致、末端无缝循环且长时运行无浮点精度漂移。
 */
export function createRiverFlowController(viewer) {
  const entries = []
  let lastNow = performance.now()
  let disposed = false

  const onPreUpdate = () => {
    if (disposed) return
    const now = performance.now()
    const dt = Math.min(Math.max((now - lastNow) / 1000, 0), 0.1)
    lastNow = now
    if (dt <= 0 || entries.length === 0) return

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i]
      const mat = entry.material
      if (!mat || (typeof mat.isDestroyed === 'function' && mat.isDestroyed()) || !mat.uniforms) {
        continue
      }
      entry.elapsed += dt
      if (entry.periodSec > 0 && entry.elapsed >= entry.periodSec) {
        entry.elapsed %= entry.periodSec
      }
      mat.uniforms.uTime = entry.elapsed
    }
  }

  viewer.scene.preUpdate.addEventListener(onPreUpdate)

  return {
    register(material, { totalLength = 10000.0, flowSpeed = DEFAULT_RIVER_FLOW_SPEED } = {}) {
      if (disposed || !material) return
      const safeSpeed = Math.abs(flowSpeed)
      const periodSec = safeSpeed > 1e-4 ? Math.max(totalLength, 10.0) / safeSpeed : 0
      entries.push({
        material,
        elapsed: 0,
        periodSec,
      })
    },
    clear() {
      entries.length = 0
    },
    dispose() {
      if (disposed) return
      disposed = true
      if (viewer && !viewer.isDestroyed() && viewer.scene) {
        viewer.scene.preUpdate.removeEventListener(onPreUpdate)
      }
      entries.length = 0
    },
  }
}

/**
 * 单段定长移动光物理等速外观（GeoJSON 与 PostGIS 共用）：
 * - 整条河严格只呈现 1 段亮黄+青尾移动光（支持 MultiLineString 子段按 segmentOffset 接力传递）；
 * - 所有河流光头物理流速（米/秒）与光带物理长度一致，末端无缝循环；
 * - 共享单一编译后的 GLSL 程序与全局预加载水纹图，杜绝并发图片请求与重复着色器编译。
 */
export function createWaterAppearance(Cesium, options = {}) {
  ensureRiverFlowMaterialRegistered(Cesium)

  const {
    riverLength = 10000.0,
    totalLength = riverLength,
    segmentOffset = 0.0,
    segmentLength = riverLength,
    pulseLength = DEFAULT_RIVER_PULSE_LENGTH,
    flowSpeed = DEFAULT_RIVER_FLOW_SPEED,
    phaseOffset = 0.0,
    color = '#7ffeff',
    image = '/images/spriteLine.png',
    flowController = null,
  } = options

  const safeSegLen = Math.max(Number(segmentLength) || 0, 1.0)
  const safeTotalLen = Math.max(Number(totalLength) || safeSegLen, 10.0)
  const safeOffset = Math.max(Number(segmentOffset) || 0, 0.0)

  const material = Cesium.Material.fromType(RIVER_FLOW_MATERIAL_TYPE, {
    color: typeof color === 'string' ? Cesium.Color.fromCssColorString(color) : color,
    image: typeof image === 'string' ? Cesium.Material.DefaultImageId : image,
    totalLength: safeTotalLen,
    segmentOffset: safeOffset,
    segmentLength: safeSegLen,
    pulseLength,
    flowSpeed,
    phaseOffset,
    uTime: 0.0,
  })

  if (typeof image === 'string') {
    loadSharedSpriteImage(image).then((imgEl) => {
      if (!imgEl || !material || (typeof material.isDestroyed === 'function' && material.isDestroyed()) || !material.uniforms) {
        return
      }
      material.uniforms.image = imgEl
    })
  }

  if (flowController) {
    flowController.register(material, { totalLength: safeTotalLen, flowSpeed })
  }

  return new Cesium.PolylineMaterialAppearance({
    material,
  })
}