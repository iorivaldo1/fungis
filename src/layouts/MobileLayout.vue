<template>
  <!-- 移动端壳层：全屏地图，无侧栏、无游客登录阻塞、无外层滚动 -->
  <div class="mobile-layout">
    <router-view />
  </div>
</template>

<script setup>
// 移动端由三层机制协同保证：
//   1. index.html 内联 UA 拦截（Vue 启动前拦 URL 直访）
//   2. router/index.js 守卫兜底（拦 SPA 内跳转与前进/后退，保留 ?desktop=1 逃生）
//   3. 本壳层不发起任何鉴权请求，只负责全屏容器
</script>

<style scoped>
.mobile-layout {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--bg-dark);
  overscroll-behavior: none;
  -webkit-tap-highlight-color: transparent;
}
</style>