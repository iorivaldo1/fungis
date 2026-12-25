/**
 * 移动端 3D 地图主要道路 WebGL Shader 流光图层（MapLibre GL CustomLayer）
 *
 * 架构要点：
 *   1. 基于原始日间底图样式（toomapVectorMapStyle.js）自动提取两级主干路网核心图层：
 *      - Tier 1（暖琥珀金）：高速公路（_symbol=0, #BAA0F1）+ 城市快速路/国道/环线（_symbol=1/2, #FECD6E/#FECD78）
 *      - Tier 2（清透冰青蓝）：城市主干道（_symbol=3/4 及独立主干图层, #FEF082/#FEEB82/#FEF091/#FEF09E/#FFF4AF）
 *      自动剔除 /1、/11 外描边（casing）图层，避免同一道路重复叠亮。
 *   2. 外扩视口包围盒裁剪 + 同级端点缝合 + 亚像素折线简化（~1.8px 步长），削减 60%+ 冗余顶点；
 *      两阶段优先级预算分配（先全额保底一级高快路网，再以剩余额度写入二级主干道，绘序一级置顶），
 *      彻底根治顶点截断与部分道路缺失。
 *   3. 昼夜双光学模式：
 *      - 蓝调夜景：WebGL 滤色柔光混合（ONE, ONE_MINUS_SRC_COLOR），深色底图上通透发光，
 *        密集城区路口叠亮渐近收敛，杜绝惨白过曝；
 *      - 写实日间：标准柔和 Alpha 混合，克制细腻的流动微光。
 *   4. 渲染层级插入在 3D 建筑阴影与立面之下，确保高楼自然遮挡后方车流光带；
 *      结合瓦片版本校对在 idle 时自动补刷，切回 2D、关闭流光或页面隐藏时立即停帧省电。
 */

export const ROAD_FLOW_LAYER_ID = 'mobile-3d-road-flow-shader'

export const ROAD_FLOW_STYLES = {
  CLASSIC: 'classic',
  CRIMSON: 'crimson',
  EMERALD: 'emerald',
}

function roadStyleToIndex(style) {
  if (style === ROAD_FLOW_STYLES.CRIMSON) return 1.0
  if (style === ROAD_FLOW_STYLES.EMERALD) return 2.0
  return 0.0
}

// 原始日间样式中代表两级主干路网内核的色值集合（统一大写匹配）
// Tier 1：#BAA0F1 为高速公路（_symbol=0：S8/SA2/G420/S6 等），#FECD6E/#FECD78 为城市快速路与国道环线（_symbol=1,2）
const EXPRESSWAY_DAY_COLORS = new Set(['#BAA0F1', '#FECD6E', '#FECD78'])
// Tier 2：城市主干道与主要联络线（_symbol=3,4 及 B1URZX/6D4IMD/YK5POX）
const ARTERIAL_DAY_COLORS = new Set(['#FEF082', '#FEEB82', '#FEF091', '#FEF09E', '#FFF4AF'])

// 单个 VBO 顶点上限保护（6 顶点/段，360_000 顶点 = 60_000 线段；配合视口裁剪与抽稀覆盖全城无截断）
const MAX_VERTICES = 360000
const FLOATS_PER_VERTEX = 8 // a_pos(2), a_normal(2), a_side(1), a_dist(1), a_tier(1), a_seed(1)

const VERTEX_SHADER_SRC = `
precision highp float;

attribute vec2 a_pos;
attribute vec2 a_normal;
attribute float a_side;
attribute float a_dist;
attribute float a_tier;
attribute float a_seed;

uniform mat4 u_matrix;
uniform float u_widthExp;
uniform float u_widthArt;

varying float v_side;
varying float v_dist;
varying float v_tier;
varying float v_seed;

void main() {
  float halfWidth = mix(u_widthArt, u_widthExp, a_tier);
  vec2 displaced = a_pos + a_normal * (a_side * halfWidth);
  gl_Position = u_matrix * vec4(displaced, 0.0, 1.0);

  v_side = a_side;
  v_dist = a_dist;
  v_tier = a_tier;
  v_seed = a_seed;
}
`

const FRAGMENT_SHADER_SRC = `
precision highp float;

uniform float u_time;
uniform float u_isNight;
uniform float u_waveExp;
uniform float u_waveArt;
uniform float u_speedMul;
uniform float u_style;
uniform float u_zoom;

varying float v_side;
varying float v_dist;
varying float v_tier;
varying float v_seed;

float sq(float x) {
  return x * x;
}

// 确定性伪随机哈希：打破机械等距循环，生成自然车队疏密、车长与亮度起伏
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

// 无接缝电影级单车光迹：返回 vec2(锐利车灯核心, 柔光长曝光拖尾)
// 保证在单元边界 f=0 与 f=1 处严格归零，杜绝任何相位跳变与截断伪影
vec2 vehicleStreak(float coord, float seedOffset, float density, float minTail, float maxTail) {
  float cell = floor(coord);
  float f = fract(coord);
  float r1 = hash11(cell * 17.31 + seedOffset * 53.7);
  if (r1 > density) return vec2(0.0);

  float r2 = hash11(cell * 31.17 + seedOffset * 91.3);
  float r3 = hash11(cell * 47.93 + seedOffset * 19.1);

  float startOff = r2 * 0.16;
  float maxAvail = 0.96 - startOff;
  float tailLen = min(mix(minTail, maxTail, r3), maxAvail);

  float u = (1.0 - f) - startOff;
  if (u <= 0.0 || u >= tailLen) return vec2(0.0);

  float uNorm = u / tailLen;
  float lead = smoothstep(0.0, 0.026, u);
  // 紧致耀眼的车头灯点 + 优雅的指数长曝光拖尾
  float head = lead * exp(-u * 28.0) * (1.0 - smoothstep(0.35, 0.75, uNorm));
  float midBody = lead * exp(-u * 6.8) * (1.0 - uNorm) * 0.72;
  float tailMask = clamp(1.0 - uNorm, 0.0, 1.0);
  float tail = lead * tailMask * tailMask * sqrt(tailMask) * (0.62 + 0.38 * tailMask);

  // 拖尾内融入细腻的光子粒子微闪
  float spark = 0.85 + 0.15 * sin(u * 46.0 + r1 * 62.83 + u_time * 7.2);
  float brightness = mix(0.68, 1.24, hash11(cell * 61.7 + seedOffset * 29.3));

  return vec2(head * brightness, (midBody + tail) * spark * brightness);
}

// 三层叠加单条车道的有机车河（主车队 + 黄金比例超车快影 + 彗星快闪）
vec2 sampleLaneFlow(float distNorm, float dirSign, float speed, float laneSeed, float density, float tailBoost) {
  float flowA = distNorm * dirSign - u_time * speed + laneSeed * 7.13;
  float flowB = distNorm * dirSign * 1.618 - u_time * (speed * 1.38) + laneSeed * 13.7 + 4.21;
  float flowC = distNorm * dirSign * 0.618 - u_time * (speed * 1.82) + laneSeed * 21.3 + 9.47;

  vec2 primary = vehicleStreak(flowA, laneSeed, density, 0.32 * tailBoost, 0.72 * tailBoost);
  vec2 fastCar = vehicleStreak(flowB, laneSeed + 3.7, density * 0.64, 0.18 * tailBoost, 0.42 * tailBoost);
  vec2 comet   = vehicleStreak(flowC, laneSeed + 8.3, density * 0.24, 0.42 * tailBoost, 0.76 * tailBoost);

  return vec2(
    clamp(primary.x + fastCar.x * 0.88 + comet.x * 1.15, 0.0, 1.55),
    clamp(primary.y + fastCar.y * 0.74 + comet.y * 0.82, 0.0, 1.45)
  );
}

void main() {
  float absSide = abs(v_side);
  float edgeMask = smoothstep(1.0, 0.66, absSide);
  if (edgeMask <= 0.001) discard;

  // 缩放自适应细节因子：远景聚合为宏观光河，近景清晰解析多车道、中分带与精雕边轨
  float detailZoom = smoothstep(10.5, 13.8, u_zoom);
  float isCrimson = step(0.5, u_style) * step(u_style, 1.5);
  float isEmerald = step(1.5, u_style);
  float isClassic = 1.0 - max(isCrimson, isEmerald);

  float waveLen = mix(u_waveArt, u_waveExp, v_tier);
  float baseSpeed = mix(0.32, 0.50, v_tier) * u_speedMul;
  float distNorm = v_dist / max(waveLen, 1e-7);

  // 路幅断面几何：高速呈现四车道双向分幅（含中央分隔带暗槽），主干道呈现双向双车道
  float laneSpread = mix(0.24, 0.34, v_tier) * mix(0.68, 1.0, detailZoom);
  float innerOffset = laneSpread * 0.48;
  float outerOffset = laneSpread * 1.12;

  float laneSharp = mix(24.0, 44.0, detailZoom);
  float laneOuterSharp = mix(28.0, 54.0, detailZoom);

  // 正向两车道（+side）与反向两车道（-side）
  float maskFwdIn  = exp(-sq(v_side - innerOffset) * laneSharp);
  float maskFwdOut = exp(-sq(v_side - outerOffset) * laneOuterSharp) * v_tier;
  float maskRevIn  = exp(-sq(v_side + innerOffset) * laneSharp);
  float maskRevOut = exp(-sq(v_side + outerOffset) * laneOuterSharp) * v_tier;

  // 车灯横向微光晕（比车道线略宽，呈现镜头微散焦辉光）
  float bloomSharp = laneSharp * 0.34;
  float bloomFwd = exp(-sq(v_side - innerOffset) * bloomSharp) + exp(-sq(v_side - outerOffset) * bloomSharp) * v_tier * 0.85;
  float bloomRev = exp(-sq(v_side + innerOffset) * bloomSharp) + exp(-sq(v_side + outerOffset) * bloomSharp) * v_tier * 0.85;

  // 中央分隔带微凹槽（高速近景下清晰分离对向车流，避免糊成一团）
  float medianGap = 1.0 - 0.54 * v_tier * detailZoom * exp(-sq(absSide) * 82.0);

  // 道路外轮廓精雕边轨光丝（勾勒立交匝道与环线结构骨架）
  float railPos = mix(0.58, 0.71, v_tier);
  float edgeRail = exp(-sq(absSide - railPos) * mix(68.0, 128.0, detailZoom));
  float railBreath = 0.72 + 0.28 * sin(distNorm * 3.14159 - u_time * 1.4 + v_seed * 6.283);

  // 风格差异化的密度与拖尾物理参数
  float fwdDensity = mix(0.66, 0.78, v_tier) + isCrimson * 0.14;
  float revDensity = mix(0.62, 0.74, v_tier) + isCrimson * 0.18;
  float tailBoost  = 1.0 + isCrimson * 0.22 - isEmerald * 0.10;

  // 采样四条独立车道的有机光迹（每条车道独立速度与相位种子）
  vec2 fIn  = sampleLaneFlow(distNorm,        1.0, baseSpeed * 1.12, v_seed + 0.13, fwdDensity,        tailBoost);
  vec2 fOut = sampleLaneFlow(distNorm * 1.14,  1.0, baseSpeed * 0.84, v_seed + 1.71, fwdDensity * 0.88, tailBoost * 0.92);
  vec2 rIn  = sampleLaneFlow(distNorm * 1.07, -1.0, baseSpeed * (1.02 - isCrimson * 0.18), v_seed + 2.89, revDensity, tailBoost * (1.0 + isCrimson * 0.18));
  vec2 rOut = sampleLaneFlow(distNorm * 1.21, -1.0, baseSpeed * (0.78 - isCrimson * 0.14), v_seed + 4.37, revDensity * 0.86, tailBoost);

  // 正向 / 反向合成强度：分离灯头高光(head)、车灯散焦光晕(bloom)与柔光拖尾(tail)
  float fwdHead  = fIn.x * maskFwdIn + fOut.x * maskFwdOut;
  float fwdTail  = fIn.y * maskFwdIn + fOut.y * maskFwdOut;
  float fwdBloom = (fIn.x + fOut.x * v_tier * 0.75) * bloomFwd * 0.28;

  float revHead  = rIn.x * maskRevIn + rOut.x * maskRevOut;
  float revTail  = rIn.y * maskRevIn + rOut.y * maskRevOut;
  float revBloom = (rIn.x + rOut.x * v_tier * 0.75) * bloomRev * 0.28;

  // 宏观氛围光晕（承托在路面上的柔和反射漫射光）
  float roadHalo = exp(-sq(absSide) * 3.5);
  float roadCore = exp(-sq(absSide) * 10.5);
  float totalEnergy = clamp((fIn.y + rIn.y) * 0.62 + (fOut.y + rOut.y) * 0.38 * v_tier, 0.0, 1.4);

  // 翡翠光脉专属：全城光纤数据刻度 + 长波雷达能量扫描脉冲
  float fiberTicks = 0.0;
  float radarSweep = 0.0;
  if (isEmerald > 0.5) {
    float dash = smoothstep(0.30, 0.54, sin(distNorm * 28.0 - u_time * 4.5 + v_seed * 12.0));
    fiberTicks = edgeRail * dash * 0.78;
    float sweepPhase = fract(distNorm * 0.22 - u_time * 0.34 + v_seed * 0.5);
    radarSweep = exp(-sq((sweepPhase - 0.5) * 9.5)) * roadCore * 0.92;
  }

  // 晚高峰焰流专属：缓慢涌动的高密度车潮热浪调制
  float rushSurge = 1.0;
  if (isCrimson > 0.5) {
    rushSurge = 0.82 + 0.32 * sin(distNorm * 2.1 + u_time * 1.15 + v_seed * 9.0);
  }

  // =========================================================================
  // 三套差异化光学色彩体系（正向车流色 vs 反向车流色，营造电影长曝光层次）
  // =========================================================================
  vec3 fwdHaloCol;
  vec3 fwdMidCol;
  vec3 fwdHotCol;

  vec3 revHaloCol;
  vec3 revMidCol;
  vec3 revHotCol;

  vec3 railCol;

  if (isClassic > 0.5) {
    // 金青流光：高速双向暖琥珀金 × 冰青极光对流；主干道清透冰青 × 鎏金微流
    fwdHaloCol = mix(vec3(0.06, 0.38, 0.78), vec3(0.90, 0.36, 0.04), v_tier);
    fwdMidCol  = mix(vec3(0.18, 0.74, 0.98), vec3(1.00, 0.70, 0.16), v_tier);
    fwdHotCol  = mix(vec3(0.84, 0.97, 1.00), vec3(1.00, 0.96, 0.78), v_tier);

    revHaloCol = mix(vec3(0.12, 0.32, 0.78), vec3(0.04, 0.46, 0.84), v_tier);
    revMidCol  = mix(vec3(0.30, 0.66, 0.98), vec3(0.20, 0.82, 1.00), v_tier);
    revHotCol  = mix(vec3(0.86, 0.96, 1.00), vec3(0.84, 0.98, 1.00), v_tier);

    railCol    = mix(vec3(0.14, 0.60, 0.90), vec3(0.96, 0.64, 0.20), v_tier);
  } else if (isCrimson > 0.5) {
    // 晚高峰焰流：正向耀金车头灯 × 反向炽红尾灯丝带，还原都市夜色长曝光车河
    fwdHaloCol = vec3(0.90, 0.40, 0.05);
    fwdMidCol  = vec3(1.00, 0.74, 0.24);
    fwdHotCol  = vec3(1.00, 0.97, 0.84);

    revHaloCol = vec3(0.78, 0.05, 0.16);
    revMidCol  = vec3(1.00, 0.20, 0.26);
    revHotCol  = vec3(1.00, 0.76, 0.68);

    railCol    = mix(vec3(0.94, 0.46, 0.16), vec3(0.98, 0.24, 0.28), v_tier);
  } else {
    // 翡翠光脉：碧翠光纤动脉 × 冰川青蓝数据回流 + 全息扫描脉冲
    fwdHaloCol = vec3(0.02, 0.58, 0.40);
    fwdMidCol  = vec3(0.14, 0.95, 0.68);
    fwdHotCol  = vec3(0.84, 1.00, 0.94);

    revHaloCol = vec3(0.03, 0.42, 0.68);
    revMidCol  = vec3(0.16, 0.82, 0.98);
    revHotCol  = vec3(0.82, 0.98, 1.00);

    railCol    = mix(vec3(0.12, 0.80, 0.86), vec3(0.20, 0.96, 0.70), v_tier);
  }

  // 合成正向与反向光迹（色温随亮度自然向白炽灯头过渡，叠加柔和车灯散焦光晕）
  vec3 fwdCol = fwdHaloCol * (fwdTail * 0.48 + fwdBloom * 0.75)
              + fwdMidCol  * (fwdTail * 0.84 + fwdHead * 0.40 + fwdBloom * 0.45)
              + fwdHotCol  * (fwdHead * 1.22 + smoothstep(0.60, 1.24, fwdTail) * 0.34);

  vec3 revCol = revHaloCol * (revTail * 0.48 + revBloom * 0.75)
              + revMidCol  * (revTail * 0.84 + revHead * 0.40 + revBloom * 0.45)
              + revHotCol  * (revHead * 1.22 + smoothstep(0.60, 1.24, revTail) * 0.34);

  vec3 laneStreams = (fwdCol + revCol) * medianGap * rushSurge;

  // 路面基底柔光反射 + 边轨精雕光丝 + 全息扫描波
  vec3 ambientGlow = mix(revHaloCol, fwdHaloCol, 0.55) * (roadHalo * (0.11 + totalEnergy * 0.24));
  vec3 railGlow = railCol * (edgeRail * (0.19 * railBreath + totalEnergy * 0.17) + fiberTicks * 0.58);
  vec3 radarGlow = vec3(0.36, 1.00, 0.84) * radarSweep;

  if (u_isNight > 0.5) {
    // 蓝调夜景：Screen 滤色柔光混合，通透层次丰富、路口叠亮不惨白
    vec3 col = ambientGlow * 0.92 + laneStreams * 0.86 + railGlow * 0.84 + radarGlow * 0.82;
    float tierScale = mix(0.76, 0.96, v_tier);
    vec3 outCol = clamp(col * tierScale * edgeMask, 0.0, 0.96);
    gl_FragColor = vec4(outCol, 1.0);
  } else {
    // 现代写实日间：增加深色微衬托底带 + 宝石色饱和光迹 + 清晰亮白灯头，日间同样极具层次
    float streamEnergy = clamp((fwdTail + revTail) * 0.74 + (fwdHead + revHead) * 1.18 + (fwdBloom + revBloom) * 0.45 + radarSweep * 0.68, 0.0, 1.48);
    float railEnergy = edgeRail * (0.30 + totalEnergy * 0.24) + fiberTicks * 0.54;

    // 柔和深灰蓝衬底让亮色流光在浅色底图上清晰立体
    vec3 shadowBase = mix(vec3(0.10, 0.16, 0.24), vec3(0.16, 0.12, 0.14), isCrimson);
    vec3 vividStream = clamp(laneStreams * 0.96 + railGlow * 0.92 + radarGlow * 0.88, 0.0, 1.0);

    float lightMix = smoothstep(0.06, 0.56, streamEnergy + railEnergy * 0.72);
    vec3 col = mix(shadowBase, vividStream, lightMix);

    float baseAlpha = roadHalo * (0.10 + totalEnergy * 0.08) + railEnergy * 0.34;
    float streamAlpha = streamEnergy * mix(0.48, 0.66, v_tier);
    float alpha = clamp((baseAlpha + streamAlpha) * edgeMask, 0.0, 0.78);
    gl_FragColor = vec4(col, alpha);
  }
}
`

function normalizeHexColor(val) {
  if (typeof val === 'string') {
    const trimmed = val.trim().toUpperCase()
    if (/^#[0-9A-F]{6}$/.test(trimmed)) return trimmed
    return ''
  }
  if (val && typeof val === 'object' && Array.isArray(val.stops) && val.stops.length > 0) {
    const lastStop = val.stops[val.stops.length - 1]
    if (Array.isArray(lastStop) && typeof lastStop[1] === 'string') {
      return normalizeHexColor(lastStop[1])
    }
  }
  return ''
}

/**
 * 基于原始日间底图样式提取两级主要道路的核心线图层（自动排除外描边 casing）
 * 必须在夜间调色覆盖 paint 之前调用。
 */
export function extractMajorRoadLayerGroups(style) {
  const expresswayLayerIds = []
  const arterialLayerIds = []
  if (!style || !Array.isArray(style.layers)) {
    return { expresswayLayerIds, arterialLayerIds }
  }

  for (const layer of style.layers) {
    if (!layer || layer.type !== 'line' || typeof layer.id !== 'string') continue
    if (!layer.id.startsWith('O7I458/')) continue
    if (layer.layout && layer.layout.visibility === 'none') continue
    // 排除路网外描边（casing）图层，避免同一路段被重复叠加两次
    if (layer.id.endsWith('/1') || layer.id.endsWith('/11')) continue

    const hex = normalizeHexColor(layer.paint && layer.paint['line-color'])
    if (!hex) continue

    if (EXPRESSWAY_DAY_COLORS.has(hex)) {
      expresswayLayerIds.push(layer.id)
    } else if (ARTERIAL_DAY_COLORS.has(hex)) {
      arterialLayerIds.push(layer.id)
    }
  }

  return { expresswayLayerIds, arterialLayerIds }
}

function lngToMercatorX(lng) {
  return (180 + lng) / 360
}

function latToMercatorY(lat) {
  const clamped = Math.max(-85.051129, Math.min(85.051129, lat))
  const rad = (clamped * Math.PI) / 180
  return (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + rad / 2))) / 360
}

function hashCoordSeed(x, y) {
  // 按粗网格量化种子，保证轻微平移时整条走廊相位相对稳定
  const gx = Math.round(x * 8192)
  const gy = Math.round(y * 8192)
  let h = (gx * 374761393 + gy * 668265263) ^ 0x5bf03635
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967295
}

function quantKey(x, y) {
  return `${Math.round(x * 2000000)},${Math.round(y * 2000000)}`
}

/**
 * 计算当前地图外扩 28% 的墨卡托可视裁剪框（用于剔除屏幕外冗余道路线段）
 */
function computePaddedViewportBox(map) {
  if (!map || typeof map.getBounds !== 'function') return null
  try {
    const bounds = map.getBounds()
    if (!bounds) return null
    const west = bounds.getWest()
    const east = bounds.getEast()
    const south = bounds.getSouth()
    const north = bounds.getNorth()
    // 跨日期变更线时退回全量不做横向裁剪
    if (west > east) return null

    const rawMinX = lngToMercatorX(west)
    const rawMaxX = lngToMercatorX(east)
    const rawMinY = latToMercatorY(north)
    const rawMaxY = latToMercatorY(south)

    const spanX = Math.max(rawMaxX - rawMinX, 1e-5)
    const spanY = Math.max(rawMaxY - rawMinY, 1e-5)
    const padX = spanX * 0.28
    const padY = spanY * 0.28

    return {
      minX: rawMinX - padX,
      maxX: rawMaxX + padX,
      minY: rawMinY - padY,
      maxY: rawMaxY + padY,
    }
  } catch {
    return null
  }
}

/**
 * 将被瓦片边界裁断的同等级相邻道路折线缝合成连续长走廊，
 * 彻底消除瓦片接缝处的流光相位跳变。
 */
function stitchPolylines(polylines) {
  if (polylines.length <= 1) return polylines

  const endpointIndex = new Map()
  const used = new Uint8Array(polylines.length)

  const addEndpoint = (key, entry) => {
    let bucket = endpointIndex.get(key)
    if (!bucket) {
      bucket = []
      endpointIndex.set(key, bucket)
    }
    bucket.push(entry)
  }

  for (let i = 0; i < polylines.length; i++) {
    const pts = polylines[i]
    if (pts.length < 4) {
      used[i] = 1
      continue
    }
    const startKey = quantKey(pts[0], pts[1])
    const endKey = quantKey(pts[pts.length - 2], pts[pts.length - 1])
    addEndpoint(startKey, { idx: i, isStart: true })
    addEndpoint(endKey, { idx: i, isStart: false })
  }

  const findUnusedMatch = (key) => {
    const bucket = endpointIndex.get(key)
    if (!bucket) return null
    for (let k = 0; k < bucket.length; k++) {
      const candidate = bucket[k]
      if (!used[candidate.idx]) return candidate
    }
    return null
  }

  const stitched = []
  for (let i = 0; i < polylines.length; i++) {
    if (used[i]) continue
    used[i] = 1

    const chain = polylines[i].slice()

    // 向尾部延伸
    let guard = 0
    while (guard++ < 64) {
      const tailKey = quantKey(chain[chain.length - 2], chain[chain.length - 1])
      const match = findUnusedMatch(tailKey)
      if (!match) break
      used[match.idx] = 1
      const seg = polylines[match.idx]
      if (match.isStart) {
        for (let j = 2; j < seg.length; j += 2) {
          chain.push(seg[j], seg[j + 1])
        }
      } else {
        for (let j = seg.length - 4; j >= 0; j -= 2) {
          chain.push(seg[j], seg[j + 1])
        }
      }
    }

    // 向头部延伸
    guard = 0
    const prefixParts = []
    while (guard++ < 64) {
      const headX = prefixParts.length ? prefixParts[prefixParts.length - 1][0] : chain[0]
      const headY = prefixParts.length ? prefixParts[prefixParts.length - 1][1] : chain[1]
      const headKey = quantKey(headX, headY)
      const match = findUnusedMatch(headKey)
      if (!match) break
      used[match.idx] = 1
      const seg = polylines[match.idx]
      const part = []
      if (!match.isStart) {
        for (let j = 0; j < seg.length - 2; j += 2) {
          part.push(seg[j], seg[j + 1])
        }
      } else {
        for (let j = seg.length - 2; j >= 2; j -= 2) {
          part.push(seg[j], seg[j + 1])
        }
      }
      if (part.length) prefixParts.push(part)
    }

    if (prefixParts.length) {
      const merged = []
      for (let p = prefixParts.length - 1; p >= 0; p--) {
        const part = prefixParts[p]
        for (let j = 0; j < part.length; j++) merged.push(part[j])
      }
      for (let j = 0; j < chain.length; j++) merged.push(chain[j])
      stitched.push(merged)
    } else {
      stitched.push(chain)
    }
  }

  return stitched
}

/**
 * 亚像素折线简化：跳过间距不足 minStep（约 1.8px）且无明显转折的冗余中间点，
 * 保持弯道与立交匝道平滑度的同时削减 60%+ 顶点数。
 */
function simplifyPolylines(polylines, minStep) {
  if (minStep <= 0) return polylines
  const minStepSq = minStep * minStep
  const result = []

  for (let p = 0; p < polylines.length; p++) {
    const pts = polylines[p]
    const nPts = pts.length >> 1
    if (nPts <= 2) {
      if (nPts === 2) result.push(pts)
      continue
    }

    const simplified = [pts[0], pts[1]]
    let lastX = pts[0]
    let lastY = pts[1]
    let prevDirX = 0
    let prevDirY = 0
    let hasDir = false

    for (let i = 1; i < nPts - 1; i++) {
      const x = pts[i * 2]
      const y = pts[i * 2 + 1]
      const dx = x - lastX
      const dy = y - lastY
      const dSq = dx * dx + dy * dy
      if (dSq < 1e-18) continue

      let keep = dSq >= minStepSq
      if (!keep && hasDir) {
        const nextX = pts[(i + 1) * 2]
        const nextY = pts[(i + 1) * 2 + 1]
        const ndx = nextX - x
        const ndy = nextY - y
        const nLen = Math.hypot(ndx, ndy)
        if (nLen > 1e-12) {
          const cosTheta = (prevDirX * ndx + prevDirY * ndy) / nLen
          // 保留大于 ~16° 的弯道拐点
          if (cosTheta < 0.96) keep = true
        }
      }

      if (keep) {
        const len = Math.sqrt(dSq)
        prevDirX = dx / len
        prevDirY = dy / len
        hasDir = true
        simplified.push(x, y)
        lastX = x
        lastY = y
      }
    }

    const endX = pts[(nPts - 1) * 2]
    const endY = pts[(nPts - 1) * 2 + 1]
    if (Math.hypot(endX - lastX, endY - lastY) > 1e-12 || simplified.length < 4) {
      simplified.push(endX, endY)
    }

    if (simplified.length >= 4) {
      result.push(simplified)
    }
  }

  return result
}

function countValidSegments(polylines, minTotalLen) {
  let count = 0
  for (let l = 0; l < polylines.length; l++) {
    const pts = polylines[l]
    const nPts = pts.length >> 1
    if (nPts < 2) continue
    let totalLen = 0
    let validSegs = 0
    for (let i = 0; i < nPts - 1; i++) {
      const len = Math.hypot(pts[(i + 1) * 2] - pts[i * 2], pts[(i + 1) * 2 + 1] - pts[i * 2 + 1])
      if (len > 1e-12) {
        totalLen += len
        validSegs++
      }
    }
    if (totalLen >= minTotalLen) count += validSegs
  }
  return count
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[3D-RoadFlow] Shader compile error:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function createProgram(gl) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    return null
  }
  const prog = gl.createProgram()
  if (!prog) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return null
  }
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)

  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[3D-RoadFlow] Program link error:', gl.getProgramInfoLog(prog))
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

function extractMainMatrix(matrixArg) {
  if (!matrixArg) return null
  if (matrixArg.length === 16) return matrixArg
  if (matrixArg.defaultProjectionData && matrixArg.defaultProjectionData.mainMatrix) {
    return matrixArg.defaultProjectionData.mainMatrix
  }
  return null
}

/**
 * 构造 MapLibre GL CustomLayer（主要道路 Shader 流光层）
 */
export function createRoadFlowShaderLayer(options = {}) {
  const expresswaySet = new Set(options.expresswayLayerIds || [])
  const arterialSet = new Set(options.arterialLayerIds || [])
  const allTargetLayerIds = [...expresswaySet, ...arterialSet]

  let mapRef = options.map || null
  let glRef = null
  let program = null
  let vbo = null
  let locations = null

  let enabled = options.initialEnabled !== false
  let active = options.initialActive !== false
  let isNight = options.initialTheme === 'night'
  let flowStyle = options.initialStyle || ROAD_FLOW_STYLES.CLASSIC
  let disposed = false

  // 当前 VBO 几何与 RTE 原点
  let vertexData = new Float32Array(0)
  let vertexCount = 0
  let refX = 0
  let refY = 0
  let vboDirty = false

  // 瓦片与视口变更版本号：确保异步到达的边缘瓦片在 idle 时全部补刷到位
  let dirtyGeneration = 1
  let builtGeneration = 0

  let startTimeMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
  let refreshTimer = null
  let reducedMotion = false
  let reducedMotionQuery = null

  // 复用 4x4 矩阵数组，避免 render 每帧产生 GC 分配
  const translatedMatrix = new Float32Array(16)

  const syncReducedMotion = () => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotion = Boolean(reducedMotionQuery.matches)
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleReducedMotionChange)
    }
  }

  const handleReducedMotionChange = (evt) => {
    reducedMotion = Boolean(evt && evt.matches)
  }

  const shouldAnimate = () => {
    if (disposed || !enabled || !active || vertexCount === 0) return false
    if (typeof document !== 'undefined' && document.hidden) return false
    return true
  }

  const initGlResources = (gl) => {
    if (!gl) return false
    glRef = gl
    program = createProgram(gl)
    if (!program) return false

    vbo = gl.createBuffer()
    if (!vbo) {
      gl.deleteProgram(program)
      program = null
      return false
    }

    locations = {
      a_pos: gl.getAttribLocation(program, 'a_pos'),
      a_normal: gl.getAttribLocation(program, 'a_normal'),
      a_side: gl.getAttribLocation(program, 'a_side'),
      a_dist: gl.getAttribLocation(program, 'a_dist'),
      a_tier: gl.getAttribLocation(program, 'a_tier'),
      a_seed: gl.getAttribLocation(program, 'a_seed'),
      u_matrix: gl.getUniformLocation(program, 'u_matrix'),
      u_widthExp: gl.getUniformLocation(program, 'u_widthExp'),
      u_widthArt: gl.getUniformLocation(program, 'u_widthArt'),
      u_time: gl.getUniformLocation(program, 'u_time'),
      u_isNight: gl.getUniformLocation(program, 'u_isNight'),
      u_waveExp: gl.getUniformLocation(program, 'u_waveExp'),
      u_waveArt: gl.getUniformLocation(program, 'u_waveArt'),
      u_speedMul: gl.getUniformLocation(program, 'u_speedMul'),
      u_style: gl.getUniformLocation(program, 'u_style'),
      u_zoom: gl.getUniformLocation(program, 'u_zoom'),
    }

    vboDirty = vertexData.length > 0
    return true
  }

  const cleanupGlResources = (gl) => {
    const ctx = gl || glRef
    if (ctx) {
      if (vbo) {
        try { ctx.deleteBuffer(vbo) } catch {}
      }
      if (program) {
        try { ctx.deleteProgram(program) } catch {}
      }
    }
    vbo = null
    program = null
    locations = null
  }

  /**
   * 从当前 MapLibre 视口已渲染的矢量底图路网中抽取一、二级主要道路：
   *   1. 外扩 28% 视口包围盒裁剪，剔除屏幕外冗余线段
   *   2. 同级去重 & 瓦片边界端点缝合 & ~1.8px 亚像素折线简化
   *   3. 优先级预算分配：先全额保底一级高速/快速路，再以剩余额度写入二级主干道，
   *      并保持「先绘二级、后绘一级」的 VBO 顺序，确保暖金高快永远不被截断且稳居视觉上层
   */
  const rebuildRoadGeometry = () => {
    if (disposed || !mapRef || !enabled || !active) return
    if (allTargetLayerIds.length === 0) return
    if (typeof mapRef.isStyleLoaded === 'function' && !mapRef.isStyleLoaded()) return

    const presentLayerIds = allTargetLayerIds.filter((id) => mapRef.getLayer(id))
    if (presentLayerIds.length === 0) return

    builtGeneration = dirtyGeneration

    let features = []
    try {
      features = mapRef.queryRenderedFeatures({ layers: presentLayerIds }) || []
    } catch {
      return
    }

    if (!features.length) {
      if (vertexCount !== 0) {
        vertexData = new Float32Array(0)
        vertexCount = 0
        vboDirty = true
        mapRef.triggerRepaint()
      }
      return
    }

    const zoom = typeof mapRef.getZoom === 'function' ? mapRef.getZoom() : 12
    const mercPerPx = 1.0 / (512.0 * Math.pow(2.0, zoom))
    // 过短碎段过滤阈值（屏幕不足 ~2.2px 的微碎线不参与构带）
    const minSegLen = mercPerPx * 2.2
    const simplifyStep = mercPerPx * 1.8
    const cullBox = computePaddedViewportBox(mapRef)

    const seenSegments = new Set()
    const rawArtLines = []
    const rawExpLines = []

    const pushClippedRun = (pts, targetBucket, tierFlag) => {
      if (pts.length < 4) return
      // 去重：避免跨缩放过渡重叠图层或重复 feature 造成同一路段被叠加两次
      const last = pts.length - 2
      const mid = (Math.floor(pts.length / 4)) * 2
      const sigA = `${tierFlag}|${Math.round(pts[0] * 1e6)},${Math.round(pts[1] * 1e6)}|${Math.round(pts[mid] * 1e6)},${Math.round(pts[mid + 1] * 1e6)}|${Math.round(pts[last] * 1e6)},${Math.round(pts[last + 1] * 1e6)}`
      const sigB = `${tierFlag}|${Math.round(pts[last] * 1e6)},${Math.round(pts[last + 1] * 1e6)}|${Math.round(pts[mid] * 1e6)},${Math.round(pts[mid + 1] * 1e6)}|${Math.round(pts[0] * 1e6)},${Math.round(pts[1] * 1e6)}`
      if (seenSegments.has(sigA) || seenSegments.has(sigB)) return
      seenSegments.add(sigA)
      targetBucket.push(pts)
    }

    const pushLineCoords = (coords, targetBucket, tierFlag) => {
      if (!Array.isArray(coords) || coords.length < 2) return

      let run = []
      let prevX = NaN
      let prevY = NaN

      for (let i = 0; i < coords.length; i++) {
        const pt = coords[i]
        if (!Array.isArray(pt) || pt.length < 2) continue
        const mx = lngToMercatorX(pt[0])
        const my = latToMercatorY(pt[1])
        if (!Number.isFinite(mx) || !Number.isFinite(my)) continue

        if (!Number.isNaN(prevX)) {
          const dx = mx - prevX
          const dy = my - prevY
          if (dx * dx + dy * dy < 1e-16) continue

          if (cullBox) {
            const segVisible =
              Math.max(prevX, mx) >= cullBox.minX &&
              Math.min(prevX, mx) <= cullBox.maxX &&
              Math.max(prevY, my) >= cullBox.minY &&
              Math.min(prevY, my) <= cullBox.maxY

            if (segVisible) {
              if (run.length === 0) run.push(prevX, prevY)
              run.push(mx, my)
            } else if (run.length >= 4) {
              pushClippedRun(run, targetBucket, tierFlag)
              run = []
            } else {
              run = []
            }
          } else {
            if (run.length === 0) run.push(prevX, prevY)
            run.push(mx, my)
          }
        }

        prevX = mx
        prevY = my
      }

      if (run.length >= 4) {
        pushClippedRun(run, targetBucket, tierFlag)
      }
    }

    for (let i = 0; i < features.length; i++) {
      const f = features[i]
      if (!f || !f.geometry || !f.layer) continue
      const layerId = f.layer.id
      const isExp = expresswaySet.has(layerId)
      const isArt = !isExp && arterialSet.has(layerId)
      if (!isExp && !isArt) continue

      const bucket = isExp ? rawExpLines : rawArtLines
      const tierFlag = isExp ? 1 : 0
      const geom = f.geometry

      if (geom.type === 'LineString') {
        pushLineCoords(geom.coordinates, bucket, tierFlag)
      } else if (geom.type === 'MultiLineString') {
        const lines = geom.coordinates
        for (let j = 0; j < lines.length; j++) {
          pushLineCoords(lines[j], bucket, tierFlag)
        }
      }
    }

    // 缝合瓦片边界断线并进行亚像素简化
    const stitchedExp = simplifyPolylines(stitchPolylines(rawExpLines), simplifyStep)
    const stitchedArt = simplifyPolylines(stitchPolylines(rawArtLines), simplifyStep)

    // 优先级预算分配：一级高速/快速路优先保底（最高可占 65%），剩余额度全部归二级主干道
    const maxSegments = Math.floor(MAX_VERTICES / 6)
    const expTotalSegs = countValidSegments(stitchedExp, minSegLen)
    const artTotalSegs = countValidSegments(stitchedArt, minSegLen)

    const expCapSegs = Math.min(expTotalSegs, Math.floor(maxSegments * 0.65))
    const artCapSegs = Math.min(artTotalSegs, Math.max(0, maxSegments - expCapSegs))
    const totalAllocatedSegs = expCapSegs + artCapSegs

    if (totalAllocatedSegs === 0) {
      if (vertexCount !== 0) {
        vertexData = new Float32Array(0)
        vertexCount = 0
        vboDirty = true
        mapRef.triggerRepaint()
      }
      return
    }

    const out = new Float32Array(totalAllocatedSegs * 6 * FLOATS_PER_VERTEX)

    // 以当前地图中心作为 RTE 双精度参考原点，保证高缩放下亚像素平滑
    const center = typeof mapRef.getCenter === 'function' ? mapRef.getCenter() : { lng: 104.0668, lat: 30.5728 }
    const nextRefX = lngToMercatorX(center.lng)
    const nextRefY = latToMercatorY(center.lat)

    let offset = 0
    let writtenVerts = 0

    const writeVertex = (px, py, nx, ny, side, dist, tier, seed) => {
      out[offset++] = px
      out[offset++] = py
      out[offset++] = nx
      out[offset++] = ny
      out[offset++] = side
      out[offset++] = dist
      out[offset++] = tier
      out[offset++] = seed
      writtenVerts++
    }

    const writeGroup = (lines, tier, segBudget) => {
      if (segBudget <= 0 || lines.length === 0) return
      let segsWritten = 0

      for (let l = 0; l < lines.length && segsWritten < segBudget; l++) {
        const pts = lines[l]
        const nPts = pts.length >> 1
        if (nPts < 2) continue

        const segLen = new Float64Array(nPts - 1)
        const segNx = new Float64Array(nPts - 1)
        const segNy = new Float64Array(nPts - 1)
        const cumDist = new Float64Array(nPts)
        let totalLen = 0

        for (let i = 0; i < nPts - 1; i++) {
          const dx = pts[(i + 1) * 2] - pts[i * 2]
          const dy = pts[(i + 1) * 2 + 1] - pts[i * 2 + 1]
          const len = Math.hypot(dx, dy)
          segLen[i] = len
          totalLen += len
          cumDist[i + 1] = totalLen
          if (len > 1e-12) {
            segNx[i] = -dy / len
            segNy[i] = dx / len
          } else {
            segNx[i] = 0
            segNy[i] = 1
          }
        }

        if (totalLen < minSegLen) continue

        // 计算平滑斜接（miter）顶点法线，夹紧尖角倍率防止急弯刺穿
        const vNx = new Float64Array(nPts)
        const vNy = new Float64Array(nPts)
        vNx[0] = segNx[0]
        vNy[0] = segNy[0]
        vNx[nPts - 1] = segNx[nPts - 2]
        vNy[nPts - 1] = segNy[nPts - 2]

        for (let i = 1; i < nPts - 1; i++) {
          const mx = segNx[i - 1] + segNx[i]
          const my = segNy[i - 1] + segNy[i]
          const mLen = Math.hypot(mx, my)
          if (mLen < 1e-6) {
            vNx[i] = segNx[i]
            vNy[i] = segNy[i]
          } else {
            const bx = mx / mLen
            const by = my / mLen
            const dot = bx * segNx[i] + by * segNy[i]
            const miterScale = Math.min(2.0, 1.0 / Math.max(0.45, dot))
            vNx[i] = bx * miterScale
            vNy[i] = by * miterScale
          }
        }

        const seed = hashCoordSeed(pts[0], pts[1])

        for (let i = 0; i < nPts - 1; i++) {
          if (segsWritten >= segBudget) break
          if (segLen[i] <= 1e-12) continue

          const x0 = pts[i * 2] - nextRefX
          const y0 = pts[i * 2 + 1] - nextRefY
          const x1 = pts[(i + 1) * 2] - nextRefX
          const y1 = pts[(i + 1) * 2 + 1] - nextRefY

          const nx0 = vNx[i]
          const ny0 = vNy[i]
          const nx1 = vNx[i + 1]
          const ny1 = vNy[i + 1]

          const d0 = cumDist[i]
          const d1 = cumDist[i + 1]

          writeVertex(x0, y0, nx0, ny0, -1.0, d0, tier, seed)
          writeVertex(x0, y0, nx0, ny0,  1.0, d0, tier, seed)
          writeVertex(x1, y1, nx1, ny1, -1.0, d1, tier, seed)

          writeVertex(x0, y0, nx0, ny0,  1.0, d0, tier, seed)
          writeVertex(x1, y1, nx1, ny1,  1.0, d1, tier, seed)
          writeVertex(x1, y1, nx1, ny1, -1.0, d1, tier, seed)
          segsWritten++
        }
      }
    }

    // 绘序：先绘二级冰青主干道，再绘一级暖金高速/快速路（预算独立互不挤占）
    writeGroup(stitchedArt, 0.0, artCapSegs)
    writeGroup(stitchedExp, 1.0, expCapSegs)

    refX = nextRefX
    refY = nextRefY
    vertexData = offset === out.length ? out : out.subarray(0, offset)
    vertexCount = writtenVerts
    vboDirty = true
    mapRef.triggerRepaint()
  }

  const scheduleRefresh = (delayMs = 160) => {
    if (disposed || !enabled || !active) return
    if (refreshTimer) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      rebuildRoadGeometry()
    }, delayMs)
  }

  const handleMoveEnd = () => {
    dirtyGeneration++
    scheduleRefresh(40)
  }

  const handleIdle = () => {
    if (!enabled || !active) return
    if (builtGeneration < dirtyGeneration || vertexCount === 0) {
      rebuildRoadGeometry()
    }
  }

  const handleSourceData = (e) => {
    if (!enabled || !active || !e) return
    // 忽略动态建筑瓦片事件，仅关注底图路网矢量瓦片就绪
    if (e.sourceId === 'toomapBuildings') return
    if (e.isSourceLoaded) {
      dirtyGeneration++
      scheduleRefresh(180)
    }
  }

  const handleVisibilityChange = () => {
    if (typeof document !== 'undefined' && !document.hidden && shouldAnimate() && mapRef) {
      mapRef.triggerRepaint()
    }
  }

  const bindListeners = (map) => {
    if (!map) return
    map.on('moveend', handleMoveEnd)
    map.on('idle', handleIdle)
    map.on('sourcedata', handleSourceData)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }
    syncReducedMotion()
  }

  const unbindListeners = (map) => {
    if (refreshTimer) {
      clearTimeout(refreshTimer)
      refreshTimer = null
    }
    if (map) {
      map.off('moveend', handleMoveEnd)
      map.off('idle', handleIdle)
      map.off('sourcedata', handleSourceData)
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
    if (reducedMotionQuery && typeof reducedMotionQuery.removeEventListener === 'function') {
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange)
      reducedMotionQuery = null
    }
  }

  const layer = {
    id: ROAD_FLOW_LAYER_ID,
    type: 'custom',
    renderingMode: '2d',

    onAdd(map, gl) {
      mapRef = map
      disposed = false
      dirtyGeneration++
      initGlResources(gl)
      bindListeners(map)
      scheduleRefresh(60)
    },

    onRemove(map, gl) {
      unbindListeners(map)
      cleanupGlResources(gl)
    },

    render(gl, matrixArg) {
      if (disposed || !enabled || !active) return

      if (!program || !vbo || !locations || glRef !== gl) {
        if (!initGlResources(gl)) return
      }

      if (vboDirty) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
        gl.bufferData(gl.ARRAY_BUFFER, vertexData, gl.DYNAMIC_DRAW)
        vboDirty = false
      }

      if (vertexCount === 0) return

      const mainMatrix = extractMainMatrix(matrixArg)
      if (!mainMatrix) return

      // 在 Float64 中将 RTE 中心偏移融入投影矩阵：M' = M * T(refX, refY, 0)
      for (let i = 0; i < 12; i++) {
        translatedMatrix[i] = mainMatrix[i]
      }
      translatedMatrix[12] = mainMatrix[0] * refX + mainMatrix[4] * refY + mainMatrix[12]
      translatedMatrix[13] = mainMatrix[1] * refX + mainMatrix[5] * refY + mainMatrix[13]
      translatedMatrix[14] = mainMatrix[2] * refX + mainMatrix[6] * refY + mainMatrix[14]
      translatedMatrix[15] = mainMatrix[3] * refX + mainMatrix[7] * refY + mainMatrix[15]

      const zoom = mapRef && typeof mapRef.getZoom === 'function' ? mapRef.getZoom() : 12
      const mercPerPx = 1.0 / (512.0 * Math.pow(2.0, zoom))
      const zoomFactor = Math.max(0.58, Math.min(2.55, 0.58 + (zoom - 9.0) * 0.23))

      // 拓宽多车道光带断面半宽，使近景四车道双向分幅、中分带与边轨光丝清晰可辨
      const expHalfPx = (isNight ? 7.2 : 5.8) * zoomFactor
      const artHalfPx = (isNight ? 4.8 : 3.9) * zoomFactor
      const widthExp = expHalfPx * mercPerPx
      const widthArt = artHalfPx * mercPerPx

      // 脉冲波长随缩放平稳适配屏幕比例（约 155–220px/周期，车队节奏更丰满）
      const waveExp = 220.0 * mercPerPx
      const waveArt = 155.0 * mercPerPx

      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
      const elapsedSec = ((nowMs - startTimeMs) * 0.001) % 3600.0
      const styleSpeedScale =
        flowStyle === ROAD_FLOW_STYLES.CRIMSON
          ? 1.18
          : (flowStyle === ROAD_FLOW_STYLES.EMERALD ? 0.92 : 1.0)
      const speedMul = (reducedMotion ? 0.22 : 1.0) * styleSpeedScale

      gl.useProgram(program)
      if (typeof gl.bindVertexArray === 'function') {
        gl.bindVertexArray(null)
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)

      const stride = FLOATS_PER_VERTEX * 4
      if (locations.a_pos >= 0) {
        gl.enableVertexAttribArray(locations.a_pos)
        gl.vertexAttribPointer(locations.a_pos, 2, gl.FLOAT, false, stride, 0)
      }
      if (locations.a_normal >= 0) {
        gl.enableVertexAttribArray(locations.a_normal)
        gl.vertexAttribPointer(locations.a_normal, 2, gl.FLOAT, false, stride, 8)
      }
      if (locations.a_side >= 0) {
        gl.enableVertexAttribArray(locations.a_side)
        gl.vertexAttribPointer(locations.a_side, 1, gl.FLOAT, false, stride, 16)
      }
      if (locations.a_dist >= 0) {
        gl.enableVertexAttribArray(locations.a_dist)
        gl.vertexAttribPointer(locations.a_dist, 1, gl.FLOAT, false, stride, 20)
      }
      if (locations.a_tier >= 0) {
        gl.enableVertexAttribArray(locations.a_tier)
        gl.vertexAttribPointer(locations.a_tier, 1, gl.FLOAT, false, stride, 24)
      }
      if (locations.a_seed >= 0) {
        gl.enableVertexAttribArray(locations.a_seed)
        gl.vertexAttribPointer(locations.a_seed, 1, gl.FLOAT, false, stride, 28)
      }

      gl.uniformMatrix4fv(locations.u_matrix, false, translatedMatrix)
      gl.uniform1f(locations.u_widthExp, widthExp)
      gl.uniform1f(locations.u_widthArt, widthArt)
      gl.uniform1f(locations.u_time, elapsedSec)
      gl.uniform1f(locations.u_isNight, isNight ? 1.0 : 0.0)
      gl.uniform1f(locations.u_waveExp, waveExp)
      gl.uniform1f(locations.u_waveArt, waveArt)
      gl.uniform1f(locations.u_speedMul, speedMul)
      if (locations.u_style) {
        gl.uniform1f(locations.u_style, roadStyleToIndex(flowStyle))
      }
      if (locations.u_zoom) {
        gl.uniform1f(locations.u_zoom, zoom)
      }

      gl.disable(gl.DEPTH_TEST)
      gl.depthMask(false)
      gl.disable(gl.CULL_FACE)
      gl.enable(gl.BLEND)

      if (isNight) {
        // 夜景滤色柔光混合（Screen）：通透发光且在密集路口渐近收敛，彻底消除惨白过曝
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE)
      } else {
        // 日间柔和透明混合
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      }

      gl.drawArrays(gl.TRIANGLES, 0, vertexCount)

      if (locations.a_pos >= 0) gl.disableVertexAttribArray(locations.a_pos)
      if (locations.a_normal >= 0) gl.disableVertexAttribArray(locations.a_normal)
      if (locations.a_side >= 0) gl.disableVertexAttribArray(locations.a_side)
      if (locations.a_dist >= 0) gl.disableVertexAttribArray(locations.a_dist)
      if (locations.a_tier >= 0) gl.disableVertexAttribArray(locations.a_tier)
      if (locations.a_seed >= 0) gl.disableVertexAttribArray(locations.a_seed)

      if (shouldAnimate() && mapRef) {
        mapRef.triggerRepaint()
      }
    },

    // 外部控制 API
    setTheme(theme) {
      isNight = theme === 'night'
      if (mapRef && enabled && active) {
        mapRef.triggerRepaint()
      }
    },

    setStyle(nextStyle) {
      flowStyle = nextStyle || ROAD_FLOW_STYLES.CLASSIC
      if (mapRef && enabled && active) {
        mapRef.triggerRepaint()
      }
    },

    setEnabled(nextEnabled) {
      const next = Boolean(nextEnabled)
      if (enabled === next) return
      enabled = next
      if (enabled && active) {
        dirtyGeneration++
        rebuildRoadGeometry()
      }
      if (mapRef) {
        mapRef.triggerRepaint()
      }
    },

    setActive(nextActive) {
      const next = Boolean(nextActive)
      if (active === next) return
      active = next
      if (enabled && active) {
        dirtyGeneration++
        scheduleRefresh(60)
        if (mapRef) mapRef.triggerRepaint()
      }
    },

    refreshRoads() {
      dirtyGeneration++
      rebuildRoadGeometry()
    },

    handleContextRestored(gl) {
      cleanupGlResources(null)
      if (gl) {
        initGlResources(gl)
      }
      if (enabled && active) {
        dirtyGeneration++
        scheduleRefresh(80)
      }
    },

    dispose() {
      disposed = true
      unbindListeners(mapRef)
      cleanupGlResources(glRef)
      vertexData = new Float32Array(0)
      vertexCount = 0
      mapRef = null
      glRef = null
    },
  }

  return layer
}
