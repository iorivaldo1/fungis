// 图标注册表：modules.config.js 中以字符串 key 引用图标，
// 侧边栏与首页卡片通过此表解析为组件，避免配置文件直接依赖 .vue
import IconHome from './IconHome.vue'
import IconCesium from './IconCesium.vue'
import IconRiver from './IconRiver.vue'
import IconThree from './IconThree.vue'
import IconWrench from './IconWrench.vue'
import IconRoute from './IconRoute.vue'
import IconLeaflet from './IconLeaflet.vue'
import IconLocation from './IconLocation.vue'
import IconPhoto from './IconPhoto.vue'
import IconGear from './IconGear.vue'
import IconLogo from './IconLogo.vue'

export const ICONS = {
  home: IconHome,
  cesium: IconCesium,
  river: IconRiver,
  three: IconThree,
  wrench: IconWrench,
  route: IconRoute,
  leaflet: IconLeaflet,
  location: IconLocation,
  photo: IconPhoto,
  gear: IconGear,
  logo: IconLogo
}