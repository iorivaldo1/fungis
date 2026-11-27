<template>
  <!-- Cesium 水系数据源 3 合 1：单个 Viewer 内切换 WMTS / GeoJSON+Shader / PostGIS -->
  <CesiumRiverPage :source-key="sourceKey" @update:source-key="onChangeSource" />
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CesiumRiverPage from './CesiumRiverPage.vue'

// 路由 ?tab= 仍是唯一数据源：旧链接 /cesium/wmts-river、?tab=db 等 redirect 落地值全部保持
const SOURCE_KEYS = ['wmts', 'shp', 'db']
const route = useRoute()
const router = useRouter()

const sourceKey = computed(() => {
  const q = route.query.tab
  return SOURCE_KEYS.includes(q) ? q : SOURCE_KEYS[0]
})

// replace 而非 push：换数据源不堆历史栈，旧路由 redirect 进来也只留一条记录
const onChangeSource = (key) => {
  if (key === sourceKey.value) return
  router.replace({ query: { ...route.query, tab: key } })
}
</script>