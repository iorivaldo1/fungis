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
            '基于浅水方程（SWE）的实时自然水流模拟，固定步长 GPU 求解',
            '左键按住地形支持多点累积注水，水流沿真实坡向汇流与漫溢',
            '复用通量场驱动动态流速波纹、清澈折射吸收、岸线白沫与地面浸湿',
            '右上角面板支持切换浏览模式、调节物理参数、暂停与一键清空水体'
        ],
        load: () => import('./fluidScene.js')
    },
    {
        key: 'river',
        label: '河流拟真',
        loadingText: 'Loading Terrain & River Data...',
        info: [
            '支持单条大渡河与多条干支流水系（rivers.json）实时无缝切换',
            '干支流按等级与流量自动分级河宽水深，交汇处采用平滑流场与双相位 Flow-Mapping 融合',
            '右上角面板支持切换「单条 / 多条河流」、「贴图 / 纯程序化」水面与「DOM 实体 / 线框」地形',
            '左下角实时显示相机位置与目标点，可微调流速、水位、波纹与岸线/交汇泡沫'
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