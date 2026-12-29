/**
 * 移动端 3D 建筑程序化立面纹理图集与日夜双主题引擎（MapLibre GL v4）
 *
 * 风格与层数档位体系（严格遵循「默认层数用白模，有层数按档位切风格」）：
 *   - 档位 0（≤ 3 层 / 默认或缺失层数）：纯净白模风格（日间素雅白模 / 夜景深蓝素模）
 *   - 档位 1（4 – 6 层）：暖砖陶土 / 米石洋房住宅风格（A/B 双变体）
 *   - 档位 2（7 – 11 层）：现代浅灰石材 / 暖灰板楼与小高层风格（A/B 双变体）
 *   - 档位 3（12 – 19 层）：横向带形窗铝板 / 暖金石材商务办公风格（A/B 双变体）
 *   - 档位 4（20 – 32 层）：蓝银全景幕墙 / 青灰现代玻璃塔楼风格（A/B 双变体）
 *   - 档位 5（≥ 33 层）：超白水晶飞翼幕墙 / 黑金奢华超高层地标风格（A/B 双变体）
 *
 * 所有 22 套纹理均由离屏 Canvas 以 pixelRatio: 4（128×128 -> 32×32 CSS px）离线生成，
 * 零外部图片依赖，并通过 feature-state.floors 实现编辑层数后的实时风格切换。
 */

export const BUILDING_THEMES = {
  DAY: 'day',
  NIGHT: 'night',
}

export const BUILDING_RENDER_MODES = {
  UNIFORM: 'uniform',
  HEIGHT: 'height',
  SHADER: 'shader',
}

// 按钮点击循环顺序：原始统一高度(10m) -> 真实高度白模 -> 楼层立面 Shader -> 原始统一高度(10m)
export const BUILDING_RENDER_MODE_ORDER = [
  BUILDING_RENDER_MODES.UNIFORM,
  BUILDING_RENDER_MODES.HEIGHT,
  BUILDING_RENDER_MODES.SHADER,
]

export const UNIFORM_BUILDING_HEIGHT = 10

export function normalizeBuildingRenderMode(mode, fallback = BUILDING_RENDER_MODES.UNIFORM) {
  if (mode === true) return BUILDING_RENDER_MODES.SHADER
  if (mode === false) return BUILDING_RENDER_MODES.HEIGHT
  if (
    mode === BUILDING_RENDER_MODES.UNIFORM ||
    mode === BUILDING_RENDER_MODES.HEIGHT ||
    mode === BUILDING_RENDER_MODES.SHADER
  ) {
    return mode
  }
  return fallback
}

export function getNextBuildingRenderMode(mode) {
  const current = normalizeBuildingRenderMode(mode)
  const idx = BUILDING_RENDER_MODE_ORDER.indexOf(current)
  const nextIdx = (idx + 1) % BUILDING_RENDER_MODE_ORDER.length
  return BUILDING_RENDER_MODE_ORDER[nextIdx]
}

export const BUILDING_SHADOW_LAYER_ID = 'mobile-3d-buildings-shadow'
export const BUILDING_OUTLINE_LAYER_ID = 'mobile-3d-buildings-outline'
export const BUILDING_FACADE_LAYER_ID = 'mobile-3d-buildings-facade'
export const BUILDING_ROOF_LAYER_ID = 'mobile-3d-buildings-roof'
export const BUILDING_HIGHLIGHT_LAYER_ID = 'mobile-3d-buildings-highlight'

// 默认层数阈值：≤ 3 层（含未赋值 0 层、1~3 层默认烘焙体块）采用纯净白模风格
export const DEFAULT_WHITE_MODEL_MAX_FLOORS = 3

const FACADE_SIZE = 128
const FACADE_PIXEL_RATIO = 4

export const FACADE_IMAGE_IDS = {
  day: {
    whiteModel: 'facade-day-white-model',
    tier1A: 'facade-day-t1-brick',
    tier1B: 'facade-day-t1-stucco',
    tier2A: 'facade-day-t2-stone',
    tier2B: 'facade-day-t2-modern',
    tier3A: 'facade-day-t3-ribbon',
    tier3B: 'facade-day-t3-bronze',
    tier4A: 'facade-day-t4-curtain-blue',
    tier4B: 'facade-day-t4-curtain-slate',
    tier5A: 'facade-day-t5-landmark-crystal',
    tier5B: 'facade-day-t5-landmark-gold',
  },
  night: {
    whiteModel: 'facade-night-white-model',
    tier1A: 'facade-night-t1-brick',
    tier1B: 'facade-night-t1-stucco',
    tier2A: 'facade-night-t2-stone',
    tier2B: 'facade-night-t2-modern',
    tier3A: 'facade-night-t3-ribbon',
    tier3B: 'facade-night-t3-bronze',
    tier4A: 'facade-night-t4-curtain-blue',
    tier4B: 'facade-night-t4-curtain-slate',
    tier5A: 'facade-night-t5-landmark-crystal',
    tier5B: 'facade-night-t5-landmark-gold',
  },
}

/**
 * 根据建筑层数返回可读的风格档位文案（供编辑面板实时展示）
 */
export function describeBuildingStyleByFloors(floors) {
  const f = Number(floors) || 0
  if (f <= DEFAULT_WHITE_MODEL_MAX_FLOORS) return '默认白模（≤3层）'
  if (f <= 6) return '暖砖洋房（4–6层）'
  if (f <= 11) return '现代板楼（7–11层）'
  if (f <= 19) return '带窗商务（12–19层）'
  if (f <= 32) return '全景幕墙（20–32层）'
  return '超高层地标（≥33层）'
}

function createPrng(seed) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function createFacadeCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = FACADE_SIZE
  canvas.height = FACADE_SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  return { canvas, ctx }
}

/* ========================================================================== *
 * 档位 0：默认白模纹理（无窗格干扰，纯哑光建筑素模，由 MapLibre 方向光塑造明暗）
 * ========================================================================== */

function renderWhiteModelFacade(isNight) {
  const { ctx } = createFacadeCanvas()
  // 极轻微的垂直柔和过渡，还原干净素雅的白模体块质感
  const grad = ctx.createLinearGradient(0, 0, 0, FACADE_SIZE)
  if (isNight) {
    grad.addColorStop(0, '#1f2e45')
    grad.addColorStop(1, '#182438')
  } else {
    grad.addColorStop(0, '#e8eef4')
    grad.addColorStop(1, '#dce5ee')
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/* ========================================================================== *
 * 日间 5 大层数档位立面纹理（每档位 A/B 两款差异化风格）
 * ========================================================================== */

/** 档位 1（4–6层）：暖红砖陶土 / 暖米白洋房 */
function renderDayTier1Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 1017 : 2029)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const wallBase = variant === 'a' ? '#c9977f' : '#e0d6c6'
  const trim = variant === 'a' ? '#efe7dc' : '#f0ebe2'
  const shadow = variant === 'a' ? 'rgba(66, 36, 26, 0.28)' : 'rgba(72, 62, 50, 0.22)'
  const glassTop = variant === 'a' ? '#2e3f4f' : '#3a4e5e'
  const glassBot = variant === 'a' ? '#516a80' : '#5e7a90'

  ctx.fillStyle = wallBase
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  // 砖石横缝微肌理
  for (let y = 0; y < FACADE_SIZE; y += 4) {
    ctx.fillStyle = variant === 'a'
      ? (y % 8 === 0 ? 'rgba(92,46,32,0.12)' : 'rgba(255,244,234,0.08)')
      : (y % 8 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(80,68,54,0.05)')
    ctx.fillRect(0, y, FACADE_SIZE, 1.5)
  }

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    ctx.fillStyle = trim
    ctx.fillRect(0, y0, FACADE_SIZE, 2.5)
    ctx.fillStyle = shadow
    ctx.fillRect(0, y0 + 2.5, FACADE_SIZE, 1.2)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const winX = x0 + 3
      const winY = y0 + 5
      const winW = bayW - 6
      const winH = floorH - 7

      ctx.fillStyle = 'rgba(30, 32, 38, 0.42)'
      ctx.fillRect(winX - 1, winY - 1, winW + 2, winH + 1.5)

      const grad = ctx.createLinearGradient(winX, winY, winX + winW, winY + winH)
      grad.addColorStop(0, glassTop)
      grad.addColorStop(0.55, glassBot)
      grad.addColorStop(1, glassTop)
      ctx.fillStyle = grad
      ctx.fillRect(winX, winY, winW, winH)

      const r = rand()
      if (r > 0.62) {
        ctx.fillStyle = 'rgba(246, 240, 228, 0.36)'
        ctx.fillRect(winX + 1, winY + 1, winW * 0.45, winH - 2)
      } else if (r < 0.25) {
        ctx.fillStyle = 'rgba(18, 26, 36, 0.3)'
        ctx.fillRect(winX + 1, winY + 1, winW - 2, winH - 2)
      }

      ctx.fillStyle = trim
      ctx.fillRect(winX + Math.floor(winW / 2), winY, 1, winH)
      ctx.fillRect(winX - 1, winY + winH, winW + 2, 1.5)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 档位 2（7–11层）：现代浅暖灰真石漆 / 浅银灰板楼小高层 */
function renderDayTier2Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 2311 : 2749)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const wall = variant === 'a' ? '#dad4ca' : '#d2d9e0'
  const pillar = variant === 'a' ? '#cbc3b6' : '#c0cad4'
  const ledge = variant === 'a' ? '#ece8e0' : '#e6ecf2'
  const glassA = variant === 'a' ? '#3b5368' : '#3e5970'
  const glassB = variant === 'a' ? '#63839e' : '#6b8da8'

  ctx.fillStyle = wall
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    ctx.fillStyle = ledge
    ctx.fillRect(0, y0, FACADE_SIZE, 2.5)
    ctx.fillStyle = 'rgba(30, 41, 59, 0.2)'
    ctx.fillRect(0, y0 + 2.5, FACADE_SIZE, 1.2)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      // 宽开间落地窗 + 阳台分格
      const winX = x0 + 2
      const winY = y0 + 4.5
      const winW = bayW - 4
      const winH = floorH - 6.5

      const grad = ctx.createLinearGradient(winX, winY, winX, winY + winH)
      grad.addColorStop(0, glassA)
      grad.addColorStop(0.5, glassB)
      grad.addColorStop(1, glassA)
      ctx.fillStyle = grad
      ctx.fillRect(winX, winY, winW, winH)

      const r = rand()
      if (r > 0.66) {
        ctx.fillStyle = 'rgba(230, 240, 248, 0.28)'
        ctx.fillRect(winX + 1, winY + 1, winW - 2, winH * 0.45)
      } else if (r < 0.24) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'
        ctx.fillRect(winX + 1, winY + 1, winW - 2, winH - 2)
      }

      // 下部半透明阳台护栏横条
      ctx.fillStyle = variant === 'a' ? 'rgba(232, 226, 216, 0.55)' : 'rgba(218, 228, 238, 0.52)'
      ctx.fillRect(winX, winY + winH - 3, winW, 3)
      ctx.fillStyle = 'rgba(51, 65, 85, 0.4)'
      ctx.fillRect(winX, winY + winH - 3.5, winW, 0.8)

      // 竖向结构柱
      ctx.fillStyle = pillar
      ctx.fillRect(x0, y0, 2, floorH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 档位 3（12–19层）：横向带形窗现代商务 / 暖金石材商务办公 */
function renderDayTier3Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 3041 : 4057)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const spandrelTop = variant === 'a' ? '#ced7e0' : '#d5c9b8'
  const spandrelBot = variant === 'a' ? '#b8c4d0' : '#bfa98e'
  const mullion = variant === 'a' ? '#a7b5c4' : '#96826a'
  const glassA = variant === 'a' ? '#33536e' : '#454e57'
  const glassB = variant === 'a' ? '#5e88ab' : '#6f7b87'

  ctx.fillStyle = spandrelTop
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    const bandY = y0 + 5.2
    const bandH = floorH - 7

    const spGrad = ctx.createLinearGradient(0, y0, 0, y0 + 5.2)
    spGrad.addColorStop(0, spandrelTop)
    spGrad.addColorStop(1, spandrelBot)
    ctx.fillStyle = spGrad
    ctx.fillRect(0, y0, FACADE_SIZE, 5.2)

    ctx.fillStyle = 'rgba(24, 34, 48, 0.3)'
    ctx.fillRect(0, bandY - 1, FACADE_SIZE, 1.2)

    const gGrad = ctx.createLinearGradient(0, bandY, 0, bandY + bandH)
    gGrad.addColorStop(0, glassA)
    gGrad.addColorStop(0.5, glassB)
    gGrad.addColorStop(1, glassA)
    ctx.fillStyle = gGrad
    ctx.fillRect(0, bandY, FACADE_SIZE, bandH)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const r = rand()
      if (r > 0.56) {
        ctx.fillStyle = 'rgba(220, 238, 252, 0.24)'
        ctx.fillRect(x0 + 2, bandY + 1, bayW - 4, bandH * 0.45)
      } else if (r < 0.28) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)'
        ctx.fillRect(x0 + 2, bandY + 1, bayW - 4, bandH - 2)
      }

      ctx.fillStyle = b % 2 === 0 ? spandrelBot : mullion
      ctx.fillRect(x0, y0, b % 2 === 0 ? 2.5 : 1.2, floorH)
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
    ctx.fillRect(0, bandY + bandH, FACADE_SIZE, 1)
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 档位 4（20–32层）：全景蓝银 / 翠青灰玻璃幕墙塔楼 */
function renderDayTier4Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 5077 : 6089)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const skyTop = variant === 'a' ? '#628bb0' : '#5f7e8a'
  const skyMid = variant === 'a' ? '#8db6d8' : '#85a7b3'
  const skyBot = variant === 'a' ? '#486c8c' : '#46616c'
  const spandrel = variant === 'a' ? '#324c66' : '#354b54'
  const mullion = variant === 'a' ? '#c8daea' : '#bdd0d6'

  const baseGrad = ctx.createLinearGradient(0, 0, FACADE_SIZE, FACADE_SIZE)
  baseGrad.addColorStop(0, skyTop)
  baseGrad.addColorStop(0.45, skyMid)
  baseGrad.addColorStop(0.78, skyBot)
  baseGrad.addColorStop(1, skyTop)
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  // 斜向天空高光反射带
  ctx.fillStyle = 'rgba(235, 246, 255, 0.18)'
  ctx.beginPath()
  ctx.moveTo(0, 26)
  ctx.lineTo(128, 0)
  ctx.lineTo(128, 34)
  ctx.lineTo(0, 60)
  ctx.closePath()
  ctx.fill()

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    const isMechanical = f === 0
    ctx.fillStyle = isMechanical ? '#273d52' : spandrel
    ctx.fillRect(0, y0, FACADE_SIZE, isMechanical ? 5 : 3.2)

    ctx.fillStyle = mullion
    ctx.fillRect(0, y0 + (isMechanical ? 5 : 3.2), FACADE_SIZE, 1)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const r = rand()
      if (r > 0.64) {
        ctx.fillStyle = 'rgba(228, 242, 255, 0.22)'
        ctx.fillRect(x0 + 1, y0 + 5, bayW - 2, floorH - 6)
      } else if (r < 0.24) {
        ctx.fillStyle = 'rgba(20, 38, 58, 0.2)'
        ctx.fillRect(x0 + 1, y0 + 5, bayW - 2, floorH - 6)
      }

      ctx.fillStyle = mullion
      ctx.fillRect(x0, y0, 1.3, floorH)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)'
      ctx.fillRect(x0 + 1.3, y0, 0.7, floorH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 档位 5（≥33层）：超高层水晶飞翼幕墙 / 黑金奢华摩天楼 */
function renderDayTier5Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 6619 : 6883)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const baseGrad = ctx.createLinearGradient(0, 0, FACADE_SIZE, FACADE_SIZE)
  if (variant === 'a') {
    // 冰晶银蓝超白玻璃地标
    baseGrad.addColorStop(0, '#78a5cc')
    baseGrad.addColorStop(0.4, '#b5d6f0')
    baseGrad.addColorStop(0.72, '#5e88b0')
    baseGrad.addColorStop(1, '#84b0d6')
  } else {
    // 香槟黑曜金奢华摩天楼
    baseGrad.addColorStop(0, '#4d5866')
    baseGrad.addColorStop(0.45, '#737f8c')
    baseGrad.addColorStop(0.75, '#3b4450')
    baseGrad.addColorStop(1, '#5d6775')
  }
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  // 锐利斜向天际镜面反射
  ctx.fillStyle = variant === 'a' ? 'rgba(245, 251, 255, 0.26)' : 'rgba(246, 232, 200, 0.2)'
  ctx.beginPath()
  ctx.moveTo(0, 18)
  ctx.lineTo(128, 0)
  ctx.lineTo(128, 22)
  ctx.lineTo(0, 44)
  ctx.closePath()
  ctx.fill()

  const finColor = variant === 'a' ? '#e3effa' : '#d2b483'
  const spandrelColor = variant === 'a' ? '#36526e' : '#2d3540'

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    const isRefuge = f === 0 || f === 4

    ctx.fillStyle = isRefuge ? (variant === 'a' ? '#243a52' : '#232932') : spandrelColor
    ctx.fillRect(0, y0, FACADE_SIZE, isRefuge ? 4.5 : 2.6)

    // 避难层百叶微线
    if (isRefuge) {
      ctx.fillStyle = variant === 'a' ? 'rgba(210,232,250,0.35)' : 'rgba(210,180,131,0.4)'
      ctx.fillRect(0, y0 + 2, FACADE_SIZE, 1)
    }

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const r = rand()
      if (r > 0.65) {
        ctx.fillStyle = variant === 'a' ? 'rgba(238,248,255,0.22)' : 'rgba(235,218,186,0.16)'
        ctx.fillRect(x0 + 2, y0 + 4, bayW - 3, floorH - 5)
      }

      // 超高层标志性竖向金属飞翼肋条（隔跨加粗）
      const finW = b % 2 === 0 ? 2.2 : 1.1
      ctx.fillStyle = finColor
      ctx.fillRect(x0, y0, finW, floorH)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)'
      ctx.fillRect(x0 + finW, y0, 0.9, floorH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/* ========================================================================== *
 * 蓝调夜景 5 大层数档位立面纹理（逐级增强的城市灯光密度与层次）
 * ========================================================================== */

/** 夜景档位 1（4–6层）：暖砖洋房温馨居家灯窗 */
function renderNightTier1Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 7103 : 8117)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  ctx.fillStyle = variant === 'a' ? '#211c28' : '#1b2232'
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    ctx.fillStyle = 'rgba(130, 152, 190, 0.12)'
    ctx.fillRect(0, y0 + 1, FACADE_SIZE, 1)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const winX = x0 + 3
      const winY = y0 + 5
      const winW = bayW - 6
      const winH = floorH - 7

      const r = rand()
      if (r < 0.34) {
        const warm = r < 0.16 ? '#f0b259' : '#f7d89c'
        const grad = ctx.createLinearGradient(winX, winY, winX, winY + winH)
        grad.addColorStop(0, '#fff0cc')
        grad.addColorStop(0.4, warm)
        grad.addColorStop(1, '#c4752d')
        ctx.fillStyle = grad
        ctx.fillRect(winX, winY, winW, winH)
      } else {
        ctx.fillStyle = '#0c1322'
        ctx.fillRect(winX, winY, winW, winH)
      }
      ctx.fillStyle = 'rgba(10, 14, 24, 0.78)'
      ctx.fillRect(winX + Math.floor(winW / 2), winY, 1, winH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 夜景档位 2（7–11层）：现代板楼暖白与暖黄交织灯窗 */
function renderNightTier2Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 8423 : 8719)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  ctx.fillStyle = variant === 'a' ? '#172133' : '#142033'
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    ctx.fillStyle = 'rgba(118, 156, 206, 0.14)'
    ctx.fillRect(0, y0, FACADE_SIZE, 1)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const winX = x0 + 2
      const winY = y0 + 4.5
      const winW = bayW - 4
      const winH = floorH - 6.5

      const r = rand()
      if (r < 0.42) {
        const isWarm = r < 0.28
        const grad = ctx.createLinearGradient(winX, winY, winX, winY + winH)
        grad.addColorStop(0, isWarm ? '#fff1cf' : '#e6f3ff')
        grad.addColorStop(0.5, isWarm ? '#eeb764' : '#b7d6f5')
        grad.addColorStop(1, isWarm ? '#a86b30' : '#6c93bd')
        ctx.fillStyle = grad
        ctx.fillRect(winX, winY, winW, winH)
      } else {
        ctx.fillStyle = r > 0.75 ? '#122138' : '#0a1322'
        ctx.fillRect(winX, winY, winW, winH)
      }

      // 阳台暗色护栏横梁剪影
      ctx.fillStyle = 'rgba(12, 20, 34, 0.72)'
      ctx.fillRect(winX, winY + winH - 2.5, winW, 2.5)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 夜景档位 3（12–19层）：商务办公横向连片灯带 */
function renderNightTier3Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 9127 : 10141)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  ctx.fillStyle = variant === 'a' ? '#121f33' : '#182132'
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    const bandY = y0 + 5.2
    const bandH = floorH - 7
    const floorActive = rand() < 0.58

    ctx.fillStyle = 'rgba(124, 162, 214, 0.15)'
    ctx.fillRect(0, y0, FACADE_SIZE, 1)
    ctx.fillStyle = '#091221'
    ctx.fillRect(0, bandY, FACADE_SIZE, bandH)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      const r = rand()
      const lit = floorActive ? r < 0.72 : r < 0.18

      if (lit) {
        const isWarm = variant === 'b' ? r < 0.55 : r < 0.28
        const grad = ctx.createLinearGradient(0, bandY, 0, bandY + bandH)
        grad.addColorStop(0, isWarm ? '#fae2b0' : '#dceeff')
        grad.addColorStop(0.5, isWarm ? '#ebb768' : '#b4d4f5')
        grad.addColorStop(1, isWarm ? '#b37d39' : '#749fc9')
        ctx.fillStyle = grad
        ctx.fillRect(x0 + 1.5, bandY + 0.5, bayW - 2.5, bandH - 1)
      }
      ctx.fillStyle = b % 2 === 0 ? '#111c2d' : '#18273e'
      ctx.fillRect(x0, y0, b % 2 === 0 ? 2.4 : 1.2, floorH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 夜景档位 4（20–32层）：高层深海蓝全景玻璃幕墙 */
function renderNightTier4Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 11173 : 12197)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const glassGrad = ctx.createLinearGradient(0, 0, FACADE_SIZE, FACADE_SIZE)
  glassGrad.addColorStop(0, variant === 'a' ? '#0d1b30' : '#0f1e2e')
  glassGrad.addColorStop(0.5, variant === 'a' ? '#162b47' : '#172e40')
  glassGrad.addColorStop(1, variant === 'a' ? '#0b1627' : '#0d1a26')
  ctx.fillStyle = glassGrad
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    const isMechanical = f === 0
    const floorLitProb = isMechanical ? 0 : rand() < 0.65 ? 0.76 : 0.16

    ctx.fillStyle = '#0b1424'
    ctx.fillRect(0, y0, FACADE_SIZE, isMechanical ? 5 : 3.2)
    ctx.fillStyle = 'rgba(138, 178, 226, 0.24)'
    ctx.fillRect(0, y0 + (isMechanical ? 5 : 3.2), FACADE_SIZE, 1)

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      if (!isMechanical) {
        const r = rand()
        if (r < floorLitProb) {
          const warm = variant === 'b' ? r < 0.42 : r < 0.24
          const grad = ctx.createLinearGradient(0, y0 + 5, 0, y0 + floorH - 1)
          if (warm) {
            grad.addColorStop(0, '#fae6be')
            grad.addColorStop(0.5, '#e8b66c')
            grad.addColorStop(1, '#9e6f38')
          } else {
            grad.addColorStop(0, '#e3f1ff')
            grad.addColorStop(0.5, '#a8cdf2')
            grad.addColorStop(1, '#5e88b8')
          }
          ctx.fillStyle = grad
          ctx.fillRect(x0 + 1.5, y0 + 5, bayW - 2.5, floorH - 6)
        } else if (r > 0.8) {
          ctx.fillStyle = 'rgba(120, 165, 220, 0.14)'
          ctx.fillRect(x0 + 1.5, y0 + 5, bayW - 2.5, floorH - 6)
        }
      }
      ctx.fillStyle = '#203552'
      ctx.fillRect(x0, y0, 1.3, floorH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

/** 夜景档位 5（≥33层）：超高层地标水晶/黑金璀璨光幕 */
function renderNightTier5Facade(variant) {
  const { ctx } = createFacadeCanvas()
  const rand = createPrng(variant === 'a' ? 13259 : 14321)
  const floors = 8
  const bays = 8
  const floorH = FACADE_SIZE / floors
  const bayW = FACADE_SIZE / bays

  const glassGrad = ctx.createLinearGradient(0, 0, FACADE_SIZE, FACADE_SIZE)
  if (variant === 'a') {
    glassGrad.addColorStop(0, '#0f213b')
    glassGrad.addColorStop(0.5, '#19355c')
    glassGrad.addColorStop(1, '#0c1a30')
  } else {
    glassGrad.addColorStop(0, '#141b29')
    glassGrad.addColorStop(0.5, '#1f283b')
    glassGrad.addColorStop(1, '#101622')
  }
  ctx.fillStyle = glassGrad
  ctx.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE)

  for (let f = 0; f < floors; f++) {
    const y0 = f * floorH
    const isRefuge = f === 0 || f === 4
    const floorLitProb = isRefuge ? 0 : rand() < 0.72 ? 0.82 : 0.28

    ctx.fillStyle = isRefuge ? '#0a111f' : '#0e1729'
    ctx.fillRect(0, y0, FACADE_SIZE, isRefuge ? 4.5 : 2.6)

    // 避难层隐约天际灯线
    if (isRefuge) {
      ctx.fillStyle = variant === 'a' ? 'rgba(150, 206, 255, 0.42)' : 'rgba(244, 198, 120, 0.46)'
      ctx.fillRect(0, y0 + 2, FACADE_SIZE, 1.2)
    }

    for (let b = 0; b < bays; b++) {
      const x0 = b * bayW
      if (!isRefuge) {
        const r = rand()
        if (r < floorLitProb) {
          const isGold = variant === 'b' ? r < 0.65 : r < 0.28
          const grad = ctx.createLinearGradient(0, y0 + 3.5, 0, y0 + floorH - 1)
          if (isGold) {
            grad.addColorStop(0, '#fff2d1')
            grad.addColorStop(0.5, '#f2c272')
            grad.addColorStop(1, '#b57f38')
          } else {
            grad.addColorStop(0, '#eef7ff')
            grad.addColorStop(0.5, '#b8dcff')
            grad.addColorStop(1, '#6d9fd1')
          }
          ctx.fillStyle = grad
          ctx.fillRect(x0 + 2, y0 + 3.5, bayW - 3, floorH - 4.5)
        }
      }

      // 超高层竖向金属飞翼反射微光
      const finW = b % 2 === 0 ? 2.0 : 1.0
      ctx.fillStyle = variant === 'a' ? 'rgba(160, 204, 245, 0.34)' : 'rgba(218, 184, 126, 0.34)'
      ctx.fillRect(x0, y0, finW, floorH)
    }
  }
  return ctx.getImageData(0, 0, FACADE_SIZE, FACADE_SIZE)
}

let cachedFacadeImageData = null

function getAllFacadeImageData() {
  if (cachedFacadeImageData) return cachedFacadeImageData
  cachedFacadeImageData = {
    // 档位 0：默认白模
    [FACADE_IMAGE_IDS.day.whiteModel]: renderWhiteModelFacade(false),
    [FACADE_IMAGE_IDS.night.whiteModel]: renderWhiteModelFacade(true),

    // 日间 5 档风格（10 款）
    [FACADE_IMAGE_IDS.day.tier1A]: renderDayTier1Facade('a'),
    [FACADE_IMAGE_IDS.day.tier1B]: renderDayTier1Facade('b'),
    [FACADE_IMAGE_IDS.day.tier2A]: renderDayTier2Facade('a'),
    [FACADE_IMAGE_IDS.day.tier2B]: renderDayTier2Facade('b'),
    [FACADE_IMAGE_IDS.day.tier3A]: renderDayTier3Facade('a'),
    [FACADE_IMAGE_IDS.day.tier3B]: renderDayTier3Facade('b'),
    [FACADE_IMAGE_IDS.day.tier4A]: renderDayTier4Facade('a'),
    [FACADE_IMAGE_IDS.day.tier4B]: renderDayTier4Facade('b'),
    [FACADE_IMAGE_IDS.day.tier5A]: renderDayTier5Facade('a'),
    [FACADE_IMAGE_IDS.day.tier5B]: renderDayTier5Facade('b'),

    // 蓝调夜景 5 档风格（10 款）
    [FACADE_IMAGE_IDS.night.tier1A]: renderNightTier1Facade('a'),
    [FACADE_IMAGE_IDS.night.tier1B]: renderNightTier1Facade('b'),
    [FACADE_IMAGE_IDS.night.tier2A]: renderNightTier2Facade('a'),
    [FACADE_IMAGE_IDS.night.tier2B]: renderNightTier2Facade('b'),
    [FACADE_IMAGE_IDS.night.tier3A]: renderNightTier3Facade('a'),
    [FACADE_IMAGE_IDS.night.tier3B]: renderNightTier3Facade('b'),
    [FACADE_IMAGE_IDS.night.tier4A]: renderNightTier4Facade('a'),
    [FACADE_IMAGE_IDS.night.tier4B]: renderNightTier4Facade('b'),
    [FACADE_IMAGE_IDS.night.tier5A]: renderNightTier5Facade('a'),
    [FACADE_IMAGE_IDS.night.tier5B]: renderNightTier5Facade('b'),
  }
  return cachedFacadeImageData
}

/**
 * 将 22 套程序化建筑立面纹理注入 MapLibre 实例（幂等）
 */
export function registerBuildingFacadeImages(map) {
  if (!map || typeof map.addImage !== 'function') return
  const atlas = getAllFacadeImageData()
  Object.keys(atlas).forEach((id) => {
    if (!map.hasImage(id)) {
      map.addImage(id, atlas[id], { pixelRatio: FACADE_PIXEL_RATIO })
    }
  })
}

/**
 * 生成动态高度表达式（优先 feature-state.height，确保编辑后实时同步拔高）
 */
export function buildDynamicHeightExpr(heightProp = 'height', defaultHeight = 10) {
  return ['coalesce', ['feature-state', 'height'], ['get', heightProp], defaultHeight]
}

/**
 * 生成原始统一高度模式建筑填色表达式（固定 10m 素模，保留选中高亮）
 */
export function buildUniformBuildingColorExpr(theme = BUILDING_THEMES.DAY) {
  if (theme === BUILDING_THEMES.NIGHT) {
    return [
      'case',
      ['boolean', ['feature-state', 'selected'], false],
      '#38bdf8',
      '#1e2f48',
    ]
  }
  return [
    'case',
    ['boolean', ['feature-state', 'selected'], false],
    '#2563eb',
    '#dde6ee',
  ]
}

/**
 * 生成选中高亮包覆层顶部高度表达式（与当前建筑渲染模式严格对齐）
 */
export function buildHighlightTopExpr(
  heightProp = 'height',
  defaultHeight = 10,
  mode = BUILDING_RENDER_MODES.UNIFORM,
  uniformHeight = UNIFORM_BUILDING_HEIGHT
) {
  const resolvedMode = normalizeBuildingRenderMode(mode)
  if (resolvedMode === BUILDING_RENDER_MODES.UNIFORM) {
    return uniformHeight + 0.55
  }
  const dynamicHeightExpr = buildDynamicHeightExpr(heightProp, defaultHeight)
  return ['case', ['>', dynamicHeightExpr, 0], ['+', dynamicHeightExpr, 0.55], 0.55]
}

/**
 * 生成 MapLibre 原始建筑填色表达式（关闭楼层建筑 Shader 时使用）
 * 按高度做浅→深渐变，并支持 feature-state 选中高亮与即时高度更新
 */
export function buildNativeBuildingColorExpr(
  theme = BUILDING_THEMES.DAY,
  heightProp = 'height',
  defaultHeight = 10
) {
  const heightExpr = buildDynamicHeightExpr(heightProp, defaultHeight)
  if (theme === BUILDING_THEMES.NIGHT) {
    return [
      'case',
      ['boolean', ['feature-state', 'selected'], false],
      '#38bdf8',
      [
        'interpolate',
        ['linear'],
        heightExpr,
        0, '#182438',
        10, '#1d2d46',
        30, '#233856',
        60, '#2a4569',
        120, '#335480',
        250, '#3e6699',
      ],
    ]
  }
  return [
    'case',
    ['boolean', ['feature-state', 'selected'], false],
    '#2563eb',
    [
      'interpolate',
      ['linear'],
      heightExpr,
      0, '#e8eef4',
      10, '#dde6ee',
      30, '#c8d6e3',
      60, '#aec2d4',
      120, '#8fa8bf',
      250, '#7591aa',
    ],
  ]
}

/**
 * 生成动态层数表达式（优先 feature-state.floors，其次 MVT properties.floors，
 * 若缺失则按高度 / 3m 换算，确保编辑层数后立面与屋顶风格即时切换）
 */
export function buildDynamicFloorsExpr(floorsProp = 'floors', heightProp = 'height') {
  return [
    'coalesce',
    ['feature-state', 'floors'],
    [
      'case',
      ['>', ['coalesce', ['get', floorsProp], 0], 0],
      ['get', floorsProp],
      ['round', ['/', ['coalesce', ['feature-state', 'height'], ['get', heightProp], 0], 3]],
    ],
  ]
}

/**
 * 生成按层数档位切换的建筑立面贴图表达式：
 *   - ≤ 3 层（默认层数 / 无有效层数）：使用纯净白模风格
 *   - 4–6 层 / 7–11 层 / 12–19 层 / 20–32 层 / ≥33 层：依次切换 5 大差异化建筑风格，
 *     每档内通过要素 id 奇偶哈希分配 A/B 两款变体，避免相邻建筑雷同。
 */
export function buildFacadePatternExpr(
  theme = BUILDING_THEMES.DAY,
  floorsProp = 'floors',
  heightProp = 'height'
) {
  const ids = theme === BUILDING_THEMES.NIGHT ? FACADE_IMAGE_IDS.night : FACADE_IMAGE_IDS.day
  const floorsExpr = buildDynamicFloorsExpr(floorsProp, heightProp)
  const parityExpr = ['%', ['to-number', ['id'], 0], 2]

  return [
    'step',
    floorsExpr,
    // 档位 0：≤ 3 层（默认层数）-> 纯净白模
    ids.whiteModel,
    // 档位 1：4 – 6 层 -> 暖砖陶土 / 米石洋房
    4,
    ['case', ['==', parityExpr, 0], ids.tier1A, ids.tier1B],
    // 档位 2：7 – 11 层 -> 现代板楼与小高层
    7,
    ['case', ['==', parityExpr, 0], ids.tier2A, ids.tier2B],
    // 档位 3：12 – 19 层 -> 横向带形窗商务办公
    12,
    ['case', ['==', parityExpr, 0], ids.tier3A, ids.tier3B],
    // 档位 4：20 – 32 层 -> 全景蓝银 / 青灰玻璃幕墙
    20,
    ['case', ['==', parityExpr, 0], ids.tier4A, ids.tier4B],
    // 档位 5：≥ 33 层 -> 超高层水晶 / 黑金地标摩天楼
    33,
    ['case', ['==', parityExpr, 0], ids.tier5A, ids.tier5B],
  ]
}

/**
 * 生成与层数档位协同的建筑屋顶压顶板颜色表达式（白模配干净白模顶，各档位配对应材质屋顶）
 */
export function buildRoofColorExpr(
  theme = BUILDING_THEMES.DAY,
  floorsProp = 'floors',
  heightProp = 'height'
) {
  const floorsExpr = buildDynamicFloorsExpr(floorsProp, heightProp)
  const parityExpr = ['%', ['to-number', ['id'], 0], 2]

  if (theme === BUILDING_THEMES.NIGHT) {
    return [
      'step',
      floorsExpr,
      // 档位 0：夜景素白模顶
      '#21314a',
      // 档位 1（4–6层）：暖暗砖灰顶
      4,
      ['case', ['==', parityExpr, 0], '#272333', '#222c40'],
      // 档位 2（7–11层）：沉稳深蓝灰顶
      7,
      ['case', ['==', parityExpr, 0], '#1e2c44', '#1b283f'],
      // 档位 3（12–19层）：商务深板岩顶
      12,
      ['case', ['==', parityExpr, 0], '#22334f', '#273348'],
      // 档位 4（20–32层）：幕墙冷钢顶
      20,
      ['case', ['==', parityExpr, 0], '#283f61', '#263d52'],
      // 档位 5（≥33层）：地标高光冠层顶
      33,
      ['case', ['==', parityExpr, 0], '#34527a', '#3b3c4d'],
    ]
  }

  return [
    'step',
    floorsExpr,
    // 档位 0：默认白模纯净浅灰白顶
    '#eef3f7',
    // 档位 1（4–6层）：暖陶土 / 米白洋房屋顶
    4,
    ['case', ['==', parityExpr, 0], '#dcc8bc', '#ece6dc'],
    // 档位 2（7–11层）：浅暖石 / 浅银灰屋顶
    7,
    ['case', ['==', parityExpr, 0], '#e5e1d8', '#dde4ec'],
    // 档位 3（12–19层）：铝板浅灰 / 暖金商务屋顶
    12,
    ['case', ['==', parityExpr, 0], '#d5dee7', '#dfd5c7'],
    // 档位 4（20–32层）：现代幕墙钢蓝 / 青灰屋顶
    20,
    ['case', ['==', parityExpr, 0], '#c4d5e5', '#c5d6dc'],
    // 档位 5（≥33层）：超高层银蓝 / 暖香槟冠顶
    33,
    ['case', ['==', parityExpr, 0], '#d2e2f2', '#c8c3b8'],
  ]
}

/**
 * 主题环境参数（方向光、天空大气、阴影、轮廓、选中高亮色）
 */
export function getSceneThemeConfig(theme = BUILDING_THEMES.DAY) {
  if (theme === BUILDING_THEMES.NIGHT) {
    return {
      background: '#0b1526',
      light: {
        anchor: 'map',
        position: [1.3, 215, 48],
        color: '#b8d1f7',
        intensity: 0.34,
      },
      sky: {
        'sky-color': '#071021',
        'horizon-color': '#162844',
        'fog-color': '#0d1a30',
        'sky-horizon-blend': 0.55,
        'horizon-fog-blend': 0.72,
        'fog-ground-blend': 0.88,
      },
      shadowColor: '#030712',
      shadowOpacity: 0.44,
      shadowTranslate: [5, 5],
      outlineColor: 'rgba(120, 165, 224, 0.24)',
      outlineSelectedColor: '#38bdf8',
      highlightColor: '#38bdf8',
      highlightOpacity: 0.72,
    }
  }

  return {
    background: '#e8eef3',
    light: {
      anchor: 'map',
      position: [1.35, 135, 38],
      color: '#fff7e8',
      intensity: 0.42,
    },
    sky: {
      'sky-color': '#b9d3ec',
      'horizon-color': '#e9f0f7',
      'fog-color': '#dfe8f2',
      'sky-horizon-blend': 0.5,
      'horizon-fog-blend': 0.78,
      'fog-ground-blend': 0.9,
    },
    shadowColor: '#334155',
    shadowOpacity: 0.2,
    shadowTranslate: [5, 5],
    outlineColor: 'rgba(51, 65, 85, 0.26)',
    outlineSelectedColor: '#2563eb',
    highlightColor: '#2563eb',
    highlightOpacity: 0.68,
  }
}

/* ========================================================================== *
 * 底图无损蓝调夜景换肤（缓存日间原始油漆值，日夜毫秒级切换）
 * ========================================================================== */

function parseHexOrRgb(color) {
  if (typeof color !== 'string') return null
  const str = color.trim()
  const hexMatch = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hexMatch) {
    let hex = hexMatch[1]
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    }
  }
  const rgbMatch = str.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
    }
  }
  return null
}

function mapColorToBlueNight(color, layerType) {
  const rgb = parseHexOrRgb(color)
  if (!rgb) {
    if (layerType === 'fill') return '#0f1b2e'
    if (layerType === 'line') return '#22344f'
    return '#cbd5e1'
  }

  const { r, g, b } = rgb
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const sat = max === 0 ? 0 : (max - min) / max

  if (b > r + 14 && b >= g) {
    return layerType === 'line' ? '#1a3f6e' : '#0b2240'
  }
  if (g > r + 8 && g > b) {
    return layerType === 'line' ? '#14323a' : '#0e242c'
  }
  if (layerType === 'line' && r > b + 28 && g > b + 12 && sat > 0.22) {
    return r > 220 ? '#6e5633' : '#4a3b27'
  }
  if (layerType === 'line' && b > g + 16 && r > g + 8) {
    return '#433b6b'
  }
  if (layerType === 'fill') {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if (lum > 240) return '#0e1829'
    if (lum > 225) return '#111e33'
    return '#152338'
  }
  if (layerType === 'line') {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    if (lum > 235) return '#273b57'
    if (lum > 180) return '#1c2d45'
    return '#18273d'
  }
  return '#cbd5e1'
}

const CUSTOM_BUILDING_LAYER_IDS = new Set([
  BUILDING_SHADOW_LAYER_ID,
  BUILDING_OUTLINE_LAYER_ID,
  BUILDING_FACADE_LAYER_ID,
  BUILDING_ROOF_LAYER_ID,
  BUILDING_HIGHLIGHT_LAYER_ID,
])

/**
 * 切换建筑三态渲染模式：
 *   - 'uniform'：原始统一高度模式（固定 10m + 纯平素色，隐藏扩展阴影/轮廓/立面/屋顶层）
 *   - 'height' ：真实高度白模模式（按 height 动态拉伸 + 高度渐变色，隐藏扩展阴影/轮廓/立面/屋顶层）
 *   - 'shader' ：楼层立面 Shader 模式（按层数档位注入 22 套立面图集 + 阴影/轮廓/屋顶层）
 */
export function applyBuildingRenderMode(map, mode, theme = BUILDING_THEMES.DAY, options = {}) {
  if (!map || !map.getStyle) return
  const normalizedTheme = theme === BUILDING_THEMES.NIGHT ? BUILDING_THEMES.NIGHT : BUILDING_THEMES.DAY
  const resolvedMode = normalizeBuildingRenderMode(mode)
  const buildingLayerId = options.buildingLayerId || 'mobile-3d-buildings'
  const floorsProp = options.floorsProp || 'floors'
  const heightProp = options.heightProp || 'height'
  const defaultHeight = options.defaultHeight ?? 10
  const uniformHeight = options.uniformHeight ?? UNIFORM_BUILDING_HEIGHT
  const dynamicHeightExpr = buildDynamicHeightExpr(heightProp, defaultHeight)

  map.__buildingRenderMode = resolvedMode
  map.__buildingShaderEnabled = resolvedMode === BUILDING_RENDER_MODES.SHADER

  const setVis = (layerId, visible) => {
    if (!map.getLayer(layerId)) return
    try {
      map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none')
    } catch {
      // 忽略尚未挂载或只读图层
    }
  }

  if (map.getLayer(BUILDING_HIGHLIGHT_LAYER_ID)) {
    map.setPaintProperty(
      BUILDING_HIGHLIGHT_LAYER_ID,
      'fill-extrusion-height',
      buildHighlightTopExpr(heightProp, defaultHeight, resolvedMode, uniformHeight)
    )
  }

  if (resolvedMode === BUILDING_RENDER_MODES.SHADER) {
    registerBuildingFacadeImages(map)
    if (map.getLayer(BUILDING_FACADE_LAYER_ID)) {
      map.setPaintProperty(
        BUILDING_FACADE_LAYER_ID,
        'fill-extrusion-pattern',
        buildFacadePatternExpr(normalizedTheme, floorsProp, heightProp)
      )
      map.setPaintProperty(
        BUILDING_FACADE_LAYER_ID,
        'fill-extrusion-height',
        dynamicHeightExpr
      )
    }
    if (map.getLayer(BUILDING_ROOF_LAYER_ID)) {
      map.setPaintProperty(
        BUILDING_ROOF_LAYER_ID,
        'fill-extrusion-color',
        buildRoofColorExpr(normalizedTheme, floorsProp, heightProp)
      )
    }
    setVis(buildingLayerId, false)
    setVis(BUILDING_SHADOW_LAYER_ID, true)
    setVis(BUILDING_OUTLINE_LAYER_ID, true)
    setVis(BUILDING_FACADE_LAYER_ID, true)
    setVis(BUILDING_ROOF_LAYER_ID, true)
    return
  }

  if (resolvedMode === BUILDING_RENDER_MODES.UNIFORM) {
    if (map.getLayer(buildingLayerId)) {
      map.setPaintProperty(buildingLayerId, 'fill-extrusion-height', uniformHeight)
      map.setPaintProperty(
        buildingLayerId,
        'fill-extrusion-color',
        buildUniformBuildingColorExpr(normalizedTheme)
      )
    }
    setVis(BUILDING_SHADOW_LAYER_ID, false)
    setVis(BUILDING_OUTLINE_LAYER_ID, false)
    setVis(BUILDING_FACADE_LAYER_ID, false)
    setVis(BUILDING_ROOF_LAYER_ID, false)
    setVis(buildingLayerId, true)
    return
  }

  // BUILDING_RENDER_MODES.HEIGHT（默认真实高度白模）
  if (map.getLayer(buildingLayerId)) {
    map.setPaintProperty(buildingLayerId, 'fill-extrusion-height', dynamicHeightExpr)
    map.setPaintProperty(
      buildingLayerId,
      'fill-extrusion-color',
      buildNativeBuildingColorExpr(normalizedTheme, heightProp, defaultHeight)
    )
  }
  setVis(BUILDING_SHADOW_LAYER_ID, false)
  setVis(BUILDING_OUTLINE_LAYER_ID, false)
  setVis(BUILDING_FACADE_LAYER_ID, false)
  setVis(BUILDING_ROOF_LAYER_ID, false)
  setVis(buildingLayerId, true)
}

/**
 * 兼容旧版双态调用：enabled=true 切至 shader，enabled=false 切至 height
 */
export function applyBuildingShaderMode(map, enabled, theme = BUILDING_THEMES.DAY, options = {}) {
  return applyBuildingRenderMode(
    map,
    enabled ? BUILDING_RENDER_MODES.SHADER : BUILDING_RENDER_MODES.HEIGHT,
    theme,
    options
  )
}

/**
 * 对 MapLibre 地图实例应用「现代写实日间」或「蓝调夜景」双主题
 */
export function apply3dSceneTheme(map, theme, options = {}) {
  if (!map || !map.getStyle) return
  const normalizedTheme = theme === BUILDING_THEMES.NIGHT ? BUILDING_THEMES.NIGHT : BUILDING_THEMES.DAY
  const buildingLayerId = options.buildingLayerId || 'mobile-3d-buildings'
  const floorsProp = options.floorsProp || 'floors'
  const heightProp = options.heightProp || 'height'
  const defaultHeight = options.defaultHeight ?? 10
  const uniformHeight = options.uniformHeight ?? UNIFORM_BUILDING_HEIGHT
  const buildingMode = options.buildingMode !== undefined
    ? normalizeBuildingRenderMode(options.buildingMode)
    : (
        options.useBuildingShader !== undefined
          ? (options.useBuildingShader ? BUILDING_RENDER_MODES.SHADER : BUILDING_RENDER_MODES.HEIGHT)
          : (
              map.__buildingRenderMode
                ? normalizeBuildingRenderMode(map.__buildingRenderMode)
                : (map.__buildingShaderEnabled ? BUILDING_RENDER_MODES.SHADER : BUILDING_RENDER_MODES.UNIFORM)
            )
      )
  const useBuildingShader = buildingMode === BUILDING_RENDER_MODES.SHADER

  if (useBuildingShader) {
    registerBuildingFacadeImages(map)
  }

  const style = map.getStyle()
  if (!style || !Array.isArray(style.layers)) return

  if (!map.__dayPaintBackup) {
    const backup = new Map()
    style.layers.forEach((layer) => {
      if (CUSTOM_BUILDING_LAYER_IDS.has(layer.id) || layer.id === buildingLayerId || layer.id.startsWith('building-draft-')) return
      const paint = layer.paint || {}
      const snap = {}
      if (layer.type === 'background') {
        snap['background-color'] = paint['background-color']
      } else if (layer.type === 'fill') {
        if (paint['fill-color'] !== undefined) snap['fill-color'] = paint['fill-color']
        if (paint['fill-outline-color'] !== undefined) snap['fill-outline-color'] = paint['fill-outline-color']
      } else if (layer.type === 'line') {
        if (paint['line-color'] !== undefined) snap['line-color'] = paint['line-color']
      } else if (layer.type === 'symbol') {
        if (paint['text-color'] !== undefined) snap['text-color'] = paint['text-color']
        if (paint['text-halo-color'] !== undefined) snap['text-halo-color'] = paint['text-halo-color']
        if (paint['text-halo-width'] !== undefined) snap['text-halo-width'] = paint['text-halo-width']
      }
      if (Object.keys(snap).length) {
        backup.set(layer.id, { type: layer.type, paint: snap })
      }
    })
    map.__dayPaintBackup = backup
  }

  const cfg = getSceneThemeConfig(normalizedTheme)

  map.__dayPaintBackup.forEach((entry, layerId) => {
    if (!map.getLayer(layerId)) return
    const { type, paint } = entry
    try {
      if (normalizedTheme === BUILDING_THEMES.DAY) {
        Object.keys(paint).forEach((prop) => {
          map.setPaintProperty(layerId, prop, paint[prop])
        })
      } else if (type === 'background') {
        map.setPaintProperty(layerId, 'background-color', cfg.background)
      } else if (type === 'fill') {
        if (paint['fill-color'] !== undefined && typeof paint['fill-color'] === 'string') {
          map.setPaintProperty(layerId, 'fill-color', mapColorToBlueNight(paint['fill-color'], 'fill'))
        }
        if (paint['fill-outline-color'] !== undefined && typeof paint['fill-outline-color'] === 'string') {
          map.setPaintProperty(layerId, 'fill-outline-color', '#182840')
        }
      } else if (type === 'line') {
        if (paint['line-color'] !== undefined && typeof paint['line-color'] === 'string') {
          map.setPaintProperty(layerId, 'line-color', mapColorToBlueNight(paint['line-color'], 'line'))
        }
      } else if (type === 'symbol') {
        map.setPaintProperty(layerId, 'text-color', '#cbd5e1')
        map.setPaintProperty(layerId, 'text-halo-color', 'rgba(8, 15, 29, 0.92)')
        map.setPaintProperty(layerId, 'text-halo-width', 1.4)
      }
    } catch {
      // 跳过复杂表达式或只读属性，确保整体换肤零异常
    }
  })

  if (map.getLayer(BUILDING_SHADOW_LAYER_ID)) {
    map.setPaintProperty(BUILDING_SHADOW_LAYER_ID, 'fill-color', cfg.shadowColor)
    map.setPaintProperty(BUILDING_SHADOW_LAYER_ID, 'fill-opacity', cfg.shadowOpacity)
    map.setPaintProperty(BUILDING_SHADOW_LAYER_ID, 'fill-translate', cfg.shadowTranslate)
  }

  if (map.getLayer(BUILDING_OUTLINE_LAYER_ID)) {
    map.setPaintProperty(BUILDING_OUTLINE_LAYER_ID, 'line-color', [
      'case',
      ['boolean', ['feature-state', 'selected'], false],
      cfg.outlineSelectedColor,
      cfg.outlineColor,
    ])
  }

  if (map.getLayer(BUILDING_HIGHLIGHT_LAYER_ID)) {
    map.setPaintProperty(BUILDING_HIGHLIGHT_LAYER_ID, 'fill-extrusion-color', cfg.highlightColor)
    map.setPaintProperty(BUILDING_HIGHLIGHT_LAYER_ID, 'fill-extrusion-opacity', cfg.highlightOpacity)
  }

  applyBuildingRenderMode(map, buildingMode, normalizedTheme, {
    buildingLayerId,
    floorsProp,
    heightProp,
    defaultHeight,
    uniformHeight,
  })

  if (typeof map.setLight === 'function') {
    try {
      map.setLight(cfg.light)
    } catch {
      // 低版本或降级环境安全跳过
    }
  }
  if (typeof map.setSky === 'function') {
    try {
      map.setSky(cfg.sky)
    } catch {
      // 非 WebGL2 或不支持 sky 时平稳降级
    }
  }
}
