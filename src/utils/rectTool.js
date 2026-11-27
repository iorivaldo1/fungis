/**
 * 矩形框选工具的最小实现（第三阶段 3.2-F）
 *
 * 背景：public/tianditu.api.js 是本地定制的天地图 API 4.0，里面**没有** T.RectangleTool
 * （只有 T.Rectangle 这个形状类）。官方的控件工具都在远端 components 包里按需加载
 * （api.tianditu.gov.cn/api?v=4.0&name=components），能不能拿到取决于网络与 localStorage 缓存，
 * 页面启动时不可靠。原 terrainData.vue 直接 `new window.T.RectangleTool(...)` 会同步抛错，
 * 于是 recTool 一直为 null，「T」按钮点了没反应、3D 地形完全无法生成。
 *
 * 这里用地图自身的鼠标事件 + T.Polygon 复刻原生工具对外的最小契约：
 *   open()                         进入框选（鼠标变十字、按住拖动画矩形）
 *   clear()                        退出框选并移除本工具画出的矩形
 *   addEventListener('draw', fn)   一次框选完成时触发，回调参数 { currentBounds: T.LngLatBounds }
 *   removeEventListener('draw', fn)
 *   destroy()                      解绑鼠标事件（页面卸载时调用）
 * 与 utilsTianditu.getBbox(recTool) 的用法完全对齐，改调用方即可替换原生工具。
 *
 * 遗留缺陷修复：TianDiTu/DownloadWMTS.vue 的框选下载同样直接 `new window.T.RectangleTool(...)`，
 * 根因一致（recTool 恒为 null，框选下载整条链路不可达）。两个页面都要用，遂从
 * views/lab-3d/terrain/ 上移到 utils/ 作为共用工具。
 */
export const createRectTool = (map, options = {}) => {
    const strokeStyle = {
        color: options.color || 'green',
        weight: options.weight ?? 2,
        opacity: options.opacity ?? 0.9,
        fillColor: options.fillColor || 'green',
        fillOpacity: options.fillOpacity ?? 0.08
    }

    const listeners = { draw: [] }
    let enabled = false
    let dragging = false
    let startLngLat = null
    let preview = null
    let drawn = null

    const emit = (type, payload) => {
        ;(listeners[type] || []).slice().forEach(fn => fn(payload))
    }

    const removeOverlay = (overlay) => {
        if (!overlay) return
        try {
            map.removeOverLay(overlay)
        } catch (e) {
            // 覆盖物可能已被 clearOverLays 之类的地方移除，忽略即可
        }
    }

    const removePreview = () => {
        removeOverlay(preview)
        preview = null
    }

    const toBounds = (a, b) => new window.T.LngLatBounds(
        new window.T.LngLat(Math.min(a.lng, b.lng), Math.min(a.lat, b.lat)),
        new window.T.LngLat(Math.max(a.lng, b.lng), Math.max(a.lat, b.lat))
    )

    const toPoints = (bounds) => {
        const sw = bounds.getSouthWest()
        const ne = bounds.getNorthEast()
        return [
            new window.T.LngLat(sw.lng, sw.lat),
            new window.T.LngLat(sw.lng, ne.lat),
            new window.T.LngLat(ne.lng, ne.lat),
            new window.T.LngLat(ne.lng, sw.lat)
        ]
    }

    const setCursor = (cursor) => {
        const container = map.getContainer && map.getContainer()
        if (container) container.style.cursor = cursor
    }

    const onMouseDown = (e) => {
        if (!enabled || !e || !e.lnglat) return
        dragging = true
        startLngLat = e.lnglat
        removePreview()
        removeOverlay(drawn)
        drawn = null
        // 拖拽画框期间锁住地图平移，否则鼠标一动底图就跟着跑
        map.disableDrag()
        if (e.originalEvent && e.originalEvent.preventDefault) e.originalEvent.preventDefault()
    }

    const onMouseMove = (e) => {
        if (!dragging || !e || !e.lnglat) return
        const bounds = toBounds(startLngLat, e.lnglat)
        const points = toPoints(bounds)
        if (preview && preview.setLngLats) {
            preview.setLngLats(points)
            return
        }
        removePreview()
        preview = new window.T.Polygon(points, strokeStyle)
        map.addOverLay(preview)
    }

    const onMouseUp = (e) => {
        if (!dragging) return
        dragging = false
        map.enableDrag()

        const end = (e && e.lnglat) || startLngLat
        if (!startLngLat || !end) {
            removePreview()
            return
        }

        // 单击（几乎没有位移）不算一次框选，保持可继续拖拽
        if (startLngLat.lng === end.lng && startLngLat.lat === end.lat) {
            removePreview()
            return
        }

        const bounds = toBounds(startLngLat, end)
        removePreview()
        drawn = new window.T.Polygon(toPoints(bounds), strokeStyle)
        map.addOverLay(drawn)

        // 原生工具画完一次就收手，这里保持一致：交给调用方决定何时再次 open()
        enabled = false
        setCursor('')
        emit('draw', { currentBounds: bounds })
    }

    // 鼠标在地图容器外抬起时地图收不到 mouseup，这里补一层兜底，
    // 否则 disableDrag() 之后地图会一直拖不动。
    const onDocumentMouseUp = () => {
        if (!dragging) return
        dragging = false
        startLngLat = null
        removePreview()
        map.enableDrag()
        setCursor(enabled ? 'crosshair' : '')
    }

    map.addEventListener('mousedown', onMouseDown)
    map.addEventListener('mousemove', onMouseMove)
    map.addEventListener('mouseup', onMouseUp)
    document.addEventListener('mouseup', onDocumentMouseUp)

    return {
        open() {
            enabled = true
            dragging = false
            startLngLat = null
            removePreview()
            setCursor('crosshair')
        },
        clear() {
            enabled = false
            dragging = false
            startLngLat = null
            removePreview()
            removeOverlay(drawn)
            drawn = null
            setCursor('')
        },
        addEventListener(type, fn) {
            if (!listeners[type]) listeners[type] = []
            listeners[type].push(fn)
        },
        removeEventListener(type, fn) {
            const arr = listeners[type]
            if (!arr) return
            // 不传回调时清空该类型全部监听，对齐原生工具 removeEventListener('draw') 的语义
            if (!fn) {
                arr.length = 0
                return
            }
            const idx = arr.indexOf(fn)
            if (idx !== -1) arr.splice(idx, 1)
        },
        destroy() {
            this.clear()
            map.removeEventListener('mousedown', onMouseDown)
            map.removeEventListener('mousemove', onMouseMove)
            map.removeEventListener('mouseup', onMouseUp)
            document.removeEventListener('mouseup', onDocumentMouseUp)
        }
    }
}