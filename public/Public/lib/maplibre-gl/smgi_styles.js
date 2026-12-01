window.SMGI_STYLES = {
  "dark": {
    "id": 853,
    "name": "暗黑",
    "style": {
      "version": 8,
      "name": "Basic",
      "metadata": {
        "maputnik:renderer": "mbgljs"
      },
      "pitch": 0,
      "sources": {
        "base": {
          "type": "vector",
          "scheme": "xyz",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/base/{z}/{x}/{y}"
          ]
        },
        "china_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_area/{z}/{x}/{y}"
          ]
        },
        "china_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_line/{z}/{x}/{y}"
          ]
        },
        "china_province_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_area/{z}/{x}/{y}"
          ]
        },
        "china_province_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_line/{z}/{x}/{y}"
          ]
        },
        "china_city_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_area/{z}/{x}/{y}"
          ]
        },
        "china_city_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_line/{z}/{x}/{y}"
          ]
        },
        "china_county_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_area/{z}/{x}/{y}"
          ]
        },
        "china_county_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_line/{z}/{x}/{y}"
          ]
        }
      },
      "glyphs": "/Public/fonts/{fontstack}/{range}.pbf",
      "layers": [
        {
          "id": "背景",
          "type": "background",
          "minzoom": 0,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "background-color": "rgba(103, 135, 187, 1)"
          }
        },
        {
          "id": "陆地",
          "type": "fill",
          "source": "base",
          "source-layer": "nationalarea",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(66, 77, 92, 1)"
          }
        },
        {
          "id": "岛屿",
          "type": "fill",
          "source": "base",
          "source-layer": "island",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(66, 77, 92, 1)"
          }
        },
        {
          "id": "植被覆盖面",
          "type": "fill",
          "source": "base",
          "source-layer": "landcover",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(78, 138, 95, 0.41)",
            "fill-outline-color": "rgba(188, 214, 205, 0)"
          }
        },
        {
          "id": "水系线",
          "type": "line",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 2,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            2,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "黄河",
                "玛曲",
                "长江",
                "通天河",
                "金沙江",
                "川江",
                "荆江",
                "扬子江"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              11,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(63, 100, 142, 1)",
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              1,
              10,
              2
            ],
            "line-opacity": 1
          }
        },
        {
          "id": "面积大于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(56, 90, 128, 0.98)"
          }
        },
        {
          "id": "面积小于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(56, 90, 128, 1)"
          }
        },
        {
          "id": "县级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "districts_lines",
          "minzoom": 9,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(75, 85, 103, 1)",
            "line-width": 1
          }
        },
        {
          "id": "地级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "cities_lines",
          "minzoom": 6,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(75, 85, 103, 1)",
            "line-width": 1.5
          }
        },
        {
          "id": "省级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "provinces_lines",
          "minzoom": 3,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(88, 100, 119, 1)",
            "line-width": 1.5
          }
        },
        {
          "id": "国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              9,
              false,
              true
            ],
            7,
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              [
                9,
                65
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(145, 146, 152, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "未定国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "match",
            [
              "get",
              "adm0_state"
            ],
            9,
            true,
            false
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(145, 146, 152, 1)",
            "line-width": 2.5,
            "line-dasharray": [
              2,
              1
            ]
          }
        },
        {
          "id": "中朝跳绘线",
          "type": "line",
          "source": "base",
          "source-layer": "china_north_korea_lines",
          "minzoom": 7,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(145, 146, 152, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "铁路_0",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              12,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-color": "rgba(90, 113, 140, 1)"
          }
        },
        {
          "id": "铁路_1",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-dasharray": [
              4,
              4
            ],
            "line-color": "#bfbfbf"
          }
        },
        {
          "id": "其他道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(55, 93, 121, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              3
            ],
            "line-opacity": 0.1
          }
        },
        {
          "id": "其他道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(123, 148, 148, 1)",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 0.1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              2
            ]
          }
        },
        {
          "id": "次要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(55, 93, 121, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              2,
              13,
              5
            ],
            "line-opacity": 0.1
          }
        },
        {
          "id": "次要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(123, 148, 148, 1)",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 0.1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              13,
              2.5
            ]
          }
        },
        {
          "id": "城市主要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(55, 93, 121, 0.79)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              1,
              10,
              2.5,
              12,
              5.5,
              14,
              9
            ],
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "城市主要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(123, 148, 148, 0.79)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0.5,
              9,
              1,
              10,
              1.5,
              12,
              3,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "城市快速道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(55, 93, 121, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              1.5,
              10,
              3.5,
              12,
              7,
              14,
              9
            ]
          }
        },
        {
          "id": "城市快速道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(123, 148, 148, 1)",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              1,
              10,
              2,
              12,
              5,
              14,
              7
            ]
          }
        },
        {
          "id": "省道_0",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(55, 93, 121, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              4,
              10,
              6,
              12,
              7,
              14,
              9
            ],
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-opacity": 0.5
          }
        },
        {
          "id": "省道_1",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(123, 148, 148, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              1.5,
              10,
              2.5,
              12,
              4,
              14,
              6
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 0.5
          }
        },
        {
          "id": "国道_0",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(55, 93, 121, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              3.5,
              10,
              4.5,
              12,
              6.5,
              14,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-opacity": 0.5
          }
        },
        {
          "id": "国道_1",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(123, 148, 148, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              4,
              12,
              6,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 0.5
          }
        },
        {
          "id": "高速公路_0",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(54, 126, 175, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0.3,
              6,
              0.8,
              7,
              1.5,
              8,
              2.5,
              10,
              3.5,
              12,
              6,
              14,
              9,
              15,
              11
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "高速公路_1",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(123, 148, 148, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0,
              7,
              1,
              8,
              2,
              10,
              3,
              12,
              5,
              14,
              8,
              15,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "建筑面",
          "type": "fill",
          "source": "base",
          "source-layer": "buildings",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(146, 156, 156, 0.8)",
            "fill-outline-color": "rgba(146, 156, 156, 0.31)",
            "fill-opacity": 0.5
          }
        },
        {
          "id": "地铁",
          "type": "line",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "bevel",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-gap-width": 0,
            "line-color": "rgba(150, 160, 78, 0.74)",
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              15,
              1.8
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              0.7,
              11,
              1
            ]
          }
        },
        {
          "id": "水系线_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              10,
              9,
              12,
              13
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 400,
            "text-padding": 100,
            "text-letter-spacing": 4
          },
          "paint": {
            "text-color": "rgba(255, 255, 255, 1)",
            "text-halo-color": "rgba(57, 87, 117, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积小于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 4,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              13,
              10
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(255, 255, 255, 1)",
            "text-halo-color": "rgba(57, 87, 117, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积大于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              8,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(255, 255, 255, 1)",
            "text-halo-color": "rgba(57, 87, 117, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "首都",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 2,
          "maxzoom": 13,
          "filter": [
            "match",
            [
              "get",
              "type"
            ],
            [
              "首都"
            ],
            true,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": true,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-justify": "auto",
            "text-anchor": [
              "step",
              [
                "zoom"
              ],
              "bottom",
              4,
              "left",
              5,
              "bottom"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              0.5,
              3,
              0.7,
              4,
              0.8,
              5,
              0.9
            ],
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "icon-anchor": "center",
            "text-padding": 0,
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              4,
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ],
              5,
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ]
            ],
            "icon-image": "首都",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              10,
              3,
              11,
              4,
              12,
              5,
              13
            ]
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-width": 1,
            "text-halo-blur": 1,
            "text-halo-color": "rgba(88, 88, 87, 1)"
          }
        },
        {
          "id": "国名",
          "type": "symbol",
          "source": "base",
          "source-layer": "china",
          "minzoom": 0,
          "maxzoom": 4,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "center",
            "text-offset": [
              0,
              0
            ],
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              0,
              6,
              2,
              16
            ],
            "text-keep-upright": false
          },
          "paint": {
            "text-color": "rgba(189, 59, 59, 1)",
            "text-halo-color": "rgba(88, 51, 51, 0.3)",
            "text-halo-width": 2
          }
        },
        {
          "id": "出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "door",
          "minzoom": 18,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "出入口_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "火车站出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway_door",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0.1,
                0.9
              ]
            ],
            "icon-image": "火车站出入口_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "收费站",
          "type": "symbol",
          "source": "base",
          "source-layer": "toll_station",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1,
                0
              ]
            ],
            "icon-image": "收费站_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "高速服务区",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "高速服务区_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "培训机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "training_institution",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "bottom",
            "text-offset": [
              "literal",
              [
                0,
                -0.9
              ]
            ],
            "icon-image": "培训机构_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "停车场",
          "type": "symbol",
          "source": "base",
          "source-layer": "parking",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "停车场_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他交通设施",
          "type": "symbol",
          "source": "base",
          "source-layer": "other_traffic",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他交通设施_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "金融服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "finance",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "金融服务_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "汽车服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "auto_service",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "汽车服务_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "餐饮",
          "type": "symbol",
          "source": "base",
          "source-layer": "food",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "餐饮_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "自助银行",
          "type": "symbol",
          "source": "base",
          "source-layer": "atm",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "自助银行_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "education",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他教育_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "休闲娱乐",
          "type": "symbol",
          "source": "base",
          "source-layer": "entertainment",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "休闲娱乐_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "酒店",
          "type": "symbol",
          "source": "base",
          "source-layer": "hotel",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0.1
              ]
            ],
            "icon-image": "酒店_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "文化媒体",
          "type": "symbol",
          "source": "base",
          "source-layer": "cultural_medial",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1.1,
                0
              ]
            ],
            "icon-image": "文化媒体_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加油站",
          "type": "symbol",
          "source": "base",
          "source-layer": "gas_station",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                1,
                -0.1
              ]
            ],
            "text-anchor": "left",
            "icon-image": "加油站_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加气站",
          "type": "symbol",
          "source": "base",
          "source-layer": "cng",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "text-anchor": "top",
            "icon-optional": false,
            "icon-image": "加气站_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公共厕所",
          "type": "symbol",
          "source": "base",
          "source-layer": "toilet",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公共厕所_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "生活服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "daily_life_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            16,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "生活服务;其他"
              ],
              false,
              true
            ],
            18,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "生活服务_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公司",
          "type": "symbol",
          "source": "base",
          "source-layer": "corporations",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公司_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "幼儿教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "children_education",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "幼儿教育_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "住宅小区",
          "type": "symbol",
          "source": "base",
          "source-layer": "residence",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            15,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区"
              ],
              true,
              false
            ],
            16,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区",
                "住宅小区（宿舍）"
              ],
              true,
              false
            ],
            17,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "住宅小区_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2,
            "icon-opacity": [
              "step",
              [
                "zoom"
              ],
              1,
              17,
              0
            ]
          }
        },
        {
          "id": "客运汽车站",
          "type": "symbol",
          "source": "base",
          "source-layer": "coach",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "客运汽车站_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "购物",
          "type": "symbol",
          "source": "base",
          "source-layer": "shopping",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-rotation-alignment": "viewport",
            "text-max-width": 30,
            "symbol-spacing": 20,
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                1
              ]
            ],
            "icon-image": "购物_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "中小学",
          "type": "symbol",
          "source": "base",
          "source-layer": "primary_junior_school",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-size": 0.85,
            "icon-image": "中小学_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公检法",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_gongjianfa_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人民检察院",
                  "高级法院",
                  "省公安厅"
                ],
                true,
                false
              ],
              14,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "公检法_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "图书馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "library",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.85,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "图书馆_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "组织机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zuzhijigou",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            14,
            [
              "match",
              [
                "get",
                "show_tag"
              ],
              [
                "大使馆",
                "涉外机构",
                "海关"
              ],
              true,
              false
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "组织机构_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "旅游景点",
          "type": "symbol",
          "source": "base",
          "source-layer": "tourist_attraction",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            11,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "A级景区"
              ],
              true,
              false
            ],
            12,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "旅游景点;公园"
              ],
              true,
              false
            ],
            15,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 0.9,
            "icon-image": "旅游景点_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "医疗机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "medical_institution",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              15
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "三甲医院"
                ],
                true,
                false
              ],
              15,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 0.8,
            "icon-image": "医疗机构_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "港口码头",
          "type": "symbol",
          "source": "base",
          "source-layer": "port",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10.5,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "港口码头_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(74, 88, 87, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "大学",
          "type": "symbol",
          "source": "base",
          "source-layer": "universities",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            13,
            [
              "!",
              [
                "in",
                "-",
                [
                  "get",
                  "name"
                ]
              ]
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "大学_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "icon-opacity": 0.9,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "展览馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "exhibition",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "展览馆_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "美术馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "art_gallery",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "美术馆_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "科技馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "science_museum",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "科技馆_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "政府",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zhengfu_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              15,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "街道办",
                  "区县政府",
                  "县人大",
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              16,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.8
              ]
            ],
            "icon-image": "政府_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "icon-opacity": 0.8,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "自然地物",
          "type": "symbol",
          "source": "base",
          "source-layer": "natural_objects",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            12,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "好像是错",
                "ABS管FRPP管PVC管",
                "快乐从鼻尖到鼻尾尖"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                0
              ]
            ],
            "icon-image": "自然地物_常规版"
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "机场",
          "type": "symbol",
          "source": "base",
          "source-layer": "airport",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "left",
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-offset": [
              0.8,
              0
            ],
            "icon-image": "机场_常规版",
            "icon-size": 0.9
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(74, 88, 87, 1)"
          }
        },
        {
          "id": "_铁路",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.5,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(0, 0, 0, 1)",
            "text-halo-color": "rgba(245, 229, 229, 0.92)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市主要道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.2,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              12,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(123, 148, 148, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市快速道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              13,
              11,
              14,
              12
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-width": 2,
            "text-halo-color": "rgba(123, 148, 148, 1)"
          }
        },
        {
          "id": "_省道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.2
              ]
            ],
            "text-padding": 50,
            "text-size": 10,
            "icon-image": "道路编码牌",
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(69, 76, 76, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "_国道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.1
              ]
            ],
            "text-padding": 50,
            "icon-image": "道路编码牌",
            "icon-size": 1.3,
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(69, 76, 76, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "_高速公路0",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 7,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "center",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.05,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0.2
              ]
            ],
            "icon-text-fit": "both",
            "icon-ignore-placement": false,
            "icon-optional": false,
            "icon-keep-upright": true,
            "icon-image": "道路编码牌",
            "text-anchor": "center",
            "icon-padding": 50,
            "text-optional": false,
            "icon-anchor": "center",
            "icon-size": 1.1,
            "icon-offset": [
              0,
              0
            ],
            "symbol-spacing": 200,
            "icon-rotation-alignment": "viewport",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(69, 76, 76, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "行政村",
          "type": "symbol",
          "source": "base",
          "source-layer": "village",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-size": 0.4,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(201, 214, 214, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "乡镇行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "town",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "县级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "districts_points",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 12,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-padding": 20,
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-width": 1,
            "text-halo-blur": 1,
            "text-halo-color": "rgba(88, 88, 87, 1)"
          }
        },
        {
          "id": "_地铁",
          "type": "symbol",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": [
              "case",
              [
                "in",
                "地铁",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                2
              ],
              [
                "in",
                "轨道交通",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                4
              ],
              [
                "get",
                "linename"
              ]
            ],
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              10,
              15,
              10,
              16,
              10
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 110,
            "text-letter-spacing": 0.5
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(167, 173, 124, 0.53)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.2,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              11,
              10,
              12,
              11,
              13,
              12
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(123, 148, 148, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.2,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(123, 148, 148, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路1",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 1,
            "text-size": 12.5,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 100,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 500
          },
          "paint": {
            "text-color": "#FFFFFF",
            "text-halo-color": "rgba(123, 148, 148, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "地级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "省会"
              ],
              true,
              false
            ],
            6,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 13,
            "text-justify": "auto",
            "text-anchor": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              "bottom",
              "left"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-size": 1,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ]
            ],
            "text-padding": 0
          },
          "paint": {
            "text-color": "rgba(25, 30, 43, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-width": 1,
            "text-halo-blur": 1,
            "text-halo-color": "hsl(210, 74%, 97%)"
          }
        },
        {
          "id": "特别行政区指示线",
          "type": "line",
          "source": "base",
          "source-layer": "tbxzq",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(154, 154, 154, 1)",
            "line-width": 1
          }
        },
        {
          "id": "省级行政区",
          "type": "symbol",
          "source": "base",
          "source-layer": "provinces_points",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            4,
            true,
            5,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "重庆市",
                "上海市",
                "天津市"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "text-field": "{name}",
            "text-size": 13,
            "text-font": [
              "方正粗圆_GBK"
            ],
            "visibility": "visible",
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1.5
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0,
                    -2
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    5,
                    0
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    2
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              5,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    7,
                    0.5
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    3.8
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              6,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    11,
                    1.7
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    -1,
                    7.5
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(194, 198, 208, 1)",
            "text-halo-width": 1
          }
        }
      ],
      "created": "2017-10-11T09:09:00.619Z",
      "id": "cj8mtcuh1771y2sn4q4ane73j",
      "modified": "2017-10-11T09:09:00.619Z",
      "owner": "lipinggis",
      "visibility": "private",
      "draft": false
    }
  },
  "standard": {
    "id": 852,
    "name": "标准",
    "style": {
      "version": 8,
      "name": "Basic",
      "metadata": {
        "maputnik:renderer": "mbgljs"
      },
      "pitch": 0,
      "sources": {
        "base": {
          "type": "vector",
          "scheme": "xyz",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/base/{z}/{x}/{y}"
          ]
        },
        "china_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_area/{z}/{x}/{y}"
          ]
        },
        "china_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_line/{z}/{x}/{y}"
          ]
        },
        "china_province_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_area/{z}/{x}/{y}"
          ]
        },
        "china_province_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_line/{z}/{x}/{y}"
          ]
        },
        "china_city_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_area/{z}/{x}/{y}"
          ]
        },
        "china_city_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_line/{z}/{x}/{y}"
          ]
        },
        "china_county_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_area/{z}/{x}/{y}"
          ]
        },
        "china_county_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_line/{z}/{x}/{y}"
          ]
        }
      },
      "glyphs": "/Public/fonts/{fontstack}/{range}.pbf",
      "layers": [
        {
          "id": "背景",
          "type": "background",
          "minzoom": 0,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "background-color": "rgba(213, 192, 171, 1)",
            "background-opacity": 0.4
          }
        },
        {
          "id": "陆地",
          "type": "fill",
          "source": "base",
          "source-layer": "nationalarea",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(239, 254, 251, 1)",
            "fill-outline-color": "rgba(188, 214, 205, 0)"
          }
        },
        {
          "id": "岛屿",
          "type": "fill",
          "source": "base",
          "source-layer": "island",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(239, 254, 251, 1)",
            "fill-outline-color": "rgba(188, 214, 205, 0)"
          }
        },
        {
          "id": "植被覆盖面",
          "type": "fill",
          "source": "base",
          "source-layer": "landcover",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(183, 223, 202, 1)",
            "fill-outline-color": "rgba(188, 214, 205, 0)"
          }
        },
        {
          "id": "水系线",
          "type": "line",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 2,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            2,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "黄河",
                "玛曲",
                "长江",
                "通天河",
                "金沙江",
                "川江",
                "荆江",
                "扬子江"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              11,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(132, 178, 226, 1)",
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              1,
              10,
              2
            ],
            "line-opacity": 0.9
          }
        },
        {
          "id": "面积大于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(153, 205, 216, 1)"
          }
        },
        {
          "id": "面积小于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(153, 205, 216, 1)"
          }
        },
        {
          "id": "县级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "districts_lines",
          "minzoom": 9,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#BCD6CD",
            "line-width": 1
          }
        },
        {
          "id": "地级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "cities_lines",
          "minzoom": 6,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#BCD6CD",
            "line-width": 1.5
          }
        },
        {
          "id": "省级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "provinces_lines",
          "minzoom": 3,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#BCD6CD",
            "line-width": 1.5
          }
        },
        {
          "id": "国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              9,
              false,
              true
            ],
            7,
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              [
                9,
                65
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(149, 179, 165, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "未定国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "match",
            [
              "get",
              "adm0_state"
            ],
            9,
            true,
            false
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(149, 179, 165, 1)",
            "line-width": 2.5,
            "line-dasharray": [
              2,
              1
            ]
          }
        },
        {
          "id": "中朝跳绘线",
          "type": "line",
          "source": "base",
          "source-layer": "china_north_korea_lines",
          "minzoom": 7,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(149, 179, 165, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "铁路_0",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              12,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-color": "rgba(123, 114, 114, 0.9)"
          }
        },
        {
          "id": "铁路_1",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-dasharray": [
              4,
              4
            ],
            "line-color": "rgba(216, 216, 216, 1)"
          }
        },
        {
          "id": "其他道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#C0C0C0",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              3
            ]
          }
        },
        {
          "id": "其他道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E5E5E5",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              2
            ]
          }
        },
        {
          "id": "次要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#C0C0C0",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              2,
              13,
              5
            ]
          }
        },
        {
          "id": "次要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E5E5E5",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              13,
              2.5
            ]
          }
        },
        {
          "id": "城市主要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#C0C0C0",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              1,
              10,
              2.5,
              12,
              5.5,
              14,
              9
            ],
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "城市主要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E5E5E5",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0.5,
              9,
              1,
              10,
              1.5,
              12,
              3,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "城市快速道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#C0C0C0",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              1.5,
              10,
              3.5,
              12,
              7,
              14,
              9
            ]
          }
        },
        {
          "id": "城市快速道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E5E5E5",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              1,
              10,
              2,
              12,
              5,
              14,
              7
            ]
          }
        },
        {
          "id": "省道_0",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(160, 160, 160, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              3,
              10,
              4.5,
              12,
              6,
              14,
              9
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "省道_1",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(249, 249, 249, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              3,
              12,
              5,
              14,
              6
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "国道_0",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(122, 121, 121, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              3.5,
              10,
              4.5,
              12,
              6.5,
              14,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "国道_1",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(243, 243, 243, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              4,
              12,
              6,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "高速公路_0",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(122, 121, 121, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0.3,
              6,
              0.8,
              7,
              1.5,
              8,
              2.5,
              10,
              3.5,
              12,
              6,
              14,
              9,
              15,
              11
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "高速公路_1",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#FFFFFF",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0,
              7,
              1,
              8,
              2,
              10,
              3,
              12,
              5,
              14,
              8,
              15,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "建筑面",
          "type": "fill",
          "source": "base",
          "source-layer": "buildings",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(255, 255, 255, 1)",
            "fill-outline-color": "rgba(210, 210, 210, 1)"
          }
        },
        {
          "id": "地铁",
          "type": "line",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "bevel",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": [
              "get",
              "colours"
            ],
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              15,
              1.8
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              0.2,
              11,
              0.7
            ]
          }
        },
        {
          "id": "水系线_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              10,
              9,
              12,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 400,
            "text-padding": 100,
            "text-letter-spacing": 4
          },
          "paint": {
            "text-color": "rgba(28, 129, 144, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积小于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 4,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              13,
              10
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(28, 129, 144, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积大于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              8,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(28, 129, 144, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "首都",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 2,
          "maxzoom": 13,
          "filter": [
            "match",
            [
              "get",
              "type"
            ],
            [
              "首都"
            ],
            true,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": true,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-justify": "auto",
            "text-anchor": [
              "step",
              [
                "zoom"
              ],
              "bottom",
              4,
              "left",
              5,
              "bottom"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              0.5,
              3,
              0.7,
              4,
              0.8,
              5,
              0.9
            ],
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "icon-anchor": "center",
            "text-padding": 0,
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              4,
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ],
              5,
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ]
            ],
            "icon-image": "首都",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              10,
              3,
              11,
              4,
              12,
              5,
              13
            ]
          },
          "paint": {
            "text-color": "rgba(189, 55, 18, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "rgba(243, 243, 243, 1)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "国名",
          "type": "symbol",
          "source": "base",
          "source-layer": "china",
          "minzoom": 0,
          "maxzoom": 4,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "center",
            "text-offset": [
              0,
              0
            ],
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              0,
              6,
              2,
              16
            ],
            "text-keep-upright": false
          },
          "paint": {
            "text-color": "rgba(189, 59, 59, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "door",
          "minzoom": 18,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "出入口_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "火车站出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway_door",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0.1,
                0.9
              ]
            ],
            "icon-image": "火车站出入口_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "收费站",
          "type": "symbol",
          "source": "base",
          "source-layer": "toll_station",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1,
                0
              ]
            ],
            "icon-image": "收费站_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "高速服务区",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "高速服务区_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "培训机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "training_institution",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "bottom",
            "text-offset": [
              "literal",
              [
                0,
                -0.9
              ]
            ],
            "icon-image": "培训机构_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "停车场",
          "type": "symbol",
          "source": "base",
          "source-layer": "parking",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "停车场_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他交通设施",
          "type": "symbol",
          "source": "base",
          "source-layer": "other_traffic",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他交通设施_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "金融服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "finance",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "金融服务_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "汽车服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "auto_service",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "汽车服务_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "餐饮",
          "type": "symbol",
          "source": "base",
          "source-layer": "food",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.7
              ]
            ],
            "icon-image": "餐饮_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "自助银行",
          "type": "symbol",
          "source": "base",
          "source-layer": "atm",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "自助银行_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "education",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他教育_标准版"
          },
          "paint": {
            "text-color": "rgba(116, 125, 127, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "休闲娱乐",
          "type": "symbol",
          "source": "base",
          "source-layer": "entertainment",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "休闲娱乐_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "酒店",
          "type": "symbol",
          "source": "base",
          "source-layer": "hotel",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "酒店_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "文化媒体",
          "type": "symbol",
          "source": "base",
          "source-layer": "cultural_medial",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1.1,
                0
              ]
            ],
            "icon-image": "文化媒体_标准版"
          },
          "paint": {
            "text-color": "rgba(103, 108, 113, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加油站",
          "type": "symbol",
          "source": "base",
          "source-layer": "gas_station",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                1,
                -0.1
              ]
            ],
            "text-anchor": "left",
            "icon-image": "加油站_标准版"
          },
          "paint": {
            "text-color": "rgba(83, 87, 96, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加气站",
          "type": "symbol",
          "source": "base",
          "source-layer": "cng",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "text-anchor": "top",
            "icon-optional": false,
            "icon-image": "加气站_标准版"
          },
          "paint": {
            "text-color": "rgba(83, 87, 96, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公共厕所",
          "type": "symbol",
          "source": "base",
          "source-layer": "toilet",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公共厕所_标准版"
          },
          "paint": {
            "text-color": "rgba(83, 87, 96, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "生活服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "daily_life_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            16,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "生活服务;其他"
              ],
              false,
              true
            ],
            18,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "生活服务_标准版"
          },
          "paint": {
            "text-color": "rgba(81, 88, 94, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公司",
          "type": "symbol",
          "source": "base",
          "source-layer": "corporations",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公司_标准版"
          },
          "paint": {
            "text-color": "rgba(81, 88, 94, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "幼儿教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "children_education",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "幼儿教育_标准版"
          },
          "paint": {
            "text-color": "rgba(81, 88, 94, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "住宅小区",
          "type": "symbol",
          "source": "base",
          "source-layer": "residence",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            15,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区"
              ],
              true,
              false
            ],
            16,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区",
                "住宅小区（宿舍）"
              ],
              true,
              false
            ],
            17,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "住宅小区_标准版"
          },
          "paint": {
            "text-color": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                "rgba(81, 88, 94, 1)"
              ],
              17,
              [
                "literal",
                "rgba(177, 177, 191, 1)"
              ]
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": [
              "step",
              [
                "zoom"
              ],
              1,
              17,
              0
            ]
          }
        },
        {
          "id": "客运汽车站",
          "type": "symbol",
          "source": "base",
          "source-layer": "coach",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "客运汽车站_标准版"
          },
          "paint": {
            "text-color": "rgba(81, 88, 94, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "购物",
          "type": "symbol",
          "source": "base",
          "source-layer": "shopping",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-rotation-alignment": "viewport",
            "text-max-width": 30,
            "symbol-spacing": 20,
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                1
              ]
            ],
            "icon-image": "购物_标准版"
          },
          "paint": {
            "text-color": "rgba(81, 88, 94, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "中小学",
          "type": "symbol",
          "source": "base",
          "source-layer": "primary_junior_school",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-size": 1,
            "icon-image": "中小学_标准版"
          },
          "paint": {
            "text-color": "rgba(81, 88, 94, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公检法",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_gongjianfa_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人民检察院",
                  "高级法院",
                  "省公安厅"
                ],
                true,
                false
              ],
              14,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "公检法_标准版"
          },
          "paint": {
            "text-color": "rgba(47, 53, 53, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "图书馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "library",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "图书馆_标准版",
            "icon-size": 1
          },
          "paint": {
            "text-color": "rgba(47, 53, 53, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "组织机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zuzhijigou",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            14,
            [
              "match",
              [
                "get",
                "show_tag"
              ],
              [
                "大使馆",
                "涉外机构",
                "海关"
              ],
              true,
              false
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "组织机构_标准版"
          },
          "paint": {
            "text-color": "rgba(47, 53, 53, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "旅游景点",
          "type": "symbol",
          "source": "base",
          "source-layer": "tourist_attraction",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            11,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "A级景区"
              ],
              true,
              false
            ],
            12,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "旅游景点;公园"
              ],
              true,
              false
            ],
            15,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 0.9,
            "icon-image": "旅游景点_标准版"
          },
          "paint": {
            "text-color": "rgba(116, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "医疗机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "medical_institution",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              15
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "三甲医院"
                ],
                true,
                false
              ],
              15,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 1,
            "icon-image": "医疗机构_标准版"
          },
          "paint": {
            "text-color": "rgba(79, 79, 88, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "港口码头",
          "type": "symbol",
          "source": "base",
          "source-layer": "port",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "港口码头_标准版"
          },
          "paint": {
            "text-color": "rgba(79, 79, 88, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "大学",
          "type": "symbol",
          "source": "base",
          "source-layer": "universities",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            13,
            [
              "!",
              [
                "in",
                "-",
                [
                  "get",
                  "name"
                ]
              ]
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "大学_标准版"
          },
          "paint": {
            "text-color": "rgba(85, 87, 90, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.9
          }
        },
        {
          "id": "展览馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "exhibition",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                -0.1
              ]
            ],
            "icon-image": "展览馆_标准版"
          },
          "paint": {
            "text-color": "rgba(69, 73, 82, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "美术馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "art_gallery",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                -0.1
              ]
            ],
            "icon-image": "美术馆_标准版"
          },
          "paint": {
            "text-color": "rgba(69, 73, 82, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "科技馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "science_museum",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              13,
              10,
              15,
              12
            ],
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.7,
                -0.1
              ]
            ],
            "icon-image": "科技馆_标准版"
          },
          "paint": {
            "text-color": "rgba(69, 73, 82, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "政府",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zhengfu_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              15,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "街道办",
                  "区县政府",
                  "县人大",
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              16,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.7
              ]
            ],
            "icon-image": "政府_标准版"
          },
          "paint": {
            "text-color": "rgba(90, 96, 96, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.9
          }
        },
        {
          "id": "自然地物",
          "type": "symbol",
          "source": "base",
          "source-layer": "natural_objects",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            12,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "好像是错",
                "ABS管FRPP管PVC管",
                "快乐从鼻尖到鼻尾尖"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                0
              ]
            ],
            "icon-image": "自然地物_标准版"
          },
          "paint": {
            "text-color": "rgba(47, 53, 53, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "机场",
          "type": "symbol",
          "source": "base",
          "source-layer": "airport",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "left",
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              0.8,
              0
            ],
            "icon-image": "机场_标准版"
          },
          "paint": {
            "text-color": "rgba(21, 83, 20, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_铁路",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市主要道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.2,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市快速道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.2
              ]
            ],
            "text-padding": 50,
            "text-size": 10,
            "icon-image": "道路编码牌",
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.1
              ]
            ],
            "text-padding": 50,
            "icon-image": "道路编码牌",
            "icon-size": 1.3,
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路0",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 7,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "center",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.05,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0.2
              ]
            ],
            "icon-text-fit": "both",
            "icon-ignore-placement": false,
            "icon-optional": false,
            "icon-keep-upright": true,
            "icon-image": "道路编码牌",
            "text-anchor": "center",
            "icon-padding": 50,
            "text-optional": false,
            "icon-anchor": "center",
            "icon-size": 1.1,
            "icon-offset": [
              0,
              0
            ],
            "symbol-spacing": 200,
            "icon-rotation-alignment": "viewport",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "行政村",
          "type": "symbol",
          "source": "base",
          "source-layer": "village",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "#2d9229",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "乡镇行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "town",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "#2d9229",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "县级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "districts_points",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 12,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-padding": 20,
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "#2d9229",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "_地铁",
          "type": "symbol",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": [
              "case",
              [
                "in",
                "地铁",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                2
              ],
              [
                "in",
                "轨道交通",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                4
              ],
              [
                "get",
                "linename"
              ]
            ],
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 110
          },
          "paint": {
            "text-color": [
              "get",
              "colours"
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.1,
            "text-size": 12,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路1",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 1,
            "text-size": 13,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 100,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 500
          },
          "paint": {
            "text-color": "rgba(123, 123, 131, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "地级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "省会"
              ],
              true,
              false
            ],
            6,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 13,
            "text-justify": "auto",
            "text-anchor": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              "bottom",
              "left"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ]
            ],
            "text-padding": 0
          },
          "paint": {
            "text-color": "#2d9229",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "特别行政区指示线",
          "type": "line",
          "source": "base",
          "source-layer": "tbxzq",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(154, 154, 154, 1)",
            "line-width": 1
          }
        },
        {
          "id": "省级行政区",
          "type": "symbol",
          "source": "base",
          "source-layer": "provinces_points",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            4,
            true,
            5,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "重庆市",
                "上海市",
                "天津市"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "text-field": "{name}",
            "text-size": 13,
            "text-font": [
              "方正粗圆_GBK"
            ],
            "visibility": "visible",
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1.5
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0,
                    -2
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    5,
                    0
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    2
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              5,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    7,
                    0.5
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    3.8
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              6,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    11,
                    1.7
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    -1,
                    7.5
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(38, 112, 35, 0.64)",
            "text-halo-color": "rgba(245, 241, 241, 1)",
            "text-halo-width": 1
          }
        }
      ],
      "created": "2017-10-11T09:09:00.619Z",
      "id": "cj8mtcuh1771y2sn4q4ane73j",
      "modified": "2017-10-11T09:09:00.619Z",
      "owner": "lipinggis",
      "visibility": "private",
      "draft": false
    }
  },
  "normal": {
    "id": 851,
    "name": "常规",
    "style": {
      "version": 8,
      "name": "Basic",
      "metadata": {
        "maputnik:renderer": "mbgljs"
      },
      "pitch": 0,
      "sources": {
        "base": {
          "type": "vector",
          "scheme": "xyz",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/base/{z}/{x}/{y}"
          ]
        },
        "china_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_area/{z}/{x}/{y}"
          ]
        },
        "china_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_line/{z}/{x}/{y}"
          ]
        },
        "china_province_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_area/{z}/{x}/{y}"
          ]
        },
        "china_province_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_line/{z}/{x}/{y}"
          ]
        },
        "china_city_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_area/{z}/{x}/{y}"
          ]
        },
        "china_city_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_line/{z}/{x}/{y}"
          ]
        },
        "china_county_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_area/{z}/{x}/{y}"
          ]
        },
        "china_county_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_line/{z}/{x}/{y}"
          ]
        }
      },
      "glyphs": "/Public/fonts/{fontstack}/{range}.pbf",
      "layers": [
        {
          "id": "背景",
          "type": "background",
          "minzoom": 0,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "background-color": "rgba(155,207,250, 1)"
          }
        },
        {
          "id": "陆地",
          "type": "fill",
          "source": "base",
          "source-layer": "nationalarea",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(245, 244, 238, 1)"
          }
        },
        {
          "id": "岛屿",
          "type": "fill",
          "source": "base",
          "source-layer": "island",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(245, 244, 238, 1)"
          }
        },
        {
          "id": "植被覆盖面",
          "type": "fill",
          "source": "base",
          "source-layer": "landcover",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(165, 210, 202, 1)",
            "fill-outline-color": "rgba(188, 214, 205, 0)"
          }
        },
        {
          "id": "水系线",
          "type": "line",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 2,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            2,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "黄河",
                "玛曲",
                "长江",
                "通天河",
                "金沙江",
                "川江",
                "荆江",
                "扬子江"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              11,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(132, 178, 226, 1)",
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              1,
              10,
              2
            ],
            "line-opacity": 0.7
          }
        },
        {
          "id": "面积大于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(153, 205, 216, 1)"
          }
        },
        {
          "id": "面积小于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(153, 205, 216, 1)"
          }
        },
        {
          "id": "县级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "districts_lines",
          "minzoom": 9,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#ACACB1",
            "line-width": 1
          }
        },
        {
          "id": "地级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "cities_lines",
          "minzoom": 6,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#ACACB1",
            "line-width": 1.5
          }
        },
        {
          "id": "省级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "provinces_lines",
          "minzoom": 3,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#ACACB1",
            "line-width": 1.5
          }
        },
        {
          "id": "国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              9,
              false,
              true
            ],
            7,
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              [
                9,
                65
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(151, 151, 152, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "未定国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "match",
            [
              "get",
              "adm0_state"
            ],
            9,
            true,
            false
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(151, 151, 152, 1)",
            "line-width": 2.5,
            "line-dasharray": [
              2,
              1
            ]
          }
        },
        {
          "id": "中朝跳绘线",
          "type": "line",
          "source": "base",
          "source-layer": "china_north_korea_lines",
          "minzoom": 7,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(151, 151, 152, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "铁路_0",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              12,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-color": "rgba(107, 105, 105, 0.8)"
          }
        },
        {
          "id": "铁路_1",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-dasharray": [
              4,
              4
            ],
            "line-color": "rgba(224, 220, 220, 0.6)"
          }
        },
        {
          "id": "其他道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#C0C0C0",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              3
            ]
          }
        },
        {
          "id": "其他道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E5E5E5",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              2
            ]
          }
        },
        {
          "id": "次要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "#DCD6A4",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              2,
              13,
              5
            ]
          }
        },
        {
          "id": "次要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E6E6B6",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              13,
              2.5
            ]
          }
        },
        {
          "id": "城市主要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(218, 216, 139, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              1,
              10,
              2.5,
              12,
              5.5,
              14,
              9
            ],
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "城市主要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(241, 231, 163, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0.5,
              9,
              1,
              10,
              1.5,
              12,
              3,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "城市快速道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(212, 205, 136, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              1.5,
              10,
              3.5,
              12,
              7,
              14,
              9
            ]
          }
        },
        {
          "id": "城市快速道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(222, 210, 47, 1)",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              1,
              10,
              2,
              12,
              5,
              14,
              7
            ]
          }
        },
        {
          "id": "省道_0",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(212, 211, 97, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              4,
              10,
              6,
              12,
              7,
              14,
              9
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "省道_1",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(234, 232, 116, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              1.5,
              10,
              2.5,
              12,
              4,
              14,
              6
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "国道_0",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(224, 153, 101, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              3.5,
              10,
              4.5,
              12,
              6.5,
              14,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "国道_1",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(228, 200, 136, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              4,
              12,
              6,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "高速公路_0",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(212, 116, 39, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0.3,
              6,
              0.8,
              7,
              1.5,
              8,
              2.5,
              10,
              3.5,
              12,
              6,
              14,
              9,
              15,
              11
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "高速公路_1",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(245,205,103,1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0,
              7,
              1,
              8,
              2,
              10,
              3,
              12,
              5,
              14,
              8,
              15,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "建筑面",
          "type": "fill",
          "source": "base",
          "source-layer": "buildings",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(255, 255, 255, 1)",
            "fill-outline-color": "rgba(210, 210, 210, 1)"
          }
        },
        {
          "id": "地铁",
          "type": "line",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "bevel",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": [
              "get",
              "colours"
            ],
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              15,
              1.8
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              0.3,
              11,
              0.7
            ]
          }
        },
        {
          "id": "水系线_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              10,
              9,
              12,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 400,
            "text-padding": 100,
            "text-letter-spacing": 4
          },
          "paint": {
            "text-color": "rgba(28, 129, 144, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积小于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 4,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              13,
              10
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(28, 129, 144, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积大于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              8,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(28, 129, 144, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "首都",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 2,
          "maxzoom": 13,
          "filter": [
            "match",
            [
              "get",
              "type"
            ],
            [
              "首都"
            ],
            true,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": true,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-justify": "auto",
            "text-anchor": [
              "step",
              [
                "zoom"
              ],
              "bottom",
              4,
              "left",
              5,
              "bottom"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              0.5,
              3,
              0.7,
              4,
              0.8,
              5,
              0.9
            ],
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "icon-anchor": "center",
            "text-padding": 0,
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              4,
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ],
              5,
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ]
            ],
            "icon-image": "首都",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              10,
              3,
              11,
              4,
              12,
              5,
              13
            ]
          },
          "paint": {
            "text-color": "rgba(189, 55, 18, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "rgba(243, 243, 243, 1)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "国名",
          "type": "symbol",
          "source": "base",
          "source-layer": "china",
          "minzoom": 0,
          "maxzoom": 4,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "center",
            "text-offset": [
              0,
              0
            ],
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              0,
              6,
              2,
              16
            ],
            "text-keep-upright": false
          },
          "paint": {
            "text-color": "rgba(189, 59, 59, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "door",
          "minzoom": 18,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "出入口_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "火车站出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway_door",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0.1,
                0.9
              ]
            ],
            "icon-image": "火车站出入口_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "收费站",
          "type": "symbol",
          "source": "base",
          "source-layer": "toll_station",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1,
                0
              ]
            ],
            "icon-image": "收费站_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "高速服务区",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "高速服务区_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "培训机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "training_institution",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "bottom",
            "text-offset": [
              "literal",
              [
                0,
                -0.9
              ]
            ],
            "icon-image": "培训机构_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "停车场",
          "type": "symbol",
          "source": "base",
          "source-layer": "parking",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "停车场_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他交通设施",
          "type": "symbol",
          "source": "base",
          "source-layer": "other_traffic",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他交通设施_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "金融服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "finance",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "金融服务_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "汽车服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "auto_service",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "汽车服务_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "餐饮",
          "type": "symbol",
          "source": "base",
          "source-layer": "food",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.7
              ]
            ],
            "icon-image": "餐饮_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "自助银行",
          "type": "symbol",
          "source": "base",
          "source-layer": "atm",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "自助银行_常规版"
          },
          "paint": {
            "text-color": "rgba(85, 90, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "education",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他教育_常规版"
          },
          "paint": {
            "text-color": "rgba(70, 66, 66, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "休闲娱乐",
          "type": "symbol",
          "source": "base",
          "source-layer": "entertainment",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "休闲娱乐_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "酒店",
          "type": "symbol",
          "source": "base",
          "source-layer": "hotel",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "酒店_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "文化媒体",
          "type": "symbol",
          "source": "base",
          "source-layer": "cultural_medial",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1.1,
                0
              ]
            ],
            "icon-image": "文化媒体_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加油站",
          "type": "symbol",
          "source": "base",
          "source-layer": "gas_station",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                1,
                -0.1
              ]
            ],
            "text-anchor": "left",
            "icon-image": "加油站_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加气站",
          "type": "symbol",
          "source": "base",
          "source-layer": "cng",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "text-anchor": "top",
            "icon-optional": false,
            "icon-image": "加气站_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公共厕所",
          "type": "symbol",
          "source": "base",
          "source-layer": "toilet",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公共厕所_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "生活服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "daily_life_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            16,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "生活服务;其他"
              ],
              false,
              true
            ],
            18,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "生活服务_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公司",
          "type": "symbol",
          "source": "base",
          "source-layer": "corporations",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公司_常规版",
            "icon-size": 0.9
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "幼儿教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "children_education",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "幼儿教育_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "住宅小区",
          "type": "symbol",
          "source": "base",
          "source-layer": "residence",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            15,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区"
              ],
              true,
              false
            ],
            16,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区",
                "住宅小区（宿舍）"
              ],
              true,
              false
            ],
            17,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "住宅小区_常规版"
          },
          "paint": {
            "text-color": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                "rgba(81, 88, 94, 1)"
              ],
              17,
              [
                "literal",
                "rgba(177, 177, 191, 1)"
              ]
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": [
              "step",
              [
                "zoom"
              ],
              1,
              17,
              0
            ]
          }
        },
        {
          "id": "客运汽车站",
          "type": "symbol",
          "source": "base",
          "source-layer": "coach",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "客运汽车站_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "购物",
          "type": "symbol",
          "source": "base",
          "source-layer": "shopping",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-rotation-alignment": "viewport",
            "text-max-width": 30,
            "symbol-spacing": 20,
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                1
              ]
            ],
            "icon-image": "购物_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "中小学",
          "type": "symbol",
          "source": "base",
          "source-layer": "primary_junior_school",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-size": 1,
            "icon-image": "中小学_常规版"
          },
          "paint": {
            "text-color": "rgba(47, 48, 49, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公检法",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_gongjianfa_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人民检察院",
                  "高级法院",
                  "省公安厅"
                ],
                true,
                false
              ],
              14,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "公检法_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "图书馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "library",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "图书馆_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "组织机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zuzhijigou",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            14,
            [
              "match",
              [
                "get",
                "show_tag"
              ],
              [
                "大使馆",
                "涉外机构",
                "海关"
              ],
              true,
              false
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "组织机构_常规版"
          },
          "paint": {
            "text-color": " #26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "旅游景点",
          "type": "symbol",
          "source": "base",
          "source-layer": "tourist_attraction",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            11,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "A级景区"
              ],
              true,
              false
            ],
            12,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "旅游景点;公园"
              ],
              true,
              false
            ],
            15,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 0.9,
            "icon-image": "旅游景点_常规版"
          },
          "paint": {
            "text-color": [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "旅游景点;公园"
              ],
              "rgba(21, 83, 20, 1)",
              "rgba(116, 119, 119, 1)"
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "医疗机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "medical_institution",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              15
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "三甲医院"
                ],
                true,
                false
              ],
              15,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 1,
            "icon-image": "医疗机构_常规版"
          },
          "paint": {
            "text-color": [
              "match",
              [
                "get",
                "show_tag"
              ],
              [
                "三甲医院"
              ],
              "rgba(189, 55, 18, 1)",
              " #26262D"
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "港口码头",
          "type": "symbol",
          "source": "base",
          "source-layer": "port",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "港口码头_常规版"
          },
          "paint": {
            "text-color": "#26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "大学",
          "type": "symbol",
          "source": "base",
          "source-layer": "universities",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            13,
            [
              "!",
              [
                "in",
                "-",
                [
                  "get",
                  "name"
                ]
              ]
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "大学_常规版"
          },
          "paint": {
            "text-color": "#26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.9
          }
        },
        {
          "id": "展览馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "exhibition",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                -0.1
              ]
            ],
            "icon-image": "展览馆_常规版"
          },
          "paint": {
            "text-color": "#26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "美术馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "art_gallery",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                -0.1
              ]
            ],
            "icon-image": "美术馆_常规版"
          },
          "paint": {
            "text-color": "rgba(7, 7, 8, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "科技馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "science_museum",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.7,
                -0.1
              ]
            ],
            "icon-image": "科技馆_常规版"
          },
          "paint": {
            "text-color": "#26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "政府",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zhengfu_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              15,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "街道办",
                  "区县政府",
                  "县人大",
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              16,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.7
              ]
            ],
            "icon-image": "政府_常规版"
          },
          "paint": {
            "text-color": "#26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "自然地物",
          "type": "symbol",
          "source": "base",
          "source-layer": "natural_objects",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            12,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "好像是错",
                "ABS管FRPP管PVC管",
                "快乐从鼻尖到鼻尾尖"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                0
              ]
            ],
            "icon-image": "自然地物_常规版"
          },
          "paint": {
            "text-color": "#26262D",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "机场",
          "type": "symbol",
          "source": "base",
          "source-layer": "airport",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "left",
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              0.8,
              0
            ],
            "icon-image": "机场_常规版"
          },
          "paint": {
            "text-color": "rgba(38, 38, 45, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_铁路",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市主要道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.2,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市快速道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.2
              ]
            ],
            "text-padding": 50,
            "text-size": 10,
            "icon-image": "道路编码牌",
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.1
              ]
            ],
            "text-padding": 50,
            "icon-image": "道路编码牌",
            "icon-size": 1.3,
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路0",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 7,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "center",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.05,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0.2
              ]
            ],
            "icon-text-fit": "both",
            "icon-ignore-placement": false,
            "icon-optional": false,
            "icon-keep-upright": true,
            "text-anchor": "center",
            "icon-padding": 50,
            "text-optional": false,
            "icon-anchor": "center",
            "icon-size": 1.1,
            "icon-offset": [
              0,
              0
            ],
            "symbol-spacing": 200,
            "icon-rotation-alignment": "viewport",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ],
            "icon-image": "道路编码牌"
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "行政村",
          "type": "symbol",
          "source": "base",
          "source-layer": "village",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(25, 30, 43, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "乡镇行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "town",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(25, 30, 43, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "县级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "districts_points",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 12,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-padding": 20,
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(25, 30, 43, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "_地铁",
          "type": "symbol",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": [
              "case",
              [
                "in",
                "地铁",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                2
              ],
              [
                "in",
                "轨道交通",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                4
              ],
              [
                "get",
                "linename"
              ]
            ],
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 110
          },
          "paint": {
            "text-color": [
              "get",
              "colours"
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": 12,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路1",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 1,
            "text-size": 13,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 100,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 500
          },
          "paint": {
            "text-color": "rgba(123, 123, 131, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "地级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "省会"
              ],
              true,
              false
            ],
            6,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-justify": "auto",
            "text-anchor": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              "bottom",
              "left"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ]
            ],
            "text-padding": 0,
            "text-size": 13
          },
          "paint": {
            "text-color": "rgba(25, 30, 43, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "特别行政区指示线",
          "type": "line",
          "source": "base",
          "source-layer": "tbxzq",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(154, 154, 154, 1)",
            "line-width": 1
          }
        },
        {
          "id": "省级行政区",
          "type": "symbol",
          "source": "base",
          "source-layer": "provinces_points",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            4,
            true,
            5,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "重庆市",
                "上海市",
                "天津市"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "text-field": "{name}",
            "text-size": 13,
            "text-font": [
              "方正粗圆_GBK"
            ],
            "visibility": "visible",
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1.5
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0,
                    -2
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    5,
                    0
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    2
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              5,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    7,
                    0.5
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    3.8
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              6,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    11,
                    1.7
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    -1,
                    7.5
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(120, 123, 125, 1)",
            "text-halo-color": "rgba(245, 241, 241, 1)",
            "text-halo-width": 1
          }
        }
      ],
      "created": "2017-10-11T09:09:00.619Z",
      "id": "cj8mtcuh1771y2sn4q4ane73j",
      "modified": "2017-10-11T09:09:00.619Z",
      "owner": "lipinggis",
      "visibility": "private",
      "draft": false
    }
  },
  "plain": {
    "id": 850,
    "name": "素色",
    "style": {
      "version": 8,
      "name": "Basic",
      "metadata": {
        "maputnik:renderer": "mbgljs"
      },
      "pitch": 0,
      "sources": {
        "base": {
          "type": "vector",
          "scheme": "xyz",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/base/{z}/{x}/{y}"
          ]
        },
        "china_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_area/{z}/{x}/{y}"
          ]
        },
        "china_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_line/{z}/{x}/{y}"
          ]
        },
        "china_province_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_area/{z}/{x}/{y}"
          ]
        },
        "china_province_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_province_line/{z}/{x}/{y}"
          ]
        },
        "china_city_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_area/{z}/{x}/{y}"
          ]
        },
        "china_city_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_city_line/{z}/{x}/{y}"
          ]
        },
        "china_county_area": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_area/{z}/{x}/{y}"
          ]
        },
        "china_county_line": {
          "type": "vector",
          "scheme": "xyz",
          "encypt": "true",
          "tiles": [
            "smgi://smgi.com.cn:8085/api_tile/tile/china_county_line/{z}/{x}/{y}"
          ]
        }
      },
      "glyphs": "/Public/fonts/{fontstack}/{range}.pbf",
      "layers": [
        {
          "id": "背景",
          "type": "background",
          "minzoom": 0,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "background-color": "rgba(235, 235, 235, 1)"
          }
        },
        {
          "id": "陆地",
          "type": "fill",
          "source": "base",
          "source-layer": "nationalarea",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(244, 244, 244, 1)"
          }
        },
        {
          "id": "岛屿",
          "type": "fill",
          "source": "base",
          "source-layer": "island",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(244, 244, 244, 1)"
          }
        },
        {
          "id": "植被覆盖面",
          "type": "fill",
          "source": "base",
          "source-layer": "landcover",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(134, 145, 130, 0.28)",
            "fill-outline-color": "rgba(188, 214, 205, 0)"
          }
        },
        {
          "id": "水系线",
          "type": "line",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 2,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            2,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "黄河",
                "玛曲",
                "长江",
                "通天河",
                "金沙江",
                "川江",
                "荆江",
                "扬子江"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              11,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(196, 209, 221, 1)",
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              1,
              10,
              2
            ],
            "line-opacity": 1
          }
        },
        {
          "id": "面积大于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(196, 209, 221, 1)"
          }
        },
        {
          "id": "面积小于25的湖泊",
          "type": "fill",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(196, 209, 221, 1)"
          }
        },
        {
          "id": "县级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "districts_lines",
          "minzoom": 9,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(190, 190, 190, 1)",
            "line-width": 0.1
          }
        },
        {
          "id": "地级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "cities_lines",
          "minzoom": 6,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(220, 220, 220, 1)",
            "line-width": 1.5,
            "line-blur": 1
          }
        },
        {
          "id": "省级行政区划线",
          "type": "line",
          "source": "base",
          "source-layer": "provinces_lines",
          "minzoom": 3,
          "maxzoom": 13,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(220, 220, 220, 1)",
            "line-width": 2
          }
        },
        {
          "id": "国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              9,
              false,
              true
            ],
            7,
            [
              "match",
              [
                "get",
                "adm0_state"
              ],
              [
                9,
                65
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(190, 190, 190, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "未定国界线",
          "type": "line",
          "source": "base",
          "source-layer": "national_boundary",
          "minzoom": 0,
          "maxzoom": 18,
          "filter": [
            "match",
            [
              "get",
              "adm0_state"
            ],
            9,
            true,
            false
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(190, 190, 190, 1)",
            "line-width": 2.5,
            "line-dasharray": [
              2,
              1
            ]
          }
        },
        {
          "id": "中朝跳绘线",
          "type": "line",
          "source": "base",
          "source-layer": "china_north_korea_lines",
          "minzoom": 7,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(190, 190, 190, 1)",
            "line-width": 2.5
          }
        },
        {
          "id": "铁路_0",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              12,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-color": "rgba(121, 121, 121, 0.9)"
          }
        },
        {
          "id": "铁路_1",
          "type": "line",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "bevel",
            "visibility": "visible",
            "line-cap": "butt",
            "line-round-limit": 1.05
          },
          "paint": {
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              9,
              1,
              11,
              2,
              13,
              2.5,
              14,
              2,
              15,
              2
            ],
            "line-dasharray": [
              4,
              4
            ],
            "line-color": "rgba(208, 207, 207, 0.9)"
          }
        },
        {
          "id": "其他道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(192, 192, 192, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              3
            ]
          }
        },
        {
          "id": "其他道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "otherroads_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "#E5E5E5",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              13,
              1,
              14,
              2
            ]
          }
        },
        {
          "id": "次要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(210, 210, 210, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              2,
              13,
              5
            ]
          }
        },
        {
          "id": "次要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "minorroads_prj",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(229, 229, 229, 1)",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              13,
              2.5
            ]
          }
        },
        {
          "id": "城市主要道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(210, 210, 210, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              2.5,
              9,
              3,
              10,
              4,
              12,
              5.5,
              14,
              9
            ],
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "城市主要道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": "miter",
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(255, 255, 255, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              2.5,
              12,
              3,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "城市快速道路_0",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(210, 210, 210, 1)",
            "line-blur": 1,
            "line-translate-anchor": "map",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              2.5,
              9,
              3.5,
              10,
              5,
              12,
              7,
              14,
              9
            ]
          }
        },
        {
          "id": "城市快速道路_1",
          "type": "line",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            8,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "trunk"
              ],
              true,
              false
            ],
            12,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(255, 255, 255, 1)",
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1,
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              3,
              12,
              5,
              14,
              7
            ]
          }
        },
        {
          "id": "省道_0",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(178, 178, 178, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              0,
              9,
              3,
              10,
              4.5,
              12,
              6,
              14,
              9
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "省道_1",
          "type": "line",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "square",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(255, 255, 255, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              3,
              12,
              5,
              14,
              6
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "国道_0",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(178, 178, 178, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              4,
              12,
              6,
              14,
              7
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "国道_1",
          "type": "line",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(255, 255, 255, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              8,
              1,
              9,
              2,
              10,
              4,
              12,
              6,
              14,
              7
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": 1
          }
        },
        {
          "id": "高速公路_0",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(156, 156, 156, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0.3,
              6,
              0.8,
              7,
              1.5,
              8,
              2.5,
              10,
              3.5,
              12,
              6,
              14,
              9,
              15,
              11
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "高速公路_1",
          "type": "line",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "motorway"
              ],
              true,
              false
            ],
            10,
            true
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "miter",
              14,
              "round"
            ],
            "line-cap": "butt",
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(255, 255, 255, 1)",
            "line-width": [
              "interpolate",
              [
                "linear"
              ],
              [
                "zoom"
              ],
              5,
              0,
              7,
              1,
              8,
              2,
              10,
              3,
              12,
              5,
              14,
              8,
              15,
              10
            ],
            "line-blur": 1,
            "line-translate-anchor": "map"
          }
        },
        {
          "id": "建筑面",
          "type": "fill",
          "source": "base",
          "source-layer": "buildings",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "fill-color": "rgba(255, 255, 255, 1)",
            "fill-outline-color": "rgba(210, 210, 210, 1)"
          }
        },
        {
          "id": "地铁",
          "type": "line",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "line-join": [
              "step",
              [
                "zoom"
              ],
              "bevel",
              14,
              "round"
            ],
            "line-cap": [
              "step",
              [
                "zoom"
              ],
              "butt",
              14,
              "round"
            ],
            "visibility": "visible",
            "line-miter-limit": 0
          },
          "paint": {
            "line-color": "rgba(176, 159, 201, 1)",
            "line-width": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              12,
              1.5,
              15,
              1.8
            ],
            "line-blur": 0,
            "line-translate-anchor": "map",
            "line-opacity": [
              "interpolate",
              [
                "exponential",
                1.3
              ],
              [
                "zoom"
              ],
              9,
              0.5,
              11,
              0.7
            ]
          }
        },
        {
          "id": "水系线_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_lines_new",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              10,
              9,
              12,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 400,
            "text-padding": 100,
            "text-letter-spacing": 4
          },
          "paint": {
            "text-color": "rgba(91, 134, 169, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "面积小于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_less25",
          "minzoom": 9,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 4,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              13,
              10
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(48, 75, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 1.5
          }
        },
        {
          "id": "面积大于25的湖泊_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "water_area_greater25",
          "minzoom": 3,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              8,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 20,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(48, 75, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "首都",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 2,
          "maxzoom": 13,
          "filter": [
            "match",
            [
              "get",
              "type"
            ],
            [
              "首都"
            ],
            true,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": true,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-justify": "auto",
            "text-anchor": [
              "step",
              [
                "zoom"
              ],
              "bottom",
              4,
              "left",
              5,
              "bottom"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              0.5,
              3,
              0.7,
              4,
              0.8,
              5,
              0.9
            ],
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "icon-anchor": "center",
            "text-padding": 0,
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              4,
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ],
              5,
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ]
            ],
            "icon-image": "首都",
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              2,
              10,
              3,
              11,
              4,
              12,
              5,
              13
            ]
          },
          "paint": {
            "text-color": "rgba(1, 1, 1, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "rgba(243, 243, 243, 1)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "国名",
          "type": "symbol",
          "source": "base",
          "source-layer": "china",
          "minzoom": 0,
          "maxzoom": 4,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "center",
            "text-offset": [
              0,
              0
            ],
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "interpolate",
              [
                "exponential",
                1.5
              ],
              [
                "zoom"
              ],
              0,
              6,
              2,
              16
            ],
            "text-keep-upright": false
          },
          "paint": {
            "text-color": "rgba(189, 59, 59, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "door",
          "minzoom": 18,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "出入口_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "火车站出入口",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway_door",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0.1,
                0.9
              ]
            ],
            "icon-image": "火车站出入口_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "收费站",
          "type": "symbol",
          "source": "base",
          "source-layer": "toll_station",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1,
                0
              ]
            ],
            "icon-image": "收费站_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "高速服务区",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "高速服务区_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "培训机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "training_institution",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "bottom",
            "text-offset": [
              "literal",
              [
                0,
                -0.9
              ]
            ],
            "icon-image": "培训机构_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "停车场",
          "type": "symbol",
          "source": "base",
          "source-layer": "parking",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "停车场_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他交通设施",
          "type": "symbol",
          "source": "base",
          "source-layer": "other_traffic",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他交通设施_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "金融服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "finance",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-image": "金融服务_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "汽车服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "auto_service",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "汽车服务_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "餐饮",
          "type": "symbol",
          "source": "base",
          "source-layer": "food",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.7
              ]
            ],
            "icon-image": "餐饮_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "自助银行",
          "type": "symbol",
          "source": "base",
          "source-layer": "atm",
          "minzoom": 17,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "自助银行_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "其他教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "education",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "其他教育_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "休闲娱乐",
          "type": "symbol",
          "source": "base",
          "source-layer": "entertainment",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "休闲娱乐_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "酒店",
          "type": "symbol",
          "source": "base",
          "source-layer": "hotel",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "酒店_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 0
          }
        },
        {
          "id": "文化媒体",
          "type": "symbol",
          "source": "base",
          "source-layer": "cultural_medial",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                1.1,
                0
              ]
            ],
            "icon-image": "文化媒体_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加油站",
          "type": "symbol",
          "source": "base",
          "source-layer": "gas_station",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                1,
                -0.1
              ]
            ],
            "text-anchor": "left",
            "icon-image": "加油站_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "加气站",
          "type": "symbol",
          "source": "base",
          "source-layer": "cng",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "text-anchor": "top",
            "icon-optional": false,
            "icon-image": "加气站_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公共厕所",
          "type": "symbol",
          "source": "base",
          "source-layer": "toilet",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公共厕所_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "生活服务",
          "type": "symbol",
          "source": "base",
          "source-layer": "daily_life_service",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            16,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "生活服务;其他"
              ],
              false,
              true
            ],
            18,
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "生活服务_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公司",
          "type": "symbol",
          "source": "base",
          "source-layer": "corporations",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "公司_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "幼儿教育",
          "type": "symbol",
          "source": "base",
          "source-layer": "children_education",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "幼儿教育_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "住宅小区",
          "type": "symbol",
          "source": "base",
          "source-layer": "residence",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            15,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区"
              ],
              true,
              false
            ],
            16,
            [
              "match",
              [
                "get",
                "分类"
              ],
              [
                "住宅小区",
                "住宅小区（宿舍）"
              ],
              true,
              false
            ],
            17,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 9,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "住宅小区_素色版"
          },
          "paint": {
            "text-color": [
              "step",
              [
                "zoom"
              ],
              [
                "literal",
                "rgba(100, 100, 100, 1)"
              ],
              17,
              [
                "literal",
                "rgba(105, 105, 105, 1)"
              ]
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "icon-opacity": [
              "step",
              [
                "zoom"
              ],
              1,
              17,
              0
            ],
            "text-halo-width": 0
          }
        },
        {
          "id": "客运汽车站",
          "type": "symbol",
          "source": "base",
          "source-layer": "coach",
          "minzoom": 15,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "客运汽车站_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "购物",
          "type": "symbol",
          "source": "base",
          "source-layer": "shopping",
          "minzoom": 16,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-rotation-alignment": "viewport",
            "text-max-width": 30,
            "symbol-spacing": 20,
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                1
              ]
            ],
            "icon-image": "购物_素色版"
          },
          "paint": {
            "text-color": "rgba(115, 115, 115, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "text-opacity": 1
          }
        },
        {
          "id": "中小学",
          "type": "symbol",
          "source": "base",
          "source-layer": "primary_junior_school",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "right",
            "text-offset": [
              "literal",
              [
                -0.9,
                0
              ]
            ],
            "icon-size": 1,
            "icon-image": "中小学_素色版"
          },
          "paint": {
            "text-color": "rgba(90, 90, 90, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "公检法",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_gongjianfa_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人民检察院",
                  "高级法院",
                  "省公安厅"
                ],
                true,
                false
              ],
              14,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.9
              ]
            ],
            "icon-image": "公检法_素色版"
          },
          "paint": {
            "text-color": "rgba(90, 90, 90, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "图书馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "library",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "图书馆_素色版"
          },
          "paint": {
            "text-color": "rgba(85, 85, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "组织机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zuzhijigou",
          "minzoom": 14,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            14,
            [
              "match",
              [
                "get",
                "show_tag"
              ],
              [
                "大使馆",
                "涉外机构",
                "海关"
              ],
              true,
              false
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "组织机构_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "旅游景点",
          "type": "symbol",
          "source": "base",
          "source-layer": "tourist_attraction",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            11,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "A级景区"
              ],
              true,
              false
            ],
            12,
            [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "旅游景点;公园"
              ],
              true,
              false
            ],
            15,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 0.9,
            "icon-image": "旅游景点_素色版"
          },
          "paint": {
            "text-color": [
              "match",
              [
                "get",
                "tags"
              ],
              [
                "旅游景点;公园"
              ],
              "rgba(100, 100, 100, 1)",
              "rgba(105, 105, 105, 1)"
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 1.5
          }
        },
        {
          "id": "医疗机构",
          "type": "symbol",
          "source": "base",
          "source-layer": "medical_institution",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              15
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "三甲医院"
                ],
                true,
                false
              ],
              15,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-size": 1,
            "icon-image": "医疗机构_素色版"
          },
          "paint": {
            "text-color": [
              "match",
              [
                "get",
                "show_tag"
              ],
              [
                "三甲医院"
              ],
              "rgba(80, 80, 80, 1)",
              "rgba(90, 90, 90, 1)"
            ],
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "港口码头",
          "type": "symbol",
          "source": "base",
          "source-layer": "port",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                0
              ]
            ],
            "icon-image": "港口码头_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "大学",
          "type": "symbol",
          "source": "base",
          "source-layer": "universities",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            13,
            [
              "!",
              [
                "in",
                "-",
                [
                  "get",
                  "name"
                ]
              ]
            ],
            16,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.9,
                -0.1
              ]
            ],
            "icon-image": "大学_素色版"
          },
          "paint": {
            "text-color": "rgba(85, 85, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.9
          }
        },
        {
          "id": "展览馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "exhibition",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                -0.1
              ]
            ],
            "icon-image": "展览馆_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "美术馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "art_gallery",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.9,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                -0.1
              ]
            ],
            "icon-image": "美术馆_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "科技馆",
          "type": "symbol",
          "source": "base",
          "source-layer": "science_museum",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.7,
                -0.1
              ]
            ],
            "icon-image": "科技馆_素色版"
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "政府",
          "type": "symbol",
          "source": "base",
          "source-layer": "gov_zhengfu_prj",
          "minzoom": 13,
          "maxzoom": 18,
          "filter": [
            "case",
            [
              "<",
              [
                "length",
                [
                  "get",
                  "name"
                ]
              ],
              18
            ],
            [
              "step",
              [
                "zoom"
              ],
              false,
              13,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              15,
              [
                "match",
                [
                  "get",
                  "show_tag"
                ],
                [
                  "街道办",
                  "区县政府",
                  "县人大",
                  "省级人大",
                  "省级政府",
                  "市政府",
                  "省委",
                  "市人大"
                ],
                true,
                false
              ],
              16,
              true
            ],
            false
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 0.8,
            "icon-anchor": "center",
            "text-anchor": "top",
            "text-offset": [
              "literal",
              [
                0,
                0.7
              ]
            ],
            "icon-image": "政府_素色版"
          },
          "paint": {
            "text-color": "rgba(90, 90, 90, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2,
            "icon-opacity": 0.8
          }
        },
        {
          "id": "自然地物",
          "type": "symbol",
          "source": "base",
          "source-layer": "natural_objects",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            12,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "好像是错",
                "ABS管FRPP管PVC管",
                "快乐从鼻尖到鼻尾尖"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-anchor": "left",
            "text-offset": [
              "literal",
              [
                0.8,
                0
              ]
            ],
            "icon-image": "自然地物_素色版"
          },
          "paint": {
            "text-color": "rgba(105, 105, 105, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "机场",
          "type": "symbol",
          "source": "base",
          "source-layer": "airport",
          "minzoom": 11,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-anchor": "left",
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 12,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "icon-size": 1,
            "icon-anchor": "center",
            "text-offset": [
              0.8,
              0
            ],
            "icon-image": "机场_素色版"
          },
          "paint": {
            "text-color": "rgba(85, 85, 85, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_铁路",
          "type": "symbol",
          "source": "base",
          "source-layer": "railway",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市主要道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "citymainway_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.2,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "城市快速道路_2",
          "type": "symbol",
          "source": "base",
          "source-layer": "trunk_prj",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.3,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.2
              ]
            ],
            "text-padding": 50,
            "text-size": 10,
            "icon-image": "道路编码牌",
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道0",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 8,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0.1,
                0.1
              ]
            ],
            "text-padding": 50,
            "icon-image": "道路编码牌",
            "icon-size": 1.3,
            "icon-text-fit": "both",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路0",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 7,
          "maxzoom": 12,
          "filter": [
            "case",
            [
              "==",
              [
                "to-string",
                [
                  "get",
                  "ref"
                ]
              ],
              ""
            ],
            false,
            [
              "case",
              [
                "==",
                [
                  "in",
                  ";",
                  [
                    "get",
                    "ref"
                  ]
                ],
                true
              ],
              false,
              true
            ]
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{ref}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "center",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "point",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0.05,
            "text-size": 10,
            "text-keep-upright": false,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "viewport",
            "text-offset": [
              "literal",
              [
                0,
                0.2
              ]
            ],
            "icon-text-fit": "both",
            "icon-ignore-placement": false,
            "icon-optional": false,
            "icon-keep-upright": true,
            "icon-image": "道路编码牌",
            "text-anchor": "center",
            "icon-padding": 50,
            "text-optional": false,
            "icon-anchor": "center",
            "icon-size": 1.1,
            "icon-offset": [
              0,
              0
            ],
            "symbol-spacing": 200,
            "icon-rotation-alignment": "viewport",
            "icon-text-fit-padding": [
              12,
              3,
              9,
              3
            ]
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "行政村",
          "type": "symbol",
          "source": "base",
          "source-layer": "village",
          "minzoom": 12,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "乡镇行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "town",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 11,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "text-padding": 20,
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(100, 100, 100, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "县级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "districts_points",
          "minzoom": 8,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 12,
            "text-justify": "auto",
            "text-anchor": "left",
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": true,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-padding": 20,
            "text-offset": [
              0.5,
              0
            ]
          },
          "paint": {
            "text-color": "rgba(95, 95, 95, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "_地铁",
          "type": "symbol",
          "source": "base",
          "source-layer": "subway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": [
              "case",
              [
                "in",
                "地铁",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                2
              ],
              [
                "in",
                "轨道交通",
                [
                  "get",
                  "linename"
                ]
              ],
              [
                "slice",
                [
                  "get",
                  "linename"
                ],
                4
              ],
              [
                "get",
                "linename"
              ]
            ],
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 11,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 110
          },
          "paint": {
            "text-color": "rgba(101, 97, 97, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_省道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "provincehighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": 12,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_国道1",
          "type": "symbol",
          "source": "base",
          "source-layer": "nationalhighway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 0,
            "text-size": [
              "step",
              [
                "zoom"
              ],
              0,
              6,
              10,
              10,
              11
            ],
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "text-padding": 50
          },
          "paint": {
            "text-color": "rgba(117, 119, 119, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "_高速公路1",
          "type": "symbol",
          "source": "base",
          "source-layer": "motorway",
          "minzoom": 10,
          "maxzoom": 18,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible",
            "text-field": "{name}",
            "text-allow-overlap": false,
            "text-ignore-placement": false,
            "text-justify": "auto",
            "text-font": [
              "方正中等线_GBK"
            ],
            "symbol-placement": "line",
            "text-transform": "none",
            "symbol-avoid-edges": false,
            "symbol-z-order": "auto",
            "text-letter-spacing": 1,
            "text-size": 13,
            "text-keep-upright": true,
            "icon-allow-overlap": false,
            "text-padding": 100,
            "text-rotation-alignment": "map",
            "text-offset": [
              "literal",
              [
                0,
                0
              ]
            ],
            "symbol-spacing": 500
          },
          "paint": {
            "text-color": "rgba(123, 123, 131, 1)",
            "text-halo-color": "rgba(255, 255, 255, 1)",
            "text-halo-width": 2
          }
        },
        {
          "id": "地级行政区驻地",
          "type": "symbol",
          "source": "base",
          "source-layer": "cities_points",
          "minzoom": 5,
          "maxzoom": 18,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            5,
            [
              "match",
              [
                "get",
                "type"
              ],
              [
                "省会"
              ],
              true,
              false
            ],
            6,
            true
          ],
          "layout": {
            "visibility": "visible",
            "text-allow-overlap": false,
            "text-field": "{name}",
            "text-line-height": 1.2,
            "text-size": 13,
            "text-justify": "auto",
            "text-anchor": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              "bottom",
              "left"
            ],
            "text-ignore-placement": false,
            "text-transform": "none",
            "text-optional": false,
            "icon-allow-overlap": false,
            "text-max-width": 50,
            "symbol-z-order": "auto",
            "icon-keep-upright": false,
            "icon-offset": [
              0,
              0
            ],
            "text-font": [
              "方正粗圆_GBK"
            ],
            "text-offset": [
              "case",
              [
                ">",
                [
                  "length",
                  [
                    "get",
                    "name"
                  ]
                ],
                6
              ],
              [
                "literal",
                [
                  0,
                  -0.5
                ]
              ],
              [
                "literal",
                [
                  0.5,
                  0
                ]
              ]
            ],
            "text-padding": 0
          },
          "paint": {
            "text-color": "rgba(90, 90, 90, 1)",
            "text-opacity": 1,
            "icon-opacity": 1,
            "text-halo-color": "hsl(210, 74%, 97%)",
            "text-halo-width": 1,
            "text-halo-blur": 1
          }
        },
        {
          "id": "特别行政区指示线",
          "type": "line",
          "source": "base",
          "source-layer": "tbxzq",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "all"
          ],
          "layout": {
            "visibility": "visible"
          },
          "paint": {
            "line-color": "rgba(154, 154, 154, 1)",
            "line-width": 1
          }
        },
        {
          "id": "省级行政区",
          "type": "symbol",
          "source": "base",
          "source-layer": "provinces_points",
          "minzoom": 4,
          "maxzoom": 7,
          "filter": [
            "step",
            [
              "zoom"
            ],
            false,
            4,
            true,
            5,
            [
              "match",
              [
                "get",
                "name"
              ],
              [
                "重庆市",
                "上海市",
                "天津市"
              ],
              false,
              true
            ]
          ],
          "layout": {
            "text-field": "{name}",
            "text-size": 13,
            "text-font": [
              "方正粗圆_GBK"
            ],
            "visibility": "visible",
            "text-offset": [
              "step",
              [
                "zoom"
              ],
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1.5
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0,
                    -2
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    5,
                    0
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    2
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              5,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    7,
                    0.5
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    0,
                    3.8
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ],
              6,
              [
                "match",
                [
                  "get",
                  "name"
                ],
                [
                  "河北省"
                ],
                [
                  "literal",
                  [
                    -1,
                    1
                  ]
                ],
                [
                  "北京市"
                ],
                [
                  "literal",
                  [
                    0.5,
                    -3
                  ]
                ],
                [
                  "香港特别行政区"
                ],
                [
                  "literal",
                  [
                    11,
                    1.7
                  ]
                ],
                [
                  "澳门特别行政区"
                ],
                [
                  "literal",
                  [
                    -1,
                    7.5
                  ]
                ],
                [
                  "literal",
                  [
                    0,
                    0
                  ]
                ]
              ]
            ]
          },
          "paint": {
            "text-color": "rgba(127, 127, 127, 1)",
            "text-halo-color": "rgba(245, 241, 241, 1)",
            "text-halo-width": 1
          }
        }
      ],
      "created": "2017-10-11T09:09:00.619Z",
      "id": "cj8mtcuh1771y2sn4q4ane73j",
      "modified": "2017-10-11T09:09:00.619Z",
      "owner": "lipinggis",
      "visibility": "private",
      "draft": false
    }
  }
};
