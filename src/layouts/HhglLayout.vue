<template>
  <!-- 河湖管理子系统壳层：独立业务页面，不带主站侧边栏，仅提供返回主站入口 -->
  <div class="hhgl-layout">
    <router-view />
    <router-link to="/" class="back-home" title="返回主站">返回主站</router-link>
  </div>
</template>

<script setup>
// 河湖管理系统独立鉴权（requiresAuth + Token 由该子系统自己的登录页写入），
// 与主站共享 localStorage，但不再挂载主站导航与游客 Token 自动登录。
</script>

<style scoped>
.hhgl-layout {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--bg-dark);
}

.back-home {
  position: fixed;
  left: 16px;
  bottom: 16px;
  z-index: 3000;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 1;
  text-decoration: none;
  color: var(--text-main);
  background: rgba(0, 57, 46, 0.72);
  border: 1px solid rgba(94, 206, 144, 0.35);
  backdrop-filter: blur(6px);
  transition: background 0.2s ease, color 0.2s ease;
}

.back-home:hover {
  background: rgba(94, 206, 144, 0.22);
  color: var(--accent-color);
}
</style>