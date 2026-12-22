<template>
  <div class="home-container" @click="onBackgroundClick">
    <SnowfallBackground ref="snowfallRef" />
    <div class="content">
      <header class="portal-header">
        <div class="portal-title-group">
          <h1 class="portal-title">FunGIS 空间计算工作台</h1>
          <span class="portal-count">{{ visibleCards.length }} 个模块</span>
        </div>

        <div class="category-tabs" role="tablist" aria-label="功能分组筛选">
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
        </div>
      </header>

      <div class="card-container">
        <component
          :is="card.externalUrl ? 'a' : 'div'"
          v-for="card in visibleCards"
          :key="card.externalUrl || card.path"
          class="card"
          :class="{ 'card-featured': card.featured }"
          :style="{ background: card.bg }"
          :href="card.externalUrl || undefined"
          :target="card.externalUrl ? '_blank' : undefined"
          :rel="card.externalUrl ? 'noopener noreferrer' : undefined"
          :role="card.externalUrl ? undefined : 'button'"
          :tabindex="card.externalUrl ? undefined : 0"
          @click="!card.externalUrl && navigateTo(card.path)"
          @keydown.enter="!card.externalUrl && navigateTo(card.path)"
          @keydown.space.prevent="!card.externalUrl && navigateTo(card.path)"
        >
          <div
            v-if="card.bgIcon"
            class="card-brand-bg"
            :style="{ backgroundImage: `url('${card.bgIcon}')`, ...(card.bgIconStyle || {}) }"
            aria-hidden="true"
          ></div>
          <div
            v-else-if="Array.isArray(card.bgIcons) && card.bgIcons.length"
            class="card-brand-bg-group"
            :style="card.bgIconsStyle || undefined"
            aria-hidden="true"
          >
            <img
              v-for="(icon, iIndex) in card.bgIcons"
              :key="typeof icon === 'string' ? `${icon}-${iIndex}` : `${icon.src}-${iIndex}`"
              :src="typeof icon === 'string' ? icon : icon.src"
              alt=""
              class="card-brand-bg-item"
              :style="typeof icon === 'string' ? undefined : icon.style"
            />
          </div>
          <div class="card-overlay" aria-hidden="true"></div>

          <div class="card-content">
            <div class="card-body">
              <h2 class="card-title">{{ card.title }}</h2>
              <p class="features">
                <template v-for="(tag, tIndex) in card.tags" :key="tIndex">
                  <span class="feature-item">{{ tag }}</span>
                  <span v-if="tIndex < card.tags.length - 1" class="feature-sep" aria-hidden="true">·</span>
                </template>
              </p>
            </div>
          </div>
        </component>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
import { ref, computed, onMounted } from "vue";
import { MODULE_GROUPS, routes } from "../router/modules.config.js";
import SnowfallBackground from "../components/SnowfallBackground.vue";
import { isFeatureEnabled, getMobileEntryVisible } from "@/utils/mapConfig.js";

const router = useRouter();
const snowfallRef = ref(null);

const navigateTo = (path) => {
  router.push(path);
};

const onBackgroundClick = (event) => {
  if (event.target && typeof event.target.closest === 'function') {
    if (event.target.closest('.card, .tab, .category-tabs, button, a')) {
      return;
    }
  }
  snowfallRef.value?.spawnAt(event.clientX, event.clientY);
};

// 首页卡片与左侧导航栏严格同源（modules.config.js）：外链分组取 externalLinks，普通分组取对应子路由
const externalLinkGroups = new Set(MODULE_GROUPS.filter(g => g.externalLinks).map(g => g.key));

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

const DARK_CARD_FALLBACK_BG = 'linear-gradient(145deg, rgba(11, 33, 31, 0.92) 0%, rgba(8, 25, 31, 0.95) 58%, rgba(7, 21, 29, 0.98) 100%)';

const externalCards = MODULE_GROUPS.flatMap(g =>
  (g.externalLinks || []).map((link, idx) => ({
    externalUrl: link.url,
    title: link.title,
    group: g.key,
    order: idx + 1,
    featureFlag: null,
    ...(link.card || { tags: [g.label], bg: DARK_CARD_FALLBACK_BG })
  }))
);

// 按业务分组与菜单顺序排列；按后台特性开关动态显隐
const groupOrder = Object.fromEntries(MODULE_GROUPS.map((g, i) => [g.key, i]));
const allCards = [...collectRouteCards(routes), ...externalCards];

const cards = computed(() => allCards.filter(c => isFeatureEnabled(c.featureFlag)));

// 分类 Tab：全部 + 与左侧导航栏一致的业务分组
const tabs = computed(() => [
  { key: 'all', label: '全部' },
  ...MODULE_GROUPS.filter(g => !g.hidden && g.key !== 'home' && cards.value.some(c => c.group === g.key))
    .map(g => ({ key: g.key, label: g.label }))
]);
const activeTab = ref('all');
const visibleCards = computed(() => {
  if (activeTab.value === 'all') {
    return [...cards.value].sort((a, b) =>
      (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || groupOrder[a.group] - groupOrder[b.group] || a.order - b.order
    );
  }
  return cards.value
    .filter(c => c.group === activeTab.value)
    .sort((a, b) => a.order - b.order);
});

onMounted(() => {
  getMobileEntryVisible().catch(() => {});
});
</script>

<style scoped>
.home-container {
  width: 100%;
  min-height: 100vh;
  height: 100vh;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 28px 32px 44px;
  overflow-y: auto;
  background:
    radial-gradient(ellipse 68% 46% at 14% 0%, rgba(94, 206, 144, 0.085) 0%, transparent 62%),
    radial-gradient(ellipse 56% 44% at 88% 100%, rgba(15, 118, 128, 0.095) 0%, transparent 65%),
    linear-gradient(155deg, #03100e 0%, #051817 48%, #071921 100%);
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}

.content {
  width: 100%;
  max-width: 1400px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 24px;
  position: relative;
  z-index: 1;
}

.portal-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  padding: 4px 2px 16px;
  border-bottom: 1px solid rgba(94, 206, 144, 0.11);
}

.portal-title-group {
  display: flex;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}

.portal-title {
  margin: 0;
  font-size: 21px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.015em;
  color: #edf7f3;
  white-space: nowrap;
}

.portal-count {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
  font-weight: 500;
  color: #7ca095;
  white-space: nowrap;
}

.category-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: rgba(5, 22, 20, 0.78);
  border: 1px solid rgba(94, 206, 144, 0.14);
}

.tab {
  background: transparent;
  color: #9cb9b0;
  border: 1px solid transparent;
  padding: 7px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}

.tab:hover {
  color: #e8f5f0;
  background: rgba(94, 206, 144, 0.08);
}

.tab:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 1px;
}

.tab.active {
  background: linear-gradient(160deg, rgba(0, 77, 58, 0.9) 0%, rgba(0, 102, 76, 0.76) 100%);
  color: #5ece90;
  font-weight: 600;
  border-color: rgba(94, 206, 144, 0.34);
  box-shadow: inset 0 1px 0 rgba(167, 243, 208, 0.12);
}

.card-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 18px;
  user-select: none;
}

.card {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  height: 172px;
  background: linear-gradient(145deg, rgba(11, 33, 31, 0.92) 0%, rgba(8, 25, 31, 0.95) 58%, rgba(7, 21, 29, 0.98) 100%);
  border: 1px solid rgba(94, 206, 144, 0.14);
  box-shadow: 0 6px 20px rgba(0, 8, 7, 0.32);
  transition:
    transform 0.18s cubic-bezier(0.16, 1, 0.3, 1),
    border-color 0.18s ease,
    box-shadow 0.18s ease;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  text-decoration: none;
  color: inherit;
}

.card-featured {
  border-color: rgba(94, 206, 144, 0.28);
  box-shadow:
    inset 0 1px 0 rgba(94, 206, 144, 0.24),
    0 6px 22px rgba(0, 10, 9, 0.36);
}

.card:hover {
  transform: translateY(-4px);
  border-color: rgba(94, 206, 144, 0.56);
  box-shadow:
    0 14px 28px rgba(0, 10, 9, 0.48),
    0 0 0 1px rgba(94, 206, 144, 0.16);
}

.card:focus-visible {
  outline: 2px solid #5ece90;
  outline-offset: 2px;
}

.card-brand-bg {
  position: absolute;
  right: 12px;
  bottom: 10px;
  width: 86px;
  height: 86px;
  z-index: 0;
  background-repeat: no-repeat;
  background-position: right bottom;
  background-size: contain;
  opacity: 0.24;
  filter: drop-shadow(0 6px 14px rgba(0, 8, 7, 0.38));
  transition:
    transform 0.2s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.2s ease;
  pointer-events: none;
}

.card:hover .card-brand-bg {
  transform: scale(1.06);
  opacity: 0.44;
}

.card-brand-bg-group {
  position: absolute;
  right: 16px;
  bottom: 14px;
  z-index: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  opacity: 0.34;
  filter: drop-shadow(0 6px 14px rgba(0, 8, 7, 0.38));
  transform-origin: right bottom;
  transition:
    transform 0.2s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.2s ease;
  pointer-events: none;
}

.card-brand-bg-item {
  width: 42px;
  height: 42px;
  object-fit: contain;
  display: block;
}

.card:hover .card-brand-bg-group {
  transform: scale(1.05);
  opacity: 0.58;
}

.card-overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    125deg,
    rgba(6, 20, 19, 0.26) 0%,
    rgba(6, 20, 19, 0.04) 58%,
    rgba(6, 20, 19, 0.16) 100%
  );
  pointer-events: none;
}

.card-content {
  position: relative;
  z-index: 2;
  height: 100%;
  padding: 22px 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  text-align: left;
  color: #f1f8f5;
}

.card-body {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.015em;
  color: #f1f8f5;
  max-width: 92%;
  text-wrap: balance;
}

.features {
  margin: 0;
  padding-right: 76px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  font-size: 12.5px;
  line-height: 1.55;
  color: #90afa5;
}

.feature-item {
  white-space: nowrap;
}

.feature-sep {
  color: rgba(144, 175, 165, 0.45);
  user-select: none;
}

@media (max-width: 1280px) {
  .card-container {
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  }
}

@media (max-width: 900px) {
  .home-container {
    height: auto;
    padding: 20px 20px 36px;
    overflow: auto;
  }

  .portal-header {
    align-items: flex-start;
  }

  .card-container {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .home-container {
    padding: 16px 16px 32px;
  }

  .portal-title {
    font-size: 18px;
  }

  .card-container {
    grid-template-columns: 1fr;
  }

  .card {
    height: 156px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tab,
  .card,
  .card-brand-bg,
  .card-brand-bg-group {
    transition: none;
  }

  .card:hover,
  .card:hover .card-brand-bg,
  .card:hover .card-brand-bg-group {
    transform: none;
  }
}
</style>
