//符合mapbox样式标准的地图图层配置样式文件，矢量切片地图样式配置文件从官网获取
var vectorLayerStyle = {
    "version": 8,
    // "sprite": "https://www.scgis.net/vectormap/p12/resources/sprites/sprite",
    "glyphs": "./fonts/{fontstack}/{range}.pbf",
    "sources": {
        "esri06": {
            "tiles": ["./tiles/{z}/{x}/{y}.pbf"],
            "type": "vector",
            "minzoom": 6,
            "maxzoom": 15
        },
        "esri": {
            "tiles": ["./tiles/{z}/{x}/{y}.pbf"],
            "type": "vector",
            "minzoom": 6,
            "maxzoom": 15
        }
    },
    "layers": [
        {
            "id": "80C1JM1",
            "type": "fill",
            "source": "esri06",
            "source-layer": "land",
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {},
            "paint": {
                "fill-color": "#F8FAF3",
                "fill-outline-color": "#B2B2B2"
            }
        }, {
            "id": "3WSH9Q/2LXY4T1",
            "type": "line",
            "source": "esri06",
            "source-layer": "waterway_major",
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#ABC6EF",
                "line-width": 0.666667
            }
        }, {
            "id": "O7I458/PZSHO6/YBORNE1",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 5],
            "minzoom": 7,
            "maxzoom": 7,
            "layout": {},
            "paint": {
                "line-color": "#DFDFD7",
                "line-width": 1.33333
            }
        }, {
            "id": "O7I458/PZSHO6/2MPZR3/11",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 2],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [7, 4.93333]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/9YHMGV/11",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 3],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C8BFA1",
                "line-width": {
                    "stops": [
                        [7, 1.33333],
                        [7, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ISDLF8/11",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 4],
            "minzoom": 7,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D1CAB2",
                "line-width": 3.99987
            }
        }, {
            "id": "O7I458/PZSHO6/ISDLF8/01",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 4],
            "minzoom": 7,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFF4AF",
                "line-width": 1.8667
            }
        }, {
            "id": "O7I458/PZSHO6/9YHMGV/01",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 3],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FEF09E",
                "line-width": {
                    "stops": [
                        [7, 0.666667],
                        [7, 2]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/2MPZR3/01",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 2],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [6, 0.814815],
                        [7, 3.01481]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/OZQUB9/11",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 1],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [7, 4.91338]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/OZQUB9/01",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 1],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [6, 0.814815],
                        [7, 3.00262]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ZP1P7X/11",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 0],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#7D59CB",
                "line-width": {
                    "stops": [
                        [6, 2],
                        [7, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ZP1P7X/01",
            "type": "line",
            "source": "esri06",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 0],
            "minzoom": 0,
            "maxzoom": 7,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [6, 1.24999],
                        [7, 3.33329]
                    ]
                }
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/ZC4FTA1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "place_city",
            "filter": ["==", "_symbol", 0],
            "minzoom": 4,
            "maxzoom": 7,
            "layout": {
                "icon-image": "VHGGXU/IVWZ7E/A7ENPR/ZC4FTA",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#FFFFFF"
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/TIVGUX1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "place_city",
            "filter": ["==", "_symbol", 1],
            "minzoom": 4,
            "maxzoom": 7,
            "layout": {
                "icon-image": "VHGGXU/IVWZ7E/A7ENPR/TIVGUX",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#A80000"
            }
        }, {
            "id": "3WSH9Q/2LXY4T/label/OCRR4W1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "waterway_major_label",
            "minzoom": 6,
            "maxzoom": 7,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": true,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/PZSHO6/label/S8ERSH1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "road_low_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 7,
            "maxzoom": 7,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": true,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#6B00E0",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "O7I458/PZSHO6/label/I0OFIM1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "road_low_label",
            "filter": ["all", ["==", "_label_class", 1],
                ["==", "$type", "Point"]
            ],
            "minzoom": 7,
            "maxzoom": 7,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-letter-spacing": 0.1,
                "text-field": "{_name}",
                "icon-image": "O7I458/PZSHO6/I0OFIM/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/label/TIVGUX1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "place_city",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 5,
            "maxzoom": 7,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 14,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": {
                    "property": "_symbol",
                    "type": "categorical",
                    "default": [0.0952381, 0],
                    "stops": [
                        [0, [0.52381, 0]],
                        [1, [0.41917, 0]]
                    ]
                },
                "text-field": "{_name1}",
                "text-optional": true
            },
            "paint": {
                "text-color": "#0A0A0A",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/label/ZC4FTA1",
            "type": "symbol",
            "source": "esri06",
            "source-layer": "place_city",
            "filter": ["==", "_label_class", 0],
            "minzoom": 5,
            "maxzoom": 7,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 16,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": {
                    "property": "_symbol",
                    "type": "categorical",
                    "default": [0.5, 0],
                    "stops": [
                        [0, [0.875, 0]],
                        [1, [0.783441, 0]]
                    ]
                },
                "text-field": "{_name}",
                "text-optional": true
            },
            "paint": {
                "text-color": "#0A0A0A",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        },

        {
            "id": "80C1JM",
            "type": "fill",
            "source": "esri",
            "source-layer": "land",
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#F8FAF3",
                "fill-outline-color": "#B2B2B2"
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/YP8T6F",
            "type": "fill",
            "source": "esri",
            "source-layer": "water",
            "filter": ["==", "_symbol", 0],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#F5F4EE"
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/PF1YAW",
            "type": "fill",
            "source": "esri",
            "source-layer": "water",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#ABC6EF",
                "fill-outline-color": "#ABC6EF"
            }
        }, {
            "id": "3WSH9Q/37WO8L",
            "type": "line",
            "source": "esri",
            "source-layer": "waterway_minor",
            "minzoom": 7,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#ABC6EF",
                "line-width": 0.666667
            }
        }, {
            "id": "3WSH9Q/2LXY4T",
            "type": "line",
            "source": "esri",
            "source-layer": "waterway_major",
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#ABC6EF",
                "line-width": 0.666667
            }
        }, {
            "id": "FSQPTT/TCCVPN",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_park",
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#CBECD9"
            }
        }, {
            "id": "FSQPTT/JXQZL0",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_residential_detail",
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#E4EBF2"
            }
        }, {
            "id": "FSQPTT/KY2U0G",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_residential",
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#E4EBF2"
            }
        }, {
            "id": "FSQPTT/VGZWBN/9WBFIR",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_public",
            "filter": ["==", "_symbol", 0],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#CBECD9"
            }
        }, {
            "id": "FSQPTT/VGZWBN/4HRGJ9",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_public",
            "filter": ["==", "_symbol", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#FFDFDF"
            }
        }, {
            "id": "FSQPTT/VGZWBN/C3ICYT",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_public",
            "filter": ["==", "_symbol", 2],
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#E6E6DC"
            }
        }, {
            "id": "FSQPTT/VGZWBN/6R7ZWD",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_public",
            "filter": ["==", "_symbol", 3],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#EBE1E1"
            }
        }, {
            "id": "FSQPTT/VGZWBN/KTGTHY",
            "type": "fill",
            "source": "esri",
            "source-layer": "landuse_public",
            "filter": ["==", "_symbol", 4],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#CBECF7"
            }
        }, {
            "id": "3J5KD8",
            "type": "fill",
            "source": "esri",
            "source-layer": "landcover_green",
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#BBD78D"
            }
        }, {
            "id": "6V1RLN",
            "type": "fill",
            "source": "esri",
            "source-layer": "building",
            "filter": ["==", "_symbol", 0],
            "minzoom": 15.41,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "fill-color": "#FFFFFF",
                "fill-outline-color": "#E1E1E1"
            }
        }, {
            "id": "6V1RLN/_1",
            "type": "fill",
            "source": "esri",
            "source-layer": "building",
            "filter": ["==", "_symbol", 0],
            "minzoom": 15,
            "maxzoom": 15.41,
            "layout": {},
            "paint": {
                "fill-color": "#FFFFFF",
                "fill-outline-color": "#E1E1E1"
            }
        }, {
            "id": "C38XYU/1",
            "type": "line",
            "source": "esri",
            "source-layer": "railway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#AAAAAA",
                "line-width": {
                    "stops": [
                        [9.42, 2.53333],
                        [17.41, 4]
                    ]
                }
            }
        }, {
            "id": "C38XYU/0",
            "type": "line",
            "source": "esri",
            "source-layer": "railway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-dasharray": [8, 8],
                "line-width": {
                    "stops": [
                        [9.42, 1.33333],
                        [17.41, 2.10526]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/LPM57A",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 5],
            "minzoom": 10,
            "maxzoom": 11,
            "layout": {},
            "paint": {
                "line-color": "#DFDFD7",
                "line-width": 1.33333
            }
        }, {
            "id": "O7I458/PZSHO6/YBORNE",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 5],
            "minzoom": 10,
            "maxzoom": 11,
            "layout": {},
            "paint": {
                "line-color": "#DFDFD7",
                "line-width": 1.33333
            }
        }, {
            "id": "O7I458/P3MZFZ/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_local",
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD2AD",
                "line-dasharray": [1.84211, 1.57895],
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [17.41, 5.06667]
                    ]
                }
            }
        }, {
            "id": "O7I458/6D4IMD/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_arterial",
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6C878",
                "line-dasharray": [1.16667, 1],
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [13.41, 5.33333],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/JGSANA/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [11, 4.8]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/4S2JWS/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 3],
            "minzoom": 9,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C8BFA1",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [11, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/K394DG/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D1CAB2",
                "line-width": 3.99987
            }
        }, {
            "id": "O7I458/MOUFF2/JGSANA/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-dasharray": [0.933333, 0.8],
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [13.42, 6.66667],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/4S2JWS/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6B95A",
                "line-dasharray": [0.933333, 0.8],
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [13.42, 6.66667],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/LPM57A/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD2AD",
                "line-dasharray": [1.75, 1.5],
                "line-width": {
                    "stops": [
                        [11.42, 2.66667],
                        [13.41, 4],
                        [17.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/105FP4/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 5],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD2AD",
                "line-dasharray": [1.75, 1.5],
                "line-width": {
                    "stops": [
                        [11.42, 2.66667],
                        [13.42, 4],
                        [17.41, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/AVYKMF/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 6],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD2AD",
                "line-dasharray": [1.75, 1.5],
                "line-width": {
                    "stops": [
                        [11.42, 2.66667],
                        [13.42, 4],
                        [17.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/CLPUCT/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#5E37AA",
                "line-dasharray": [1.16667, 1],
                "line-width": {
                    "stops": [
                        [11.42, 8],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/UVGBSZ/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-dasharray": [1.22807, 1.05263],
                "line-width": {
                    "stops": [
                        [11.42, 7.6],
                        [16.41, 7.6]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/M0X1T4/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 9,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6B95A",
                "line-dasharray": [1.4, 1.2],
                "line-width": {
                    "stops": [
                        [11.42, 6.66667],
                        [16.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/QVLEOD/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6C878",
                "line-dasharray": [1.66667, 1.42857],
                "line-width": {
                    "stops": [
                        [11.42, 5.6],
                        [16.41, 5.6]
                    ]
                }
            }
        }, {
            "id": "O7I458/DS4FV0/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_local",
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#DCD2AD",
                "line-width": {
                    "stops": [
                        [13.42, 4],
                        [17.41, 5.06667]
                    ]
                }
            }
        }, {
            "id": "O7I458/B1URZX/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_arterial",
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C8BFA1",
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [13.42, 5.33333],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/2MPZR3/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [11, 4.93333]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/9YHMGV/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 3],
            "minzoom": 8,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C8BFA1",
                "line-width": {
                    "stops": [
                        [8, 1.33333],
                        [11, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ISDLF8/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D1CAB2",
                "line-width": 3.99987
            }
        }, {
            "id": "O7I458/OTQRX2/2MPZR3/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [10.42, 4],
                        [13.41, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/9YHMGV/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C8BFA1",
                "line-width": {
                    "stops": [
                        [10.42, 4],
                        [13.42, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/YBORNE/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#DCDBCD",
                "line-width": {
                    "stops": [
                        [10.42, 2.66667],
                        [13.41, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/BACWO9/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 2],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#B06237",
                "line-width": {
                    "stops": [
                        [13.42, 5.33333],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/ELLXVJ/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 3],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#D6B95A",
                "line-width": {
                    "stops": [
                        [13.42, 5.33333],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/YBORNE/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 4],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#DCD3B5",
                "line-width": {
                    "stops": [
                        [13.42, 4],
                        [16.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/NOMTSH/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 5],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#DCD3B5",
                "line-width": {
                    "stops": [
                        [13.42, 2.66667],
                        [16.41, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/QZ3TND/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 6],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#DCD3B5",
                "line-width": {
                    "stops": [
                        [13.42, 4],
                        [16.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/VN440H/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 7],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-join": "bevel"
            },
            "paint": {
                "line-color": "#B2B2B2",
                "line-dasharray": [4, 4],
                "line-width": {
                    "stops": [
                        [13.42, 2.66667],
                        [16.41, 3.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/UY5YOY/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 8],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B4AF99",
                "line-dasharray": [0.666667, 1],
                "line-width": {
                    "stops": [
                        [13.42, 2.66667],
                        [16.41, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/UVGBSZ/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#B06237",
                "line-width": {
                    "stops": [
                        [5.42, 1.33333],
                        [11.42, 4],
                        [16.41, 7.6]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/M0X1T4/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 9,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#D6B95A",
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [16.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/7KWCEY/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#D6C878",
                "line-width": {
                    "stops": [
                        [11.42, 2.66667],
                        [16.41, 5.6]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/AVYKMF/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 6],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [11.42, 2],
                        [13.42, 3],
                        [17.41, 5]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/105FP4/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 5],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [11.42, 2],
                        [13.42, 3],
                        [17.41, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/LPM57A/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [11.42, 2],
                        [13.41, 3],
                        [17.41, 5]
                    ]
                }
            }
        }, {
            "id": "O7I458/P3MZFZ/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_local",
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [11.42, 2.63158],
                        [17.41, 3.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/K394DG/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFF4AF",
                "line-width": 1.8667
            }
        }, {
            "id": "O7I458/6D4IMD/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_arterial",
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEF091",
                "line-width": {
                    "stops": [
                        [11.42, 3.33333],
                        [13.41, 4.44444],
                        [16.41, 6.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/QVLEOD/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEF091",
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [16.41, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/4S2JWS/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 3],
            "minzoom": 9,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FEF09E",
                "line-width": {
                    "stops": [
                        [6, 0.666667],
                        [11, 2]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/4S2JWS/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEEB82",
                "line-width": {
                    "stops": [
                        [11.42, 3.2],
                        [13.42, 5.33333],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/M0X1T4/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 9,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEF082",
                "line-width": {
                    "stops": [
                        [11.42, 5],
                        [16.41, 5]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/JGSANA/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [6, 1.11107],
                        [11, 3.99987]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/JGSANA/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [11.42, 3.2],
                        [13.42, 5.33333],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/UVGBSZ/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [11.42, 6],
                        [16.41, 6]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/CLPUCT/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [11.42, 5.99999],
                        [16.41, 5.99999]
                    ]
                }
            }
        }, {
            "id": "O7I458/DS4FV0/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_local",
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [13.42, 2.63158],
                        [17.41, 3.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/UY5YOY/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 8],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [13.42, 1.77778],
                        [16.41, 2.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/VN440H/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 7],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-join": "bevel"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-dasharray": [6, 6],
                "line-width": {
                    "stops": [
                        [13.42, 1.77778],
                        [16.41, 2.22222]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/QZ3TND/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 6],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [13.42, 3],
                        [16.41, 5]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/NOMTSH/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 5],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [13.42, 2],
                        [16.41, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/YBORNE/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": {
                    "stops": [
                        [10.42, 2],
                        [13.41, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/YBORNE/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 4],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [13.42, 3],
                        [16.41, 5]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ISDLF8/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFF4AF",
                "line-width": 1.8667
            }
        }, {
            "id": "O7I458/B1URZX/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_arterial",
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FEF09E",
                "line-width": {
                    "stops": [
                        [11.42, 3],
                        [13.42, 4],
                        [16.41, 6]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/7KWCEY/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 10,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEF091",
                "line-width": {
                    "stops": [
                        [11.42, 1.90476],
                        [16.41, 4]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/9YHMGV/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 3],
            "minzoom": 8,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FEF09E",
                "line-width": {
                    "stops": [
                        [8, 0.666667],
                        [11, 2]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/9YHMGV/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FEF09E",
                "line-width": {
                    "stops": [
                        [10.42, 2.8],
                        [13.42, 4.66667]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/ELLXVJ/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 3],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEF082",
                "line-width": {
                    "stops": [
                        [13.42, 4.26667],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/M0X1T4/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 9,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FEF082",
                "line-width": {
                    "stops": [
                        [11.42, 3],
                        [16.41, 5]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/2MPZR3/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [6, 0.814815],
                        [11, 3.01481]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/2MPZR3/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [10.42, 2.93333],
                        [13.41, 3.91111]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/BACWO9/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 2],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [13.42, 4.26667],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/UVGBSZ/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [5.42, 1.05263],
                        [11.42, 3.15789],
                        [16.41, 6]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/0MQNBL/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [11, 4.8]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/6YVM4U/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-dasharray": [0.933333, 0.8],
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [13.42, 6.66667],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/1EXU27/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-dasharray": [1.22807, 1.05263],
                "line-width": {
                    "stops": [
                        [11.42, 7.6],
                        [16.41, 7.6]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/OZQUB9/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [6, 1.33333],
                        [11, 4.91338]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/X2KNOC/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#D08F58",
                "line-width": {
                    "stops": [
                        [10.42, 4],
                        [13.41, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/2RTQJ6/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#B06237",
                "line-width": {
                    "stops": [
                        [13.42, 5.33333],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/ON01YA/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#B06237",
                "line-width": {
                    "stops": [
                        [5.42, 1.33333],
                        [11.42, 4],
                        [16.41, 7.6]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/0MQNBL/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [6, 0.651852],
                        [11, 2.34667]
                    ]
                }
            }
        }, {
            "id": "O7I458/1GZXSF/1EXU27/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel_expressway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [11.42, 6],
                        [16.41, 6]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/6YVM4U/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [11.42, 3.2],
                        [13.42, 5.33333],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/OZQUB9/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [6, 0.814815],
                        [11, 3.00262]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/X2KNOC/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FECD78",
                "line-width": {
                    "stops": [
                        [10.42, 2.93333],
                        [13.41, 3.91111]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/2RTQJ6/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [13.42, 4.26667],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/ON01YA/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#FECD6E",
                "line-width": {
                    "stops": [
                        [5.42, 1.05263],
                        [11.42, 3.15789],
                        [16.41, 6]
                    ]
                }
            }
        }, {
            "id": "O7I458/5MPRZO/OWJK0S/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 0],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#7D59CB",
                "line-width": {
                    "stops": [
                        [6, 2],
                        [11, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/OWJK0S/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#5E37AA",
                "line-dasharray": [0.933333, 0.8],
                "line-width": {
                    "stops": [
                        [11.42, 6.66667],
                        [13.42, 6.66667],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ZP1P7X/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 0],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#7D59CB",
                "line-width": {
                    "stops": [
                        [6, 2],
                        [11, 5.33333]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/JM8AOG/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#7D59CB",
                "line-width": {
                    "stops": [
                        [10.42, 6.66667],
                        [13.42, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/ZP1P7X/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 0],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#8E61D1",
                "line-width": {
                    "stops": [
                        [13.42, 6.66667],
                        [16.41, 10]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/FEP4IW/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#5E37AA",
                "line-width": {
                    "stops": [
                        [11.42, 4],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/D3TXSB/33KMC8/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 8],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B4AF99",
                "line-dasharray": [0.666667, 1],
                "line-width": 4
            }
        }, {
            "id": "O7I458/5MPRZO/OWJK0S/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low_secondary",
            "filter": ["==", "_symbol", 0],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [6, 1.24998],
                        [11, 3.33329]
                    ]
                }
            }
        }, {
            "id": "O7I458/PZSHO6/ZP1P7X/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_low",
            "filter": ["==", "_symbol", 0],
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [6, 1.24999],
                        [11, 3.33329]
                    ]
                }
            }
        }, {
            "id": "O7I458/OTQRX2/JM8AOG/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_mid",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "line-cap": "square",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [10.42, 4.88889],
                        [13.42, 5.86667]
                    ]
                }
            }
        }, {
            "id": "O7I458/6K1PHQ/ZP1P7X/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_high",
            "filter": ["==", "_symbol", 0],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [13.42, 5.33341],
                        [16.41, 8.00011]
                    ]
                }
            }
        }, {
            "id": "O7I458/LSUD1W/FEP4IW/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_expressway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [11.42, 2.99999],
                        [16.41, 5.99999]
                    ]
                }
            }
        }, {
            "id": "O7I458/MOUFF2/OWJK0S/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_tunnel",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "square"
            },
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": {
                    "stops": [
                        [11.42, 5.33333],
                        [13.42, 5.33333],
                        [16.41, 8]
                    ]
                }
            }
        }, {
            "id": "O7I458/D3TXSB/33KMC8/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 8],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 2.66667
            }
        }, {
            "id": "O7I458/D3TXSB/F3GR9J/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 7],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B2B2B2",
                "line-dasharray": [6, 4],
                "line-width": 4
            }
        }, {
            "id": "O7I458/D3TXSB/F3GR9J/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 7],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FFFFFF",
                "line-dasharray": [9, 6],
                "line-width": 2.66667
            }
        }, {
            "id": "O7I458/D3TXSB/4PEHAR/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 6],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD2AD",
                "line-width": 6.66667
            }
        }, {
            "id": "O7I458/D3TXSB/4PEHAR/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 6],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 5.33333
            }
        }, {
            "id": "O7I458/D3TXSB/AAN6RD/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 5],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#BEB48F",
                "line-width": 5.33333
            }
        }, {
            "id": "O7I458/D3TXSB/AAN6RD/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 5],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4
            }
        }, {
            "id": "O7I458/LZN17J/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_local",
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD3B5",
                "line-width": 5.06667
            }
        }, {
            "id": "O7I458/LZN17J/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_local",
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FDFEFF",
                "line-width": 3
            }
        }, {
            "id": "O7I458/D3TXSB/IVAGM3/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 4],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#DCD2AD",
                "line-width": 6.66667
            }
        }, {
            "id": "O7I458/D3TXSB/IVAGM3/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 4],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 5.33333
            }
        }, {
            "id": "O7I458/K43FIZ/FN31WC/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6C878",
                "line-width": 5.6
            }
        }, {
            "id": "O7I458/K43FIZ/FN31WC/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FEF091",
                "line-width": 4
            }
        }, {
            "id": "O7I458/YK5POX/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_arterial",
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6C878",
                "line-width": 8
            }
        }, {
            "id": "O7I458/YK5POX/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_arterial",
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FEF091",
                "line-width": 6.66667
            }
        }, {
            "id": "O7I458/K43FIZ/5U2E7T/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6B95A",
                "line-width": 6.66667
            }
        }, {
            "id": "O7I458/K43FIZ/5U2E7T/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FEF082",
                "line-width": 5
            }
        }, {
            "id": "O7I458/D3TXSB/7RM5QO/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 3],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#D6B95A",
                "line-width": 10
            }
        }, {
            "id": "O7I458/D3TXSB/7RM5QO/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 3],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FEEB82",
                "line-width": 8
            }
        }, {
            "id": "O7I458/K43FIZ/0N338Q/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-width": 7.6
            }
        }, {
            "id": "O7I458/K43FIZ/0N338Q/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FECD6E",
                "line-width": 6
            }
        }, {
            "id": "O7I458/D3TXSB/IAG70Y/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 2],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-width": 10
            }
        }, {
            "id": "O7I458/D3TXSB/IAG70Y/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 2],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FECD6E",
                "line-width": 8
            }
        }, {
            "id": "O7I458/K43FIZ/B8RS3P/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-width": 7.6
            }
        }, {
            "id": "O7I458/K43FIZ/B8RS3P/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FECD6E",
                "line-width": 6
            }
        }, {
            "id": "O7I458/D3TXSB/NOHY0W/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 1],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#B06237",
                "line-width": 10
            }
        }, {
            "id": "O7I458/D3TXSB/NOHY0W/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 1],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#FECD6E",
                "line-width": 8
            }
        }, {
            "id": "O7I458/K43FIZ/UPIF39/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#5E37AA",
                "line-width": 8
            }
        }, {
            "id": "O7I458/K43FIZ/UPIF39/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_expressway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": 5.99999
            }
        }, {
            "id": "O7I458/D3TXSB/IUFBBA/1",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 0],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#8E61D1",
                "line-width": 10
            }
        }, {
            "id": "O7I458/D3TXSB/IUFBBA/0",
            "type": "line",
            "source": "esri",
            "source-layer": "road_bridge_high",
            "filter": ["==", "_symbol", 0],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {},
            "paint": {
                "line-color": "#BAA0F1",
                "line-width": 8
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/18/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 11],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/18_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 11],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 3.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/18/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 11],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#1D616C",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/18_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 11],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#1D616C",
                "line-width": 1.28205
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/17/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 10],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/17_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 10],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 3.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/17/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 10],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#80E0A7",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/17_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 10],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#80E0A7",
                "line-width": 1.28205
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/10/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 9],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/10_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 9],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 3.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/10/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 9],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#003DA5",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/10_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 9],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#003DA5",
                "line-width": 1.28205
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/09/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 8],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/09_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 8],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 3.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/09/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 8],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#F2A900",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/09_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 8],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#F2A900",
                "line-width": 1.28205
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/08/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 7],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/08_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 7],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 3.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/08/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 7],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C4D600",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/08_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 7],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#C4D600",
                "line-width": 1.28205
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/07/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 6],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/07_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 6],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [0, 4.91338],
                        [20, 4]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/07/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 6],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#96D4E7",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/07_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 6],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#96D4E7",
                "line-width": {
                    "stops": [
                        [0, 1.88976],
                        [20, 1.53846]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/06/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 5],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/06_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 5],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [0, 4],
                        [20, 4]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/06/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 5],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#B3691A",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/06_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 5],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#B3691A",
                "line-width": {
                    "stops": [
                        [0, 1.53846],
                        [20, 1.53846]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/05/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/05_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [0, 4.91338],
                        [20, 4]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/05/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#BB29BB",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/05_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 4],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#BB29BB",
                "line-width": {
                    "stops": [
                        [0, 1.88976],
                        [20, 1.53846]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/04/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/04_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [0, 4.91338],
                        [20, 4.91338]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/04/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#01A853",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/04_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 3],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#01A853",
                "line-width": {
                    "stops": [
                        [0, 1.88976],
                        [20, 1.88976]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/03/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/03_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [0, 4],
                        [20, 4]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/03/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round"
            },
            "paint": {
                "line-color": "#E5017B",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/03_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 2],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round"
            },
            "paint": {
                "line-color": "#E5017B",
                "line-width": {
                    "stops": [
                        [0, 1.53846],
                        [20, 1.53846]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/02/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/02_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": {
                    "stops": [
                        [9.42, 4],
                        [10.42, 4]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/02/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#EB552F",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/02_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 1],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#EB552F",
                "line-width": {
                    "stops": [
                        [9.42, 1.53846],
                        [10.42, 1.53846]
                    ]
                }
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/01/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4.91338
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/01_1/1",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-join": "round"
            },
            "paint": {
                "line-color": "#FFFFFF",
                "line-width": 4
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/01/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 18,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#181F71",
                "line-width": 1.88976
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/01_1/0",
            "type": "line",
            "source": "esri",
            "source-layer": "subway",
            "filter": ["==", "_symbol", 0],
            "minzoom": 11,
            "maxzoom": 11,
            "layout": {
                "line-cap": "round",
                "line-join": "round"
            },
            "paint": {
                "line-color": "#181F71",
                "line-width": 1.53846
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/ZC4FTA",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_city",
            "filter": ["==", "_symbol", 0],
            "minzoom": 6,
            "maxzoom": 12,
            "layout": {
                "icon-image": "VHGGXU/IVWZ7E/A7ENPR/ZC4FTA",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#FFFFFF"
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/TIVGUX",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_city",
            "filter": ["==", "_symbol", 1],
            "minzoom": 6,
            "maxzoom": 12,
            "layout": {
                "icon-image": "VHGGXU/IVWZ7E/A7ENPR/TIVGUX",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#A80000"
            }
        }, {
            "id": "VHGGXU/6ACU9Z/9TPOAI/V6N4TE",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transport_icon",
            "filter": ["==", "_symbol", 0],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/6ACU9Z/9TPOAI/V6N4TE",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#686868"
            }
        }, {
            "id": "VHGGXU/6ACU9Z/9TPOAI/KZ9SQ4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transport_icon",
            "filter": ["==", "_symbol", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/6ACU9Z/9TPOAI/KZ9SQ4",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#FFFFFF"
            }
        }, {
            "id": "VHGGXU/6ACU9Z/9TPOAI/026WBP",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transport_icon",
            "filter": ["==", "_symbol", 2],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/6ACU9Z/9TPOAI/026WBP",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#FFFFFF"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/A",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 0],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/A",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/A1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 1],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/A1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/A2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 2],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/A2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/A3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 3],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/A3",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/B",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 4],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/B",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/B1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 5],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/B1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/B2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 6],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/B2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/B3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 7],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/B3",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/B4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 8],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/B4",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/B5",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 9],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/B5",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/C",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 10],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/C",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/C1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 11],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/C1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/C2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 12],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/C2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/C3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 13],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/C3",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/C4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 14],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/C4",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/D",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 15],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/D",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/D1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 16],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/D1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/D2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 17],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/D2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/D3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 18],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/D3",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/E",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 19],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/E",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/E1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 20],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/E1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/E2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 21],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/E2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/F",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 22],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/F",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/F1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 23],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/F1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/F2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 24],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/F2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/G",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 25],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/G",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/G1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 26],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/G1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/G2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 27],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/G2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/H",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 28],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/H",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/H1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 29],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/H1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/H2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 30],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/H2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/H4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 31],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/H4",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/J",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 32],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/J",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/J1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 33],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/J1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/J2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 34],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/J2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/J3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 35],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/J3",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/K",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 36],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/K",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/K1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 37],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/K1",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/K2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 38],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/K2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/L",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 39],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/L",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/L2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 40],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/L2",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/L4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 41],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/L4",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/565Q48/出入",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_exit",
            "filter": ["==", "_symbol", 42],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/565Q48/出入",
                "icon-rotation-alignment": "map",
                "icon-keep-upright": false,
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#2868F4"
            }
        }, {
            "id": "VHGGXU/30FFIG/PUORHY",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_station",
            "filter": ["==", "_symbol", 0],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/PUORHY",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#744FC1"
            }
        }, {
            "id": "VHGGXU/30FFIG/PUORHY/_1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_station",
            "filter": ["==", "_symbol", 0],
            "minzoom": 13,
            "maxzoom": 13,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/PUORHY/_1",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#744FC1"
            }
        }, {
            "id": "VHGGXU/30FFIG/8452M4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transit_station",
            "filter": ["==", "_symbol", 0],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/8452M4",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#0D6185"
            }
        }, {
            "id": "VHGGXU/30FFIG/8452M4/_1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transit_station",
            "filter": ["==", "_symbol", 0],
            "minzoom": 13,
            "maxzoom": 13,
            "layout": {
                "icon-image": "VHGGXU/30FFIG/8452M4/_1",
                "icon-allow-overlap": true
            },
            "paint": {
                "icon-color": "#0D6185"
            }
        }, {
            "id": "3WSH9Q/37WO8L/label/2OXI9F",
            "type": "symbol",
            "source": "esri",
            "source-layer": "waterway_minor_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 14.42,
            "maxzoom": 15.42,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 12,
                "text-anchor": "bottom",
                "text-offset": [0, -0.111111],
                "text-letter-spacing": 0.2,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/6CF353",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 9],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 13,
            "maxzoom": 14,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/6CF353/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 9],
                ["==", "$type", "Point"]
            ],
            "minzoom": 13,
            "maxzoom": 14,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/37WO8L/label/KHGN0G",
            "type": "symbol",
            "source": "esri",
            "source-layer": "waterway_minor_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 15.42,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 12,
                "text-anchor": "bottom",
                "text-offset": [0, -0.111111],
                "text-letter-spacing": 0.2,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/H77Q29",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 8],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 12,
            "maxzoom": 13,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/H77Q29/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 8],
                ["==", "$type", "Point"]
            ],
            "minzoom": 12,
            "maxzoom": 13,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/3D1Z8U",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 7],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 11,
            "maxzoom": 12,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/3D1Z8U/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 7],
                ["==", "$type", "Point"]
            ],
            "minzoom": 11,
            "maxzoom": 12,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/N4G66Y",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 6],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 9,
            "maxzoom": 11,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/N4G66Y/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 6],
                ["==", "$type", "Point"]
            ],
            "minzoom": 9,
            "maxzoom": 11,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/GU7T4T",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 0],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 0.2,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/GU7T4T/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 0],
                ["==", "$type", "Point"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 0.2,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/TA2XYR",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 5],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 14,
            "maxzoom": 15,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/TA2XYR/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 5],
                ["==", "$type", "Point"]
            ],
            "minzoom": 14,
            "maxzoom": 15,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/4KAGRA",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 4],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 14,
            "maxzoom": 15,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/4KAGRA/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 4],
                ["==", "$type", "Point"]
            ],
            "minzoom": 14,
            "maxzoom": 15,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/85GIKU",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 3],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 15,
            "maxzoom": 16,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/85GIKU/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 3],
                ["==", "$type", "Point"]
            ],
            "minzoom": 15,
            "maxzoom": 16,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/JKC77K",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 2],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 15,
            "maxzoom": 16,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 12,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/JKC77K/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 2],
                ["==", "$type", "Point"]
            ],
            "minzoom": 15,
            "maxzoom": 16,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 12,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/46R5EJ",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 1],
                ["==", "$type", "LineString"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 0.5,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/GU5N3Y/label/46R5EJ/point",
            "type": "symbol",
            "source": "esri",
            "source-layer": "water_label",
            "filter": ["all", ["==", "_label_class", 1],
                ["==", "$type", "Point"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 0.5,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "3WSH9Q/2LXY4T/label/OCRR4W",
            "type": "symbol",
            "source": "esri",
            "source-layer": "waterway_major_label",
            "minzoom": 6,
            "maxzoom": 11,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimSun Regular"],
                "text-size": 13.3333,
                "text-letter-spacing": 1,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#0E7AAD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/6K1PHQ/label/UY4N10",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["==", "_label_class", 2],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/6K1PHQ/label/TFHQB1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["all", ["==", "_label_class", 6],
                ["==", "$type", "Point"]
            ],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-field": "{_name}",
                "icon-image": "O7I458/6K1PHQ/TFHQB1/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/6K1PHQ/label/K3M5BO",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#462307",
                "text-halo-color": "#FFDE66",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/6K1PHQ/label/63MUIW",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["all", ["==", "_label_class", 5],
                ["==", "$type", "Point"]
            ],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-letter-spacing": 0.05,
                "text-field": "{_name}",
                "icon-image": "O7I458/6K1PHQ/63MUIW/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/6K1PHQ/label/OFSPV5",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["==", "_label_class", 3],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/6K1PHQ/label/I0OFIM",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["all", ["==", "_label_class", 4],
                ["==", "$type", "Point"]
            ],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-field": "{_name}",
                "icon-image": "O7I458/6K1PHQ/I0OFIM/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/6K1PHQ/label/S8ERSH",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_high_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#7026BD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/B1URZX/label/Default",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_arterial_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/OTQRX2/label/S8ERSH",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12.6667,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#6B00E0",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/OTQRX2/label/TFHQB1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["all", ["==", "_label_class", 4],
                ["==", "$type", "Point"]
            ],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-letter-spacing": 0.05,
                "text-field": "{_name}",
                "icon-image": "O7I458/OTQRX2/TFHQB1/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/OTQRX2/label/UY4N10",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["==", "_label_class", 5],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/OTQRX2/label/SFSVPH",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["==", "_label_class", 6],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/OTQRX2/label/I0OFIM",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["all", ["==", "_label_class", 2],
                ["==", "$type", "Point"]
            ],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-letter-spacing": 0.1,
                "text-field": "{_name}",
                "icon-image": "O7I458/OTQRX2/I0OFIM/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/OTQRX2/label/A2QQB3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#864611",
                "text-halo-color": "#FFE79F",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/OTQRX2/label/RPY4YU",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_mid_label",
            "filter": ["all", ["==", "_label_class", 3],
                ["==", "$type", "Point"]
            ],
            "minzoom": 11,
            "maxzoom": 14,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-field": "{_name}",
                "icon-image": "O7I458/OTQRX2/RPY4YU/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "C38XYU/label/J1INE1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "railway_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 12.0933,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#343434",
                "text-halo-color": "#FEFEFE",
                "text-halo-width": 2.64566
            }
        }, {
            "id": "O7I458/PZSHO6/label/S8ERSH",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_low_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 9,
            "maxzoom": 11,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#6B00E0",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "C38XYU/label/XMXGE4",
            "type": "symbol",
            "source": "esri",
            "source-layer": "railway_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 12.0933,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#343434",
                "text-halo-color": "#FEFEFE",
                "text-halo-width": 2.64566
            }
        }, {
            "id": "O7I458/PZSHO6/label/I0OFIM",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_low_label",
            "filter": ["all", ["==", "_label_class", 1],
                ["==", "$type", "Point"]
            ],
            "minzoom": 8,
            "maxzoom": 11,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-letter-spacing": 0.1,
                "text-field": "{_name}",
                "icon-image": "O7I458/PZSHO6/I0OFIM/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/MOUFF2/label/TFHQB1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["all", ["==", "_label_class", 7],
                ["==", "$type", "Point"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-field": "{_name}",
                "icon-image": "O7I458/MOUFF2/TFHQB1/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/MOUFF2/label/63MUIW",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["all", ["==", "_label_class", 6],
                ["==", "$type", "Point"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-field": "{_name}",
                "icon-image": "O7I458/MOUFF2/63MUIW/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/MOUFF2/label/WPAGR3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["==", "_label_class", 4],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#282828",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/MOUFF2/label/OFSPV5",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["==", "_label_class", 3],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "O7I458/MOUFF2/label/UY4N10",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["==", "_label_class", 2],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "O7I458/MOUFF2/label/K3M5BO",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 14.6667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#462307",
                "text-halo-color": "#FFDE66",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "O7I458/MOUFF2/label/I0OFIM",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["all", ["==", "_label_class", 5],
                ["==", "$type", "Point"]
            ],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Arial Regular"],
                "text-size": 10,
                "text-field": "{_name}",
                "icon-image": "O7I458/MOUFF2/I0OFIM/{_len}"
            },
            "paint": {
                "text-color": "#FFFFFF",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.266667
            }
        }, {
            "id": "O7I458/MOUFF2/label/S8ERSH",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_tunnel_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 14.6667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#7026BD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "FSQPTT/TCCVPN/label/默认",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_park_label",
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#828282",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "FSQPTT/KY2U0G/label/默认",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_residential_label",
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 12,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#A1A8B1",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "FSQPTT/VGZWBN/label/6R7ZWD",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_public_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#FFA0BE",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "FSQPTT/VGZWBN/label/9WBFIR",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_public_label",
            "filter": ["==", "_label_class", 2],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#8296A5",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "FSQPTT/VGZWBN/label/KTGTHY",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_public_label",
            "filter": ["==", "_label_class", 3],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#8296A5",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "FSQPTT/VGZWBN/label/C3ICYT",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_public_label",
            "filter": ["==", "_label_class", 4],
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#B2B2B2",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "FSQPTT/VGZWBN/label/4HRGJ9",
            "type": "symbol",
            "source": "esri",
            "source-layer": "landuse_public_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["Microsoft YaHei Regular"],
                "text-size": 13.3333,
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#BE9090",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 0.666667
            }
        }, {
            "id": "VHGGXU/IVWZ7E/AHIH9C/label/X8VRX6",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_village",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "center",
                "text-field": "{_name2}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/AHIH9C/label/5A9QLA",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_village",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 13,
            "maxzoom": 17,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "center",
                "text-field": "{_name1}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/AHIH9C/label/C0YLA0",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_village",
            "filter": ["==", "_label_class", 0],
            "minzoom": 12,
            "maxzoom": 14,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "center",
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#828282",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/PSBIOT/label/MZH4QI",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_county",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 10,
            "maxzoom": 12,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "center",
                "text-field": "{_name1}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/Y4T8D6",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 0],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#181F71",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/PSBIOT/label/0M9XTR",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_county",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 12,
            "maxzoom": 14,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 14,
                "text-anchor": "center",
                "text-field": "{_name2}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#4E4E4E",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6E832R/label/JXG9XW",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_gov",
            "filter": ["==", "_label_class4", 4],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.11111, 0],
                "text-field": "{_name4}",
                "icon-image": "VHGGXU/6E832R/JXG9XW"
            },
            "paint": {
                "text-color": "#4E4E4E",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/842A8F",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 11],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#1D616C",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6E832R/label/UDUSQ3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_gov",
            "filter": ["==", "_label_class3", 3],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [0.888889, 0],
                "text-field": "{_name3}",
                "icon-image": "VHGGXU/6E832R/UDUSQ3"
            },
            "paint": {
                "text-color": "#4E4E4E",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6E832R/label/UBVFL2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_gov",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/6E832R/UBVFL2"
            },
            "paint": {
                "text-color": "#4E4E4E",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/3DIIVU/3XO1XW/label/PFEXT3",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_scenic",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name2}",
                "icon-image": "VHGGXU/3DIIVU/3XO1XW/PFEXT3"
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/ENWC8V",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 7],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#C4D600",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/3DIIVU/3XO1XW/label/SH3330",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_scenic",
            "filter": ["==", "_label_class", 0],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/3DIIVU/3XO1XW/SH3330"
            },
            "paint": {
                "text-color": "#CD6666",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/4HRGJ9/1OK1E1/label/3L9BEY",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_hospital",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name2}",
                "icon-image": "VHGGXU/4HRGJ9/1OK1E1/3L9BEY"
            },
            "paint": {
                "text-color": "#C93100",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/XMNR3S",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 10],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#80E0A7",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/118LP6/CFIT2B/label/Z0HZ6O",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_school",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12.0933,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.10254, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/118LP6/CFIT2B/Z0HZ6O"
            },
            "paint": {
                "text-color": "#00578C",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/8TEFIC",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 9],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#003DA5",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/C3ICYT/PBAB49/label/2M7FFX",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_office",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/C3ICYT/PBAB49/2M7FFX"
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/C3ICYT/T0Z7TC/label/T0Z7TC",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_shopping",
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/C3ICYT/T0Z7TC/T0Z7TC"
            },
            "paint": {
                "text-color": "#CD6699",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/AXXBV6",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 8],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#F2A900",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/C3ICYT/PBAB49/label/PBAB49",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_office",
            "filter": ["==", "_label_class", 0],
            "minzoom": 17,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.11111, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/C3ICYT/PBAB49/PBAB49"
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/PZDHGR/LCR4KK/label/9C6GZ0",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_park",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name2}",
                "icon-image": "VHGGXU/PZDHGR/LCR4KK/9C6GZ0"
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/3T3MOZ",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 6],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#96D4E7",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/PZDHGR/LCR4KK/label/WETZI7",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_park",
            "filter": ["==", "_label_class4", 4],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name4}",
                "icon-image": "VHGGXU/PZDHGR/LCR4KK/WETZI7"
            },
            "paint": {
                "text-color": "#AA66CD",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/PZDHGR/LCR4KK/label/82741Y",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_park",
            "filter": ["==", "_label_class", 0],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/PZDHGR/LCR4KK/82741Y"
            },
            "paint": {
                "text-color": "#686868",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/PM5MWS",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 5],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#B3691A",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/PZDHGR/LCR4KK/label/R4A626",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_park",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.11111, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/PZDHGR/LCR4KK/R4A626"
            },
            "paint": {
                "text-color": "#267300",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/4GNMN2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 4],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#BB29BB",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/PZDHGR/LCR4KK/label/MOXIY1",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_park",
            "filter": ["==", "_label_class3", 3],
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name3}",
                "icon-image": "VHGGXU/PZDHGR/LCR4KK/MOXIY1"
            },
            "paint": {
                "text-color": "#267300",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/PZDHGR/LCR4KK/label/RYL627",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_park",
            "filter": ["==", "_label_class5", 5],
            "minzoom": 12,
            "maxzoom": 15,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name5}",
                "icon-image": "VHGGXU/PZDHGR/LCR4KK/RYL627"
            },
            "paint": {
                "text-color": "#267300",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/4HRGJ9/1OK1E1/label/9J0V9C",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_hospital",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/4HRGJ9/1OK1E1/9J0V9C"
            },
            "paint": {
                "text-color": "#C93100",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/SJZ5M6",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 3],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#01A853",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/17XAT1/34Q3UO/label/NGH3IX",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_hotel",
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12.0933,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.4333, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/17XAT1/34Q3UO/NGH3IX"
            },
            "paint": {
                "text-color": "#A87000",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/L3CMET",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 2],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#E5017B",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/3DIIVU/3XO1XW/label/ZRG3V2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_scenic",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/3DIIVU/3XO1XW/ZRG3V2"
            },
            "paint": {
                "text-color": "#CD6666",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/4HRGJ9/1OK1E1/label/NPOLMK",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_hospital",
            "filter": ["==", "_label_class", 0],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/4HRGJ9/1OK1E1/NPOLMK"
            },
            "paint": {
                "text-color": "#C93100",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "NHPQ9T/NHPQ9T/label/Q9XG8Z",
            "type": "symbol",
            "source": "esri",
            "source-layer": "subway_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 13.0667,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#EB552F",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/17XAT1/V028CI/label/V028CI",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_residential",
            "minzoom": 16,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12.0933,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.10254, 0],
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#A1A8B1",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1
            }
        }, {
            "id": "VHGGXU/118LP6/CFIT2B/label/K4QFCD",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_school",
            "filter": ["==", "_label_class", 0],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12.0933,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.10254, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/118LP6/CFIT2B/K4QFCD"
            },
            "paint": {
                "text-color": "#00578C",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1
            }
        }, {
            "id": "VHGGXU/6ACU9Z/GJZUGI/label/BE7CVS",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_interchange",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [0.8, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/6ACU9Z/GJZUGI/BE7CVS"
            },
            "paint": {
                "text-color": "#343434",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6ACU9Z/4EPGMD/label/QSNTKM",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transport_hub",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 15,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.11111, 0],
                "text-field": "{_name2}",
                "icon-image": "VHGGXU/6ACU9Z/4EPGMD/QSNTKM"
            },
            "paint": {
                "text-color": "#004DA8",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6ACU9Z/GJZUGI/label/P5NYLN",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_interchange",
            "filter": ["==", "_label_class", 0],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [0.1, 0],
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#343434",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6ACU9Z/4EPGMD/label/7I7YBR",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transport_hub",
            "filter": ["==", "_label_class", 0],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12.6667,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.05263, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/6ACU9Z/4EPGMD/7I7YBR"
            },
            "paint": {
                "text-color": "#004DA8",
                "text-halo-color": "#FEFEFE",
                "text-halo-width": 2
            }
        }, {
            "id": "VHGGXU/30FFIG/PUORHY/label/NCAEXR",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_subway_station",
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.19844, 0],
                "text-field": "{_name}",
                "text-allow-overlap": true,
                "text-optional": false
            },
            "paint": {
                "text-color": "#000000",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "VHGGXU/30FFIG/8452M4/label/HSOTH2",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transit_station",
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.22187, 0],
                "text-field": "{_name}",
                "text-allow-overlap": true,
                "text-optional": false
            },
            "paint": {
                "text-color": "#000000",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 2.66667
            }
        }, {
            "id": "VHGGXU/6ACU9Z/4EPGMD/label/4XQ1YX",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_transport_hub",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 13,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 12.6667,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1.05263, 0],
                "text-field": "{_name1}",
                "icon-image": "VHGGXU/6ACU9Z/4EPGMD/4XQ1YX"
            },
            "paint": {
                "text-color": "#004DA8",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6E832R/label/BEW3VK",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_gov",
            "filter": ["==", "_label_class2", 2],
            "minzoom": 14,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name2}",
                "icon-image": "VHGGXU/6E832R/BEW3VK"
            },
            "paint": {
                "text-color": "#A80000",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/PSBIOT/label/AB4KWY",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_county",
            "filter": ["==", "_label_class3", 3],
            "minzoom": 14,
            "maxzoom": 16,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "center",
                "text-field": "{_name3}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#343434",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/PSBIOT/label/JWB3XR",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_county",
            "filter": ["==", "_label_class", 0],
            "minzoom": 8,
            "maxzoom": 14,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 14,
                "text-anchor": "center",
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#4E4E4E",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/6E832R/label/NFQGMD",
            "type": "symbol",
            "source": "esri",
            "source-layer": "poi_gov",
            "filter": ["==", "_label_class", 0],
            "minzoom": 12,
            "maxzoom": 18,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 13.3333,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": [1, 0],
                "text-field": "{_name}",
                "icon-image": "VHGGXU/6E832R/NFQGMD"
            },
            "paint": {
                "text-color": "#A80000",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/label/TIVGUX",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_city",
            "filter": ["==", "_label_class1", 1],
            "minzoom": 6,
            "maxzoom": 12,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 14,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": {
                    "property": "_symbol",
                    "type": "categorical",
                    "default": [0.0952381, 0],
                    "stops": [
                        [0, [0.52381, 0]],
                        [1, [0.41917, 0]]
                    ]
                },
                "text-field": "{_name1}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0A0A0A",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "VHGGXU/IVWZ7E/A7ENPR/label/ZC4FTA",
            "type": "symbol",
            "source": "esri",
            "source-layer": "place_city",
            "filter": ["==", "_label_class", 0],
            "minzoom": 6,
            "maxzoom": 12,
            "layout": {
                "text-font": ["SimHei Regular"],
                "text-size": 16,
                "text-anchor": "left",
                "text-justify": "left",
                "text-offset": {
                    "property": "_symbol",
                    "type": "categorical",
                    "default": [0.5, 0],
                    "stops": [
                        [0, [0.875, 0]],
                        [1, [0.783441, 0]]
                    ]
                },
                "text-field": "{_name}",
                "text-optional": false
            },
            "paint": {
                "text-color": "#0A0A0A",
                "text-halo-color": "#FFFFFF",
                "text-halo-width": 1.33333
            }
        }, {
            "id": "O7I458/B1URZX/label/1E4WKN",
            "type": "symbol",
            "source": "esri",
            "source-layer": "road_arterial_label",
            "filter": ["==", "_label_class", 1],
            "minzoom": 11,
            "maxzoom": 16,
            "layout": {
                "symbol-placement": "line",
                "symbol-spacing": 1000,
                "text-font": ["SimHei Regular"],
                "text-size": 12,
                "text-letter-spacing": 0.01,
                "text-field": "{_name}",
                "text-optional": false,
                "text-writing-mode": ["vertical"]
            },
            "paint": {
                "text-color": "#68360D",
                "text-halo-color": "#FFF482",
                "text-halo-width": 1.33333
            }
        }]
};
