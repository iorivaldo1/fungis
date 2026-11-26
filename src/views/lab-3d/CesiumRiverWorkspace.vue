<template>
  <!-- Cesium 水系数据源 3 合 1：单个路由内切换 WMTS / ShapeFile / 数据库数据源 -->
  <TabShell bar-title="数据源" :tabs="tabs" :keep-alive="false" />
</template>

<script setup>
import TabShell from '../../components/TabShell.vue'

// 三个页面各自创建一个 Cesium.Viewer，关闭 keep-alive 以便切页时销毁上一个实例，
// 避免 3 个 WebGL 场景同时活动导致显存与瓦片请求叠加（各页面均已在 onUnmounted 中销毁 Viewer）。
const tabs = [
  {
    key: 'wmts', label: 'WMTS 瓦片',
    description: '雅安河流 GeoServer WMTS 图层叠加，可调透明度',
    component: () => import('../Cesium/WMTS_River.vue')
  },
  {
    key: 'shp', label: '本地 GeoJSON + 水流 Shader',
    description: '本地 GeoJSON 河流数据 + 自定义水流着色器',
    component: () => import('../Cesium/ShapeFileRiver.vue')
  },
  {
    key: 'db', label: 'PostGIS 数据库',
    description: '后端 PostGIS 实时查询河流要素渲染',
    component: () => import('../Cesium/DBRiver.vue')
  }
]
</script>