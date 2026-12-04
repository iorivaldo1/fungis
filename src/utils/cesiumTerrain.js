/**
 * 安全创建带多级回退的 Cesium 3D 全球地形：
 * 1. 优先加载 Cesium World Terrain；
 * 2. 若 Cesium Ion 在当前网络环境不可达或元数据请求失败（parseMetadataFailure），
 *    自动平滑回退至无需令牌的 ArcGIS WorldElevation3D 全球地形；
 * 3. 若均不可达，安全回退至 EllipsoidTerrainProvider，并挂载 terrain.errorEvent 监听，
 *    避免 Cesium Terrain.handlePromise 输出未捕获的 RuntimeError。
 */
export function createResilientWorldTerrain(Cesium, options = {}) {
  const providerPromise = Cesium.createWorldTerrainAsync(options).catch(async (ionErr) => {
    console.warn(
      '[CesiumTerrain] Cesium World Terrain 加载失败，回退至 ArcGIS 3D 地形:',
      ionErr && ionErr.message ? ionErr.message : ionErr
    )
    try {
      return await Cesium.ArcGISTiledElevationTerrainProvider.fromUrl(
        'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer'
      )
    } catch (arcgisErr) {
      console.warn(
        '[CesiumTerrain] ArcGIS 3D 地形不可达，回退至椭球面:',
        arcgisErr && arcgisErr.message ? arcgisErr.message : arcgisErr
      )
      return new Cesium.EllipsoidTerrainProvider()
    }
  })

  const terrain = new Cesium.Terrain(providerPromise)
  terrain.errorEvent.addEventListener((err) => {
    console.warn(
      '[CesiumTerrain] 地形初始化异常，已安全回退:',
      err && err.message ? err.message : err
    )
  })
  return terrain
}
