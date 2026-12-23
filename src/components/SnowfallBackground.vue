<template>
  <canvas ref="canvasRef" class="snowfall-canvas" aria-hidden="true"></canvas>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const canvasRef = ref(null)

const MAX_BURSTS = 8

const VERTEX_SHADER_SRC = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`

const FRAGMENT_SHADER_SRC = `
  precision highp float;

  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  // 每个 vec4 为一次点击事件: (uvX_aspect, uvY, spawnTime, seed)；spawnTime < 0 表示空槽
  uniform vec4 u_bursts[8];

  const mat2 FBM_ROT = mat2(0.80, 0.60, -0.60, 0.80);
  const float PI_OVER_3 = 1.0471975512;
  const vec2 BRANCH_DIR = vec2(0.5, 0.8660254038); // 60° 六方冰晶分叉方向

  mat2 rot2d(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 hash32(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yzz) * p3.zyx);
  }

  // 平滑二维值噪声
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // 3 倍频旋转 fBm（局部风场涡旋与阵雪密度调制）
  float fbm3(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = FBM_ROT * p * 2.03 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return v;
  }

  // 4 倍频域扭曲 fBm（大气风雪雾霭）
  float fbm4(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = FBM_ROT * p * 2.02 + vec2(11.3, 23.9);
      amp *= 0.5;
    }
    return v;
  }

  // 2D 线段有向距离函数
  float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    return length(pa - ba * h);
  }

  // 六方枝晶雪花几何 SDF（D6 二面体 12 重对称折叠 + 主干 + 三级 60° 侧枝 + 六角冰核）
  float snowflakeCrystal(vec2 q, float variant, float pixelStep) {
    float r = length(q);
    if (r > 1.25) return 0.0;

    float a = atan(q.y, q.x);
    float foldedAngle = mod(a + PI_OVER_3 * 0.5, PI_OVER_3) - PI_OVER_3 * 0.5;
    vec2 f = vec2(cos(foldedAngle), abs(sin(foldedAngle))) * r;

    // 1. 主干晶轴
    float mainStem = sdSegment(f, vec2(0.0), vec2(0.98, 0.0));
    float stemWidth = mix(0.056, 0.026, clamp(f.x, 0.0, 1.0));
    float d = mainStem - stemWidth;

    // 2. 三组 60° 冰晶侧枝
    float b1Pos = mix(0.30, 0.38, variant);
    float b1Len = mix(0.24, 0.36, variant);
    float dB1 = sdSegment(f, vec2(b1Pos, 0.0), vec2(b1Pos, 0.0) + BRANCH_DIR * b1Len) - 0.032;

    float b2Pos = mix(0.56, 0.64, 1.0 - variant);
    float b2Len = mix(0.20, 0.30, fract(variant * 2.17));
    float dB2 = sdSegment(f, vec2(b2Pos, 0.0), vec2(b2Pos, 0.0) + BRANCH_DIR * b2Len) - 0.028;

    float b3Pos = mix(0.77, 0.83, fract(variant * 3.41));
    float b3Len = mix(0.10, 0.16, variant);
    float dB3 = sdSegment(f, vec2(b3Pos, 0.0), vec2(b3Pos, 0.0) + BRANCH_DIR * b3Len) - 0.024;

    d = min(d, min(dB1, min(dB2, dB3)));

    // 3. 精致六边形中心冰核环
    float hexDist = max(f.x * 0.8660254 + f.y * 0.5, f.y);
    float coreR = mix(0.14, 0.22, fract(variant * 1.73));
    float corePlate = abs(hexDist - coreR) - 0.032;
    d = min(d, corePlate);

    // 4. 分辨率自适应抗锯齿
    float aa = max(pixelStep, 0.04);
    float crystal = 1.0 - smoothstep(-aa * 0.4, aa * 0.95, d);
    float microGlow = (1.0 - smoothstep(0.0, 0.18 + aa * 1.2, d)) * 0.14;
    return clamp(crystal + microGlow, 0.0, 1.0);
  }

  // 单层有机几何雪花（无鼠标悬停干扰，纯自然风场驱动）
  vec2 snowLayer3x3(
    vec2 uv,
    float scale,
    float fallSpeed,
    float depth,
    float angleRad,
    float seed,
    vec2 globalWind,
    float squallMask
  ) {
    vec2 p = rot2d(angleRad) * uv;
    float turbX = fbm3(p * 1.18 + vec2(-u_time * 0.085, u_time * 0.055) + seed * 0.13) - 0.5;
    float turbY = fbm3(p * 1.18 + vec2(u_time * 0.05, u_time * 0.10) + seed * 0.29 + 5.4) - 0.5;

    vec2 flow = p * scale;
    flow.x += globalWind.x * (0.35 + depth * 0.8) + turbX * (1.25 + depth * 0.95);
    flow.y += u_time * fallSpeed + globalWind.y * (0.22 + depth * 0.4) + turbY * (0.58 + depth * 0.45);

    vec2 baseCell = floor(flow);
    vec2 localUv = fract(flow);

    float accumAlpha = 0.0;
    float accumTint = 0.0;

    for (int oy = -1; oy <= 1; oy++) {
      for (int ox = -1; ox <= 1; ox++) {
        vec2 neighbor = vec2(float(ox), float(oy));
        vec2 cellId = baseCell + neighbor;
        vec3 rnd = hash32(cellId + seed);
        float rndExtra = hash12(cellId * 1.73 + seed * 4.19);

        float densityGate = mix(0.52, 0.28, squallMask);
        if (rnd.z < densityGate) continue;

        float phase = rndExtra * 6.2831853;
        float swayFreq = 0.45 + rnd.x * 1.10;
        float driftX = sin(u_time * swayFreq + phase) * (0.22 + 0.16 * rnd.y)
                     + cos(u_time * (swayFreq * 0.47) + phase * 1.7) * 0.10;
        float driftY = sin(u_time * (0.32 + rnd.y * 0.62) + phase * 0.8) * 0.14;

        vec2 flakePos = neighbor + vec2(0.16 + rnd.x * 0.68, 0.16 + rnd.y * 0.68) + vec2(driftX, driftY);
        vec2 delta = localUv - flakePos;

        float sizeRand = pow((rnd.z - densityGate) / max(1.0 - densityGate, 0.001), 0.78);
        float radius = mix(0.022, 0.068, depth) * mix(0.65, 1.15, sizeRand);

        float maxR = radius * 1.32;
        if (dot(delta, delta) > maxR * maxR) continue;

        float spinSpeed = (0.35 + rnd.x * 0.95) * (rndExtra > 0.5 ? 1.0 : -1.0);
        vec2 q = rot2d(phase + u_time * spinSpeed) * (delta / max(radius, 1e-4));

        float pixelStep = scale / max(u_resolution.y * radius, 1.0);
        float crystal = snowflakeCrystal(q, rnd.y, pixelStep * 0.95);

        float softSpec = 1.0 - smoothstep(0.18, 0.95, length(q));
        float shape = mix(softSpec * 0.78, crystal, smoothstep(0.12, 0.42, depth));

        float twinkle = 0.74 + 0.26 * sin(u_time * (1.2 + rndExtra * 2.1) + phase);
        float flake = shape * twinkle * mix(0.62, 1.0, sizeRand);

        accumAlpha += flake;
        accumTint += flake * rndExtra;
      }
    }

    float clampedAlpha = clamp(accumAlpha, 0.0, 1.0);
    float avgTint = accumAlpha > 0.001 ? clamp(accumTint / accumAlpha, 0.0, 1.0) : 0.0;
    return vec2(clampedAlpha, avgTint);
  }

  // 远景微雪尘
  float distantSnowDust(vec2 uv, float scale, float speed, float seed) {
    vec2 p = uv * scale;
    float w = fbm3(uv * 1.45 + vec2(-u_time * 0.07, u_time * 0.05) + seed) - 0.5;
    p.x += w * 1.6 - u_time * speed * 0.26;
    p.y += u_time * speed + w * 0.55;

    vec2 id = floor(p);
    vec2 gv = fract(p) - 0.5;
    vec3 rnd = hash32(id + seed);
    if (rnd.z < 0.48) return 0.0;

    vec2 offset = (rnd.xy - 0.5) * 0.64;
    offset.x += sin(u_time * (0.8 + rnd.x) + rnd.z * 6.283) * 0.11;
    float d = length(gv - offset);
    float r = mix(0.022, 0.048, rnd.z);
    float twinkle = 0.65 + 0.35 * sin(u_time * (1.8 + rnd.y * 2.0) + rnd.x * 6.283);
    return (1.0 - smoothstep(r * 0.2, r, d)) * twinkle;
  }

  // 点击背景生成的新雪花簇（每次点击释放 6 片独立飘落的六方枝晶雪花）
  vec2 clickedSnowBursts(vec2 uv) {
    float accumAlpha = 0.0;
    float accumTint = 0.0;
    float life = 5.6;

    for (int i = 0; i < 8; i++) {
      vec4 b = u_bursts[i];
      if (b.z < 0.0) continue;

      float age = u_time - b.z;
      if (age < 0.0 || age > life) continue;

      // 粗略范围剔除，快速跳过远离点击区域的像素
      vec2 approxCenter = b.xy + vec2(0.045 * age, -0.14 * age);
      vec2 roughDelta = uv - approxCenter;
      if (dot(roughDelta, roughDelta) > 0.28) continue;

      float fadeIn = smoothstep(0.0, 0.14, age);
      float fadeOut = 1.0 - smoothstep(life - 1.5, life, age);
      float env = fadeIn * fadeOut;

      for (int k = 0; k < 6; k++) {
        float fk = float(k);
        vec3 rnd = hash32(vec2(b.w * 13.7 + fk * 5.31, b.z * 0.73 + fk * 9.17));
        float rnd2 = hash12(vec2(fk * 11.3 + b.w * 29.1, b.w * 3.7));

        // 初始轻盈向四周舒展并迅速转为随风飘落
        float emitAngle = (fk / 6.0) * 6.2831853 + (rnd.x - 0.5) * 0.75;
        float spread = (0.018 + rnd.y * 0.068) * (1.0 - exp(-age * 3.2));
        float fallSpeed = 0.095 + rnd.z * 0.095;
        float windDrift = (0.025 + rnd2 * 0.042) * age;
        float flutter = sin(age * (1.6 + rnd.x * 1.8) + rnd2 * 6.2831853) * (0.008 + rnd.y * 0.012);

        vec2 pos = b.xy
          + vec2(cos(emitAngle), sin(emitAngle)) * spread
          + vec2(windDrift + flutter, -fallSpeed * age);

        vec2 delta = uv - pos;
        // 精致小雪花半径（约 8px ~ 18px）
        float radius = mix(0.0055, 0.0125, rnd.z) * (0.72 + 0.28 * fadeIn);
        float maxR = radius * 1.32;
        if (dot(delta, delta) > maxR * maxR) continue;

        float spin = (0.6 + rnd.y * 1.3) * (rnd2 > 0.5 ? 1.0 : -1.0);
        vec2 q = rot2d(rnd.x * 6.2831853 + age * spin) * (delta / max(radius, 1e-4));

        float pixelStep = 1.0 / max(u_resolution.y * radius, 1.0);
        float crystal = snowflakeCrystal(q, rnd2, pixelStep * 0.95);
        float twinkle = 0.78 + 0.22 * sin(u_time * (2.0 + rnd.x * 2.0) + fk);
        float flake = crystal * env * twinkle * 0.85;

        accumAlpha += flake;
        accumTint += flake * rnd.y;
      }
    }

    float clampedAlpha = clamp(accumAlpha, 0.0, 1.0);
    float avgTint = accumAlpha > 0.001 ? clamp(accumTint / accumAlpha, 0.0, 1.0) : 0.0;
    return vec2(clampedAlpha, avgTint);
  }

  void main() {
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 uv = vec2(v_uv.x * aspect, v_uv.y);

    // 1. 宏观时变阵风场（fBm 驱动）
    float gustTime = u_time * 0.14;
    float gustWave = fbm3(vec2(gustTime, 1.7)) - 0.42;
    vec2 globalWind = vec2(
      -u_time * 0.40 - gustWave * 1.75,
      sin(u_time * 0.17) * 0.22
    );

    // 2. 域扭曲 fBm 轻薄寒雾
    vec2 mistUv = uv * 0.72 + vec2(-u_time * 0.03, u_time * 0.018);
    vec2 warp = vec2(
      fbm3(mistUv + vec2(3.1, 7.4)),
      fbm3(mistUv + vec2(-5.2, 2.8) + u_time * 0.015)
    );
    float mist = fbm4(mistUv + (warp - 0.5) * 1.4);
    float mistVeil = smoothstep(0.38, 0.88, mist) * 0.095;

    float squallMask = smoothstep(0.28, 0.78, fbm3(uv * 0.55 + vec2(-u_time * 0.045, u_time * 0.055)));

    // 3. 7 层精细尺度自然雪层
    float dustFar = distantSnowDust(rot2d(0.09)  * uv, 29.0, 0.28, 7.1);
    float dustMid = distantSnowDust(rot2d(-0.14) * uv, 21.5, 0.40, 19.4);

    vec2 l0 = snowLayer3x3(uv, 16.4, 0.50, 0.24,  0.11, 31.7, globalWind, squallMask);
    vec2 l1 = snowLayer3x3(uv, 12.7, 0.66, 0.44, -0.09, 53.2, globalWind, squallMask);
    vec2 l2 = snowLayer3x3(uv,  9.8, 0.84, 0.66,  0.07, 79.6, globalWind, squallMask);
    vec2 l3 = snowLayer3x3(uv,  7.6, 1.06, 0.84, -0.12, 107.3, globalWind, squallMask);
    vec2 l4 = snowLayer3x3(uv,  6.1, 1.28, 1.00,  0.05, 141.9, globalWind, squallMask);

    // 4. 点击背景生成的新雪花层
    vec2 clicked = clickedSnowBursts(uv);

    vec3 mistColor = vec3(0.36, 0.72, 0.64);
    vec3 snowCrisp = vec3(0.94, 0.99, 0.98);
    vec3 snowFrost = vec3(0.72, 0.94, 0.88);
    vec3 snowIce   = vec3(0.84, 0.97, 0.95);

    vec3 color = mistColor * mistVeil;
    float alpha = mistVeil;

    float aDust0 = dustFar * 0.16;
    float aDust1 = dustMid * 0.24;
    float a0 = l0.x * 0.34;
    float a1 = l1.x * 0.44;
    float a2 = l2.x * 0.54;
    float a3 = l3.x * 0.60;
    float a4 = l4.x * 0.52;
    float aClick = clicked.x * 0.82;

    color += snowFrost * aDust0;
    color += mix(snowCrisp, snowFrost, 0.45) * aDust1;
    color += mix(snowCrisp, snowFrost, l0.y * 0.40) * a0;
    color += mix(snowCrisp, snowFrost, l1.y * 0.35) * a1;
    color += mix(snowCrisp, snowIce,   l2.y * 0.32) * a2;
    color += mix(snowCrisp, snowIce,   l3.y * 0.28) * a3;
    color += snowCrisp * a4;
    color += mix(snowCrisp, snowFrost, clicked.y * 0.35) * aClick;

    alpha = clamp(alpha + aDust0 + aDust1 + a0 + a1 + a2 + a3 + a4 + aClick, 0.0, 0.95);

    float edgeFade = smoothstep(0.0, 0.07, v_uv.y) * smoothstep(1.0, 0.93, v_uv.y);
    float mask = 0.74 + 0.26 * edgeFade;
    color *= mask;
    alpha *= mask;

    gl_FragColor = vec4(color, alpha);
  }
`

let gl = null
let program = null
let positionBuffer = null
let isWebGL2 = false
let isSoftwareGl = false
let frameId = 0
let timerId = 0
let destroyed = false
let startTime = 0
let pausedAt = 0
let reducedMotion = false

let uTimeLoc = null
let uResolutionLoc = null
let uBurstsLoc = null

const burstData = new Float32Array(MAX_BURSTS * 4)
for (let i = 0; i < MAX_BURSTS; i++) {
  burstData[i * 4 + 2] = -100.0
}
let nextBurstIndex = 0
let burstsDirty = true

function getElapsedSeconds() {
  return (performance.now() - startTime) * 0.001
}

function spawnAt(clientX, clientY) {
  if (!gl || !program || destroyed) return
  const vw = Math.max(window.innerWidth, 1)
  const vh = Math.max(window.innerHeight, 1)
  const aspect = vw / vh
  const uvX = (clientX / vw) * aspect
  const uvY = 1.0 - clientY / vh

  const offset = nextBurstIndex * 4
  burstData[offset] = uvX
  burstData[offset + 1] = uvY
  burstData[offset + 2] = reducedMotion ? 18.0 : getElapsedSeconds()
  burstData[offset + 3] = Math.random() * 100.0 + 1.0
  nextBurstIndex = (nextBurstIndex + 1) % MAX_BURSTS
  burstsDirty = true

  if (reducedMotion) {
    renderFrame(18.5)
  }
}

defineExpose({ spawnAt })

function compileShader(context, type, source) {
  const shader = context.createShader(type)
  if (!shader) return null
  context.shaderSource(shader, source)
  context.compileShader(shader)
  if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
    console.warn('[SnowfallBackground] Shader compile error:', context.getShaderInfoLog(shader))
    context.deleteShader(shader)
    return null
  }
  return shader
}

function detectSoftwareGl(context) {
  try {
    const ext = context.getExtension('WEBGL_debug_renderer_info')
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : context.RENDERER
    const gpu = String(context.getParameter(param) || '')
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
  } catch {
    return false
  }
}

function resizeCanvas() {
  const canvas = canvasRef.value
  if (!canvas || !gl) return
  const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, Math.floor(window.innerWidth * dpr))
  const height = Math.max(1, Math.floor(window.innerHeight * dpr))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  gl.viewport(0, 0, width, height)
  if (uResolutionLoc) {
    gl.uniform2f(uResolutionLoc, width, height)
  }
}

function renderFrame(elapsedSec) {
  if (!gl || !program || destroyed) return
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.uniform1f(uTimeLoc, elapsedSec)
  if (burstsDirty && uBurstsLoc) {
    gl.uniform4fv(uBurstsLoc, burstData)
    burstsDirty = false
  }
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

function afterDraw(cb) {
  if (!gl || destroyed) return
  if (isWebGL2 && typeof gl.fenceSync === 'function') {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const poll = () => {
      if (destroyed || !gl) {
        if (sync && gl) gl.deleteSync(sync)
        return
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS)
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5)
      } else {
        if (sync) gl.deleteSync(sync)
        timerId = window.setTimeout(cb, 80)
      }
    }
    timerId = window.setTimeout(poll, 5)
  } else {
    gl.flush()
    timerId = window.setTimeout(cb, 80)
  }
}

function scheduleNext() {
  if (destroyed || reducedMotion || document.hidden) return
  if (isSoftwareGl) {
    afterDraw(tick)
  } else {
    frameId = requestAnimationFrame(tick)
  }
}

function tick() {
  if (destroyed || document.hidden) return
  renderFrame(getElapsedSeconds())
  scheduleNext()
}

function onVisibilityChange() {
  if (destroyed || reducedMotion) return
  if (document.hidden) {
    pausedAt = performance.now()
    cancelAnimationFrame(frameId)
    clearTimeout(timerId)
  } else {
    if (pausedAt) {
      startTime += performance.now() - pausedAt
      pausedAt = 0
    }
    tick()
  }
}

function onResize() {
  resizeCanvas()
  if (reducedMotion) {
    renderFrame(18.5)
  }
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return

  reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const opts = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' }
  gl = canvas.getContext('webgl2', opts)
  if (gl) {
    isWebGL2 = true
  } else {
    gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts)
    isWebGL2 = false
  }
  if (!gl) return

  isSoftwareGl = detectSoftwareGl(gl)

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC)
  if (!vs || !fs) return

  program = gl.createProgram()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[SnowfallBackground] Program link error:', gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    program = null
    return
  }

  gl.useProgram(program)

  positionBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

  const posLoc = gl.getAttribLocation(program, 'a_position')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  uTimeLoc = gl.getUniformLocation(program, 'u_time')
  uResolutionLoc = gl.getUniformLocation(program, 'u_resolution')
  uBurstsLoc = gl.getUniformLocation(program, 'u_bursts')

  gl.clearColor(0, 0, 0, 0)
  resizeCanvas()
  burstsDirty = true

  window.addEventListener('resize', onResize, { passive: true })
  document.addEventListener('visibilitychange', onVisibilityChange)

  startTime = performance.now() - 18500
  if (reducedMotion) {
    renderFrame(18.5)
  } else {
    tick()
  }
})

onBeforeUnmount(() => {
  destroyed = true
  cancelAnimationFrame(frameId)
  clearTimeout(timerId)
  window.removeEventListener('resize', onResize)
  document.removeEventListener('visibilitychange', onVisibilityChange)

  if (gl) {
    if (positionBuffer) gl.deleteBuffer(positionBuffer)
    if (program) gl.deleteProgram(program)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    gl = null
  }
  positionBuffer = null
  program = null
})
</script>

<style scoped>
.snowfall-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 0;
  pointer-events: none;
  display: block;
  opacity: 0.15;
}
</style>
