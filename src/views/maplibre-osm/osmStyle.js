/**
 * 四川省 OSM 矢量底图样式库（移植自 LocalPros/0928_osm_data/osm_style.js）
 *
 * 数据源：Planetiler + OpenMapTiles 3.16 切片（/tiles_osm_sichuan/{z}/{x}/{y}.pbf，z0-15）
 * 四种风格：
 *   dark  - 科技暗黑：深蓝黑背景、荧光道路与蓝调 3D 建筑
 *   light - 经典明亮：浅白底、天蓝水体与城市白模沙盘
 *   gray  - 极简浅灰：低饱和中性灰，适合专题要素叠加
 *   earth - 自然大地：暖色沙岩建筑与青绿生态风
 *
 * 与参考实现的差异：
 *   1. 由 window.createOSMStyle 全局挂载改为 ES module 导出，随页面按需打包；
 *   2. 主题增加 short 短标签，供底图控制条 4 个按钮直接渲染；
 *   3. 字体统一走服务端切片 /toomap_fonts/（Noto Sans Regular），与移动端 3D 页一致，
 *      字体不进构建产物：本地由 vite 插件读 D:/TOOMAP_DATA/fonts，线上由 nginx alias。
 */

export const OSM_THEMES = {
  dark: {
    id: 'dark',
    name: '科技暗黑',
    short: '暗黑',
    desc: '深色大屏夜景，高对比度荧光与科技蓝 3D 建筑',
    dotGradient: 'linear-gradient(135deg, #0b1120 30%, #2563eb 70%, #38bdf8 100%)',
    colors: {
      background: '#0b1120',
      landcover: '#0f2027',
      landcoverOpacity: 0.6,
      park: '#142d2a',
      parkOpacity: 0.7,
      residential: '#131b2e',
      residentialOpacity: 0.5,
      water: '#172554',
      waterOutline: '#1e3a8a',
      waterway: '#1d4ed8',
      building2d: '#1e293b',
      building2dOutline: '#334155',
      building3d: [
        0, '#243048',
        10, '#1e3a8a',
        25, '#2563eb',
        50, '#0284c7',
        100, '#38bdf8',
        150, '#7dd3fc'
      ],
      roadMinor: '#1e293b',
      roadMajor: {
        motorway: '#d97706',
        trunk: '#b45309',
        primary: '#475569',
        default: '#334155'
      },
      motorwayCasing: '#f59e0b',
      boundary: '#60a5fa',
      placeLabel: { color: '#cbd5e1', halo: '#090d16' },
      roadLabel: { color: '#94a3b8', halo: '#090d16' }
    }
  },
  light: {
    id: 'light',
    name: '经典明亮',
    short: '明亮',
    desc: '浅色标准清晰风，现代城市白模沙盘与高清路网',
    dotGradient: 'linear-gradient(135deg, #f8fafc 30%, #bae6fd 70%, #0284c7 100%)',
    colors: {
      background: '#f8fafc',
      landcover: '#f1f5f9',
      landcoverOpacity: 0.8,
      park: '#dcfce7',
      parkOpacity: 0.8,
      residential: '#f3f4f6',
      residentialOpacity: 0.6,
      water: '#bae6fd',
      waterOutline: '#7dd3fc',
      waterway: '#38bdf8',
      building2d: '#e2e8f0',
      building2dOutline: '#cbd5e1',
      building3d: [
        0, '#f1f5f9',
        15, '#e2e8f0',
        35, '#cbd5e1',
        70, '#94a3b8',
        120, '#64748b',
        180, '#334155'
      ],
      roadMinor: '#ffffff',
      roadMajor: {
        motorway: '#fb923c',
        trunk: '#f97316',
        primary: '#facc15',
        default: '#cbd5e1'
      },
      motorwayCasing: '#ea580c',
      boundary: '#93c5fd',
      placeLabel: { color: '#0f172a', halo: '#ffffff' },
      roadLabel: { color: '#334155', halo: '#ffffff' }
    }
  },
  gray: {
    id: 'gray',
    name: '极简浅灰',
    short: '浅灰',
    desc: '低饱和度高雅灰，适合业务专题要素清晰叠加',
    dotGradient: 'linear-gradient(135deg, #f3f4f6 30%, #e5e7eb 70%, #6b7280 100%)',
    colors: {
      background: '#f3f4f6',
      landcover: '#ebecef',
      landcoverOpacity: 0.6,
      park: '#e5e7eb',
      parkOpacity: 0.7,
      residential: '#f0f1f3',
      residentialOpacity: 0.5,
      water: '#dbeafe',
      waterOutline: '#bfdbfe',
      waterway: '#93c5fd',
      building2d: '#e5e7eb',
      building2dOutline: '#d1d5db',
      building3d: [
        0, '#f3f4f6',
        20, '#e5e7eb',
        50, '#d1d5db',
        100, '#9ca3af',
        150, '#6b7280'
      ],
      roadMinor: '#ffffff',
      roadMajor: {
        motorway: '#9ca3af',
        trunk: '#cbd5e1',
        primary: '#ffffff',
        default: '#e5e7eb'
      },
      motorwayCasing: '#6b7280',
      boundary: '#9ca3af',
      placeLabel: { color: '#374151', halo: '#f9fafb' },
      roadLabel: { color: '#6b7280', halo: '#ffffff' }
    }
  },
  earth: {
    id: 'earth',
    name: '自然大地',
    short: '大地',
    desc: '温暖大地砂岩建筑与自然山林青绿水系',
    dotGradient: 'linear-gradient(135deg, #f7f4ea 30%, #d1e7dd 70%, #d97706 100%)',
    colors: {
      background: '#f7f4ea',
      landcover: '#ede8d5',
      landcoverOpacity: 0.7,
      park: '#d1e7dd',
      parkOpacity: 0.8,
      residential: '#e9e4d4',
      residentialOpacity: 0.6,
      water: '#a5d8ff',
      waterOutline: '#74c0fc',
      waterway: '#4dabf7',
      building2d: '#e4dcce',
      building2dOutline: '#cfc5b4',
      building3d: [
        0, '#ece5d8',
        15, '#dfd5c3',
        35, '#cbbfa8',
        70, '#a39982',
        120, '#7d7563',
        180, '#5c5649'
      ],
      roadMinor: '#ffffff',
      roadMajor: {
        motorway: '#e8590c',
        trunk: '#f76707',
        primary: '#ffd43b',
        default: '#d8d3c5'
      },
      motorwayCasing: '#d9480f',
      boundary: '#845ef7',
      placeLabel: { color: '#2b2c28', halo: '#fdfbf7' },
      roadLabel: { color: '#495057', halo: '#f8f9fa' }
    }
  }
}

// 底图控制条直接消费的选项（顺序即按钮顺序）
export const OSM_THEME_OPTIONS = Object.values(OSM_THEMES).map(t => ({ value: t.id, label: t.short }))

/**
 * 生成完整 MapLibre 图层规范
 * @param {Object} theme 主题对象
 * @param {string} sourceName 矢量瓦片源名称
 * @param {boolean} is2D 是否 2D 平面渲染（默认 3D 建筑挤出）
 */
export function generateOSMLayers(theme, sourceName, is2D) {
  const src = sourceName || 'sichuan_osm'
  const c = theme.colors
  const buildingHeight = [
    'coalesce',
    ['to-number', ['get', 'render_height']],
    ['to-number', ['get', 'height']],
    ['*', ['to-number', ['get', 'building:levels'], 1], 3.5],
    0
  ]
  const buildingBase = [
    'coalesce',
    ['to-number', ['get', 'render_min_height']],
    ['to-number', ['get', 'min_height']],
    0.1
  ]
  const hasHeight = [
    'any',
    ['>', ['to-number', ['get', 'render_height'], 0], 0],
    ['>', ['to-number', ['get', 'height'], 0], 0]
  ]
  const noHeight = [
    'all',
    ['<=', ['to-number', ['get', 'render_height'], 0], 0],
    ['<=', ['to-number', ['get', 'height'], 0], 0]
  ]

  return [
    // 1. 背景
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': c.background }
    },
    // 2. 土地覆盖与绿地
    {
      id: 'landcover',
      type: 'fill',
      source: src,
      'source-layer': 'landcover',
      paint: { 'fill-color': c.landcover, 'fill-opacity': c.landcoverOpacity }
    },
    {
      id: 'park',
      type: 'fill',
      source: src,
      'source-layer': 'park',
      paint: { 'fill-color': c.park, 'fill-opacity': c.parkOpacity }
    },
    {
      id: 'landuse-residential',
      type: 'fill',
      source: src,
      'source-layer': 'landuse',
      paint: { 'fill-color': c.residential, 'fill-opacity': c.residentialOpacity }
    },
    // 3. 水系面与线
    {
      id: 'water',
      type: 'fill',
      source: src,
      'source-layer': 'water',
      paint: { 'fill-color': c.water, 'fill-outline-color': c.waterOutline }
    },
    {
      id: 'waterway',
      type: 'line',
      source: src,
      'source-layer': 'waterway',
      paint: {
        'line-color': c.waterway,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.8, 14, 2.5],
        'line-opacity': 0.85
      }
    },
    // 4. 支路与次要路
    {
      id: 'road-minor',
      type: 'line',
      source: src,
      'source-layer': 'transportation',
      filter: ['!in', 'class', 'motorway', 'trunk', 'primary'],
      minzoom: 11,
      paint: {
        'line-color': c.roadMinor,
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 14, 1.8, 18, 6.5]
      }
    },
    // 5. 干线道路与高速
    {
      id: 'road-major',
      type: 'line',
      source: src,
      'source-layer': 'transportation',
      filter: ['in', 'class', 'motorway', 'trunk', 'primary'],
      paint: {
        'line-color': [
          'match', ['get', 'class'],
          'motorway', c.roadMajor.motorway,
          'trunk', c.roadMajor.trunk,
          'primary', c.roadMajor.primary,
          c.roadMajor.default
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 10, 1.8, 14, 3.5, 18, 12]
      }
    },
    // 6. 高速外描边
    {
      id: 'road-motorway-casing',
      type: 'line',
      source: src,
      'source-layer': 'transportation',
      filter: ['==', 'class', 'motorway'],
      minzoom: 8,
      paint: {
        'line-color': c.motorwayCasing,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 14, 2.5, 18, 10],
        'line-opacity': 0.9
      }
    },
    // 7. 建筑：2D 模式全量平面，3D 模式按有无高度拆分
    ...(is2D ? [
      {
        id: 'building-2d',
        type: 'fill',
        source: src,
        'source-layer': 'building',
        minzoom: 13,
        paint: {
          'fill-color': c.building2d,
          'fill-opacity': 0.85,
          'fill-outline-color': c.building2dOutline
        }
      }
    ] : [
      {
        id: 'building-2d',
        type: 'fill',
        source: src,
        'source-layer': 'building',
        minzoom: 13,
        filter: noHeight,
        paint: {
          'fill-color': c.building2d,
          'fill-opacity': 0.85,
          'fill-outline-color': c.building2dOutline
        }
      },
      {
        id: '3d-building',
        type: 'fill-extrusion',
        source: src,
        'source-layer': 'building',
        minzoom: 13,
        filter: hasHeight,
        paint: {
          'fill-extrusion-color': [
            'interpolate', ['linear'], buildingHeight, ...c.building3d
          ],
          'fill-extrusion-height': [
            'interpolate', ['linear'], ['zoom'], 13, 0, 13.5, buildingHeight
          ],
          'fill-extrusion-base': [
            'interpolate', ['linear'], ['zoom'], 13, 0, 13.5, buildingBase
          ],
          'fill-extrusion-opacity': 0.95,
          'fill-extrusion-vertical-gradient': true
        }
      }
    ]),
    // 8. 行政区划边界
    {
      id: 'boundary-province',
      type: 'line',
      source: src,
      'source-layer': 'boundary',
      paint: {
        'line-color': c.boundary,
        'line-width': 1.3,
        'line-dasharray': [4, 2],
        'line-opacity': 0.85
      }
    },
    // 9. 地名标注
    {
      id: 'place-label',
      type: 'symbol',
      source: src,
      'source-layer': 'place',
      layout: {
        'text-field': '{name:latin}\n{name:nonlatin}',
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 10, 14, 16, 18]
      },
      paint: {
        'text-color': c.placeLabel.color,
        'text-halo-color': c.placeLabel.halo,
        'text-halo-width': 1.8
      }
    },
    // 10. 道路名称
    {
      id: 'road-label',
      type: 'symbol',
      source: src,
      'source-layer': 'transportation_name',
      minzoom: 12,
      layout: {
        'symbol-placement': 'line',
        'text-field': '{name}',
        'text-font': ['Noto Sans Regular'],
        'text-size': 11
      },
      paint: {
        'text-color': c.roadLabel.color,
        'text-halo-color': c.roadLabel.halo,
        'text-halo-width': 1.2
      }
    }
  ]
}

/**
 * 创建 MapLibre Style Specification
 * @param {string} themeKey dark | light | gray | earth
 * @param {Object} options { tileUrl, glyphsUrl, sourceName, is2D }
 */
export function createOSMStyle(themeKey, options = {}) {
  const key = themeKey && OSM_THEMES[themeKey] ? themeKey : 'dark'
  const theme = OSM_THEMES[key]
  const tileUrl = options.tileUrl || '/tiles_osm_sichuan/{z}/{x}/{y}.pbf'
  const glyphsUrl = options.glyphsUrl || '/toomap_fonts/{fontstack}/{range}.pbf'
  const sourceName = options.sourceName || 'sichuan_osm'
  const is2D = !!options.is2D

  return {
    version: 8,
    glyphs: glyphsUrl,
    sources: {
      [sourceName]: {
        type: 'vector',
        // OSM 切片元数据声明 z0-15，超出部分由 MapLibre 自动超分
        tiles: [tileUrl],
        minzoom: 0,
        maxzoom: 15
      }
    },
    layers: generateOSMLayers(theme, sourceName, is2D)
  }
}
