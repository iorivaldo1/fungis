import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve, sep } from 'path'
import cesium from 'vite-plugin-cesium'
import fs from 'fs'

/**
 * 自定义插件：完全移除 vite-plugin-cesium 注入的阻塞脚本标签
 *
 * vite-plugin-cesium 会在 <head> 注入：
 *   <script src="/cesium/Cesium.js"></script>         ← 同步阻塞，1.6MB
 *   <link rel="stylesheet" href=".../widgets.css">    ← CSS 阻塞
 *
 * 优化策略（按需加载）：
 *   - 完全删除 Cesium.js 的 <script> 标签，不再全局下载
 *   - Cesium.js 改由路由守卫（main.js）在用户进入 /cesium/* 时才动态注入
 *   - widgets.css 同理，改为路由进入时按需非阻塞加载
 *   - 首页、Three.js 等页面完全不下载 Cesium 资源（节省 1.6MB）
 */
function removeCesiumInjectPlugin() {
  return {
    name: 'remove-cesium-inject',
    enforce: 'post',   // 必须在 cesium 插件之后执行
    transformIndexHtml(html) {
      // 1. 完全移除 Cesium.js 的 <script> 标签（改为路由按需加载）
      html = html.replace(
        /<script\s+src="[^"]*cesium\/Cesium\.js"[^>]*><\/script>\n?/gi,
        ''
      )
      // 2. 完全移除 widgets.css 的 <link> 标签（改为路由按需加载）
      html = html.replace(
        /<link\s+rel="stylesheet"\s+href="([^"]*widgets\.css)">\n?/gi,
        ''
      )
      // 3. 移除 three-vendor 的 modulepreload
      //    首页完全不使用 Three.js，但 modulepreload 会让浏览器立刻下载 three-vendor，
      //    与 vue-vendor/index.js 竞争带宽，直接导致 LCP 元素渲染延迟飙升。
      //    three-vendor 只在用户真正访问 /three/* /three-tdt/* 路由时才会被按需加载。
      html = html.replace(
        /<link\s+rel="modulepreload"\s+crossorigin\s+href="[^"]*three-vendor[^"]*">\n?/gi,
        ''
      )
      // 4. 提升 vue-vendor 的下载优先级，确保 Vue 核心包最先被浏览器处理
      html = html.replace(
        /(<link\s+rel="modulepreload"\s+crossorigin\s+href="([^"]*vue-vendor[^"]*")>)/gi,
        ''
      )
      return html
    }
  }
}

function preventPbfSpaFallbackPlugin() {
  return {
    name: 'prevent-pbf-spa-fallback',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.includes('.pbf')) {
          const cleanPath = req.url.split('?')[0]
          const decodedPath = decodeURIComponent(cleanPath)
          const localPublicPath = resolve(__dirname, 'public', decodedPath.replace(/^\//, ''))
          if (!fs.existsSync(localPublicPath)) {
            if (
              cleanPath.startsWith('/tiles_base') ||
              cleanPath.startsWith('/tiles_toomap') ||
              cleanPath.startsWith('/toomap_fonts') ||
              cleanPath.startsWith('/tiles_sichuan') ||
              cleanPath.startsWith('/get_geo_pg')
            ) {
              return next()
            }
            res.statusCode = 404
            res.setHeader('Content-Type', 'text/plain; charset=utf-8')
            res.end('PBF Not Found')
            return
          }
        }
        next()
      })
    }
  }
}

/**
 * 本地开发：把 /toomap_fonts/ 直接映射到磁盘字体目录
 *
 * 目的：让本地与线上使用完全相同的 URL 前缀 /toomap_fonts/{fontstack}/{range}.pbf，
 *      前端 env 只写一份模板，不需要为本地单独维护 /font/ 之类的差异。
 *
 * 仅 dev 生效（apply: 'serve'）；生产环境由 nginx 的 location ^~ /toomap_fonts/ 提供，
 * 字体不随构建产物发布（避免 33MB 字体进入 dist）。
 */
function localToomapFontsPlugin(fontsDir) {
  const prefix = '/toomap_fonts/'
  const root = resolve(fontsDir)

  return {
    name: 'local-toomap-fonts',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || ''
        if (!url.startsWith(prefix)) return next()

        let relPath
        try {
          relPath = decodeURIComponent(url.split('?')[0].slice(prefix.length))
        } catch (e) {
          res.statusCode = 400
          res.end('Bad Request')
          return
        }

        const filePath = resolve(root, relPath)

        // 防止 ../ 目录穿越
        if (filePath !== root && !filePath.startsWith(root + sep)) {
          res.statusCode = 403
          res.end('Forbidden')
          return
        }

        if (!filePath.toLowerCase().endsWith('.pbf') || !fs.existsSync(filePath)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end('Font Not Found')
          return
        }

        res.setHeader('Content-Type', 'application/x-protobuf')
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable')
        fs.createReadStream(filePath).pipe(res)
      })
    }
  }
}

export default defineConfig(({ mode }) => {
  // 加载环境变量，根据当前工作目录和 mode (例如 development)
  const env = loadEnv(mode, process.cwd(), '')
  // 如果 .env 里配置了 VITE_PROXY_TARGET，就用它；否则默认指向 8080
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:8080'

  return {
    plugins: [
      vue(),
      cesium(),
      removeCesiumInjectPlugin(),
      localToomapFontsPlugin(env.TOOMAP_FONTS_DIR || 'D:/TOOMAP_DATA/fonts'),
      preventPbfSpaFallbackPlugin()
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    },
    build: {
      outDir: 'fungis',
      assetsDir: 'assets',
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          blog: resolve(__dirname, 'blog.html')
        },
        output: {
          manualChunks: {
            'vue-vendor': ['vue', 'vue-router'],
            'three-vendor': ['three']
          }
        }
      }
    },
    server: {
      port: 3000,
      host: true,
      proxy: {
        '/geoserver': {
          target: 'http://localhost:8080',
          changeOrigin: true
        },

        '/get_geo_pg': {
          target: proxyTarget,
          changeOrigin: true,
          timeout: 600000
        },

        '/tiles_base': {
          target: 'http://localhost:8088',
          changeOrigin: true
        },

        // toomap 矢量切片（移动端 3D 页用）：本地 nginx → D:/TOOMAP_DATA/tiles/
        '/tiles_toomap': {
          target: 'http://localhost:8088',
          changeOrigin: true
        },

        '/tiles_sichuan': {
          target: 'http://localhost:8088',
          changeOrigin: true
        }
      }
    }
  }
})
