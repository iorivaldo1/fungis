<template>
  <!-- 运维后台壳层：全屏独立控制台，不挂载主站侧边栏与游客 Token 登录 -->
  <div class="admin-layout">
    <router-view />
    <router-link to="/" class="back-home" title="返回主站">返回主站</router-link>
  </div>
</template>

<script setup>
// /server-admin/* 是独立子系统：requiresAuth + requireRole='serverAdmin' 由路由守卫控制，
// 页面自带顶栏（标题、刷新、退出登录），此处只提供外壳与返回主站入口。
</script>

<style scoped>
.admin-layout {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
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