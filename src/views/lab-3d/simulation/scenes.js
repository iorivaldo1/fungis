/**
 * 三维模拟场景注册表（单一数据源）
 *
 * 外壳只认这里的 key / label / loadingText / info，场景实现按需动态 import，
 * 首屏只下载当前场景的分包（三个 GPGPU 管线加起来 ~1200 行，不该全量进首屏）。
 */

export const SCENES = [
    {
        key: 'particle',
        label: 'GPGPU 粒子流场',
        loadingText: 'Loading Terrain...',
        info: [
            '基于 GPGPU 的粒子模拟，位置/速度双缓冲在 GPU 上迭代',
            '粒子沿地形流动，并把轨迹累积成流场痕迹',
            '点击地形可在落点发射交互粒子',
            '右上角面板可调发射范围、粒子数量、痕迹与 DOM 贴图'
        ],
        load: () => import('./particleScene.js')
    },
    {
        key: 'fluid',
        label: '浅水方程流体',
        loadingText: 'Loading Terrain & Fluid Data...',
        info: [
            '基于浅水方程（SWE）的实时流体模拟，每帧跑 5 个子步',
            '按住左键在地形上注入流体，水量沿下坡方向输运',
            '同时计算通量、水深与污染扩散三张浮点纹理',
            '全部用 GPGPU 片元着色器推进，CPU 只做拾取与参数下发'
        ],
        load: () => import('./fluidScene.js')
    },
    {
        key: 'river',
        label: '河流拟真',
        loadingText: 'Loading Terrain & River Data...',
        info: [
            '把 river.json 的河道折线烘焙成「到最近岸线」的浮点高度场',
            '着色器按有符号距离、沿程 U 与端帽距离合成水深',
            '叠加水法线、泡沫与高光贴图做流动拟真',
            '左下角实时显示相机位置与目标点'
        ],
        load: () => import('./riverScene.js')
    }
]

export const DEFAULT_SCENE_KEY = SCENES[0].key

/** 兼容书签与手改 URL：未知 scene 一律回落到默认场景 */
export const resolveSceneKey = (raw) => {
    const key = Array.isArray(raw) ? raw[0] : raw
    return SCENES.some((s) => s.key === key) ? key : DEFAULT_SCENE_KEY
}