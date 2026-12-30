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

/**
 * 运行时修复 Cesium 1.138.0 QuadtreePrimitive.updateHeights 贴地高度缓存 Bug：
 * 1. QuadtreePrimitive 将共享临时对象 scratchPosition 未 clone 直接存入 tile._positionCache，
 *    导致多点落入同瓦片时命中缓存拿到其他高海拔点的被覆写坐标（低处红点飞到高空）。
 * 2. createSpatialHashKey 按瓦片粗糙网格做哈希，山地陡坡内相邻几十米的点会错误复用同一高程。
 *
 * 通过防御性覆写 QuadtreeTile.prototype 的位置缓存方法，使每个贴地点独立精确拾取地形网格，
 * 行为与无该缓存的旧版 Cesium 一致；同时在开发（ESM）与生产（Build/Cesium/Cesium.js）生效。
 */
export function patchCesiumTerrainClampCache(Cesium, viewer) {
  if (!Cesium || !viewer || viewer.isDestroyed?.()) return

  const applyPatchToSurface = () => {
    const surface = viewer.scene?.globe?._surface
    if (!surface) return false
    const surfaceProto = Object.getPrototypeOf(surface)
    if (!surfaceProto || surfaceProto.__fungisLodSyncPatched) return true

    if (typeof surfaceProto.endFrame === 'function') {
      const origEndFrame = surfaceProto.endFrame
      surfaceProto.endFrame = function (frameState) {
        if (
          frameState?.passes?.render &&
          frameState.mode !== Cesium.SceneMode.MORPHING &&
          Array.isArray(this._tileToUpdateHeights) &&
          this._tileToUpdateHeights.length > 0
        ) {
          for (let i = 0; i < this._tileToUpdateHeights.length; i++) {
            const tile = this._tileToUpdateHeights[i]
            if (
              !tile ||
              tile._lastSelectionResult !== 2 ||
              !tile.data?.mesh ||
              !tile.customData ||
              tile.customData.size === 0
            ) {
              continue
            }
            const terrainData = tile.data.terrainData
            if (terrainData && typeof terrainData.wasCreatedByUpsampling === 'function' && terrainData.wasCreatedByUpsampling()) {
              continue
            }
            for (const data of tile.customData) {
              if (data && typeof data.level === 'number' && data.level > tile.level) {
                data.level = tile.level - 1
              }
            }
          }
        }
        return origEndFrame.call(this, frameState)
      }
      surfaceProto.__fungisLodSyncPatched = true
    }
    return true
  }

  const getExactKey = (cartographic) => {
    if (!cartographic) return null
    return `${Math.round(cartographic.longitude * 1e8)},${Math.round(cartographic.latitude * 1e8)}`
  }
  const MAX_EXACT_CACHE_ENTRIES = 1000

  const applyPatchToTile = (tile) => {
    if (!tile) return false
    const proto = Object.getPrototypeOf(tile)
    if (!proto) return false

    if (!proto.__fungisClampCachePatched) {
      if (typeof proto.getPositionCacheEntry === 'function') {
        proto.getPositionCacheEntry = function (cartographic) {
          const cache = this.__fungisPosCache
          if (!cache || cache.size === 0) return undefined
          const key = getExactKey(cartographic)
          if (!key) return undefined
          const cached = cache.get(key)
          if (!cached) return undefined
          return typeof Cesium.Cartesian3?.clone === 'function'
            ? Cesium.Cartesian3.clone(cached)
            : cached
        }
      }
      if (typeof proto.setPositionCacheEntry === 'function') {
        proto.setPositionCacheEntry = function (cartographic, maxError, value) {
          const key = getExactKey(cartographic)
          if (!key || !value) return
          let cache = this.__fungisPosCache
          if (!cache) {
            cache = new Map()
            this.__fungisPosCache = cache
          } else if (cache.has(key)) {
            cache.delete(key)
          } else if (cache.size >= MAX_EXACT_CACHE_ENTRIES) {
            const firstKey = cache.keys().next().value
            cache.delete(firstKey)
          }
          const cloned =
            typeof Cesium.Cartesian3?.clone === 'function'
              ? Cesium.Cartesian3.clone(value)
              : value
          cache.set(key, cloned)
        }
      }
      const origClear = typeof proto.clearPositionCache === 'function'
        ? proto.clearPositionCache
        : null
      proto.clearPositionCache = function () {
        if (this.__fungisPosCache && this.__fungisPosCache.size > 0) {
          this.__fungisPosCache.clear()
        }
        if (origClear) {
          origClear.call(this)
        }
      }
      proto.__fungisClampCachePatched = true
    }

    // 清理可能已经写入的脏缓存
    const clearSubtree = (node) => {
      if (!node) return
      if (typeof node.clearPositionCache === 'function') {
        node.clearPositionCache()
      } else if (node.__fungisPosCache && node.__fungisPosCache.size > 0) {
        node.__fungisPosCache.clear()
      }
      if (node._southwestChild) clearSubtree(node._southwestChild)
      if (node._southeastChild) clearSubtree(node._southeastChild)
      if (node._northwestChild) clearSubtree(node._northwestChild)
      if (node._northeastChild) clearSubtree(node._northeastChild)
    }
    const roots = viewer.scene?.globe?._surface?._levelZeroTiles
    if (Array.isArray(roots)) {
      roots.forEach(clearSubtree)
    }
    return true
  }

  const tryApply = () => {
    applyPatchToSurface()
    const roots = viewer.scene?.globe?._surface?._levelZeroTiles
    if (Array.isArray(roots) && roots.length > 0) {
      return applyPatchToTile(roots[0])
    }
    return false
  }

  if (tryApply()) return

  if (viewer.scene?.preRender && !viewer.__fungisClampPatchPending) {
    viewer.__fungisClampPatchPending = true
    const removeListener = viewer.scene.preRender.addEventListener(() => {
      if (viewer.isDestroyed?.()) {
        removeListener()
        return
      }
      if (tryApply()) {
        viewer.__fungisClampPatchPending = false
        removeListener()
      }
    })
  }
}
