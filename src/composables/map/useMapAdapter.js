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
 * - 当前只注册天地图（3.2-B 空间索引三页）；Leaflet 适配等 3.2-C 接
 *   AStar3DRoute / RoadRouteCalc 时再补，避免提交未被跑过的代码路径。
 *
 * 跨引擎限制：天地图 T.Map 与 Leaflet L.map 各自独占容器与图层栈，无法互换；
 * 「共享实例」只在同引擎内成立（QIX/SBN/GiST ↔ 水系溯源 共用一份天地图实例）。
 */

const hosts = new Map()
const sharedStates = new Map()

const PARK_ID = 'map-adapter-park'
const HOST_CLASS = 'map-adapter-host'

const ENGINE_IMPLS = {
  tdt: {
    create(hostEl, initialView) {
      const map = new window.T.Map(hostEl)
      if (initialView && Array.isArray(initialView.center)) {
        map.centerAndZoom(
          new window.T.LngLat(initialView.center[0], initialView.center[1]),
          initialView.zoom
        )
      }
      return map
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
 * @param {'tdt'} options.engine   引擎标识
 * @param {Number} options.idleMs  引用归零后延迟销毁时间（0 = 立即销毁）
 */
export function useMapAdapter({ engine = 'tdt', idleMs = 0 } = {}) {
  const impl = ENGINE_IMPLS[engine]
  if (!impl) throw new Error(`[useMapAdapter] 未注册的地图引擎: ${engine}`)

  const host = ensureHost(engine)
  let scope = null

  const attach = (slot) => {
    const el = resolveEl(slot)
    if (el && host.hostEl.parentElement !== el) el.appendChild(host.hostEl)
  }

  const detach = () => {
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
  const acquire = (slot, { initialView } = {}) => {
    if (host.timer) {
      clearTimeout(host.timer)
      host.timer = null
    }

    host.refs += 1
    const reused = !!host.map

    // 先入 DOM 再创建：T.Map 初始化会直接量容器尺寸
    attach(slot)
    if (!host.map) host.map = impl.create(host.hostEl, initialView)
    else resize()

    return { map: host.map, reused }
  }

  const release = () => {
    if (host.refs > 0) host.refs -= 1
    if (scope) {
      scope.dispose()
      scope = null
    }
    if (host.refs > 0) return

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
    const entries = []
    let visible = true

    const add = (entry) => impl.add(host.map, entry.obj, entry.kind)
    const remove = (entry) => impl.remove(host.map, entry.obj, entry.kind)

    scope = {
      track(obj, kind = 'overlay') {
        if (!obj) return obj
        const entry = { obj, kind }
        entries.push(entry)
        // 失活页在后台新画的叠置物直接摘掉，等 show() 再装回
        if (!visible) remove(entry)
        return obj
      },
      forget(obj) {
        const idx = entries.findIndex((e) => e.obj === obj)
        if (idx > -1) entries.splice(idx, 1)
      },
      show() {
        visible = true
        if (!host.map) return
        entries.forEach(add)
      },
      hide() {
        visible = false
        if (!host.map) return
        entries.forEach(remove)
      },
      isVisible: () => visible,
      size: () => entries.length,
      dispose() {
        // 卸载时先把本页叠置物从地图上摘干净，避免共享实例里残留
        if (host.map) entries.forEach(remove)
        entries.length = 0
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