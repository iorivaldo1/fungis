const DB_NAME = 'cubebox-model-thumbnails-emerald'
const DB_VERSION = 1
const STORE_NAME = 'thumbnails'

const memoryCache = new Map()
let dbPromise = null

function openThumbnailDb() {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null)
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION)
        req.onupgradeneeded = () => {
          const db = req.result
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' })
          }
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => resolve(null)
        req.onblocked = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  }
  return dbPromise
}

function idbRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export function getMemoryCachedThumbnail(key) {
  return memoryCache.get(key) ?? null
}

export async function getCachedThumbnail(key) {
  const mem = memoryCache.get(key)
  if (mem) return mem

  const db = await openThumbnailDb()
  if (!db) return null

  try {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const record = await idbRequest(tx.objectStore(STORE_NAME).get(key))
    if (record && typeof record.dataUrl === 'string' && record.dataUrl.startsWith('data:image/')) {
      memoryCache.set(key, record.dataUrl)
      return record.dataUrl
    }
    return null
  } catch {
    return null
  }
}

export async function putCachedThumbnail(key, dataUrl) {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return
  memoryCache.set(key, dataUrl)

  const db = await openThumbnailDb()
  if (!db) return

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({
      key,
      dataUrl,
      updatedAt: Date.now()
    })
    await txDone(tx)
  } catch {
    // Ignore quota or private browsing errors
  }
}

export async function deleteCachedThumbnail(key) {
  memoryCache.delete(key)
  const db = await openThumbnailDb()
  if (!db) return

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(key)
    await txDone(tx)
  } catch {
    // Ignore deletion errors
  }
}

export async function clearAllCachedThumbnails() {
  memoryCache.clear()
  const db = await openThumbnailDb()
  if (!db) return

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).clear()
    await txDone(tx)
  } catch {
    // Ignore clear errors
  }
}
