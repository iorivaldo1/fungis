<template>
  <SpatialKnnPage engine-key="gist" />
</template>

<script setup>
// 路由兼容壳：PostGIS GiST KNN 页已并入 spatialKnn/SpatialKnnPage.vue，
// 索引差异由 spatialKnn/gistEngine.js 承载。
import SpatialKnnPage from './spatialKnn/SpatialKnnPage.vue'
</script>