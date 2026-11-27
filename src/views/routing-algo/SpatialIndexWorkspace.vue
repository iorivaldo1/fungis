<template>
  <!-- 空间索引 3 合 1：同一坐标下对比 QIX 四叉树 / SBN KD 树 / GiST R 树 -->
  <TabShell bar-title="索引类型" :tabs="tabs" />
</template>

<script setup>
import TabShell from '../../components/TabShell.vue'

// 三个 tab 只传 engine-key，页面模板/样式/步进状态机由 spatialKnn/SpatialKnnPage 共用；
// 索引差异（数据加载、节点结构、日志文案）分别写在 spatialKnn/qix|sbn|gistEngine
// keep-alive 保留各自的步进队列与日志状态，便于来回对比
const tabs = [
  {
    key: 'qix', label: 'QIX 四叉树',
    description: 'QGIS QIX 四叉树空间索引 KNN 步进可视化',
    component: () => import('../Algorithm/QuadTree.vue')
  },
  {
    key: 'sbn', label: 'SBN KD 树',
    description: 'ESRI SBN 空间索引（KD 树）KNN 步进可视化',
    component: () => import('../Algorithm/EsriSbnKDTree.vue')
  },
  {
    key: 'gist', label: 'GiST R 树',
    description: 'PostGIS GiST（R 树）KNN 步进可视化',
    component: () => import('../Algorithm/PostGisRTree.vue')
  }
]
</script>