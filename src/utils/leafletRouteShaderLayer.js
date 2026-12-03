import L from 'leaflet'

const VS_LEAFLET_ROUTE_FLOW = `
  attribute vec2 a_delta;
  attribute vec2 a_normal;
  attribute float a_side;
  attribute float a_dist;
  attribute float a_progress;
  attribute vec3 a_color;
  attribute float a_weight;
  attribute float a_opacity;

  uniform vec2 u_viewport;
  uniform vec2 u_origin_px;
  uniform float u_scale;
  uniform float u_base_width;
  uniform float u_lift_px;
  uniform float u_pass_type;

  varying vec2 v_uv;
  varying float v_progress;
  varying vec3 v_color;
  varying float v_opacity;

  void main() {
    vec2 basePx = u_origin_px + a_delta * u_scale;
    float widthScale = (u_pass_type < 0.5) ? 0.72 : 1.0;
    float halfWidthPx = u_base_width * a_weight * 0.5 * widthScale;

    // 2.5D 适中悬浮抬升：首尾 4% 平滑斜坡接地，聚焦路线高于未聚焦路线
    float endRamp = smoothstep(0.0, 0.04, a_progress) * smoothstep(1.0, 0.96, a_progress);
    float layerFactor = mix(0.62, 1.0, clamp(a_weight, 0.0, 1.15));
    float liftY = (u_pass_type < 0.5) ? 0.0 : (-u_lift_px * endRamp * layerFactor);

    vec2 finalPx = basePx + vec2(0.0, liftY) + a_normal * (a_side * halfWidthPx);
    vec2 clipPos = vec2(
      (finalPx.x / u_viewport.x) * 2.0 - 1.0,
      1.0 - (finalPx.y / u_viewport.y) * 2.0
    );
    gl_Position = vec4(clipPos, 0.0, 1.0);
    v_uv = vec2(a_dist, a_side);
    v_progress = a_progress;
    v_color = a_color;
    v_opacity = a_opacity;
  }
`

const FS_LEAFLET_ROUTE_FLOW = `
  precision highp float;

  varying vec2 v_uv;
  varying float v_progress;
  varying vec3 v_color;
  varying float v_opacity;

  uniform float u_time;
  uniform float u_scale;
  uniform float u_effect_mode;
  uniform float u_global_opacity;
  uniform float u_pass_type;

  void main() {
    float absSide = abs(v_uv.y);
    float edgeMask = 1.0 - smoothstep(0.66, 1.0, absSide);
    if (edgeMask <= 0.002) discard;

    // Pass 0: 地面柔和投影与精准道路对齐基准细线（高度通透，不遮挡底层道路与路名）
    if (u_pass_type < 0.5) {
      float softShadow = exp(-absSide * 3.1) * edgeMask * 0.22;
      float anchorHairline = (1.0 - smoothstep(0.0, 0.16, absSide)) * 0.34;
      vec3 shadowRgb = vec3(0.02, 0.06, 0.14);
      vec3 anchorRgb = mix(v_color, vec3(0.92, 0.98, 1.0), 0.35);
      vec3 colGround = mix(shadowRgb, anchorRgb, clamp(anchorHairline * 2.2, 0.0, 1.0));
      float alphaGround = clamp((softShadow + anchorHairline) * v_opacity * u_global_opacity, 0.0, 0.42);
      if (alphaGround <= 0.002) discard;
      gl_FragColor = vec4(colGround * alphaGround, alphaGround);
      return;
    }

    // Pass 1: 2.5D 悬浮半透明动态流光光带
    float pixelDist = v_uv.x * u_scale;
    float outerGlow = exp(-absSide * 3.5) * edgeMask;
    float tube = 1.0 - smoothstep(0.14, 0.42, absSide);
    float core = 1.0 - smoothstep(0.0, 0.20, absSide);
    vec3 brightTint = mix(v_color, vec3(0.95, 0.99, 1.0), 0.78);
    vec3 deepHalo = v_color * 0.68;

    vec3 col = vec3(0.0);
    float alpha = 0.0;

    if (u_effect_mode < 0.5) {
      // 模式 0: 方向流光脉冲与霓虹辉光 (flow_pulse)
      float breathe = 0.88 + 0.12 * sin(u_time * 2.4);
      float pulsePhase = fract((pixelDist - u_time * 74.0) / 54.0);
      float pulseHead = smoothstep(0.68, 0.90, pulsePhase) * smoothstep(1.0, 0.90, pulsePhase);
      float pulseTail = pow(clamp(pulsePhase / 0.90, 0.0, 1.0), 3.2) * smoothstep(1.0, 0.91, pulsePhase);
      float dirPulse = clamp(pulseHead * 0.95 + pulseTail * 0.55, 0.0, 1.0);

      float sweep1 = fract(u_time * 0.20);
      float behind1 = fract(sweep1 - v_progress);
      float front1 = min(behind1, 1.0 - behind1);
      float beam1 = max(exp(-front1 * 38.0), exp(-behind1 * 9.5) * smoothstep(1.0, 0.95, behind1) * 0.72);

      float sweep2 = fract(u_time * 0.20 + 0.5);
      float behind2 = fract(sweep2 - v_progress);
      float front2 = min(behind2, 1.0 - behind2);
      float beam2 = max(exp(-front2 * 38.0), exp(-behind2 * 9.5) * smoothstep(1.0, 0.95, behind2) * 0.72);
      float sweepBeam = clamp(max(beam1, beam2), 0.0, 1.0);

      col = deepHalo * outerGlow * (0.76 + 0.24 * breathe);
      col = mix(col, v_color, clamp(tube * 0.94 + outerGlow * 0.35, 0.0, 1.0));
      col = mix(col, brightTint, clamp(core * 0.45 + dirPulse * (tube * 0.85 + outerGlow * 0.35), 0.0, 1.0));
      col = mix(col, vec3(1.0), clamp(sweepBeam * (core * 0.85 + tube * 0.45), 0.0, 1.0));

      alpha = clamp(
        outerGlow * (0.40 * breathe + 0.22 * dirPulse) +
        tube * 0.62 +
        dirPulse * tube * 0.24 +
        sweepBeam * edgeMask * 0.34,
        0.0,
        0.94
      );
    } else if (u_effect_mode < 1.5) {
      // 模式 1: 高速彗星光弹穿梭 (comet_trail)
      float cometPeriod = 112.0;
      float cometPhase = fract((pixelDist - u_time * 158.0) / cometPeriod);
      float headSpot = exp(-pow((cometPhase - 0.91) / 0.052, 2.0));
      float tailFade = pow(clamp(cometPhase / 0.91, 0.0, 1.0), 4.2) * smoothstep(1.0, 0.92, cometPhase);
      float lateralCore = 1.0 - smoothstep(0.0, 0.56, absSide);
      float lateralTail = 1.0 - smoothstep(0.0, 0.68, absSide);
      float localComet = clamp(headSpot * lateralCore * 1.15 + tailFade * lateralTail * 0.75, 0.0, 1.0);

      float expHead = fract(u_time * 0.32);
      float expBehind = fract(expHead - v_progress);
      float expFront = min(expBehind, 1.0 - expBehind);
      float expressComet = max(
        exp(-expFront * 52.0),
        exp(-expBehind * 11.5) * smoothstep(1.0, 0.96, expBehind) * 0.82
      ) * lateralTail;

      float cometEnergy = clamp(max(localComet, expressComet), 0.0, 1.0);

      col = deepHalo * outerGlow * 0.75;
      col = mix(col, v_color * 0.92, clamp(tube * 0.85, 0.0, 1.0));
      col = mix(col, brightTint, clamp(cometEnergy * 0.95, 0.0, 1.0));
      col = mix(col, vec3(1.0), clamp((headSpot * lateralCore + exp(-expFront * 52.0) * core) * 0.95, 0.0, 1.0));

      alpha = clamp(
        outerGlow * 0.30 +
        tube * 0.44 +
        cometEnergy * edgeMask * 0.88,
        0.0,
        0.95
      );
    } else {
      // 模式 2: 节奏光带与能量波纹 (chevron_ribbon)
      float chevronCoord = pixelDist + absSide * 13.0 - u_time * 66.0;
      float chevPhase = fract(chevronCoord / 28.0);
      float chevronBand = smoothstep(0.18, 0.46, chevPhase) * (1.0 - smoothstep(0.54, 0.82, chevPhase));
      float chevronSharp = smoothstep(0.32, 0.49, chevPhase) * (1.0 - smoothstep(0.51, 0.68, chevPhase));
      float ribbonMask = 1.0 - smoothstep(0.42, 0.68, absSide);
      float chevron = chevronBand * ribbonMask;

      float ripple = 0.5 + 0.5 * sin((pixelDist - u_time * 48.0) * 0.065);
      float edgeWave = smoothstep(0.25, 0.95, ripple) * outerGlow;

      vec3 ribbonBase = mix(v_color * 0.52, v_color, tube * 0.75);
      col = mix(deepHalo * outerGlow, ribbonBase, clamp(tube * 0.92 + outerGlow * 0.4, 0.0, 1.0));
      col = mix(col, brightTint, clamp(chevron * 0.85 + edgeWave * 0.35, 0.0, 1.0));
      col = mix(col, vec3(1.0), clamp(chevronSharp * ribbonMask * 0.85, 0.0, 1.0));

      alpha = clamp(
        outerGlow * (0.34 + 0.18 * ripple) +
        tube * 0.56 +
        chevron * 0.44,
        0.0,
        0.92
      );
    }

    float finalAlpha = clamp(alpha * v_opacity * u_global_opacity, 0.0, 1.0);
    if (finalAlpha <= 0.002) discard;

    gl_FragColor = vec4(col * finalAlpha, finalAlpha);
  }
`

function resolveEffectModeIndex(mode) {
  if (typeof mode === 'number' && Number.isFinite(mode)) {
    return Math.max(0, Math.min(2, Math.round(mode)))
  }
  if (typeof mode === 'string') {
    const key = mode.trim().toLowerCase()
    if (key === 'comet_trail' || key === '1') return 1
    if (key === 'chevron_ribbon' || key === '2') return 2
  }
  return 0
}

function parseColorRgb(input) {
  if (Array.isArray(input) && input.length >= 3) {
    const scale = (input[0] > 1 || input[1] > 1 || input[2] > 1) ? 255.0 : 1.0
    return [input[0] / scale, input[1] / scale, input[2] / scale]
  }
  if (typeof input === 'string') {
    const str = input.trim()
    if (str.startsWith('#')) {
      let hex = str.slice(1)
      if (hex.length === 3) hex = hex.split('').map(c => c + c).join('')
      if (hex.length >= 6) {
        return [
          parseInt(hex.slice(0, 2), 16) / 255.0,
          parseInt(hex.slice(2, 4), 16) / 255.0,
          parseInt(hex.slice(4, 6), 16) / 255.0
        ]
      }
    } else if (str.startsWith('rgb')) {
      const match = str.match(/\(([^)]+)\)/)
      if (match) {
        const parts = match[1].split(',').map(s => parseFloat(s.trim()))
        return [(parts[0] || 0) / 255.0, (parts[1] || 0) / 255.0, (parts[2] || 0) / 255.0]
      }
    }
  }
  return [0.22, 0.74, 0.97]
}

const FLOATS_PER_VERTEX = 12

const LeafletRouteShaderLayer = L.Layer.extend({
  options: {
    pane: 'routeShaderPane',
    baseWidth: 20.0,
    effectMode: 'flow_pulse',
    globalOpacity: 1.0
  },

  initialize(routes = [], options = {}) {
    L.setOptions(this, options)
    this._routes = Array.isArray(routes) ? routes : []
    this._effectMode = resolveEffectModeIndex(this.options.effectMode)
    this._globalOpacity = Number.isFinite(Number(this.options.globalOpacity))
      ? Math.max(0.0, Math.min(1.0, Number(this.options.globalOpacity)))
      : 1.0
    this._map = null
    this._canvas = null
    this._gl = null
    this._ctx2d = null
    this._program = null
    this._vertexBuffer = null
    this._vertexCount = 0
    this._refLatLng = null
    this._needsGeometryRebuild = true
    this._rafId = null
    this._startTime = performance.now()
    this._isZooming = false
    this._zoom = null
    this._topLeftLatLng = null
    this._dpr = 1
    this._viewportWidth = 0
    this._viewportHeight = 0
  },

  setRoutes(routes) {
    this._routes = Array.isArray(routes) ? routes : []
    this._needsGeometryRebuild = true
    if (this._map) {
      this._draw()
    }
  },

  setEffectMode(mode) {
    const nextMode = resolveEffectModeIndex(mode)
    if (this._effectMode === nextMode) return
    this._effectMode = nextMode
    if (this._map) {
      this._draw()
    }
  },

  setGlobalOpacity(opacity) {
    const val = Number(opacity)
    this._globalOpacity = Number.isFinite(val) ? Math.max(0.0, Math.min(1.0, val)) : 1.0
    if (this._map) {
      this._draw()
    }
  },

  clear() {
    this.setRoutes([])
  },

  onAdd(map) {
    this._map = map
    this._ensurePane(map)

    const canvas = L.DomUtil.create('canvas', 'leaflet-layer leaflet-zoom-animated leaflet-route-shader-canvas')
    canvas.style.position = 'absolute'
    canvas.style.top = '0'
    canvas.style.left = '0'
    canvas.style.pointerEvents = 'none'
    this._canvas = canvas

    this.getPane().appendChild(canvas)

    this._initRenderer()
    this._needsGeometryRebuild = true
    this._isZooming = false
    this._resizeCanvas()
    this._syncCanvasPosition()
    this._draw()
    this._startLoop()
  },

  onRemove() {
    this._stopLoop()

    if (this._gl) {
      if (this._vertexBuffer) {
        this._gl.deleteBuffer(this._vertexBuffer)
        this._vertexBuffer = null
      }
      if (this._program) {
        this._gl.deleteProgram(this._program)
        this._program = null
      }
      this._gl = null
    }

    this._ctx2d = null
    this._vertexCount = 0

    if (this._canvas) {
      L.DomUtil.remove(this._canvas)
      this._canvas = null
    }

    this._map = null
  },

  getEvents() {
    const events = {
      move: this._onMove,
      moveend: this._onViewReset,
      viewreset: this._onViewReset,
      resize: this._onResize,
      zoomend: this._onZoomEnd
    }
    if (this._map && this._map.options && this._map.options.zoomAnimation) {
      events.zoomanim = this._onAnimateZoom
    }
    return events
  },

  _ensurePane(map) {
    const paneName = this.options.pane || 'routeShaderPane'
    let pane = map.getPane(paneName)
    if (!pane) {
      pane = map.createPane(paneName)
      pane.style.zIndex = '455'
      pane.style.pointerEvents = 'none'
    }
  },

  _initRenderer() {
    const canvas = this._canvas
    if (!canvas) return

    const glOpts = { alpha: true, antialias: true, premultipliedAlpha: true }
    const gl = canvas.getContext('webgl2', glOpts) ||
      canvas.getContext('webgl', glOpts) ||
      canvas.getContext('experimental-webgl', glOpts)

    if (!gl) {
      this._gl = null
      this._ctx2d = canvas.getContext('2d')
      return
    }

    this._gl = gl
    this._ctx2d = null

    const compileShader = (type, src) => {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, src)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('[LeafletRouteShaderLayer] Shader error:', gl.getShaderInfoLog(shader))
        gl.deleteShader(shader)
        return null
      }
      return shader
    }

    const vs = compileShader(gl.VERTEX_SHADER, VS_LEAFLET_ROUTE_FLOW)
    const fs = compileShader(gl.FRAGMENT_SHADER, FS_LEAFLET_ROUTE_FLOW)
    if (!vs || !fs) {
      this._gl = null
      this._ctx2d = canvas.getContext('2d')
      return
    }

    const program = gl.createProgram()
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    gl.deleteShader(vs)
    gl.deleteShader(fs)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('[LeafletRouteShaderLayer] Program link error:', gl.getProgramInfoLog(program))
      gl.deleteProgram(program)
      this._gl = null
      this._ctx2d = canvas.getContext('2d')
      return
    }

    this._program = program
    this._attribs = {
      delta: gl.getAttribLocation(program, 'a_delta'),
      normal: gl.getAttribLocation(program, 'a_normal'),
      side: gl.getAttribLocation(program, 'a_side'),
      dist: gl.getAttribLocation(program, 'a_dist'),
      progress: gl.getAttribLocation(program, 'a_progress'),
      color: gl.getAttribLocation(program, 'a_color'),
      weight: gl.getAttribLocation(program, 'a_weight'),
      opacity: gl.getAttribLocation(program, 'a_opacity')
    }
    this._uniforms = {
      viewport: gl.getUniformLocation(program, 'u_viewport'),
      originPx: gl.getUniformLocation(program, 'u_origin_px'),
      scale: gl.getUniformLocation(program, 'u_scale'),
      baseWidth: gl.getUniformLocation(program, 'u_base_width'),
      liftPx: gl.getUniformLocation(program, 'u_lift_px'),
      passType: gl.getUniformLocation(program, 'u_pass_type'),
      time: gl.getUniformLocation(program, 'u_time'),
      effectMode: gl.getUniformLocation(program, 'u_effect_mode'),
      globalOpacity: gl.getUniformLocation(program, 'u_global_opacity')
    }
  },

  _buildGeometry() {
    const map = this._map
    const gl = this._gl
    if (!map || !gl) return

    if (!this._routes || this._routes.length === 0) {
      this._vertexCount = 0
      this._refLatLng = null
      this._needsGeometryRebuild = false
      return
    }

    // 未聚焦路线先绘制，聚焦路线最后绘制以保证位于视觉最上层
    const orderedRoutes = [
      ...this._routes.filter(r => r && !r.selected),
      ...this._routes.filter(r => r && r.selected)
    ]

    let firstCoord = null
    for (let i = 0; i < orderedRoutes.length; i++) {
      const coords = orderedRoutes[i].coords
      if (Array.isArray(coords) && coords.length >= 2) {
        for (let j = 0; j < coords.length; j++) {
          const c = coords[j]
          if (Array.isArray(c) && c.length >= 2 && Number.isFinite(Number(c[0])) && Number.isFinite(Number(c[1]))) {
            firstCoord = [Number(c[0]), Number(c[1])]
            break
          }
        }
        if (firstCoord) break
      }
    }

    if (!firstCoord) {
      this._vertexCount = 0
      this._refLatLng = null
      this._needsGeometryRebuild = false
      return
    }

    // 64 位精度锚点：以 zoom=0 的世界像素坐标作差分，杜绝高缩放级别 Float32 抖动
    this._refLatLng = L.latLng(firstCoord[1], firstCoord[0])
    const refPt0 = map.project(this._refLatLng, 0)

    const vertexData = []
    const pushVertex = (p, n, side, dist, prog, rgb, weight, opacity) => {
      vertexData.push(
        p.x, p.y,
        n.x, n.y,
        side, dist, prog,
        rgb[0], rgb[1], rgb[2],
        weight, opacity
      )
    }

    const segNormal = (a, b) => {
      const dx = b.x - a.x
      const dy = b.y - a.y
      const len = Math.hypot(dx, dy) || 1.0
      return { x: -dy / len, y: dx / len }
    }

    for (let rIdx = 0; rIdx < orderedRoutes.length; rIdx++) {
      const route = orderedRoutes[rIdx]
      const rawCoords = route && route.coords
      if (!Array.isArray(rawCoords) || rawCoords.length < 2) continue

      const cleaned = []
      for (let i = 0; i < rawCoords.length; i++) {
        const c = rawCoords[i]
        if (!Array.isArray(c) || c.length < 2) continue
        const lng = Number(c[0])
        const lat = Number(c[1])
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue
        if (cleaned.length > 0) {
          const prev = cleaned[cleaned.length - 1]
          if (Math.abs(lng - prev[0]) < 1e-8 && Math.abs(lat - prev[1]) < 1e-8) continue
        }
        cleaned.push([lng, lat])
      }
      if (cleaned.length < 2) continue

      const pts = cleaned.map(c => {
        const pt0 = map.project(L.latLng(c[1], c[0]), 0)
        return { x: pt0.x - refPt0.x, y: pt0.y - refPt0.y }
      })
      const N = pts.length

      const cumDist = new Float32Array(N)
      let totalDist = 0
      for (let i = 1; i < N; i++) {
        totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
        cumDist[i] = totalDist
      }
      if (totalDist <= 0) continue

      const normals = new Array(N)
      for (let i = 0; i < N; i++) {
        if (i === 0) {
          normals[i] = segNormal(pts[0], pts[1])
        } else if (i === N - 1) {
          normals[i] = segNormal(pts[N - 2], pts[N - 1])
        } else {
          const n1 = segNormal(pts[i - 1], pts[i])
          const n2 = segNormal(pts[i], pts[i + 1])
          const sumX = n1.x + n2.x
          const sumY = n1.y + n2.y
          const sumLen = Math.hypot(sumX, sumY)
          if (sumLen < 0.001) {
            normals[i] = n1
          } else {
            const nx = sumX / sumLen
            const ny = sumY / sumLen
            const cosA = nx * n1.x + ny * n1.y
            const miter = (cosA > 0.25) ? Math.min(1.0 / cosA, 2.2) : 1.5
            normals[i] = { x: nx * miter, y: ny * miter }
          }
        }
      }

      const rgb = parseColorRgb(route.color)
      const weight = route.weight !== undefined ? Number(route.weight) : 1.0
      const opacity = route.opacity !== undefined ? Number(route.opacity) : 1.0

      if (vertexData.length > 0) {
        const prevStart = vertexData.length - FLOATS_PER_VERTEX
        for (let k = 0; k < FLOATS_PER_VERTEX; k++) {
          vertexData.push(vertexData[prevStart + k])
        }
        pushVertex(pts[0], normals[0], -1.0, 0.0, 0.0, rgb, weight, opacity)
      }

      for (let i = 0; i < N; i++) {
        const prog = cumDist[i] / totalDist
        pushVertex(pts[i], normals[i], -1.0, cumDist[i], prog, rgb, weight, opacity)
        pushVertex(pts[i], normals[i], 1.0, cumDist[i], prog, rgb, weight, opacity)
      }
    }

    this._vertexCount = vertexData.length / FLOATS_PER_VERTEX
    if (this._vertexCount > 0) {
      if (!this._vertexBuffer) this._vertexBuffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertexData), gl.DYNAMIC_DRAW)
    }

    this._needsGeometryRebuild = false
  },

  _resizeCanvas() {
    if (!this._map || !this._canvas) return
    const size = this._map.getSize()
    if (size.x <= 0 || size.y <= 0) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this._dpr = dpr
    this._viewportWidth = size.x
    this._viewportHeight = size.y

    const pixelW = Math.round(size.x * dpr)
    const pixelH = Math.round(size.y * dpr)
    if (this._canvas.width !== pixelW || this._canvas.height !== pixelH) {
      this._canvas.width = pixelW
      this._canvas.height = pixelH
      this._canvas.style.width = `${size.x}px`
      this._canvas.style.height = `${size.y}px`
    }
  },

  _syncCanvasPosition() {
    if (!this._map || !this._canvas || this._isZooming) return
    const topLeft = this._map.containerPointToLayerPoint([0, 0])
    L.DomUtil.setTransform(this._canvas, topLeft, 1)
    this._zoom = this._map.getZoom()
    this._topLeftLatLng = this._map.containerPointToLatLng([0, 0])
  },

  _onMove() {
    if (this._isZooming) return
    this._syncCanvasPosition()
    this._draw()
  },

  _onResize() {
    this._isZooming = false
    this._resizeCanvas()
    this._syncCanvasPosition()
    this._draw()
  },

  _onViewReset() {
    this._isZooming = false
    this._resizeCanvas()
    this._syncCanvasPosition()
    this._draw()
  },

  _onZoomEnd() {
    this._isZooming = false
    this._resizeCanvas()
    this._syncCanvasPosition()
    this._draw()
  },

  _onAnimateZoom(e) {
    if (!this._map || !this._canvas || !this._topLeftLatLng || this._zoom == null) return
    this._isZooming = true
    const scale = this._map.getZoomScale(e.zoom, this._zoom)
    const offset = this._map._latLngToNewLayerPoint(this._topLeftLatLng, e.zoom, e.center)
    L.DomUtil.setTransform(this._canvas, offset, scale)
  },

  _startLoop() {
    this._stopLoop()
    const tick = () => {
      if (!this._map) return
      if (!this._isZooming) {
        this._draw()
      }
      this._rafId = requestAnimationFrame(tick)
    }
    this._rafId = requestAnimationFrame(tick)
  },

  _stopLoop() {
    if (this._rafId != null) {
      cancelAnimationFrame(this._rafId)
      this._rafId = null
    }
  },

  _draw() {
    const map = this._map
    if (!map || !this._canvas) return

    if (this._viewportWidth <= 0 || this._viewportHeight <= 0) {
      this._resizeCanvas()
      if (this._viewportWidth <= 0 || this._viewportHeight <= 0) return
    }

    this._syncCanvasPosition()

    if (this._gl && this._program) {
      this._drawWebGL(map)
    } else if (this._ctx2d) {
      this._draw2DFallback(map)
    }
  },

  _drawWebGL(map) {
    const gl = this._gl
    if (this._needsGeometryRebuild) {
      this._buildGeometry()
    }

    gl.viewport(0, 0, this._canvas.width, this._canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)

    if (this._vertexCount === 0 || !this._refLatLng || !this._vertexBuffer) return

    const originPt = map.latLngToContainerPoint(this._refLatLng)
    const scale = Math.pow(2.0, map.getZoom())
    const elapsed = (performance.now() - this._startTime) / 1000.0
    const liftPx = this.options.liftPx !== undefined ? Number(this.options.liftPx) : 8.5

    gl.useProgram(this._program)
    gl.uniform2f(this._uniforms.viewport, this._viewportWidth, this._viewportHeight)
    gl.uniform2f(this._uniforms.originPx, originPt.x, originPt.y)
    gl.uniform1f(this._uniforms.scale, scale)
    gl.uniform1f(this._uniforms.baseWidth, this.options.baseWidth)
    gl.uniform1f(this._uniforms.liftPx, liftPx)
    gl.uniform1f(this._uniforms.time, elapsed)
    gl.uniform1f(this._uniforms.effectMode, this._effectMode)
    gl.uniform1f(this._uniforms.globalOpacity, this._globalOpacity)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer)
    const stride = FLOATS_PER_VERTEX * Float32Array.BYTES_PER_ELEMENT

    gl.enableVertexAttribArray(this._attribs.delta)
    gl.vertexAttribPointer(this._attribs.delta, 2, gl.FLOAT, false, stride, 0)

    gl.enableVertexAttribArray(this._attribs.normal)
    gl.vertexAttribPointer(this._attribs.normal, 2, gl.FLOAT, false, stride, 2 * 4)

    gl.enableVertexAttribArray(this._attribs.side)
    gl.vertexAttribPointer(this._attribs.side, 1, gl.FLOAT, false, stride, 4 * 4)

    gl.enableVertexAttribArray(this._attribs.dist)
    gl.vertexAttribPointer(this._attribs.dist, 1, gl.FLOAT, false, stride, 5 * 4)

    gl.enableVertexAttribArray(this._attribs.progress)
    gl.vertexAttribPointer(this._attribs.progress, 1, gl.FLOAT, false, stride, 6 * 4)

    gl.enableVertexAttribArray(this._attribs.color)
    gl.vertexAttribPointer(this._attribs.color, 3, gl.FLOAT, false, stride, 7 * 4)

    gl.enableVertexAttribArray(this._attribs.weight)
    gl.vertexAttribPointer(this._attribs.weight, 1, gl.FLOAT, false, stride, 10 * 4)

    gl.enableVertexAttribArray(this._attribs.opacity)
    gl.vertexAttribPointer(this._attribs.opacity, 1, gl.FLOAT, false, stride, 11 * 4)

    // Pass 0: 地面柔和投影与对齐基准细线
    gl.uniform1f(this._uniforms.passType, 0.0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, this._vertexCount)

    // Pass 1: 2.5D 适中抬升半透流光光带
    gl.uniform1f(this._uniforms.passType, 1.0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, this._vertexCount)
  },

  _draw2DFallback(map) {
    const ctx = this._ctx2d
    const dpr = this._dpr
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this._canvas.width, this._canvas.height)
    if (!this._routes || this._routes.length === 0) return

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const elapsed = (performance.now() - this._startTime) / 1000.0
    const liftPx = this.options.liftPx !== undefined ? Number(this.options.liftPx) : 8.5

    const orderedRoutes = [
      ...this._routes.filter(r => r && !r.selected),
      ...this._routes.filter(r => r && r.selected)
    ]

    orderedRoutes.forEach((route) => {
      const coords = route && route.coords
      if (!Array.isArray(coords) || coords.length < 2) return
      const rgb = parseColorRgb(route.color)
      const r = Math.round(rgb[0] * 255)
      const g = Math.round(rgb[1] * 255)
      const b = Math.round(rgb[2] * 255)
      const weight = route.weight !== undefined ? Number(route.weight) : 1.0
      const opacity = (route.opacity !== undefined ? Number(route.opacity) : 1.0) * this._globalOpacity
      const screenPts = coords.map(c => map.latLngToContainerPoint([c[1], c[0]]))

      const traceGround = () => {
        ctx.beginPath()
        for (let i = 0; i < screenPts.length; i++) {
          if (i === 0) ctx.moveTo(screenPts[i].x, screenPts[i].y)
          else ctx.lineTo(screenPts[i].x, screenPts[i].y)
        }
      }

      const traceLifted = () => {
        const lastIdx = Math.max(1, screenPts.length - 1)
        const layerLift = liftPx * (0.62 + 0.38 * Math.min(1.15, weight))
        ctx.beginPath()
        for (let i = 0; i < screenPts.length; i++) {
          const prog = i / lastIdx
          const ramp = Math.min(1, prog / 0.04) * Math.min(1, (1 - prog) / 0.04)
          const y = screenPts[i].y - layerLift * ramp
          if (i === 0) ctx.moveTo(screenPts[i].x, y)
          else ctx.lineTo(screenPts[i].x, y)
        }
      }

      ctx.save()
      ctx.globalAlpha = opacity
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'

      // Pass 0: 地面柔和投影与对齐细线
      traceGround()
      ctx.strokeStyle = 'rgba(5, 14, 34, 0.22)'
      ctx.lineWidth = 6 * weight
      ctx.stroke()
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.34)`
      ctx.lineWidth = 1.6 * weight
      ctx.stroke()

      // Pass 1: 2.5D 轻度抬升半透光带
      traceLifted()
      ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.85)`
      ctx.shadowBlur = 10 * weight
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.56)`
      ctx.lineWidth = 5.5 * weight
      ctx.stroke()

      if (this._effectMode === 1) {
        ctx.setLineDash([22, 84])
        ctx.lineDashOffset = -(elapsed * 140) % 106
      } else if (this._effectMode === 2) {
        ctx.setLineDash([12, 16])
        ctx.lineDashOffset = -(elapsed * 66) % 28
      } else {
        ctx.setLineDash([28, 42])
        ctx.lineDashOffset = -(elapsed * 74) % 70
      }

      ctx.shadowBlur = 7
      ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)'
      ctx.lineWidth = 2.8 * weight
      ctx.stroke()
      ctx.restore()
    })
  }
})

export function createLeafletRouteShaderLayer(routes = [], options = {}) {
  return new LeafletRouteShaderLayer(routes, options)
}
