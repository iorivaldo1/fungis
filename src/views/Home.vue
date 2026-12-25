<template>
  <div class="home-container" @click="onBackgroundClick">
    <!-- 可选飘雪彩蛋（默认关闭，可在左下角侧栏开关切换，最大透明度 0.15） -->
    <SnowfallBackground v-if="snowEnabled" ref="snowfallRef" />

    <!-- GIS 极简背景底纹：微点阵坐标网格 + 极淡地形等高线 SVG -->
    <div class="bg-dot-grid" aria-hidden="true"></div>
    <svg class="bg-contours" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="#6EE7B7" stroke-width="1">
        <path d="M-80 180 C160 60, 320 260, 560 150 C800 40, 960 220, 1220 120 C1340 74, 1420 110, 1540 90" />
        <path d="M-80 240 C190 120, 350 310, 590 205 C830 100, 990 270, 1250 175 C1370 132, 1440 165, 1540 150" />
        <path d="M-80 310 C220 190, 390 360, 620 265 C860 170, 1020 330, 1280 240 C1390 202, 1460 230, 1540 218" />
        <path d="M-60 680 C180 560, 360 760, 640 640 C900 528, 1090 710, 1340 590 C1420 552, 1480 580, 1540 572" />
        <path d="M-60 748 C210 630, 390 818, 670 704 C930 598, 1120 772, 1370 658 C1440 626, 1490 648, 1540 642" />
      </g>
    </svg>

    <div class="content">
      <!-- 两层结构顶栏 -->
      <header class="portal-header">
        <!-- 第一行：品牌标题、模块计数徽章、实时搜索框 -->
        <div class="header-top-row">
          <div class="portal-title-group">
            <h1 class="portal-title">FunGIS 空间计算工作台</h1>
            <span class="portal-count">{{ visibleCards.length }} 个模块</span>
          </div>

          <div class="search-box" :class="{ 'is-focused': isSearchFocused }">
            <svg class="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="9" cy="9" r="6" />
              <line x1="13.5" y1="13.5" x2="17" y2="17" />
            </svg>
            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              class="search-input"
              placeholder="搜索模块或技术栈（Cesium、WebGL、PostGIS）"
              aria-label="搜索空间计算模块"
              @focus="isSearchFocused = true"
              @blur="isSearchFocused = false"
              @keydown.esc="clearSearchAndBlur"
            />
            <button
              v-if="searchQuery"
              type="button"
              class="search-clear"
              aria-label="清空搜索"
              @click="searchQuery = ''; searchInputRef?.focus()"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                <line x1="4" y1="4" x2="12" y2="12" />
                <line x1="12" y1="4" x2="4" y2="12" />
              </svg>
            </button>
            <kbd v-else class="search-kbd">⌘K</kbd>
          </div>
        </div>

        <!-- 第二行：圆角胶囊分类筛选栏 -->
        <nav class="category-tabs" role="tablist" aria-label="功能分组筛选">
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.key"
            class="tab"
            :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </nav>
      </header>

      <!-- 4 列响应式 Bento 网格 -->
      <div v-if="visibleCards.length" class="card-container">
        <component
          :is="card.externalUrl ? 'a' : 'div'"
          v-for="card in visibleCards"
          :key="card.externalUrl || card.path"
          class="card"
          :class="{ 'is-bento-featured': isBentoFeatured(card) }"
          :href="card.externalUrl || undefined"
          :target="card.externalUrl ? '_blank' : undefined"
          :rel="card.externalUrl ? 'noopener noreferrer' : undefined"
          :role="card.externalUrl ? undefined : 'button'"
          :tabindex="card.externalUrl ? undefined : 0"
          @click="!card.externalUrl && navigateTo(card.path)"
          @keydown.enter="!card.externalUrl && navigateTo(card.path)"
          @keydown.space.prevent="!card.externalUrl && navigateTo(card.path)"
        >
          <!-- 顶部 16:9 封面预览槽位（精选大卡为全幅背景渐隐） -->
          <div class="card-media">
            <ModuleCoverArt
              :card-key="card.externalUrl || card.path"
              :title="card.title"
              :cover="card.cover || ''"
              :featured="isBentoFeatured(card)"
            />
          </div>

          <!-- 极淡单色水印（仅作背景点缀，与前景技术栈底座彻底隔离） -->
          <img
            v-if="getWatermarkIcon(card)"
            :src="getWatermarkIcon(card)"
            alt=""
            class="card-watermark"
            aria-hidden="true"
          />

          <!-- 右上角跳转箭头 -->
          <span class="card-jump" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <line x1="4.5" y1="11.5" x2="11.5" y2="4.5" />
              <polyline points="6 4.5 11.5 4.5 11.5 10" />
            </svg>
          </span>

          <!-- 卡片正文内容 -->
          <div class="card-content">
            <div class="card-text-block">
              <h2 class="card-title">{{ card.title }}</h2>
              <div class="tag-list">
                <span
                  v-for="(tag, tIndex) in card.tags.slice(0, 4)"
                  :key="tIndex"
                  class="tag-pill"
                >
                  {{ tag }}
                </span>
              </div>
            </div>

            <div class="card-footer">
              <div class="stack-group" :aria-label="`${card.title} 技术栈`">
                <span
                  v-for="(icon, iIndex) in getCardIcons(card)"
                  :key="`${icon.src}-${iIndex}`"
                  class="stack-badge"
                  :title="icon.label"
                >
                  <img :src="icon.src" :alt="icon.label" class="stack-icon" loading="lazy" />
                </span>
              </div>

              <span class="card-group-label">
                {{ card.externalUrl ? '外部链接' : getGroupLabel(card.group) }}
              </span>
            </div>
          </div>
        </component>
      </div>

      <!-- 搜索无结果空状态 -->
      <div v-else class="empty-state">
        <p class="empty-title">未找到匹配的模块</p>
        <p class="empty-desc">可以尝试搜索「Cesium」「WebGL」「PostGIS」「MapLibre」或切换分类筛选。</p>
        <button type="button" class="empty-reset-btn" @click="resetFilters">清空筛选</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
import { ref, computed, onMounted, onUnmounted } from "vue";
import { MODULE_GROUPS, routes } from "../router/modules.config.js";
import SnowfallBackground from "../components/SnowfallBackground.vue";
import ModuleCoverArt from "../components/home/ModuleCoverArt.vue";
import { isFeatureEnabled, getMobileEntryVisible } from "@/utils/mapConfig.js";
import { snowEnabled } from "@/composables/usePortalPrefs.js";

const FEATURED_PATHS = ['/maplibre-gl', '/shader-city'];

const router = useRouter();
const snowfallRef = ref(null);
const searchInputRef = ref(null);
const searchQuery = ref('');
const isSearchFocused = ref(false);
const activeTab = ref('all');

const navigateTo = (path) => {
  router.push(path);
};

const onBackgroundClick = (event) => {
  if (!snowEnabled.value) return;
  if (event.target && typeof event.target.closest === 'function') {
    if (event.target.closest('.card, .tab, .category-tabs, .search-box, button, a, input')) {
      return;
    }
  }
  snowfallRef.value?.spawnAt(event.clientX, event.clientY);
};

const clearSearchAndBlur = () => {
  if (searchQuery.value) {
    searchQuery.value = '';
  } else {
    searchInputRef.value?.blur();
  }
};

const resetFilters = () => {
  searchQuery.value = '';
  activeTab.value = 'all';
};

// 首页卡片与左侧导航栏严格同源（modules.config.js）
const externalLinkGroups = new Set(MODULE_GROUPS.filter(g => g.externalLinks).map(g => g.key));
const groupLabelMap = Object.fromEntries(MODULE_GROUPS.map(g => [g.key, g.label]));
const groupOrder = Object.fromEntries(MODULE_GROUPS.map((g, i) => [g.key, i]));

const getGroupLabel = (key) => groupLabelMap[key] || '';

const collectRouteCards = (routeList, parentPath = '') => {
  const items = [];
  for (const r of routeList) {
    const fullPath = r.path.startsWith('/') ? r.path : `${parentPath}/${r.path}`;
    if (r.children) {
      items.push(...collectRouteCards(r.children, fullPath));
    } else if (r.meta && r.meta.group && r.meta.card && !externalLinkGroups.has(r.meta.group)) {
      items.push({
        path: fullPath,
        title: r.meta.title,
        group: r.meta.group,
        order: r.meta.menuOrder || 0,
        featureFlag: r.meta.featureFlag || null,
        ...r.meta.card
      });
    }
  }
  return items;
};

const externalCards = MODULE_GROUPS.flatMap(g =>
  (g.externalLinks || []).map((link, idx) => ({
    externalUrl: link.url,
    title: link.title,
    group: g.key,
    order: idx + 1,
    featureFlag: null,
    ...(link.card || { tags: [g.label] })
  }))
);

const allCards = [...collectRouteCards(routes), ...externalCards];
const cards = computed(() => allCards.filter(c => isFeatureEnabled(c.featureFlag)));

// 分类 Tab：全部 + 与左侧导航栏一致的业务分组
const tabs = computed(() => [
  { key: 'all', label: '全部' },
  ...MODULE_GROUPS
    .filter(g => !g.hidden && g.key !== 'home' && cards.value.some(c => c.group === g.key))
    .map(g => ({ key: g.key, label: g.label }))
]);

const normalizedQuery = computed(() => searchQuery.value.trim().toLowerCase());

const visibleCards = computed(() => {
  const q = normalizedQuery.value;
  let list = cards.value.filter(c => {
    const matchTab = activeTab.value === 'all' || c.group === activeTab.value;
    if (!matchTab) return false;
    if (!q) return true;
    const haystack = [
      c.title,
      getGroupLabel(c.group),
      ...(Array.isArray(c.tags) ? c.tags : [])
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });

  if (activeTab.value === 'all') {
    return [...list].sort((a, b) => {
      // 「全部」视图无搜索时将旗舰卡片置顶为 Bento 2 列大卡，并列排在首行
      if (!q) {
        const aIdx = FEATURED_PATHS.indexOf(a.path);
        const bIdx = FEATURED_PATHS.indexOf(b.path);
        if (aIdx !== bIdx) {
          return (aIdx === -1 ? Infinity : aIdx) - (bIdx === -1 ? Infinity : bIdx);
        }
      }
      return groupOrder[a.group] - groupOrder[b.group] || a.order - b.order;
    });
  }

  return [...list].sort((a, b) => a.order - b.order);
});

const isBentoFeatured = (card) =>
  activeTab.value === 'all' && !normalizedQuery.value && FEATURED_PATHS.includes(card.path);

const ICON_LABEL_MAP = {
  'maplibre-icon': 'MapLibre GL',
  'geoserver': 'GeoServer',
  'pgrouting': 'pgRouting',
  'pgrb': 'PGRB A*',
  'postgis': 'PostGIS',
  'postgresql': 'PostgreSQL',
  'tianditu': '天地图',
  'baidu-map': '百度地图',
  'leaflet-leaf': 'Leaflet',
  'cesium': 'Cesium.js',
  'threejs': 'Three.js',
  'webgl': 'WebGL',
  'osm': 'OpenStreetMap',
  'qgis': 'QGIS',
  'arcgis': 'ArcGIS',
  'mixamo': 'Mixamo',
  'excalidraw': 'Excalidraw'
};

const getIconLabel = (src) => {
  const filename = (src || '').split('/').pop()?.replace(/\.[^.]+$/, '') || '';
  return ICON_LABEL_MAP[filename] || filename;
};

const getCardIcons = (card) => {
  if (Array.isArray(card.bgIcons) && card.bgIcons.length) {
    return card.bgIcons.map(icon => {
      const src = typeof icon === 'string' ? icon : icon.src;
      return { src, label: getIconLabel(src) };
    });
  }
  if (card.bgIcon) {
    return [{ src: card.bgIcon, label: getIconLabel(card.bgIcon) }];
  }
  return [];
};

const getWatermarkIcon = (card) => {
  const icons = getCardIcons(card);
  return icons.length ? icons[0].src : '';
};

const onGlobalKeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchInputRef.value?.focus();
    return;
  }
  if (e.key === '/' && document.activeElement !== searchInputRef.value) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    e.preventDefault();
    searchInputRef.value?.focus();
  }
};

onMounted(() => {
  getMobileEntryVisible().catch(() => {});
  window.addEventListener('keydown', onGlobalKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown);
});
</script>

<style scoped>
/* ---------- 页面底层画布与 Design Tokens ---------- */
.home-container {
  --bg-canvas: #060D0E;
  --accent: #10B981;
  --accent-soft: #6EE7B7;
  --surface: rgba(15, 28, 30, 0.72);
  --border-default: rgba(255, 255, 255, 0.08);
  --border-hover: rgba(16, 185, 129, 0.48);
  --text-primary: #F1F5F9;
  --text-secondary: #94A3B8;
  --text-muted: #64748B;

  width: 100%;
  min-height: 100vh;
  height: 100vh;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 32px 36px 56px;
  overflow-y: auto;
  overflow-x: hidden;
  background:
    radial-gradient(ellipse 80% 45% at 50% -10%, rgba(16, 185, 129, 0.14), transparent 70%),
    var(--bg-canvas);
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

/* 微点阵坐标网格底纹 */
.bg-dot-grid {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image: radial-gradient(rgba(148, 163, 184, 0.85) 1px, transparent 1px);
  background-size: 28px 28px;
  opacity: 0.075;
}

/* 极淡地形等高线 SVG 纹理 */
.bg-contours {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
  opacity: 0.06;
}

.content {
  width: 100%;
  max-width: 1420px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  position: relative;
  z-index: 1;
}

/* ---------- 两层顶栏 ---------- */
.portal-header {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 4px 0 2px;
}

.header-top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
}

.portal-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.portal-title {
  margin: 0;
  font-size: 23px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.01em;
  color: var(--text-primary);
  white-space: nowrap;
}

.portal-count {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 9999px;
  background: rgba(16, 185, 129, 0.1);
  border: 1px solid rgba(16, 185, 129, 0.24);
  color: var(--accent-soft);
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

/* 实时搜索框 */
.search-box {
  position: relative;
  display: flex;
  align-items: center;
  width: 320px;
  max-width: 100%;
  height: 38px;
  padding: 0 10px 0 12px;
  border-radius: 10px;
  background: rgba(15, 28, 30, 0.72);
  border: 1px solid var(--border-default);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
}

.search-box.is-focused {
  border-color: rgba(16, 185, 129, 0.52);
  background: rgba(15, 28, 30, 0.9);
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.12);
}

.search-icon {
  width: 15px;
  height: 15px;
  color: var(--text-muted);
  flex-shrink: 0;
  margin-right: 8px;
}

.search-box.is-focused .search-icon {
  color: var(--accent-soft);
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  font-family: inherit;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.search-kbd {
  flex-shrink: 0;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: var(--text-muted);
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 10.5px;
  line-height: 1.2;
}

.search-clear {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  padding: 3px;
  border: none;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-secondary);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.search-clear:hover {
  background: rgba(255, 255, 255, 0.14);
  color: var(--text-primary);
}

/* 第二行：分类筛选胶囊栏 */
.category-tabs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tab {
  background: rgba(15, 28, 30, 0.56);
  color: var(--text-secondary);
  border: 1px solid rgba(255, 255, 255, 0.07);
  padding: 7px 16px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.tab:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.14);
}

.tab:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.tab.active {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.18) 100%);
  color: var(--accent-soft);
  font-weight: 600;
  border-color: rgba(16, 185, 129, 0.58);
  box-shadow: 0 0 16px rgba(16, 185, 129, 0.16), inset 0 1px 0 rgba(110, 231, 183, 0.22);
}

/* ---------- 4 列响应式 Bento 网格 ---------- */
.card-container {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-flow: dense;
  gap: 20px;
  user-select: none;
}

/* ---------- 单张模块卡片 ---------- */
.card {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  background: var(--surface);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--border-default);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 6px 20px -8px rgba(0, 0, 0, 0.45);
  transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
    border-color 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 0.22s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.card:hover {
  transform: translateY(-4px);
  border-color: var(--border-hover);
  box-shadow:
    0 14px 30px -10px rgba(0, 0, 0, 0.6),
    0 0 18px rgba(16, 185, 129, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.09);
}

.card:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* 顶部 16:9 封面槽位 */
.card-media {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  flex-shrink: 0;
}

/* 极淡单色水印 */
.card-watermark {
  position: absolute;
  right: -8px;
  bottom: -10px;
  width: 78px;
  height: 78px;
  object-fit: contain;
  opacity: 0.05;
  filter: grayscale(1) brightness(2);
  pointer-events: none;
  z-index: 1;
}

/* 右上角跳转箭头 */
.card-jump {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 4;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(6, 13, 14, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: var(--text-primary);
  opacity: 0.35;
  transform: translate(0, 0);
  transition: opacity 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
    transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1),
    color 0.22s ease,
    border-color 0.22s ease,
    background-color 0.22s ease;
}

.card-jump svg {
  width: 14px;
  height: 14px;
}

.card:hover .card-jump {
  opacity: 1;
  color: var(--accent-soft);
  border-color: rgba(16, 185, 129, 0.45);
  background: rgba(6, 13, 14, 0.82);
  transform: translate(2px, -2px);
}

/* 卡片正文与底部信息 */
.card-content {
  position: relative;
  z-index: 2;
  flex: 1;
  padding: 14px 16px 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  text-align: left;
}

.card-text-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.01em;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 关键词微胶囊 */
.tag-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.tag-pill {
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.16);
  color: var(--accent-soft);
  border-radius: 4px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.45;
  white-space: nowrap;
}

/* 底部技术栈图标底座组 */
.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.stack-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stack-badge {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.06);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  opacity: 0.8;
  transition: opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;
}

.card:hover .stack-badge {
  opacity: 1;
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(16, 185, 129, 0.24);
}

.stack-icon {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.card-group-label {
  font-size: 11.5px;
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

/* ---------- Bento 精选大卡（跨 2 列，保持与首行同高对齐） ---------- */
.card.is-bento-featured {
  grid-column: span 2;
  min-height: 320px;
  justify-content: flex-end;
  border-color: rgba(16, 185, 129, 0.28);
}

.card.is-bento-featured .card-media {
  position: absolute;
  inset: 0;
  aspect-ratio: auto;
  height: 100%;
  z-index: 0;
}

.card.is-bento-featured .card-content {
  flex: 0 0 auto;
  padding: 24px 26px 18px;
  gap: 16px;
  background: linear-gradient(
    to top,
    rgba(6, 13, 14, 0.9) 0%,
    rgba(6, 13, 14, 0.45) 55%,
    transparent 100%
  );
}

.card.is-bento-featured .card-title {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.015em;
}

.card.is-bento-featured .card-footer {
  border-top-color: rgba(255, 255, 255, 0.08);
}

/* ---------- 空状态 ---------- */
.empty-state {
  padding: 72px 24px;
  border-radius: 14px;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  background: rgba(15, 28, 30, 0.45);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.empty-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.empty-reset-btn {
  margin-top: 8px;
  padding: 8px 18px;
  border-radius: 8px;
  border: 1px solid rgba(16, 185, 129, 0.45);
  background: rgba(16, 185, 129, 0.12);
  color: var(--accent-soft);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.empty-reset-btn:hover {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(16, 185, 129, 0.7);
}

/* ---------- 响应式适配：1920(4列) / 1280(3列) / 768(2列) / 移动端(1列) ---------- */
@media (max-width: 1280px) {
  .home-container {
    padding: 28px 28px 48px;
  }

  .card-container {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .home-container {
    height: auto;
    padding: 22px 20px 40px;
    overflow: auto;
  }

  .header-top-row {
    align-items: flex-start;
  }

  .search-box {
    width: 100%;
  }

  .card-container {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
}

@media (max-width: 768px) {
  .card.is-bento-featured {
    grid-column: span 1;
    min-height: auto;
    justify-content: flex-start;
  }

  .card.is-bento-featured .card-media {
    position: relative;
    inset: auto;
    aspect-ratio: 16 / 9;
    height: auto;
  }

  .card.is-bento-featured .card-content {
    flex: 1;
    padding: 14px 16px;
    background: none;
  }

  .card.is-bento-featured .card-title {
    font-size: 16px;
  }
}

@media (max-width: 600px) {
  .home-container {
    padding: 18px 16px 32px;
  }

  .portal-title {
    font-size: 19px;
  }

  .card-container {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .search-kbd {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tab,
  .card,
  .card-jump,
  .stack-badge,
  .search-box {
    transition: none;
  }

  .card:hover,
  .card:hover .card-jump {
    transform: none;
  }
}
</style>
