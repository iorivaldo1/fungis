<template>
  <SpatialKnnPage engine-key="qix" />
</template>

<script setup>
// 路由兼容壳：QIX 四叉树 KNN 页已并入 spatialKnn/SpatialKnnPage.vue，
// 索引差异由 spatialKnn/qixEngine.js 承载。
import SpatialKnnPage from './spatialKnn/SpatialKnnPage.vue'
</script>