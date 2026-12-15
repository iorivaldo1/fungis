<template>
  <!-- 根壳层：只做全局样式与路由出口，四套布局由路由顶层按系统角色挂载 -->
  <!--   MainPortalLayout  /            主站门户（侧栏 + 游客 Token） -->
  <!--   MobileLayout      /mobile      移动端全屏地图 -->
  <!--   HhglLayout        /hhgl/*      河湖管理子系统 -->
  <!--   AdminLayout       /server-admin/*  运维监控后台 -->
  <router-view />
</template>

<script setup>
// 布局壳层已拆分至 src/layouts/，本组件不再判断"是否隐藏侧栏"之类的页面类型，
// 也不再发起游客 Token 请求（下沉到 MainPortalLayout，且先 await router.isReady()）。
</script>

<style>
:root {
  --bg-dark: #00392E;
  --bg-grey: #004D40;
  --sidebar-width: 290px;
  --sidebar-rail: 56px;
  --header-height: 50px;
  --text-main: #DBF6DE;
  --text-muted: #42B59A;
  --accent-color: #5ECE90;
  --border-color: #008E5E;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html,
body,
#app {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: 'Plus Jakarta Sans', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif;
}
</style>