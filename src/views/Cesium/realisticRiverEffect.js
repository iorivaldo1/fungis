/**
 * Cesium 原生贴地拟真河流渲染模块（GroundPrimitive 地形分类 + 1024×1024 高清距离/流场双贴图）
 *
 * 架构要点：
 * 1. 使用 Cesium GroundPrimitive (ClassificationType.TERRAIN) 直接贴合 GPU 实时地形深度缓冲，
 *    在任意缩放 LOD、任意地形源（Cesium World Terrain / ArcGIS 3D / 椭球面）下永不沉入地形截断；
 * 2. 1024×1024 高精度连续距离场 + ENU 交汇流场双贴图（全通道 A=255 规避浏览器 2D Canvas 预乘丢值），
 *    配合宽缓冲编码（2.4×基准半宽），支持 60FPS 无重建实时调节河宽倍率；
 * 3. 在着色器内基于实时地形法线与当地铅垂法线计算坡度护岸掩膜（terrainFlatness），
 *    防止拓宽水面爬上峡谷陡壁；水体光照与天空反射始终基于当地水平 ENU 切空间；
 * 4. 使用 WebGL2 textureGrad 连续偏导采样 + 屏幕像素足迹自适应滤波（metersPerPixel），
 *    彻底消除 fract(uv) 破坏 Mipmap 引起的高空闪烁白点，呈现融入大渡河真实峡谷的青绿水色。
 */

const RIVER_MATERIAL_TYPE = 'CesiumGroundRealisticRiverV2'

export const REALISTIC_RIVER_DATASETS = {
  single: {
    key: 'single',
    label: '单条河流',
    url: '/json/river.json',
    defaultHalfWidthMeters: 118.0,
  },
  multi: {
    key: 'multi',
    label: '多条河流',
    url: '/json/rivers.json',
    defaultHalfWidthMeters: 118.0,
  },
}

export const DEFAULT_REALISTIC_RIVER_PARAMS = {
  dataset: 'multi',
  surfaceMode: 0, // 0: 贴图驱动, 1: 纯程序化 GLSL
  flowSpeed: 1.0,
  widthScale: 1.25, // 实时河宽倍率 (0.6 ~ 2.2)
  waveStrength: 0.9,
  foamIntensity: 0.72,
  waterOpacity: 0.88,
}

// 流域地理包围盒（覆盖大渡河与全部 4 条支流，留适量边缘缓冲）
const RIVER_BBOX = {
  minLon: 102.120,
  maxLon: 102.278,
  minLat: 30.243,
  maxLat: 30.391,
}

const GRID_W = 1024
const GRID_H = 1024
const MARGIN_RATIO = 2.4 // 支持最高 2.2x 实时拓宽 + 柔和外缘羽化

// 最佳观测视角：大渡河—金汤河交汇口斜视俯瞰
export const REALISTIC_RIVER_VIEW = {
  lon: 102.184,
  lat: 30.268,
  height: 3600,
  headingDeg: 334,
  pitchDeg: -29,
}

// 全局单次预加载水纹贴图缓存（避免 Cesium Material 并发 fetchImage 失败）
const sharedImageCache = new Map()
const loadedImageSync = new Map()

function loadImageOnce(url) {
  if (!url || typeof Image === 'undefined') return Promise.resolve(null)
  if (loadedImageSync.has(url)) return Promise.resolve(loadedImageSync.get(url))
  const existing = sharedImageCache.get(url)
  if (existing) return existing

  const promise = new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        loadedImageSync.set(url, img)
        resolve(img)
      } else {
        sharedImageCache.delete(url)
        resolve(null)
      }
    }
    img.onerror = () => {
      sharedImageCache.delete(url)
      resolve(null)
    }
    img.src = url
  })

  sharedImageCache.set(url, promise)
  return promise
}

const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1)
  return t * t * (3 - 2 * t)
}

const sminPoly = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

const extractFeaturePaths = (feature) => {
  const geom = feature && feature.geometry
  if (!geom) return []
  if (Array.isArray(geom.paths)) {
    return geom.paths.filter((p) => Array.isArray(p) && p.length >= 2)
  }
  if (geom.type === 'LineString' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
    return [geom.coordinates]
  }
  if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
    return geom.coordinates.filter((p) => Array.isArray(p) && p.length >= 2)
  }
  return []
}

/** 按河流等级与流量计算干支流分级基准半宽（米）、水深权重与汇流权重 */
const computeRiverProfile = (feature, defaultHalfWidth) => {
  const props = feature && (feature.properties || feature.attributes)
  const rawFlow = props && props.flow !== undefined && props.flow !== null && props.flow !== ''
    ? Number.parseFloat(props.flow)
    : Number.NaN
  const rawLevel = props && props.level !== undefined && props.level !== null && props.level !== ''
    ? Number.parseInt(props.level, 10)
    : Number.NaN

  if (!Number.isFinite(rawFlow) && !Number.isFinite(rawLevel)) {
    return {
      halfWidthMeters: defaultHalfWidth,
      depthScale: 1.0,
      flowWeight: 1.0,
    }
  }

  let flowVal = rawFlow
  if (!Number.isFinite(flowVal)) {
    if (rawLevel <= 3) flowVal = 1200
    else if (rawLevel === 4) flowVal = 20
    else flowVal = 3
  }

  const logMin = Math.log10(1.0)
  const logMax = Math.log10(1600.0)
  const t = Math.min(Math.max((Math.log10(Math.max(flowVal, 0.3) + 0.7) - logMin) / (logMax - logMin), 0), 1)

  const halfWidthMeters = 48.0 + t * 88.0 // 支沟 ~52m, 金汤河 ~92m, 大渡河 ~136m（再乘实时 widthScale）
  const depthScale = 0.56 + t * 0.54
  const flowWeight = 0.32 + t * 1.68

  return { halfWidthMeters, depthScale, flowWeight }
}

/** 注册 Cesium GroundPrimitive 原生贴地拟真河流材质（纯 ASCII GLSL 300 es） */
function ensureGroundRiverMaterialRegistered(Cesium) {
  if (Cesium.Material._materialCache.getMaterial(RIVER_MATERIAL_TYPE)) {
    return
  }

  const source = `
    float grHash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    float grValueNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = grHash21(i);
      float b = grHash21(i + vec2(1.0, 0.0));
      float c = grHash21(i + vec2(0.0, 1.0));
      float d = grHash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float grFbm3(vec2 p) {
      float v = 0.0;
      float a = 0.54;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 3; i++) {
        v += a * grValueNoise(p);
        p = rot * p * 2.04 + vec2(11.3, 5.9);
        a *= 0.48;
      }
      return v;
    }

    float grProceduralWave(vec2 wp, vec2 flowDir, float localSpeed, float confluence, float detailFade, float t) {
      float cycle = 0.24;
      float phase0 = fract(t * cycle);
      float phase1 = fract(t * cycle + 0.5);
      float blend = abs(2.0 * phase0 - 1.0);

      vec2 perpDir = vec2(-flowDir.y, flowDir.x);
      vec2 advect = flowDir * (localSpeed * 0.72);

      vec2 p0 = wp - advect * phase0;
      vec2 p1 = wp - advect * phase1 + vec2(2.37, 1.71);

      vec2 f0 = vec2(dot(p0, flowDir) * 3.8, dot(p0, perpDir) * 5.6);
      vec2 f1 = vec2(dot(p1, flowDir) * 3.8 + 9.3, dot(p1, perpDir) * 5.6 + 4.7);
      float mainWave = mix(grFbm3(f0), grFbm3(f1), blend);

      if (detailFade < 0.02) {
        return mainWave;
      }

      float fp0 = fract(t * 0.40 + 0.17);
      float fp1 = fract(t * 0.40 + 0.67);
      float fBlend = abs(2.0 * fp0 - 1.0);
      vec2 fineAdvect = flowDir * (localSpeed * 0.52);
      vec2 q0 = (wp - fineAdvect * fp0) * 8.6 + vec2(3.1, 6.4);
      vec2 q1 = (wp - fineAdvect * fp1) * 8.6 + vec2(15.7, 2.9);
      float fineRipple = mix(grFbm3(q0), grFbm3(q1), fBlend);

      return mix(mainWave, fineRipple, (0.32 + confluence * 0.22) * detailFade);
    }

    vec3 grBlendNormals(vec3 n1, vec3 n2) {
      return normalize(vec3(n1.xy + n2.xy, n1.z * n2.z));
    }

    vec3 grSampleFlowNormal(sampler2D tex, vec2 wp, float scale, vec2 wpDdx, vec2 wpDdy, vec2 flowVec, float phase0, float phase1, float blend, vec2 offset) {
      vec2 scaledWp = wp * scale;
      vec2 ddx = wpDdx * scale;
      vec2 ddy = wpDdy * scale;
      vec2 uv0 = fract(scaledWp - flowVec * phase0);
      vec2 uv1 = fract(scaledWp - flowVec * phase1 + offset);
      vec3 n0 = textureGrad(tex, uv0, ddx, ddy).rgb * 2.0 - 1.0;
      vec3 n1 = textureGrad(tex, uv1, ddx, ddy).rgb * 2.0 - 1.0;
      return normalize(mix(n0, n1, blend));
    }

    float grSampleFlowLuma(sampler2D tex, vec2 wp, float scale, vec2 wpDdx, vec2 wpDdy, vec2 flowVec, float phase0, float phase1, float blend, vec2 offset) {
      vec2 scaledWp = wp * scale;
      vec2 ddx = wpDdx * scale;
      vec2 ddy = wpDdy * scale;
      vec2 uv0 = fract(scaledWp - flowVec * phase0);
      vec2 uv1 = fract(scaledWp - flowVec * phase1 + offset);
      float v0 = dot(textureGrad(tex, uv0, ddx, ddy).rgb, vec3(0.299, 0.587, 0.114));
      float v1 = dot(textureGrad(tex, uv1, ddx, ddy).rgb, vec3(0.299, 0.587, 0.114));
      return mix(v0, v1, blend);
    }

    czm_material czm_getMaterial(czm_materialInput materialInput) {
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 uv = materialInput.st;

      // Evaluate continuous derivatives uniformly BEFORE any conditional discard
      vec2 meterPos = vec2(uv.x * domainSizeMeters.x, uv.y * domainSizeMeters.y);
      vec2 meterDdx = dFdx(meterPos);
      vec2 meterDdy = dFdy(meterPos);
      float metersPerPixel = max(length(meterDdx), length(meterDdy));
      vec2 wp = meterPos * 0.0011;
      vec2 wpDdx = meterDdx * 0.0011;
      vec2 wpDdy = meterDdy * 0.0011;

      // Read 1024x1024 lossless RGBA maps (A=255 everywhere, zero canvas premultiply corruption)
      vec4 dataSample = texture(riverDataMap, uv);
      float rawDistRatio = dataSample.r * marginRatio;
      float depthScale = clamp(dataSample.g * 1.5, 0.45, 1.2);
      float capMask = dataSample.b;

      // Real-time width multiplier scaling normalized channel distance
      float safeWidth = max(widthScale, 0.25);
      float distRatio = rawDistRatio / safeWidth;

      if (capMask < 0.015 || distRatio > 1.08) {
        discard;
      }

      float detailFade = 1.0 - smoothstep(2.8, 16.0, metersPerPixel);
      float macroFade = 1.0 - smoothstep(14.0, 65.0, metersPerPixel);

      // Gentle organic shoreline modulation so banks look natural rather than ruler-straight
      float bankWobble = (grValueNoise(meterPos * 0.011) - 0.5) * 0.11;
      float shapedRatio = clamp(distRatio + bankWobble * smoothstep(0.35, 0.95, distRatio), 0.0, 1.2);

      // Smooth outer bank feathering (completely eliminates hard jagged cutoffs)
      float edgeFeather = 1.0 - smoothstep(0.68, 1.04, shapedRatio);

      // Reconstruct exact local horizontal water-plane ENU basis in Eye Space
      vec3 terrainNormalEC = normalize(materialInput.normalEC);
      vec3 posEC = -materialInput.positionToEyeEC;
      vec3 posWC = (czm_inverseView * vec4(posEC, 1.0)).xyz;
      vec3 upWC = normalize(posWC);
      vec3 eastWC = normalize(cross(vec3(0.0, 0.0, 1.0), upWC));
      vec3 northWC = normalize(cross(upWC, eastWC));
      mat3 viewRot = mat3(czm_view);
      vec3 eastEC = normalize(viewRot * eastWC);
      vec3 northEC = normalize(viewRot * northWC);
      vec3 upEC = normalize(viewRot * upWC);
      mat3 flatEnuToEye = mat3(eastEC, northEC, upEC);

      // GPU terrain-slope bank clipping: keep river center intact, fade out gently on steep canyon cliffs
      float terrainFlatness = clamp(dot(terrainNormalEC, upEC), 0.0, 1.0);
      float outerZone = smoothstep(0.30, 0.82, shapedRatio);
      float slopeMask = mix(1.0, smoothstep(0.64, 0.87, terrainFlatness), outerZone);

      float waterMask = capMask * edgeFeather * slopeMask;
      if (waterMask < 0.008) {
        discard;
      }

      // Decode ENU 2D flow field & confluence turbulence
      vec4 flowSample = texture(riverFlowMap, uv);
      vec2 rawFlow = flowSample.rg * 2.0 - 1.0;
      float flowLen = length(rawFlow);
      vec2 flowDir = flowLen > 0.01 ? (rawFlow / flowLen) : vec2(0.0, -1.0);
      float confluenceFactor = clamp(flowSample.b, 0.0, 1.0);
      float localSpeed = (0.82 + depthScale * 0.28) * (1.0 + confluenceFactor * 0.14);

      float phase0 = fract(uTime * 0.25);
      float phase1 = fract(uTime * 0.25 + 0.5);
      float flowBlend = abs(2.0 * phase0 - 1.0);

      float fastPhase0 = fract(uTime * 0.38 + 0.21);
      float fastPhase1 = fract(uTime * 0.38 + 0.71);
      float fastBlend = abs(2.0 * fastPhase0 - 1.0);

      float effectiveWave = waveStrength * (0.42 + 0.58 * macroFade) * (1.0 + confluenceFactor * 0.32);
      vec3 tangentNormal = vec3(0.0, 0.0, 1.0);
      float waveCrest = 0.0;
      float foamPattern = 0.0;
      float specularMask = 1.0;

      if (surfaceMode < 0.5 && hasDetailTextures > 0.5) {
        vec2 flowVec1 = flowDir * (localSpeed * 0.78);
        vec2 flowVec2 = flowDir * (localSpeed * 1.04);

        vec3 n1 = grSampleFlowNormal(waterNormalMap, wp, 1.15, wpDdx, wpDdy, flowVec1, phase0, phase1, flowBlend, vec2(0.37, 0.71));
        vec3 n2 = grSampleFlowNormal(waterNormalMap, wp, 2.35, wpDdx, wpDdy, flowVec2, fastPhase0, fastPhase1, fastBlend, vec2(0.61, 0.29));

        float fineWeight = 0.48 * detailFade;
        tangentNormal = grBlendNormals(
          vec3(n1.xy * (effectiveWave * 0.78), n1.z),
          vec3(n2.xy * (effectiveWave * fineWeight), n2.z)
        );

        if (confluenceFactor > 0.02 && detailFade > 0.05) {
          vec2 swirlDir = normalize(flowDir + vec2(-flowDir.y, flowDir.x) * 0.45);
          vec3 nEddy = grSampleFlowNormal(waterNormalMap, wp, 3.6, wpDdx, wpDdy, swirlDir * (localSpeed * 0.70), fastPhase0, fastPhase1, fastBlend, vec2(0.19, 0.83));
          tangentNormal = grBlendNormals(
            tangentNormal,
            vec3(nEddy.xy * (effectiveWave * 0.36 * confluenceFactor * detailFade), nEddy.z)
          );
        }

        // Smooth normal toward flat vertical at high altitude to eliminate aliasing noise
        tangentNormal = normalize(mix(vec3(0.0, 0.0, 1.0), tangentNormal, 0.30 + 0.70 * detailFade));
        waveCrest = clamp((1.0 - tangentNormal.z) * 5.2, 0.0, 1.0);

        float f1 = grSampleFlowLuma(foamMap, wp, 2.1, wpDdx, wpDdy, flowVec1 * 1.08, phase0, phase1, flowBlend, vec2(0.43, 0.67));
        float f2 = grSampleFlowLuma(foamMap, wp, 3.8, wpDdx, wpDdy, flowVec2 * 1.16, fastPhase0, fastPhase1, fastBlend, vec2(0.29, 0.53));
        foamPattern = smoothstep(0.36, 0.78, mix(f1, f1 * 0.62 + f2 * 0.38, detailFade));

        float specTex = grSampleFlowLuma(waterSpecularMap, wp, 1.9, wpDdx, wpDdy, flowVec1, phase0, phase1, flowBlend, vec2(0.51, 0.19));
        specularMask = mix(0.68, 1.25, mix(0.5, specTex, detailFade));
      } else {
        float eps = mix(0.032, 0.015, detailFade);
        float hC = grProceduralWave(wp, flowDir, localSpeed, confluenceFactor, detailFade, uTime);
        float hX = grProceduralWave(wp + vec2(eps, 0.0), flowDir, localSpeed, confluenceFactor, detailFade, uTime);
        float hY = grProceduralWave(wp + vec2(0.0, eps), flowDir, localSpeed, confluenceFactor, detailFade, uTime);

        float gradScale = effectiveWave * mix(0.14, 0.24, detailFade);
        tangentNormal = normalize(vec3((hC - hX) / eps * gradScale, (hC - hY) / eps * gradScale, 1.0));
        waveCrest = smoothstep(0.48, 0.78, hC);

        vec2 foamAdvect = flowDir * (localSpeed * 0.85);
        float fn0 = grFbm3((wp - foamAdvect * phase0) * 6.2);
        float fn1 = grFbm3((wp - foamAdvect * phase1) * 6.2 + vec2(11.3, 6.7));
        float fMain = mix(fn0, fn1, flowBlend);

        float fn2 = grFbm3((wp - foamAdvect * fastPhase0) * 11.4 + vec2(4.1, 8.9));
        float fn3 = grFbm3((wp - foamAdvect * fastPhase1) * 11.4 + vec2(17.5, 3.3));
        float fDetail = mix(fn2, fn3, fastBlend);

        foamPattern = smoothstep(0.44, 0.78, mix(fMain, fMain * 0.62 + fDetail * 0.38, detailFade));
        specularMask = mix(0.76, 1.20, smoothstep(0.40, 0.76, hC));
      }

      // Transform perturbed horizontal water normal into Eye Space
      vec3 normalEC = normalize(flatEnuToEye * tangentNormal);
      vec3 V = normalize(materialInput.positionToEyeEC);

      // Natural daytime canyon lighting blended smoothly with Cesium sun
      vec3 daySunEC = normalize(flatEnuToEye * normalize(vec3(0.52, 0.38, 0.84)));
      vec3 cesiumSunEC = normalize(czm_sunDirectionEC);
      float sunElev = dot(upEC, cesiumSunEC);
      vec3 L = normalize(mix(daySunEC, cesiumSunEC, smoothstep(0.18, 0.48, sunElev)));
      vec3 H = normalize(L + V);

      float ndv = clamp(dot(normalEC, V), 0.0, 1.0);
      float ndl = max(dot(normalEC, L), 0.0);
      float fresnel = 0.03 + 0.97 * pow(1.0 - ndv, 4.6);

      // Analytical cross-channel depth profile (deep emerald channel center -> translucent glacial jade banks)
      float crossDepth = clamp(1.0 - shapedRatio * shapedRatio, 0.0, 1.0);
      float channelDepth = clamp(pow(crossDepth, 0.85) * depthScale * (0.72 + 0.28 * slopeMask), 0.0, 1.0);
      float transmittance = exp(-channelDepth * 2.45);

      // Authentic Sichuan Dadu River emerald-teal optical water body
      vec3 waterBody = mix(shallowColor.rgb, deepColor.rgb, smoothstep(0.0, 1.0, pow(channelDepth, 0.72)));

      // Soft directional flow-stream tint so water movement reads cleanly from high canyon overview
      float streamStreak = grFbm3(vec2(
        dot(wp - flowDir * (localSpeed * 0.55 * phase0), flowDir) * 2.4,
        dot(wp - flowDir * (localSpeed * 0.55 * phase0), vec2(-flowDir.y, flowDir.x)) * 7.8
      ));
      float streamStreak1 = grFbm3(vec2(
        dot(wp - flowDir * (localSpeed * 0.55 * phase1), flowDir) * 2.4 + 6.1,
        dot(wp - flowDir * (localSpeed * 0.55 * phase1), vec2(-flowDir.y, flowDir.x)) * 7.8 + 3.4
      ));
      float flowRibbon = mix(streamStreak, streamStreak1, flowBlend);
      waterBody = mix(waterBody, waterBody * (0.88 + 0.26 * flowRibbon), 0.55);

      // Subtle glacial-jade subsurface scattering along sunlit crests and confluences
      float sssDir = pow(clamp(dot(V, -L + normalEC * 0.42), 0.0, 1.0), 3.2);
      vec3 sssColor = vec3(0.14, 0.52, 0.46) * (sssDir * 0.30 + waveCrest * 0.18 * ndl + confluenceFactor * 0.14) * (1.0 - channelDepth * 0.30);
      waterBody = waterBody * (0.62 + 0.46 * ndl) + sssColor;

      // Subtle riverbed pebble warmth visible only in shallow feathered edges
      vec3 bedTint = vec3(0.24, 0.36, 0.33) * (0.65 + 0.35 * max(dot(upEC, L), 0.0));
      vec3 refracted = mix(waterBody, bedTint, transmittance * 0.24);

      // Soft alpine sky reflection (gentle Fresnel so natural canyon emerald stays dominant)
      vec3 R = reflect(-V, normalEC);
      float reflUp = dot(R, upEC);
      vec3 skyRefl = mix(skyHorizon.rgb, skyZenith.rgb, smoothstep(-0.05, 0.72, reflUp));
      vec3 finalColor = mix(refracted, skyRefl, clamp(fresnel * 0.56, 0.04, 0.62));

      // Anti-aliased dual-layer sun specular (no high-altitude white-dot sparkle noise)
      float ndh = max(dot(normalEC, H), 0.0);
      float broadPower = mix(24.0, 48.0, detailFade);
      float specBroad = pow(ndh, broadPower) * (0.20 + 0.16 * macroFade);
      float specSparkle = pow(ndh, 160.0) * (0.68 * detailFade) * specularMask;
      finalColor += sunColor.rgb * (specBroad + specSparkle) * (0.30 + 0.70 * fresnel);

      // Soft shore & confluence whitewater foam (kept inside feathered bank, never pixelated spikes)
      float bankFoamBand = smoothstep(0.56, 0.86, shapedRatio) * (1.0 - smoothstep(0.86, 1.02, shapedRatio));
      float cliffSplash = (1.0 - slopeMask) * smoothstep(0.35, 0.72, shapedRatio) * 0.55;
      float confluenceFoam = confluenceFactor * (0.42 + 0.58 * waveCrest) * 0.72;

      float foamMask = clamp(
        (max(bankFoamBand * 0.72, cliffSplash) + waveCrest * 0.16 * detailFade + confluenceFoam) * foamPattern * foamIntensity,
        0.0,
        0.78
      );
      vec3 foamCol = mix(vec3(0.86, 0.94, 0.92), sunColor.rgb, 0.24);
      finalColor = mix(finalColor, foamCol, foamMask);

      // Soft filmic highlight rolloff
      finalColor = (finalColor * (2.51 * finalColor + 0.03)) / (finalColor * (2.43 * finalColor + 0.59) + 0.14);

      // Smooth alpha blending into real satellite riverbanks
      float coreAlpha = mix(0.62, 0.96, 1.0 - transmittance * 0.65);
      float alpha = clamp(waterMask * coreAlpha * waterOpacity + foamMask * waterMask * 0.22, 0.0, 0.96);

      material.diffuse = finalColor;
      material.alpha = alpha;
      return material;
    }
  `

  Cesium.Material._materialCache.addMaterial(RIVER_MATERIAL_TYPE, {
    fabric: {
      type: RIVER_MATERIAL_TYPE,
      uniforms: {
        riverDataMap: Cesium.Material.DefaultImageId,
        riverFlowMap: Cesium.Material.DefaultImageId,
        waterNormalMap: Cesium.Material.DefaultImageId,
        foamMap: Cesium.Material.DefaultImageId,
        waterSpecularMap: Cesium.Material.DefaultImageId,
        hasDetailTextures: 0.0,
        uTime: 0.0,
        surfaceMode: 0.0,
        widthScale: 1.25,
        waveStrength: 0.9,
        foamIntensity: 0.72,
        waterOpacity: 0.88,
        marginRatio: MARGIN_RATIO,
        domainSizeMeters: new Cesium.Cartesian2(15000.0, 16000.0),
        sunColor: Cesium.Color.fromCssColorString('#fff5e4'),
        skyZenith: Cesium.Color.fromCssColorString('#7cb0c9'),
        skyHorizon: Cesium.Color.fromCssColorString('#cde3e2'),
        shallowColor: Cesium.Color.fromCssColorString('#4ea99a'),
        deepColor: Cesium.Color.fromCssColorString('#10454f'),
      },
      source,
    },
    translucent: true,
  })
}

/**
 * 创建可嵌入 ShaderMap.vue 的 Cesium 原生贴地拟真河流控制器：
 * 支持单/多河道缓存切换、贴图/纯程序化切换、实时河宽与光学参数调节及完整清理。
 */
export function createCesiumRealisticRiverEffect({ Cesium, viewer, initialParams = {} }) {
  ensureGroundRiverMaterialRegistered(Cesium)

  const params = {
    ...DEFAULT_REALISTIC_RIVER_PARAMS,
    ...initialParams,
  }

  const midLatRad = ((RIVER_BBOX.minLat + RIVER_BBOX.maxLat) * 0.5 * Math.PI) / 180
  const domainWidthMeters = (RIVER_BBOX.maxLon - RIVER_BBOX.minLon) * 111320.0 * Math.cos(midLatRad)
  const domainHeightMeters = (RIVER_BBOX.maxLat - RIVER_BBOX.minLat) * 110574.0
  const cellMetersX = domainWidthMeters / (GRID_W - 1)
  const cellMetersY = domainHeightMeters / (GRID_H - 1)
  const invLonRange = 1 / (RIVER_BBOX.maxLon - RIVER_BBOX.minLon)
  const invLatRange = 1 / (RIVER_BBOX.maxLat - RIVER_BBOX.minLat)

  const datasetCache = new Map() // datasetKey -> { primitive, material }

  let activePrimitive = null
  let activeMaterial = null
  let detailTexturesPromise = null
  let terrainHeightsPromise = null
  let detailTextures = { normal: null, foam: null, specular: null }
  let switchToken = 0
  let disposed = false
  let elapsed = 0
  let lastNow = performance.now()

  const ensureDetailTextures = () => {
    if (!detailTexturesPromise) {
      detailTexturesPromise = Promise.all([
        loadImageOnce('/images/WaterNormal.jpg'),
        loadImageOnce('/images/foam.jpg'),
        loadImageOnce('/images/WaterSpecular.jpg'),
      ]).then(([normal, foam, specular]) => {
        detailTextures = { normal, foam, specular }
        return detailTextures
      })
    }
    return detailTexturesPromise
  }

  const ensureGroundTerrainHeights = () => {
    if (!terrainHeightsPromise) {
      if (typeof window !== 'undefined' && !window.CESIUM_BASE_URL) {
        window.CESIUM_BASE_URL = '/cesium/'
      }
      terrainHeightsPromise =
        typeof Cesium.GroundPrimitive.initializeTerrainHeights === 'function'
          ? Cesium.GroundPrimitive.initializeTerrainHeights()
              .then(() => true)
              .catch((err) => {
                console.warn('[RealisticRiver] initializeTerrainHeights 失败，切换异步贴地模式:', err)
                return false
              })
          : Promise.resolve(false)
    }
    return terrainHeightsPromise
  }

  const applyDetailTexturesToMaterial = (material) => {
    if (!material || (typeof material.isDestroyed === 'function' && material.isDestroyed()) || !material.uniforms) {
      return
    }
    if (detailTextures.normal && detailTextures.foam && detailTextures.specular) {
      material.uniforms.waterNormalMap = detailTextures.normal
      material.uniforms.foamMap = detailTextures.foam
      material.uniforms.waterSpecularMap = detailTextures.specular
      material.uniforms.hasDetailTextures = 1.0
    } else {
      material.uniforms.hasDetailTextures = 0.0
    }
  }

  const syncActiveUniforms = () => {
    if (
      activeMaterial &&
      !(typeof activeMaterial.isDestroyed === 'function' && activeMaterial.isDestroyed()) &&
      activeMaterial.uniforms
    ) {
      activeMaterial.uniforms.surfaceMode = params.surfaceMode
      activeMaterial.uniforms.widthScale = params.widthScale
      activeMaterial.uniforms.waveStrength = params.waveStrength
      activeMaterial.uniforms.foamIntensity = params.foamIntensity
      activeMaterial.uniforms.waterOpacity = params.waterOpacity
    }
  }

  const onPreUpdate = () => {
    if (disposed) return
    const now = performance.now()
    const dt = Math.min(Math.max((now - lastNow) / 1000, 0), 0.05)
    lastNow = now
    if (dt <= 0) return

    elapsed = (elapsed + dt * params.flowSpeed) % 1000.0
    if (
      activeMaterial &&
      !(typeof activeMaterial.isDestroyed === 'function' && activeMaterial.isDestroyed()) &&
      activeMaterial.uniforms
    ) {
      activeMaterial.uniforms.uTime = elapsed
    }
  }

  viewer.scene.preUpdate.addEventListener(onPreUpdate)

  /** 烘焙指定数据集的 1024×1024 连续距离/流场双贴图并构建贴地 GroundPrimitive */
  const buildDatasetEntry = async (datasetKey) => {
    if (datasetCache.has(datasetKey)) {
      return datasetCache.get(datasetKey)
    }

    const cfg = REALISTIC_RIVER_DATASETS[datasetKey]
    if (!cfg) return null

    const [response, , terrainHeightsReady] = await Promise.all([
      fetch(cfg.url),
      ensureDetailTextures(),
      ensureGroundTerrainHeights(),
    ])
    if (!response.ok) throw new Error(`河道数据加载失败 (${cfg.url}): HTTP ${response.status}`)
    const data = await response.json()
    if (disposed) return null

    // 1. 解析折线并建立米制坐标与平滑 ENU 切向
    const rivers = []
    if (data.features && Array.isArray(data.features)) {
      data.features.forEach((feature) => {
        const paths = extractFeaturePaths(feature)
        if (!paths.length) return
        const profile = computeRiverProfile(feature, cfg.defaultHalfWidthMeters)

        paths.forEach((path) => {
          const pts = []
          for (let i = 0; i < path.length; i++) {
            const lon = Number(path[i][0])
            const lat = Number(path[i][1])
            if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue
            const gx = Math.min(Math.max((lon - RIVER_BBOX.minLon) * invLonRange, 0), 1) * (GRID_W - 1)
            const gy = Math.min(Math.max(1 - (lat - RIVER_BBOX.minLat) * invLatRange, 0), 1) * (GRID_H - 1)
            const eastM = gx * cellMetersX
            const northM = (GRID_H - 1 - gy) * cellMetersY
            if (pts.length > 0) {
              const prev = pts[pts.length - 1]
              if (Math.hypot(eastM - prev.eastM, northM - prev.northM) < 2.0) continue
            }
            pts.push({ gx, gy, eastM, northM, tx: 0, ty: -1 })
          }
          if (pts.length < 2) return

          for (let i = 0; i < pts.length; i++) {
            let sx = 0
            let sy = 0
            if (i > 0) {
              const de = pts[i].eastM - pts[i - 1].eastM
              const dn = pts[i].northM - pts[i - 1].northM
              const l = Math.hypot(de, dn) || 1
              sx += de / l
              sy += dn / l
            }
            if (i < pts.length - 1) {
              const de = pts[i + 1].eastM - pts[i].eastM
              const dn = pts[i + 1].northM - pts[i].northM
              const l = Math.hypot(de, dn) || 1
              sx += de / l
              sy += dn / l
            }
            const sl = Math.hypot(sx, sy)
            pts[i].tx = sl > 1e-5 ? sx / sl : 0
            pts[i].ty = sl > 1e-5 ? sy / sl : -1
          }

          rivers.push({
            id: rivers.length,
            points: pts,
            ...profile,
            startIsConfluence: false,
            endIsConfluence: false,
          })
        })
      })
    }

    if (rivers.length === 0) return null

    // 2. 识别支流交汇端点，避免汇入口产生圆形端帽缝隙
    const findNearestOtherRiverDist = (pt, selfId) => {
      let bestDistSq = Infinity
      let bestHalfW = 100.0
      for (let ri = 0; ri < rivers.length; ri++) {
        const other = rivers[ri]
        if (other.id === selfId) continue
        const pts = other.points
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i]
          const b = pts[i + 1]
          const de = b.eastM - a.eastM
          const dn = b.northM - a.northM
          const lenSq = de * de + dn * dn
          let t = lenSq > 1e-6 ? ((pt.eastM - a.eastM) * de + (pt.northM - a.northM) * dn) / lenSq : 0
          if (t < 0) t = 0
          else if (t > 1) t = 1
          const ce = a.eastM + t * de
          const cn = a.northM + t * dn
          const dSq = (pt.eastM - ce) * (pt.eastM - ce) + (pt.northM - cn) * (pt.northM - cn)
          if (dSq < bestDistSq) {
            bestDistSq = dSq
            bestHalfW = other.halfWidthMeters
          }
        }
      }
      return { dist: Math.sqrt(bestDistSq), halfW: bestHalfW }
    }

    if (rivers.length > 1) {
      for (let ri = 0; ri < rivers.length; ri++) {
        const river = rivers[ri]
        const startHit = findNearestOtherRiverDist(river.points[0], river.id)
        if (startHit.dist <= startHit.halfW * 1.85) river.startIsConfluence = true

        const endHit = findNearestOtherRiverDist(river.points[river.points.length - 1], river.id)
        if (endHit.dist <= endHit.halfW * 1.85) river.endIsConfluence = true
      }
    }

    // 3. 空间网格分桶（16×16 格网桶）仅扫描河廊覆盖像素，~50ms 完成 1024×1024 烘焙
    const segments = []
    for (let ri = 0; ri < rivers.length; ri++) {
      const river = rivers[ri]
      const pts = river.points
      const searchR = river.halfWidthMeters * MARGIN_RATIO
      const searchRSq = searchR * searchR
      const rGridX = searchR / cellMetersX + 2.0
      const rGridY = searchR / cellMetersY + 2.0

      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i]
        const p2 = pts[i + 1]
        const de = p2.eastM - p1.eastM
        const dn = p2.northM - p1.northM
        const len = Math.hypot(de, dn)
        if (len < 1e-3) continue

        segments.push({
          riverId: river.id,
          halfWidthMeters: river.halfWidthMeters,
          searchRSq,
          p1,
          p2,
          de,
          dn,
          len,
          lenSq: len * len,
          minGx: Math.max(0, Math.floor(Math.min(p1.gx, p2.gx) - rGridX)),
          maxGx: Math.min(GRID_W - 1, Math.ceil(Math.max(p1.gx, p2.gx) + rGridX)),
          minGy: Math.max(0, Math.floor(Math.min(p1.gy, p2.gy) - rGridY)),
          maxGy: Math.min(GRID_H - 1, Math.ceil(Math.max(p1.gy, p2.gy) + rGridY)),
          isFreeStart: i === 0 && !river.startIsConfluence,
          isFreeEnd: i === pts.length - 2 && !river.endIsConfluence,
        })
      }
    }

    const bucketStep = 16
    const gridBuckets = new Map()
    for (let si = 0; si < segments.length; si++) {
      const seg = segments[si]
      const bx0 = Math.floor(seg.minGx / bucketStep)
      const bx1 = Math.floor(seg.maxGx / bucketStep)
      const by0 = Math.floor(seg.minGy / bucketStep)
      const by1 = Math.floor(seg.maxGy / bucketStep)
      for (let by = by0; by <= by1; by++) {
        for (let bx = bx0; bx <= bx1; bx++) {
          const key = by * 10000 + bx
          let list = gridBuckets.get(key)
          if (!list) {
            list = []
            gridBuckets.set(key, list)
          }
          list.push(si)
        }
      }
    }

    // 4. 编码两张 1024×1024 标准 RGBA Canvas 贴图（全像素 A=255，杜绝 2D Canvas 预乘清零）
    const dataCanvas = document.createElement('canvas')
    dataCanvas.width = GRID_W
    dataCanvas.height = GRID_H
    const dataCtx = dataCanvas.getContext('2d')
    const dataImg = dataCtx.createImageData(GRID_W, GRID_H)

    const flowCanvas = document.createElement('canvas')
    flowCanvas.width = GRID_W
    flowCanvas.height = GRID_H
    const flowCtx = flowCanvas.getContext('2d')
    const flowImg = flowCtx.createImageData(GRID_W, GRID_H)

    const dPx = dataImg.data
    const fPx = flowImg.data
    const totalCells = GRID_W * GRID_H

    // 预填安全背景值：distRatio=MARGIN_RATIO(255), depthScale=1.0(170), capMask=0, A=255
    for (let i = 0; i < totalCells; i++) {
      const i4 = i * 4
      dPx[i4] = 255
      dPx[i4 + 1] = 170
      dPx[i4 + 2] = 0
      dPx[i4 + 3] = 255

      fPx[i4] = 128
      fPx[i4 + 1] = 0
      fPx[i4 + 2] = 0
      fPx[i4 + 3] = 255
    }

    const riverCount = rivers.length
    const bestDistSq = new Float32Array(riverCount)
    const bestDirE = new Float32Array(riverCount)
    const bestDirN = new Float32Array(riverCount)
    const bestCap = new Float32Array(riverCount)
    const activeIds = new Int32Array(riverCount)

    const invMargin = 1.0 / MARGIN_RATIO

    for (let gy = 0; gy < GRID_H; gy++) {
      const by = Math.floor(gy / bucketStep)
      const northM = (GRID_H - 1 - gy) * cellMetersY
      const rowOffset = gy * GRID_W

      for (let gx = 0; gx < GRID_W; gx++) {
        const bx = Math.floor(gx / bucketStep)
        const bucket = gridBuckets.get(by * 10000 + bx)
        if (!bucket) continue

        const eastM = gx * cellMetersX
        for (let r = 0; r < riverCount; r++) {
          bestDistSq[r] = Infinity
          bestCap[r] = 9999.0
        }

        for (let bi = 0; bi < bucket.length; bi++) {
          const seg = segments[bucket[bi]]
          if (gx < seg.minGx || gx > seg.maxGx || gy < seg.minGy || gy > seg.maxGy) continue

          const tUnclamped = ((eastM - seg.p1.eastM) * seg.de + (northM - seg.p1.northM) * seg.dn) / seg.lenSq
          let t = tUnclamped
          if (t < 0) t = 0
          else if (t > 1) t = 1

          const ce = seg.p1.eastM + t * seg.de
          const cn = seg.p1.northM + t * seg.dn
          const dSq = (eastM - ce) * (eastM - ce) + (northM - cn) * (northM - cn)
          if (dSq > seg.searchRSq) continue

          let capDist = 0
          if (seg.isFreeStart && tUnclamped < 0) {
            capDist = -tUnclamped * seg.len
          } else if (seg.isFreeEnd && tUnclamped > 1) {
            capDist = (tUnclamped - 1) * seg.len
          }

          const rid = seg.riverId
          if (dSq < bestDistSq[rid] - 1e-3) {
            bestDistSq[rid] = dSq
            const te = seg.p1.tx * (1 - t) + seg.p2.tx * t
            const tn = seg.p1.ty * (1 - t) + seg.p2.ty * t
            const tl = Math.hypot(te, tn)
            bestDirE[rid] = tl > 1e-5 ? te / tl : seg.de / seg.len
            bestDirN[rid] = tl > 1e-5 ? tn / tl : seg.dn / seg.len
            bestCap[rid] = capDist
          } else if (Math.abs(dSq - bestDistSq[rid]) <= 1e-3) {
            if (capDist < bestCap[rid]) bestCap[rid] = capDist
          }
        }

        let activeCount = 0
        for (let r = 0; r < riverCount; r++) {
          if (bestDistSq[r] < Infinity) activeIds[activeCount++] = r
        }
        if (activeCount === 0) continue

        let distRatio = MARGIN_RATIO
        let depthScale = 1.0
        let capMask = 0.0
        let flowE = 0.0
        let flowN = -1.0
        let confluence = 0.0

        if (activeCount === 1) {
          const rid = activeIds[0]
          const river = rivers[rid]
          distRatio = Math.sqrt(bestDistSq[rid]) / river.halfWidthMeters
          depthScale = river.depthScale
          capMask = 1.0 - smoothstep(0.0, 95.0, bestCap[rid])
          flowE = bestDirE[rid]
          flowN = bestDirN[rid]
          confluence = 0.0
        } else {
          let hW = 0
          let bDepthScale = 0
          let fE = 0
          let fN = 0
          let unionRatio = 999.0
          let minCap = 9999.0

          let top1P = 0
          let top2P = 0
          let top1Rid = activeIds[0]
          let top2Rid = activeIds[1]

          for (let ai = 0; ai < activeCount; ai++) {
            const rid = activeIds[ai]
            const river = rivers[rid]
            const ratio = Math.sqrt(bestDistSq[rid]) / river.halfWidthMeters
            const cap = bestCap[rid]
            const capAtten = 1.0 - smoothstep(0.0, 95.0, cap)
            const presence = smoothstep(MARGIN_RATIO, 0.25, ratio) * capAtten
            const proxW = Math.exp(-2.4 * ratio * ratio) * (0.04 + presence)

            bDepthScale += proxW * river.depthScale
            hW += proxW

            const fw = proxW * river.flowWeight
            fE += fw * bestDirE[rid]
            fN += fw * bestDirN[rid]

            unionRatio = ai === 0 ? ratio : sminPoly(unionRatio, ratio, 0.22)
            if (cap < minCap) minCap = cap

            if (presence > top1P) {
              top2P = top1P
              top2Rid = top1Rid
              top1P = presence
              top1Rid = rid
            } else if (presence > top2P) {
              top2P = presence
              top2Rid = rid
            }
          }

          const invH = hW > 1e-6 ? 1 / hW : 1
          const fLen = Math.hypot(fE, fN)
          flowE = fLen > 1e-5 ? fE / fLen : bestDirE[top1Rid]
          flowN = fLen > 1e-5 ? fN / fLen : bestDirN[top1Rid]

          const overlap = top1P > 1e-4 ? Math.min(top2P / top1P, 1.0) * smoothstep(1.35, 0.25, unionRatio) : 0.0
          const dirDot = bestDirE[top1Rid] * bestDirE[top2Rid] + bestDirN[top1Rid] * bestDirN[top2Rid]
          const angleShear = 0.35 + 0.65 * Math.min(Math.max((1.0 - dirDot) * 0.5, 0.0), 1.0)

          distRatio = Math.max(unionRatio, 0.0)
          depthScale = bDepthScale * invH
          capMask = 1.0 - smoothstep(0.0, 95.0, minCap)
          confluence = Math.min(Math.max(overlap * angleShear * 1.15, 0.0), 1.0)
        }

        const i4 = (rowOffset + gx) * 4
        dPx[i4] = Math.round(Math.min(Math.max(distRatio * invMargin, 0), 1) * 255)
        dPx[i4 + 1] = Math.round(Math.min(Math.max(depthScale / 1.5, 0), 1) * 255)
        dPx[i4 + 2] = Math.round(Math.min(Math.max(capMask, 0), 1) * 255)
        dPx[i4 + 3] = 255

        fPx[i4] = Math.round(Math.min(Math.max(flowE * 0.5 + 0.5, 0), 1) * 255)
        fPx[i4 + 1] = Math.round(Math.min(Math.max(flowN * 0.5 + 0.5, 0), 1) * 255)
        fPx[i4 + 2] = Math.round(Math.min(Math.max(confluence, 0), 1) * 255)
        fPx[i4 + 3] = 255
      }
    }

    dataCtx.putImageData(dataImg, 0, 0)
    flowCtx.putImageData(flowImg, 0, 0)

    // 5. 构建贴地 GroundPrimitive（ClassificationType.TERRAIN，完全紧贴实时地形永不截断）
    const material = Cesium.Material.fromType(RIVER_MATERIAL_TYPE, {
      riverDataMap: dataCanvas,
      riverFlowMap: flowCanvas,
      uTime: elapsed,
      surfaceMode: params.surfaceMode,
      widthScale: params.widthScale,
      waveStrength: params.waveStrength,
      foamIntensity: params.foamIntensity,
      waterOpacity: params.waterOpacity,
      marginRatio: MARGIN_RATIO,
      domainSizeMeters: new Cesium.Cartesian2(domainWidthMeters, domainHeightMeters),
    })
    applyDetailTexturesToMaterial(material)

    const appearance = new Cesium.MaterialAppearance({
      material,
      flat: true,
      translucent: true,
    })

    const primitive = new Cesium.GroundPrimitive({
      geometryInstances: new Cesium.GeometryInstance({
        geometry: new Cesium.RectangleGeometry({
          rectangle: Cesium.Rectangle.fromDegrees(
            RIVER_BBOX.minLon,
            RIVER_BBOX.minLat,
            RIVER_BBOX.maxLon,
            RIVER_BBOX.maxLat
          ),
          granularity: Cesium.Math.RADIANS_PER_DEGREE * 0.05,
        }),
        id: `ground_realistic_river_${datasetKey}`,
      }),
      appearance,
      classificationType: Cesium.ClassificationType.TERRAIN,
      allowPicking: false,
      asynchronous: !terrainHeightsReady,
      show: false,
    })

    viewer.scene.primitives.add(primitive)

    const entry = { primitive, material }
    datasetCache.set(datasetKey, entry)
    return entry
  }

  const switchDataset = async (datasetKey) => {
    if (disposed || !REALISTIC_RIVER_DATASETS[datasetKey]) return false
    const token = ++switchToken
    params.dataset = datasetKey

    const entry = await buildDatasetEntry(datasetKey)
    if (disposed || token !== switchToken || !entry) return false

    datasetCache.forEach((cached, key) => {
      if (cached.primitive && !cached.primitive.isDestroyed()) {
        cached.primitive.show = key === datasetKey
      }
    })

    activePrimitive = entry.primitive
    activeMaterial = entry.material
    applyDetailTexturesToMaterial(activeMaterial)
    syncActiveUniforms()
    return true
  }

  const updateParams = (patch = {}) => {
    Object.assign(params, patch)
    syncActiveUniforms()
  }

  const flyToConfluence = (duration = 1.6) => {
    if (disposed || !viewer || viewer.isDestroyed()) return
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        REALISTIC_RIVER_VIEW.lon,
        REALISTIC_RIVER_VIEW.lat,
        REALISTIC_RIVER_VIEW.height
      ),
      orientation: {
        heading: Cesium.Math.toRadians(REALISTIC_RIVER_VIEW.headingDeg),
        pitch: Cesium.Math.toRadians(REALISTIC_RIVER_VIEW.pitchDeg),
        roll: 0.0,
      },
      duration,
    })
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    switchToken++

    if (viewer && !viewer.isDestroyed() && viewer.scene) {
      viewer.scene.preUpdate.removeEventListener(onPreUpdate)
      datasetCache.forEach((entry) => {
        if (entry.primitive && !entry.primitive.isDestroyed()) {
          viewer.scene.primitives.remove(entry.primitive)
        }
      })
    }

    datasetCache.clear()
    activePrimitive = null
    activeMaterial = null
  }

  return {
    params,
    switchDataset,
    updateParams,
    flyToConfluence,
    dispose,
  }
}
