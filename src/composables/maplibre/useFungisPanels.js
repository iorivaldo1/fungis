import { ref } from 'vue'

/**
 * fungis 底部圆形工具按钮与浮动面板的互斥联动
 *
 * 原实现：public/Public/js/fungis_maplibre_tools.js 的 bindPanelToggles / togglePanel，
 * 用 jQuery 抓 DOM 做 fadeIn/fadeOut 与 .active 类切换，activePanelId 存在单例对象上。
 * 现改为单一状态源：activePanelId 同时派生「面板 v-show」与「按钮 active 类」，
 * 页面模板不再被外部脚本直接改样式。
 */
export function useFungisPanels() {
  const activePanelId = ref(null)

  // 点击已展开的按钮则收起，否则切换（互斥）
  function togglePanel(panelId) {
    activePanelId.value = activePanelId.value === panelId ? null : panelId
  }

  // 供模块内部动作主动展开（如地图点击拾取后弹出点击查询面板）
  function openPanel(panelId) {
    activePanelId.value = panelId
  }

  function closePanel() {
    activePanelId.value = null
  }

  // 面板显隐：.fungis-popup-panel 的基础样式是 display:none 且位于被 gitignore 的
  // public/Public/lib 下，故显隐用内联 display 绑定，不依赖改那份共享 CSS
  function panelStyle(panelId) {
    return { display: activePanelId.value === panelId ? 'flex' : 'none' }
  }

  return { activePanelId, togglePanel, openPanel, closePanel, panelStyle }
}