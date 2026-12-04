/**
 * 浅水方程流体模拟着色器模块
 * Shallow Water Equations (SWE) Fluid Simulation & Natural Water Rendering Shaders
 *
 * 包含：
 * 1. createFluxShader        - 虚拟管道模型通量更新（可调阻尼、严格边界条件）
 * 2. createWaterShader       - 质量守恒水深更新（纵横比校准椭圆形下坡注水核）
 * 3. createWetnessShader     - 地形浸湿/自然风干场（兼容旧名 createPollutionShader）
 * 4. createTerrainMaterial   - 世界空间光照 + DOM 影像 + 真实浸湿岸线地形材质
 * 5. createWaterRenderMaterial - 清澈自然水体材质（手动双线性采样、纵横比校准法线、
 *                                通量流速平流波纹、Beer-Lambert 折射吸收、菲涅尔反射与泡沫）
 */
import * as THREE from 'three';

const FULLSCREEN_VERTEX_SHADER = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

// 1. 通量计算着色器 - 根据水面高度差更新四向管道通量
export function createFluxShader() {
    return {
        vertexShader: FULLSCREEN_VERTEX_SHADER,
        fragmentShader: `
            precision highp float;

            uniform sampler2D uWaterTex;      // 当前水深场 (r: 水深)
            uniform sampler2D uHeightTex;     // 地形高度场 (r: 归一化高程)
            uniform sampler2D uFluxTex;       // 上一帧四向通量 (r:右, g:左, b:上/+v, a:下/-v)
            uniform vec2 uResolution;         // 纹理分辨率
            uniform float uDt;                // 时间步长
            uniform float uGravity;           // 重力加速度
            uniform float uPipeArea;          // 管道横截面积
            uniform float uPipeLength;        // 管道长度
            uniform float uDamping;           // 流体粘性阻尼 (0.95 ~ 0.998)

            varying vec2 vUv;

            void main() {
                vec2 texel = 1.0 / uResolution;

                float h0 = texture2D(uWaterTex, vUv).r;
                float B0 = texture2D(uHeightTex, vUv).r;
                float surface0 = h0 + B0;

                vec2 uvR = vUv + vec2(texel.x, 0.0);
                vec2 uvL = vUv - vec2(texel.x, 0.0);
                vec2 uvT = vUv + vec2(0.0, texel.y);
                vec2 uvB = vUv - vec2(0.0, texel.y);

                // 严格像素中心边界判定（消除边沿回流伪影）
                bool validR = uvR.x < 1.0;
                bool validL = uvL.x > 0.0;
                bool validT = uvT.y < 1.0;
                bool validB = uvB.y > 0.0;

                float surfaceR = validR ? (texture2D(uWaterTex, uvR).r + texture2D(uHeightTex, uvR).r) : surface0;
                float surfaceL = validL ? (texture2D(uWaterTex, uvL).r + texture2D(uHeightTex, uvL).r) : surface0;
                float surfaceT = validT ? (texture2D(uWaterTex, uvT).r + texture2D(uHeightTex, uvT).r) : surface0;
                float surfaceB = validB ? (texture2D(uWaterTex, uvB).r + texture2D(uHeightTex, uvB).r) : surface0;

                vec4 flux0 = texture2D(uFluxTex, vUv);

                float L = max(uPipeLength, 1e-4);
                float dt = max(uDt, 1e-6);
                float coeff = dt * uPipeArea * uGravity / L;
                float damping = clamp(uDamping, 0.90, 0.9995);

                float fR = validR ? max(0.0, (flux0.r + coeff * (surface0 - surfaceR)) * damping) : 0.0;
                float fL = validL ? max(0.0, (flux0.g + coeff * (surface0 - surfaceL)) * damping) : 0.0;
                float fT = validT ? max(0.0, (flux0.b + coeff * (surface0 - surfaceT)) * damping) : 0.0;
                float fB = validB ? max(0.0, (flux0.a + coeff * (surface0 - surfaceB)) * damping) : 0.0;

                // 质量守恒缩放：总流出不得超过本单元格可用水量
                float totalOut = fR + fL + fT + fB;
                float maxOut = h0 * L * L / dt;

                if (totalOut > maxOut && totalOut > 1e-10) {
                    float scale = maxOut / totalOut;
                    fR *= scale;
                    fL *= scale;
                    fT *= scale;
                    fB *= scale;
                }

                gl_FragColor = vec4(fR, fL, fT, fB);
            }
        `
    };
}

// 2. 水深更新着色器 - 根据净通量与多点注水核更新水深
export function createWaterShader() {
    return {
        vertexShader: FULLSCREEN_VERTEX_SHADER,
        fragmentShader: `
            precision highp float;

            uniform sampler2D uWaterTex;      // 当前水深场
            uniform sampler2D uFluxTex;       // 本步通量场
            uniform vec2 uResolution;         // 纹理分辨率
            uniform float uTerrainAspect;     // 地形高宽比 (height / width)
            uniform float uDt;                // 时间步长
            uniform float uPipeLength;        // 管道长度
            uniform float uEvaporation;       // 蒸发保留因子 (1.0 不蒸发, <1.0 蒸发)

            // 交互注水参数（支持多点累积）
            uniform bool uInjectActive;       // 是否正在注水
            uniform vec2 uInjectPos;          // 注水位置 (数据贴图 UV)
            uniform float uInjectRadius;      // 注水半径（按宽归一化）
            uniform float uInjectAmount;      // 注水速率
            uniform vec2 uSlopeDir;           // 地形下坡方向（已按纵横比归一化）

            varying vec2 vUv;

            void main() {
                vec2 texel = 1.0 / uResolution;

                float h0 = texture2D(uWaterTex, vUv).r;
                vec4 flux0 = texture2D(uFluxTex, vUv);

                vec2 uvR = vUv + vec2(texel.x, 0.0);
                vec2 uvL = vUv - vec2(texel.x, 0.0);
                vec2 uvT = vUv + vec2(0.0, texel.y);
                vec2 uvB = vUv - vec2(0.0, texel.y);

                // 邻居流入通量（严格像素中心边界）
                float fInR = uvR.x < 1.0 ? texture2D(uFluxTex, uvR).g : 0.0;
                float fInL = uvL.x > 0.0 ? texture2D(uFluxTex, uvL).r : 0.0;
                float fInT = uvT.y < 1.0 ? texture2D(uFluxTex, uvT).a : 0.0;
                float fInB = uvB.y > 0.0 ? texture2D(uFluxTex, uvB).b : 0.0;

                float fOut = flux0.r + flux0.g + flux0.b + flux0.a;
                float L = max(uPipeLength, 1e-4);
                float dV = (fInR + fInL + fInT + fInB - fOut) * uDt;
                float newH = h0 + dV / (L * L);

                // 纵横比校准的椭圆形下坡注水核（修复原 perpDist 未使用与拉伸问题）
                if (uInjectActive) {
                    vec2 rawDelta = vUv - uInjectPos;
                    vec2 metricDelta = vec2(rawDelta.x, rawDelta.y * uTerrainAspect);

                    float baseRadius = max(uInjectRadius, 1e-4);
                    float slopeLen = length(uSlopeDir);
                    float ellipDist;

                    if (slopeLen > 0.1) {
                        vec2 dir = uSlopeDir / slopeLen;
                        float along = dot(metricDelta, dir);
                        float perp = length(metricDelta - along * dir);
                        // 沿下坡方向拉长、上坡方向收敛，模拟自然倾泻水流
                        float rAlong = along >= 0.0 ? baseRadius * 1.45 : baseRadius * 0.85;
                        ellipDist = length(vec2(along / rAlong, perp / baseRadius));
                    } else {
                        ellipDist = length(metricDelta) / baseRadius;
                    }

                    // C1 平滑钟形注水轮廓，避免尖峰引起数值震荡
                    float kernel = smoothstep(1.0, 0.0, ellipDist);
                    newH += kernel * uInjectAmount * uDt * 0.12;
                }

                newH = max(0.0, newH) * clamp(uEvaporation, 0.99, 1.0);
                if (newH < 1e-7) newH = 0.0;

                gl_FragColor = vec4(newH, 0.0, 0.0, 1.0);
            }
        `
    };
}

// 3. 地形浸湿/水痕场着色器 - 记录水流经过的湿润区域并缓慢风干
export function createWetnessShader() {
    return {
        vertexShader: FULLSCREEN_VERTEX_SHADER,
        fragmentShader: `
            precision highp float;

            uniform sampler2D uWetTex;        // 当前湿润度纹理
            uniform sampler2D uWaterTex;      // 当前水深纹理
            uniform float uWetRate;           // 浸湿速率
            uniform float uDryRate;           // 自然风干速率

            varying vec2 vUv;

            void main() {
                float currentWet = texture2D(uWetTex, vUv).r;
                float waterDepth = texture2D(uWaterTex, vUv).r;

                float minWetDepth = 0.00015;
                float newWet = currentWet;

                if (waterDepth > minWetDepth) {
                    float depthFactor = smoothstep(minWetDepth, minWetDepth * 12.0, waterDepth);
                    newWet = min(1.0, currentWet + uWetRate * depthFactor);
                } else {
                    newWet = max(0.0, currentWet - uDryRate);
                }

                gl_FragColor = vec4(newWet, 0.0, 0.0, 1.0);
            }
        `
    };
}

// 兼容旧名称导出
export const createPollutionShader = createWetnessShader;

// 4. 地形材质 - 世界空间光照 + DOM 正射影像 + 岸线真实浸湿质感
export function createTerrainMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            uWetTex: { value: null },
            uWaterTex: { value: null },
            uTerrainTex: { value: null },
            uHasTerrainTex: { value: 1.0 },
            uResolution: { value: new THREE.Vector2(128, 128) },
            uTerrainColor: { value: new THREE.Color(0x4b634b) },
            uLightDir: { value: new THREE.Vector3(0.55, 0.82, 0.45).normalize() },
            uSunColor: { value: new THREE.Color(0xfff4df) },
            uSkyColor: { value: new THREE.Color(0x7ca7d4) },
            uGroundColor: { value: new THREE.Color(0x28322b) }
        },
        vertexShader: `
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec2 vUv;

            void main() {
                // 修复原 normalMatrix（相机空间）与世界空间光照错位的问题
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vWorldPos = worldPos.xyz;
                vUv = uv;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: `
            precision highp float;

            uniform sampler2D uWetTex;
            uniform sampler2D uWaterTex;
            uniform sampler2D uTerrainTex;
            uniform float uHasTerrainTex;
            uniform vec2 uResolution;
            uniform vec3 uTerrainColor;
            uniform vec3 uLightDir;
            uniform vec3 uSunColor;
            uniform vec3 uSkyColor;
            uniform vec3 uGroundColor;

            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec2 vUv;

            float sampleBilinearR(sampler2D tex, vec2 uv, vec2 res) {
                vec2 p = uv * res - 0.5;
                vec2 f = fract(p);
                vec2 minUv = 0.5 / res;
                vec2 maxUv = 1.0 - minUv;
                vec2 base = (floor(p) + 0.5) / res;
                vec2 stepUv = 1.0 / res;

                float a = texture2D(tex, clamp(base, minUv, maxUv)).r;
                float b = texture2D(tex, clamp(base + vec2(stepUv.x, 0.0), minUv, maxUv)).r;
                float c = texture2D(tex, clamp(base + vec2(0.0, stepUv.y), minUv, maxUv)).r;
                float d = texture2D(tex, clamp(base + stepUv, minUv, maxUv)).r;
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }

            void main() {
                vec2 flippedUV = vec2(vUv.x, 1.0 - vUv.y);

                vec3 albedo = uTerrainColor;
                if (uHasTerrainTex > 0.5) {
                    albedo = texture2D(uTerrainTex, flippedUV).rgb;
                }

                // 结合当前水深与残留湿润场实现真实岸线浸湿变暗
                float waterDepth = sampleBilinearR(uWaterTex, flippedUV, uResolution);
                float residualWet = sampleBilinearR(uWetTex, flippedUV, uResolution);
                float wetFactor = clamp(max(smoothstep(0.00015, 0.004, waterDepth), smoothstep(0.01, 0.45, residualWet)), 0.0, 1.0);

                // 湿润岩石/土壤物理表现：明度下降、饱和度轻微提高
                float luma = dot(albedo, vec3(0.299, 0.587, 0.114));
                vec3 saturated = mix(vec3(luma), albedo, 1.18);
                vec3 wetAlbedo = saturated * 0.56;
                vec3 surfaceAlbedo = mix(albedo, wetAlbedo, wetFactor);

                vec3 N = normalize(vWorldNormal);
                vec3 L = normalize(uLightDir);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 H = normalize(L + V);

                // 暖阳光漫反射 + 冷暖半球环境补光
                float ndl = max(dot(N, L), 0.0);
                vec3 hemiFill = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5) * 0.42;
                vec3 directLight = uSunColor * (ndl * 0.85);

                // 湿润露岸区域的微弱水膜高光
                float wetSpec = pow(max(dot(N, H), 0.0), 48.0) * wetFactor * (1.0 - smoothstep(0.0005, 0.004, waterDepth)) * 0.22;

                vec3 color = surfaceAlbedo * (hemiFill + directLight) + uSunColor * wetSpec;
                gl_FragColor = vec4(color, 1.0);

                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
}

// 5. 清澈自然水体渲染材质
export function createWaterRenderMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            uWaterTex: { value: null },
            uFluxTex: { value: null },
            uHeightTex: { value: null },
            uDomTex: { value: null },
            uHasDomTex: { value: 1.0 },
            uHeightScale: { value: 1.0 },
            uTerrainSize: { value: 10.0 },
            uTerrainAspect: { value: 1.0 },
            uResolution: { value: new THREE.Vector2(128, 128) },
            uTime: { value: 0.0 },
            uShallowColor: { value: new THREE.Color(0x52c7d4) },   // 清澈浅滩青碧色
            uDeepColor: { value: new THREE.Color(0x0a3d5e) },      // 深潭湖蓝色
            uSkyZenith: { value: new THREE.Color(0x6da8e0) },      // 天顶反射蓝
            uSkyHorizon: { value: new THREE.Color(0xdaf0ff) },     // 地平线淡晴天光
            uSunColor: { value: new THREE.Color(0xfff6e5) },       // 暖日光高光
            uLightDir: { value: new THREE.Vector3(0.55, 0.82, 0.45).normalize() },
            uMaxDepth: { value: 0.06 },
            uWaveStrength: { value: 0.65 },
            uFoamIntensity: { value: 0.75 },
            uClarity: { value: 0.85 }
        },
        vertexShader: `
            uniform sampler2D uWaterTex;
            uniform sampler2D uHeightTex;
            uniform vec2 uResolution;
            uniform float uHeightScale;

            varying vec2 vUv;
            varying vec3 vWorldPos;

            float sampleBilinearR(sampler2D tex, vec2 uv, vec2 res) {
                vec2 p = uv * res - 0.5;
                vec2 f = fract(p);
                vec2 minUv = 0.5 / res;
                vec2 maxUv = 1.0 - minUv;
                vec2 base = (floor(p) + 0.5) / res;
                vec2 stepUv = 1.0 / res;

                float a = texture2D(tex, clamp(base, minUv, maxUv)).r;
                float b = texture2D(tex, clamp(base + vec2(stepUv.x, 0.0), minUv, maxUv)).r;
                float c = texture2D(tex, clamp(base + vec2(0.0, stepUv.y), minUv, maxUv)).r;
                float d = texture2D(tex, clamp(base + stepUv, minUv, maxUv)).r;
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }

            void main() {
                vUv = uv;
                vec2 flippedUV = vec2(uv.x, 1.0 - uv.y);

                float terrainH = texture2D(uHeightTex, flippedUV).r;
                float waterH = sampleBilinearR(uWaterTex, flippedUV, uResolution);

                // 浅水微抬升配合 polygonOffset 彻底消除陡坡 Z-fighting
                float visualBias = smoothstep(0.0, 0.0015, waterH) * 0.0022;
                vec3 pos = position;
                pos.z = (terrainH + waterH) * uHeightScale + visualBias;

                vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
                vWorldPos = worldPosition.xyz;

                gl_Position = projectionMatrix * viewMatrix * worldPosition;
            }
        `,
        fragmentShader: `
            precision highp float;

            uniform sampler2D uWaterTex;
            uniform sampler2D uFluxTex;
            uniform sampler2D uHeightTex;
            uniform sampler2D uDomTex;
            uniform float uHasDomTex;
            uniform float uHeightScale;
            uniform float uTerrainSize;
            uniform float uTerrainAspect;
            uniform vec2 uResolution;
            uniform float uTime;

            uniform vec3 uShallowColor;
            uniform vec3 uDeepColor;
            uniform vec3 uSkyZenith;
            uniform vec3 uSkyHorizon;
            uniform vec3 uSunColor;
            uniform vec3 uLightDir;
            uniform float uMaxDepth;
            uniform float uWaveStrength;
            uniform float uFoamIntensity;
            uniform float uClarity;

            varying vec2 vUv;
            varying vec3 vWorldPos;

            // 针对 NearestFilter 浮点缓冲的逐像素手动双线性采样（跨设备兼容 + 无锯齿岸线）
            float sampleBilinearR(sampler2D tex, vec2 uv, vec2 res) {
                vec2 p = uv * res - 0.5;
                vec2 f = fract(p);
                vec2 minUv = 0.5 / res;
                vec2 maxUv = 1.0 - minUv;
                vec2 base = (floor(p) + 0.5) / res;
                vec2 stepUv = 1.0 / res;

                float a = texture2D(tex, clamp(base, minUv, maxUv)).r;
                float b = texture2D(tex, clamp(base + vec2(stepUv.x, 0.0), minUv, maxUv)).r;
                float c = texture2D(tex, clamp(base + vec2(0.0, stepUv.y), minUv, maxUv)).r;
                float d = texture2D(tex, clamp(base + stepUv, minUv, maxUv)).r;
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }

            vec4 sampleBilinearRGBA(sampler2D tex, vec2 uv, vec2 res) {
                vec2 p = uv * res - 0.5;
                vec2 f = fract(p);
                vec2 minUv = 0.5 / res;
                vec2 maxUv = 1.0 - minUv;
                vec2 base = (floor(p) + 0.5) / res;
                vec2 stepUv = 1.0 / res;

                vec4 a = texture2D(tex, clamp(base, minUv, maxUv));
                vec4 b = texture2D(tex, clamp(base + vec2(stepUv.x, 0.0), minUv, maxUv));
                vec4 c = texture2D(tex, clamp(base + vec2(0.0, stepUv.y), minUv, maxUv));
                vec4 d = texture2D(tex, clamp(base + stepUv, minUv, maxUv));
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }

            float getSurfaceHeight(vec2 meshUv) {
                vec2 flipped = vec2(meshUv.x, 1.0 - meshUv.y);
                float h = texture2D(uHeightTex, clamp(flipped, 0.001, 0.999)).r;
                float w = sampleBilinearR(uWaterTex, flipped, uResolution);
                return (h + w) * uHeightScale;
            }

            // 轻量程序化值噪声（用于波纹与自然白沫，无外部纹理依赖）
            float hash21(vec2 p) {
                p = fract(p * vec2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return fract(p.x * p.y);
            }

            float valueNoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 u = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + vec2(1.0, 0.0));
                float c = hash21(i + vec2(0.0, 1.0));
                float d = hash21(i + vec2(1.0, 1.0));
                return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
            }

            float fbmWave(vec2 p) {
                float v = 0.0;
                float a = 0.55;
                mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
                for (int i = 0; i < 3; i++) {
                    v += a * valueNoise(p);
                    p = rot * p * 2.07 + vec2(13.1, 7.7);
                    a *= 0.48;
                }
                return v;
            }

            // 双相位 Flow-Mapping 波纹高度场：沿流速方向持续平流无跳变
            float sampleFlowRipple(vec2 worldXZ, vec2 flowVel, float speed) {
                vec2 drift = flowVel * 1.4 + vec2(0.18, 0.12);
                float rate = 0.32 + min(speed * 0.45, 0.9);
                float phase0 = fract(uTime * rate);
                float phase1 = fract(uTime * rate + 0.5);
                float blend = abs(2.0 * phase0 - 1.0);

                float scale = 5.2 + min(speed * 1.6, 4.0);
                vec2 p0 = worldXZ * scale - drift * phase0 * 2.4;
                vec2 p1 = worldXZ * scale - drift * phase1 * 2.4 + vec2(19.3, 11.7);

                float w0 = fbmWave(p0);
                float w1 = fbmWave(p1);
                // 叠加一组反向微涟漪提升静水灵动感
                float ambientRipple = fbmWave(worldXZ * 8.5 + vec2(uTime * 0.45, -uTime * 0.35));
                return mix(mix(w0, w1, blend), ambientRipple, 0.32);
            }

            void main() {
                vec2 flippedUV = vec2(vUv.x, 1.0 - vUv.y);

                // 逐像素手动双线性采样水深，彻底消除多边形锯齿边缘
                float waterDepth = sampleBilinearR(uWaterTex, flippedUV, uResolution);
                if (waterDepth < 0.00008) {
                    discard;
                }

                // --- 1. 纵横比校准的宏观水面法线（移除无用的 centerH 采样） ---
                vec2 texel = 1.0 / uResolution;
                float leftH   = getSurfaceHeight(vUv - vec2(texel.x, 0.0));
                float rightH  = getSurfaceHeight(vUv + vec2(texel.x, 0.0));
                float bottomH = getSurfaceHeight(vUv - vec2(0.0, texel.y));
                float topH    = getSurfaceHeight(vUv + vec2(0.0, texel.y));

                float dx = texel.x * uTerrainSize;
                float dy = texel.y * uTerrainSize * uTerrainAspect;

                vec3 tangentX = vec3(dx * 2.0, 0.0, rightH - leftH);
                vec3 tangentY = vec3(0.0, dy * 2.0, topH - bottomH);
                vec3 localNormal = normalize(cross(tangentX, tangentY));
                // PlaneGeometry 绕 X 旋转 -90°：local(x, y, z) -> world(x, z, -y)
                vec3 baseWorldNormal = normalize(vec3(localNormal.x, localNormal.z, -localNormal.y));

                // --- 2. 由四向通量反推每像素流速并生成动态波纹法线 ---
                vec4 flux = sampleBilinearRGBA(uFluxTex, flippedUV, uResolution);
                // flux.r - flux.g 对应 +X，flux.b - flux.a 对应 +texV = +worldZ
                vec2 rawFlow = vec2(flux.r - flux.g, flux.b - flux.a);
                float flowSpeed = clamp(length(rawFlow) / max(waterDepth * 0.8 + 0.006, 0.006), 0.0, 4.0);
                vec2 flowVel = length(rawFlow) > 1e-6 ? normalize(rawFlow) * min(flowSpeed, 2.2) : vec2(0.0);

                float eps = 0.035;
                float rC = sampleFlowRipple(vWorldPos.xz, flowVel, flowSpeed);
                float rX = sampleFlowRipple(vWorldPos.xz + vec2(eps, 0.0), flowVel, flowSpeed);
                float rZ = sampleFlowRipple(vWorldPos.xz + vec2(0.0, eps), flowVel, flowSpeed);

                float rippleAmp = uWaveStrength * (0.11 + 0.16 * smoothstep(0.05, 1.5, flowSpeed)) * smoothstep(0.0001, 0.0035, waterDepth);
                vec3 rippleOffset = vec3((rC - rX) / eps * rippleAmp, 0.0, (rC - rZ) / eps * rippleAmp);
                vec3 worldNormal = normalize(baseWorldNormal + rippleOffset);

                // --- 3. 光照、折射底色与 Beer-Lambert 指数深度吸收 ---
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 L = normalize(uLightDir);
                vec3 H = normalize(L + V);

                float ndv = clamp(dot(worldNormal, V), 0.0, 1.0);
                float ndl = max(dot(worldNormal, L), 0.0);

                // 物理 Schlick 菲涅尔（水 IOR=1.333 -> F0≈0.02）
                float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

                // 浅水折射透视下方湿润地形影像 + 细微阳光焦散闪烁
                vec2 refractUv = clamp(flippedUV + worldNormal.xz * min(waterDepth * 2.2, 0.008), 0.001, 0.999);
                vec3 bedAlbedo = uHasDomTex > 0.5 ? texture2D(uDomTex, refractUv).rgb : vec3(0.28, 0.36, 0.30);
                vec3 wetBed = bedAlbedo * 0.54 * (0.42 + 0.72 * max(dot(baseWorldNormal, L), 0.0));

                float caustic = smoothstep(0.56, 0.82, rC) * ndl * exp(-waterDepth * 38.0) * 0.24;
                wetBed += uSunColor * caustic;

                // Beer-Lambert 光学吸收（清澈度越高，浅滩越透亮）
                float normDepth = clamp(waterDepth / max(uMaxDepth, 0.005), 0.0, 1.0);
                float clarityScale = mix(1.8, 0.65, clamp(uClarity, 0.0, 1.0));
                float transmittance = exp(-normDepth * 3.8 * clarityScale);

                vec3 waterVolume = mix(uShallowColor, uDeepColor, smoothstep(0.0, 1.0, pow(normDepth, 0.75)));
                // 水体内部次表面散射微光
                float sss = pow(clamp(dot(V, -L + worldNormal * 0.5), 0.0, 1.0), 3.0) * (1.0 - normDepth * 0.5) * 0.28;
                waterVolume = waterVolume * (0.45 + 0.65 * ndl) + uShallowColor * sss;

                vec3 refractedColor = mix(waterVolume, wetBed, transmittance * 0.72);

                // 天空渐变反射（随反射向量仰角变化）
                vec3 R = reflect(-V, worldNormal);
                float skyFactor = smoothstep(-0.05, 0.65, R.y);
                vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, skyFactor);

                vec3 finalColor = mix(refractedColor, skyRefl, clamp(fresnel * 0.92, 0.04, 0.92));

                // 双层太阳镜面高光（宽泛柔光 + 锐利碎金闪点）
                float specBroad = pow(max(dot(worldNormal, H), 0.0), 96.0) * 0.42;
                float specSharp = pow(max(dot(worldNormal, H), 0.0), 420.0) * 1.35;
                finalColor += uSunColor * (specBroad + specSharp);

                // --- 4. 岸线与急流自然白沫 ---
                float foamNoise = fbmWave(vWorldPos.xz * 12.0 - flowVel * uTime * 1.2);
                // 浅水岸线泡沫带
                float shoreBand = smoothstep(0.0002, 0.0014, waterDepth) * (1.0 - smoothstep(0.0016, 0.0075, waterDepth));
                float shoreFoam = shoreBand * smoothstep(0.38, 0.76, foamNoise) * 0.75;
                // 高流速急流 / 陡坡跌水白沫
                float slopeSteepness = 1.0 - clamp(baseWorldNormal.y, 0.0, 1.0);
                float rapidsMask = smoothstep(0.45, 1.8, flowSpeed + slopeSteepness * 2.2) * smoothstep(0.0006, 0.004, waterDepth);
                float rapidsFoam = rapidsMask * smoothstep(0.42, 0.80, foamNoise) * 0.95;

                float foam = clamp((shoreFoam + rapidsFoam) * uFoamIntensity, 0.0, 0.92);
                vec3 foamColor = mix(vec3(0.84, 0.94, 0.98), uSunColor, 0.35);
                finalColor = mix(finalColor, foamColor, foam);

                // 丝滑岸线透明度羽化（无硬边锯齿）
                float edgeAlpha = smoothstep(0.00008, 0.0018, waterDepth);
                float alpha = clamp(max(edgeAlpha * (0.72 + 0.28 * (1.0 - transmittance) + fresnel * 0.25), foam * edgeAlpha), 0.0, 0.98);

                gl_FragColor = vec4(finalColor, alpha);

                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `,
        transparent: true,
        side: THREE.FrontSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2
    });
}

// 6. 创建 GPGPU 计算材质的辅助函数
export function createGPGPUMaterial(shader, uniforms) {
    return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: shader.vertexShader,
        fragmentShader: shader.fragmentShader,
        depthTest: false,
        depthWrite: false
    });
}
