/**
 * 3D 建筑增删改 REST API 封装（/get_geo_pg/building/*）
 */

const BASE_URL = '/get_geo_pg/building'
const DEFAULT_TIMEOUT_MS = 20000

function normalizeGidPath(gid) {
  return encodeURIComponent(String(gid).trim())
}

async function requestJson(url, options = {}) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, ...fetchOptions } = options
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(url, {
      ...fetchOptions,
      headers: {
        'Content-Type': 'application/json',
        ...(fetchOptions.headers || {})
      },
      signal: controller.signal
    })

    const rawText = await res.text()
    let data = null
    if (rawText && rawText.trim()) {
      try {
        data = JSON.parse(rawText)
      } catch {
        data = null
      }
    }

    if (!res.ok || !data || data.code !== 200) {
      const msg = (data && data.msg) || `请求失败 (HTTP ${res.status})`
      const err = new Error(msg)
      err.status = res.status
      err.payload = data
      throw err
    }

    return data.data
  } catch (err) {
    if (err && err.name === 'AbortError') {
      const timeoutErr = new Error('请求超时，请稍后重试')
      timeoutErr.code = 'TIMEOUT'
      throw timeoutErr
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * 查询单栋建筑完整未裁剪 GeoJSON（EPSG:4326）与属性
 */
export function fetchBuildingDetail(gid) {
  return requestJson(`${BASE_URL}/detail/${normalizeGidPath(gid)}`, {
    method: 'GET'
  })
}

/**
 * 新增建筑（写入 building_custom）
 * @param {{ geometry: object, floors: number, height: number, note?: string }} payload
 */
export function createBuilding(payload) {
  return requestJson(BASE_URL, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

/**
 * 修改建筑（层数/高度 和/或 几何轮廓）
 * @param {string|number} gid
 * @param {{ geometry?: object, floors?: number, height?: number, note?: string }} payload
 */
export function updateBuilding(gid, payload) {
  return requestJson(`${BASE_URL}/${normalizeGidPath(gid)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

/**
 * 兼容接口：仅修改层数/高度
 * @param {string|number} gid
 * @param {{ floors: number, height: number }} payload
 */
export function updateBuildingFloors(gid, { floors, height }) {
  return requestJson(`${BASE_URL}/floors`, {
    method: 'POST',
    body: JSON.stringify({ gid: String(gid), floors, height })
  })
}

/**
 * 软删除建筑
 */
export function deleteBuilding(gid) {
  return requestJson(`${BASE_URL}/${normalizeGidPath(gid)}`, {
    method: 'DELETE'
  })
}

/**
 * 恢复已软删除建筑
 */
export function restoreBuilding(gid) {
  return requestJson(`${BASE_URL}/${normalizeGidPath(gid)}/restore`, {
    method: 'POST'
  })
}
