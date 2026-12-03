// ==================== Shader 1 (保留备用) ====================
const vs1 = `#version 300 es
    in vec2 a_pos;
    in float a_progress;
    in float a_side;

    uniform mat4 u_matrix;
    out vec2 v_uv;

    void main() {
        v_uv = vec2(a_progress * 18.0, a_side);
        gl_Position = u_matrix * vec4(a_pos, 0.0, 1.0);
    }
`;

const fs1 = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    uniform float u_time;
    out vec4 fragColor;

    #define S(a, b, t) smoothstep(a, b, t)
    #define NUM_LAYERS 2.0

    float N21(vec2 p) {
        vec3 a = fract(vec3(p.xyx) * vec3(213.897, 653.453, 253.098));
        a += dot(a, a.yzx + 79.76);
        return fract((a.x + a.y) * a.z);
    }

    vec2 GetPos(vec2 id, vec2 offs, float t) {
        float n = N21(id + offs);
        float n1 = fract(n * 10.0);
        float n2 = fract(n * 100.0);
        float a = t + n;
        return offs + vec2(sin(a * n1), cos(a * n2)) * 0.4;
    }

    float df_line(in vec2 a, in vec2 b, in vec2 p) {
        vec2 pa = p - a, ba = b - a;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        return length(pa - ba * h);
    }

    float line(vec2 a, vec2 b, vec2 uv) {
        float r1 = 0.04;
        float r2 = 0.01;
        float d = df_line(a, b, uv);
        float d2 = length(a - b);
        float fade = S(1.5, 0.5, d2);
        fade += S(0.05, 0.02, abs(d2 - 0.75));
        return S(r1, r2, d) * fade;
    }

    float NetLayer(vec2 st, float n, float t) {
        vec2 id = floor(st) + n;
        st = fract(st) - 0.5;

        vec2 p[9];
        int i = 0;
        for (float y = -1.0; y <= 1.0; y++) {
            for (float x = -1.0; x <= 1.0; x++) {
                p[i++] = GetPos(id, vec2(x, y), t);
            }
        }

        float m = 0.0;
        float sparkle = 0.0;

        for (int j = 0; j < 9; j++) {
            m += line(p[4], p[j], st);

            float d = length(st - p[j]);
            float s = (0.006 / (d * d + 0.001));
            s *= S(1.0, 0.7, d);

            float pulse = sin((fract(p[j].x) + fract(p[j].y) + t) * 5.0) * 0.4 + 0.6;
            pulse = pow(pulse, 16.0);
            s *= pulse;
            sparkle += s;
        }

        m += line(p[1], p[3], st);
        m += line(p[1], p[5], st);
        m += line(p[7], p[5], st);
        m += line(p[7], p[3], st);

        float sPhase = (sin(t + n) + sin(t * 0.1)) * 0.25 + 0.5;
        m += sparkle * sPhase;

        return m;
    }

    void main() {
        vec2 uv = v_uv;
        float t = u_time * 0.001;
        uv.x -= t * 1.6;

        float m = 0.0;

        for (float i = 0.0; i < 1.0; i += 1.0 / NUM_LAYERS) {
            float z = fract(t * 0.2 + i);
            float size = mix(3.2, 1.2, z);
            float fade = S(0.0, 0.3, z) * S(1.0, 0.7, z);
            m += fade * NetLayer(uv * size, i, u_time);
        }

        vec3 baseCol = vec3(sin(t * 0.5), cos(t * 0.4), -sin(t * 0.24)) * 0.4 + 0.6;
        vec3 col = baseCol * m;
        col += vec3(0.85, 0.95, 1.0) * pow(m * 0.5, 2.0);

        float edgeFade = 1.0 - smoothstep(0.45, 1.0, abs(v_uv.y));
        float prog = v_uv.x / 18.0;
        float endFade = smoothstep(0.0, 0.05, prog) * smoothstep(1.0, 0.95, prog);

        float totalFade = edgeFade * endFade;
        float alpha = clamp(m * totalFade * 1.8, 0.0, 1.0);

        fragColor = vec4(col * totalFade, alpha);
    }
`;

// ==================== Shader 2 (四边形面片分形等离子光效) ====================
// 顶点着色器：映射墨卡托坐标并输出面片归一化坐标 [-1.0, 1.0]
const vs2 = `#version 300 es
    in vec2 a_pos;  // 墨卡托平面坐标 (x, y)
    in vec2 a_uv;   // 矩形面局部纹理坐标 [0.0, 1.0]

    uniform mat4 u_matrix;
    out vec2 v_local_uv;

    void main() {
        // 映射为以中心为原点的 [-1.0, 1.0] 坐标系
        v_local_uv = a_uv * 2.0 - 1.0;
        gl_Position = u_matrix * vec4(a_pos, 0.0, 1.0);
    }
`;

// 片元着色器：在面片范围内计算等离子发光与边缘羽化
const fs2 = `#version 300 es
precision highp float;

in vec2 v_local_uv;
uniform float u_time;
uniform float u_aspect;
out vec4 fragColor;

void main() {
    // 1. 严格对齐原版坐标系映射
    // 原版：k = u = .2 * (2.0 * coord - res) / res.y
    vec2 u = 0.2 * vec2(v_local_uv.x * u_aspect, v_local_uv.y);
    vec2 k = u;
    vec2 w = vec2(0.0);
    vec2 v = vec2(0.0); // 循环第一轮会被赋值覆盖

    // 原版初始化
    vec4 o = vec4(1.0, 2.0, 3.0, 0.0);
    float a = 0.5;
    float t = u_time * 0.5;

    // 2. 1:1 完整保留原版 18 次迭代循环与精确数学公式
    for (float i = 0.0; ++i < 19.0; ) {
        // 原版核心累加 (未阉割分母，保持原作者高频光效)
        o += (1.0 + cos(vec4(0.0, 1.0, 3.0, 0.0) + t)) 
           / (length((1.0 + i * dot(v, v)) * sin(w * 3.0 - 9.0 * u.yx + t)) + 0.0001);

        v = cos(++t - 7.0 * u * pow(a += 0.03, i)) - 5.0 * u;

        // 原版旋转矩阵
        u *= mat2(cos(i + t * 0.02 - vec4(0.0, 11.0, 33.0, 0.0)));

        // 原版非线性扰动
        u += 0.005 * tanh(40.0 * dot(u, u) * cos(1e2 * u.yx + t))
           + 0.2 * a * u
           + 0.003 * cos(t + 4.0 * exp(-0.01 * dot(o, o)));

        // 原版 w 映射
        w = u / (1.0 - 2.0 * dot(u, u) + 0.0001);
    }

    // 3. 原版色调映射与对比度
    o = pow(1.0 - sqrt(exp(-o * o * o / 2e2)), vec4(0.3)) - dot(k -= u, k) / 250.0;

    vec3 col = clamp(o.rgb, 0.0, 1.0);

    // 4. 面片四周边框羽化淡出 (防止矩形出现硬切边界)
    float edge = smoothstep(1.0, 0.85, abs(v_local_uv.x)) * smoothstep(1.0, 0.85, abs(v_local_uv.y));

    // 5. 黑色背景剔除 (把 Shader 里的纯黑背景变为透明，亮光部分完全显色)
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float alpha = smoothstep(0.05, 0.35, luma) * edge;

    // 修正输出：正常透明度混合
    fragColor = vec4(col, alpha);
}
`;

// ==================== 沿 Polyline 运动的闪耀光球 Shader ====================

// 顶点着色器：计算折线局部带状网格与 UV 坐标
const vs_orb = `#version 300 es
    in vec2 a_pos;        // 墨卡托平面坐标 (x, y)
    in float a_progress;  // 沿折线的归一化进度 [0.0, 1.0]
    in float a_side;      // 侧向相对位置 [-1.0, 1.0]

    uniform mat4 u_matrix;
    out vec2 v_uv;

    void main() {
        // x: 折线绝对进度 (0.0 到 1.0)
        // y: 垂直于行进方向的横向偏移 [-1.0, 1.0]
        v_uv = vec2(a_progress, a_side);
        gl_Position = u_matrix * vec4(a_pos, 0.0, 1.0);
    }
`;

// 片元着色器：计算光球运动、冲击包络脉冲与彗星光晕
const fs_orb = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    uniform float u_time;
    uniform float u_line_length; // 折线纵横长宽比（用于修正圆形光斑不被拉伸）
    out vec4 fragColor;

    // ACES 色调映射曲线（防过曝，保持高亮区域自然过渡）
    vec3 aces(vec3 x) {
        const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
        // 1. 光球沿折线循环推进 (3.5 秒跑完全程)
        float speed = 0.28;
        float orbPos = fract(u_time * speed);

        // 2. 引入冲击包络（Punch Envelope: 22ms 急速冲程 + 指数衰减脉冲）
        // 每 0.6 秒爆发一次能量放电
        float pulseCycle = mod(u_time, 0.6);
        float attack = smoothstep(0.0, 0.022, pulseCycle);
        float envelope = attack * exp(-max(pulseCycle - 0.022, 0.0) / 0.13);

        // 3. 计算当前片元与光球中心的真实相对距离 (修正折线长宽比)
        float dx = (v_uv.x - orbPos) * u_line_length;
        float dy = v_uv.y; // 侧向 [-1.0, 1.0]
        float dist = length(vec2(dx, dy));

        // 4. 闪耀光球核心计算 (Core & Scale Pop)
        float orbRadius = 0.22 + envelope * 0.15; // 爆发瞬间尺寸弹跳
        float core = smoothstep(orbRadius, 0.0, dist);
        core = pow(core, 2.0);

        // 5. 彗星拖尾效果 (Comet Tail)
        // 仅在光球后方 (dx < 0.0) 产生平滑长尾
        float tail = 0.0;
        if (dx < 0.0) {
            float tailLen = 3.5 + envelope * 1.5; // 爆发时尾迹变长
            float tailFalloff = exp(dx / tailLen);
            float lateralFalloff = smoothstep(1.0, 0.0, abs(dy));
            tail = tailFalloff * pow(lateralFalloff, 3.0) * 0.9;
        }

        // 6. 宽域多层光学辉光 (Multi-scale Bloom)
        float glowInner = exp(-dist / (0.35 + envelope * 0.25));
        float glowOuter = exp(-dist / (1.2 + envelope * 0.5)) * 0.45;

        // 7. 色彩调配与高动态范围 (HDR) 能量叠加
        // 核心青白光，边缘淡蓝，爆发时泛金白色电光
        vec3 colCore = vec3(1.0, 1.0, 1.0);
        vec3 colCyan = vec3(0.15, 0.75, 1.0);
        vec3 colGlow = vec3(0.05, 0.45, 0.95);
        vec3 colPulse = vec3(1.0, 0.85, 0.45); // 能量爆发点缀色

        vec3 hdr = vec3(0.0);
        hdr += colCore * core * (3.0 + envelope * 6.0);         // 极亮实心白芯
        hdr += colCyan * (glowInner + tail) * (2.0 + envelope * 3.0); // 中层能量弧与流线尾
        hdr += colGlow * glowOuter * 1.5;                       // 外围漫反射光晕
        hdr += colPulse * envelope * core * 4.0;                // 瞬态放电高光

        // 8. 折线侧边缘平滑羽化消隐 (避免矩形面片切角生硬)
        float edgeFade = smoothstep(1.0, 0.4, abs(v_uv.y));
        hdr *= edgeFade;

        // 9. 压缩动态范围与透明度输出
        vec3 finalCol = aces(hdr);
        float alpha = clamp(length(finalCol) * 1.2 * edgeFade, 0.0, 1.0);

        // 预乘 Alpha 输出（搭配加法/滤色混合）
        fragColor = vec4(finalCol * alpha, alpha);
    }
`;

// ==================== Shader 5 (滚动的发光虚线着色器) ====================
const vs5 = `#version 300 es
    in vec2 a_pos;        // 墨卡托平面基准坐标 (x, y)
    in vec2 a_normal;     // 顶点法线单位向量 (nx, ny)
    in float a_side;      // 侧向偏移方向 [-1.0, 1.0]
    in float a_dist;      // 沿折线累积墨卡托距离
    in vec4 a_color;      // 线段颜色 RGBA

    uniform mat4 u_matrix;
    uniform float u_pixel_size; // 1 像素对应的墨卡托单位: 1.0 / (512.0 * 2^zoom)
    uniform float u_line_width; // 虚线宽度 (像素)

    out vec2 v_uv;        // x: 累积距离, y: 侧向 [-1.0, 1.0]
    out vec4 v_color;

    void main() {
        // 根据地图缩放级别的物理像素大小，沿垂直法线挤出半线宽
        vec2 offset = a_normal * (a_side * u_line_width * 0.5 * u_pixel_size);
        vec2 pos = a_pos + offset;
        gl_Position = u_matrix * vec4(pos, 0.0, 1.0);

        v_uv = vec2(a_dist, a_side);
        v_color = a_color;
    }
`;

const fs5 = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    in vec4 v_color;

    uniform float u_time;        // 运行时间 (秒)
    uniform float u_zoom_scale;  // 墨卡托到屏幕像素的换算因子: 512.0 * 2^zoom
    uniform float u_dash_length; // 虚线单元像素周期 (如 22.0)
    uniform float u_dash_ratio;  // 实线段占比 (如 0.6)
    uniform float u_speed;       // 滚动行进速度 (像素/秒, 如 38.0)

    out vec4 fragColor;

    void main() {
        // 1. 将累加墨卡托距离换算为绝对屏幕像素距离
        float pixelDist = v_uv.x * u_zoom_scale;

        // 2. 随时间流动的虚线位移（从起点向终点流动）
        float flow = pixelDist - u_time * u_speed;

        // 3. 计算虚线周期中的归一化位置 [0.0, 1.0)
        float pattern = fract(flow / u_dash_length);

        // 4. 虚线头尾平滑抗锯齿过渡 (消除硬切边缘)
        float feather = 0.08;
        float dash = smoothstep(0.0, feather, pattern) * (1.0 - smoothstep(u_dash_ratio, u_dash_ratio + feather, pattern));

        // 5. 侧向平滑抗锯齿
        float sideFade = 1.0 - smoothstep(0.65, 1.0, abs(v_uv.y));

        // 6. 核心高光能量光芯 (暗黑科技发光质感)
        float core = 1.0 - smoothstep(0.0, 0.45, abs(v_uv.y));
        vec3 glowColor = mix(v_color.rgb, vec3(1.0), core * 0.45);

        // 7. 预乘透明度合成输出
        float alpha = v_color.a * dash * sideFade;
        if (alpha < 0.01) {
            discard;
        }

        fragColor = vec4(glowColor * alpha, alpha);
    }
`;

/**
 * 接收 vs 和 fs 的滚动虚线 CustomLayer 类
 */
class RollingDashLineLayer {
    constructor(options = {}) {
        this.id = options.id || 'rolling-dash-layer';
        this.type = 'custom';
        this.renderingMode = '2d';
        this.vs = options.vs || vs5;
        this.fs = options.fs || fs5;
        this.width = options.width || 4.5;
        this.dashLength = options.dashLength || 22.0;
        this.dashRatio = options.dashRatio || 0.6;
        this.speed = options.speed !== undefined ? options.speed : 38.0;

        // 存储线段: [{ coords: [[lng, lat], ...], color: [r, g, b, a] | '#10b981' }]
        this.lines = options.lines || [];

        this.map = null;
        this.gl = null;
        this.program = null;
        this.vertexBuffer = null;
        this.indexBuffer = null;
        this.indexCount = 0;
        this.needsUpdate = true;
        this.startTime = performance.now();
    }

    parseColor(input) {
        if (Array.isArray(input)) {
            if (input.length === 3) return [input[0], input[1], input[2], 1.0];
            if (input.length >= 4) return [input[0], input[1], input[2], input[3]];
        }
        if (typeof input === 'string') {
            const str = input.trim();
            if (str.startsWith('#')) {
                let hex = str.slice(1);
                if (hex.length === 3) hex = hex.split('').map(c => c + c).join('') + 'ff';
                if (hex.length === 6) hex = hex + 'ff';
                if (hex.length === 8) {
                    const r = parseInt(hex.slice(0, 2), 16) / 255.0;
                    const g = parseInt(hex.slice(2, 4), 16) / 255.0;
                    const b = parseInt(hex.slice(4, 6), 16) / 255.0;
                    const a = parseInt(hex.slice(6, 8), 16) / 255.0;
                    return [r, g, b, a];
                }
            } else if (str.startsWith('rgb')) {
                const match = str.match(/\(([^)]+)\)/);
                if (match) {
                    const parts = match[1].split(',').map(s => parseFloat(s.trim()));
                    const r = (parts[0] || 0) / 255.0;
                    const g = (parts[1] || 0) / 255.0;
                    const b = (parts[2] || 0) / 255.0;
                    const a = parts.length > 3 ? parts[3] : 1.0;
                    return [r, g, b, a];
                }
            }
        }
        return [0.22, 0.74, 0.97, 1.0]; // 默认青蓝色
    }

    setLines(lines) {
        this.lines = Array.isArray(lines) ? lines : [];
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    clear() {
        this.setLines([]);
    }

    buildBuffers(gl) {
        if (!gl) return;
        const vertexData = [];
        const indexData = [];
        let vertexOffset = 0;

        for (const line of this.lines) {
            const coords = line.coords;
            if (!coords || coords.length < 2) continue;
            const color = this.parseColor(line.color);

            // 转为墨卡托坐标
            const mercators = coords.map(c => maplibregl.MercatorCoordinate.fromLngLat(c));

            let accumDist = 0;
            for (let i = 0; i < mercators.length - 1; i++) {
                const p0 = mercators[i];
                const p1 = mercators[i + 1];

                const dx = p1.x - p0.x;
                const dy = p1.y - p0.y;
                const segLen = Math.hypot(dx, dy);
                if (segLen === 0) continue;

                // 单位法向量 (垂直于行进方向)
                const nx = -dy / segLen;
                const ny = dx / segLen;

                const d0 = accumDist;
                const d1 = accumDist + segLen;
                accumDist = d1;

                // 4 个顶点: [pos.x, pos.y, nx, ny, side, dist, r, g, b, a]
                // 0: P0 左侧
                vertexData.push(p0.x, p0.y, nx, ny, -1.0, d0, color[0], color[1], color[2], color[3]);
                // 1: P0 右侧
                vertexData.push(p0.x, p0.y, nx, ny, 1.0, d0, color[0], color[1], color[2], color[3]);
                // 2: P1 左侧
                vertexData.push(p1.x, p1.y, nx, ny, -1.0, d1, color[0], color[1], color[2], color[3]);
                // 3: P1 右侧
                vertexData.push(p1.x, p1.y, nx, ny, 1.0, d1, color[0], color[1], color[2], color[3]);

                // 两个三角形构成一个线段面片
                indexData.push(
                    vertexOffset, vertexOffset + 1, vertexOffset + 2,
                    vertexOffset + 2, vertexOffset + 1, vertexOffset + 3
                );
                vertexOffset += 4;
            }
        }

        this.indexCount = indexData.length;

        if (!this.vertexBuffer) this.vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertexData), gl.DYNAMIC_DRAW);

        if (!this.indexBuffer) this.indexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indexData), gl.DYNAMIC_DRAW);
    }

    onAdd(map, gl) {
        this.map = map;
        this.gl = gl;

        // 编译 VS
        const vsShader = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vsShader, this.vs);
        gl.compileShader(vsShader);
        if (!gl.getShaderParameter(vsShader, gl.COMPILE_STATUS)) {
            console.error('RollingDashLineLayer VS Error:', gl.getShaderInfoLog(vsShader));
        }

        // 编译 FS
        const fsShader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fsShader, this.fs);
        gl.compileShader(fsShader);
        if (!gl.getShaderParameter(fsShader, gl.COMPILE_STATUS)) {
            console.error('RollingDashLineLayer FS Error:', gl.getShaderInfoLog(fsShader));
        }

        this.program = gl.createProgram();
        gl.attachShader(this.program, vsShader);
        gl.attachShader(this.program, fsShader);
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('RollingDashLineLayer Link Error:', gl.getProgramInfoLog(this.program));
        }

        this.aPos = gl.getAttribLocation(this.program, 'a_pos');
        this.aNormal = gl.getAttribLocation(this.program, 'a_normal');
        this.aSide = gl.getAttribLocation(this.program, 'a_side');
        this.aDist = gl.getAttribLocation(this.program, 'a_dist');
        this.aColor = gl.getAttribLocation(this.program, 'a_color');

        this.uMatrix = gl.getUniformLocation(this.program, 'u_matrix');
        this.uPixelSize = gl.getUniformLocation(this.program, 'u_pixel_size');
        this.uZoomScale = gl.getUniformLocation(this.program, 'u_zoom_scale');
        this.uLineWidth = gl.getUniformLocation(this.program, 'u_line_width');
        this.uDashLength = gl.getUniformLocation(this.program, 'u_dash_length');
        this.uDashRatio = gl.getUniformLocation(this.program, 'u_dash_ratio');
        this.uSpeed = gl.getUniformLocation(this.program, 'u_speed');
        this.uTime = gl.getUniformLocation(this.program, 'u_time');

        this.buildBuffers(gl);
    }

    render(gl, matrix) {
        if (!this.program) return;
        if (this.map && this.map.getLayoutProperty && this.map.getLayoutProperty(this.id, 'visibility') === 'none') {
            return;
        }

        if (this.needsUpdate) {
            this.buildBuffers(gl);
            this.needsUpdate = false;
        }

        if (this.indexCount === 0) return;

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uMatrix, false, matrix);

        const zoom = this.map.getZoom();
        const zoomPow = Math.pow(2.0, zoom);
        const pixelSize = 1.0 / (512.0 * zoomPow);
        const zoomScale = 512.0 * zoomPow;

        gl.uniform1f(this.uPixelSize, pixelSize);
        gl.uniform1f(this.uZoomScale, zoomScale);
        gl.uniform1f(this.uLineWidth, this.width);
        gl.uniform1f(this.uDashLength, this.dashLength);
        gl.uniform1f(this.uDashRatio, this.dashRatio);
        gl.uniform1f(this.uSpeed, this.speed);

        const elapsed = (performance.now() - this.startTime) / 1000.0;
        gl.uniform1f(this.uTime, elapsed);

        // 启用加法/高光透明混合
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        const stride = 10 * Float32Array.BYTES_PER_ELEMENT;

        gl.enableVertexAttribArray(this.aPos);
        gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);

        gl.enableVertexAttribArray(this.aNormal);
        gl.vertexAttribPointer(this.aNormal, 2, gl.FLOAT, false, stride, 2 * 4);

        gl.enableVertexAttribArray(this.aSide);
        gl.vertexAttribPointer(this.aSide, 1, gl.FLOAT, false, stride, 4 * 4);

        gl.enableVertexAttribArray(this.aDist);
        gl.vertexAttribPointer(this.aDist, 1, gl.FLOAT, false, stride, 5 * 4);

        gl.enableVertexAttribArray(this.aColor);
        gl.vertexAttribPointer(this.aColor, 4, gl.FLOAT, false, stride, 6 * 4);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);

        // 持续触发重绘以平滑流动
        this.map.triggerRepaint();
    }

    onRemove(map, gl) {
        if (this.program) gl.deleteProgram(this.program);
        if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
        if (this.indexBuffer) gl.deleteBuffer(this.indexBuffer);
        this.program = null;
        this.vertexBuffer = null;
        this.indexBuffer = null;
    }
}

// ==================== 导航当前段发光动画路径着色器 (Nav Line Shader) ====================
const vs_nav_line = `#version 300 es
    in vec2 a_pos;        // 墨卡托平面基准坐标 (x, y)
    in vec2 a_normal;     // 顶点法线单位向量 (nx, ny)
    in float a_side;      // 侧向偏移方向 [-1.0, 1.0]
    in float a_dist;      // 沿折线累积墨卡托距离
    in float a_progress;  // 沿整段路径进度 [0.0, 1.0]

    uniform mat4 u_matrix;
    uniform float u_pixel_size;    // 1 像素对应的墨卡托单位: 1.0 / (512.0 * 2^zoom)
    uniform float u_line_width;    // 像素线宽
    uniform float u_elevation_px;  // 导航高亮段 Z 轴悬浮等效像素高度

    out vec2 v_uv;        // x: 累积距离, y: 侧向 [-1.0, 1.0]
    out float v_progress;

    void main() {
        // 沿法线挤出半线宽，并略高于悬浮规划路径避免深度穿插
        vec2 offset = a_normal * (a_side * u_line_width * 0.5 * u_pixel_size);
        vec2 pos = a_pos + offset;
        float zMerc = u_elevation_px * u_pixel_size;
        gl_Position = u_matrix * vec4(pos, zMerc, 1.0);

        v_uv = vec2(a_dist, a_side);
        v_progress = a_progress;
    }
`;

const fs_nav_line = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    in float v_progress;

    uniform float u_time;
    uniform float u_zoom_scale;  // 512.0 * 2^zoom
    uniform float u_speed;       // 像素/秒 (如 52.0)
    uniform vec4 u_base_color;   // 基础色 RGBA (如琥珀金橙 [0.96, 0.62, 0.04, 0.95])
    uniform vec4 u_pulse_color;  // 高光脉冲色 RGBA (如亮金白 [1.0, 0.98, 0.75, 1.0])

    out vec4 fragColor;

    void main() {
        // 1. 将累加墨卡托距离换算为绝对屏幕像素距离
        float pixelDist = v_uv.x * u_zoom_scale;

        // 2. 侧向平滑羽化消隐 (高品质抗锯齿边缘)
        float absSide = abs(v_uv.y);
        float edgeFade = 1.0 - smoothstep(0.65, 1.0, absSide);
        if (edgeFade < 0.01) discard;

        // 3. 核心亮线 (高亮内芯通道)
        float core = 1.0 - smoothstep(0.0, 0.38, absSide);

        // 4. 沿折线连续流动的能量箭头/脉冲波束 (Flowing Chevron Waves)
        float patternPeriod = 36.0;
        float flow = pixelDist - u_time * u_speed;
        float phase = fract(flow / patternPeriod);
        float flowWave = smoothstep(0.0, 0.45, phase) * (1.0 - smoothstep(0.45, 0.85, phase));

        // 5. 沿整段路径持续疾驰的彗星光球 (Comet Pulse along segment progress)
        float cometCycle = fract(u_time * 0.42);
        float cometDist = abs(v_progress - cometCycle);
        cometDist = min(cometDist, 1.0 - cometDist);
        float cometHead = exp(-cometDist * 32.0);

        float tailOffset = v_progress - cometCycle;
        if (tailOffset > 0.0) tailOffset -= 1.0;
        float cometTail = (tailOffset < 0.0 && tailOffset > -0.3) ? exp(tailOffset * 8.0) * 0.7 : 0.0;
        float comet = cometHead + cometTail;

        // 6. 综合能量叠加 (HDR 科技发光质感)
        vec3 col = u_base_color.rgb;
        col = mix(col, u_pulse_color.rgb, flowWave * 0.7);
        col = mix(col, vec3(1.0, 1.0, 1.0), comet * 0.85);
        col += vec3(0.95, 0.98, 1.0) * core * 0.5;

        // 7. 透明度综合计算 (预乘 Alpha 输出)
        float alpha = u_base_color.a * edgeFade;
        alpha = clamp(alpha + flowWave * 0.25 + comet * 0.4, 0.0, 1.0);

        fragColor = vec4(col * alpha, alpha);
    }
`;

/**
 * NavSegmentLineLayer - 导航指引当前段专属发光动画路径着色器图层 (WebGL CustomLayer)
 */
class NavSegmentLineLayer {
    constructor(options = {}) {
        this.id = options.id || 'nav-segment-line-shader-layer';
        this.type = 'custom';
        this.renderingMode = '3d';
        this.vs = options.vs || vs_nav_line;
        this.fs = options.fs || fs_nav_line;
        this.lineWidth = options.lineWidth || 14.0;
        this.elevationPx = options.elevationPx !== undefined ? options.elevationPx : 17.5;
        this.speed = options.speed !== undefined ? options.speed : 52.0;
        this.baseColor = options.baseColor || [0.96, 0.62, 0.04, 0.95]; // 琥珀金橙
        this.pulseColor = options.pulseColor || [1.0, 0.98, 0.75, 1.0]; // 金白高光

        this.coords = options.coords || [];
        this.map = null;
        this.gl = null;
        this.program = null;
        this.vertexBuffer = null;
        this.vertexCount = 0;
        this.needsUpdate = true;
        this.startTime = performance.now();
        this.visible = true;
    }

    setCoords(coords) {
        this.coords = (Array.isArray(coords) && coords.length >= 2) ? coords : [];
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    clear() {
        this.setCoords([]);
    }

    buildBuffers(gl) {
        if (!gl) return;
        if (!this.coords || this.coords.length < 2) {
            this.vertexCount = 0;
            return;
        }

        // 1. 过滤连续重复点
        const validCoords = [];
        for (let i = 0; i < this.coords.length; i++) {
            const c = this.coords[i];
            if (!c || c.length < 2) continue;
            if (validCoords.length > 0) {
                const prev = validCoords[validCoords.length - 1];
                if (Math.abs(c[0] - prev[0]) < 1e-7 && Math.abs(c[1] - prev[1]) < 1e-7) {
                    continue;
                }
            }
            validCoords.push(c);
        }
        if (validCoords.length < 2) {
            this.vertexCount = 0;
            return;
        }

        // 2. 转为墨卡托平面坐标
        const pts = validCoords.map(c => maplibregl.MercatorCoordinate.fromLngLat(c));
        const N = pts.length;

        // 3. 计算各分段长度与累积距离
        const cumDist = new Float32Array(N);
        let totalDist = 0;
        for (let i = 1; i < N; i++) {
            const dx = pts[i].x - pts[i - 1].x;
            const dy = pts[i].y - pts[i - 1].y;
            totalDist += Math.hypot(dx, dy);
            cumDist[i] = totalDist;
        }

        // 4. 计算各顶点的 Miter 单位法向量 (消除折角生硬缝隙)
        const normals = [];
        for (let i = 0; i < N; i++) {
            if (i === 0) {
                const dx = pts[1].x - pts[0].x;
                const dy = pts[1].y - pts[0].y;
                const len = Math.hypot(dx, dy) || 1.0;
                normals.push({ x: -dy / len, y: dx / len });
            } else if (i === N - 1) {
                const dx = pts[N - 1].x - pts[N - 2].x;
                const dy = pts[N - 1].y - pts[N - 2].y;
                const len = Math.hypot(dx, dy) || 1.0;
                normals.push({ x: -dy / len, y: dx / len });
            } else {
                const dx1 = pts[i].x - pts[i - 1].x;
                const dy1 = pts[i].y - pts[i - 1].y;
                const len1 = Math.hypot(dx1, dy1) || 1.0;
                const n1x = -dy1 / len1, n1y = dx1 / len1;

                const dx2 = pts[i + 1].x - pts[i].x;
                const dy2 = pts[i + 1].y - pts[i].y;
                const len2 = Math.hypot(dx2, dy2) || 1.0;
                const n2x = -dy2 / len2, n2y = dx2 / len2;

                const sumX = n1x + n2x;
                const sumY = n1y + n2y;
                const sumLen = Math.hypot(sumX, sumY);

                if (sumLen < 0.001) {
                    normals.push({ x: n1x, y: n1y });
                } else {
                    const nx = sumX / sumLen;
                    const ny = sumY / sumLen;
                    const cosA = nx * n1x + ny * n1y;
                    const miter = (cosA > 0.3) ? Math.min(1.0 / cosA, 2.0) : 1.5;
                    normals.push({ x: nx * miter, y: ny * miter });
                }
            }
        }

        // 5. 构建 Triangle Strip 顶点缓冲: [pos.x, pos.y, nx, ny, side, dist, progress]
        const vertexData = [];
        for (let i = 0; i < N; i++) {
            const p = pts[i];
            const n = normals[i];
            const d = cumDist[i];
            const prog = totalDist > 0 ? (d / totalDist) : (i / (N - 1));

            // 左侧顶点 (side = -1.0)
            vertexData.push(p.x, p.y, n.x, n.y, -1.0, d, prog);
            // 右侧顶点 (side = 1.0)
            vertexData.push(p.x, p.y, n.x, n.y, 1.0, d, prog);
        }

        this.vertexCount = vertexData.length / 7;

        if (!this.vertexBuffer) this.vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertexData), gl.DYNAMIC_DRAW);
    }

    onAdd(map, gl) {
        this.map = map;
        this.gl = gl;

        // 编译 VS
        const vsShader = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vsShader, this.vs);
        gl.compileShader(vsShader);
        if (!gl.getShaderParameter(vsShader, gl.COMPILE_STATUS)) {
            console.error('NavSegmentLineLayer VS Error:', gl.getShaderInfoLog(vsShader));
        }

        // 编译 FS
        const fsShader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fsShader, this.fs);
        gl.compileShader(fsShader);
        if (!gl.getShaderParameter(fsShader, gl.COMPILE_STATUS)) {
            console.error('NavSegmentLineLayer FS Error:', gl.getShaderInfoLog(fsShader));
        }

        this.program = gl.createProgram();
        gl.attachShader(this.program, vsShader);
        gl.attachShader(this.program, fsShader);
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('NavSegmentLineLayer Link Error:', gl.getProgramInfoLog(this.program));
        }

        this.aPos = gl.getAttribLocation(this.program, 'a_pos');
        this.aNormal = gl.getAttribLocation(this.program, 'a_normal');
        this.aSide = gl.getAttribLocation(this.program, 'a_side');
        this.aDist = gl.getAttribLocation(this.program, 'a_dist');
        this.aProgress = gl.getAttribLocation(this.program, 'a_progress');

        this.uMatrix = gl.getUniformLocation(this.program, 'u_matrix');
        this.uPixelSize = gl.getUniformLocation(this.program, 'u_pixel_size');
        this.uZoomScale = gl.getUniformLocation(this.program, 'u_zoom_scale');
        this.uLineWidth = gl.getUniformLocation(this.program, 'u_line_width');
        this.uElevationPx = gl.getUniformLocation(this.program, 'u_elevation_px');
        this.uSpeed = gl.getUniformLocation(this.program, 'u_speed');
        this.uTime = gl.getUniformLocation(this.program, 'u_time');
        this.uBaseColor = gl.getUniformLocation(this.program, 'u_base_color');
        this.uPulseColor = gl.getUniformLocation(this.program, 'u_pulse_color');

        this.buildBuffers(gl);
    }

    render(gl, matrix) {
        if (!this.program || !this.visible) return;
        if (this.map && this.map.getLayoutProperty && this.map.getLayoutProperty(this.id, 'visibility') === 'none') {
            return;
        }

        if (this.needsUpdate) {
            this.buildBuffers(gl);
            this.needsUpdate = false;
        }

        if (this.vertexCount === 0) return;

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uMatrix, false, matrix);

        const zoom = this.map.getZoom();
        const zoomPow = Math.pow(2.0, zoom);
        const pixelSize = 1.0 / (512.0 * zoomPow);
        const zoomScale = 512.0 * zoomPow;

        gl.uniform1f(this.uPixelSize, pixelSize);
        gl.uniform1f(this.uZoomScale, zoomScale);
        gl.uniform1f(this.uLineWidth, this.lineWidth);
        gl.uniform1f(this.uElevationPx, this.elevationPx);
        gl.uniform1f(this.uSpeed, this.speed);
        gl.uniform4fv(this.uBaseColor, this.baseColor);
        gl.uniform4fv(this.uPulseColor, this.pulseColor);

        const elapsed = (performance.now() - this.startTime) / 1000.0;
        gl.uniform1f(this.uTime, elapsed);

        // 启用加法/高光透明混合与深度测试（不写深度，避免遮挡半透明光晕）
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        const stride = 7 * Float32Array.BYTES_PER_ELEMENT;

        gl.enableVertexAttribArray(this.aPos);
        gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);

        gl.enableVertexAttribArray(this.aNormal);
        gl.vertexAttribPointer(this.aNormal, 2, gl.FLOAT, false, stride, 2 * 4);

        gl.enableVertexAttribArray(this.aSide);
        gl.vertexAttribPointer(this.aSide, 1, gl.FLOAT, false, stride, 4 * 4);

        gl.enableVertexAttribArray(this.aDist);
        gl.vertexAttribPointer(this.aDist, 1, gl.FLOAT, false, stride, 5 * 4);

        gl.enableVertexAttribArray(this.aProgress);
        gl.vertexAttribPointer(this.aProgress, 1, gl.FLOAT, false, stride, 6 * 4);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.vertexCount);
        gl.depthMask(true);

        // 持续重绘驱动流动动画
        this.map.triggerRepaint();
    }

    onRemove(map, gl) {
        if (this.program) gl.deleteProgram(this.program);
        if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
        this.program = null;
        this.vertexBuffer = null;
    }
}

// ==================== 导航当前决策节点雷达光波着色器 (Nav Node Beacon Shader) ====================
const vs_nav_node = `#version 300 es
    in vec2 a_pos;          // 墨卡托中心基准坐标 (x, y)
    in vec2 a_quad_offset;  // 面片局部角点 [-1.0, 1.0]
    in float a_node_type;   // 1.0: 当前聚焦决策点, 0.0: 普通步骤节点

    uniform mat4 u_matrix;
    uniform float u_pixel_size; // 1 像素对应的墨卡托单位
    uniform float u_node_size;  // 节点外围像素尺寸

    out vec2 v_uv;
    out float v_node_type;

    void main() {
        float sz = (a_node_type > 0.5) ? u_node_size : (u_node_size * 0.4);
        vec2 offset = a_quad_offset * (sz * 0.5 * u_pixel_size);
        vec2 pos = a_pos + offset;
        gl_Position = u_matrix * vec4(pos, 0.0, 1.0);

        v_uv = a_quad_offset;
        v_node_type = a_node_type;
    }
`;

const fs_nav_node = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    in float v_node_type;

    uniform float u_time;
    uniform vec4 u_color;      // 主题色 RGBA

    out vec4 fragColor;

    void main() {
        float r = length(v_uv);
        if (r > 1.0) discard;

        vec3 col = u_color.rgb;

        if (v_node_type > 0.5) {
            // ========== 当前聚焦决策节点 (双重雷达脉冲扩散波 + 目标环 + 呼吸光芯) ==========
            // 1. 双重扩散雷达波
            float wave1 = fract(u_time * 1.0);
            float ring1 = smoothstep(0.06, 0.0, abs(r - wave1)) * (1.0 - wave1);

            float wave2 = fract(u_time * 1.0 + 0.5);
            float ring2 = smoothstep(0.06, 0.0, abs(r - wave2)) * (1.0 - wave2);

            float ripples = ring1 + ring2;

            // 2. 静态定位外环 (瞄准圆环)
            float targetRing = smoothstep(0.045, 0.0, abs(r - 0.48));

            // 3. 动态脉冲呼吸光芯
            float pulse = 0.82 + 0.18 * sin(u_time * 5.5);
            float coreRadius = 0.22 * pulse;
            float core = smoothstep(coreRadius, 0.0, r);
            float centerWhite = smoothstep(coreRadius * 0.45, 0.0, r);

            // 4. 颜色与透明度合成
            vec3 finalCol = col;
            finalCol = mix(finalCol, vec3(1.0, 1.0, 1.0), centerWhite * 0.95);
            finalCol += vec3(0.3, 0.4, 0.5) * (targetRing + ripples * 0.8);

            float alpha = clamp(ripples * 0.75 + targetRing * 0.85 + core * 0.95, 0.0, 1.0);
            fragColor = vec4(finalCol * alpha, alpha);
        } else {
            // ========== 其它步骤参考节点 (高雅微光点) ==========
            float dotOuter = smoothstep(0.5, 0.35, r);
            float dotCore = smoothstep(0.2, 0.0, r);
            vec3 subCol = mix(col, vec3(1.0), dotCore * 0.85);
            float alpha = dotOuter * 0.85;
            fragColor = vec4(subCol * alpha, alpha);
        }
    }
`;

/**
 * NavNodeBeaconLayer - 导航指引决策节点与途径节点专属雷达脉冲着色器图层 (WebGL CustomLayer)
 */
class NavNodeBeaconLayer {
    constructor(options = {}) {
        this.id = options.id || 'nav-node-beacon-shader-layer';
        this.type = 'custom';
        this.renderingMode = '2d';
        this.vs = options.vs || vs_nav_node;
        this.fs = options.fs || fs_nav_node;
        this.nodeSize = options.size || 64.0;
        this.color = options.color || [0.98, 0.75, 0.14, 1.0]; // 亮黄/琥珀雷达

        this.nodes = []; // [{ lngLat: [lng, lat], type: 1.0 / 0.0 }]
        this.map = null;
        this.gl = null;
        this.program = null;
        this.vertexBuffer = null;
        this.vertexCount = 0;
        this.needsUpdate = true;
        this.startTime = performance.now();
        this.visible = true;
    }

    setNodes(allStepCoords, activeIndex = 0) {
        if (!Array.isArray(allStepCoords) || allStepCoords.length === 0) {
            this.nodes = [];
        } else {
            this.nodes = allStepCoords.map((coord, idx) => ({
                lngLat: coord,
                type: (idx === activeIndex) ? 1.0 : 0.0
            }));
        }
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    setActiveNode(coord) {
        if (!coord) {
            this.nodes = [];
        } else {
            this.nodes = [{ lngLat: coord, type: 1.0 }];
        }
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    clear() {
        this.nodes = [];
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    buildBuffers(gl) {
        if (!gl) return;
        if (!this.nodes || this.nodes.length === 0) {
            this.vertexCount = 0;
            return;
        }

        const vertexData = [];
        for (const item of this.nodes) {
            const c = item.lngLat;
            if (!c || c.length < 2) continue;
            const merc = maplibregl.MercatorCoordinate.fromLngLat(c);
            const type = item.type;

            // 6 个顶点构成一个正方形面片: [merc.x, merc.y, quadX, quadY, type]
            // 三角形 1
            vertexData.push(merc.x, merc.y, -1.0, -1.0, type);
            vertexData.push(merc.x, merc.y,  1.0, -1.0, type);
            vertexData.push(merc.x, merc.y, -1.0,  1.0, type);
            // 三角形 2
            vertexData.push(merc.x, merc.y, -1.0,  1.0, type);
            vertexData.push(merc.x, merc.y,  1.0, -1.0, type);
            vertexData.push(merc.x, merc.y,  1.0,  1.0, type);
        }

        this.vertexCount = vertexData.length / 5;

        if (!this.vertexBuffer) this.vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertexData), gl.DYNAMIC_DRAW);
    }

    onAdd(map, gl) {
        this.map = map;
        this.gl = gl;

        const vsShader = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vsShader, this.vs);
        gl.compileShader(vsShader);
        if (!gl.getShaderParameter(vsShader, gl.COMPILE_STATUS)) {
            console.error('NavNodeBeaconLayer VS Error:', gl.getShaderInfoLog(vsShader));
        }

        const fsShader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fsShader, this.fs);
        gl.compileShader(fsShader);
        if (!gl.getShaderParameter(fsShader, gl.COMPILE_STATUS)) {
            console.error('NavNodeBeaconLayer FS Error:', gl.getShaderInfoLog(fsShader));
        }

        this.program = gl.createProgram();
        gl.attachShader(this.program, vsShader);
        gl.attachShader(this.program, fsShader);
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('NavNodeBeaconLayer Link Error:', gl.getProgramInfoLog(this.program));
        }

        this.aPos = gl.getAttribLocation(this.program, 'a_pos');
        this.aQuadOffset = gl.getAttribLocation(this.program, 'a_quad_offset');
        this.aNodeType = gl.getAttribLocation(this.program, 'a_node_type');

        this.uMatrix = gl.getUniformLocation(this.program, 'u_matrix');
        this.uPixelSize = gl.getUniformLocation(this.program, 'u_pixel_size');
        this.uNodeSize = gl.getUniformLocation(this.program, 'u_node_size');
        this.uTime = gl.getUniformLocation(this.program, 'u_time');
        this.uColor = gl.getUniformLocation(this.program, 'u_color');

        this.buildBuffers(gl);
    }

    render(gl, matrix) {
        if (!this.program || !this.visible) return;
        if (this.map && this.map.getLayoutProperty && this.map.getLayoutProperty(this.id, 'visibility') === 'none') {
            return;
        }

        if (this.needsUpdate) {
            this.buildBuffers(gl);
            this.needsUpdate = false;
        }

        if (this.vertexCount === 0) return;

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uMatrix, false, matrix);

        const zoom = this.map.getZoom();
        const zoomPow = Math.pow(2.0, zoom);
        const pixelSize = 1.0 / (512.0 * zoomPow);

        gl.uniform1f(this.uPixelSize, pixelSize);
        gl.uniform1f(this.uNodeSize, this.nodeSize);
        gl.uniform4fv(this.uColor, this.color);

        const elapsed = (performance.now() - this.startTime) / 1000.0;
        gl.uniform1f(this.uTime, elapsed);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        const stride = 5 * Float32Array.BYTES_PER_ELEMENT;

        gl.enableVertexAttribArray(this.aPos);
        gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);

        gl.enableVertexAttribArray(this.aQuadOffset);
        gl.vertexAttribPointer(this.aQuadOffset, 2, gl.FLOAT, false, stride, 2 * 4);

        gl.enableVertexAttribArray(this.aNodeType);
        gl.vertexAttribPointer(this.aNodeType, 1, gl.FLOAT, false, stride, 4 * 4);

        gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);

        this.map.triggerRepaint();
    }

    onRemove(map, gl) {
        if (this.program) gl.deleteProgram(this.program);
        if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
        this.program = null;
        this.vertexBuffer = null;
    }
}

// ==================== 区域边界动态发光着色器 (Boundary Glow Shader) ====================
const vs_boundary_glow = `#version 300 es
    in vec2 a_pos;        // 墨卡托平面基准坐标 (x, y)
    in vec2 a_normal;     // Miter 单位/修正法线 (nx, ny)
    in float a_side;      // 侧向偏移 [-1.0, 1.0]
    in float a_dist;      // 沿环累积墨卡托距离
    in float a_progress;  // 沿单环归一化周长进度 [0.0, 1.0]

    uniform mat4 u_matrix;
    uniform float u_pixel_size; // 1 像素对应的墨卡托单位: 1.0 / (512.0 * 2^zoom)
    uniform float u_line_width; // 发光带总像素宽度

    out vec2 v_uv;        // x: 累积距离, y: 侧向 [-1.0, 1.0]
    out float v_progress;

    void main() {
        vec2 offset = a_normal * (a_side * u_line_width * 0.5 * u_pixel_size);
        vec2 pos = a_pos + offset;
        gl_Position = u_matrix * vec4(pos, 0.0, 1.0);

        v_uv = vec2(a_dist, a_side);
        v_progress = a_progress;
    }
`;

const fs_boundary_glow = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    in float v_progress;

    uniform float u_time;
    uniform float u_zoom_scale; // 512.0 * 2^zoom
    uniform float u_speed;      // 能量波行进速度 (像素/秒)
    uniform vec3 u_halo_color;  // 外层辉光色
    uniform vec3 u_core_color;  // 边界高亮主色

    out vec4 fragColor;

    void main() {
        float absSide = abs(v_uv.y);
        // 边缘平滑羽化，防止矩形条带出现硬边界
        float edgeMask = 1.0 - smoothstep(0.62, 1.0, absSide);
        if (edgeMask <= 0.002) discard;

        // 1. 多层光学霓虹衰减（外层宽辉光 + 高对比霓虹管 + 锐利亮芯）
        float outerGlow = exp(-absSide * 3.6) * edgeMask;
        float tube = 1.0 - smoothstep(0.08, 0.34, absSide);
        float core = 1.0 - smoothstep(0.0, 0.14, absSide);

        // 2. 整体呼吸脉冲
        float breathe = 0.85 + 0.15 * sin(u_time * 2.6);

        // 3. 沿边界周长的像素级流动能量波纹
        float pixelDist = v_uv.x * u_zoom_scale;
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

        // 5. 高对比色彩合成（兼顾深色大屏与浅色矢量底图）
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

        fragColor = vec4(col * alpha, alpha);
    }
`;

/**
 * BoundaryGlowLayer - 区域行政/路网边界动态发光 WebGL 着色器图层 (MapLibre CustomLayer)
 */
class BoundaryGlowLayer {
    constructor(options = {}) {
        this.id = options.id || 'xzq-boundary-shader-layer';
        this.type = 'custom';
        this.renderingMode = '2d';
        this.vs = options.vs || vs_boundary_glow;
        this.fs = options.fs || fs_boundary_glow;
        this.lineWidth = options.lineWidth || 20.0;
        this.speed = options.speed !== undefined ? options.speed : 68.0;
        this.haloColor = options.haloColor || [0.02, 0.52, 1.0];
        this.coreColor = options.coreColor || [0.22, 0.88, 1.0];

        this.geojson = options.geojson || null;
        this.rings = this.geojson ? this.extractRingsFromGeoJson(this.geojson) : [];
        this.map = null;
        this.gl = null;
        this.program = null;
        this.vertexBuffer = null;
        this.vertexCount = 0;
        this.needsUpdate = true;
        this.startTime = performance.now();
        this.visible = true;
    }

    extractRingsFromGeoJson(geojson) {
        const rings = [];
        const pushRing = (coords, forceClosed = true) => {
            if (!Array.isArray(coords) || coords.length < 2) return;
            const cleaned = [];
            for (let i = 0; i < coords.length; i++) {
                const c = coords[i];
                if (!Array.isArray(c) || c.length < 2) continue;
                const lng = Number(c[0]);
                const lat = Number(c[1]);
                if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
                if (cleaned.length > 0) {
                    const prev = cleaned[cleaned.length - 1];
                    if (Math.abs(lng - prev[0]) < 1e-8 && Math.abs(lat - prev[1]) < 1e-8) continue;
                }
                cleaned.push([lng, lat]);
            }
            if (cleaned.length < 2) return;
            const first = cleaned[0];
            const last = cleaned[cleaned.length - 1];
            const isClosed = forceClosed || (Math.abs(first[0] - last[0]) < 1e-7 && Math.abs(first[1] - last[1]) < 1e-7);
            if (isClosed && (Math.abs(first[0] - last[0]) > 1e-7 || Math.abs(first[1] - last[1]) > 1e-7)) {
                cleaned.push([first[0], first[1]]);
            }
            if (cleaned.length >= 2) {
                rings.push({ coords: cleaned, closed: isClosed });
            }
        };

        const walkGeometry = (geom) => {
            if (!geom) return;
            switch (geom.type) {
                case 'Polygon':
                    if (Array.isArray(geom.coordinates)) {
                        geom.coordinates.forEach(ring => pushRing(ring, true));
                    }
                    break;
                case 'MultiPolygon':
                    if (Array.isArray(geom.coordinates)) {
                        geom.coordinates.forEach(poly => {
                            if (Array.isArray(poly)) poly.forEach(ring => pushRing(ring, true));
                        });
                    }
                    break;
                case 'LineString':
                    pushRing(geom.coordinates, false);
                    break;
                case 'MultiLineString':
                    if (Array.isArray(geom.coordinates)) {
                        geom.coordinates.forEach(line => pushRing(line, false));
                    }
                    break;
                case 'GeometryCollection':
                    if (Array.isArray(geom.geometries)) {
                        geom.geometries.forEach(walkGeometry);
                    }
                    break;
                case 'Feature':
                    walkGeometry(geom.geometry);
                    break;
                case 'FeatureCollection':
                    if (Array.isArray(geom.features)) {
                        geom.features.forEach(walkGeometry);
                    }
                    break;
            }
        };

        walkGeometry(geojson);
        return rings;
    }

    setGeoJson(geojson) {
        this.geojson = geojson || null;
        this.rings = geojson ? this.extractRingsFromGeoJson(geojson) : [];
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    clear() {
        this.setGeoJson(null);
    }

    buildBuffers(gl) {
        if (!gl) return;
        if (!this.rings || this.rings.length === 0) {
            this.vertexCount = 0;
            return;
        }

        const vertexData = [];

        const pushVertex = (p, n, side, dist, prog) => {
            vertexData.push(p.x, p.y, n.x, n.y, side, dist, prog);
        };

        for (let rIdx = 0; rIdx < this.rings.length; rIdx++) {
            const ring = this.rings[rIdx];
            const pts = ring.coords.map(c => maplibregl.MercatorCoordinate.fromLngLat(c));
            const N = pts.length;
            if (N < 2) continue;

            const cumDist = new Float32Array(N);
            let totalDist = 0;
            for (let i = 1; i < N; i++) {
                totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                cumDist[i] = totalDist;
            }
            if (totalDist <= 0) continue;

            const segNormal = (a, b) => {
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const len = Math.hypot(dx, dy) || 1.0;
                return { x: -dy / len, y: dx / len };
            };

            const isClosedLoop = ring.closed && N >= 4;
            const normals = new Array(N);

            for (let i = 0; i < N; i++) {
                let n1, n2;
                if (i === 0) {
                    if (isClosedLoop) {
                        n1 = segNormal(pts[N - 2], pts[0]);
                        n2 = segNormal(pts[0], pts[1]);
                    } else {
                        normals[i] = segNormal(pts[0], pts[1]);
                        continue;
                    }
                } else if (i === N - 1) {
                    if (isClosedLoop) {
                        normals[i] = normals[0];
                        continue;
                    } else {
                        normals[i] = segNormal(pts[N - 2], pts[N - 1]);
                        continue;
                    }
                } else {
                    n1 = segNormal(pts[i - 1], pts[i]);
                    n2 = segNormal(pts[i], pts[i + 1]);
                }

                const sumX = n1.x + n2.x;
                const sumY = n1.y + n2.y;
                const sumLen = Math.hypot(sumX, sumY);
                if (sumLen < 0.001) {
                    normals[i] = n1;
                } else {
                    const nx = sumX / sumLen;
                    const ny = sumY / sumLen;
                    const cosA = nx * n1.x + ny * n1.y;
                    const miter = (cosA > 0.25) ? Math.min(1.0 / cosA, 2.2) : 1.6;
                    normals[i] = { x: nx * miter, y: ny * miter };
                }
            }

            // 用退化三角形拼接多环，单次 drawArrays(TRIANGLE_STRIP) 完成绘制
            if (vertexData.length > 0) {
                const prevStride = vertexData.length - 7;
                for (let k = 0; k < 7; k++) vertexData.push(vertexData[prevStride + k]);
                pushVertex(pts[0], normals[0], -1.0, cumDist[0], 0.0);
            }

            for (let i = 0; i < N; i++) {
                const prog = cumDist[i] / totalDist;
                pushVertex(pts[i], normals[i], -1.0, cumDist[i], prog);
                pushVertex(pts[i], normals[i], 1.0, cumDist[i], prog);
            }
        }

        this.vertexCount = vertexData.length / 7;
        if (this.vertexCount === 0) return;

        if (!this.vertexBuffer) this.vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertexData), gl.DYNAMIC_DRAW);
    }

    onAdd(map, gl) {
        this.map = map;
        this.gl = gl;
        this.needsUpdate = true;

        const vsShader = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vsShader, this.vs);
        gl.compileShader(vsShader);
        if (!gl.getShaderParameter(vsShader, gl.COMPILE_STATUS)) {
            console.error('BoundaryGlowLayer VS Error:', gl.getShaderInfoLog(vsShader));
        }

        const fsShader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fsShader, this.fs);
        gl.compileShader(fsShader);
        if (!gl.getShaderParameter(fsShader, gl.COMPILE_STATUS)) {
            console.error('BoundaryGlowLayer FS Error:', gl.getShaderInfoLog(fsShader));
        }

        this.program = gl.createProgram();
        gl.attachShader(this.program, vsShader);
        gl.attachShader(this.program, fsShader);
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('BoundaryGlowLayer Link Error:', gl.getProgramInfoLog(this.program));
        }
        gl.deleteShader(vsShader);
        gl.deleteShader(fsShader);

        this.aPos = gl.getAttribLocation(this.program, 'a_pos');
        this.aNormal = gl.getAttribLocation(this.program, 'a_normal');
        this.aSide = gl.getAttribLocation(this.program, 'a_side');
        this.aDist = gl.getAttribLocation(this.program, 'a_dist');
        this.aProgress = gl.getAttribLocation(this.program, 'a_progress');

        this.uMatrix = gl.getUniformLocation(this.program, 'u_matrix');
        this.uPixelSize = gl.getUniformLocation(this.program, 'u_pixel_size');
        this.uZoomScale = gl.getUniformLocation(this.program, 'u_zoom_scale');
        this.uLineWidth = gl.getUniformLocation(this.program, 'u_line_width');
        this.uSpeed = gl.getUniformLocation(this.program, 'u_speed');
        this.uTime = gl.getUniformLocation(this.program, 'u_time');
        this.uHaloColor = gl.getUniformLocation(this.program, 'u_halo_color');
        this.uCoreColor = gl.getUniformLocation(this.program, 'u_core_color');

        this.buildBuffers(gl);
    }

    render(gl, matrix) {
        if (!this.program || !this.visible) return;
        if (this.map && this.map.getLayoutProperty && this.map.getLayoutProperty(this.id, 'visibility') === 'none') {
            return;
        }

        if (this.needsUpdate) {
            this.buildBuffers(gl);
            this.needsUpdate = false;
        }

        if (this.vertexCount === 0) return;

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uMatrix, false, matrix);

        const zoom = this.map.getZoom();
        const zoomPow = Math.pow(2.0, zoom);
        const pixelSize = 1.0 / (512.0 * zoomPow);
        const zoomScale = 512.0 * zoomPow;

        gl.uniform1f(this.uPixelSize, pixelSize);
        gl.uniform1f(this.uZoomScale, zoomScale);
        gl.uniform1f(this.uLineWidth, this.lineWidth);
        gl.uniform1f(this.uSpeed, this.speed);
        gl.uniform3fv(this.uHaloColor, this.haloColor);
        gl.uniform3fv(this.uCoreColor, this.coreColor);

        const elapsed = (performance.now() - this.startTime) / 1000.0;
        gl.uniform1f(this.uTime, elapsed);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        const stride = 7 * Float32Array.BYTES_PER_ELEMENT;

        gl.enableVertexAttribArray(this.aPos);
        gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);

        gl.enableVertexAttribArray(this.aNormal);
        gl.vertexAttribPointer(this.aNormal, 2, gl.FLOAT, false, stride, 2 * 4);

        gl.enableVertexAttribArray(this.aSide);
        gl.vertexAttribPointer(this.aSide, 1, gl.FLOAT, false, stride, 4 * 4);

        gl.enableVertexAttribArray(this.aDist);
        gl.vertexAttribPointer(this.aDist, 1, gl.FLOAT, false, stride, 5 * 4);

        gl.enableVertexAttribArray(this.aProgress);
        gl.vertexAttribPointer(this.aProgress, 1, gl.FLOAT, false, stride, 6 * 4);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.vertexCount);

        this.map.triggerRepaint();
    }

    onRemove(map, gl) {
        if (this.program) gl.deleteProgram(this.program);
        if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
        this.program = null;
        this.vertexBuffer = null;
        this.gl = null;
        this.map = null;
    }
}

// ==================== 规划路径动态流光着色器 (Planned Route Flow Shader) ====================
const vs_route_flow = `#version 300 es
    in vec2 a_pos;        // 墨卡托平面基准坐标 (x, y)
    in vec2 a_normal;     // Miter 单位/修正法线 (nx, ny)
    in float a_side;      // 侧向偏移 [-1.0, 1.0]
    in float a_dist;      // 沿路径累积墨卡托距离 (起点 -> 终点递增)
    in float a_progress;  // 沿路径归一化进度 [0.0, 1.0] (起点 -> 终点)
    in vec3 a_color;      // 当前路线主题 RGB 颜色
    in float a_weight;    // 当前路线线宽权重 (聚焦/单路线 1.0, 非聚焦 0.65)
    in float a_opacity;   // 当前路线不透明度权重 (聚焦/单路线 1.0, 非聚焦 0.42)

    uniform mat4 u_matrix;
    uniform float u_pixel_size;    // 1 像素对应的墨卡托单位: 1.0 / (512.0 * 2^zoom)
    uniform float u_base_width;    // 基础总像素宽度 (含外层辉光)
    uniform float u_elevation_px;  // Z 轴适中悬浮等效像素高度 (默认 14.0)
    uniform float u_pass_type;     // 0.0: 地面投影锚线 (Z=0), 1.0: 悬浮动态流光光带 (Z>0)

    out vec2 v_uv;        // x: 累积距离, y: 侧向 [-1.0, 1.0]
    out float v_progress;
    out vec3 v_color;
    out float v_weight;
    out float v_opacity;

    void main() {
        float widthScale = (u_pass_type < 0.5) ? 0.72 : 1.0;
        float halfWidthPx = u_base_width * a_weight * 0.5 * widthScale;
        vec2 offset = a_normal * (a_side * halfWidthPx * u_pixel_size);
        vec2 pos = a_pos + offset;

        // 首尾 4% 平滑起落斜坡，使悬浮光带自然衔接起点与终点的 3D 模型落点
        float endRamp = smoothstep(0.0, 0.04, a_progress) * smoothstep(1.0, 0.96, a_progress);
        // 聚焦路线高于未聚焦路线，增强多路线重叠时的空间主次感
        float layerFactor = mix(0.62, 1.0, clamp(a_weight, 0.0, 1.15));
        float zMerc = (u_pass_type < 0.5)
            ? 0.0
            : (u_elevation_px * u_pixel_size * endRamp * layerFactor);

        gl_Position = u_matrix * vec4(pos, zMerc, 1.0);

        v_uv = vec2(a_dist, a_side);
        v_progress = a_progress;
        v_color = a_color;
        v_weight = a_weight;
        v_opacity = a_opacity;
    }
`;

const fs_route_flow = `#version 300 es
    precision highp float;

    in vec2 v_uv;
    in float v_progress;
    in vec3 v_color;
    in float v_weight;
    in float v_opacity;

    uniform float u_time;
    uniform float u_zoom_scale;     // 512.0 * 2^zoom
    uniform float u_effect_mode;    // 0.0: 方向流光脉冲, 1.0: 高速彗星光弹, 2.0: 节奏光带波纹
    uniform float u_global_opacity; // 全局透明度系数 (导航高亮时压暗底线)
    uniform float u_pass_type;      // 0.0: 地面投影锚线, 1.0: 悬浮流光光带

    out vec4 fragColor;

    void main() {
        float absSide = abs(v_uv.y);
        float edgeMask = 1.0 - smoothstep(0.66, 1.0, absSide);
        if (edgeMask <= 0.002) discard;

        // Pass 0: 地面柔和投影与精准道路对齐基准细线（高度通透，完整露出底层道路）
        if (u_pass_type < 0.5) {
            float softShadow = exp(-absSide * 3.1) * edgeMask * 0.22;
            float anchorHairline = (1.0 - smoothstep(0.0, 0.16, absSide)) * 0.34;
            vec3 shadowRgb = vec3(0.02, 0.06, 0.14);
            vec3 anchorRgb = mix(v_color, vec3(0.92, 0.98, 1.0), 0.35);
            vec3 colGround = mix(shadowRgb, anchorRgb, clamp(anchorHairline * 2.2, 0.0, 1.0));
            float alphaGround = clamp((softShadow + anchorHairline) * v_opacity * u_global_opacity, 0.0, 0.42);
            if (alphaGround <= 0.002) discard;
            fragColor = vec4(colGround * alphaGround, alphaGround);
            return;
        }

        // Pass 1: 悬浮 3D 半透明动态流光光带（底图穿透与高亮方向脉冲平衡）
        float pixelDist = v_uv.x * u_zoom_scale;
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

        fragColor = vec4(col * finalAlpha, finalAlpha);
    }
`;

/**
 * RouteFlowShaderLayer - 规划路径 3D 悬浮动态流光 WebGL 着色器图层 (MapLibre CustomLayer)
 * 采用单缓冲双通道绘制（Pass 0 地面投影锚线 + Pass 1 适中高度 Z 轴悬浮半透光带），
 * 完整支持单路线 (1:1) 与多路线 (1:N / N:1)、聚焦高度分层、三种动效实时切换及导航压暗。
 */
class RouteFlowShaderLayer {
    constructor(options = {}) {
        this.id = options.id || 'route-flow-shader-layer';
        this.type = 'custom';
        this.renderingMode = '3d';
        this.vs = options.vs || vs_route_flow;
        this.fs = options.fs || fs_route_flow;
        this.baseWidth = options.baseWidth || 20.0;
        this.elevationPx = options.elevationPx !== undefined ? options.elevationPx : 14.0;
        this.effectMode = this.resolveModeIndex(options.effectMode);
        this.globalOpacity = options.globalOpacity !== undefined ? options.globalOpacity : 1.0;

        this.routes = []; // [{ coords: [[lng, lat], ...], color: '#38bdf8'|[r,g,b], weight: 1.0, opacity: 1.0, selected: true }]
        this.map = null;
        this.gl = null;
        this.program = null;
        this.vertexBuffer = null;
        this.vertexCount = 0;
        this.needsUpdate = true;
        this.startTime = performance.now();
        this.visible = true;
    }

    resolveModeIndex(mode) {
        if (typeof mode === 'number' && Number.isFinite(mode)) {
            return Math.max(0, Math.min(2, Math.round(mode)));
        }
        if (typeof mode === 'string') {
            const key = mode.trim().toLowerCase();
            if (key === 'comet_trail' || key === '1') return 1;
            if (key === 'chevron_ribbon' || key === '2') return 2;
        }
        return 0;
    }

    parseColorRgb(input) {
        if (Array.isArray(input) && input.length >= 3) {
            const scale = (input[0] > 1 || input[1] > 1 || input[2] > 1) ? 255.0 : 1.0;
            return [input[0] / scale, input[1] / scale, input[2] / scale];
        }
        if (typeof input === 'string') {
            const str = input.trim();
            if (str.startsWith('#')) {
                let hex = str.slice(1);
                if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
                if (hex.length >= 6) {
                    return [
                        parseInt(hex.slice(0, 2), 16) / 255.0,
                        parseInt(hex.slice(2, 4), 16) / 255.0,
                        parseInt(hex.slice(4, 6), 16) / 255.0
                    ];
                }
            } else if (str.startsWith('rgb')) {
                const match = str.match(/\(([^)]+)\)/);
                if (match) {
                    const parts = match[1].split(',').map(s => parseFloat(s.trim()));
                    return [(parts[0] || 0) / 255.0, (parts[1] || 0) / 255.0, (parts[2] || 0) / 255.0];
                }
            }
        }
        return [0.22, 0.74, 0.97]; // 默认科技青蓝 #38bdf8
    }

    setRoutes(routes) {
        this.routes = Array.isArray(routes) ? routes : [];
        this.needsUpdate = true;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    setEffectMode(mode) {
        const nextMode = this.resolveModeIndex(mode);
        if (this.effectMode === nextMode) return;
        this.effectMode = nextMode;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    setGlobalOpacity(opacity) {
        const clamped = Math.max(0.0, Math.min(1.0, Number(opacity)));
        this.globalOpacity = Number.isFinite(clamped) ? clamped : 1.0;
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    clear() {
        this.setRoutes([]);
    }

    buildBuffers(gl) {
        if (!gl) return;
        if (!this.routes || this.routes.length === 0) {
            this.vertexCount = 0;
            return;
        }

        // 未聚焦路线先绘制，聚焦/选中路线排在最后绘制，保证高亮路线视觉层级位于最上层
        const orderedRoutes = [
            ...this.routes.filter(r => r && !r.selected),
            ...this.routes.filter(r => r && r.selected)
        ];

        const FLOATS_PER_VERTEX = 12;
        const vertexData = [];

        const pushVertex = (p, n, side, dist, prog, rgb, weight, opacity) => {
            vertexData.push(
                p.x, p.y,
                n.x, n.y,
                side, dist, prog,
                rgb[0], rgb[1], rgb[2],
                weight, opacity
            );
        };

        for (let rIdx = 0; rIdx < orderedRoutes.length; rIdx++) {
            const route = orderedRoutes[rIdx];
            const rawCoords = route && route.coords;
            if (!Array.isArray(rawCoords) || rawCoords.length < 2) continue;

            const cleaned = [];
            for (let i = 0; i < rawCoords.length; i++) {
                const c = rawCoords[i];
                if (!Array.isArray(c) || c.length < 2) continue;
                const lng = Number(c[0]);
                const lat = Number(c[1]);
                if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
                if (cleaned.length > 0) {
                    const prev = cleaned[cleaned.length - 1];
                    if (Math.abs(lng - prev[0]) < 1e-8 && Math.abs(lat - prev[1]) < 1e-8) continue;
                }
                cleaned.push([lng, lat]);
            }
            if (cleaned.length < 2) continue;

            const pts = cleaned.map(c => maplibregl.MercatorCoordinate.fromLngLat(c));
            const N = pts.length;
            const cumDist = new Float32Array(N);
            let totalDist = 0;
            for (let i = 1; i < N; i++) {
                totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                cumDist[i] = totalDist;
            }
            if (totalDist <= 0) continue;

            const segNormal = (a, b) => {
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const len = Math.hypot(dx, dy) || 1.0;
                return { x: -dy / len, y: dx / len };
            };

            const normals = new Array(N);
            for (let i = 0; i < N; i++) {
                if (i === 0) {
                    normals[i] = segNormal(pts[0], pts[1]);
                } else if (i === N - 1) {
                    normals[i] = segNormal(pts[N - 2], pts[N - 1]);
                } else {
                    const n1 = segNormal(pts[i - 1], pts[i]);
                    const n2 = segNormal(pts[i], pts[i + 1]);
                    const sumX = n1.x + n2.x;
                    const sumY = n1.y + n2.y;
                    const sumLen = Math.hypot(sumX, sumY);
                    if (sumLen < 0.001) {
                        normals[i] = n1;
                    } else {
                        const nx = sumX / sumLen;
                        const ny = sumY / sumLen;
                        const cosA = nx * n1.x + ny * n1.y;
                        const miter = (cosA > 0.25) ? Math.min(1.0 / cosA, 2.2) : 1.5;
                        normals[i] = { x: nx * miter, y: ny * miter };
                    }
                }
            }

            const rgb = this.parseColorRgb(route.color);
            const weight = route.weight !== undefined ? Number(route.weight) : 1.0;
            const opacity = route.opacity !== undefined ? Number(route.opacity) : 1.0;

            // 退化三角形拼接多条路线，单次 drawArrays(TRIANGLE_STRIP) 完成渲染
            if (vertexData.length > 0) {
                const prevStart = vertexData.length - FLOATS_PER_VERTEX;
                for (let k = 0; k < FLOATS_PER_VERTEX; k++) {
                    vertexData.push(vertexData[prevStart + k]);
                }
                pushVertex(pts[0], normals[0], -1.0, 0.0, 0.0, rgb, weight, opacity);
            }

            for (let i = 0; i < N; i++) {
                const prog = cumDist[i] / totalDist;
                pushVertex(pts[i], normals[i], -1.0, cumDist[i], prog, rgb, weight, opacity);
                pushVertex(pts[i], normals[i], 1.0, cumDist[i], prog, rgb, weight, opacity);
            }
        }

        this.vertexCount = vertexData.length / FLOATS_PER_VERTEX;
        if (this.vertexCount === 0) return;

        if (!this.vertexBuffer) this.vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertexData), gl.DYNAMIC_DRAW);
    }

    onAdd(map, gl) {
        this.map = map;
        this.gl = gl;
        this.needsUpdate = true;

        const vsShader = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vsShader, this.vs);
        gl.compileShader(vsShader);
        if (!gl.getShaderParameter(vsShader, gl.COMPILE_STATUS)) {
            console.error('RouteFlowShaderLayer VS Error:', gl.getShaderInfoLog(vsShader));
        }

        const fsShader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fsShader, this.fs);
        gl.compileShader(fsShader);
        if (!gl.getShaderParameter(fsShader, gl.COMPILE_STATUS)) {
            console.error('RouteFlowShaderLayer FS Error:', gl.getShaderInfoLog(fsShader));
        }

        this.program = gl.createProgram();
        gl.attachShader(this.program, vsShader);
        gl.attachShader(this.program, fsShader);
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('RouteFlowShaderLayer Link Error:', gl.getProgramInfoLog(this.program));
        }
        gl.deleteShader(vsShader);
        gl.deleteShader(fsShader);

        this.aPos = gl.getAttribLocation(this.program, 'a_pos');
        this.aNormal = gl.getAttribLocation(this.program, 'a_normal');
        this.aSide = gl.getAttribLocation(this.program, 'a_side');
        this.aDist = gl.getAttribLocation(this.program, 'a_dist');
        this.aProgress = gl.getAttribLocation(this.program, 'a_progress');
        this.aColor = gl.getAttribLocation(this.program, 'a_color');
        this.aWeight = gl.getAttribLocation(this.program, 'a_weight');
        this.aOpacity = gl.getAttribLocation(this.program, 'a_opacity');

        this.uMatrix = gl.getUniformLocation(this.program, 'u_matrix');
        this.uPixelSize = gl.getUniformLocation(this.program, 'u_pixel_size');
        this.uZoomScale = gl.getUniformLocation(this.program, 'u_zoom_scale');
        this.uBaseWidth = gl.getUniformLocation(this.program, 'u_base_width');
        this.uElevationPx = gl.getUniformLocation(this.program, 'u_elevation_px');
        this.uPassType = gl.getUniformLocation(this.program, 'u_pass_type');
        this.uTime = gl.getUniformLocation(this.program, 'u_time');
        this.uEffectMode = gl.getUniformLocation(this.program, 'u_effect_mode');
        this.uGlobalOpacity = gl.getUniformLocation(this.program, 'u_global_opacity');

        this.buildBuffers(gl);
    }

    render(gl, matrix) {
        if (!this.program || !this.visible) return;
        if (this.map && this.map.getLayoutProperty && this.map.getLayoutProperty(this.id, 'visibility') === 'none') {
            return;
        }

        if (this.needsUpdate) {
            this.buildBuffers(gl);
            this.needsUpdate = false;
        }

        if (this.vertexCount === 0) return;

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uMatrix, false, matrix);

        const zoom = this.map.getZoom();
        const zoomPow = Math.pow(2.0, zoom);
        const pixelSize = 1.0 / (512.0 * zoomPow);
        const zoomScale = 512.0 * zoomPow;

        gl.uniform1f(this.uPixelSize, pixelSize);
        gl.uniform1f(this.uZoomScale, zoomScale);
        gl.uniform1f(this.uBaseWidth, this.baseWidth);
        gl.uniform1f(this.uElevationPx, this.elevationPx);
        gl.uniform1f(this.uEffectMode, this.effectMode);
        gl.uniform1f(this.uGlobalOpacity, this.globalOpacity);

        const elapsed = (performance.now() - this.startTime) / 1000.0;
        gl.uniform1f(this.uTime, elapsed);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        const stride = 12 * Float32Array.BYTES_PER_ELEMENT;

        gl.enableVertexAttribArray(this.aPos);
        gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, stride, 0);

        gl.enableVertexAttribArray(this.aNormal);
        gl.vertexAttribPointer(this.aNormal, 2, gl.FLOAT, false, stride, 2 * 4);

        gl.enableVertexAttribArray(this.aSide);
        gl.vertexAttribPointer(this.aSide, 1, gl.FLOAT, false, stride, 4 * 4);

        gl.enableVertexAttribArray(this.aDist);
        gl.vertexAttribPointer(this.aDist, 1, gl.FLOAT, false, stride, 5 * 4);

        gl.enableVertexAttribArray(this.aProgress);
        gl.vertexAttribPointer(this.aProgress, 1, gl.FLOAT, false, stride, 6 * 4);

        gl.enableVertexAttribArray(this.aColor);
        gl.vertexAttribPointer(this.aColor, 3, gl.FLOAT, false, stride, 7 * 4);

        gl.enableVertexAttribArray(this.aWeight);
        gl.vertexAttribPointer(this.aWeight, 1, gl.FLOAT, false, stride, 10 * 4);

        gl.enableVertexAttribArray(this.aOpacity);
        gl.vertexAttribPointer(this.aOpacity, 1, gl.FLOAT, false, stride, 11 * 4);

        // Pass 0: 地面投影锚线 (Z = 0)，精准锚定底层道路而不遮挡底图
        gl.uniform1f(this.uPassType, 0.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.vertexCount);

        // Pass 1: 适中高度 Z 轴悬浮半透动态流光光带
        gl.uniform1f(this.uPassType, 1.0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.vertexCount);

        gl.depthMask(true);

        this.map.triggerRepaint();
    }

    onRemove(map, gl) {
        if (this.program) gl.deleteProgram(this.program);
        if (this.vertexBuffer) gl.deleteBuffer(this.vertexBuffer);
        this.program = null;
        this.vertexBuffer = null;
        this.gl = null;
        this.map = null;
    }
}

// ==================== 起终点与多点 3D 立体模型 WebGL2 着色器 (3D Pin Model Shader) ====================
const vs_pin_3d = `#version 300 es
    in vec3 a_local_pos;     // 模型局部 3D 坐标 (x, y 为水平面, z >= 0 为垂直高度)
    in vec3 a_normal;        // 模型局部法线（地面面片复用 xy 作为 [-1, 1] UV）
    in float a_part_id;      // 0: 地面光环阴影, 1: 3D 主体实心网格, 2: 次级高光/悬浮核心, 3: 半透明全息光柱/光环
    in float a_param;        // 辅助高度/渐变归一化参数 [0, 1]

    uniform mat4 u_matrix;
    uniform vec2 u_anchor;          // 锚点墨卡托坐标 (x, y)
    uniform float u_scale_merc;     // 单个局部单位对应的墨卡托长度（屏幕像素恒定自适应）
    uniform float u_time;
    uniform float u_phase;          // 单点相位偏移（避免多点同步机械感）
    uniform float u_model_mode;     // 0: crystal_beacon, 1: holo_pillar, 2: cyber_pin
    uniform float u_tilt_rad;       // 俯视 0° 时的微倾立体补偿角（高 pitch 时自动归零）
    uniform float u_bearing_rad;    // 地图旋转方位角（使微倾始终朝向屏幕上方）

    out vec3 v_normal;
    out vec3 v_local_pos;
    out float v_part_id;
    out float v_param;
    out float v_height;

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
                    // 八面棱晶自转 + 轻盈上下悬浮
                    float spin = t * 1.15;
                    p.xy = rot2(spin) * p.xy;
                    n.xy = rot2(spin) * n.xy;
                    p.z += sin(t * 2.4) * 0.14;
                } else if (a_part_id < 2.5) {
                    // 内部能量环：倾斜 22° 并反向旋转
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
                    // 垂直连接光丝随棱晶轻幅伸缩
                    p.z *= (1.0 + sin(t * 2.4) * 0.08);
                }
            } else if (u_model_mode < 1.5) {
                // 模式 1: 立体光柱定位塔
                if (a_part_id < 1.5) {
                    // 六角基座缓慢旋转微光
                    float baseSpin = t * 0.35;
                    p.xy = rot2(baseSpin) * p.xy;
                    n.xy = rot2(baseSpin) * n.xy;
                } else if (a_part_id < 2.5) {
                    // 顶部悬浮脉冲光球：呼吸缩放 + 上下浮动
                    float orbPulse = 1.0 + 0.09 * sin(t * 3.6);
                    p *= orbPulse;
                    p.z += 2.75 + sin(t * 2.3) * 0.14;
                } else {
                    // 立体半透明光柱缓慢旋转
                    float beamSpin = -t * 0.55;
                    p.xy = rot2(beamSpin) * p.xy;
                    n.xy = rot2(beamSpin) * n.xy;
                }
            } else {
                // 模式 2: 3D 科技图钉
                float bob = sin(t * 2.2) * 0.09;
                float spin = t * 0.72;
                if (a_part_id < 1.5) {
                    // 金属主体与锥针轻幅悬浮自转
                    p.xy = rot2(spin) * p.xy;
                    n.xy = rot2(spin) * n.xy;
                    p.z += bob;
                } else if (a_part_id < 2.5) {
                    // 内嵌发光核心脉冲微胀
                    float coreScale = 1.0 + 0.06 * sin(t * 4.0);
                    p.xy = rot2(spin) * (p.xy * coreScale);
                    p.z = (p.z - 2.15) * coreScale + 2.15 + bob;
                    n.xy = rot2(spin) * n.xy;
                } else {
                    // 颈部能量环逆向微旋
                    p.xy = rot2(-t * 1.1) * p.xy;
                    n.xy = rot2(-t * 1.1) * n.xy;
                    p.z += bob;
                }
            }

            // 低俯仰角(0° 俯视)时，沿屏幕“上方”施加温和前倾透视补偿，保证 2D 视角也能看到立体造型
            if (u_tilt_rad > 0.001) {
                vec2 upDir = vec2(sin(u_bearing_rad), cos(u_bearing_rad));
                vec2 rightDir = vec2(cos(u_bearing_rad), -sin(u_bearing_rad));
                float uProj = dot(p.xy, upDir);
                float rProj = dot(p.xy, rightDir);
                float ct = cos(u_tilt_rad);
                float st = sin(u_tilt_rad);
                float uNew = uProj * ct + p.z * st;
                float zNew = -uProj * st + p.z * ct;
                p.xy = rightDir * rProj + upDir * uNew;
                p.z = max(zNew, 0.02);

                float nuProj = dot(n.xy, upDir);
                float nrProj = dot(n.xy, rightDir);
                float nuNew = nuProj * ct + n.z * st;
                float nzNew = -nuProj * st + n.z * ct;
                n.xy = rightDir * nrProj + upDir * nuNew;
                n.z = nzNew;
            }
        }

        // MapLibre Mercator 坐标系中 +x 向东, +y 向南, +z 向上
        vec3 worldPos = vec3(
            u_anchor.x + p.x * u_scale_merc,
            u_anchor.y - p.y * u_scale_merc,
            max(p.z, 0.0) * u_scale_merc
        );
        gl_Position = u_matrix * vec4(worldPos, 1.0);

        v_normal = n;
        v_local_pos = p;
        v_part_id = a_part_id;
        v_param = a_param;
        v_height = clamp(p.z / 3.4, 0.0, 1.0);
    }
`;

const fs_pin_3d = `#version 300 es
    precision highp float;

    in vec3 v_normal;
    in vec3 v_local_pos;
    in float v_part_id;
    in float v_param;
    in float v_height;

    uniform vec3 u_color;
    uniform float u_time;
    uniform float u_phase;
    uniform float u_model_mode;
    uniform float u_global_opacity;

    out vec4 fragColor;

    void main() {
        float t = u_time + u_phase;
        vec3 baseCol = u_color;
        vec3 brightCol = mix(baseCol, vec3(0.96, 0.99, 1.0), 0.72);
        vec3 deepCol = baseCol * 0.36;

        // ========== Part 0: 地面柔和投影 + 动态雷达扩散波 + 精准落点锚芯 ==========
        if (v_part_id < 0.5) {
            vec2 uv = v_normal.xy;
            float r = length(uv);
            if (r > 1.0) discard;

            // 1. 中心柔和接触阴影（稳固 3D 体积落地面感）
            float contactShadow = exp(-r * r * 11.5) * 0.52;

            // 2. 精确落点定位核 + 静态内环
            float centerPin = smoothstep(0.14, 0.03, r);
            float baseRing = smoothstep(0.055, 0.0, abs(r - 0.36));

            // 3. 双波段雷达脉冲扩散波
            float w1 = fract(t * 0.52);
            float r1 = smoothstep(0.055, 0.0, abs(r - (0.24 + w1 * 0.72))) * pow(1.0 - w1, 1.35);
            float w2 = fract(t * 0.52 + 0.5);
            float r2 = smoothstep(0.055, 0.0, abs(r - (0.24 + w2 * 0.72))) * pow(1.0 - w2, 1.35);
            float ripples = clamp(r1 + r2, 0.0, 1.0);

            // 4. 柔和径向底光晕
            float ambientGlow = exp(-r * 3.1) * 0.34;

            vec3 glowCol = mix(baseCol, brightCol, clamp(centerPin * 0.8 + ripples * 0.45 + baseRing * 0.35, 0.0, 1.0));
            float glowAlpha = clamp(centerPin * 0.92 + baseRing * 0.75 + ripples * 0.72 + ambientGlow, 0.0, 1.0);

            // 混合深色接触影与彩色发光环
            vec3 finalRgb = mix(vec3(0.02, 0.05, 0.11), glowCol, clamp(glowAlpha * 1.15, 0.0, 1.0));
            float finalAlpha = clamp(max(contactShadow, glowAlpha) * u_global_opacity, 0.0, 1.0);
            if (finalAlpha < 0.004) discard;
            fragColor = vec4(finalRgb * finalAlpha, finalAlpha);
            return;
        }

        // 三点工作室光照计算（暖主光 + 冷补光 + 轮廓边缘光）
        vec3 N = normalize(v_normal);
        vec3 L_key = normalize(vec3(0.58, -0.46, 0.82));
        vec3 L_fill = normalize(vec3(-0.68, 0.52, 0.42));
        vec3 V = normalize(vec3(0.0, -0.58, 0.82));
        vec3 H = normalize(L_key + V);

        float ndlKey = max(dot(N, L_key), 0.0);
        float ndlFill = max(dot(N, L_fill), 0.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.35);

        vec3 col = vec3(0.0);
        float alpha = 1.0;

        if (u_model_mode < 0.5) {
            // ---------- 模式 0: 悬浮棱晶信标 ----------
            if (v_part_id < 1.5) {
                // 八面体切面棱晶：锐利切面高光 + 内部结晶渐变 + 边缘霓虹轮廓
                float spec = pow(max(dot(N, H), 0.0), 34.0);
                float facetShade = 0.34 + ndlKey * 0.68 + ndlFill * 0.24;
                vec3 gradCol = mix(deepCol, baseCol, 0.45 + 0.55 * v_param);
                col = gradCol * facetShade;
                col += brightCol * (spec * 0.88 + fresnel * 0.58);
                // 顶部尖峰轻微内发光
                col += vec3(0.95, 0.99, 1.0) * smoothstep(0.75, 1.0, v_param) * 0.22;
                alpha = 0.96;
            } else if (v_part_id < 2.5) {
                // 倾斜悬浮能量环：流动扫光
                float ringFlow = 0.65 + 0.35 * sin(v_param * 12.56637 - t * 4.2);
                col = mix(baseCol, brightCol, 0.48 + 0.42 * ringFlow);
                col += vec3(1.0) * fresnel * 0.35;
                alpha = 0.88;
            } else {
                // 底部引力光丝
                float beamFade = (1.0 - v_param) * 0.65 + 0.35;
                col = mix(baseCol, brightCol, 0.55);
                alpha = 0.48 * beamFade;
            }
        } else if (u_model_mode < 1.5) {
            // ---------- 模式 1: 立体光柱定位塔 ----------
            if (v_part_id < 1.5) {
                // 六角金属科技基座
                float spec = pow(max(dot(N, H), 0.0), 24.0);
                vec3 metalBase = mix(vec3(0.11, 0.16, 0.26), baseCol, 0.58);
                col = metalBase * (0.42 + ndlKey * 0.62 + ndlFill * 0.22) + brightCol * (spec * 0.65 + fresnel * 0.42);
                alpha = 0.96;
            } else if (v_part_id < 2.5) {
                // 顶部悬浮脉冲核心球
                float spec = pow(max(dot(N, H), 0.0), 40.0);
                float pulse = 0.84 + 0.16 * sin(t * 3.8);
                col = mix(baseCol, brightCol, 0.42 + 0.35 * ndlKey) * pulse;
                col += vec3(1.0) * (spec * 0.95 + fresnel * 0.55);
                alpha = 0.98;
            } else {
                // 上升扫描全息光柱
                float scan = fract(v_param * 3.0 - t * 1.15);
                float scanBand = smoothstep(0.0, 0.22, scan) * (1.0 - smoothstep(0.28, 0.72, scan));
                float vertFade = smoothstep(0.0, 0.14, v_param) * (1.0 - smoothstep(0.76, 1.0, v_param));
                float rimBoost = 0.42 + 0.58 * fresnel;
                col = mix(baseCol, brightCol, clamp(scanBand * 0.75 + fresnel * 0.55, 0.0, 1.0));
                alpha = clamp((0.30 + scanBand * 0.42) * vertFade * rimBoost + 0.16 * vertFade, 0.0, 0.86);
            }
        } else {
            // ---------- 模式 2: 3D 科技图钉 ----------
            if (v_part_id < 1.5) {
                // 金属拉丝质感锥针 + 斜角图钉头部外壳
                float spec = pow(max(dot(N, H), 0.0), 46.0);
                float isNeedle = 1.0 - smoothstep(0.42, 0.52, v_param);
                vec3 needleMetal = mix(vec3(0.72, 0.79, 0.88), brightCol, 0.32);
                vec3 headShell = mix(deepCol * 1.2, baseCol, 0.62 + 0.38 * v_param);
                vec3 surfaceCol = mix(headShell, needleMetal, isNeedle * 0.78);
                col = surfaceCol * (0.36 + ndlKey * 0.68 + ndlFill * 0.25);
                col += mix(brightCol, vec3(1.0), 0.55) * (spec * 0.95 + fresnel * 0.48);
                alpha = 0.98;
            } else if (v_part_id < 2.5) {
                // 中心脉冲能量宝石核
                float spec = pow(max(dot(N, H), 0.0), 32.0);
                float pulse = 0.85 + 0.15 * sin(t * 4.0);
                col = mix(brightCol, vec3(1.0), 0.45 + 0.35 * ndlKey) * pulse;
                col += vec3(1.0) * (spec * 0.85 + fresnel * 0.40);
                alpha = 0.99;
            } else {
                // 颈部科技光环
                float shimmer = 0.65 + 0.35 * sin(v_param * 12.56637 + t * 3.0);
                col = mix(baseCol, brightCol, 0.55 * shimmer);
                alpha = 0.72 * (0.55 + 0.45 * fresnel);
            }
        }

        float finalAlpha = clamp(alpha * u_global_opacity, 0.0, 1.0);
        if (finalAlpha < 0.004) discard;
        fragColor = vec4(col * finalAlpha, finalAlpha);
    }
`;

/**
 * 程序化构建 3 种 3D 立体起终点模型网格数据（8 floats/vertex: px, py, pz, nx, ny, nz, partId, param）
 * 返回分通道绘制区间（ground / solid / fx），便于精确控制深度写入与半透明混合。
 */
function buildPin3DGeometryData(modeIndex) {
    const groundVerts = [];
    const solidVerts = [];
    const fxVerts = [];

    const pushVert = (arr, x, y, z, nx, ny, nz, partId, param) => {
        arr.push(x, y, z, nx, ny, nz, partId, param);
    };

    const pushFlatTri = (arr, a, b, c, partId, pA, pB, pC) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1.0;
        nx /= len; ny /= len; nz /= len;
        pushVert(arr, a[0], a[1], a[2], nx, ny, nz, partId, pA);
        pushVert(arr, b[0], b[1], b[2], nx, ny, nz, partId, pB);
        pushVert(arr, c[0], c[1], c[2], nx, ny, nz, partId, pC);
    };

    const addGroundQuad = (radius) => {
        const z = 0.015;
        const q = [
            [-radius, -radius, -1, -1],
            [ radius, -radius,  1, -1],
            [ radius,  radius,  1,  1],
            [-radius, -radius, -1, -1],
            [ radius,  radius,  1,  1],
            [-radius,  radius, -1,  1]
        ];
        for (let i = 0; i < q.length; i++) {
            pushVert(groundVerts, q[i][0], q[i][1], z, q[i][2], q[i][3], 1.0, 0.0, 0.0);
        }
    };

    const addLatheSurface = (targetArr, profile, segs, partId, smoothNormals = true) => {
        // profile: [[r, z, param], ...] from bottom to top
        const rings = [];
        for (let i = 0; i < profile.length; i++) {
            const [r, z, param] = profile[i];
            const prev = profile[Math.max(0, i - 1)];
            const next = profile[Math.min(profile.length - 1, i + 1)];
            const dr = next[0] - prev[0];
            const dz = next[1] - prev[1];
            const slen = Math.hypot(dr, dz) || 1.0;
            // 外法线径向与竖向分量
            const nr = dz / slen;
            const nz = -dr / slen;
            const ring = [];
            for (let s = 0; s <= segs; s++) {
                const ang = (s / segs) * Math.PI * 2.0;
                const ca = Math.cos(ang);
                const sa = Math.sin(ang);
                ring.push({
                    pos: [r * ca, r * sa, z],
                    n: [nr * ca, nr * sa, nz],
                    param,
                    u: s / segs
                });
            }
            rings.push(ring);
        }
        for (let i = 0; i < rings.length - 1; i++) {
            const r0 = rings[i];
            const r1 = rings[i + 1];
            for (let s = 0; s < segs; s++) {
                const a = r0[s], b = r0[s + 1], c = r1[s + 1], d = r1[s];
                if (smoothNormals) {
                    pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param);
                    pushVert(targetArr, b.pos[0], b.pos[1], b.pos[2], b.n[0], b.n[1], b.n[2], partId, b.param);
                    pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param);

                    pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param);
                    pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param);
                    pushVert(targetArr, d.pos[0], d.pos[1], d.pos[2], d.n[0], d.n[1], d.n[2], partId, d.param);
                } else {
                    pushFlatTri(targetArr, a.pos, b.pos, c.pos, partId, a.param, b.param, c.param);
                    pushFlatTri(targetArr, a.pos, c.pos, d.pos, partId, a.param, c.param, d.param);
                }
            }
        }
    };

    const addTorusRing = (targetArr, majorR, minorR, zCenter, majorSegs, minorSegs, partId) => {
        const grid = [];
        for (let i = 0; i <= majorSegs; i++) {
            const u = (i / majorSegs) * Math.PI * 2.0;
            const cu = Math.cos(u), su = Math.sin(u);
            const row = [];
            for (let j = 0; j <= minorSegs; j++) {
                const v = (j / minorSegs) * Math.PI * 2.0;
                const cv = Math.cos(v), sv = Math.sin(v);
                const r = majorR + minorR * cv;
                row.push({
                    pos: [r * cu, r * su, zCenter + minorR * sv],
                    n: [cv * cu, cv * su, sv],
                    param: i / majorSegs
                });
            }
            grid.push(row);
        }
        for (let i = 0; i < majorSegs; i++) {
            for (let j = 0; j < minorSegs; j++) {
                const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
                pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param);
                pushVert(targetArr, b.pos[0], b.pos[1], b.pos[2], b.n[0], b.n[1], b.n[2], partId, b.param);
                pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param);

                pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param);
                pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param);
                pushVert(targetArr, d.pos[0], d.pos[1], d.pos[2], d.n[0], d.n[1], d.n[2], partId, d.param);
            }
        }
    };

    const addSphere = (targetArr, radius, zCenter, lonSegs, latSegs, partId) => {
        const grid = [];
        for (let lat = 0; lat <= latSegs; lat++) {
            const theta = (lat / latSegs) * Math.PI;
            const st = Math.sin(theta), ct = Math.cos(theta);
            const row = [];
            for (let lon = 0; lon <= lonSegs; lon++) {
                const phi = (lon / lonSegs) * Math.PI * 2.0;
                const nx = st * Math.cos(phi);
                const ny = st * Math.sin(phi);
                const nz = ct;
                row.push({
                    pos: [nx * radius, ny * radius, zCenter + nz * radius],
                    n: [nx, ny, nz],
                    param: 1.0 - lat / latSegs
                });
            }
            grid.push(row);
        }
        for (let lat = 0; lat < latSegs; lat++) {
            for (let lon = 0; lon < lonSegs; lon++) {
                const a = grid[lat][lon], b = grid[lat + 1][lon], c = grid[lat + 1][lon + 1], d = grid[lat][lon + 1];
                pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param);
                pushVert(targetArr, b.pos[0], b.pos[1], b.pos[2], b.n[0], b.n[1], b.n[2], partId, b.param);
                pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param);

                pushVert(targetArr, a.pos[0], a.pos[1], a.pos[2], a.n[0], a.n[1], a.n[2], partId, a.param);
                pushVert(targetArr, c.pos[0], c.pos[1], c.pos[2], c.n[0], c.n[1], c.n[2], partId, c.param);
                pushVert(targetArr, d.pos[0], d.pos[1], d.pos[2], d.n[0], d.n[1], d.n[2], partId, d.param);
            }
        }
    };

    // 地面投影与雷达脉冲面片（3 种模式共用）
    addGroundQuad(1.62);

    if (modeIndex === 0) {
        // ========== 模式 0: 悬浮发光棱晶信标 (crystal_beacon) ==========
        // 1. 切面八面体主棱晶（6 棱切面，锐利宝石高光）
        const sides = 6;
        const waistR = 0.74;
        const bottomApex = [0, 0, 0.58];
        const topApex = [0, 0, 3.22];
        const waistZ = 1.78;
        const ringPts = [];
        for (let i = 0; i < sides; i++) {
            const ang = (i / sides) * Math.PI * 2.0;
            ringPts.push([Math.cos(ang) * waistR, Math.sin(ang) * waistR, waistZ]);
        }
        for (let i = 0; i < sides; i++) {
            const p0 = ringPts[i];
            const p1 = ringPts[(i + 1) % sides];
            // 下切面
            pushFlatTri(solidVerts, bottomApex, p1, p0, 1.0, 0.05, 0.55, 0.55);
            // 上切面
            pushFlatTri(solidVerts, p0, p1, topApex, 1.0, 0.55, 0.55, 1.0);
        }
        // 2. 倾斜旋转能量光环 (partId = 2.0，坐标绕原点，在 VS 中平移至 z = 1.65)
        addTorusRing(fxVerts, 1.06, 0.075, 0.0, 24, 8, 2.0);
        // 3. 垂直锚定引力光丝 (partId = 3.0)
        addLatheSurface(fxVerts, [
            [0.09, 0.02, 0.0],
            [0.04, 0.72, 1.0]
        ], 8, 3.0, true);
    } else if (modeIndex === 1) {
        // ========== 模式 1: 立体光柱定位塔 (holo_pillar) ==========
        // 1. 六角科技基座 (solid, partId = 1.0)
        addLatheSurface(solidVerts, [
            [0.92, 0.02, 0.0],
            [0.86, 0.16, 0.35],
            [0.64, 0.30, 0.72],
            [0.54, 0.32, 1.0],
            [0.0,  0.32, 1.0]
        ], 6, 1.0, false);
        // 2. 顶部悬浮脉冲光球 (solid, partId = 2.0，球心在原点，VS 中抬升至 z = 2.75)
        addSphere(solidVerts, 0.46, 0.0, 16, 10, 2.0);
        // 3. 上升能量全息光柱 (fx, partId = 3.0)
        addLatheSurface(fxVerts, [
            [0.54, 0.24, 0.0],
            [0.45, 0.95, 0.33],
            [0.36, 1.80, 0.66],
            [0.24, 2.58, 1.0]
        ], 18, 3.0, true);
    } else {
        // ========== 模式 2: 3D 科技图钉模型 (cyber_pin) ==========
        // 1. 立体锥形金属针 + 斜角倒角图钉外壳 (solid, partId = 1.0)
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
        ], 20, 1.0, true);
        // 2. 图钉顶部内嵌脉动高亮能量芯 (solid, partId = 2.0)
        addSphere(solidVerts, 0.44, 2.15, 14, 10, 2.0);
        // 3. 颈部科技装饰光环 (fx, partId = 3.0)
        addTorusRing(fxVerts, 0.62, 0.065, 1.48, 22, 8, 3.0);
    }

    const groundCount = groundVerts.length / 8;
    const solidCount = solidVerts.length / 8;
    const fxCount = fxVerts.length / 8;
    const combined = new Float32Array(groundVerts.length + solidVerts.length + fxVerts.length);
    combined.set(groundVerts, 0);
    combined.set(solidVerts, groundVerts.length);
    combined.set(fxVerts, groundVerts.length + solidVerts.length);

    return {
        data: combined,
        groundOffset: 0,
        groundCount,
        solidOffset: groundCount,
        solidCount,
        fxOffset: groundCount + solidCount,
        fxCount
    };
}

/**
 * PinModel3DShaderLayer - MapLibre 原生 3D WebGL2 起终点与多点立体模型图层
 * 支持 3 种可热切换的 3D 造型：
 *   0 / 'crystal_beacon' : 悬浮棱晶信标
 *   1 / 'holo_pillar'    : 立体光柱定位塔
 *   2 / 'cyber_pin'      : 3D 科技图钉
 */
class PinModel3DShaderLayer {
    constructor(options = {}) {
        this.id = options.id || 'route-pins-3d-shader-layer';
        this.type = 'custom';
        this.renderingMode = '3d';
        this.vs = options.vs || vs_pin_3d;
        this.fs = options.fs || fs_pin_3d;
        this.baseRadiusPx = options.baseRadiusPx || 15.0;
        this.modelMode = PinModel3DShaderLayer.resolveModeIndex(options.modelMode);
        this.globalOpacity = options.globalOpacity !== undefined ? options.globalOpacity : 1.0;

        this.pins = [];
        this.map = null;
        this.gl = null;
        this.program = null;
        this.modeBuffers = [null, null, null];
        this.startTime = performance.now();
        this.visible = true;
        this.reducedMotion = (typeof window !== 'undefined' && window.matchMedia)
            ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
            : false;
    }

    static resolveModeIndex(mode) {
        if (typeof mode === 'number' && Number.isFinite(mode)) {
            return Math.max(0, Math.min(2, Math.round(mode)));
        }
        const key = String(mode || 'crystal_beacon').trim().toLowerCase();
        if (key === 'holo_pillar') return 1;
        if (key === 'cyber_pin') return 2;
        return 0;
    }

    static parseHexColor(hex, fallback = [0.06, 0.72, 0.51]) {
        if (Array.isArray(hex) && hex.length >= 3) {
            return [Number(hex[0]) || 0, Number(hex[1]) || 0, Number(hex[2]) || 0];
        }
        if (typeof hex !== 'string') return fallback;
        const clean = hex.trim().replace(/^#/, '');
        if (clean.length === 3) {
            return [
                parseInt(clean[0] + clean[0], 16) / 255,
                parseInt(clean[1] + clean[1], 16) / 255,
                parseInt(clean[2] + clean[2], 16) / 255
            ];
        }
        if (clean.length === 6) {
            return [
                parseInt(clean.slice(0, 2), 16) / 255,
                parseInt(clean.slice(2, 4), 16) / 255,
                parseInt(clean.slice(4, 6), 16) / 255
            ];
        }
        return fallback;
    }

    static lngLatToMercator(lng, lat) {
        if (typeof maplibregl !== 'undefined' && maplibregl.MercatorCoordinate && maplibregl.MercatorCoordinate.fromLngLat) {
            return maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
        }
        const x = (180 + lng) / 360;
        const sinLat = Math.sin((lat * Math.PI) / 180);
        const y = 0.5 - (0.25 * Math.log((1 + sinLat) / (1 - sinLat))) / Math.PI;
        return { x, y, z: 0 };
    }

    setModelMode(mode) {
        const nextMode = PinModel3DShaderLayer.resolveModeIndex(mode);
        if (this.modelMode !== nextMode) {
            this.modelMode = nextMode;
            if (this.map) this.map.triggerRepaint();
        }
    }

    setGlobalOpacity(opacity) {
        const next = Math.max(0.0, Math.min(1.0, Number(opacity)));
        if (!isNaN(next)) {
            this.globalOpacity = next;
            if (this.map) this.map.triggerRepaint();
        }
    }

    setPins(pins) {
        if (!Array.isArray(pins)) {
            this.pins = [];
        } else {
            this.pins = pins
                .filter(p => p && Number.isFinite(Number(p.lng)) && Number.isFinite(Number(p.lat)))
                .map((p, idx) => {
                    const lng = Number(p.lng);
                    const lat = Number(p.lat);
                    const merc = PinModel3DShaderLayer.lngLatToMercator(lng, lat);
                    const isPrimary = p.type === 'start' || p.type === 'end';
                    return {
                        id: p.id || `pin_${idx}`,
                        type: p.type || 'pin',
                        lng,
                        lat,
                        mercX: merc.x,
                        mercY: merc.y,
                        color: PinModel3DShaderLayer.parseHexColor(p.color, isPrimary ? [0.06, 0.72, 0.51] : [0.22, 0.74, 0.97]),
                        scale: p.scale !== undefined ? Number(p.scale) : (isPrimary ? 1.05 : 0.86),
                        phase: p.phase !== undefined ? Number(p.phase) : (idx * 1.17)
                    };
                });
        }
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    clear() {
        this.setPins([]);
    }

    initModeBuffers(gl) {
        for (let m = 0; m < 3; m++) {
            const geom = buildPin3DGeometryData(m);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, geom.data, gl.STATIC_DRAW);
            this.modeBuffers[m] = {
                buffer: buf,
                groundOffset: geom.groundOffset,
                groundCount: geom.groundCount,
                solidOffset: geom.solidOffset,
                solidCount: geom.solidCount,
                fxOffset: geom.fxOffset,
                fxCount: geom.fxCount
            };
        }
    }

    onAdd(map, gl) {
        this.map = map;
        this.gl = gl;

        const vsShader = gl.createShader(gl.VERTEX_SHADER);
        gl.shaderSource(vsShader, this.vs);
        gl.compileShader(vsShader);
        if (!gl.getShaderParameter(vsShader, gl.COMPILE_STATUS)) {
            console.error('PinModel3DShaderLayer VS Error:', gl.getShaderInfoLog(vsShader));
        }

        const fsShader = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(fsShader, this.fs);
        gl.compileShader(fsShader);
        if (!gl.getShaderParameter(fsShader, gl.COMPILE_STATUS)) {
            console.error('PinModel3DShaderLayer FS Error:', gl.getShaderInfoLog(fsShader));
        }

        this.program = gl.createProgram();
        gl.attachShader(this.program, vsShader);
        gl.attachShader(this.program, fsShader);
        gl.linkProgram(this.program);
        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('PinModel3DShaderLayer Link Error:', gl.getProgramInfoLog(this.program));
        }

        this.aLocalPos = gl.getAttribLocation(this.program, 'a_local_pos');
        this.aNormal = gl.getAttribLocation(this.program, 'a_normal');
        this.aPartId = gl.getAttribLocation(this.program, 'a_part_id');
        this.aParam = gl.getAttribLocation(this.program, 'a_param');

        this.uMatrix = gl.getUniformLocation(this.program, 'u_matrix');
        this.uAnchor = gl.getUniformLocation(this.program, 'u_anchor');
        this.uScaleMerc = gl.getUniformLocation(this.program, 'u_scale_merc');
        this.uTime = gl.getUniformLocation(this.program, 'u_time');
        this.uPhase = gl.getUniformLocation(this.program, 'u_phase');
        this.uModelMode = gl.getUniformLocation(this.program, 'u_model_mode');
        this.uTiltRad = gl.getUniformLocation(this.program, 'u_tilt_rad');
        this.uBearingRad = gl.getUniformLocation(this.program, 'u_bearing_rad');
        this.uColor = gl.getUniformLocation(this.program, 'u_color');
        this.uGlobalOpacity = gl.getUniformLocation(this.program, 'u_global_opacity');

        this.initModeBuffers(gl);
    }

    render(gl, matrix) {
        if (!this.program || !this.visible || this.pins.length === 0) return;
        if (this.map && this.map.getLayoutProperty && this.map.getLayoutProperty(this.id, 'visibility') === 'none') {
            return;
        }

        const mesh = this.modeBuffers[this.modelMode] || this.modeBuffers[0];
        if (!mesh || !mesh.buffer) return;

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uMatrix, false, matrix);

        const zoom = this.map && this.map.getZoom ? this.map.getZoom() : 12;
        const pitch = this.map && this.map.getPitch ? this.map.getPitch() : 0;
        const bearing = this.map && this.map.getBearing ? this.map.getBearing() : 0;

        // 屏幕恒定像素尺度自适应（高缩放略微增大细节感）
        const zoomFactor = Math.max(0.82, Math.min(1.22, 0.72 + zoom * 0.03));
        const pixelSize = 1.0 / (512.0 * Math.pow(2.0, zoom));
        const baseScaleMerc = pixelSize * this.baseRadiusPx * zoomFactor;

        // 0° 俯视时给予温和立体前倾补偿，pitch >= 24° 时平滑过渡为 100% 垂直 3D 世界坐标
        const pitchBlend = Math.max(0.0, Math.min(1.0, pitch / 24.0));
        const smoothBlend = pitchBlend * pitchBlend * (3.0 - 2.0 * pitchBlend);
        const tiltRad = 0.56 * (1.0 - smoothBlend);
        const bearingRad = (bearing * Math.PI) / 180.0;

        const elapsed = this.reducedMotion ? 1.15 : ((performance.now() - this.startTime) / 1000.0);

        gl.uniform1f(this.uTime, elapsed);
        gl.uniform1f(this.uModelMode, this.modelMode);
        gl.uniform1f(this.uTiltRad, tiltRad);
        gl.uniform1f(this.uBearingRad, bearingRad);
        gl.uniform1f(this.uGlobalOpacity, this.globalOpacity);

        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
        const stride = 8 * Float32Array.BYTES_PER_ELEMENT;

        gl.enableVertexAttribArray(this.aLocalPos);
        gl.vertexAttribPointer(this.aLocalPos, 3, gl.FLOAT, false, stride, 0);

        gl.enableVertexAttribArray(this.aNormal);
        gl.vertexAttribPointer(this.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);

        gl.enableVertexAttribArray(this.aPartId);
        gl.vertexAttribPointer(this.aPartId, 1, gl.FLOAT, false, stride, 6 * 4);

        gl.enableVertexAttribArray(this.aParam);
        gl.vertexAttribPointer(this.aParam, 1, gl.FLOAT, false, stride, 7 * 4);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);

        // Pass 1: 地面投影与雷达光波（不写深度，确保紧贴地面且不遮挡立柱针尖）
        gl.depthMask(false);
        for (let i = 0; i < this.pins.length; i++) {
            const p = this.pins[i];
            gl.uniform2f(this.uAnchor, p.mercX, p.mercY);
            gl.uniform1f(this.uScaleMerc, baseScaleMerc * p.scale);
            gl.uniform1f(this.uPhase, p.phase);
            gl.uniform3fv(this.uColor, p.color);
            if (mesh.groundCount > 0) {
                gl.drawArrays(gl.TRIANGLES, mesh.groundOffset, mesh.groundCount);
            }
        }

        // Pass 2: 实心 3D 主体网格（开启深度写入，确保真实 3D 前后遮挡关系）
        gl.depthMask(true);
        for (let i = 0; i < this.pins.length; i++) {
            const p = this.pins[i];
            gl.uniform2f(this.uAnchor, p.mercX, p.mercY);
            gl.uniform1f(this.uScaleMerc, baseScaleMerc * p.scale);
            gl.uniform1f(this.uPhase, p.phase);
            gl.uniform3fv(this.uColor, p.color);
            if (mesh.solidCount > 0) {
                gl.drawArrays(gl.TRIANGLES, mesh.solidOffset, mesh.solidCount);
            }
        }

        // Pass 3: 半透明全息光柱 / 旋转光环 / 引力丝（开启深度测试但关闭深度写入）
        gl.depthMask(false);
        for (let i = 0; i < this.pins.length; i++) {
            const p = this.pins[i];
            gl.uniform2f(this.uAnchor, p.mercX, p.mercY);
            gl.uniform1f(this.uScaleMerc, baseScaleMerc * p.scale);
            gl.uniform1f(this.uPhase, p.phase);
            gl.uniform3fv(this.uColor, p.color);
            if (mesh.fxCount > 0) {
                gl.drawArrays(gl.TRIANGLES, mesh.fxOffset, mesh.fxCount);
            }
        }

        // 恢复默认深度写入状态
        gl.depthMask(true);

        if (!this.reducedMotion && this.map) {
            this.map.triggerRepaint();
        }
    }

    onRemove(map, gl) {
        if (this.program) gl.deleteProgram(this.program);
        for (let m = 0; m < this.modeBuffers.length; m++) {
            if (this.modeBuffers[m] && this.modeBuffers[m].buffer) {
                gl.deleteBuffer(this.modeBuffers[m].buffer);
            }
            this.modeBuffers[m] = null;
        }
        this.program = null;
        this.gl = null;
        this.map = null;
    }
}

// 挂载到全局
if (typeof window !== 'undefined') {
    window.vs1 = typeof vs1 !== 'undefined' ? vs1 : null;
    window.fs1 = typeof fs1 !== 'undefined' ? fs1 : null;
    window.vs2 = typeof vs2 !== 'undefined' ? vs2 : null;
    window.fs2 = typeof fs2 !== 'undefined' ? fs2 : null;
    window.vs_orb = typeof vs_orb !== 'undefined' ? vs_orb : null;
    window.fs_orb = typeof fs_orb !== 'undefined' ? fs_orb : null;
    window.vs5 = vs5;
    window.fs5 = fs5;
    window.RollingDashLineLayer = RollingDashLineLayer;

    // 导航专属 Shader 与 WebGL CustomLayer
    window.vs_nav_line = vs_nav_line;
    window.fs_nav_line = fs_nav_line;
    window.NavSegmentLineLayer = NavSegmentLineLayer;
    window.vs_nav_node = vs_nav_node;
    window.fs_nav_node = fs_nav_node;
    window.NavNodeBeaconLayer = NavNodeBeaconLayer;

    // 区域边界动态发光 Shader 与 WebGL CustomLayer
    window.vs_boundary_glow = vs_boundary_glow;
    window.fs_boundary_glow = fs_boundary_glow;
    window.BoundaryGlowLayer = BoundaryGlowLayer;

    // 规划路径动态流光 Shader 与 WebGL CustomLayer
    window.vs_route_flow = vs_route_flow;
    window.fs_route_flow = fs_route_flow;
    window.RouteFlowShaderLayer = RouteFlowShaderLayer;

    // 起终点与多点 3D 立体模型 Shader 与 WebGL2 CustomLayer
    window.vs_pin_3d = vs_pin_3d;
    window.fs_pin_3d = fs_pin_3d;
    window.buildPin3DGeometryData = buildPin3DGeometryData;
    window.PinModel3DShaderLayer = PinModel3DShaderLayer;
}