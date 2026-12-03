/**
 * MapLibre 与门户入口全局配置管理模块
 * 1. 提供本地矢量瓦片切片最大级别（LOCAL_MAX_ZOOM）的动态获取与配置持久化
 * 2. 提供门户「地图工作台 -> 移动端」入口显示开关（showMobileEntry）的响应式状态与持久化
 * 3. 提供规划路径 WebGL Shader 动态效果风格（routeShaderStyle）的响应式状态、持久化与跨引擎实时联动
 * 4. 提供起终点及多点 3D 立体模型 Shader 风格（pinShaderStyle）的响应式状态、持久化与跨引擎实时联动
 */

import { reactive } from 'vue'

export const DEFAULT_LOCAL_MAX_ZOOM = 14
export const STORAGE_KEY = 'fungis_maplibre_local_max_zoom'
export const STORAGE_TIME_KEY = 'fungis_maplibre_zoom_updated_at'

export const DEFAULT_SHOW_MOBILE_ENTRY = false
export const MOBILE_ENTRY_STORAGE_KEY = 'fungis_show_mobile_entry'
export const MOBILE_ENTRY_TIME_KEY = 'fungis_show_mobile_entry_updated_at'

export const DEFAULT_ROUTE_SHADER_STYLE = 'flow_pulse'
export const ROUTE_SHADER_STORAGE_KEY = 'fungis_route_shader_style'
export const ROUTE_SHADER_TIME_KEY = 'fungis_route_shader_style_updated_at'
export const ROUTE_SHADER_CHANGE_EVENT = 'fungis:route-shader-change'

export const ROUTE_SHADER_OPTIONS = [
  {
    value: 'flow_pulse',
    modeIndex: 0,
    label: '方向流光脉冲',
    badge: '霓虹辉光',
    desc: '柔和霓虹外光晕叠加方向流光脉冲波，沿起点向终点平滑推进',
    previewClass: 'preview-flow-pulse'
  },
  {
    value: 'comet_trail',
    modeIndex: 1,
    label: '高速彗星光弹',
    badge: '极速穿梭',
    desc: '半透明底光轨道上高亮光头拖出渐隐光尾疾驰，行进方向高对比醒目',
    previewClass: 'preview-comet-trail'
  },
  {
    value: 'chevron_ribbon',
    modeIndex: 2,
    label: '节奏光带波纹',
    badge: '航道光纹',
    desc: '沿路径程序化合成 V 形方向光纹与节奏能量波，呈现清晰动态航道感',
    previewClass: 'preview-chevron-ribbon'
  }
]

export const DEFAULT_PIN_SHADER_STYLE = 'crystal_beacon'
export const PIN_SHADER_STORAGE_KEY = 'fungis_pin_shader_style'
export const PIN_SHADER_TIME_KEY = 'fungis_pin_shader_style_updated_at'
export const PIN_SHADER_CHANGE_EVENT = 'fungis:pin-shader-change'

export const PIN_SHADER_OPTIONS = [
  {
    value: 'crystal_beacon',
    modeIndex: 0,
    label: '悬浮棱晶信标',
    badge: '八面棱晶',
    desc: '立体切面八面体棱晶悬浮自转，配倾斜能量环与地面雷达脉冲波',
    previewClass: 'preview-crystal-beacon'
  },
  {
    value: 'holo_pillar',
    modeIndex: 1,
    label: '立体光柱定位塔',
    badge: '全息光柱',
    desc: '六角基座升起上升流光半透明光柱，顶端悬浮高亮呼吸脉冲光球',
    previewClass: 'preview-holo-pillar'
  },
  {
    value: 'cyber_pin',
    modeIndex: 2,
    label: '3D 科技图钉',
    badge: '金属质感',
    desc: '经典立体锥针与斜角金属徽章头部结合，内嵌脉动核心与地面投影',
    previewClass: 'preview-cyber-pin'
  }
]

let cachedMaxZoom = null

const parseBoolFlag = (val) => {
  if (typeof val === 'boolean') return val
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
  }
  return null
}

export const normalizeRouteShaderStyle = (val) => {
  if (typeof val !== 'string') return null
  const normalized = val.trim().toLowerCase()
  const matched = ROUTE_SHADER_OPTIONS.find(opt => opt.value === normalized)
  return matched ? matched.value : null
}

export const getRouteShaderModeIndex = (style) => {
  const normalized = normalizeRouteShaderStyle(style) || DEFAULT_ROUTE_SHADER_STYLE
  const matched = ROUTE_SHADER_OPTIONS.find(opt => opt.value === normalized)
  return matched ? matched.modeIndex : 0
}

export const getRouteShaderOption = (style) => {
  const normalized = normalizeRouteShaderStyle(style) || DEFAULT_ROUTE_SHADER_STYLE
  return ROUTE_SHADER_OPTIONS.find(opt => opt.value === normalized) || ROUTE_SHADER_OPTIONS[0]
}

export const normalizePinShaderStyle = (val) => {
  if (typeof val !== 'string') return null
  const normalized = val.trim().toLowerCase()
  const matched = PIN_SHADER_OPTIONS.find(opt => opt.value === normalized)
  return matched ? matched.value : null
}

export const getPinShaderModeIndex = (style) => {
  const normalized = normalizePinShaderStyle(style) || DEFAULT_PIN_SHADER_STYLE
  const matched = PIN_SHADER_OPTIONS.find(opt => opt.value === normalized)
  return matched ? matched.modeIndex : 0
}

export const getPinShaderOption = (style) => {
  const normalized = normalizePinShaderStyle(style) || DEFAULT_PIN_SHADER_STYLE
  return PIN_SHADER_OPTIONS.find(opt => opt.value === normalized) || PIN_SHADER_OPTIONS[0]
}

const readLocalMobileEntryFlag = () => {
  try {
    const raw = localStorage.getItem(MOBILE_ENTRY_STORAGE_KEY)
    const parsed = parseBoolFlag(raw)
    if (parsed !== null) return parsed
  } catch (e) {
    console.warn('[mapConfig] 读取移动端入口开关 localStorage 失败:', e)
  }
  return DEFAULT_SHOW_MOBILE_ENTRY
}

const readLocalRouteShaderStyle = () => {
  try {
    const raw = localStorage.getItem(ROUTE_SHADER_STORAGE_KEY)
    const parsed = normalizeRouteShaderStyle(raw)
    if (parsed !== null) return parsed
  } catch (e) {
    console.warn('[mapConfig] 读取规划路径 Shader 风格 localStorage 失败:', e)
  }
  return DEFAULT_ROUTE_SHADER_STYLE
}

const readLocalPinShaderStyle = () => {
  try {
    const raw = localStorage.getItem(PIN_SHADER_STORAGE_KEY)
    const parsed = normalizePinShaderStyle(raw)
    if (parsed !== null) return parsed
  } catch (e) {
    console.warn('[mapConfig] 读取起终点 3D 模型 Shader 风格 localStorage 失败:', e)
  }
  return DEFAULT_PIN_SHADER_STYLE
}

const dispatchRouteShaderChange = (style) => {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  try {
    window.dispatchEvent(new CustomEvent(ROUTE_SHADER_CHANGE_EVENT, {
      detail: {
        style,
        modeIndex: getRouteShaderModeIndex(style)
      }
    }))
  } catch (e) {
    // 忽略事件广播异常
  }
}

const dispatchPinShaderChange = (style) => {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  try {
    window.dispatchEvent(new CustomEvent(PIN_SHADER_CHANGE_EVENT, {
      detail: {
        style,
        modeIndex: getPinShaderModeIndex(style)
      }
    }))
  } catch (e) {
    // 忽略事件广播异常
  }
}

const getConfigApiEndpoint = () => {
  const base = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_BASE_URL || '')
  return `${base}/get_geo_pg/api/maplibre/config`
}

/**
 * 响应式门户功能开关与可视化配置状态（供侧边栏、首页卡片、后台配置页、地图引擎实时联动）
 */
export const portalFeatureFlags = reactive({
  showMobileEntry: readLocalMobileEntryFlag(),
  routeShaderStyle: readLocalRouteShaderStyle(),
  pinShaderStyle: readLocalPinShaderStyle()
})

export const isFeatureEnabled = (flagKey) => {
  if (!flagKey) return true
  return Boolean(portalFeatureFlags[flagKey])
}

// 跨标签页同步：后台页切换配置后，已打开的地图页与主站标签页立即生效
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event) => {
    if (event.key === MOBILE_ENTRY_STORAGE_KEY) {
      const parsed = parseBoolFlag(event.newValue)
      portalFeatureFlags.showMobileEntry = parsed !== null ? parsed : DEFAULT_SHOW_MOBILE_ENTRY
    } else if (event.key === ROUTE_SHADER_STORAGE_KEY) {
      const parsed = normalizeRouteShaderStyle(event.newValue) || DEFAULT_ROUTE_SHADER_STYLE
      portalFeatureFlags.routeShaderStyle = parsed
      dispatchRouteShaderChange(parsed)
    } else if (event.key === PIN_SHADER_STORAGE_KEY) {
      const parsed = normalizePinShaderStyle(event.newValue) || DEFAULT_PIN_SHADER_STYLE
      portalFeatureFlags.pinShaderStyle = parsed
      dispatchPinShaderChange(parsed)
    }
  })
}

const fetchRemoteMapConfig = async () => {
  try {
    const res = await fetch(`/config/map_config.json?_t=${Date.now()}`, {
      headers: { 'Accept': 'application/json' }
    })
    if (res.ok) {
      return await res.json()
    }
  } catch (e) {
    // 忽略文件不存在或网络异常
  }
  return null
}

/**
 * 异步获取当前配置的 MapLibre 最大瓦片层级 LOCAL_MAX_ZOOM
 * 优先级：
 * 1. 检查本地管理员/用户浏览器配置 (localStorage)
 * 2. 尝试读取服务端静态配置文件 (/config/map_config.json)
 * 3. 兜底默认值 (14)
 *
 * @returns {Promise<number>} 当前生效的切片最大级别
 */
export const getLocalMaxZoom = async () => {
  // 1. 优先读取 localStorage 中的自定义配置
  try {
    const localVal = localStorage.getItem(STORAGE_KEY)
    if (localVal !== null && localVal !== '') {
      const parsed = parseInt(localVal, 10)
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 24) {
        cachedMaxZoom = parsed
        return parsed
      }
    }
  } catch (e) {
    console.warn('[mapConfig] 读取 localStorage 失败:', e)
  }

  // 2. 尝试从服务端静态文件 /config/map_config.json 读取全局统一配置
  const data = await fetchRemoteMapConfig()
  if (data) {
    const zoom = parseInt(data.localMaxZoom, 10)
    if (!isNaN(zoom) && zoom >= 1 && zoom <= 24) {
      cachedMaxZoom = zoom
      return zoom
    }
  }

  // 3. 兜底默认值 14
  cachedMaxZoom = DEFAULT_LOCAL_MAX_ZOOM
  return DEFAULT_LOCAL_MAX_ZOOM
}

/**
 * 同步获取当前配置（适用于无法 await 的纯同步闭包或事件监听）
 * @returns {number}
 */
export const getLocalMaxZoomSync = () => {
  if (cachedMaxZoom !== null) {
    return cachedMaxZoom
  }
  try {
    const localVal = localStorage.getItem(STORAGE_KEY)
    if (localVal !== null && localVal !== '') {
      const parsed = parseInt(localVal, 10)
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 24) {
        cachedMaxZoom = parsed
        return parsed
      }
    }
  } catch (e) {}
  return DEFAULT_LOCAL_MAX_ZOOM
}

/**
 * 异步获取「地图工作台 -> 移动端」入口显示开关状态
 * 优先级：
 * 1. 当前浏览器 localStorage 配置
 * 2. 服务端静态配置文件 (/config/map_config.json 中的 showMobileEntry)
 * 3. 兜底默认值 (false，默认隐藏)
 *
 * @returns {Promise<boolean>}
 */
export const getMobileEntryVisible = async () => {
  try {
    const raw = localStorage.getItem(MOBILE_ENTRY_STORAGE_KEY)
    const parsed = parseBoolFlag(raw)
    if (parsed !== null) {
      portalFeatureFlags.showMobileEntry = parsed
      return parsed
    }
  } catch (e) {
    console.warn('[mapConfig] 读取移动端入口开关失败:', e)
  }

  const data = await fetchRemoteMapConfig()
  if (data) {
    const remoteFlag = parseBoolFlag(data.showMobileEntry)
    if (remoteFlag !== null) {
      portalFeatureFlags.showMobileEntry = remoteFlag
      return remoteFlag
    }
  }

  portalFeatureFlags.showMobileEntry = DEFAULT_SHOW_MOBILE_ENTRY
  return DEFAULT_SHOW_MOBILE_ENTRY
}

/**
 * 同步获取当前移动端入口开关状态
 * @returns {boolean}
 */
export const getMobileEntryVisibleSync = () => {
  return Boolean(portalFeatureFlags.showMobileEntry)
}

/**
 * 异步获取规划路径 Shader 动态效果风格
 * 优先级：
 * 1. 当前浏览器 localStorage 配置
 * 2. 服务端静态配置文件 (/config/map_config.json 中的 routeShaderStyle)
 * 3. 兜底默认值 ('flow_pulse')
 *
 * @returns {Promise<string>}
 */
export const getRouteShaderStyle = async () => {
  try {
    const raw = localStorage.getItem(ROUTE_SHADER_STORAGE_KEY)
    const parsed = normalizeRouteShaderStyle(raw)
    if (parsed !== null) {
      portalFeatureFlags.routeShaderStyle = parsed
      return parsed
    }
  } catch (e) {
    console.warn('[mapConfig] 读取规划路径 Shader 风格失败:', e)
  }

  const data = await fetchRemoteMapConfig()
  if (data) {
    const remoteStyle = normalizeRouteShaderStyle(data.routeShaderStyle)
    if (remoteStyle !== null) {
      portalFeatureFlags.routeShaderStyle = remoteStyle
      return remoteStyle
    }
  }

  portalFeatureFlags.routeShaderStyle = DEFAULT_ROUTE_SHADER_STYLE
  return DEFAULT_ROUTE_SHADER_STYLE
}

/**
 * 同步获取当前规划路径 Shader 动态效果风格
 * @returns {string}
 */
export const getRouteShaderStyleSync = () => {
  return normalizeRouteShaderStyle(portalFeatureFlags.routeShaderStyle) || DEFAULT_ROUTE_SHADER_STYLE
}

/**
 * 保存规划路径 Shader 动态效果风格并广播至所有已挂载地图引擎
 * @param {string} style - 'flow_pulse' | 'comet_trail' | 'chevron_ribbon'
 * @returns {Promise<string>}
 */
export const saveRouteShaderStyle = async (style) => {
  const nextStyle = normalizeRouteShaderStyle(style)
  if (!nextStyle) {
    throw new Error('无效的规划路径 Shader 风格选项')
  }

  const updateTime = new Date().toLocaleString()
  try {
    localStorage.setItem(ROUTE_SHADER_STORAGE_KEY, nextStyle)
    localStorage.setItem(ROUTE_SHADER_TIME_KEY, updateTime)
  } catch (e) {
    console.error('[mapConfig] 写入规划路径 Shader 风格 localStorage 失败:', e)
  }

  portalFeatureFlags.routeShaderStyle = nextStyle
  dispatchRouteShaderChange(nextStyle)

  try {
    const authority = sessionStorage.getItem('authority') || 'serverAdmin'
    await fetch(getConfigApiEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': authority
      },
      body: JSON.stringify({
        localMaxZoom: getLocalMaxZoomSync(),
        showMobileEntry: getMobileEntryVisibleSync(),
        routeShaderStyle: nextStyle,
        pinShaderStyle: getPinShaderStyleSync(),
        updatedAt: updateTime
      })
    }).catch(() => {})
  } catch (e) {}

  return nextStyle
}

/**
 * 异步获取起终点 3D 立体模型 Shader 风格
 * 优先级：
 * 1. 当前浏览器 localStorage 配置
 * 2. 服务端静态配置文件 (/config/map_config.json 中的 pinShaderStyle)
 * 3. 兜底默认值 ('crystal_beacon')
 *
 * @returns {Promise<string>}
 */
export const getPinShaderStyle = async () => {
  try {
    const raw = localStorage.getItem(PIN_SHADER_STORAGE_KEY)
    const parsed = normalizePinShaderStyle(raw)
    if (parsed !== null) {
      portalFeatureFlags.pinShaderStyle = parsed
      return parsed
    }
  } catch (e) {
    console.warn('[mapConfig] 读取起终点 3D 模型 Shader 风格失败:', e)
  }

  const data = await fetchRemoteMapConfig()
  if (data) {
    const remoteStyle = normalizePinShaderStyle(data.pinShaderStyle)
    if (remoteStyle !== null) {
      portalFeatureFlags.pinShaderStyle = remoteStyle
      return remoteStyle
    }
  }

  portalFeatureFlags.pinShaderStyle = DEFAULT_PIN_SHADER_STYLE
  return DEFAULT_PIN_SHADER_STYLE
}

/**
 * 同步获取当前起终点 3D 立体模型 Shader 风格
 * @returns {string}
 */
export const getPinShaderStyleSync = () => {
  return normalizePinShaderStyle(portalFeatureFlags.pinShaderStyle) || DEFAULT_PIN_SHADER_STYLE
}

/**
 * 保存起终点 3D 立体模型 Shader 风格并广播至所有已挂载地图引擎
 * @param {string} style - 'crystal_beacon' | 'holo_pillar' | 'cyber_pin'
 * @returns {Promise<string>}
 */
export const savePinShaderStyle = async (style) => {
  const nextStyle = normalizePinShaderStyle(style)
  if (!nextStyle) {
    throw new Error('无效的起终点 3D 模型 Shader 风格选项')
  }

  const updateTime = new Date().toLocaleString()
  try {
    localStorage.setItem(PIN_SHADER_STORAGE_KEY, nextStyle)
    localStorage.setItem(PIN_SHADER_TIME_KEY, updateTime)
  } catch (e) {
    console.error('[mapConfig] 写入起终点 3D 模型 Shader 风格 localStorage 失败:', e)
  }

  portalFeatureFlags.pinShaderStyle = nextStyle
  dispatchPinShaderChange(nextStyle)

  try {
    const authority = sessionStorage.getItem('authority') || 'serverAdmin'
    await fetch(getConfigApiEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': authority
      },
      body: JSON.stringify({
        localMaxZoom: getLocalMaxZoomSync(),
        showMobileEntry: getMobileEntryVisibleSync(),
        routeShaderStyle: getRouteShaderStyleSync(),
        pinShaderStyle: nextStyle,
        updatedAt: updateTime
      })
    }).catch(() => {})
  } catch (e) {}

  return nextStyle
}

/**
 * 保存「地图工作台 -> 移动端」入口显示开关状态
 * @param {boolean} visible
 * @returns {Promise<boolean>}
 */
export const saveMobileEntryVisible = async (visible) => {
  const nextVal = Boolean(visible)
  const updateTime = new Date().toLocaleString()

  try {
    localStorage.setItem(MOBILE_ENTRY_STORAGE_KEY, String(nextVal))
    localStorage.setItem(MOBILE_ENTRY_TIME_KEY, updateTime)
  } catch (e) {
    console.error('[mapConfig] 写入移动端入口开关 localStorage 失败:', e)
  }

  portalFeatureFlags.showMobileEntry = nextVal

  // 静默尝试调用后端可能存在的配置保存接口
  try {
    const authority = sessionStorage.getItem('authority') || 'serverAdmin'
    await fetch(getConfigApiEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': authority
      },
      body: JSON.stringify({
        localMaxZoom: getLocalMaxZoomSync(),
        showMobileEntry: nextVal,
        routeShaderStyle: getRouteShaderStyleSync(),
        pinShaderStyle: getPinShaderStyleSync(),
        updatedAt: updateTime
      })
    }).catch(() => {})
  } catch (e) {}

  return nextVal
}

/**
 * 保存最大层级配置
 * @param {number|string} newZoom - 新的切片最大级别
 * @returns {Promise<number>}
 */
export const saveLocalMaxZoom = async (newZoom) => {
  const val = parseInt(newZoom, 10)
  if (isNaN(val) || val < 1 || val > 24) {
    throw new Error('切片最大层级必须是 1 到 24 之间的正整数')
  }

  const updateTime = new Date().toLocaleString()
  try {
    localStorage.setItem(STORAGE_KEY, String(val))
    localStorage.setItem(STORAGE_TIME_KEY, updateTime)
  } catch (e) {
    console.error('[mapConfig] 写入 localStorage 失败:', e)
  }

  cachedMaxZoom = val

  // 静默尝试调用后端可能存在的接口（若后端后续扩展了相应保存路由）
  try {
    const authority = sessionStorage.getItem('authority') || 'serverAdmin'
    await fetch(getConfigApiEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': authority
      },
      body: JSON.stringify({
        localMaxZoom: val,
        showMobileEntry: getMobileEntryVisibleSync(),
        routeShaderStyle: getRouteShaderStyleSync(),
        pinShaderStyle: getPinShaderStyleSync(),
        updatedAt: updateTime
      })
    }).catch(() => {})
  } catch (e) {}

  return val
}

/**
 * 获取层级语义化说明文字
 * @param {number} zoom
 * @returns {string}
 */
export const getZoomDescription = (zoom) => {
  const z = parseInt(zoom, 10)
  if (z <= 10) return '全国/省级大范围宏观级别'
  if (z === 11 || z === 12) return '市级宏观范围'
  if (z === 13) return '区县级中尺度'
  if (z === 14) return '乡镇街道级 (默认已解压数据层级)'
  if (z === 15) return '高精度村庄/道路级 (需服务器已解压 15 级切片)'
  if (z >= 16) return '超高精细度 (需服务器拥有对应高层级切片)'
  return '自定义层级'
}

/**
 * 生成可在服务器上一键执行的全局同步命令（保留全部全局可视化配置项）
 * @param {number} [zoom]
 * @param {boolean} [showMobileEntry]
 * @param {string} [routeShaderStyle]
 * @param {string} [pinShaderStyle]
 * @returns {string}
 */
export const generateServerSyncCommand = (
  zoom = getLocalMaxZoomSync(),
  showMobileEntry = getMobileEntryVisibleSync(),
  routeShaderStyle = getRouteShaderStyleSync(),
  pinShaderStyle = getPinShaderStyleSync()
) => {
  const payload = JSON.stringify({
    localMaxZoom: Number(zoom) || DEFAULT_LOCAL_MAX_ZOOM,
    showMobileEntry: Boolean(showMobileEntry),
    routeShaderStyle: normalizeRouteShaderStyle(routeShaderStyle) || DEFAULT_ROUTE_SHADER_STYLE,
    pinShaderStyle: normalizePinShaderStyle(pinShaderStyle) || DEFAULT_PIN_SHADER_STYLE,
    updatedAt: new Date().toISOString()
  })
  return `mkdir -p /etc/nginx/html/fungis/config && echo '${payload}' > /etc/nginx/html/fungis/config/map_config.json`
}

