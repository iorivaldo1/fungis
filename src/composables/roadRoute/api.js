/**
 * pgRouting 路网接口基址。
 * useRoadNetwork（networks/range/CRUD/上传）与 useRoutePlan（plan）共用同一前缀，
 * 抽成单点避免两处各写一份、改端口时漏改。
 */
const resolveApiBaseUrl = () => {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
  if (!raw) return ''
  if (import.meta.env.DEV) return ''
  if (typeof window !== 'undefined') {
    try {
      if (new URL(raw, window.location.origin).origin === window.location.origin) {
        return ''
      }
    } catch {
      return ''
    }
  }
  return raw
}

export const routeApiBase = `${resolveApiBaseUrl()}/get_geo_pg/geo/route/data-manage`