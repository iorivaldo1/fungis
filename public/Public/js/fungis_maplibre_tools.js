/**
 * fungis_maplibre_tools.js
 * fungis 核心功能移植套件 (针对 MapLibre GL JS 引擎)
 * 包含：空间量算、照片EXIF定位
 * 注：面板互斥、「点击查询」、多系坐标定位、定位结果台账、设备当前定位、
 *     SHP/JSON 矢量图层的上传与图层列表均已迁至 src/composables/maplibre/
 *     （Vue 状态驱动），本文件只剩量算与照片两模块
 */

(function () {
    'use strict';

    window.FungisMapLibreTools = {
        map: null,

        // 1. 空间量算状态
        measure: {
            activeTool: null, // 'distance' | 'area' | null
            points: [],
            markers: [],
            activeRubberPoint: null
        },

        // 2. 照片点集合
        photoList: [],
        photoMarkers: [],

        // 初始化入口
        init: function (mapInstance) {
            this.map = mapInstance;
            this.initMeasure();
            this.initPhotoUpload();
        },

        // =========================================================================
        // 1. 空间几何量算模块 (测距 / 测面)
        // =========================================================================
        initMeasure: function () {
            const self = this;
            const $btnDist = $('#btnMeasureDistance');
            const $btnArea = $('#btnMeasureArea');
            const $btnClear = $('#btnMeasureClear');
            const $tip = $('#measureTipText');

            // 预先注册量算矢量图层源
            if (!self.map.getSource('measure-source')) {
                self.map.addSource('measure-source', {
                    type: 'geojson',
                    data: { type: 'FeatureCollection', features: [] }
                });

                self.map.addLayer({
                    id: 'measure-fill',
                    type: 'fill',
                    source: 'measure-source',
                    paint: {
                        'fill-color': '#fbbf24',
                        'fill-opacity': 0.25
                    },
                    filter: ['==', '$type', 'Polygon']
                });

                self.map.addLayer({
                    id: 'measure-line',
                    type: 'line',
                    source: 'measure-source',
                    paint: {
                        'line-color': '#fbbf24',
                        'line-width': 2.5,
                        'line-dasharray': [2, 1]
                    }
                });

                self.map.addLayer({
                    id: 'measure-points',
                    type: 'circle',
                    source: 'measure-source',
                    paint: {
                        'circle-radius': 5,
                        'circle-color': '#fbbf24',
                        'circle-stroke-color': '#0f172a',
                        'circle-stroke-width': 2
                    },
                    filter: ['==', '$type', 'Point']
                });
            }

            $btnDist.on('click', function () {
                if (self.measure.activeTool === 'distance') {
                    self.stopMeasure();
                } else {
                    self.startMeasure('distance');
                }
            });

            $btnArea.on('click', function () {
                if (self.measure.activeTool === 'area') {
                    self.stopMeasure();
                } else {
                    self.startMeasure('area');
                }
            });

            $btnClear.on('click', function () {
                self.clearMeasure();
            });

            // 地图交互事件
            self.map.on('click', function (e) {
                if (!self.measure.activeTool) return;
                const pt = [e.lngLat.lng, e.lngLat.lat];
                self.measure.points.push(pt);
                self.updateMeasureLayers();

                // 在节点处显示段距离
                if (self.measure.activeTool === 'distance' && self.measure.points.length > 1) {
                    const line = turf.lineString(self.measure.points);
                    const distKm = turf.length(line, { units: 'kilometers' });
                    const text = distKm >= 1 ? distKm.toFixed(2) + ' km' : Math.round(distKm * 1000) + ' m';
                    self.addMeasureBadge(pt, text);
                }
            });

            self.map.on('mousemove', function (e) {
                if (!self.measure.activeTool || self.measure.points.length === 0) return;
                self.measure.activeRubberPoint = [e.lngLat.lng, e.lngLat.lat];
                self.updateMeasureLayers();
            });

            self.map.on('dblclick', function (e) {
                if (!self.measure.activeTool || self.measure.points.length < 2) return;
                e.preventDefault();
                const pts = self.measure.points;

                if (self.measure.activeTool === 'distance') {
                    const line = turf.lineString(pts);
                    const totalKm = turf.length(line, { units: 'kilometers' });
                    const totalText = '总长: ' + (totalKm >= 1 ? totalKm.toFixed(2) + ' km' : Math.round(totalKm * 1000) + ' m');
                    self.addMeasureBadge(pts[pts.length - 1], totalText, true);
                } else if (self.measure.activeTool === 'area' && pts.length >= 3) {
                    const polyPts = pts.concat([pts[0]]);
                    const poly = turf.polygon([polyPts]);
                    const areaSqM = turf.area(poly);
                    const areaText = areaSqM >= 1000000 ? 
                        '总面积: ' + (areaSqM / 1000000).toFixed(3) + ' km²' : 
                        '总面积: ' + Math.round(areaSqM) + ' m² (' + (areaSqM * 0.0015).toFixed(2) + ' 亩)';
                    const center = turf.center(poly).geometry.coordinates;
                    self.addMeasureBadge(center, areaText, true);
                }

                self.stopMeasure();
            });
        },

        startMeasure: function (tool) {
            this.measure.activeTool = tool;
            this.measure.points = [];
            this.measure.activeRubberPoint = null;
            this.map.getCanvas().style.cursor = 'crosshair';

            $('.measure-btn').removeClass('active');
            if (tool === 'distance') {
                $('#btnMeasureDistance').addClass('active');
                $('#measureTipText').text('📏 测距中：点击地图添加转折点，双击结束测距 (Esc取消)');
            } else {
                $('#btnMeasureArea').addClass('active');
                $('#measureTipText').text('📐 测面中：点击地图添加多边形顶点，双击闭合测面 (Esc取消)');
            }
        },

        stopMeasure: function () {
            this.measure.activeTool = null;
            this.measure.activeRubberPoint = null;
            this.map.getCanvas().style.cursor = '';
            $('.measure-btn').removeClass('active');
            $('#measureTipText').text('测量已完成。可点击清除按钮重置。');
            this.updateMeasureLayers();
        },

        clearMeasure: function () {
            this.stopMeasure();
            this.measure.points = [];
            this.measure.markers.forEach(function (m) { m.remove(); });
            this.measure.markers = [];
            if (this.map.getSource('measure-source')) {
                this.map.getSource('measure-source').setData({ type: 'FeatureCollection', features: [] });
            }
            $('#measureTipText').text('选择上方测距或测面工具开始测量。');
        },

        updateMeasureLayers: function () {
            if (!this.map.getSource('measure-source')) return;
            const features = [];
            const pts = this.measure.points.slice();
            if (this.measure.activeRubberPoint) {
                pts.push(this.measure.activeRubberPoint);
            }

            if (pts.length >= 2) {
                if (this.measure.activeTool === 'area' && pts.length >= 3) {
                    features.push({
                        type: 'Feature',
                        geometry: {
                            type: 'Polygon',
                            coordinates: [pts.concat([pts[0]])]
                        }
                    });
                }
                features.push({
                    type: 'Feature',
                    geometry: {
                        type: 'LineString',
                        coordinates: pts
                    }
                });
            }

            this.measure.points.forEach(function (p) {
                features.push({
                    type: 'Feature',
                    geometry: { type: 'Point', coordinates: p }
                });
            });

            this.map.getSource('measure-source').setData({
                type: 'FeatureCollection',
                features: features
            });
        },

        addMeasureBadge: function (lngLat, text, isTotal) {
            const el = document.createElement('div');
            el.className = 'mlgl-measure-badge';
            if (isTotal) {
                el.style.background = '#0284c7';
                el.style.borderColor = '#38bdf8';
                el.style.color = '#ffffff';
            }
            el.innerText = text;
            const marker = new maplibregl.Marker({ element: el })
                .setLngLat(lngLat)
                .addTo(this.map);
            this.measure.markers.push(marker);
        },

        // =========================================================================
        // 2. 照片 GPS 上传与空间定位模块
        // =========================================================================
        initPhotoUpload: function () {
            const self = this;
            const $input = $('#photoFileInputGeneral');

            $('#btnPhotoUpload').on('click', function () {
                $input.trigger('click');
            });

            $input.on('change', function (e) {
                if (e.target.files.length) {
                    self.handlePhotoFiles(e.target.files);
                    $input.val('');
                }
            });

            $('#btnClosePhotoPreview').on('click', function () {
                $('#modalPhotoPreview').fadeOut(150);
            });
        },

        handlePhotoFiles: function (fileList) {
            const self = this;
            let loadedCount = 0;
            const boundsPts = [];

            Array.from(fileList).forEach(function (file) {
                if (!file.type.startsWith('image/')) return;

                if (typeof window.EXIF !== 'undefined') {
                    window.EXIF.getData(file, function () {
                        const latArr = window.EXIF.getTag(this, 'GPSLatitude');
                        const latRef = window.EXIF.getTag(this, 'GPSLatitudeRef');
                        const lngArr = window.EXIF.getTag(this, 'GPSLongitude');
                        const lngRef = window.EXIF.getTag(this, 'GPSLongitudeRef');
                        const dateStr = window.EXIF.getTag(this, 'DateTimeOriginal') || '未知拍摄时间';

                        if (latArr && lngArr) {
                            const toDecimal = function (arr, ref) {
                                const d = arr[0].numerator / arr[0].denominator;
                                const m = arr[1].numerator / arr[1].denominator;
                                const s = arr[2].numerator / arr[2].denominator;
                                let dec = d + m / 60 + s / 3600;
                                if (ref === 'S' || ref === 'W') dec = -dec;
                                return dec;
                            };

                            const lat = toDecimal(latArr, latRef);
                            const lng = toDecimal(lngArr, lngRef);

                            const url = URL.createObjectURL(file);
                            const el = document.createElement('div');
                            el.className = 'mlgl-photo-marker';
                            el.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>';

                            el.addEventListener('click', function (ev) {
                                ev.stopPropagation();
                                $('#photoPreviewImg').attr('src', url);
                                $('#photoPreviewTitle').text(file.name);
                                $('#photoPreviewMeta').html('拍摄时间: <b style="color:#f8fafc;">' + dateStr + '</b><br>空间坐标: <span style="color:#38bdf8;">' + lng.toFixed(6) + ', ' + lat.toFixed(6) + '</span>');
                                $('#modalPhotoPreview').fadeIn(150);
                            });

                            const marker = new maplibregl.Marker({ element: el })
                                .setLngLat([lng, lat])
                                .addTo(self.map);

                            self.photoMarkers.push(marker);
                            boundsPts.push([lng, lat]);
                            loadedCount++;

                            if (boundsPts.length === 1) {
                                self.map.flyTo({ center: [lng, lat], zoom: 15 });
                            } else if (boundsPts.length > 1) {
                                const bbox = turf.bbox(turf.multiPoint(boundsPts));
                                self.map.fitBounds(bbox, { padding: 80, maxZoom: 16 });
                            }
                        }
                    });
                }
            });
        },
    };
})();
