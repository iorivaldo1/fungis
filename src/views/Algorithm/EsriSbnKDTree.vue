<template>
  <SpatialKnnPage engine-key="sbn" />
</template>

<script setup>
// 路由兼容壳：SBN KD 树 KNN 页已并入 spatialKnn/SpatialKnnPage.vue，
// 索引差异由 spatialKnn/sbnEngine.js 承载。
import SpatialKnnPage from './spatialKnn/SpatialKnnPage.vue'
</script>