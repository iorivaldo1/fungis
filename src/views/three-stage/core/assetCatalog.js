import { BUILTIN_ANIMATIONS, BUILTIN_MODELS } from 'virtual:builtin-assets'
import { getCachedGlb, putCachedGlb } from './assetCache.js'

const UPLOAD_CHUNK_BYTES = 4 * 1024 * 1024 // 4 MB chunks stay well under typical Nginx limits
const GLB_MAGIC_UINT32 = 0x46546c67 // "glTF" little-endian

// In-memory-only admin write token (never persisted to localStorage or source code)
let cachedAdminToken = null

export function getAdminToken() {
  return cachedAdminToken
}

export function setAdminToken(token) {
  const trimmed = token?.trim() || ''
  cachedAdminToken = trimmed ? trimmed : null
}

export function clearAdminToken() {
  cachedAdminToken = null
}

/**
 * Resolves the GLB storage API base path.
 * In FUNGIS, both Vite dev proxy and production Nginx serve `/get_geo_pg` on the same origin,
 * eliminating browser CORS issues while still honoring explicit `VITE_GLB_STORAGE_BASE_URL` or `VITE_API_BASE_URL`.
 */
export function getRemoteApiBaseUrl() {
  const raw = (import.meta.env.VITE_GLB_STORAGE_BASE_URL || import.meta.env.VITE_API_BASE_URL || '').trim()
  if (!raw) {
    return '/get_geo_pg'
  }
  if (raw.startsWith('/')) {
    return raw.replace(/\/+$/, '') || '/get_geo_pg'
  }
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '/get_geo_pg'
    }
    if (
      (parsed.hostname === 'www.fungis.site' || parsed.hostname === 'fungis.site') &&
      (parsed.pathname === '' || parsed.pathname === '/')
    ) {
      return `${parsed.origin}/get_geo_pg`
    }
    return raw.replace(/\/+$/, '')
  } catch {
    return '/get_geo_pg'
  }
}

export function getRemoteApiDisplayLabel() {
  const base = getRemoteApiBaseUrl()
  if (base.startsWith('/')) {
    const host = typeof window !== 'undefined' ? window.location.host : 'www.fungis.site'
    return `${host}${base}`
  }
  return base.replace(/^https?:\/\//, '')
}

export function getRemoteApiHost() {
  const base = getRemoteApiBaseUrl()
  if (!base) return null
  if (base.startsWith('/')) {
    return typeof window !== 'undefined' ? window.location.host : 'www.fungis.site'
  }
  try {
    return new URL(base).host
  } catch {
    return null
  }
}

export const MODEL_ASSETS = Array.isArray(BUILTIN_MODELS) ? BUILTIN_MODELS : []
export const ANIMATION_ASSETS = Array.isArray(BUILTIN_ANIMATIONS) ? BUILTIN_ANIMATIONS : []

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    return '未知大小'
  }
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function hasValidGlbMagic(buffer) {
  if (!buffer || buffer.byteLength < 12) return false
  const view = new DataView(buffer, 0, 4)
  return view.getUint32(0, true) === GLB_MAGIC_UINT32
}

function buildAuthHeaders(extra) {
  const headers = { ...(extra || {}) }
  if (cachedAdminToken) {
    headers.Authorization = `Bearer ${cachedAdminToken}`
  }
  return headers
}

export async function checkRemoteStorageStatus() {
  const baseUrl = getRemoteApiBaseUrl()
  const host = getRemoteApiHost()
  const displayLabel = getRemoteApiDisplayLabel()

  if (!baseUrl) {
    return {
      configured: false,
      connected: false,
      baseUrl: '',
      displayLabel: '',
      host: null,
      authRequired: false,
      error: '尚未配置云端存储接口地址'
    }
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 15000)

  try {
    const res = await fetch(`${baseUrl}/api/glb-storage/health?_t=${Date.now()}`, {
      method: 'GET',
      signal: controller.signal
    })
    const contentType = (res.headers.get('content-type') || '').toLowerCase()
    if (!contentType.includes('application/json')) {
      return {
        configured: true,
        connected: false,
        baseUrl,
        displayLabel,
        host,
        authRequired: true,
        error: '服务端返回了非 JSON 响应，请检查 /get_geo_pg 代理配置'
      }
    }
    const body = await res.json().catch(() => ({}))
    if (!res.ok || body.ok === false) {
      return {
        configured: true,
        connected: false,
        baseUrl,
        displayLabel,
        host,
        authRequired: Boolean(body.authRequired),
        error: body.error || body.msg || `云服务器返回 HTTP ${res.status}`
      }
    }
    return {
      configured: true,
      connected: true,
      baseUrl,
      displayLabel,
      host,
      authRequired: body.authRequired !== false
    }
  } catch (err) {
    const msg =
      err?.name === 'AbortError'
        ? '连接云服务器超时，请检查服务是否已启动'
        : '无法连接到 Spring Boot 云服务器，请检查网络与后端代理配置'
    return {
      configured: true,
      connected: false,
      baseUrl,
      displayLabel,
      host,
      authRequired: true,
      error: msg
    }
  } finally {
    window.clearTimeout(timer)
  }
}

export async function verifyAdminToken(token) {
  const baseUrl = getRemoteApiBaseUrl()
  if (!baseUrl) {
    throw new Error('请先配置 Spring Boot 云服务器接口地址')
  }
  const trimmed = (token || '').trim()
  if (!trimmed) {
    throw new Error('请输入管理员上传口令')
  }

  const res = await fetch(`${baseUrl}/api/glb-storage/auth/verify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${trimmed}`
    }
  })

  if (res.status === 401 || res.status === 403) {
    throw new Error('管理员口令不正确，请检查 Spring Boot 中的 GLB_STORAGE_TOKEN 配置')
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || body.msg || `口令校验失败（HTTP ${res.status}）`)
  }

  cachedAdminToken = trimmed
}

function buildThumbnailLookup(thumbnails) {
  const map = new Map()
  if (!Array.isArray(thumbnails)) return map
  for (const item of thumbnails) {
    if (!item || typeof item.name !== 'string' || !item.name.trim()) continue
    const updatedAt = typeof item.updatedAt === 'number' ? item.updatedAt : Date.now()
    map.set(item.name, {
      updatedAt,
      sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : undefined
    })
  }
  return map
}

function mergeWithRemoteCategory(
  builtins,
  remotes,
  category,
  baseUrl,
  pinnedFirstName,
  thumbnailLookup = null
) {
  const remoteMapped = remotes
    .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
    .map((item) => {
      const updatedAt = typeof item.updatedAt === 'number' ? item.updatedAt : Date.now()
      const baseEntry = {
        id: `remote_${category}_${item.name}`,
        name: item.name,
        url: `${baseUrl}/api/glb-storage/files/${category}/${encodeURIComponent(item.name)}?v=${updatedAt}`,
        updatedAt,
        source: 'remote',
        sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : undefined
      }

      if (category === 'models') {
        const listedThumb = thumbnailLookup?.get(item.name) || null
        const explicitThumbTs =
          typeof item.thumbnailUpdatedAt === 'number' && item.thumbnailUpdatedAt > 0
            ? item.thumbnailUpdatedAt
            : null
        const hasThumbnail = Boolean(
          item.hasThumbnail === true ||
            explicitThumbTs !== null ||
            listedThumb !== null ||
            (typeof item.thumbnailUrl === 'string' && item.thumbnailUrl.trim().length > 0)
        )
        const thumbnailUpdatedAt = explicitThumbTs ?? listedThumb?.updatedAt ?? (hasThumbnail ? updatedAt : null)
        let thumbnailUrl = null
        if (hasThumbnail) {
          if (typeof item.thumbnailUrl === 'string' && item.thumbnailUrl.trim().length > 0) {
            thumbnailUrl = item.thumbnailUrl.trim()
          } else {
            thumbnailUrl = `${baseUrl}/api/glb-storage/files/thumbnails/${encodeURIComponent(item.name)}?v=${thumbnailUpdatedAt}`
          }
        }
        baseEntry.hasThumbnail = hasThumbnail
        baseEntry.thumbnailUpdatedAt = thumbnailUpdatedAt
        baseEntry.thumbnailUrl = thumbnailUrl
      }

      return baseEntry
    })

  const remoteNames = new Set(remoteMapped.map((item) => item.name))
  const combined = [
    ...builtins.filter((b) => !remoteNames.has(b.name)),
    ...remoteMapped
  ]

  combined.sort((a, b) => {
    if (a.name === pinnedFirstName && b.name !== pinnedFirstName) return -1
    if (b.name === pinnedFirstName && a.name !== pinnedFirstName) return 1
    if (a.source !== b.source) return a.source === 'remote' ? -1 : 1
    return a.name.localeCompare(b.name, 'zh-CN')
  })

  return combined
}

export async function fetchAssetCatalog() {
  const baseUrl = getRemoteApiBaseUrl()
  if (!baseUrl) {
    return {
      models: MODEL_ASSETS,
      animations: ANIMATION_ASSETS,
      remoteConnected: false,
      remoteError: null
    }
  }

  try {
    const response = await fetch(`${baseUrl}/api/glb-storage/assets?_t=${Date.now()}`, {
      method: 'GET'
    })
    if (!response.ok) {
      throw new Error(`云端资产目录请求失败（HTTP ${response.status}）`)
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase()
    if (!contentType.includes('application/json')) {
      throw new Error('云端资产目录返回了非 JSON 响应，请检查 /get_geo_pg 代理')
    }
    const data = await response.json()
    const thumbnailLookup = buildThumbnailLookup(data.thumbnails)

    return {
      models: mergeWithRemoteCategory(
        MODEL_ASSETS,
        Array.isArray(data.models) ? data.models : [],
        'models',
        baseUrl,
        'y_bot',
        thumbnailLookup
      ),
      animations: mergeWithRemoteCategory(
        ANIMATION_ASSETS,
        Array.isArray(data.animations) ? data.animations : [],
        'animations',
        baseUrl,
        '街舞'
      ),
      remoteConnected: true,
      remoteError: null
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '读取云服务器资产列表失败'
    return {
      models: MODEL_ASSETS,
      animations: ANIMATION_ASSETS,
      remoteConnected: false,
      remoteError: msg
    }
  }
}

async function uploadSingleGlbChunked(category, name, blob, label, onProgress) {
  const baseUrl = getRemoteApiBaseUrl()
  if (!baseUrl) {
    throw new Error('尚未配置 Spring Boot 云服务器地址，无法上传大文件')
  }

  const totalBytes = blob.size
  const totalChunks = Math.max(1, Math.ceil(totalBytes / UPLOAD_CHUNK_BYTES))

  const initRes = await fetch(`${baseUrl}/api/glb-storage/upload/init`, {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      category,
      name,
      totalBytes,
      totalChunks
    })
  })

  if (initRes.status === 401 || initRes.status === 403) {
    clearAdminToken()
    throw new Error('管理员口令未验证或已失效，请重新验证后再上传')
  }

  const initBody = await initRes.json().catch(() => ({}))
  if (!initRes.ok || !initBody.uploadId) {
    throw new Error(initBody.error || initBody.msg || '初始化云端分片上传失败')
  }

  const uploadId = initBody.uploadId
  let uploadedBytes = 0

  try {
    for (let index = 0; index < totalChunks; index++) {
      const start = index * UPLOAD_CHUNK_BYTES
      const end = Math.min(totalBytes, start + UPLOAD_CHUNK_BYTES)
      const chunkBlob = blob.slice(start, end)

      let attempt = 0
      let chunkOk = false
      let lastError = '上传分片失败'

      while (attempt < 3 && !chunkOk) {
        attempt++
        const chunkRes = await fetch(`${baseUrl}/api/glb-storage/upload/chunk`, {
          method: 'POST',
          headers: buildAuthHeaders({
            'Content-Type': 'application/octet-stream',
            'X-Upload-Id': uploadId,
            'X-Chunk-Index': String(index)
          }),
          body: chunkBlob
        })

        if (chunkRes.ok) {
          chunkOk = true
        } else {
          if (chunkRes.status === 401 || chunkRes.status === 403) {
            clearAdminToken()
            throw new Error('管理员口令失效，上传已中止')
          }
          const errBody = await chunkRes.json().catch(() => ({}))
          lastError = errBody.error || errBody.msg || `上传分片 ${index + 1}/${totalChunks} 失败`
          if (chunkRes.status >= 400 && chunkRes.status < 500) {
            throw new Error(lastError)
          }
        }
      }

      if (!chunkOk) {
        throw new Error(lastError)
      }

      uploadedBytes = end
      onProgress?.({
        label,
        loadedBytes: uploadedBytes,
        totalBytes,
        chunkIndex: index + 1,
        totalChunks,
        percent: Math.min(100, Math.round((uploadedBytes / totalBytes) * 100))
      })
    }

    const completeRes = await fetch(`${baseUrl}/api/glb-storage/upload/complete`, {
      method: 'POST',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ uploadId })
    })
    const completeBody = await completeRes.json().catch(() => ({}))
    if (!completeRes.ok) {
      throw new Error(completeBody.error || completeBody.msg || '云服务器合并保存文件失败')
    }
  } catch (err) {
    await fetch(`${baseUrl}/api/glb-storage/upload/abort`, {
      method: 'POST',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ uploadId })
    }).catch(() => {})
    throw err
  }
}

export function isThumbnailEndpointUnsupportedError(err) {
  return Boolean(err && err.code === 'THUMBNAIL_ENDPOINT_UNSUPPORTED')
}

export async function uploadModelThumbnail(modelName, blob) {
  const baseUrl = getRemoteApiBaseUrl()
  if (!baseUrl) {
    throw new Error('尚未配置 Spring Boot 云服务器地址，无法上传预览图')
  }
  if (!modelName || !blob || blob.size === 0) {
    throw new Error('缺少有效的模型名称或预览图数据')
  }

  const res = await fetch(
    `${baseUrl}/api/glb-storage/files/thumbnails/${encodeURIComponent(modelName)}`,
    {
      method: 'POST',
      headers: buildAuthHeaders({
        'Content-Type': blob.type || 'image/webp'
      }),
      body: blob
    }
  )

  if (res.status === 401 || res.status === 403) {
    clearAdminToken()
    throw new Error('管理员口令未验证或已失效，请重新验证后再上传预览图')
  }

  if (res.status === 400 || res.status === 404 || res.status === 405) {
    const errBody = await res.json().catch(() => ({}))
    const rawMsg = errBody.error || errBody.msg || ''
    const err = new Error(
      rawMsg
        ? `后端尚未支持预览图上传（HTTP ${res.status}：${rawMsg}），请先部署 Spring Boot thumbnails 接口`
        : `后端尚未开放 thumbnails 预览图接口（HTTP ${res.status}），请先更新并部署 Spring Boot 服务`
    )
    err.code = 'THUMBNAIL_ENDPOINT_UNSUPPORTED'
    err.status = res.status
    throw err
  }

  const body = await res.json().catch(() => ({}))
  if (!res.ok || body.ok === false) {
    throw new Error(body.error || body.msg || `上传模型预览图失败（HTTP ${res.status}）`)
  }

  return {
    ok: true,
    name: modelName,
    updatedAt: typeof body.updatedAt === 'number' ? body.updatedAt : Date.now(),
    sizeBytes: typeof body.sizeBytes === 'number' ? body.sizeBytes : blob.size
  }
}

export async function uploadSplitAssets(payload, onProgress) {
  const saved = {}

  if (payload.modelGlb && payload.modelName) {
    await uploadSingleGlbChunked(
      'models',
      payload.modelName,
      payload.modelGlb,
      `模型 ${payload.modelName}`,
      onProgress
    )
    saved.model = payload.modelName
  }

  if (payload.animationGlb && payload.animationName) {
    await uploadSingleGlbChunked(
      'animations',
      payload.animationName,
      payload.animationGlb,
      `动作 ${payload.animationName}`,
      onProgress
    )
    saved.animation = payload.animationName
  }

  if (!saved.model && !saved.animation) {
    throw new Error('请至少上传一个模型或动作 GLB 文件')
  }

  if (saved.model && payload.modelThumbnailBlob) {
    const thumbSize = payload.modelThumbnailBlob.size
    onProgress?.({
      label: `预览图 ${saved.model}`,
      loadedBytes: 0,
      totalBytes: thumbSize,
      chunkIndex: 1,
      totalChunks: 1,
      percent: 40
    })
    try {
      await uploadModelThumbnail(saved.model, payload.modelThumbnailBlob)
      saved.thumbnail = saved.model
      onProgress?.({
        label: `预览图 ${saved.model}`,
        loadedBytes: thumbSize,
        totalBytes: thumbSize,
        chunkIndex: 1,
        totalChunks: 1,
        percent: 100
      })
    } catch (err) {
      if (isThumbnailEndpointUnsupportedError(err)) {
        saved.thumbnailWarning = '模型已上传，但后端尚未开放 thumbnails 接口，预览图已暂存本地'
      } else {
        saved.thumbnailWarning = `模型已上传，但预览图保存失败：${err?.message || '未知错误'}`
      }
    }
  }

  const catalog = await fetchAssetCatalog()
  return { saved, catalog }
}

export async function deleteRemoteAsset(type, name) {
  const baseUrl = getRemoteApiBaseUrl()
  if (!baseUrl) {
    throw new Error('未配置云服务器地址，无法删除云端资产')
  }

  const response = await fetch(
    `${baseUrl}/api/glb-storage/files/${encodeURIComponent(type)}/${encodeURIComponent(name)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders()
    }
  )

  if (response.status === 401 || response.status === 403) {
    clearAdminToken()
    throw new Error('删除云端文件需要验证管理员口令')
  }

  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(body.error || body.msg || '删除云服务器文件失败，请稍后重试')
  }

  const catalog = await fetchAssetCatalog()
  return { deleted: { type, name }, catalog }
}

class NonRetryableDownloadError extends Error {}

async function downloadStreamingSingle(url, knownSize, assetName, source, signal, onProgress) {
  const res = await fetch(url, { signal })
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}))
    const message = errBody.error || errBody.msg || `加载资产失败（HTTP ${res.status}）`
    if (res.status >= 400 && res.status < 500) {
      throw new NonRetryableDownloadError(message)
    }
    throw new Error(message)
  }

  const headerLen = Number(res.headers.get('content-length') || 0)
  const totalBytes = headerLen > 0 ? headerLen : knownSize

  onProgress?.({
    assetName,
    source,
    loadedBytes: 0,
    totalBytes,
    percent: totalBytes ? 0 : null
  })

  if (!res.body) {
    const buffer = await res.arrayBuffer()
    onProgress?.({
      assetName,
      source,
      loadedBytes: buffer.byteLength,
      totalBytes: totalBytes ?? buffer.byteLength,
      percent: 100
    })
    return buffer
  }

  const reader = res.body.getReader()
  const parts = []
  let loadedBytes = 0

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (value) {
        parts.push(value)
        loadedBytes += value.byteLength
        onProgress?.({
          assetName,
          source,
          loadedBytes,
          totalBytes,
          percent: totalBytes ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : null
        })
      }
    }
  } finally {
    reader.releaseLock()
  }

  const merged = new Uint8Array(loadedBytes)
  let pos = 0
  for (const part of parts) {
    merged.set(part, pos)
    pos += part.byteLength
  }
  return merged.buffer
}

async function downloadStreamingWithRetry(url, knownSize, assetName, source, signal, onProgress) {
  let lastError = null
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal?.aborted) {
      throw new DOMException('已取消加载', 'AbortError')
    }
    try {
      return await downloadStreamingSingle(url, knownSize, assetName, source, signal, onProgress)
    } catch (err) {
      if (err?.name === 'AbortError' || err instanceof NonRetryableDownloadError) {
        throw err
      }
      lastError = err instanceof Error ? err : new Error('下载中断，请稍后重试')
    }
  }
  throw lastError ?? new Error('加载资产失败，请稍后重试')
}

export async function loadGlbBinaryWithCache(asset, options = {}) {
  const cached = await getCachedGlb(asset.url)
  if (cached && hasValidGlbMagic(cached)) {
    return { buffer: cached, fromCache: true }
  }

  const totalBytes =
    typeof asset.sizeBytes === 'number' && asset.sizeBytes > 0 ? asset.sizeBytes : null

  const buffer = await downloadStreamingWithRetry(
    asset.url,
    totalBytes,
    asset.name,
    asset.source,
    options.signal,
    options.onProgress
  )

  if (!hasValidGlbMagic(buffer)) {
    throw new Error(`资产「${asset.name}」不是有效的二进制 GLB 文件`)
  }

  void putCachedGlb(asset.url, buffer)

  return { buffer, fromCache: false }
}
