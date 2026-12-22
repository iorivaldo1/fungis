import { ref } from 'vue'

/**
 * 地图实例适配器（第三阶段 3.2）
 *
 * 页面不再各自 new map：同一引擎在整个 SPA 会话内只保留一份实例，
 * 由本模块持有「宿主 div」，页面上的 #mapDiv / #map 退化成 slot。
 * 切 tab 只把宿主换挂进当前 slot 并 resize，相机、瓦片缓存都还在。
 *
 * 边界：
 * - 只负责「实例 + 容器 + 叠置物作用域」，不碰各页面的图层内容与步进状态机；
 * - 引擎差异收在 ENGINE_IMPLS，页面只面向 acquire / attach / detach / release；
 * - 天地图（tdt）：叠置物由页面显式 track/forget，整组 add/remove；
 * - Leaflet（leaflet）：用 scope.wrap(map) 代理 addLayer/removeLayer/hasLayer/on/off，
 *   页面代码不改写法，图层自动落进本页的 L.layerGroup，事件只在本页激活时生效。
 *   Leaflet 由页面注入 deps.L，避免把 leaflet 静态打进天地图页面的 chunk。
 * - 百度（baidu）：BMap 由页面注入 deps.BMap（脚本异步加载，不能静态引入）；
 *   scope.wrap(map) 额外代理 addOverlay / addTileLayer，覆盖标记点与自定义切片图层。
 *
 * 跨引擎限制：天地图 T.Map / Leaflet L.map / 百度 BMap.Map 各自独占容器与图层栈，
 * 无法互换；「共享实例」只在同引擎内成立（A* ↔ pgRouting 共用一份 Leaflet 实例，
 * QIX/SBN/GiST ↔ 水系溯源 共用一份天地图实例，百度坐标两模式共用一份 BMap 实例）。
 */

const hosts = new Map()
const sharedStates = new Map()
// BMap 的 Point 只能从全局命名空间取，create 时记一份供 applyView 复用
let baiduApi = null

const PARK_ID = 'map-adapter-park'
const HOST_CLASS = 'map-adapter-host'

const ENGINE_IMPLS = {
  tdt: {
    create(hostEl) {
      return new window.T.Map(hostEl)
    },
    applyView(map, initialView) {
      if (!map || !initialView || !Array.isArray(initialView.center)) return
      map.centerAndZoom(
        new window.T.LngLat(initialView.center[0], initialView.center[1]),
        initialView.zoom
      )
    },
    resize(map) {
      if (map && typeof map.checkResize === 'function') map.checkResize()
    },
    add(map, obj, kind) {
      // addOverLay 只是 addLayer 的别名，图层和叠置物走同一入口
      if (kind === 'layer') map.addLayer(obj)
      else map.addOverLay(obj)
    },
    remove(map, obj, kind) {
      if (kind === 'layer') map.removeLayer(obj)
      else map.removeOverLay(obj)
    },
    destroy(map) {
      try {
        if (typeof map.clearOverLays === 'function') map.clearOverLays()
      } catch (e) {
        // 卸载阶段吞掉，避免脏状态阻塞路由切换
      }
    }
  },

  leaflet: {
    create(hostEl, { options, deps } = {}) {
      const L = deps && deps.L
      if (!L) throw new Error('[useMapAdapter] leaflet 引擎需要 useMapAdapter({ deps: { L } })')
      return L.map(hostEl, {
        zoomControl: true,
        attributionControl: false,
        preferCanvas: false,
        ...(options || {})
      })
    },
    applyView(map, initialView) {
      if (!map || !initialView || !Array.isArray(initialView.center)) return
      // Leaflet 的 center 是 [lat, lng]，与天地图 [lng, lat] 相反
      map.setView(initialView.center, initialView.zoom, { animate: false })
    },
    resize(map) {
      if (map && typeof map.invalidateSize === 'function') map.invalidateSize({ animate: false })
    },
    add(map, obj) {
      map.addLayer(obj)
    },
    remove(map, obj) {
      map.removeLayer(obj)
    },
    destroy(map) {
      try {
        map.remove()
      } catch (e) {
        // 卸载阶段吞掉，避免脏状态阻塞路由切换
      }
    },
    /** Leaflet 的图层作用域：一个页面一份 L.layerGroup + 一层代理壳 */
    createScope(host, deps) {
      const L = deps && deps.L
      if (!L) throw new Error('[useMapAdapter] leaflet 作用域需要 deps.L')

      const group = L.layerGroup()
      const wrappers = new Map()
      let visible = true
      let savedView = null
      let facade = null

      const key = (type, fn) => `${type}::${fn && fn.toString()}`

      const wrap = (rawMap) => {
        if (visible && rawMap && !rawMap.hasLayer(group)) {
          rawMap.addLayer(group)
        }
        facade = new Proxy(rawMap, {
          get(target, prop) {
            if (prop === 'addLayer') {
              return (layer) => { if (layer) group.addLayer(layer); return facade }
            }
            if (prop === 'removeLayer') {
              return (layer) => { if (layer) group.removeLayer(layer); return facade }
            }
            if (prop === 'hasLayer') return (layer) => group.hasLayer(layer)
            if (prop === 'eachLayer') {
              return (fn, ctx) => { group.eachLayer(fn, ctx); return facade }
            }
            // 共享实例下不能真的 remove 地图，卸载交给 adapter.release()
            if (prop === 'remove') return () => facade
            if (prop === 'on' || prop === 'addEventListener') {
              return (type, fn, ctx) => {
                const wrapped = (...args) => { if (visible) fn.apply(ctx, args) }
                wrappers.set(key(type, fn), { type, wrapped, ctx })
                target.on(type, wrapped, ctx)
                return facade
              }
            }
            if (prop === 'off' || prop === 'removeEventListener') {
              return (type, fn, ctx) => {
                const k = key(type, fn)
                const rec = wrappers.get(k)
                target.off(type, rec ? rec.wrapped : fn, ctx)
                wrappers.delete(k)
                return facade
              }
            }
            const value = target[prop]
            return typeof value === 'function' ? value.bind(target) : value
          },
          set(target, prop, value) {
            target[prop] = value
            return true
          }
        })
        return facade
      }

      const scope = {
        wrap,
        track(obj) {
          group.addLayer(obj)
          return obj
        },
        forget(obj) {
          group.removeLayer(obj)
        },
        show() {
          visible = true
          if (!host.map) return
          if (!host.map.hasLayer(group)) host.map.addLayer(group)
          if (savedView) {
            host.map.setView(savedView.center, savedView.zoom, { animate: false })
            savedView = null
          }
        },
        hide() {
          visible = false
          if (!host.map) return
          savedView = { center: host.map.getCenter(), zoom: host.map.getZoom() }
          if (host.map.hasLayer(group)) host.map.removeLayer(group)
        },
        isVisible: () => visible,
        size: () => Object.keys(group._layers || {}).length,
        dispose() {
          visible = false
          if (host.map) {
            if (host.map.hasLayer(group)) host.map.removeLayer(group)
            wrappers.forEach((rec) => {
              host.map.off(rec.type, rec.wrapped, rec.ctx)
            })
          }
          group.clearLayers()
          wrappers.clear()
          host.scopes.delete(scope)
        }
      }

      return scope
    }
  },

  baidu: {
    create(hostEl, { deps } = {}) {
      const BMap = deps && deps.BMap
      if (!BMap) throw new Error('[useMapAdapter] baidu 引擎需要 useMapAdapter({ deps: { BMap } })')
      baiduApi = BMap
      return new BMap.Map(hostEl)
    },
    applyView(map, initialView) {
      if (!map || !baiduApi || !initialView || !Array.isArray(initialView.center)) return
      // 与天地图同口径：[lng, lat]
      map.centerAndZoom(
        new baiduApi.Point(initialView.center[0], initialView.center[1]),
        initialView.zoom
      )
    },
    resize(map) {
      // BMap 自己监听 window resize；宿主换挂时容器尺寸不变，重设一次中心触发内部重排即可
      if (!map || typeof map.getCenter !== 'function') return
      const center = map.getCenter()
      if (center) map.setCenter(center)
    },
    add(map, obj, kind) {
      // 自定义切片图层走 addTileLayer，标记点/圆/文字标注走 addOverlay
      if (kind === 'layer') map.addTileLayer(obj)
      else map.addOverlay(obj)
    },
    remove(map, obj, kind) {
      if (kind === 'layer') map.removeTileLayer(obj)
      else map.removeOverlay(obj)
    },
    destroy(map) {
      try {
        map.clearOverlays()
      } catch (e) {
        // 卸载阶段吞掉，避免脏状态阻塞路由切换
      }
    }
  }
}

const getParkEl = () => {
  let park = document.getElementById(PARK_ID)
  if (!park) {
    park = document.createElement('div')
    park.id = PARK_ID
    Object.assign(park.style, {
      position: 'fixed',
      left: '-100000px',
      top: '0',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
      pointerEvents: 'none'
    })
    document.body.appendChild(park)
  }
  return park
}

const ensureHost = (engine) => {
  let host = hosts.get(engine)
  if (host) return host

  const hostEl = document.createElement('div')
  hostEl.className = HOST_CLASS
  hostEl.dataset.mapAdapter = engine
  Object.assign(hostEl.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    width: '100%',
    height: '100%'
  })

  host = { engine, hostEl, map: null, refs: 0, scopes: new Set(), timer: null }
  hosts.set(engine, host)
  return host
}

const resolveEl = (slot) => {
  if (!slot) return null
  return typeof slot === 'string' ? document.getElementById(slot) : slot
}

/**
 * @param {Object} options
 * @param {'tdt'|'leaflet'|'baidu'} options.engine   引擎标识
 * @param {Number} options.idleMs  引用归零后延迟销毁时间（0 = 立即销毁）
 * @param {Boolean} options.persist 引用归零后不销毁（会话级单实例，供跨路由复用）
 * @param {Object} options.deps    引擎依赖（leaflet 需要 { L }，由页面注入，避免静态打包）
 */
export function useMapAdapter({ engine = 'tdt', idleMs = 0, persist = false, deps = null } = {}) {
  const impl = ENGINE_IMPLS[engine]
  if (!impl) throw new Error(`[useMapAdapter] 未注册的地图引擎: ${engine}`)

  const host = ensureHost(engine)
  let scope = null

  const attach = (slot) => {
    const el = resolveEl(slot)
    if (!el) return
    // 宿主 div 不在模板里，页面 scoped 样式靠 data-v-* 命中，这里把这组属性抄过来
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('data-v-')) host.hostEl.setAttribute(attr.name, attr.value)
    }
    if (host.hostEl.parentElement !== el) el.appendChild(host.hostEl)
  }

  const detach = (slot) => {
    // 只在宿主还挂在本页 slot 里时才回收，避免切换时序把新页的宿主抢走
    const el = slot ? resolveEl(slot) : null
    if (el && host.hostEl.parentElement !== el) return
    const park = getParkEl()
    if (host.hostEl.parentElement !== park) park.appendChild(host.hostEl)
  }

  const resize = () => impl.resize(host.map)

  const destroyHost = () => {
    if (host.timer) {
      clearTimeout(host.timer)
      host.timer = null
    }
    if (host.map) {
      impl.destroy(host.map)
      host.map = null
    }
    host.hostEl.remove()
    hosts.delete(host.engine)
  }

  /**
   * 取当前引擎的地图实例：首次创建并挂到 slot，之后复用同一实例。
   * @returns {{ map: any, reused: boolean }}
   */
  const acquire = (slot, { initialView, options } = {}) => {
    if (host.timer) {
      clearTimeout(host.timer)
      host.timer = null
    }

    host.refs += 1
    const reused = !!host.map

    // 先入 DOM 再创建：两个引擎都要量容器尺寸
    attach(slot)
    if (!host.map) {
      host.map = impl.create(host.hostEl, { initialView, options, deps })
      if (typeof impl.applyView === 'function') impl.applyView(host.map, initialView)
    } else {
      resize()
      // 复用时把相机交还给本页的初始视野（每页各自记住自己的位置由 scope 负责）
      if (typeof impl.applyView === 'function') impl.applyView(host.map, initialView)
    }

    return { map: host.map, reused }
  }

  const release = () => {
    if (host.refs > 0) host.refs -= 1
    if (scope) {
      scope.dispose()
      scope = null
    }
    if (host.refs > 0) return

    if (persist) {
      // 会话级单实例：只摘引用，实例泊在隐藏容器里等下一个路由复用
      if (host.timer) {
        clearTimeout(host.timer)
        host.timer = null
      }
      return
    }

    if (idleMs > 0) {
      host.timer = setTimeout(destroyHost, idleMs)
    } else {
      destroyHost()
    }
  }

  /**
   * 叠置物作用域：每个页面实例一份，切 tab 时整组摘除/装回地图，
   * 避免 A 页的包围盒、折线、查询点标记串到 B 页。
   */
  const createScope = () => {
    if (typeof impl.createScope === 'function') {
      scope = impl.createScope(host, deps)
      host.scopes.add(scope)
      return scope
    }

    const entries = []
    const wrappers = new Map()
    let visible = true
    // 只有调用过 wrap() 的页面（水系页 / 未来的旧脚本）才记相机，空间索引三页保持原有共享相机行为
    let viewTracking = false
    let savedView = null
    let facade = null

    const add = (entry) => impl.add(host.map, entry.obj, entry.kind)
    const remove = (entry) => impl.remove(host.map, entry.obj, entry.kind)
    const keyOf = (type, fn) => `${type}::${fn && fn.toString()}`
    // 天地图的 addOverLay / Leaflet 的 addLayer / BMap 的 addOverlay + addTileLayer 收敛到同一套代理
    const ADD_KINDS = { addOverLay: 'overlay', addOverlay: 'overlay', addLayer: 'layer', addTileLayer: 'layer' }
    const REMOVE_KINDS = { removeOverLay: 'overlay', removeOverlay: 'overlay', removeLayer: 'layer', removeTileLayer: 'layer' }

    const track = (obj, kind = 'overlay') => {
      if (!obj) return obj
      const entry = { obj, kind }
      entries.push(entry)
      // 失活页在后台新画的叠置物直接摘掉，等 show() 再装回
      if (!visible) remove(entry)
      return obj
    }

    const forget = (obj) => {
      const idx = entries.findIndex((e) => e.obj === obj)
      if (idx > -1) entries.splice(idx, 1)
    }

    /**
     * 天地图版代理壳：给旧脚本（public/js/*.js）用的兼容层。
     * 叠置物进本页作用域，清屏只清本页，事件只在本页激活时生效。
     */
    const wrap = (rawMap) => {
      viewTracking = true
      facade = new Proxy(rawMap, {
        get(target, prop) {
          if (ADD_KINDS[prop]) {
            const kind = ADD_KINDS[prop]
            return (obj) => {
              track(obj, kind)
              // 代理壳代管装卸：可见时立即落图，失活时 track 已将其摘掉
              if (visible && host.map && obj) impl.add(host.map, obj, kind)
              return facade
            }
          }
          if (REMOVE_KINDS[prop]) {
            const kind = REMOVE_KINDS[prop]
            return (obj) => {
              const idx = entries.findIndex((e) => e.obj === obj)
              if (idx > -1) {
                const [entry] = entries.splice(idx, 1)
                if (host.map) remove(entry)
              } else if (host.map) {
                impl.remove(host.map, obj, kind)
              }
              return facade
            }
          }
          if (prop === 'hasLayer') return (obj) => entries.some((e) => e.obj === obj)
          // 共享实例下清屏只能清本页的，否则会把别的页的图层一起扫掉
          if (prop === 'clearOverLays' || prop === 'clearOverlays' || prop === 'clearLayers') {
            return () => {
              if (host.map) entries.forEach(remove)
              entries.length = 0
              return facade
            }
          }
          if (prop === 'addEventListener') {
            return (type, fn) => {
              const wrapped = (...args) => { if (visible) fn.apply(null, args) }
              wrappers.set(keyOf(type, fn), { type, fn, wrapped })
              target.addEventListener(type, wrapped)
              return facade
            }
          }
          if (prop === 'removeEventListener') {
            return (type, fn) => {
              const k = keyOf(type, fn)
              const rec = wrappers.get(k)
              target.removeEventListener(type, rec ? rec.wrapped : fn)
              wrappers.delete(k)
              return facade
            }
          }
          const value = target[prop]
          return typeof value === 'function' ? value.bind(target) : value
        },
        set(target, prop, value) {
          target[prop] = value
          return true
        }
      })
      return facade
    }

    scope = {
      wrap,
      track,
      forget,
      show() {
        visible = true
        if (!host.map) return
        entries.forEach(add)
        if (viewTracking && savedView) {
          impl.applyView(host.map, savedView)
          savedView = null
        }
      },
      hide() {
        visible = false
        if (!host.map) return
        entries.forEach(remove)
        if (viewTracking) {
          const center = host.map.getCenter()
          savedView = { center: [center.getLng(), center.getLat()], zoom: host.map.getZoom() }
        }
      },
      isVisible: () => visible,
      size: () => entries.length,
      dispose() {
        // 卸载时先把本页叠置物与事件从地图上摘干净，避免共享实例里残留
        if (host.map) {
          entries.forEach(remove)
          wrappers.forEach((rec) => host.map.removeEventListener(rec.type, rec.wrapped))
        }
        entries.length = 0
        wrappers.clear()
        host.scopes.delete(scope)
      }
    }

    host.scopes.add(scope)
    return scope
  }

  return {
    engine,
    acquire,
    release,
    attach,
    detach,
    resize,
    createScope,
    getMap: () => host.map,
    getHostEl: () => host.hostEl,
    getRefs: () => host.refs,
    isReady: () => !!host.map
  }
}

/**
 * 跨页面共享的轻量状态（如三套索引共用的查询点）。
 * 只放跨页需要一致的输入侧数据，队列/日志等引擎私有状态仍留在各页面。
 */
export function useSharedMapState(key, initial = {}) {
  let state = sharedStates.get(key)
  if (!state) {
    state = {}
    Object.entries(initial).forEach(([k, v]) => {
      state[k] = ref(v)
    })
    sharedStates.set(key, state)
  }
  return state
}

/** 调试/回归用：当前各引擎实例与引用计数快照 */
export function getMapAdapterSnapshot() {
  return Array.from(hosts.values()).map((host) => ({
    engine: host.engine,
    refs: host.refs,
    ready: !!host.map,
    scopes: host.scopes.size,
    mounted: !!host.hostEl.parentElement
  }))
}