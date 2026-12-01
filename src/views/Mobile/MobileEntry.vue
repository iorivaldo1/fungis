<template>
  <div class="mobile-entry-redirect">
    <p>正在进入移动端地图...</p>
    <router-link :to="{ path: '/mobile', query: { desktop: '1' } }" class="entry-link">
      如未自动跳转，请点击此处
    </router-link>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

// 使用 replace 跳转至 /mobile?desktop=1，避免浏览器后退时产生重定向循环
onMounted(() => {
  router.replace({ path: '/mobile', query: { desktop: '1' } })
})
</script>

<style scoped>
.mobile-entry-redirect {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--bg-dark, #00392e);
  color: var(--text-main, #dbf6de);
  font-size: 14px;
}

.entry-link {
  color: var(--accent-color, #5ece90);
  text-decoration: underline;
  font-size: 13px;
}
</style>
