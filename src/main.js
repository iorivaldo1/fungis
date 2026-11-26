import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'

// 路由表与守卫已抽离至 src/router/：
//   - modules.config.js  路由配置中心（业务分组 / 统一命名 / meta.preloadCesium）
//   - index.js           路由实例、移动端 UA 兜底、鉴权守卫、Cesium 按需加载
const app = createApp(App)
app.use(router)
app.mount('#app')