/**
 * pgRouting 路网与 GeoServer 接口基址。
 * 开发环境与同源生产环境均走相对路径（复用 Vite/Nginx 代理），
 * 避免硬编码 localhost:8080 导致代理与跨域异常。
 */
export const resolveApiBaseUrl = () => {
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

export const apiBaseUrl = resolveApiBaseUrl()
export const routeApiBase = `${apiBaseUrl}/get_geo_pg/geo/route/data-manage`
export const pgrbApiBase = `${apiBaseUrl}/get_geo_pg/geo/route/pgrb`
export const xzqApiBase = `${apiBaseUrl}/get_geo_pg/geo/route/xzq`

export const wmtsRoadTileUrl =
  `${apiBaseUrl}/geoserver/gwc/service/wmts?` +
  'Request=GetTile&Service=WMTS&Version=1.0.0' +
  '&LAYER=basemap:sc_road&STYLE=&Format=image%2Fpng' +
  '&TILEMATRIXSET=EPSG%3A900913&TILEMATRIX=EPSG%3A900913%3A{z}' +
  '&TILEROW={y}&TILECOL={x}'