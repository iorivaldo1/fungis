<template>
  <div class="home-container">
    <BackgroundSpheres />
    <div class="content">
      <div class="category-tabs">
        <button v-for="tab in tabs" :key="tab.key" class="tab" :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key">{{ tab.label }}</button>
      </div>
      <div class="card-container">
        <div v-for="card in visibleCards" :key="card.path" class="card" :class="{ 'card-featured': card.featured }"
          :style="{ background: card.bg }" @click="navigateTo(card.path)">
          <div class="card-overlay"></div>
          <div class="card-badge" v-if="card.badge">{{ card.badge }}</div>
          <div class="card-content">
            <div class="card-icon">
              <!-- Dynamic Icon Component -->
              <component :is="card.icon" />
            </div>
            <h2>{{ card.title }}</h2>
            <div class="features">
              <span v-for="(tag, tIndex) in card.tags" :key="tIndex" class="tag">{{ tag }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
import { ref, computed, onMounted } from "vue";
import { MODULE_GROUPS, routes } from "../router/modules.config.js";
import { ICONS } from "../components/icons/index.js";
import BackgroundSpheres from "../components/BackgroundSpheres.vue";
import { isFeatureEnabled, getMobileEntryVisible } from "@/utils/mapConfig.js";

const router = useRouter();

const navigateTo = (path) => {
  router.push(path);
};

// 首页卡片由路由配置中心单一数据源驱动（meta.card），与侧边栏同源同名，不再硬编码
const collectCards = (routeList, parentPath = '') => {
  const items = [];
  for (const r of routeList) {
    const fullPath = r.path.startsWith('/') ? r.path : `${parentPath}/${r.path}`;
    if (r.children) {
      items.push(...collectCards(r.children, fullPath));
    } else if (r.meta && r.meta.card) {
      items.push({
        path: fullPath,
        title: r.meta.title,
        icon: ICONS[r.meta.icon],
        group: r.meta.group,
        order: r.meta.menuOrder || 0,
        featureFlag: r.meta.featureFlag || null,
        ...r.meta.card
      });
    }
  }
  return items;
};

// 推荐卡片置顶，其余按业务分组顺序排列；按后台特性开关动态显隐
const groupOrder = Object.fromEntries(MODULE_GROUPS.map((g, i) => [g.key, i]));
const allCards = collectCards(routes).sort((a, b) =>
  (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || groupOrder[a.group] - groupOrder[b.group] || a.order - b.order);

const cards = computed(() => allCards.filter(c => isFeatureEnabled(c.featureFlag)));

// 分类 Tab：全部 + 含可见卡片的业务分组
const tabs = computed(() => [
  { key: 'all', label: '全部' },
  ...MODULE_GROUPS.filter(g => !g.hidden && g.key !== 'home' && cards.value.some(c => c.group === g.key))
    .map(g => ({ key: g.key, label: g.label }))
]);
const activeTab = ref('all');
const visibleCards = computed(() =>
  activeTab.value === 'all' ? cards.value : cards.value.filter(c => c.group === activeTab.value));

onMounted(() => {
  getMobileEntryVisible().catch(() => {});
});
</script>

<style scoped>
.home-container {
  width: 100%;
  height: 100vh;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  padding: 20px;
  overflow-y: auto;
}

.content {
  width: 100%;
  max-width: 1400px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  position: relative;
  z-index: 1;
  pointer-events: none;
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  padding: 10px;
  pointer-events: auto;
}

.tab {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
  border: 1px solid rgba(94, 206, 144, 0.25);
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.25s ease;
  backdrop-filter: blur(4px);
}

.tab:hover {
  background: rgba(94, 206, 144, 0.15);
}

.tab.active {
  background: linear-gradient(135deg, #5ece90, #2a9d6e);
  color: #fff;
  border-color: transparent;
  box-shadow: 0 2px 8px rgba(94, 206, 144, 0.4);
}

.card-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  padding: 10px;
  user-select: none;
}

.card {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  height: 240px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
  transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  pointer-events: auto;
}

.card-badge {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 3;
  background: linear-gradient(135deg, #5ece90, #2a9d6e);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  letter-spacing: 0.04em;
  box-shadow: 0 2px 8px rgba(94, 206, 144, 0.5);
  pointer-events: none;
}

.card-featured {
  border-color: rgba(94, 206, 144, 0.6);
  box-shadow:
    0 0 0 1px rgba(94, 206, 144, 0.3),
    0 10px 30px rgba(0, 0, 0, 0.5),
    0 0 30px rgba(94, 206, 144, 0.15);
}

.card-featured .card-overlay {
  background: linear-gradient(to bottom,
      rgba(0, 0, 0, 0.05) 0%,
      rgba(0, 0, 0, 0.6) 100%);
}

.card-featured:hover {
  box-shadow:
    0 0 0 2px rgba(94, 206, 144, 0.7),
    0 15px 35px rgba(0, 0, 0, 0.6),
    0 0 50px rgba(94, 206, 144, 0.25);
}

.card-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  /* 让渐变底色透出，仅用轻薄遮罩保证文字可读 */
  background: linear-gradient(to bottom,
      rgba(0, 0, 0, 0.05) 0%,
      rgba(0, 0, 0, 0.55) 100%);
  transition: opacity 0.3s;
}

.card:hover {
  transform: translateY(-8px) scale(1.02);
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.6);
  border-color: var(--accent-color);
  z-index: 10;
}

.card:hover .card-overlay {
  background: linear-gradient(to bottom,
      rgba(0, 0, 0, 0) 0%,
      rgba(0, 0, 0, 0.65) 100%);
}

.card-content {
  position: relative;
  z-index: 2;
  height: 100%;
  padding: 20px;
  /* Reduced padding */
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  color: white;
}

.card-icon {
  width: 40px;
  /* Smaller icon */
  height: 40px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  background: rgba(94, 206, 144, 0.2);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(94, 206, 144, 0.3);
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
}

.card-icon svg {
  width: 26px;
  height: 26px;
  color: var(--accent-color);
}

.card h2 {
  font-size: 18px;
  /* Smaller title */
  font-weight: 700;
  margin-bottom: 10px;
  letter-spacing: 0.5px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
}

.features {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
  margin-bottom: auto;
  /* Push button to bottom */
  align-content: flex-start;
}

.tag {
  background: rgba(255, 255, 255, 0.15);
  color: #eee;
  padding: 3px 10px;
  /* Smaller tag padding */
  border-radius: 12px;
  font-size: 11px;
  /* Smaller tag font */
  backdrop-filter: blur(4px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  white-space: nowrap;
}

@media (max-width: 1300px) {
  .card-container {
    grid-template-columns: repeat(3, 1fr);
    /* Force 3 columns on mid-size screens */
  }
}

@media (max-width: 900px) {
  .home-container {
    height: auto;
    /* Allow scrolling on smaller screens */
    overflow: auto;
  }

  .card-container {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .card-container {
    grid-template-columns: 1fr;
  }
}
</style>
