/**
 * 三维模拟场景共用的地形数据加载
 *
 * 三个模拟页原本各自复制了一份「取 terrain8.tif → 剔除 0 值求极值 → 归一化」和
 * 「取 dom/8.tif → 按波段拼 RGBA」的代码（三份 DEM + 两份 DOM，约 120 行重复），
 * 合并后统一收敛到这里；各场景只在贴图格式（Red / RGBA）与滤波方式上有差异，
 * 由 createHeightTexture 的开关表达，不再各写一遍。
 */

import * as GeoTIFF from 'geotiff'
import * as THREE from 'three'

export const DEM_URL = '/dem/terrain8.tif'
export const DOM_URL = '/dom/8.tif'

const fetchImage = async (url) => {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`${url} 请求失败: ${res.status}`)
    const tiff = await GeoTIFF.fromArrayBuffer(await res.arrayBuffer())
    return tiff.getImage()
}

/**
 * 读取 DEM 并归一化到 0~1。
 * 极值统计沿用原三页的口径：跳过 0 值（DEM 里的无效/海洋占位），避免它们把量程压扁。
 * @returns {{ width:number, height:number, elevationData:Float32Array, heightData:Float32Array, bbox:number[] }}
 */
export const loadDem = async (url = DEM_URL) => {
    const image = await fetchImage(url)
    const rasters = await image.readRasters()
    const width = image.getWidth()
    const height = image.getHeight()
    const elevationData = new Float32Array(rasters[0])

    let minElevation = Infinity
    let maxElevation = -Infinity
    for (let i = 0; i < elevationData.length; i++) {
        const val = elevationData[i]
        if (val !== 0) {
            if (val < minElevation) minElevation = val
            if (val > maxElevation) maxElevation = val
        }
    }

    const range = maxElevation - minElevation || 1
    const heightData = new Float32Array(width * height)
    for (let i = 0; i < elevationData.length; i++) {
        heightData[i] = (elevationData[i] - minElevation) / range
    }

    return { width, height, elevationData, heightData, bbox: image.getBoundingBox() }
}

/**
 * 归一化高程贴图。
 * @param {object} options
 *   rgba      流体模拟的 GPGPU 采样要求 RGBA 四通道，其它两页用 Red 单通道
 *   linear    线性插值（地形/水面显示用；流体计算需要最近邻避免数值扩散）
 *   clampEdge 越界取边缘（河流水面对齐地形边界时必需）
 */
export const createHeightTexture = (heightData, width, height, options = {}) => {
    const { rgba = false, linear = false, clampEdge = false } = options

    let texture
    if (rgba) {
        const data = new Float32Array(width * height * 4)
        for (let i = 0; i < heightData.length; i++) data[i * 4] = heightData[i]
        texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType)
    } else {
        texture = new THREE.DataTexture(heightData, width, height, THREE.RedFormat, THREE.FloatType)
    }

    if (clampEdge) {
        texture.wrapS = THREE.ClampToEdgeWrapping
        texture.wrapT = THREE.ClampToEdgeWrapping
    }

    const filter = linear ? THREE.LinearFilter : THREE.NearestFilter
    texture.minFilter = filter
    texture.magFilter = filter
    texture.needsUpdate = true
    return texture
}

/** 读取 DOM 正射影像，按波段拼成 RGBA 贴图（不足 3 波段时按灰度复制） */
export const loadDomTexture = async (url = DOM_URL) => {
    const image = await fetchImage(url)
    const rasters = await image.readRasters()
    const width = image.getWidth()
    const height = image.getHeight()
    const bands = rasters.length
    const data = new Uint8Array(width * height * 4)

    for (let i = 0; i < width * height; i++) {
        if (bands >= 3) {
            data[i * 4 + 0] = rasters[0][i]
            data[i * 4 + 1] = rasters[1][i]
            data[i * 4 + 2] = rasters[2][i]
            data[i * 4 + 3] = bands >= 4 ? rasters[3][i] : 255
        } else {
            const val = rasters[0][i]
            data[i * 4 + 0] = val
            data[i * 4 + 1] = val
            data[i * 4 + 2] = val
            data[i * 4 + 3] = 255
        }
    }

    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType)
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
}