import { reactive, watch } from 'vue'

const STORAGE_KEY = 'fungis_cesium_wheel_prefs_v1'

export const DEFAULT_CESIUM_WHEEL_PREFS = Object.freeze({
  // Cesium 默认 zoomFactor=5.0 跨度过大，默认柔化为 2.0
  zoomFactor: 2.0,
  // Cesium 默认 inertiaZoom=0.8 惯性偏长，默认柔化为 0.65
  inertiaZoom: 0.65,
  // 左下角可拖拽缩放条 UI 默认隐藏，可在设置面板随时开启
  showZoomBar: false
})

export const CESIUM_WHEEL_PRESETS = Object.freeze([
  { key: 'fine', label: '精细', zoomFactor: 1.0, inertiaZoom: 0.45 },
  { key: 'smooth', label: '柔和', zoomFactor: 2.0, inertiaZoom: 0.65 },
  { key: 'native', label: '原生', zoomFactor: 5.0, inertiaZoom: 0.8 }
])

const clamp = (val, min, max, fallback) => {
  const num = Number(val)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

const loadInitialPrefs = () => {
  const base = { ...DEFAULT_CESIUM_WHEEL_PREFS }
  if (typeof window === 'undefined') return base
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return base
    return {
      zoomFactor: clamp(parsed.zoomFactor, 0.4, 6.0, base.zoomFactor),
      inertiaZoom: clamp(parsed.inertiaZoom, 0, 0.95, base.inertiaZoom),
      showZoomBar: Boolean(parsed.showZoomBar)
    }
  } catch {
    return base
  }
}

// 模块级共享响应式状态：所有 Cesium 页面实时联动并持久化到 localStorage
export const cesiumWheelPrefs = reactive(loadInitialPrefs())

watch(
  cesiumWheelPrefs,
  (val) => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          zoomFactor: clamp(val.zoomFactor, 0.4, 6.0, DEFAULT_CESIUM_WHEEL_PREFS.zoomFactor),
          inertiaZoom: clamp(val.inertiaZoom, 0, 0.95, DEFAULT_CESIUM_WHEEL_PREFS.inertiaZoom),
          showZoomBar: Boolean(val.showZoomBar)
        })
      )
    } catch {
      // 忽略隐私模式或存储配额异常
    }
  },
  { deep: true }
)

export const applyCesiumWheelPreset = (preset) => {
  if (!preset) return
  cesiumWheelPrefs.zoomFactor = preset.zoomFactor
  cesiumWheelPrefs.inertiaZoom = preset.inertiaZoom
}

export const resetCesiumWheelPrefs = () => {
  cesiumWheelPrefs.zoomFactor = DEFAULT_CESIUM_WHEEL_PREFS.zoomFactor
  cesiumWheelPrefs.inertiaZoom = DEFAULT_CESIUM_WHEEL_PREFS.inertiaZoom
  cesiumWheelPrefs.showZoomBar = DEFAULT_CESIUM_WHEEL_PREFS.showZoomBar
}
