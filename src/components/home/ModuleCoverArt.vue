<template>
  <div class="cover-art">
    <img
      v-if="resolvedImage && !imgFailed"
      :src="resolvedImage"
      :alt="title"
      class="cover-img"
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      @error="imgFailed = true"
    />

    <!-- 其余模块使用与业务强相关的暗色抽象几何/等高线/网格 SVG 预览图 -->
    <svg
      v-else
      class="cover-svg"
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient :id="`glow-${uid}`" cx="62%" cy="38%" r="65%">
          <stop offset="0%" stop-color="#10B981" stop-opacity="0.22" />
          <stop offset="55%" stop-color="#0F766E" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#060D0E" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`line-${uid}`" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#6EE7B7" stop-opacity="0.9" />
          <stop offset="100%" stop-color="#10B981" stop-opacity="0.2" />
        </linearGradient>
        <pattern :id="`grid-${uid}`" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148,163,184,0.08)" stroke-width="0.6" />
        </pattern>
      </defs>

      <rect width="320" height="180" fill="#081214" />
      <rect width="320" height="180" :fill="`url(#grid-${uid})`" />
      <rect width="320" height="180" :fill="`url(#glow-${uid})`" />

      <!-- 1. 二维定位 / 天地图 -->
      <g v-if="variant === 'locate-tdt'">
        <path d="M0 130 Q80 95 160 112 T320 76" fill="none" stroke="rgba(16,185,129,0.22)" stroke-width="1.2" />
        <path d="M0 150 Q90 115 175 130 T320 100" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="1" />
        <path d="M40 0 L120 180 M180 0 L240 180 M0 60 L320 42" stroke="rgba(148,163,184,0.1)" stroke-width="0.8" stroke-dasharray="4 4" />
        <circle cx="168" cy="84" r="38" fill="none" stroke="#10B981" stroke-opacity="0.2" stroke-width="1" />
        <circle cx="168" cy="84" r="22" fill="rgba(16,185,129,0.08)" stroke="#10B981" stroke-opacity="0.45" stroke-width="1" />
        <line x1="120" y1="84" x2="216" y2="84" stroke="rgba(110,231,183,0.3)" stroke-width="0.8" />
        <line x1="168" y1="36" x2="168" y2="132" stroke="rgba(110,231,183,0.3)" stroke-width="0.8" />
        <circle cx="168" cy="84" r="5" fill="#10B981" />
        <circle cx="168" cy="84" r="2" fill="#ECFDF5" />
      </g>

      <!-- 2. Leaflet 图层叠加 -->
      <g v-else-if="variant === 'layers'">
        <g transform="translate(160 88)">
          <polygon points="0,12 78,-14 0,-40 -78,-14" fill="rgba(15,28,30,0.9)" stroke="rgba(148,163,184,0.28)" stroke-width="1" />
          <polygon points="0,34 78,8 0,-18 -78,8" transform="translate(0,0)" fill="rgba(16,185,129,0.05)" stroke="rgba(16,185,129,0.32)" stroke-width="1" />
          <polygon points="0,-10 78,-36 0,-62 -78,-36" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-opacity="0.72" stroke-width="1.2" />
          <path d="M-36,-36 L-8,-22 L28,-40" fill="none" stroke="#6EE7B7" stroke-width="1.5" stroke-linecap="round" />
          <circle cx="-36" cy="-36" r="2.5" fill="#6EE7B7" />
          <circle cx="28" cy="-40" r="2.5" fill="#6EE7B7" />
        </g>
      </g>

      <!-- 3. 百度坐标系 / 网格偏移 -->
      <g v-else-if="variant === 'crs-grid'">
        <g stroke="rgba(148,163,184,0.18)" stroke-width="0.9" fill="none">
          <rect x="64" y="28" width="160" height="106" stroke-dasharray="4 3" />
          <line x1="117" y1="28" x2="117" y2="134" />
          <line x1="170" y1="28" x2="170" y2="134" />
          <line x1="64" y1="63" x2="224" y2="63" />
          <line x1="64" y1="98" x2="224" y2="98" />
        </g>
        <g stroke="#10B981" stroke-opacity="0.58" stroke-width="1.1" fill="none">
          <rect x="86" y="40" width="160" height="106" />
          <line x1="139" y1="40" x2="139" y2="146" />
          <line x1="192" y1="40" x2="192" y2="146" />
          <line x1="86" y1="75" x2="246" y2="75" />
          <line x1="86" y1="110" x2="246" y2="110" />
        </g>
        <path d="M117 63 L139 75" stroke="#6EE7B7" stroke-width="1.6" />
        <circle cx="117" cy="63" r="3" fill="#94A3B8" />
        <circle cx="139" cy="75" r="3.5" fill="#10B981" />
        <path d="M170 98 L192 110" stroke="#6EE7B7" stroke-width="1.6" />
        <circle cx="170" cy="98" r="3" fill="#94A3B8" />
        <circle cx="192" cy="110" r="3.5" fill="#10B981" />
      </g>

      <!-- 4. OSM 矢量切片 -->
      <g v-else-if="variant === 'osm-tiles'">
        <path d="M0 44 L320 112 M0 118 L320 34 M58 0 L132 180 M214 0 L166 180 M278 0 L248 180" stroke="rgba(148,163,184,0.16)" stroke-width="1.2" />
        <path d="M22 146 Q92 92 152 94 T302 28" fill="none" stroke="rgba(16,185,129,0.55)" stroke-width="2" />
        <rect x="82" y="42" width="38" height="24" rx="2" fill="rgba(15,28,30,0.9)" stroke="rgba(148,163,184,0.22)" />
        <rect x="132" y="54" width="28" height="18" rx="2" fill="rgba(16,185,129,0.12)" stroke="rgba(16,185,129,0.4)" />
        <rect x="184" y="88" width="44" height="26" rx="2" fill="rgba(16,185,129,0.08)" stroke="rgba(16,185,129,0.3)" />
        <rect x="96" y="102" width="34" height="22" rx="2" fill="rgba(15,28,30,0.9)" stroke="rgba(148,163,184,0.22)" />
        <circle cx="152" cy="94" r="4" fill="#6EE7B7" />
        <circle cx="242" cy="54" r="3" fill="#10B981" />
      </g>

      <!-- 5. pgRouting 道路算路 -->
      <g v-else-if="variant === 'routing'">
        <g stroke="rgba(148,163,184,0.18)" stroke-width="1.1" fill="none">
          <path d="M36 132 L88 102 L148 118 L208 82 L276 48" />
          <path d="M36 132 L72 64 L138 56 L192 34 L276 48" />
          <path d="M88 102 L138 56 L148 118 L192 34" />
          <path d="M148 118 L224 134 L276 48" />
          <path d="M72 64 L120 144 L224 134" />
        </g>
        <path d="M36 132 L88 102 L138 56 L192 34 L276 48" fill="none" :stroke="`url(#line-${uid})`" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="36" cy="132" r="5" fill="#10B981" />
        <circle cx="36" cy="132" r="9" fill="none" stroke="#10B981" stroke-opacity="0.35" />
        <circle cx="88" cy="102" r="2.8" fill="#6EE7B7" />
        <circle cx="138" cy="56" r="2.8" fill="#6EE7B7" />
        <circle cx="192" cy="34" r="2.8" fill="#6EE7B7" />
        <circle cx="276" cy="48" r="5" fill="#6EE7B7" />
      </g>

      <!-- 6. 水系溯源 / Cesium 水系 -->
      <g v-else-if="variant === 'river'">
        <path d="M26 24 C68 62, 102 60, 146 92 C192 126, 232 108, 304 148" fill="none" stroke="#10B981" stroke-opacity="0.7" stroke-width="2.8" stroke-linecap="round" />
        <path d="M126 16 C132 52, 128 70, 146 92" fill="none" stroke="#6EE7B7" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round" />
        <path d="M214 26 C206 64, 186 84, 174 108" fill="none" stroke="#10B981" stroke-opacity="0.45" stroke-width="1.5" stroke-linecap="round" />
        <path d="M62 138 C108 118, 122 108, 146 92" fill="none" stroke="#10B981" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round" />
        <path d="M206 162 C216 138, 224 128, 238 118" fill="none" stroke="#6EE7B7" stroke-opacity="0.4" stroke-width="1.2" stroke-linecap="round" />
        <path d="M0 78 Q72 48 160 80 T320 64" fill="none" stroke="rgba(148,163,184,0.1)" stroke-width="0.9" />
        <path d="M0 112 Q96 86 184 114 T320 100" fill="none" stroke="rgba(148,163,184,0.08)" stroke-width="0.9" />
        <circle cx="146" cy="92" r="4" fill="#6EE7B7" />
        <circle cx="146" cy="92" r="10" fill="none" stroke="#6EE7B7" stroke-opacity="0.28" />
      </g>

      <!-- 7. Cesium 着色器特效 -->
      <g v-else-if="variant === 'shader'">
        <g transform="translate(160 92)">
          <ellipse cx="0" cy="0" rx="112" ry="44" fill="none" stroke="#10B981" stroke-opacity="0.16" stroke-width="1" />
          <ellipse cx="0" cy="0" rx="82" ry="32" fill="none" stroke="#10B981" stroke-opacity="0.32" stroke-width="1.2" />
          <ellipse cx="0" cy="0" rx="52" ry="20" fill="rgba(16,185,129,0.08)" stroke="#6EE7B7" stroke-opacity="0.6" stroke-width="1.4" />
          <ellipse cx="0" cy="0" rx="22" ry="8.5" fill="rgba(16,185,129,0.22)" stroke="#6EE7B7" stroke-width="1.5" />
          <path d="M-90,10 Q0,-82 90,10" fill="none" stroke="#6EE7B7" stroke-opacity="0.7" stroke-width="1.4" stroke-dasharray="6 4" />
          <path d="M-58,-6 Q0,-56 58,-6" fill="none" stroke="#10B981" stroke-opacity="0.45" stroke-width="1" />
          <circle cx="0" cy="-35" r="3" fill="#6EE7B7" />
        </g>
      </g>

      <!-- 8. 3D 角色动作展示台 -->
      <g v-else-if="variant === 'character'">
        <g transform="translate(160 118)">
          <ellipse cx="0" cy="0" rx="92" ry="22" fill="rgba(16,185,129,0.06)" stroke="rgba(16,185,129,0.34)" stroke-width="1" />
          <ellipse cx="0" cy="0" rx="58" ry="13" fill="none" stroke="rgba(148,163,184,0.2)" stroke-dasharray="3 3" />
        </g>
        <!-- 简约骨骼拓扑示意 -->
        <g stroke="#6EE7B7" stroke-opacity="0.72" stroke-width="1.6" stroke-linecap="round">
          <line x1="160" y1="42" x2="160" y2="82" />
          <line x1="160" y1="54" x2="132" y2="70" />
          <line x1="132" y1="70" x2="122" y2="90" />
          <line x1="160" y1="54" x2="188" y2="66" />
          <line x1="188" y1="66" x2="202" y2="50" />
          <line x1="160" y1="82" x2="144" y2="104" />
          <line x1="144" y1="104" x2="138" y2="122" />
          <line x1="160" y1="82" x2="176" y2="102" />
          <line x1="176" y1="102" x2="186" y2="120" />
        </g>
        <g fill="#10B981">
          <circle cx="160" cy="36" r="6" fill="rgba(16,185,129,0.24)" stroke="#6EE7B7" stroke-width="1.3" />
          <circle cx="160" cy="54" r="2.5" />
          <circle cx="160" cy="82" r="2.5" />
          <circle cx="132" cy="70" r="2.2" />
          <circle cx="188" cy="66" r="2.2" />
          <circle cx="202" cy="50" r="2.6" fill="#6EE7B7" />
        </g>
      </g>

      <!-- 9. 在线瓦片框选下载 -->
      <g v-else-if="variant === 'download'">
        <g stroke="rgba(148,163,184,0.16)" stroke-width="0.9" fill="none">
          <rect x="64" y="30" width="192" height="120" />
          <line x1="128" y1="30" x2="128" y2="150" />
          <line x1="192" y1="30" x2="192" y2="150" />
          <line x1="64" y1="70" x2="256" y2="70" />
          <line x1="64" y1="110" x2="256" y2="110" />
        </g>
        <rect x="128" y="70" width="64" height="40" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-width="1.4" />
        <rect x="192" y="70" width="64" height="40" fill="rgba(16,185,129,0.08)" stroke="#10B981" stroke-opacity="0.55" stroke-width="1.1" />
        <rect x="128" y="30" width="64" height="40" fill="rgba(16,185,129,0.06)" stroke="#10B981" stroke-opacity="0.45" stroke-width="1.1" />
        <path d="M160 80 L160 98 M153 91 L160 98 L167 91" fill="none" stroke="#6EE7B7" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        <!-- 框选角标 -->
        <path d="M124 38 L124 26 L136 26 M260 102 L260 114 L248 114" fill="none" stroke="#6EE7B7" stroke-width="1.6" />
      </g>

      <!-- 10. 数据结构白板 / 外链 -->
      <g v-else-if="variant === 'whiteboard'">
        <rect x="44" y="42" width="76" height="42" rx="6" fill="rgba(16,185,129,0.1)" stroke="rgba(16,185,129,0.48)" stroke-width="1.2" />
        <rect x="194" y="34" width="80" height="42" rx="6" fill="rgba(15,28,30,0.9)" stroke="rgba(148,163,184,0.34)" stroke-width="1.1" />
        <rect x="126" y="108" width="90" height="38" rx="6" fill="rgba(15,28,30,0.9)" stroke="rgba(16,185,129,0.32)" stroke-width="1.1" />
        <path d="M120 63 C152 63, 158 55, 194 55" fill="none" stroke="#6EE7B7" stroke-opacity="0.65" stroke-width="1.3" />
        <path d="M82 84 C82 126, 102 127, 126 127" fill="none" stroke="rgba(148,163,184,0.4)" stroke-width="1.2" stroke-dasharray="4 3" />
        <path d="M234 76 C234 118, 226 127, 216 127" fill="none" stroke="#10B981" stroke-opacity="0.55" stroke-width="1.2" />
        <circle cx="194" cy="55" r="2.5" fill="#6EE7B7" />
        <circle cx="126" cy="127" r="2.5" fill="#10B981" />
      </g>

      <!-- 11. GLSL 着色器笔记 -->
      <g v-else-if="variant === 'glsl'">
        <path d="M0 112 C48 64, 96 156, 144 92 C192 28, 240 132, 320 64" fill="none" stroke="#10B981" stroke-opacity="0.72" stroke-width="1.8" />
        <path d="M0 128 C56 80, 104 148, 156 100 C208 52, 248 122, 320 82" fill="none" stroke="#6EE7B7" stroke-opacity="0.4" stroke-width="1.2" />
        <path d="M0 144 C64 102, 112 140, 168 112 C224 84, 256 116, 320 98" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="1" />
        <circle cx="144" cy="92" r="28" fill="rgba(16,185,129,0.08)" stroke="rgba(110,231,183,0.3)" stroke-width="1" />
        <circle cx="144" cy="92" r="4" fill="#6EE7B7" />
      </g>

      <!-- 11.5 ShaderCity 动态水体城市 -->
      <g v-else-if="variant === 'shader-city'">
        <g fill="rgba(15,28,30,0.9)" stroke="rgba(16,185,129,0.28)" stroke-width="0.9">
          <rect x="28" y="34" width="38" height="26" rx="2" />
          <rect x="76" y="24" width="28" height="36" rx="2" />
          <rect x="210" y="96" width="44" height="30" rx="2" />
          <rect x="262" y="108" width="32" height="38" rx="2" />
        </g>
        <path d="M-10 132 C58 92, 118 118, 178 72 C232 30, 276 46, 330 22" fill="none" stroke="#38BDF8" stroke-opacity="0.34" stroke-width="18" stroke-linecap="round" />
        <path d="M-10 132 C58 92, 118 118, 178 72 C232 30, 276 46, 330 22" fill="none" stroke="#6CC9C4" stroke-opacity="0.72" stroke-width="3" stroke-linecap="round" />
        <path d="M-10 140 C60 100, 120 126, 180 80 C234 38, 278 54, 330 30" fill="none" stroke="#DEF2FF" stroke-opacity="0.45" stroke-width="1.2" stroke-dasharray="6 5" stroke-linecap="round" />
      </g>

      <!-- 12. 默认地形等高线几何兜底 -->
      <g v-else>
        <path d="M-10 140 C56 84, 118 118, 182 72 C240 30, 276 62, 330 34" fill="none" stroke="#10B981" stroke-opacity="0.42" stroke-width="1.4" />
        <path d="M-10 158 C64 108, 126 138, 194 94 C248 58, 282 82, 330 60" fill="none" stroke="#6EE7B7" stroke-opacity="0.24" stroke-width="1" />
        <path d="M-10 120 C52 62, 112 96, 174 52 C232 14, 272 44, 330 16" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="0.9" />
      </g>
    </svg>

    <div class="cover-scrim" :class="{ 'is-featured': featured }" aria-hidden="true"></div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import coverMaplibre from '@/assets/images/cover_maplibre_flagship_1797930626415.jpg'
import coverShaderCity from '@/assets/images/cover_shader_city.jpg'
import coverAstar from '@/assets/images/cover_astar_route_1797930626581.jpg'
import coverCesium from '@/assets/images/cover_cesium_globe_1797930625209.jpg'
import coverTerrain from '@/assets/images/cover_three_terrain_1797930626923.jpg'
import coverFluid from '@/assets/images/cover_webgl_fluid_1797930626126.jpg'
import coverSpatialIndex from '@/assets/images/cover_spatial_index_1797930626586.jpg'
import coverTianditu from '@/assets/images/cover_tianditu.jpg'
import coverLeaflet from '@/assets/images/cover_leaflet.jpg'
import coverBaidu from '@/assets/images/cover_baidu.jpg'
import coverPgrouting from '@/assets/images/cover_pgrouting_road_1797931767335.jpg'
import coverRiverRoute from '@/assets/images/cover_river_route_1797931757200.jpg'
import coverCesiumShader from '@/assets/images/cover_cesium_shader_1797931969100.jpg'
import coverCesiumRiver from '@/assets/images/cover_cesium_river_1797931968656.jpg'

const props = defineProps({
  cardKey: { type: String, required: true },
  title: { type: String, default: '' },
  cover: { type: String, default: '' },
  featured: { type: Boolean, default: false }
})

const imgFailed = ref(false)

const BUILTIN_COVERS = {
  '/maplibre-gl': coverMaplibre,
  '/shader-city': coverShaderCity,
  '/algo/astar-route': coverAstar,
  '/algo/pgrouting': coverPgrouting,
  '/algo/river-route': coverRiverRoute,
  '/cesium/location': coverCesium,
  '/cesium/shader': coverCesiumShader,
  '/lab3d/cesium-river': coverCesiumRiver,
  '/lab3d/terrain': coverTerrain,
  '/lab3d/simulation': coverFluid,
  '/algo/spatial-index': coverSpatialIndex,
  '/tianditu/location': coverTianditu,
  '/leaflet/location': coverLeaflet,
  '/baidu/location': coverBaidu
}

const VARIANT_MAP = {
  '/tianditu/location': 'locate-tdt',
  '/leaflet/location': 'layers',
  '/baidu/location': 'crs-grid',
  '/maplibre-osm': 'osm-tiles',
  '/shader-city': 'shader-city',
  '/mobile-entry': 'osm-tiles',
  '/algo/pgrouting': 'routing',
  '/algo/river-route': 'river',
  '/cesium/shader': 'shader',
  '/lab3d/cesium-river': 'river',
  '/threejs/character-stage': 'character',
  '/tianditu/download': 'download',
  '/tools/baidu-crs': 'crs-grid',
  'https://excalidraw.fungis.site': 'whiteboard',
  'https://blog.fungis.site': 'glsl'
}

const resolvedImage = computed(() => props.cover || BUILTIN_COVERS[props.cardKey] || '')
const variant = computed(() => VARIANT_MAP[props.cardKey] || 'default')
const uid = computed(() => props.cardKey.replace(/[^a-zA-Z0-9]/g, '_'))
</script>

<style scoped>
.cover-art {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #081214;
}

.cover-img,
.cover-svg {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  transform: scale(1);
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
  will-change: transform;
}

.cover-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    to top,
    rgba(15, 28, 30, 1) 0%,
    rgba(15, 28, 30, 0.36) 36%,
    transparent 68%
  );
}

.cover-scrim.is-featured {
  background:
    linear-gradient(
      to top,
      rgba(15, 28, 30, 0.96) 0%,
      rgba(15, 28, 30, 0.52) 42%,
      rgba(6, 13, 14, 0.14) 100%
    ),
    linear-gradient(
      to right,
      rgba(10, 20, 22, 0.72) 0%,
      rgba(10, 20, 22, 0.18) 54%,
      transparent 100%
    );
}

:global(.card:hover) .cover-img,
:global(.card:hover) .cover-svg {
  transform: scale(1.04);
}

@media (prefers-reduced-motion: reduce) {
  .cover-img,
  .cover-svg {
    transition: none;
  }

  :global(.card:hover) .cover-img,
  :global(.card:hover) .cover-svg {
    transform: none;
  }
}
</style>
