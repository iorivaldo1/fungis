<template>
  <!-- 百度坐标 2 合 1：坐标系转换实验 / BD09MC 自定义切片网格 -->
  <TabShell bar-title="实验模式" :tabs="tabs" />
</template>

<script setup>
import TabShell from '../../components/TabShell.vue'

// 百度地图实例较重，但两页都是 2D 且切换频率低，保留 keep-alive 以便来回对比坐标偏差
const tabs = [
  {
    key: 'coord', label: '坐标偏差对比',
    description: 'WGS84 / GCJ02 / BD09 / BD09MC 多坐标系偏差对比',
    component: () => import('../Baidu/CoordCal.vue')
  },
  {
    key: 'slice', label: 'BD09MC 切片网格',
    description: '百度坐标系下的自定义切片网格与 GeoServer WMTS 叠加',
    component: () => import('../Baidu/TileSlice.vue')
  }
]
</script>