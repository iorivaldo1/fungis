<template>
  <!-- 路径规划 3 合 1：PGRB A* 立体算路 / pgRouting 道路算路 / PostGIS 水系溯源 -->
  <TabShell bar-title="算路引擎" :tabs="tabs" />
</template>

<script setup>
import TabShell from '../../components/TabShell.vue'

// 本阶段只包壳：AStar3DRoute（6032 行巨石）与另两页原样懒加载，
// 组件级真合并（共享地图实例、共用堆演进状态机）推迟到第三阶段拆解巨石之后再评估。
const tabs = [
  {
    key: 'astar', label: 'PGRB A* 立体算路',
    description: 'A* 堆演进动画 + 分步转向导航 + 路网管理',
    component: () => import('../Algorithm/AStar3DRoute.vue')
  },
  {
    key: 'pgrouting', label: 'pgRouting 道路算路',
    description: '后端 pgRouting 道路最短路径分析，支持 SHP 路网上传',
    component: () => import('../Leaflet/RoadRouteCalc.vue')
  },
  {
    key: 'river', label: '水系溯源算路',
    description: '天地图 + PostGIS 水系上下溯源路径计算',
    component: () => import('../TianDiTu/RiverRouteCalc.vue')
  }
]
</script>