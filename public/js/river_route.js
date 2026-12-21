export class RiverRouteTool {
    constructor(map, options = {}) {
        this.map = map;
        this.routeOverlays = [];
        this.routeInfoPoints = {};
        this.isRouting = false;
        this.isPaused = false;
        this.isLoading = false;
        this.animFrameId = null;
        this.animZoomHandler = null;
        this.activeAbortController = null;
        this.lastQueryCoord = null;
        this.lastRouteCoords = null;
        this.animState = null;

        // 可配置的API地址和回调函数（不再强依赖原生 DOM ID）
        this.apiUrl = options.apiUrl || 'http://localhost:8085/get_geo_pg/geo/ya_river_route';
        this.wfsUrl = options.wfsUrl || this.apiUrl.replace(/\/get_geo_pg\/.*$/, '/geoserver/hydro/ows');
        if (this.wfsUrl === this.apiUrl) {
            this.wfsUrl = '/geoserver/hydro/ows';
        }
        this.panelSelector = options.panelSelector || null;
        this.bodySelector = options.bodySelector || null;
        this.onLoadingChange = typeof options.onLoadingChange === 'function' ? options.onLoadingChange : null;
        this.onRouteResult = typeof options.onRouteResult === 'function' ? options.onRouteResult : null;
        this.onError = typeof options.onError === 'function' ? options.onError : null;
        this.onClear = typeof options.onClear === 'function' ? options.onClear : null;
        this.onRoutingStateChange = typeof options.onRoutingStateChange === 'function' ? options.onRoutingStateChange : null;

        this._riverCache = new Map();
        this._boundPanelClick = null;
        this._boundPanelRoot = null;

        this.getRoute = this.getRoute.bind(this);
        this.initPanelEvents();
    }

    initPanelEvents() {
        if (!this.panelSelector) return;
        const panel = document.querySelector(this.panelSelector);
        if (!panel) return;
        this._boundPanelRoot = panel;
        this._boundPanelClick = (e) => {
            e.stopPropagation();
            if (e.target && e.target.classList.contains('route-locate-btn')) {
                const code = e.target.getAttribute('data-code');
                this.locatePoint(code);
            }
        };
        panel.addEventListener('click', this._boundPanelClick);
    }

    locatePoint(code) {
        const point = this.routeInfoPoints[code];
        if (!point || !this.map) return false;
        this.map.centerAndZoom(new window.T.LngLat(point.lng, point.lat), 18);
        return true;
    }

    fitCurrentRoute() {
        if (this.lastRouteCoords && this.lastRouteCoords.length > 0) {
            this.fitRouteToViewport(this.lastRouteCoords);
        }
    }

    setRouting(active, btnElement = null) {
        const next = Boolean(active);
        if (this.isRouting === next) return;
        this.isRouting = next;
        if (next) {
            if (btnElement) btnElement.innerText = '取消路线查询';
            if (!this.isPaused && this.map) {
                this.map.addEventListener('click', this.getRoute);
            }
        } else {
            if (btnElement) btnElement.innerText = '获取河流路线';
            if (this.map) {
                this.map.removeEventListener('click', this.getRoute);
            }
            this.cancelQuery();
        }
        this.onRoutingStateChange?.(this.isRouting);
    }

    toggleRouting(btnElement, activeText = '取消路线查询', inactiveText = '获取河流路线') {
        if (!this.isRouting) {
            this.isRouting = true;
            if (btnElement) btnElement.innerText = activeText;
            if (!this.isPaused && this.map) {
                this.map.addEventListener('click', this.getRoute);
            }
        } else {
            this.isRouting = false;
            if (btnElement) btnElement.innerText = inactiveText;
            if (this.map) {
                this.map.removeEventListener('click', this.getRoute);
            }
            this.cancelQuery();
            this.clearRouteOverlays();
        }
        this.onRoutingStateChange?.(this.isRouting);
    }

    cancelQuery() {
        if (this.activeAbortController) {
            this.activeAbortController.abort();
            this.activeAbortController = null;
        }
        if (this.isLoading) {
            this.isLoading = false;
            this.onLoadingChange?.(false);
        }
    }

    pause() {
        if (this.isPaused) return;
        this.isPaused = true;
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
        if (this.map && this.isRouting) {
            this.map.removeEventListener('click', this.getRoute);
        }
        if (this.map && this.animZoomHandler) {
            this.map.removeEventListener('zoomend', this.animZoomHandler);
        }
        this.cancelQuery();
    }

    resume() {
        if (!this.isPaused) return;
        this.isPaused = false;
        if (this.map && this.isRouting) {
            this.map.addEventListener('click', this.getRoute);
        }
        if (this.map && this.animZoomHandler) {
            this.map.addEventListener('zoomend', this.animZoomHandler);
        }
        if (this.animState && !this.animFrameId) {
            this.startFlowAnimation();
        }
    }

    dispose() {
        this.pause();
        this.isRouting = false;
        this.clearRouteOverlays();
        if (this._boundPanelRoot && this._boundPanelClick) {
            this._boundPanelRoot.removeEventListener('click', this._boundPanelClick);
            this._boundPanelRoot = null;
            this._boundPanelClick = null;
        }
    }

    clearRouteOverlays() {
        this.cancelQuery();
        if (this.animFrameId) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
        if (this.animZoomHandler && this.map) {
            this.map.removeEventListener('zoomend', this.animZoomHandler);
            this.animZoomHandler = null;
        }
        this.animState = null;
        this.lastRouteCoords = null;
        if (this.map) {
            this.routeOverlays.forEach(ov => {
                try {
                    this.map.removeOverLay(ov);
                } catch {
                    // ignore already removed overlays
                }
            });
        }
        this.routeOverlays = [];
        this.routeInfoPoints = {};

        if (this.bodySelector) {
            const body = document.querySelector(this.bodySelector);
            if (body) body.innerHTML = '';
        }
        if (this.panelSelector) {
            const panel = document.querySelector(this.panelSelector);
            if (panel) panel.style.display = 'none';
        }
        this.onClear?.();
    }

    styleLabel(label, bgColor, borderColor, textColor, extraStyles = {}) {
        this.map.addOverLay(label);
        let el = typeof label.getElement === 'function' ? label.getElement() : null;
        if (!el && label.Ow) el = label.Ow;
        if (!el && label._label) el = label._label;
        if (!el) {
            const pane = document.querySelector('.tdt-label-pane') || document.querySelector('.tdt-overlay-pane');
            if (pane) el = pane.lastElementChild;
        }
        if (el) {
            el.style.backgroundColor = bgColor;
            el.style.borderColor = borderColor;
            el.style.color = textColor;
            el.style.padding = '3px 7px';
            el.style.borderRadius = '6px';
            el.style.fontSize = '11px';
            el.style.whiteSpace = 'normal';
            el.style.border = '1px solid ' + borderColor;
            el.style.maxWidth = '240px';
            el.style.wordBreak = 'keep-all';
            el.style.boxShadow = '0 4px 12px rgba(0, 10, 9, 0.45)';
            Object.keys(extraStyles).forEach(key => {
                el.style[key] = extraStyles[key];
            });
        }
    }

    addRouteCodeLabel(code, coord, bgColor, borderColor, textColor) {
        const codeLabel = new window.T.Label({
            text: code,
            offset: new window.T.Point(6, -2),
            position: new window.T.LngLat(coord[0], coord[1])
        });
        this.styleLabel(codeLabel, bgColor, borderColor, textColor, {
            padding: '2px 6px',
            fontWeight: '700',
            fontSize: '11px',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            maxWidth: 'none'
        });
        this.routeOverlays.push(codeLabel);
    }

    renderRouteInfoPanel(items) {
        if (!this.bodySelector || !this.panelSelector) return;
        const body = document.querySelector(this.bodySelector);
        const panel = document.querySelector(this.panelSelector);
        if (!body || !panel) return;
        const escapeHtml = (str) => String(str || '').replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
        body.innerHTML = items.map(item => `
            <div class="route-info-row">
                <div class="route-info-code" style="background:${escapeHtml(item.bgColor)};border:1px solid ${escapeHtml(item.borderColor)};color:${escapeHtml(item.textColor)};">${escapeHtml(item.code)}</div>
                <div class="route-info-desc">${escapeHtml(item.desc)}</div>
                <button class="route-locate-btn" data-code="${escapeHtml(item.code)}">定位</button>
            </div>
        `).join('');
        panel.style.display = 'block';
    }

    calcLineLength(coords) {
        let len = 0;
        for (let i = 1; i < coords.length; i++) {
            const dx = coords[i][0] - coords[i - 1][0];
            const dy = coords[i][1] - coords[i - 1][1];
            len += Math.sqrt(dx * dx + dy * dy);
        }
        return len;
    }

    calcLineLengthKm(coords) {
        const R = 6371;
        let total = 0;
        for (let i = 1; i < coords.length; i++) {
            const lat1 = coords[i - 1][1] * Math.PI / 180;
            const lat2 = coords[i][1] * Math.PI / 180;
            const dLat = lat2 - lat1;
            const dLng = (coords[i][0] - coords[i - 1][0]) * Math.PI / 180;
            const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
            total += R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        }
        return total;
    }

    fitRouteToViewport(routeCoords) {
        if (!routeCoords || routeCoords.length === 0 || !this.map) return;
        let minLng = routeCoords[0][0];
        let maxLng = routeCoords[0][0];
        let minLat = routeCoords[0][1];
        let maxLat = routeCoords[0][1];
        routeCoords.forEach(coord => {
            minLng = Math.min(minLng, coord[0]);
            maxLng = Math.max(maxLng, coord[0]);
            minLat = Math.min(minLat, coord[1]);
            maxLat = Math.max(maxLat, coord[1]);
        });
        const lngPadding = Math.max((maxLng - minLng) * 0.14, 0.002);
        const latPadding = Math.max((maxLat - minLat) * 0.14, 0.002);
        const bounds = new window.T.LngLatBounds(
            new window.T.LngLat(minLng - lngPadding, minLat - latPadding),
            new window.T.LngLat(maxLng + lngPadding, maxLat + latPadding)
        );
        this.map.setViewport([bounds.getSouthWest(), bounds.getNorthEast()]);
    }

    extractFeatureCoords(geometry) {
        if (!geometry || !Array.isArray(geometry.coordinates)) return [];
        if (geometry.type === 'LineString') {
            return geometry.coordinates.filter(c => Array.isArray(c) && c.length >= 2);
        }
        if (geometry.type === 'MultiLineString') {
            const merged = [];
            geometry.coordinates.forEach(part => {
                if (!Array.isArray(part)) return;
                part.forEach(c => {
                    if (Array.isArray(c) && c.length >= 2) merged.push(c);
                });
            });
            return merged;
        }
        return [];
    }

    findNearestOnLine(coords, lng, lat) {
        let best = { distSq: Infinity, segIndex: 0, point: coords[0] };
        if (!coords || coords.length === 0) return best;
        if (coords.length === 1) {
            const dx = coords[0][0] - lng;
            const dy = coords[0][1] - lat;
            return { distSq: dx * dx + dy * dy, segIndex: 0, point: coords[0] };
        }
        for (let i = 0; i < coords.length - 1; i++) {
            const ax = coords[i][0], ay = coords[i][1];
            const bx = coords[i + 1][0], by = coords[i + 1][1];
            const abx = bx - ax, aby = by - ay;
            const abLenSq = abx * abx + aby * aby;
            let t = 0;
            if (abLenSq > 0) {
                t = ((lng - ax) * abx + (lat - ay) * aby) / abLenSq;
                t = Math.max(0, Math.min(1, t));
            }
            const px = ax + t * abx;
            const py = ay + t * aby;
            const dx = lng - px;
            const dy = lat - py;
            const dSq = dx * dx + dy * dy;
            if (dSq < best.distSq) {
                best = { distSq: dSq, segIndex: i, point: [px, py] };
            }
        }
        return best;
    }

    sliceDownstream(coords, segIndex, startPt) {
        const sliced = [startPt];
        for (let i = segIndex + 1; i < coords.length; i++) {
            const prev = sliced[sliced.length - 1];
            const cur = coords[i];
            if (Math.abs(cur[0] - prev[0]) > 1e-10 || Math.abs(cur[1] - prev[1]) > 1e-10) {
                sliced.push(cur);
            }
        }
        if (sliced.length < 2 && coords.length >= 2) {
            return coords.slice(-2);
        }
        return sliced;
    }

    async fetchRiverByIdViaWfs(rivId, signal) {
        const numId = Number(rivId);
        if (!Number.isFinite(numId) || numId <= 0) return null;
        if (this._riverCache.has(numId)) return this._riverCache.get(numId);

        const params = new URLSearchParams({
            service: 'WFS',
            version: '1.0.0',
            request: 'GetFeature',
            typeName: 'hydro:ya_river',
            outputFormat: 'application/json',
            CQL_FILTER: `rivId=${numId}`
        });
        const res = await fetch(`${this.wfsUrl}?${params.toString()}`, { signal });
        if (!res.ok) return null;
        const geojson = await res.json();
        const feat = Array.isArray(geojson?.features) && geojson.features.length > 0 ? geojson.features[0] : null;
        if (feat) this._riverCache.set(numId, feat);
        return feat;
    }

    async fetchRouteViaWfs(lng, lat, signal) {
        const searchRadii = [0.015, 0.06, 0.2];
        let candidates = [];

        for (const delta of searchRadii) {
            const params = new URLSearchParams({
                service: 'WFS',
                version: '1.0.0',
                request: 'GetFeature',
                typeName: 'hydro:ya_river',
                outputFormat: 'application/json',
                maxFeatures: '40',
                bbox: `${lng - delta},${lat - delta},${lng + delta},${lat + delta},EPSG:4326`
            });
            const res = await fetch(`${this.wfsUrl}?${params.toString()}`, { signal });
            if (!res.ok) {
                throw new Error(`WFS 水系查询失败: HTTP ${res.status}`);
            }
            const geojson = await res.json();
            if (Array.isArray(geojson?.features) && geojson.features.length > 0) {
                candidates = geojson.features;
                break;
            }
        }

        if (candidates.length === 0) {
            return { code: 404, data: null, msg: '点击位置附近未找到水系河段，请靠近蓝线河道重试' };
        }

        let nearestFeat = null;
        let nearestInfo = null;
        for (const feat of candidates) {
            const rivId = Number(feat?.properties?.rivId);
            if (Number.isFinite(rivId) && rivId > 0) {
                this._riverCache.set(rivId, feat);
            }
            const coords = this.extractFeatureCoords(feat.geometry);
            if (coords.length < 2) continue;
            const info = this.findNearestOnLine(coords, lng, lat);
            if (!nearestInfo || info.distSq < nearestInfo.distSq) {
                nearestInfo = info;
                nearestFeat = feat;
            }
        }

        if (!nearestFeat) {
            return { code: 404, data: null, msg: '点击位置附近未找到有效河段几何' };
        }

        const chainFeatures = [nearestFeat];
        const visited = new Set();
        const firstRivId = Number(nearestFeat?.properties?.rivId);
        if (Number.isFinite(firstRivId) && firstRivId > 0) visited.add(firstRivId);

        let curFeat = nearestFeat;
        for (let step = 0; step < 20; step++) {
            const nextFlowId = Number(curFeat?.properties?.flowId);
            if (!Number.isFinite(nextFlowId) || nextFlowId <= 0 || visited.has(nextFlowId)) {
                break;
            }
            visited.add(nextFlowId);
            const nextFeat = await this.fetchRiverByIdViaWfs(nextFlowId, signal);
            if (!nextFeat) break;
            chainFeatures.push(nextFeat);
            curFeat = nextFeat;
        }

        const data = [];
        let entryPoint = [lng, lat];

        for (let i = 0; i < chainFeatures.length; i++) {
            const feat = chainFeatures[i];
            let coords = this.extractFeatureCoords(feat.geometry);
            if (coords.length < 2) continue;

            if (i < chainFeatures.length - 1) {
                const nextCoords = this.extractFeatureCoords(chainFeatures[i + 1].geometry);
                if (nextCoords.length >= 2) {
                    const firstDist = this.findNearestOnLine(nextCoords, coords[0][0], coords[0][1]).distSq;
                    const lastDist = this.findNearestOnLine(nextCoords, coords[coords.length - 1][0], coords[coords.length - 1][1]).distSq;
                    if (firstDist < lastDist) {
                        coords = coords.slice().reverse();
                    }
                }
            }

            const snap = this.findNearestOnLine(coords, entryPoint[0], entryPoint[1]);
            const sliced = this.sliceDownstream(coords, snap.segIndex, snap.point);
            if (sliced.length >= 2) {
                const props = feat.properties || {};
                data.push({
                    name: props.name || `河段${i + 1}`,
                    flowRiv: props.flowRiv || '',
                    curLen: props.curLen || '',
                    geometry: JSON.stringify({
                        type: 'LineString',
                        coordinates: sliced
                    })
                });
                entryPoint = sliced[sliced.length - 1];
            }
        }

        return data.length > 0
            ? { code: 200, data, source: 'wfs' }
            : { code: 404, data: null, msg: '未找到可用的下游水系路径' };
    }

    startFlowAnimation() {
        if (!this.animState || this.isPaused) return;
        const { segDists, totalDist, routeCoords, animDot } = this.animState;
        const duration = 16000;
        let startTime = null;

        const animateRouteDot = (timestamp) => {
            if (this.isPaused || !this.animState) {
                this.animFrameId = null;
                return;
            }
            if (!startTime) startTime = timestamp;
            const progress = ((timestamp - startTime) % duration) / duration;
            const targetDist = progress * totalDist;

            let lo = 0;
            let hi = segDists.length - 1;
            while (lo < hi - 1) {
                const mid = (lo + hi) >> 1;
                if (segDists[mid] <= targetDist) lo = mid;
                else hi = mid;
            }

            const segLen = segDists[hi] - segDists[lo];
            const t = segLen > 0 ? (targetDist - segDists[lo]) / segLen : 0;
            const lng = routeCoords[lo][0] + t * (routeCoords[hi][0] - routeCoords[lo][0]);
            const lat = routeCoords[lo][1] + t * (routeCoords[hi][1] - routeCoords[lo][1]);

            try {
                animDot.setCenter(new window.T.LngLat(lng, lat));
            } catch {
                this.animFrameId = null;
                return;
            }
            this.animFrameId = requestAnimationFrame(animateRouteDot);
        };
        this.animFrameId = requestAnimationFrame(animateRouteDot);
    }

    queryAtCoord(lng, lat) {
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
        this.lastQueryCoord = { lng, lat };
        this.cancelQuery();

        const controller = new AbortController();
        this.activeAbortController = controller;
        this.isLoading = true;
        this.onLoadingChange?.(true);

        const _token = (() => {
            try {
                const raw = sessionStorage.getItem('fungis_user');
                if (!raw) return null;
                const d = JSON.parse(raw);
                return Date.now() > d.expireAt ? null : d.token;
            } catch {
                return null;
            }
        })();

        const fetchRouteData = async () => {
            if (_token) {
                const res = await fetch(`${this.apiUrl}?lng=${lng}&lat=${lat}`, {
                    headers: { Authorization: `Bearer ${_token}` },
                    signal: controller.signal
                });
                if (res.status === 401) {
                    return this.fetchRouteViaWfs(lng, lat, controller.signal);
                }
                const rawText = await res.text();
                let parsed = null;
                if (rawText && rawText.trim()) {
                    try {
                        parsed = JSON.parse(rawText);
                    } catch {
                        parsed = null;
                    }
                }
                if (!res.ok) {
                    const detail = (parsed && (parsed.msg || parsed.message)) || rawText.trim() || res.statusText || '请求失败';
                    throw new Error(`HTTP ${res.status}: ${detail}`);
                }
                if (!parsed) {
                    throw new Error('接口未返回有效的 JSON 数据');
                }
                return { ...parsed, source: 'postgis' };
            }
            return this.fetchRouteViaWfs(lng, lat, controller.signal);
        };

        fetchRouteData()
            .then(result => {
                if (controller.signal.aborted || this.isPaused) return;
                if (result.code === 200 && result.data) {
                    this.renderResultData(result.data, result.source || 'wfs', lng, lat);
                } else {
                    const msg = result?.msg || '点击位置附近未找到下游水系路径';
                    this.onError?.(msg, { lng, lat });
                }
            })
            .catch(err => {
                if (err?.name === 'AbortError' || controller.signal.aborted) return;
                console.error('水系溯源查询失败:', err);
                this.onError?.(err?.message || '水系路径查询失败，请稍后重试', { lng, lat });
            })
            .finally(() => {
                if (this.activeAbortController === controller) {
                    this.activeAbortController = null;
                    this.isLoading = false;
                    this.onLoadingChange?.(false);
                }
            });
    }

    retryLastQuery() {
        if (this.lastQueryCoord) {
            this.queryAtCoord(this.lastQueryCoord.lng, this.lastQueryCoord.lat);
        }
    }

    getRoute(e) {
        if (!e?.lnglat) return;
        this.queryAtCoord(e.lnglat.getLng(), e.lnglat.getLat());
    }

    renderResultData(rawData, source, clickLng, clickLat) {
        this.clearRouteOverlays();

        const rivers = [];
        rawData.forEach((item, idx) => {
            const name = item.name || ('河段' + (idx + 1));
            const flowRiv = item.flowRiv || '';
            const curLen = item.curLen || '';
            let lines = [];
            if (item.geometry) {
                const geo = JSON.parse(item.geometry);
                if (geo.type === 'MultiLineString') {
                    lines = geo.coordinates;
                } else if (geo.type === 'LineString') {
                    lines = [geo.coordinates];
                }
            }
            rivers.push({ name, flowRiv, curLen, lines });
        });

        const allLines = [];
        let totalLength = 0;
        let totalLengthKm = 0;

        rivers.forEach(river => {
            river.lines.forEach(line => {
                const points = line.map(coord => new window.T.LngLat(coord[0], coord[1]));
                const polyline = new window.T.Polyline(points, {
                    color: '#34d399',
                    weight: 5,
                    opacity: 0.95
                });
                this.map.addOverLay(polyline);
                this.routeOverlays.push(polyline);
                allLines.push(line);
                totalLength += this.calcLineLength(line);
                totalLengthKm += this.calcLineLengthKm(line);
            });
        });

        if (allLines.length === 0 || totalLength === 0) {
            this.onError?.('返回的水系几何为空，请更换河段重试', { lng: clickLng, lat: clickLat });
            return;
        }

        let cumLength = 0;
        const routeInfoItems = [];
        let routeCodeIndex = 1;
        const routePointCircles = [];

        const startCoord = allLines[0][0];
        routePointCircles.push({ coord: startCoord, color: '#10b981', fillColor: '#052e22' });
        const startCode = 'R' + routeCodeIndex++;
        this.routeInfoPoints[startCode] = { lng: startCoord[0], lat: startCoord[1] };
        this.addRouteCodeLabel(startCode, startCoord, 'rgba(6, 44, 34, 0.94)', '#10b981', '#a7f3d0');
        routeInfoItems.push({
            code: startCode,
            kind: 'start',
            label: '起点',
            riverName: rivers[0].name,
            detail: `起点 · ${rivers[0].name}`,
            desc: `起点 ${rivers[0].name}`,
            pct: '0.0',
            bgColor: 'rgba(16, 185, 129, 0.16)',
            borderColor: 'rgba(16, 185, 129, 0.48)',
            textColor: '#6ee7b7'
        });

        for (let i = 1; i < rivers.length; i++) {
            const prevRiver = rivers[i - 1];
            const curRiver = rivers[i];
            const prevLastLine = prevRiver.lines[prevRiver.lines.length - 1];
            cumLength += this.calcLineLength(prevLastLine);
            const juncCoord = prevLastLine[prevLastLine.length - 1];
            routePointCircles.push({ coord: juncCoord, color: '#f59e0b', fillColor: '#3a2705' });
            const pct = ((cumLength / totalLength) * 100).toFixed(1);
            const juncCode = 'R' + routeCodeIndex++;
            this.routeInfoPoints[juncCode] = { lng: juncCoord[0], lat: juncCoord[1] };
            this.addRouteCodeLabel(juncCode, juncCoord, 'rgba(42, 28, 6, 0.94)', '#f59e0b', '#fde68a');
            routeInfoItems.push({
                code: juncCode,
                kind: 'junction',
                label: '汇入',
                riverName: `${prevRiver.name} → ${curRiver.name}`,
                detail: `${prevRiver.name} 汇入 ${curRiver.name}`,
                desc: `${pct}% ${prevRiver.name}汇入${curRiver.name}`,
                pct,
                bgColor: 'rgba(245, 158, 11, 0.16)',
                borderColor: 'rgba(245, 158, 11, 0.48)',
                textColor: '#fcd34d'
            });
        }

        const lastLine = allLines[allLines.length - 1];
        const endCoord = lastLine[lastLine.length - 1];
        routePointCircles.push({ coord: endCoord, color: '#f87171', fillColor: '#3b1111' });
        const lastRiver = rivers[rivers.length - 1];
        const endFlowInfo = lastRiver.flowRiv ? ` → ${lastRiver.flowRiv}` : '';
        const endCode = 'R' + routeCodeIndex++;
        this.routeInfoPoints[endCode] = { lng: endCoord[0], lat: endCoord[1] };
        this.addRouteCodeLabel(endCode, endCoord, 'rgba(54, 16, 16, 0.94)', '#f87171', '#fecaca');
        routeInfoItems.push({
            code: endCode,
            kind: 'end',
            label: '终点',
            riverName: `${lastRiver.name}${endFlowInfo}`,
            detail: `终点 · ${lastRiver.name}${endFlowInfo}`,
            desc: `终点 ${lastRiver.name}${endFlowInfo}`,
            pct: '100.0',
            bgColor: 'rgba(248, 113, 113, 0.16)',
            borderColor: 'rgba(248, 113, 113, 0.48)',
            textColor: '#fca5a5'
        });

        this.renderRouteInfoPanel(routeInfoItems);

        const routeCoords = [];
        allLines.forEach(line => {
            line.forEach(coord => routeCoords.push(coord));
        });
        this.lastRouteCoords = routeCoords;
        this.fitRouteToViewport(routeCoords);

        if (routeCoords.length >= 2) {
            const segDists = [0];
            for (let i = 1; i < routeCoords.length; i++) {
                const dx = routeCoords[i][0] - routeCoords[i - 1][0];
                const dy = routeCoords[i][1] - routeCoords[i - 1][1];
                segDists.push(segDists[i - 1] + Math.sqrt(dx * dx + dy * dy));
            }
            const totalDist = segDists[segDists.length - 1];

            const dotPixelRadius = 5.5;
            const routeLat = routeCoords[0][1];
            const metersPerPixelAtEquator = 156543.03392804097;
            const animDotRadiusByZoom = {};
            for (let z = 3; z <= 18; z++) {
                const metersPerPixel = (metersPerPixelAtEquator * Math.cos((routeLat * Math.PI) / 180)) / Math.pow(2, z);
                animDotRadiusByZoom[z] = dotPixelRadius * metersPerPixel;
            }
            let initZoom = Math.round(this.map.getZoom());
            initZoom = Math.max(3, Math.min(18, initZoom));
            const routeStaticCircles = [];
            routePointCircles.forEach(item => {
                const circle = new window.T.Circle(
                    new window.T.LngLat(item.coord[0], item.coord[1]),
                    animDotRadiusByZoom[initZoom],
                    { color: item.color, weight: 1.5, opacity: 1, fillColor: item.fillColor, fillOpacity: 1 }
                );
                this.map.addOverLay(circle);
                this.routeOverlays.push(circle);
                routeStaticCircles.push(circle);
            });

            const animDot = new window.T.Circle(
                new window.T.LngLat(routeCoords[0][0], routeCoords[0][1]),
                animDotRadiusByZoom[initZoom],
                { color: '#ecfdf5', weight: 1.5, opacity: 1, fillColor: '#38bdf8', fillOpacity: 1 }
            );
            this.map.addOverLay(animDot);
            this.routeOverlays.push(animDot);

            const updateAnimDotRadius = () => {
                let zoom = Math.round(this.map.getZoom());
                zoom = Math.max(3, Math.min(18, zoom));
                const radius = animDotRadiusByZoom[zoom];
                animDot.setRadius(radius);
                routeStaticCircles.forEach(circle => circle.setRadius(radius));
            };
            this.animZoomHandler = updateAnimDotRadius;
            this.map.addEventListener('zoomend', this.animZoomHandler);

            this.animState = { segDists, totalDist, routeCoords, animDot };
            this.startFlowAnimation();
        }

        this.onRouteResult?.({
            items: routeInfoItems,
            segmentCount: rivers.length,
            totalLengthKm,
            source,
            queryCoord: { lng: clickLng, lat: clickLat }
        });
    }
}
