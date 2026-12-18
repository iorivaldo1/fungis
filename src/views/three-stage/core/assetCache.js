const DB_NAME = 'cubebox-glb-cache'
const DB_VERSION = 1
const STORE_NAME = 'assets'
const MAX_CACHE_BYTES = 500 * 1024 * 1024 // 500 MB LRU budget

let dbPromise = null

function openCacheDb() {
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
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' })
            store.createIndex('lastAccessedAt', 'lastAccessedAt', { unique: false })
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

export async function getCachedGlb(key) {
  const db = await openCacheDb()
  if (!db) return null

  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const record = await idbRequest(store.get(key))
    if (!record || !(record.data instanceof ArrayBuffer)) {
      return null
    }
    record.lastAccessedAt = Date.now()
    store.put(record)
    await txDone(tx)
    return record.data.slice(0)
  } catch {
    return null
  }
}

export async function putCachedGlb(key, buffer) {
  if (!buffer || buffer.byteLength === 0 || buffer.byteLength > MAX_CACHE_BYTES) {
    return
  }
  const db = await openCacheDb()
  if (!db) return

  try {
    const listTx = db.transaction(STORE_NAME, 'readonly')
    const listStore = listTx.objectStore(STORE_NAME)
    const entries = []

    await new Promise((resolve, reject) => {
      const cursorReq = listStore.openCursor()
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result
        if (!cursor) {
          resolve()
          return
        }
        const val = cursor.value
        if (val.key !== key) {
          entries.push({
            key: val.key,
            sizeBytes: val.sizeBytes || val.data?.byteLength || 0,
            lastAccessedAt: val.lastAccessedAt || 0
          })
        }
        cursor.continue()
      }
      cursorReq.onerror = () => reject(cursorReq.error)
    })

    entries.sort((a, b) => a.lastAccessedAt - b.lastAccessedAt)
    let projectedTotal = entries.reduce((sum, item) => sum + item.sizeBytes, 0) + buffer.byteLength
    const keysToEvict = []

    for (const item of entries) {
      if (projectedTotal <= MAX_CACHE_BYTES) break
      keysToEvict.push(item.key)
      projectedTotal -= item.sizeBytes
    }

    const writeTx = db.transaction(STORE_NAME, 'readwrite')
    const writeStore = writeTx.objectStore(STORE_NAME)
    for (const oldKey of keysToEvict) {
      writeStore.delete(oldKey)
    }

    writeStore.put({
      key,
      data: buffer.slice(0),
      sizeBytes: buffer.byteLength,
      lastAccessedAt: Date.now()
    })
    await txDone(writeTx)
  } catch {
    // QuotaExceededError or private-mode restrictions fail silently
  }
}

export async function deleteCachedGlb(key) {
  const db = await openCacheDb()
  if (!db) return
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(key)
    await txDone(tx)
  } catch {
    // Ignore deletion errors
  }
}

export async function clearAllCachedGlbs() {
  const db = await openCacheDb()
  if (!db) return
  try {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).clear()
    await txDone(tx)
  } catch {
    // Ignore clear errors
  }
}

export async function getCacheStats() {
  const cachedKeys = new Set()
  const db = await openCacheDb()
  if (!db) {
    return { totalBytes: 0, entryCount: 0, cachedKeys }
  }

  try {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    let totalBytes = 0

    await new Promise((resolve, reject) => {
      const cursorReq = store.openCursor()
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result
        if (!cursor) {
          resolve()
          return
        }
        const val = cursor.value
        cachedKeys.add(val.key)
        totalBytes += val.sizeBytes || val.data?.byteLength || 0
        cursor.continue()
      }
      cursorReq.onerror = () => reject(cursorReq.error)
    })

    return { totalBytes, entryCount: cachedKeys.size, cachedKeys }
  } catch {
    return { totalBytes: 0, entryCount: 0, cachedKeys }
  }
}
