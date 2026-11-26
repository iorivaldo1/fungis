<template>
  <!-- 现切三维地形 3 合 1：以 terrainData 沙盘为底座，吸收 DatabaseRiver 的网格开关与扩散查询 -->
  <TabShell bar-title="地形模式" :tabs="tabs" :keep-alive="false" />
</template>

<script setup>
import TabShell from '../../components/TabShell.vue'

// 三个页面各自持有 Three.js 场景与 DEM 瓦片任务，切页时销毁，避免多套渲染循环并行；
// 真正把"网格开关 / 扩散查询"合并进 terrainData 属于组件级重写，按方案推迟到第三阶段。
const tabs = [
  {
    key: 'sandbox', label: '地形沙盘（主）',
    description: 'WCS 地形 + 天地图 DOM + 高程查询 + 河流桥梁',
    component: () => import('../ThreeTianDiTu/terrainData.vue')
  },
  {
    key: 'live', label: '实时切片（过渡版）',
    description: '框选后实时切片加载地形的过渡实现',
    component: () => import('../ThreeTianDiTu/LiveSlicedTerrain.vue')
  },
  {
    key: 'grid', label: '网格与扩散查询',
    description: '地形网格开关 + 河流扩散查询（天地图数据库版）',
    component: () => import('../TianDiTu/DatabaseRiver.vue')
  }
]
</script>