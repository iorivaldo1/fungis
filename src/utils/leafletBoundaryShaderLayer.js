import L from 'leaflet'

const VS_LEAFLET_BOUNDARY_GLOW = `
  attribute vec2 a_delta;
  attribute vec2 a_normal;
  attribute float a_side;
  attribute float a_dist;
  attribute float a_progress;

  uniform vec2 u_viewport;
  uniform vec2 u_origin_px;
  uniform float u_scale;
  uniform float u_line_width;

  varying vec2 v_uv;
  varying float v_progress;

  void main() {
    vec2 basePx = u_origin_px + a_delta * u_scale;
    vec2 finalPx = basePx + a_normal * (a_side * u_line_width * 0.5);
    vec2 clipPos = vec2(
      (finalPx.x / u_viewport.x) * 2.0 - 1.0,
      1.0 - (finalPx.y / u_viewport.y) * 2.0
    );
    gl_Position = vec4(clipPos, 0.0, 1.0);
    v_uv = vec2(a_dist, a_side);
    v_progress = a_progress;
  }
`

const FS_LEAFLET_BOUNDARY_GLOW = `
  precision highp float;

  varying vec2 v_uv;
  varying float v_progress;

  uniform float u_time;
  uniform float u_scale;
  uniform float u_speed;
  uniform vec3 u_halo_color;
  uniform vec3 u_core_color;

  void main() {
    float absSide = abs(v_uv.y);
    float edgeMask = 1.0 - smoothstep(0.62, 1.0, absSide);
    if (edgeMask <= 0.002) discard;

    // 1. 多层光学霓虹衰减（外层宽辉光 + 高对比霓虹管 + 锐利亮芯）
    float outerGlow = exp(-absSide * 3.6) * edgeMask;
    float tube = 1.0 - smoothstep(0.08, 0.34, absSide);
    float core = 1.0 - smoothstep(0.0, 0.14, absSide);

    // 2. 整体呼吸脉冲
    float breathe = 0.85 + 0.15 * sin(u_time * 2.6);

    // 3. 沿边界周长的像素级流动能量波纹
    float pixelDist = v_uv.x * u_scale;
    float wave = 0.5 + 0.5 * sin((pixelDist - u_time * u_speed) * 0.085);
    float energyPulse = smoothstep(0.35, 0.98, wave);

    // 4. 双道环绕边界高速流光（含平滑头部光晕与长拖尾）
    float head1 = fract(u_time * 0.11);
    float trail1 = fract(head1 - v_progress);
    float front1 = min(trail1, 1.0 - trail1);
    float streamer1 = max(
      exp(-front1 * 45.0),
      exp(-trail1 * 11.0) * smoothstep(1.0, 0.96, trail1)
    );

    float head2 = fract(u_time * 0.11 + 0.5);
    float trail2 = fract(head2 - v_progress);
    float front2 = min(trail2, 1.0 - trail2);
    float streamer2 = max(
      exp(-front2 * 45.0),
      exp(-trail2 * 11.0) * smoothstep(1.0, 0.96, trail2)
    );

    float streamer = clamp(max(streamer1, streamer2), 0.0, 1.0);

    // 5. 高对比色彩合成（兼顾深色大屏与浅色天地图底图）
    vec3 whiteCyan = vec3(0.90, 0.99, 1.0);
    vec3 col = u_halo_color * outerGlow * (0.78 + 0.22 * breathe);
    col = mix(col, u_core_color, clamp(tube * 0.92 + energyPulse * outerGlow * 0.45, 0.0, 1.0));
    col = mix(col, whiteCyan, clamp(core * 0.78 + streamer * (tube * 0.95 + outerGlow * 0.48), 0.0, 1.0));

    float alpha = clamp(
      outerGlow * (0.64 * breathe + 0.24 * energyPulse) +
      tube * 0.90 +
      streamer * edgeMask * 0.52,
      0.0,
      1.0
    );

    gl_FragColor = vec4(col * alpha, alpha);
  }
`

export function extractRingsFromGeoJson(geojson) {
  const rings = []

  const pushRing = (coords, forceClosed = true) => {
    if (!Array.isArray(coords) || coords.length < 2) return
    const cleaned = []
    for (let i = 0; i < coords.length; i++) {
      const c = coords[i]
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
    if (cleaned.length < 2) return
    const first = cleaned[0]
    const last = cleaned[cleaned.length - 1]
    const isClosed = forceClosed || (Math.abs(first[0] - last[0]) < 1e-7 && Math.abs(first[1] - last[1]) < 1e-7)
    if (isClosed && (Math.abs(first[0] - last[0]) > 1e-7 || Math.abs(first[1] - last[1]) > 1e-7)) {
      cleaned.push([first[0], first[1]])
    }
    if (cleaned.length >= 2) {
      rings.push({ coords: cleaned, closed: isClosed })
    }
  }

  const walkGeometry = (geom) => {
    if (!geom) return
    switch (geom.type) {
      case 'Polygon':
        if (Array.isArray(geom.coordinates)) {
          geom.coordinates.forEach(ring => pushRing(ring, true))
        }
        break
      case 'MultiPolygon':
        if (Array.isArray(geom.coordinates)) {
          geom.coordinates.forEach(poly => {
            if (Array.isArray(poly)) poly.forEach(ring => pushRing(ring, true))
          })
        }
        break
      case 'LineString':
        pushRing(geom.coordinates, false)
        break
      case 'MultiLineString':
        if (Array.isArray(geom.coordinates)) {
          geom.coordinates.forEach(line => pushRing(line, false))
        }
        break
      case 'GeometryCollection':
        if (Array.isArray(geom.geometries)) {
          geom.geometries.forEach(walkGeometry)
        }
        break
      case 'Feature':
        walkGeometry(geom.geometry)
        break
      case 'FeatureCollection':
        if (Array.isArray(geom.features)) {
          geom.features.forEach(walkGeometry)
        }
        break
    }
  }

  walkGeometry(geojson)
  return rings
}

const LeafletBoundaryShaderLayer = L.Layer.extend({
  options: {
    pane: 'boundaryShaderPane',
    lineWidth: 20.0,
    speed: 68.0,
    haloColor: [0.02, 0.52, 1.0],
    coreColor: [0.22, 0.88, 1.0]
  },

  initialize(geojson, options = {}) {
    L.setOptions(this, options)
    this._geojson = geojson || null
    this._rings = this._geojson ? extractRingsFromGeoJson(this._geojson) : []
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

  setGeoJson(geojson) {
    this._geojson = geojson || null
    this._rings = this._geojson ? extractRingsFromGeoJson(this._geojson) : []
    this._needsGeometryRebuild = true
    if (this._map) {
      this._draw()
    }
  },

  onAdd(map) {
    this._map = map
    this._ensurePane(map)

    const canvas = L.DomUtil.create('canvas', 'leaflet-layer leaflet-zoom-animated leaflet-boundary-shader-canvas')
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
    const paneName = this.options.pane || 'boundaryShaderPane'
    let pane = map.getPane(paneName)
    if (!pane) {
      pane = map.createPane(paneName)
      pane.style.zIndex = '430'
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
        console.error('[LeafletBoundaryShaderLayer] Shader error:', gl.getShaderInfoLog(shader))
        gl.deleteShader(shader)
        return null
      }
      return shader
    }

    const vs = compileShader(gl.VERTEX_SHADER, VS_LEAFLET_BOUNDARY_GLOW)
    const fs = compileShader(gl.FRAGMENT_SHADER, FS_LEAFLET_BOUNDARY_GLOW)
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
      console.error('[LeafletBoundaryShaderLayer] Program link error:', gl.getProgramInfoLog(program))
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
      progress: gl.getAttribLocation(program, 'a_progress')
    }
    this._uniforms = {
      viewport: gl.getUniformLocation(program, 'u_viewport'),
      originPx: gl.getUniformLocation(program, 'u_origin_px'),
      scale: gl.getUniformLocation(program, 'u_scale'),
      lineWidth: gl.getUniformLocation(program, 'u_line_width'),
      time: gl.getUniformLocation(program, 'u_time'),
      speed: gl.getUniformLocation(program, 'u_speed'),
      haloColor: gl.getUniformLocation(program, 'u_halo_color'),
      coreColor: gl.getUniformLocation(program, 'u_core_color')
    }
  },

  _buildGeometry() {
    const map = this._map
    const gl = this._gl
    if (!map || !gl) return

    if (!this._rings || this._rings.length === 0) {
      this._vertexCount = 0
      this._refLatLng = null
      this._needsGeometryRebuild = false
      return
    }

    let firstCoord = null
    for (let i = 0; i < this._rings.length; i++) {
      if (this._rings[i].coords && this._rings[i].coords.length >= 2) {
        firstCoord = this._rings[i].coords[0]
        break
      }
    }
    if (!firstCoord) {
      this._vertexCount = 0
      this._refLatLng = null
      this._needsGeometryRebuild = false
      return
    }

    // 64 位精度锚点：以 zoom=0 的世界像素坐标作差分，消除高缩放级别下的 Float32 抖动
    this._refLatLng = L.latLng(firstCoord[1], firstCoord[0])
    const refPt0 = map.project(this._refLatLng, 0)

    const vertexData = []
    const pushVertex = (p, n, side, dist, prog) => {
      vertexData.push(p.x, p.y, n.x, n.y, side, dist, prog)
    }

    for (let rIdx = 0; rIdx < this._rings.length; rIdx++) {
      const ring = this._rings[rIdx]
      const pts = ring.coords.map(c => {
        const pt0 = map.project(L.latLng(c[1], c[0]), 0)
        return { x: pt0.x - refPt0.x, y: pt0.y - refPt0.y }
      })
      const N = pts.length
      if (N < 2) continue

      const cumDist = new Float32Array(N)
      let totalDist = 0
      for (let i = 1; i < N; i++) {
        totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
        cumDist[i] = totalDist
      }
      if (totalDist <= 0) continue

      const segNormal = (a, b) => {
        const dx = b.x - a.x
        const dy = b.y - a.y
        const len = Math.hypot(dx, dy) || 1.0
        return { x: -dy / len, y: dx / len }
      }

      const isClosedLoop = ring.closed && N >= 4
      const normals = new Array(N)

      for (let i = 0; i < N; i++) {
        let n1
        let n2
        if (i === 0) {
          if (isClosedLoop) {
            n1 = segNormal(pts[N - 2], pts[0])
            n2 = segNormal(pts[0], pts[1])
          } else {
            normals[i] = segNormal(pts[0], pts[1])
            continue
          }
        } else if (i === N - 1) {
          if (isClosedLoop) {
            normals[i] = normals[0]
            continue
          } else {
            normals[i] = segNormal(pts[N - 2], pts[N - 1])
            continue
          }
        } else {
          n1 = segNormal(pts[i - 1], pts[i])
          n2 = segNormal(pts[i], pts[i + 1])
        }

        const sumX = n1.x + n2.x
        const sumY = n1.y + n2.y
        const sumLen = Math.hypot(sumX, sumY)
        if (sumLen < 0.001) {
          normals[i] = n1
        } else {
          const nx = sumX / sumLen
          const ny = sumY / sumLen
          const cosA = nx * n1.x + ny * n1.y
          const miter = (cosA > 0.25) ? Math.min(1.0 / cosA, 2.2) : 1.6
          normals[i] = { x: nx * miter, y: ny * miter }
        }
      }

      if (vertexData.length > 0) {
        const prevStride = vertexData.length - 7
        for (let k = 0; k < 7; k++) vertexData.push(vertexData[prevStride + k])
        pushVertex(pts[0], normals[0], -1.0, cumDist[0], 0.0)
      }

      for (let i = 0; i < N; i++) {
        const prog = cumDist[i] / totalDist
        pushVertex(pts[i], normals[i], -1.0, cumDist[i], prog)
        pushVertex(pts[i], normals[i], 1.0, cumDist[i], prog)
      }
    }

    this._vertexCount = vertexData.length / 7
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

    gl.useProgram(this._program)
    gl.uniform2f(this._uniforms.viewport, this._viewportWidth, this._viewportHeight)
    gl.uniform2f(this._uniforms.originPx, originPt.x, originPt.y)
    gl.uniform1f(this._uniforms.scale, scale)
    gl.uniform1f(this._uniforms.lineWidth, this.options.lineWidth)
    gl.uniform1f(this._uniforms.time, elapsed)
    gl.uniform1f(this._uniforms.speed, this.options.speed)
    gl.uniform3fv(this._uniforms.haloColor, this.options.haloColor)
    gl.uniform3fv(this._uniforms.coreColor, this.options.coreColor)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    gl.bindBuffer(gl.ARRAY_BUFFER, this._vertexBuffer)
    const stride = 7 * Float32Array.BYTES_PER_ELEMENT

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

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, this._vertexCount)
  },

  _draw2DFallback(map) {
    const ctx = this._ctx2d
    const dpr = this._dpr
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this._canvas.width, this._canvas.height)
    if (!this._rings || this._rings.length === 0) return

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const elapsed = (performance.now() - this._startTime) / 1000.0
    const breathe = 0.72 + 0.28 * Math.sin(elapsed * 2.6)

    const tracePath = () => {
      ctx.beginPath()
      for (let r = 0; r < this._rings.length; r++) {
        const coords = this._rings[r].coords
        for (let i = 0; i < coords.length; i++) {
          const pt = map.latLngToContainerPoint([coords[i][1], coords[i][0]])
          if (i === 0) ctx.moveTo(pt.x, pt.y)
          else ctx.lineTo(pt.x, pt.y)
        }
        if (this._rings[r].closed) ctx.closePath()
      }
    }

    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    tracePath()
    ctx.shadowColor = 'rgba(56, 189, 248, 0.95)'
    ctx.shadowBlur = 16 * breathe
    ctx.strokeStyle = `rgba(6, 132, 255, ${(0.55 * breathe).toFixed(3)})`
    ctx.lineWidth = 7
    ctx.stroke()

    ctx.shadowBlur = 8
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)'
    ctx.lineWidth = 2.6
    ctx.stroke()

    ctx.setLineDash([28, 72])
    ctx.lineDashOffset = -(elapsed * 68) % 100
    ctx.shadowBlur = 10
    ctx.strokeStyle = 'rgba(224, 249, 255, 0.95)'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.restore()
  }
})

export function createLeafletBoundaryShaderLayer(geojson, options = {}) {
  return new LeafletBoundaryShaderLayer(geojson, options)
}
