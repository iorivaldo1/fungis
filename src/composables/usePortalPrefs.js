import { ref } from 'vue'

const SNOW_STORAGE_KEY = 'fungis_portal_snow_enabled'

const readInitialSnow = () => {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(SNOW_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

// 默认关闭雪景彩蛋，确保工作台背景纯净不干扰阅读
export const snowEnabled = ref(readInitialSnow())

export const toggleSnowEnabled = () => {
  snowEnabled.value = !snowEnabled.value
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SNOW_STORAGE_KEY, snowEnabled.value ? '1' : '0')
    } catch {
      // 忽略本地存储写入异常
    }
  }
}
