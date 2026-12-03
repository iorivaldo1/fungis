import L from 'leaflet'

const VS_LEAFLET_PIN_3D = `
  attribute vec3 a_local_pos;
  attribute vec3 a_normal;
  attribute float a_part_id;
  attribute float a_param;

  uniform vec2 u_viewport;
  uniform vec2 u_anchor_px;
  uniform float u_scale_px;
  uniform float u_time;
  uniform float u_phase;
  uniform float u_model_mode;

  varying vec3 v_normal;
  varying float v_part_id;
  varying float v_param;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    vec3 p = a_local_pos;
    vec3 n = a_normal;
    float t = u_time + u_phase;

    if (a_part_id > 0.5) {
      if (u_model_mode < 0.5) {
        // 模式 0: 悬浮棱晶信标
        if (a_part_id < 1.5) {
          float spin = t * 1.15;
          p.xy = rot2(spin) * p.xy;
          n.xy = rot2(spin) * n.xy;
          p.z += sin(t * 2.4) * 0.14;
        } else if (a_part_id < 2.5) {
          float rSpin = -t * 1.45;
          vec3 rp = p;
          vec3 rn = n;
          float tiltA = 0.38;
          float ct = cos(tiltA);
          float st = sin(tiltA);
          rp.yz = mat2(ct, -st, st, ct) * rp.yz;
          rn.yz = mat2(ct, -st, st, ct) * rn.yz;
          rp.xy = rot2(rSpin) * rp.xy;
          rn.xy = rot2(rSpin) * rn.xy;
          p = rp;
          p.z += 1.65 + sin(t * 2.4 + 0.6) * 0.10;
          n = rn;
        } else {
          p.z *= (1.0 + sin(t * 2.4) * 0.08);
        }
      } else if (u_model_mode < 1.5) {
        // 模式 1: 立体光柱定位塔
        if (a_part_id < 1.5) {
          float baseSpin = t * 0.35;
          p.xy = rot2(baseSpin) * p.xy;
          n.xy = rot2(baseSpin) * n.xy;
        } else if (a_part_id < 2.5) {
          float orbPulse = 1.0 + 0.09 * sin(t * 3.6);
          p *= orbPulse;
          p.z += 2.75 + sin(t * 2.3) * 0.14;
        } else {
          float beamSpin = -t * 0.55;
          p.xy = rot2(beamSpin) * p.xy;
          n.xy = rot2(beamSpin) * n.xy;
        }
      } else {
        // 模式 2: 3D 科技图钉
        float bob = sin(t * 2.2) * 0.09;
        float spin = t * 0.72;
        if (a_part_id < 1.5) {
          p.xy = rot2(spin) * p.xy;
          n.xy = rot2(spin) * n.xy;
          p.z += bob;
        } else if (a_part_id < 2.5) {
          float coreScale = 1.0 + 0.06 * sin(t * 4.0);
          p.xy = rot2(spin) * (p.xy * coreScale);
          p.z = (p.z - 2.15) * coreScale + 2.15 + bob;
          n.xy = rot2(spin) * n.xy;
        } else {
          p.xy = rot2(-t * 1.1) * p.xy;
          n.xy = rot2(-t * 1.1) * n.xy;
          p.z += bob;
        }
      }
    }

    // 3D 俯视透视投影（约 36° 俯仰角 + 轻度近大远小透视 + 真实深度缓冲排序）
    float cosTilt = 0.58;
    float sinTilt = 0.815;
    // 相机在 +Y (南方) 斜上方观察：p.y < 0 为朝向镜头近侧
    float viewDepth = -p.y * sinTilt + p.z * cosTilt;
    float persp = 1.0 / (1.0 - clamp(viewDepth, -3.5, 3.5) * 0.055);

    float screenDx = p.x * u_scale_px * persp;
    float screenDy = (-p.y * cosTilt - p.z * sinTilt) * u_scale_px * persp;

    vec2 finalPx = u_anchor_px + vec2(screenDx, screenDy);
    vec2 clipXY = vec2(
      (finalPx.x / u_viewport.x) * 2.0 - 1.0,
      1.0 - (finalPx.y / u_viewport.y) * 2.0
    );

    // 深度值映射至 [-0.85, 0.85]：朝向镜头的面更靠近 -1（更近），避免前后切面穿插
    float clipZ = clamp(-viewDepth * 0.14, -0.88, 0.88);
    gl_Position = vec4(clipXY, clipZ, 1.0);

    v_normal = n;
    v_part_id = a_part_id;
    v_param = a_param;
  }
`

const FS_LEAFLET_PIN_3D = `
  precision highp float;

  varying vec3 v_normal;
  varying float v_part_id;
  varying float v_param;

  uniform vec3 u_color;
  uniform float u_time;
  uniform float u_phase;
  uniform float u_model_mode;
  uniform float u_global_opacity;

  void main() {
    float t = u_time + u_phase;
    vec3 baseCol = u_color;
    vec3 brightCol = mix(baseCol, vec3(0.96, 0.99, 1.0), 0.72);
    vec3 deepCol = baseCol * 0.36;

    // Part 0: 地面柔和投影 + 精准落点核心 + 双波段雷达脉冲
    if (v_part_id < 0.5) {
      vec2 uv = v_normal.xy;
      float r = length(uv);
      if (r > 1.0) discard;

      float contactShadow = exp(-r * r * 11.5) * 0.52;
      float centerPin = smoothstep(0.14, 0.03, r);
      float baseRing = smoothstep(0.055, 0.0, abs(r - 0.36));

      float w1 = fract(t * 0.52);
      float r1 = smoothstep(0.055, 0.0, abs(r - (0.24 + w1 * 0.72))) * pow(1.0 - w1, 1.35);
      float w2 = fract(t * 0.52 + 0.5);
      float r2 = smoothstep(0.055, 0.0, abs(r - (0.24 + w2 * 0.72))) * pow(1.0 - w2, 1.35);
      float ripples = clamp(r1 + r2, 0.0, 1.0);
      float ambientGlow = exp(-r * 3.1) * 0.34;

      vec3 glowCol = mix(baseCol, brightCol, clamp(centerPin * 0.8 + ripples * 0.45 + baseRing * 0.35, 0.0, 1.0));
      float glowAlpha = clamp(centerPin * 0.92 + baseRing * 0.75 + ripples * 0.72 + ambientGlow, 0.0, 1.0);

      vec3 finalRgb = mix(vec3(0.02, 0.05, 0.11), glowCol, clamp(glowAlpha * 1.15, 0.0, 1.0));
      float finalAlpha = clamp(max(contactShadow, glowAlpha) * u_global_opacity, 0.0, 1.0);
      if (finalAlpha < 0.004) discard;
      gl_FragColor = vec4(finalRgb * finalAlpha, finalAlpha);
      return;
    }

    // 三点工作室光照
    vec3 N = normalize(v_normal);
    vec3 L_key = normalize(vec3(0.58, -0.46, 0.82));
    vec3 L_fill = normalize(vec3(-0.68, 0.52, 0.42));
    vec3 V = normalize(vec3(0.0, -0.62, 0.78));
    vec3 H = normalize(L_key + V);

    float ndlKey = max(dot(N, L_key), 0.0);
    float ndlFill = max(dot(N, L_fill), 0.0);
    float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.35);

    vec3 col = vec3(0.0);
    float alpha = 1.0;

    if (u_model_mode < 0.5) {
      // 模式 0: 悬浮棱晶信标
      if (v_part_id < 1.5) {
        float spec = pow(max(dot(N, H), 0.0), 34.0);
        float facetShade = 0.34 + ndlKey * 0.68 + ndlFill * 0.24;
        vec3 gradCol = mix(deepCol, baseCol, 0.45 + 0.55 * v_param);
        col = gradCol * facetShade + brightCol * (spec * 0.88 + fresnel * 0.58);
        col += vec3(0.95, 0.99, 1.0) * smoothstep(0.75, 1.0, v_param) * 0.22;
        alpha = 0.96;
      } else if (v_part_id < 2.5) {
        float ringFlow = 0.65 + 0.35 * sin(v_param * 12.56637 - t * 4.2);
        col = mix(baseCol, brightCol, 0.48 + 0.42 * ringFlow) + vec3(1.0) * fresnel * 0.35;
        alpha = 0.88;
      } else {
        float beamFade = (1.0 - v_param) * 0.65 + 0.35;
        col = mix(baseCol, brightCol, 0.55);
        alpha = 0.48 * beamFade;
      }
    } else if (u_model_mode < 1.5) {
      // 模式 1: 立体光柱定位塔
      if (v_part_id < 1.5) {
        float spec = pow(max(dot(N, H), 0.0), 24.0);
        vec3 metalBase = mix(vec3(0.11, 0.16, 0.26), baseCol, 0.58);
        col = metalBase * (0.42 + ndlKey * 0.62 + ndlFill * 0.22) + brightCol * (spec * 0.65 + fresnel * 0.42);
        alpha = 0.96;
      } else if (v_part_id < 2.5) {
        float spec = pow(max(dot(N, H), 0.0), 40.0);
        float pulse = 0.84 + 0.16 * sin(t * 3.8);
        col = mix(baseCol, brightCol, 0.42 + 0.35 * ndlKey) * pulse;
        col += vec3(1.0) * (spec * 0.95 + fresnel * 0.55);
        alpha = 0.98;
      } else {
        float scan = fract(v_param * 3.0 - t * 1.15);
        float scanBand = smoothstep(0.0, 0.22, scan) * (1.0 - smoothstep(0.28, 0.72, scan));
        float vertFade = smoothstep(0.0, 0.14, v_param) * (1.0 - smoothstep(0.76, 1.0, v_param));
        float rimBoost = 0.42 + 0.58 * fresnel;
        col = mix(baseCol, brightCol, clamp(scanBand * 0.75 + fresnel * 0.55, 0.0, 1.0));
        alpha = clamp((0.30 + scanBand * 0.42) * vertFade * rimBoost + 0.16 * vertFade, 0.0, 0.86);
      }
    } else {
      // 模式 2: 3D 科技图钉
      if (v_part_id < 1.5) {
        float spec = pow(max(dot(N, H), 0.0), 46.0);
        float isNeedle = 1.0 - smoothstep(0.42, 0.52, v_param);
        vec3 needleMetal = mix(vec3(0.72, 0.79, 0.88), brightCol, 0.32);
        vec3 headShell = mix(deepCol * 1.2, baseCol, 0.62 + 0.38 * v_param);
        vec3 surfaceCol = mix(headShell, needleMetal, isNeedle * 0.78);
        col = surfaceCol * (0.36 + ndlKey * 0.68 + ndlFill * 0.25);
        col += mix(brightCol, vec3(1.0), 0.55) * (spec * 0.95 + fresnel * 0.48);
        alpha = 0.98;
      } else if (v_part_id < 2.5) {
        float spec = pow(max(dot(N, H), 0.0), 32.0);
        float pulse = 0.85 + 0.15 * sin(t * 4.0);
        col = mix(brightCol, vec3(1.0), 0.45 + 0.35 * ndlKey) * pulse;
        col += vec3(1.0) * (spec * 0.85 + fresnel * 0.40);
        alpha = 0.99;
      } else {
        float shimmer = 0.65 + 0.35 * sin(v_param * 12.56637 + t * 3.0);
        col = mix(baseCol, brightCol, 0.55 * shimmer);
        alpha = 0.72 * (0.55 + 0.45 * fresnel);
      }
    }

    float finalAlpha = clamp(alpha * u_global_opacity, 0.0, 1.0);
    if (finalAlpha < 0.004) discard;
    gl_FragColor = vec4(col * finalAlpha, finalAlpha);
  }
`

function resolveModelModeIndex(mode) {
  if (typeof mode === 'number' && Number.isFinite(mode)) {
    return Math.max(0, Math.min(2, Math.round(mode)))
  }
  const key = String(mode || 'crystal_beacon').trim().toLowerCase()
  if (key === 'holo_pillar') return 1
  if (key === 'cyber_pin') return 2
  return 0
}

function parseHexColor(hex, fallback = [0.06, 0.72, 0.51]) {
  if (Array.isArray(hex) && hex.length >= 3) {
    return [Number(hex[0]) || 0, Number(hex[1]) || 0, Number(hex[2]) || 0]
  }
  if (typeof hex !== 'string') return fallback
  const clean = hex.trim().replace(/^#/, '')
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) / 255,
      parseInt(clean[1] + clean[1], 16) / 255,
      parseInt(clean[2] + clean[2], 16) / 255
    ]
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255
    ]
  }
  return fallback
}

function rgbToHex(rgb) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0')
  return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`
}

/**
 * 程序化构建 3 种 3D 立体起终点模型网格（与 MapLibre 侧保持完全一致的几何与材质分区）
 */
export function buildLeafletPin3DGeometry(modeIndex) {
  const groundVerts = []
  const solidVerts = []
  const fxVerts = []

  const pushVert = (arr, x, y, z, nx, ny, nz, partId, param) => {
    arr.push(x, y, z, nx, ny, nz, partId, param)
  }

  const pushFlatTri = (arr, a, b, c, partId, pA, pB, pC) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz) || 1.0
    nx /= len; ny /= len; nz /= len
    pushVert(arr, a[0], a[1], a[2], nx, ny, nz, partId, pA)
    pushVert(arr, b[0], b[1], b[2], nx, ny, nz, partId, pB)
    pushVert(arr, c[0], c[1], c[2], nx, ny, nz, partId, pC)
  }

  const addGroundQuad = (radius) => {
    const z = 0.015
    const q = [
      [-radius, -radius, -1, -1],
      [ radius, -radius,  1, -1],
      [ radius,  radius,  1,  1],
      [-radius, -radius, -1, -1],
      [ radius,  radius,  1,  1],
      [-radius,  radius, -1,  1]
    ]
    for (let i = 0; i < q.length; i++) {
      pushVert(groundVerts, q[i][0], q[i][1], z, q[i][2], q[i][3], 1.0, 0.0, 0.0)
    }
  }

  const addLatheSurface = (targetArr, profile, segs, partId, smoothNormals = true) => {
    const rings = []
    for (let i = 0; i < profile.length; i++) {
      const [r, z, param] = profile[i]
      const prev = profile[Math.max(0, i - 1)]
      const next = profile[Math.min(profile.length - 1, i + 1)]
      const dr = next[0] - prev[0]
      const dz = next[1] - prev[1]
      const slen = Math.hypot(dr, dz) || 1.0
      const nr = dz / slen
      const nz = -dr / slen
      const ring = []
      for (let s = 0; s <= segs; s++) {
        const ang = (s / segs) * Math.PI * 2.0
        const ca = Math.cos(ang), sa = Math.sin(ang)
        ring.push({ pos: [r * ca, r * sa, z], n: [nr * ca, nr * sa, nz], param })
      }
      rings.push(ring)
    }
    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i]
      const r1 = rings[i + 1]
      for (let s = 0; s < segs; s++) {
        const a = r0[s], b = r0[s + 1], c = r1[s + 1], d = r1[s]
        if (smoothNormals) {
          pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param)
          pushVert(targetArr, b.pos[0], b.pos[1], b.pos[2], b.n[0], b.n[1], b.n[2], partId, b.param)
          pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param)
          pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param)
          pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param)
          pushVert(targetArr, d.pos[0], d.pos[1], d.pos[2], d.n[0], d.n[1], d.n[2], partId, d.param)
        } else {
          pushFlatTri(targetArr, a.pos, b.pos, c.pos, partId, a.param, b.param, c.param)
          pushFlatTri(targetArr, a.pos, c.pos, d.pos, partId, a.param, c.param, d.param)
        }
      }
    }
  }

  const addTorusRing = (targetArr, majorR, minorR, zCenter, majorSegs, minorSegs, partId) => {
    const grid = []
    for (let i = 0; i <= majorSegs; i++) {
      const u = (i / majorSegs) * Math.PI * 2.0
      const cu = Math.cos(u), su = Math.sin(u)
      const row = []
      for (let j = 0; j <= minorSegs; j++) {
        const v = (j / minorSegs) * Math.PI * 2.0
        const cv = Math.cos(v), sv = Math.sin(v)
        const r = majorR + minorR * cv
        row.push({ pos: [r * cu, r * su, zCenter + minorR * sv], n: [cv * cu, cv * su, sv], param: i / majorSegs })
      }
      grid.push(row)
    }
    for (let i = 0; i < majorSegs; i++) {
      for (let j = 0; j < minorSegs; j++) {
        const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1]
        pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param)
        pushVert(targetArr, b.pos[0], b.pos[1], b.pos[2], b.n[0], b.n[1], b.n[2], partId, b.param)
        pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param)
        pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param)
        pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param)
        pushVert(targetArr, d.pos[0], d.pos[1], d.pos[2], d.n[0], d.n[1], d.n[2], partId, d.param)
      }
    }
  }

  const addSphere = (targetArr, radius, zCenter, lonSegs, latSegs, partId) => {
    const grid = []
    for (let lat = 0; lat <= latSegs; lat++) {
      const theta = (lat / latSegs) * Math.PI
      const st = Math.sin(theta), ct = Math.cos(theta)
      const row = []
      for (let lon = 0; lon <= lonSegs; lon++) {
        const phi = (lon / lonSegs) * Math.PI * 2.0
        const nx = st * Math.cos(phi)
        const ny = st * Math.sin(phi)
        const nz = ct
        row.push({ pos: [nx * radius, ny * radius, zCenter + nz * radius], n: [nx, ny, nz], param: 1.0 - lat / latSegs })
      }
      grid.push(row)
    }
    for (let lat = 0; lat < latSegs; lat++) {
      for (let lon = 0; lon < lonSegs; lon++) {
        const a = grid[lat][lon], b = grid[lat + 1][lon], c = grid[lat + 1][lon + 1], d = grid[lat][lon + 1]
        pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param)
        pushVert(targetArr, b.pos[0], b.pos[1], b.pos[2], b.n[0], b.n[1], b.n[2], partId, b.param)
        pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param)
        pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param)
        pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param)
        pushVert(targetArr, d.pos[0], d.pos[1], d.pos[2], d.n[0], d.n[1], d.n[2], partId, d.param)
      }
    }
  }

  addGroundQuad(1.62)

  if (modeIndex === 0) {
    const sides = 6
    const waistR = 0.74
    const bottomApex = [0, 0, 0.58]
    const topApex = [0, 0, 3.22]
    const waistZ = 1.78
    const ringPts = []
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2.0
      ringPts.push([Math.cos(ang) * waistR, Math.sin(ang) * waistR, waistZ])
    }
    for (let i = 0; i < sides; i++) {
      const p0 = ringPts[i]
      const p1 = ringPts[(i + 1) % sides]
      pushFlatTri(solidVerts, bottomApex, p1, p0, 1.0, 0.05, 0.55, 0.55)
      pushFlatTri(solidVerts, p0, p1, topApex, 1.0, 0.55, 0.55, 1.0)
    }
    addTorusRing(fxVerts, 1.06, 0.075, 0.0, 24, 8, 2.0)
    addLatheSurface(fxVerts, [
      [0.09, 0.02, 0.0],
      [0.04, 0.72, 1.0]
    ], 8, 3.0, true)
  } else if (modeIndex === 1) {
    addLatheSurface(solidVerts, [
      [0.92, 0.02, 0.0],
      [0.86, 0.16, 0.35],
      [0.64, 0.30, 0.72],
      [0.54, 0.32, 1.0],
      [0.0,  0.32, 1.0]
    ], 6, 1.0, false)
    addSphere(solidVerts, 0.46, 0.0, 16, 10, 2.0)
    addLatheSurface(fxVerts, [
      [0.54, 0.24, 0.0],
      [0.45, 0.95, 0.33],
      [0.36, 1.80, 0.66],
      [0.24, 2.58, 1.0]
    ], 18, 3.0, true)
  } else {
    addLatheSurface(solidVerts, [
      [0.02, 0.02, 0.00],
      [0.14, 0.56, 0.20],
      [0.28, 1.24, 0.42],
      [0.44, 1.48, 0.52],
      [0.78, 1.72, 0.64],
      [0.92, 2.06, 0.78],
      [0.84, 2.48, 0.88],
      [0.56, 2.78, 0.96],
      [0.00, 2.92, 1.00]
    ], 20, 1.0, true)
    addSphere(solidVerts, 0.44, 2.15, 14, 10, 2.0)
    addTorusRing(fxVerts, 0.62, 0.065, 1.48, 22, 8, 3.0)
  }

  const groundCount = groundVerts.length / 8
  const solidCount = solidVerts.length / 8
  const fxCount = fxVerts.length / 8
  const combined = new Float32Array(groundVerts.length + solidVerts.length + fxVerts.length)
  combined.set(groundVerts, 0)
  combined.set(solidVerts, groundVerts.length)
  combined.set(fxVerts, groundVerts.length + solidVerts.length)

  return {
    data: combined,
    groundOffset: 0,
    groundCount,
    solidOffset: groundCount,
    solidCount,
    fxOffset: groundCount + solidCount,
    fxCount
  }
}

const LeafletPin3DShaderLayerClass = L.Layer.extend({
  initialize(pins = [], options = {}) {
    L.setOptions(this, options)
    this._paneName = options.pane || 'pinShaderPane'
    this._baseScalePx = options.baseScalePx || 14.5
    this._modelMode = resolveModelModeIndex(options.modelMode)
    this._globalOpacity = options.globalOpacity !== undefined ? options.globalOpacity : 1.0
    this._pins = []
    this._canvas = null
    this._gl = null
    this._ctx2d = null
    this._program = null
    this._modeBuffers = [null, null, null]
    this._rafId = null
    this._startTime = performance.now()
    this._contextLost = false
    this._reducedMotion = (typeof window !== 'undefined' && window.matchMedia)
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false

    this._onContextLost = (e) => {
      if (e && e.preventDefault) e.preventDefault()
      this._contextLost = true
      this._stopLoop()
    }
    this._onContextRestored = () => {
      this._contextLost = false
      if (this._initWebGL()) {
        this._syncCanvasSize()
        this._ensureLoop()
      }
    }

    this.setPins(pins)
  },

  onAdd(map) {
    this._map = map
    let pane = map.getPane(this._paneName)
    if (!pane) {
      pane = map.createPane(this._paneName)
      pane.style.zIndex = '580'
      pane.style.pointerEvents = 'none'
    }

    const canvas = L.DomUtil.create('canvas', 'leaflet-pin-3d-shader-canvas')
    canvas.style.position = 'absolute'
    canvas.style.top = '0'
    canvas.style.left = '0'
    canvas.style.pointerEvents = 'none'
    pane.appendChild(canvas)
    this._canvas = canvas

    canvas.addEventListener('webglcontextlost', this._onContextLost, false)
    canvas.addEventListener('webglcontextrestored', this._onContextRestored, false)

    if (!this._initWebGL()) {
      this._ctx2d = canvas.getContext('2d')
    }

    this._syncCanvasSize()
    this._onMapMove = () => {
      this._repositionCanvas()
      this._renderFrame()
    }
    this._onMapResize = () => {
      this._syncCanvasSize()
      this._renderFrame()
    }
    this._onZoomAnim = () => {
      if (this._canvas) this._canvas.style.opacity = '0'
    }
    this._onZoomEnd = () => {
      if (this._canvas) this._canvas.style.opacity = '1'
      this._syncCanvasSize()
      this._renderFrame()
    }

    map.on('move', this._onMapMove)
    map.on('viewreset', this._onMapResize)
    map.on('resize', this._onMapResize)
    map.on('zoomanim', this._onZoomAnim)
    map.on('zoomend', this._onZoomEnd)

    this._ensureLoop()
  },

  onRemove(map) {
    this._stopLoop()
    if (map) {
      map.off('move', this._onMapMove)
      map.off('viewreset', this._onMapResize)
      map.off('resize', this._onMapResize)
      map.off('zoomanim', this._onZoomAnim)
      map.off('zoomend', this._onZoomEnd)
    }

    if (this._gl) {
      if (this._program) this._gl.deleteProgram(this._program)
      for (let m = 0; m < this._modeBuffers.length; m++) {
        if (this._modeBuffers[m] && this._modeBuffers[m].buffer) {
          this._gl.deleteBuffer(this._modeBuffers[m].buffer)
        }
        this._modeBuffers[m] = null
      }
      this._program = null
      this._gl = null
    }
    this._ctx2d = null

    if (this._canvas) {
      this._canvas.removeEventListener('webglcontextlost', this._onContextLost, false)
      this._canvas.removeEventListener('webglcontextrestored', this._onContextRestored, false)
      if (this._canvas.parentNode) {
        this._canvas.parentNode.removeChild(this._canvas)
      }
      this._canvas = null
    }
    this._map = null
  },

  setPins(pins) {
    if (!Array.isArray(pins)) {
      this._pins = []
    } else {
      this._pins = pins
        .filter(p => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
        .map((p, idx) => {
          const isPrimary = p.type === 'start' || p.type === 'end'
          return {
            id: p.id || `pin_${idx}`,
            type: p.type || 'pin',
            lat: Number(p.lat),
            lng: Number(p.lng),
            color: parseHexColor(p.color, isPrimary ? [0.06, 0.72, 0.51] : [0.22, 0.74, 0.97]),
            scale: p.scale !== undefined ? Number(p.scale) : (isPrimary ? 1.06 : 0.86),
            phase: p.phase !== undefined ? Number(p.phase) : (idx * 1.17)
          }
        })
    }

    if (this._pins.length === 0) {
      this._stopLoop()
      this._clearCanvas()
    } else {
      this._ensureLoop()
      this._renderFrame()
    }
    return this
  },

  setModelMode(mode) {
    const next = resolveModelModeIndex(mode)
    if (this._modelMode !== next) {
      this._modelMode = next
      this._renderFrame()
    }
    return this
  },

  setGlobalOpacity(opacity) {
    const next = Math.max(0.0, Math.min(1.0, Number(opacity)))
    if (!isNaN(next)) {
      this._globalOpacity = next
      this._renderFrame()
    }
    return this
  },

  clear() {
    return this.setPins([])
  },

  _initWebGL() {
    if (!this._canvas) return false
    const attrs = { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, preserveDrawingBuffer: false }
    const gl = this._canvas.getContext('webgl', attrs) || this._canvas.getContext('experimental-webgl', attrs)
    if (!gl) return false

    const compile = (type, src) => {
      const sh = gl.createShader(type)
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('[LeafletPin3DShaderLayer] Shader error:', gl.getShaderInfoLog(sh))
        gl.deleteShader(sh)
        return null
      }
      return sh
    }

    const vs = compile(gl.VERTEX_SHADER, VS_LEAFLET_PIN_3D)
    const fs = compile(gl.FRAGMENT_SHADER, FS_LEAFLET_PIN_3D)
    if (!vs || !fs) return false

    const prog = gl.createProgram()
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    gl.deleteShader(vs)
    gl.deleteShader(fs)

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('[LeafletPin3DShaderLayer] Link error:', gl.getProgramInfoLog(prog))
      gl.deleteProgram(prog)
      return false
    }

    this._gl = gl
    this._program = prog
    this._aLocalPos = gl.getAttribLocation(prog, 'a_local_pos')
    this._aNormal = gl.getAttribLocation(prog, 'a_normal')
    this._aPartId = gl.getAttribLocation(prog, 'a_part_id')
    this._aParam = gl.getAttribLocation(prog, 'a_param')

    this._uViewport = gl.getUniformLocation(prog, 'u_viewport')
    this._uAnchorPx = gl.getUniformLocation(prog, 'u_anchor_px')
    this._uScalePx = gl.getUniformLocation(prog, 'u_scale_px')
    this._uTime = gl.getUniformLocation(prog, 'u_time')
    this._uPhase = gl.getUniformLocation(prog, 'u_phase')
    this._uModelMode = gl.getUniformLocation(prog, 'u_model_mode')
    this._uColor = gl.getUniformLocation(prog, 'u_color')
    this._uGlobalOpacity = gl.getUniformLocation(prog, 'u_global_opacity')

    for (let m = 0; m < 3; m++) {
      const geom = buildLeafletPin3DGeometry(m)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, geom.data, gl.STATIC_DRAW)
      this._modeBuffers[m] = {
        buffer: buf,
        groundOffset: geom.groundOffset,
        groundCount: geom.groundCount,
        solidOffset: geom.solidOffset,
        solidCount: geom.solidCount,
        fxOffset: geom.fxOffset,
        fxCount: geom.fxCount
      }
    }
    return true
  },

  _repositionCanvas() {
    if (!this._map || !this._canvas) return
    const topLeft = this._map.containerPointToLayerPoint([0, 0])
    L.DomUtil.setPosition(this._canvas, topLeft)
  },

  _syncCanvasSize() {
    if (!this._map || !this._canvas) return
    const size = this._map.getSize()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this._cssWidth = Math.max(1, size.x)
    this._cssHeight = Math.max(1, size.y)
    this._dpr = dpr

    const targetW = Math.round(this._cssWidth * dpr)
    const targetH = Math.round(this._cssHeight * dpr)
    if (this._canvas.width !== targetW || this._canvas.height !== targetH) {
      this._canvas.width = targetW
      this._canvas.height = targetH
      this._canvas.style.width = `${this._cssWidth}px`
      this._canvas.style.height = `${this._cssHeight}px`
    }
    this._repositionCanvas()
    if (this._gl) {
      this._gl.viewport(0, 0, targetW, targetH)
    }
  },

  _clearCanvas() {
    if (this._gl && !this._contextLost) {
      this._gl.clearColor(0, 0, 0, 0)
      this._gl.clear(this._gl.COLOR_BUFFER_BIT | this._gl.DEPTH_BUFFER_BIT)
    } else if (this._ctx2d && this._canvas) {
      this._ctx2d.clearRect(0, 0, this._canvas.width, this._canvas.height)
    }
  },

  _ensureLoop() {
    if (!this._map || this._pins.length === 0 || this._contextLost) return
    if (this._reducedMotion) {
      this._renderFrame()
      return
    }
    if (this._rafId !== null) return
    const tick = () => {
      if (!this._map || this._pins.length === 0 || this._contextLost) {
        this._rafId = null
        return
      }
      this._renderFrame()
      this._rafId = requestAnimationFrame(tick)
    }
    this._rafId = requestAnimationFrame(tick)
  },

  _stopLoop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId)
      this._rafId = null
    }
  },

  _renderFrame() {
    if (!this._map || !this._canvas || this._contextLost) return
    if (this._pins.length === 0) {
      this._clearCanvas()
      return
    }
    if (this._gl && this._program) {
      this._renderWebGL()
    } else if (this._ctx2d) {
      this._renderCanvas2DFallback()
    }
  },

  _renderWebGL() {
    const gl = this._gl
    const mesh = this._modeBuffers[this._modelMode] || this._modeBuffers[0]
    if (!mesh || !mesh.buffer) return

    gl.clearColor(0, 0, 0, 0)
    gl.clearDepth(1.0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    gl.useProgram(this._program)

    const zoom = this._map.getZoom ? this._map.getZoom() : 12
    const zoomFactor = Math.max(0.84, Math.min(1.18, 0.76 + zoom * 0.025))
    const elapsed = this._reducedMotion ? 1.15 : ((performance.now() - this._startTime) / 1000.0)

    gl.uniform2f(this._uViewport, this._cssWidth, this._cssHeight)
    gl.uniform1f(this._uTime, elapsed)
    gl.uniform1f(this._uModelMode, this._modelMode)
    gl.uniform1f(this._uGlobalOpacity, this._globalOpacity)

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer)
    const stride = 8 * Float32Array.BYTES_PER_ELEMENT

    gl.enableVertexAttribArray(this._aLocalPos)
    gl.vertexAttribPointer(this._aLocalPos, 3, gl.FLOAT, false, stride, 0)

    gl.enableVertexAttribArray(this._aNormal)
    gl.vertexAttribPointer(this._aNormal, 3, gl.FLOAT, false, stride, 3 * 4)

    gl.enableVertexAttribArray(this._aPartId)
    gl.vertexAttribPointer(this._aPartId, 1, gl.FLOAT, false, stride, 6 * 4)

    gl.enableVertexAttribArray(this._aParam)
    gl.vertexAttribPointer(this._aParam, 1, gl.FLOAT, false, stride, 7 * 4)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)

    const projected = []
    const margin = 80
    for (let i = 0; i < this._pins.length; i++) {
      const p = this._pins[i]
      const pt = this._map.latLngToContainerPoint([p.lat, p.lng])
      if (pt.x < -margin || pt.x > this._cssWidth + margin || pt.y < -margin || pt.y > this._cssHeight + margin) {
        continue
      }
      projected.push({
        x: pt.x,
        y: pt.y,
        scalePx: this._baseScalePx * zoomFactor * p.scale,
        color: p.color,
        phase: p.phase
      })
    }

    // 按屏幕 Y 从上到下（远到近）排序，确保相邻多点 3D 遮挡自然
    projected.sort((a, b) => a.y - b.y)

    // Pass 1: 地面雷达与柔和投影
    gl.depthMask(false)
    for (let i = 0; i < projected.length; i++) {
      const item = projected[i]
      gl.uniform2f(this._uAnchorPx, item.x, item.y)
      gl.uniform1f(this._uScalePx, item.scalePx)
      gl.uniform1f(this._uPhase, item.phase)
      gl.uniform3fv(this._uColor, item.color)
      if (mesh.groundCount > 0) {
        gl.drawArrays(gl.TRIANGLES, mesh.groundOffset, mesh.groundCount)
      }
    }

    // Pass 2: 实心 3D 主体网格（开启深度写入）
    gl.depthMask(true)
    for (let i = 0; i < projected.length; i++) {
      const item = projected[i]
      gl.uniform2f(this._uAnchorPx, item.x, item.y)
      gl.uniform1f(this._uScalePx, item.scalePx)
      gl.uniform1f(this._uPhase, item.phase)
      gl.uniform3fv(this._uColor, item.color)
      if (mesh.solidCount > 0) {
        gl.drawArrays(gl.TRIANGLES, mesh.solidOffset, mesh.solidCount)
      }
    }

    // Pass 3: 半透明光环 / 全息光柱
    gl.depthMask(false)
    for (let i = 0; i < projected.length; i++) {
      const item = projected[i]
      gl.uniform2f(this._uAnchorPx, item.x, item.y)
      gl.uniform1f(this._uScalePx, item.scalePx)
      gl.uniform1f(this._uPhase, item.phase)
      gl.uniform3fv(this._uColor, item.color)
      if (mesh.fxCount > 0) {
        gl.drawArrays(gl.TRIANGLES, mesh.fxOffset, mesh.fxCount)
      }
    }

    gl.depthMask(true)
  },

  _renderCanvas2DFallback() {
    const ctx = this._ctx2d
    if (!ctx) return
    const dpr = this._dpr || 1
    ctx.save()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, this._cssWidth, this._cssHeight)

    const t = this._reducedMotion ? 1.15 : ((performance.now() - this._startTime) / 1000.0)
    ctx.globalAlpha = this._globalOpacity

    for (let i = 0; i < this._pins.length; i++) {
      const p = this._pins[i]
      const pt = this._map.latLngToContainerPoint([p.lat, p.lng])
      const hex = rgbToHex(p.color)
      const s = this._baseScalePx * p.scale
      const bob = Math.sin((t + p.phase) * 2.4) * 2.2

      // 地面光环
      ctx.beginPath()
      ctx.ellipse(pt.x, pt.y, s * 0.95, s * 0.42, 0, 0, Math.PI * 2)
      ctx.strokeStyle = hex
      ctx.lineWidth = 1.6
      ctx.stroke()

      if (this._modelMode === 0) {
        // 棱晶 2.5D 降级绘制
        ctx.beginPath()
        ctx.moveTo(pt.x, pt.y - s * 2.4 + bob)
        ctx.lineTo(pt.x + s * 0.65, pt.y - s * 1.3 + bob)
        ctx.lineTo(pt.x, pt.y - s * 0.4 + bob)
        ctx.lineTo(pt.x - s * 0.65, pt.y - s * 1.3 + bob)
        ctx.closePath()
        ctx.fillStyle = hex
        ctx.fill()
      } else if (this._modelMode === 1) {
        // 光柱定位塔 2.5D 降级绘制
        const grad = ctx.createLinearGradient(pt.x, pt.y - s * 2.2, pt.x, pt.y)
        grad.addColorStop(0, '#ffffff')
        grad.addColorStop(1, hex)
        ctx.fillStyle = grad
        ctx.fillRect(pt.x - s * 0.28, pt.y - s * 2.1, s * 0.56, s * 2.0)
        ctx.beginPath()
        ctx.arc(pt.x, pt.y - s * 2.3 + bob, s * 0.36, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
      } else {
        // 3D 图钉 2.5D 降级绘制
        ctx.beginPath()
        ctx.moveTo(pt.x, pt.y)
        ctx.lineTo(pt.x - s * 0.35, pt.y - s * 1.3 + bob)
        ctx.lineTo(pt.x + s * 0.35, pt.y - s * 1.3 + bob)
        ctx.closePath()
        ctx.fillStyle = '#cbd5e1'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(pt.x, pt.y - s * 1.7 + bob, s * 0.62, 0, Math.PI * 2)
        ctx.fillStyle = hex
        ctx.fill()
      }
    }
    ctx.restore()
  }
})

export function createLeafletPin3DShaderLayer(pins = [], options = {}) {
  return new LeafletPin3DShaderLayerClass(pins, options)
}
