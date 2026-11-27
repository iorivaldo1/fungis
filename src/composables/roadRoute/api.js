/**
 * pgRouting 路网接口基址。
 * useRoadNetwork（networks/range/CRUD/上传）与 useRoutePlan（plan）共用同一前缀，
 * 抽成单点避免两处各写一份、改端口时漏改。
 */
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || ''

export const routeApiBase = `${apiBaseUrl}/get_geo_pg/geo/route`