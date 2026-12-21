import { ref } from 'vue'

/**
 * /algo/routing 跨 Tab 轻量起终点桥接状态。
 * 允许在 PGRB A* 与 pgRouting 之间一键携带当前起终点坐标切换对比。
 */
const sharedStartLng = ref('')
const sharedStartLat = ref('')
const sharedEndLng = ref('')
const sharedEndLat = ref('')
const pendingConsumer = ref(null) // 'astar' | 'pgrouting' | null
const revision = ref(0)

function isValidCoord(value) {
  if (value === '' || value === null || value === undefined) return false
  const n = Number(value)
  return Number.isFinite(n)
}

export function publishRoutePointsForEngine(targetEngine, { startLng, startLat, endLng, endLat }) {
  const hasAny =
    isValidCoord(startLng) ||
    isValidCoord(startLat) ||
    isValidCoord(endLng) ||
    isValidCoord(endLat)
  if (!hasAny) return false

  sharedStartLng.value = isValidCoord(startLng) ? Number(startLng) : ''
  sharedStartLat.value = isValidCoord(startLat) ? Number(startLat) : ''
  sharedEndLng.value = isValidCoord(endLng) ? Number(endLng) : ''
  sharedEndLat.value = isValidCoord(endLat) ? Number(endLat) : ''
  pendingConsumer.value = targetEngine
  revision.value += 1
  return true
}

export function consumeRoutePointsForEngine(engine) {
  if (pendingConsumer.value !== engine) return null
  pendingConsumer.value = null
  return {
    startLng: sharedStartLng.value,
    startLat: sharedStartLat.value,
    endLng: sharedEndLng.value,
    endLat: sharedEndLat.value,
    revision: revision.value
  }
}

export function hasRoutePoints({ startLng, startLat, endLng, endLat }) {
  return (
    (isValidCoord(startLng) && isValidCoord(startLat)) ||
    (isValidCoord(endLng) && isValidCoord(endLat))
  )
}
