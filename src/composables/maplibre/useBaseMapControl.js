import { ref } from 'vue'

export const PBF_THEMES = [
  { value: 'dark', label: '暗黑' },
  { value: 'standard', label: '标准' },
  { value: 'plain', label: '素色' }
]

/**
 * 底图控制条：矢量底图显隐与主题真值归 WmtsRoadManager
 * 这里只保留可渲染状态并转发调用，主题未就绪时按管理器真值回写
 */
export function useBaseMapControl({ getWmts = () => window.WmtsRoadManager } = {}) {
  const baseMapVisible = ref(true)
  const pbfTheme = ref('standard')

  function wmts() {
    const inst = getWmts()
    return inst && inst.isInitialized ? inst : null
  }

  function onBaseMapChange(event) {
    const visible = !!(event && event.target && event.target.checked)
    baseMapVisible.value = visible
    const inst = wmts()
    if (inst && typeof inst.setBaseMapVisible === 'function') {
      inst.setBaseMapVisible(visible)
    }
  }

  function setTheme(theme) {
    if (!theme || pbfTheme.value === theme) return
    const inst = wmts()
    if (!inst || typeof inst.setPbfTheme !== 'function') return
    inst.setPbfTheme(theme)
    pbfTheme.value = inst.currentPbfTheme || pbfTheme.value
  }

  function attach() {
    const inst = getWmts()
    if (!inst) return
    baseMapVisible.value = inst.baseMapVisible !== false
    pbfTheme.value = inst.currentPbfTheme || 'standard'
  }

  return { baseMapVisible, pbfTheme, pbfThemes: PBF_THEMES, attach, onBaseMapChange, setTheme }
}
