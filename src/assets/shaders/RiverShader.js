/**
 * 河流拟真双模式与多河道无缝交汇着色器模块
 * （贴图驱动 / 纯程序化 GLSL + 实体 DOM / 线框地形）
 *
 * 核心特性：
 * 1. 世界空间双相位 Flow-Mapping：基于平滑融合 2D 流场贴图（riverFlowMap）驱动水面波动、泡沫与高光，
 *    彻底消除多河道交汇处的 Voronoi UV 接缝、流向冲突与贴图跳变；
 * 2. 归一化河宽与分级水深（riverHeightMap: R=软融合水面高程, G=归一化跨河距离比, B=河道水深尺度, A=端帽距离）：
 *    自动适配干支流宽窄深浅层次，且 VS/FS 与地形湿岸带口径完全对齐；
 * 3. 交汇区湍流增强：读取 riverFlowMap.a 交汇混合度，在干支流汇合处自然增强微湍流法线与细腻白沫；
 * 4. 有效像素加权双线性采样：兼容 NearestFilter 浮点纹理，规避河外 -1 哨兵值污染；
 * 5. 世界空间 TBN 法线 + Beer-Lambert 水深吸收 + 浅滩折射 + ACES Filmic / sRGB 色彩管线。
 */
import * as THREE from 'three';

const SAFE_SAMPLING_GLSL = `
    // 对可能使用 NearestFilter 的单通道高程贴图执行手动双线性采样
    float sampleHeightBilinear(sampler2D tex, vec2 uv, vec2 res) {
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

    // 有效像素加权双线性采样：防止河道外 r=-1.0 哨兵值拉低近岸水面高程
    // 返回: r=软融合水面高程, g=归一化跨河比 dist/halfWidth, b=河道水深尺度, a=有效端帽距离
    vec4 sampleRiverDataSafe(sampler2D tex, vec2 uv, vec2 res, out float validCoverage) {
        vec2 p = uv * res - 0.5;
        vec2 f = fract(p);
        vec2 minUv = 0.5 / res;
        vec2 maxUv = 1.0 - minUv;
        vec2 base = (floor(p) + 0.5) / res;
        vec2 stepUv = 1.0 / res;

        vec4 s00 = texture2D(tex, clamp(base, minUv, maxUv));
        vec4 s10 = texture2D(tex, clamp(base + vec2(stepUv.x, 0.0), minUv, maxUv));
        vec4 s01 = texture2D(tex, clamp(base + vec2(0.0, stepUv.y), minUv, maxUv));
        vec4 s11 = texture2D(tex, clamp(base + stepUv, minUv, maxUv));

        float w00 = (1.0 - f.x) * (1.0 - f.y) * step(0.0, s00.r);
        float w10 = f.x * (1.0 - f.y) * step(0.0, s10.r);
        float w01 = (1.0 - f.x) * f.y * step(0.0, s01.r);
        float w11 = f.x * f.y * step(0.0, s11.r);

        float wSum = w00 + w10 + w01 + w11;
        validCoverage = wSum;
        if (wSum < 0.001) {
            return vec4(-1.0, 999.0, 1.0, 999.0);
        }
        return (s00 * w00 + s10 * w10 + s01 * w01 + s11 * w11) / wSum;
    }

    // 同步有效掩码的 2D 流场与交汇混合度双线性采样
    // 返回: rg=单位化世界 XZ 流向, b=局部流速倍率, a=交汇混合度 confluenceFactor
    vec4 sampleRiverFlowSafe(sampler2D flowTex, sampler2D heightTex, vec2 uv, vec2 res) {
        vec2 p = uv * res - 0.5;
        vec2 f = fract(p);
        vec2 minUv = 0.5 / res;
        vec2 maxUv = 1.0 - minUv;
        vec2 base = (floor(p) + 0.5) / res;
        vec2 stepUv = 1.0 / res;

        vec2 uv00 = clamp(base, minUv, maxUv);
        vec2 uv10 = clamp(base + vec2(stepUv.x, 0.0), minUv, maxUv);
        vec2 uv01 = clamp(base + vec2(0.0, stepUv.y), minUv, maxUv);
        vec2 uv11 = clamp(base + stepUv, minUv, maxUv);

        float w00 = (1.0 - f.x) * (1.0 - f.y) * step(0.0, texture2D(heightTex, uv00).r);
        float w10 = f.x * (1.0 - f.y) * step(0.0, texture2D(heightTex, uv10).r);
        float w01 = (1.0 - f.x) * f.y * step(0.0, texture2D(heightTex, uv01).r);
        float w11 = f.x * f.y * step(0.0, texture2D(heightTex, uv11).r);

        float wSum = w00 + w10 + w01 + w11;
        if (wSum < 0.001) {
            return vec4(0.0, 1.0, 1.0, 0.0);
        }

        vec4 f00 = texture2D(flowTex, uv00);
        vec4 f10 = texture2D(flowTex, uv10);
        vec4 f01 = texture2D(flowTex, uv01);
        vec4 f11 = texture2D(flowTex, uv11);

        vec4 blended = (f00 * w00 + f10 * w10 + f01 * w01 + f11 * w11) / wSum;
        float dirLen = length(blended.xy);
        blended.xy = dirLen > 1e-4 ? (blended.xy / dirLen) : vec2(0.0, 1.0);
        return blended;
    }
`;

export const riverVS = `
    uniform sampler2D heightMap;
    uniform sampler2D riverHeightMap;
    uniform float uWaterLevelOffset;
    uniform vec2 riverTexSize;

    varying vec2 vUv;
    varying vec3 vWorldPosition;

    ${SAFE_SAMPLING_GLSL}

    void main() {
        vec2 flippedUV = vec2(uv.x, 1.0 - uv.y);
        vUv = flippedUV;

        float terrainHeight = sampleHeightBilinear(heightMap, flippedUV, riverTexSize);

        float validCoverage = 0.0;
        vec4 riverData = sampleRiverDataSafe(riverHeightMap, flippedUV, riverTexSize, validCoverage);

        float riverWaterHeight = riverData.r + uWaterLevelOffset;
        float distRatio = clamp(riverData.g, 0.0, 1.25);
        float depthScale = clamp(riverData.b, 0.45, 1.15);
        float capDist = riverData.a;
        float waterDepth = riverWaterHeight - terrainHeight;

        float clampedRatio = clamp(distRatio, 0.0, 1.0);
        // 与片元着色器保持完全一致的水深阈值口径，并按干支流深度尺度自适应
        float minDepthThreshold = mix(0.0003, 0.026, clampedRatio * clampedRatio) * depthScale;

        float hasRiver = step(0.01, validCoverage) * step(distRatio, 1.08) * (1.0 - smoothstep(0.0, 2.0, capDist));

        vec3 pos = position;
        pos.z = terrainHeight;

        if (hasRiver > 0.0 && waterDepth > minDepthThreshold * 0.35) {
            float shoreLift = smoothstep(minDepthThreshold * 0.35, minDepthThreshold + 0.004, waterDepth) * 0.0016;
            pos.z = max(terrainHeight, riverWaterHeight) + shoreLift;
        }

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
`;

export const riverFS = `
    precision highp float;

    uniform float u_time;
    uniform float uWaterLevelOffset;
    uniform float uSurfaceMode;        // 0.0 = 贴图驱动, 1.0 = 纯程序化 GLSL
    uniform float uFoamIntensity;      // 泡沫强度
    uniform float uWaveStrength;       // 波纹法线强度
    uniform float uWireframeTerrain;   // 地形是否处于线框模式
    uniform float uHasDomTex;
    uniform vec2 texelSize;
    uniform vec2 riverTexSize;
    uniform vec2 uPlaneSize;           // 地形世界宽高 (planeWidth, planeHeight)
    uniform vec3 uLightDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyZenith;
    uniform vec3 uSkyHorizon;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;

    uniform sampler2D waterNormalMap;
    uniform sampler2D foamMap;
    uniform sampler2D waterSpecularMap;
    uniform sampler2D riverHeightMap;
    uniform sampler2D riverFlowMap;
    uniform sampler2D heightMap;
    uniform sampler2D uDomTex;

    varying vec2 vUv;
    varying vec3 vWorldPosition;

    ${SAFE_SAMPLING_GLSL}

    // --- 程序化波纹与泡沫噪声工具（用于模式 1 纯程序化 GLSL） ---
    float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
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

    float fbm3(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 3; i++) {
            v += a * valueNoise(p);
            p = rot * p * 2.05 + vec2(11.3, 5.9);
            a *= 0.48;
        }
        return v;
    }

    // 世界空间双相位 Flow-Mapping 程序化波高场（沿平滑 2D 流场顺流推进，交汇处零接缝）
    float proceduralFlowWaveHeight(vec2 wp, vec2 flowDir, float localSpeed, float confluence, float t) {
        float cycle = 0.26;
        float phase0 = fract(t * cycle);
        float phase1 = fract(t * cycle + 0.5);
        float blend = abs(2.0 * phase0 - 1.0);

        // 局部流向坐标系旋转：使长波纹自然沿顺流方向拉长，跨河方向更细腻
        vec2 perpDir = vec2(-flowDir.y, flowDir.x);
        vec2 advect = flowDir * (localSpeed * 0.72);

        vec2 p0 = wp - advect * phase0;
        vec2 p1 = wp - advect * phase1 + vec2(2.37, 1.71);

        // 将世界坐标投影到局部流向基底上做轻微各向异性拉伸
        vec2 f0 = vec2(dot(p0, flowDir) * 5.2, dot(p0, perpDir) * 7.4);
        vec2 f1 = vec2(dot(p1, flowDir) * 5.2 + 9.3, dot(p1, perpDir) * 7.4 + 4.7);
        float mainWave = mix(fbm3(f0), fbm3(f1), blend);

        // 第二层高频碎波（同样使用双相位沿流场平流，并在交汇区加入横向微湍流）
        float fPhase0 = fract(t * 0.44 + 0.17);
        float fPhase1 = fract(t * 0.44 + 0.67);
        float fBlend = abs(2.0 * fPhase0 - 1.0);
        vec2 fineAdvect = flowDir * (localSpeed * 0.52);
        vec2 q0 = (wp - fineAdvect * fPhase0) * 11.8 + vec2(3.1, 6.4);
        vec2 q1 = (wp - fineAdvect * fPhase1) * 11.8 + vec2(15.7, 2.9);
        float fineRipple = mix(fbm3(q0), fbm3(q1), fBlend);

        return mix(mainWave, fineRipple, 0.36 + confluence * 0.22);
    }

    // Whiteout 切线法线混合（比简单线性加权更保真）
    vec3 blendTangentNormals(vec3 n1, vec3 n2) {
        return normalize(vec3(n1.xy + n2.xy, n1.z * n2.z));
    }

    // 双相位世界空间法线贴图采样（彻底消除交汇区 Voronoi UV 接缝）
    vec3 sampleFlowNormal(sampler2D tex, vec2 wp, float scale, vec2 flowVec, float phase0, float phase1, float blend, vec2 phaseOffset) {
        vec2 uv0 = wp * scale - flowVec * phase0;
        vec2 uv1 = wp * scale - flowVec * phase1 + phaseOffset;
        vec3 n0 = texture2D(tex, uv0).rgb * 2.0 - 1.0;
        vec3 n1 = texture2D(tex, uv1).rgb * 2.0 - 1.0;
        return normalize(mix(n0, n1, blend));
    }

    // 双相位世界空间标量灰度贴图采样（用于泡沫与高光遮罩）
    float sampleFlowLuma(sampler2D tex, vec2 wp, float scale, vec2 flowVec, float phase0, float phase1, float blend, vec2 phaseOffset) {
        vec2 uv0 = wp * scale - flowVec * phase0;
        vec2 uv1 = wp * scale - flowVec * phase1 + phaseOffset;
        float v0 = dot(texture2D(tex, uv0).rgb, vec3(0.299, 0.587, 0.114));
        float v1 = dot(texture2D(tex, uv1).rgb, vec3(0.299, 0.587, 0.114));
        return mix(v0, v1, blend);
    }

    float getRiverSurfaceElevation(vec2 uv, float fallbackH) {
        float cov = 0.0;
        vec4 d = sampleRiverDataSafe(riverHeightMap, uv, riverTexSize, cov);
        if (cov < 0.01) return fallbackH;
        return d.r + uWaterLevelOffset;
    }

    void main() {
        float terrainHeight = sampleHeightBilinear(heightMap, vUv, riverTexSize);

        float validCoverage = 0.0;
        vec4 riverData = sampleRiverDataSafe(riverHeightMap, vUv, riverTexSize, validCoverage);
        if (validCoverage < 0.01) {
            discard;
        }

        float riverWaterHeight = riverData.r + uWaterLevelOffset;
        float distRatio = clamp(riverData.g, 0.0, 1.25);
        float depthScale = clamp(riverData.b, 0.45, 1.15);
        float capDist = riverData.a;
        float waterDepth = riverWaterHeight - terrainHeight;

        float clampedRatio = clamp(distRatio, 0.0, 1.0);
        // 与顶点着色器严格对齐的水深阈值
        float minDepthThreshold = mix(0.0003, 0.026, clampedRatio * clampedRatio) * depthScale;

        float boundaryMask = 1.0 - smoothstep(0.0, 1.5, capDist);
        float widthMask = 1.0 - smoothstep(0.84, 1.04, distRatio);
        float depthMask = smoothstep(minDepthThreshold * 0.55, minDepthThreshold + 0.0045, waterDepth);
        float coverageMask = smoothstep(0.05, 0.55, validCoverage);

        float waterMask = boundaryMask * widthMask * depthMask * coverageMask;
        if (waterMask < 0.003 || waterDepth <= 0.0001) {
            discard;
        }

        // 读取平滑融合后的 2D 流场与交汇混合度
        vec4 flowInfo = sampleRiverFlowSafe(riverFlowMap, riverHeightMap, vUv, riverTexSize);
        vec2 flowDir = flowInfo.xy;
        float localSpeed = clamp(flowInfo.z, 0.5, 1.8);
        float confluenceFactor = clamp(flowInfo.w, 0.0, 1.0);

        // --- 1. 纵横比校准的河面宏观世界法线（支持河道纵坡与交汇缓坡反射） ---
        float hL = getRiverSurfaceElevation(vUv - vec2(texelSize.x, 0.0), riverWaterHeight);
        float hR = getRiverSurfaceElevation(vUv + vec2(texelSize.x, 0.0), riverWaterHeight);
        float hU = getRiverSurfaceElevation(vUv - vec2(0.0, texelSize.y), riverWaterHeight);
        float hD = getRiverSurfaceElevation(vUv + vec2(0.0, texelSize.y), riverWaterHeight);

        float worldDx = texelSize.x * uPlaneSize.x * 2.0;
        float worldDz = texelSize.y * uPlaneSize.y * 2.0;
        vec3 baseWorldNormal = normalize(vec3(-(hR - hL) / max(worldDx, 1e-4), 1.0, -(hD - hU) / max(worldDz, 1e-4)));

        // 构建与世界 XZ 对齐的 TBN 基底（worldT ≈ +X, worldB ≈ +Z, baseWorldNormal ≈ +Y）
        vec3 worldT = normalize(cross(baseWorldNormal, vec3(0.0, 0.0, 1.0)));
        if (length(worldT) < 0.001) worldT = vec3(1.0, 0.0, 0.0);
        vec3 worldB = normalize(cross(worldT, baseWorldNormal));

        // 连续世界 XZ 坐标：在任何交汇处均无接缝、无跳变
        vec2 wp = vWorldPosition.xz;

        // 统一的全局双相位 Flow-Mapping 节拍（避免空间流速梯度引起相位撕裂）
        float phase0 = fract(u_time * 0.28);
        float phase1 = fract(u_time * 0.28 + 0.5);
        float flowBlend = abs(2.0 * phase0 - 1.0);

        float fastPhase0 = fract(u_time * 0.42 + 0.21);
        float fastPhase1 = fract(u_time * 0.42 + 0.71);
        float fastBlend = abs(2.0 * fastPhase0 - 1.0);

        // 交汇处增强微湍流波幅
        float effectiveWaveStrength = uWaveStrength * (1.0 + confluenceFactor * 0.38);

        // --- 2. 双水面细节生成（模式 0: 贴图驱动 / 模式 1: 纯程序化 GLSL） ---
        vec3 tangentNormal;
        float waveCrest = 0.0;
        float foamPattern = 0.0;
        float specularMask = 1.0;

        if (uSurfaceMode < 0.5) {
            // 模式 0：复用 WaterNormal.jpg + foam.jpg + WaterSpecular.jpg，全面升级为世界空间双相位 Flow-Mapping
            vec2 flowVec1 = flowDir * (localSpeed * 0.85);
            vec2 flowVec2 = flowDir * (localSpeed * 1.12);

            vec3 n1 = sampleFlowNormal(waterNormalMap, wp, 1.45, flowVec1, phase0, phase1, flowBlend, vec2(0.37, 0.71));
            vec3 n2 = sampleFlowNormal(waterNormalMap, wp, 2.95, flowVec2, fastPhase0, fastPhase1, fastBlend, vec2(0.61, 0.29));

            // 交汇区叠加轻微横向碎波扰动，模拟干支流碰撞翻涌
            vec2 swirlDir = normalize(flowDir + vec2(-flowDir.y, flowDir.x) * 0.45);
            vec3 nEddy = sampleFlowNormal(waterNormalMap, wp, 4.4, swirlDir * (localSpeed * 0.75), fastPhase0, fastPhase1, fastBlend, vec2(0.19, 0.83));

            tangentNormal = blendTangentNormals(
                vec3(n1.xy * effectiveWaveStrength, n1.z),
                vec3(n2.xy * (effectiveWaveStrength * 0.58), n2.z)
            );
            if (confluenceFactor > 0.01) {
                tangentNormal = blendTangentNormals(
                    tangentNormal,
                    vec3(nEddy.xy * (effectiveWaveStrength * 0.42 * confluenceFactor), nEddy.z)
                );
            }

            waveCrest = clamp((1.0 - tangentNormal.z) * 4.6, 0.0, 1.0);

            float f1 = sampleFlowLuma(foamMap, wp, 2.8, flowVec1 * 1.15, phase0, phase1, flowBlend, vec2(0.43, 0.67));
            float f2 = sampleFlowLuma(foamMap, wp, 4.9, flowVec2 * 1.25, fastPhase0, fastPhase1, fastBlend, vec2(0.29, 0.53));
            foamPattern = smoothstep(0.30, 0.76, f1 * 0.64 + f2 * 0.36);

            float specTex = sampleFlowLuma(waterSpecularMap, wp, 2.35, flowVec1, phase0, phase1, flowBlend, vec2(0.51, 0.19));
            specularMask = mix(0.55, 1.45, specTex);
        } else {
            // 模式 1：纯程序化 GLSL 世界空间双相位 Flow-Mapping 波纹、焦散与泡沫（零贴图依赖，交汇处无缝）
            float eps = 0.014;
            float hC = proceduralFlowWaveHeight(wp, flowDir, localSpeed, confluenceFactor, u_time);
            float hX = proceduralFlowWaveHeight(wp + vec2(eps, 0.0), flowDir, localSpeed, confluenceFactor, u_time);
            float hZ = proceduralFlowWaveHeight(wp + vec2(0.0, eps), flowDir, localSpeed, confluenceFactor, u_time);

            float gradScale = effectiveWaveStrength * 0.28;
            tangentNormal = normalize(vec3((hC - hX) / eps * gradScale, (hC - hZ) / eps * gradScale, 1.0));
            waveCrest = smoothstep(0.45, 0.78, hC);

            vec2 foamAdvect = flowDir * (localSpeed * 0.92);
            float fn0 = fbm3((wp - foamAdvect * phase0) * 7.8);
            float fn1 = fbm3((wp - foamAdvect * phase1) * 7.8 + vec2(11.3, 6.7));
            float fMain = mix(fn0, fn1, flowBlend);

            float fn2 = fbm3((wp - foamAdvect * fastPhase0) * 14.2 + vec2(4.1, 8.9));
            float fn3 = fbm3((wp - foamAdvect * fastPhase1) * 14.2 + vec2(17.5, 3.3));
            float fDetail = mix(fn2, fn3, fastBlend);

            foamPattern = smoothstep(0.40, 0.76, fMain * 0.62 + fDetail * 0.38);
            specularMask = mix(0.7, 1.35, smoothstep(0.38, 0.75, hC));
        }

        // 将切线微法线旋入世界空间并与河面纵坡法线合成
        vec3 worldNormal = normalize(
            worldT * tangentNormal.x +
            worldB * tangentNormal.y +
            baseWorldNormal * tangentNormal.z
        );

        // --- 3. 真实相机视角 + Beer-Lambert 分级水深吸收 + 浅滩折射透底 ---
        vec3 E = normalize(cameraPosition - vWorldPosition);
        vec3 L = normalize(uLightDir);
        vec3 H = normalize(L + E);

        float ndv = clamp(dot(worldNormal, E), 0.0, 1.0);
        float ndl = max(dot(worldNormal, L), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

        // 基于真实水深与干支流深度尺度的光学吸收：大渡河深邃湛蓝，山涧细支流更清澈透底
        float normDepth = clamp(waterDepth / 0.032, 0.0, 1.0);
        float channelDepth = clamp(normDepth * 0.72 + (1.0 - clampedRatio * clampedRatio) * 0.28 * depthScale, 0.0, 1.0);
        float transmittance = exp(-normDepth * mix(2.5, 3.6, clamp(depthScale, 0.0, 1.0)));

        vec3 waterBody = mix(uShallowColor, uDeepColor, smoothstep(0.0, 1.0, pow(channelDepth, 0.78)));

        // 次表面散射：逆光/侧光下波脊与交汇翻涌区透出清澈翠绿光感
        float sssDir = pow(clamp(dot(E, -L + worldNormal * 0.45), 0.0, 1.0), 3.5);
        vec3 sssColor = vec3(0.08, 0.56, 0.52) * (sssDir * 0.45 + waveCrest * 0.22 * ndl + confluenceFactor * 0.10) * (1.0 - channelDepth * 0.35);
        waterBody = waterBody * (0.42 + 0.68 * ndl) + sssColor;

        // 浅水折射透视河床（实体 DOM 模式下采折射湿润影像 + 阳光焦散）
        vec2 refractUV = clamp(vUv + worldNormal.xz * min(waterDepth * 3.0, 0.01), 0.001, 0.999);
        vec3 bedColor = (uHasDomTex > 0.5 && uWireframeTerrain < 0.5)
            ? texture2D(uDomTex, refractUV).rgb * 0.52 * (0.45 + 0.65 * max(dot(baseWorldNormal, L), 0.0))
            : vec3(0.11, 0.18, 0.22);
        float caustic = smoothstep(0.42, 0.85, waveCrest) * ndl * exp(-normDepth * 2.6) * 0.22;
        bedColor += uSunColor * caustic;

        vec3 refracted = mix(waterBody, bedColor, transmittance * (uWireframeTerrain > 0.5 ? 0.22 : 0.68));

        // 天空渐变反射 + 双层太阳高光
        vec3 R = reflect(-E, worldNormal);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.05, 0.65, R.y));
        vec3 finalColor = mix(refracted, skyRefl, clamp(fresnel * 0.9, 0.04, 0.9));

        float ndh = max(dot(worldNormal, H), 0.0);
        float specBroad = pow(ndh, 54.0) * 0.38;
        float specSparkle = pow(ndh, 280.0) * 1.45 * specularMask;
        finalColor += uSunColor * (specBroad + specSparkle) * (0.35 + 0.65 * fresnel);

        // --- 4. 岸线、急流与交汇混合白沫 ---
        float shoreDepthRange = 0.011 * mix(0.65, 1.0, clamp(depthScale, 0.0, 1.0));
        float shoreBand = (1.0 - smoothstep(0.001, shoreDepthRange, waterDepth)) * smoothstep(0.0002, 0.002, waterDepth);
        float bankEdge = smoothstep(0.68, 0.96, clampedRatio);
        float slopeSteepness = 1.0 - clamp(baseWorldNormal.y, 0.0, 1.0);
        float rapidsBand = smoothstep(0.04, 0.22, slopeSteepness) * 0.85 + waveCrest * 0.22;
        float confluenceFoam = confluenceFactor * (0.48 + 0.52 * waveCrest) * 0.82;

        float foamMask = clamp(
            (max(shoreBand, bankEdge * 0.72) * 0.95 + rapidsBand * 0.6 + confluenceFoam) * foamPattern * uFoamIntensity,
            0.0,
            0.92
        );
        vec3 foamColor = mix(vec3(0.86, 0.95, 0.99), uSunColor, 0.3);
        finalColor = mix(finalColor, foamColor, foamMask);

        // 平滑岸线透明羽化（配合 transparent: true 消除硬切锯齿）
        float alpha = clamp(waterMask * (0.76 + 0.22 * (1.0 - transmittance) + fresnel * 0.2) + foamMask * waterMask * 0.35, 0.0, 0.98);
        gl_FragColor = vec4(finalColor, alpha);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

// 升级版河谷地形材质：默认实体 DOM + 世界空间太阳光照 + 自适应干支流河宽的河岸浸湿带，支持一键切网格线框
export function createRiverTerrainMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTerrainTex: { value: null },
            uHasTerrainTex: { value: 1.0 },
            uHeightMap: { value: null },
            uRiverHeightMap: { value: null },
            uRiverTexSize: { value: new THREE.Vector2(128, 128) },
            uWaterLevelOffset: { value: 0.0 },
            uWireframeMode: { value: 0.0 },
            uLightDir: { value: new THREE.Vector3(0.55, 0.82, 0.45).normalize() },
            uSunColor: { value: new THREE.Color(0xfff4df) },
            uSkyColor: { value: new THREE.Color(0x7ba8d6) },
            uGroundColor: { value: new THREE.Color(0x28322c) }
        },
        vertexShader: `
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec2 vUv;
            varying float vElevation;

            void main() {
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vWorldPos = worldPos.xyz;
                vUv = vec2(uv.x, 1.0 - uv.y);
                vElevation = position.z;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: `
            precision highp float;

            uniform sampler2D uTerrainTex;
            uniform float uHasTerrainTex;
            uniform sampler2D uHeightMap;
            uniform sampler2D uRiverHeightMap;
            uniform vec2 uRiverTexSize;
            uniform float uWaterLevelOffset;
            uniform float uWireframeMode;
            uniform vec3 uLightDir;
            uniform vec3 uSunColor;
            uniform vec3 uSkyColor;
            uniform vec3 uGroundColor;

            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            varying vec2 vUv;
            varying float vElevation;

            ${SAFE_SAMPLING_GLSL}

            void main() {
                if (uWireframeMode > 0.5) {
                    vec3 lowWire = vec3(0.36, 0.48, 0.56);
                    vec3 highWire = vec3(0.76, 0.84, 0.90);
                    vec3 wireColor = mix(lowWire, highWire, clamp(vElevation, 0.0, 1.0));
                    gl_FragColor = vec4(wireColor, 1.0);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                    return;
                }

                vec3 albedo = uHasTerrainTex > 0.5
                    ? texture2D(uTerrainTex, vUv).rgb
                    : mix(vec3(0.24, 0.34, 0.25), vec3(0.55, 0.58, 0.52), clamp(vElevation, 0.0, 1.0));

                // 河岸浸湿变暗带：直接复用归一化跨河比 distRatio，精准贴合干流与每条细支流的真实岸线
                float validCov = 0.0;
                vec4 riverData = sampleRiverDataSafe(uRiverHeightMap, vUv, uRiverTexSize, validCov);
                float wetFactor = 0.0;
                if (validCov > 0.01) {
                    float terrainH = sampleHeightBilinear(uHeightMap, vUv, uRiverTexSize);
                    float riverH = riverData.r + uWaterLevelOffset;
                    float distRatio = riverData.g;
                    float bankMask = 1.0 - smoothstep(0.90, 1.18, distRatio);
                    float capMask = 1.0 - smoothstep(0.0, 2.0, riverData.a);
                    float heightWet = 1.0 - smoothstep(-0.002, 0.014, terrainH - riverH);
                    wetFactor = clamp(bankMask * capMask * heightWet * validCov, 0.0, 1.0);
                }

                float luma = dot(albedo, vec3(0.299, 0.587, 0.114));
                vec3 wetAlbedo = mix(vec3(luma), albedo, 1.16) * 0.55;
                vec3 surfaceAlbedo = mix(albedo, wetAlbedo, wetFactor);

                vec3 N = normalize(vWorldNormal);
                vec3 L = normalize(uLightDir);
                vec3 V = normalize(cameraPosition - vWorldPos);
                vec3 H = normalize(L + V);

                float ndl = max(dot(N, L), 0.0);
                vec3 hemiFill = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5) * 0.42;
                vec3 directLight = uSunColor * (ndl * 0.86);
                float wetSpec = pow(max(dot(N, H), 0.0), 44.0) * wetFactor * 0.18;

                vec3 color = surfaceAlbedo * (hemiFill + directLight) + uSunColor * wetSpec;
                gl_FragColor = vec4(color, 1.0);

                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `
    });
}
