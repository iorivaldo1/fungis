import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve, sep } from 'path'
import cesium from 'vite-plugin-cesium'
import fs from 'fs'
import http from 'http'
import https from 'https'

// 禁用长连接复用避免上游 Nginx 回收空闲连接后触发 socket hang up，适度限制并发防止上游断连
const httpProxyAgent = new http.Agent({ keepAlive: false, maxSockets: 12, timeout: 30000 })
const httpsProxyAgent = new https.Agent({ keepAlive: false, maxSockets: 12, timeout: 30000 })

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
              cleanPath.startsWith('/tiles_osm_sichuan') ||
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
function localToomapFontsPlugin(fontsDir, allowProxyFallback = false) {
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
          if (allowProxyFallback) return next()
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end('Font Not Found')
          return
        }

        res.setHeader('Content-Type', 'application/x-protobuf')
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable')
        const stream = fs.createReadStream(filePath)
        stream.on('error', () => {
          if (!res.headersSent) {
            res.statusCode = 404
            res.end('Font Not Found')
          } else if (!res.writableEnded) {
            res.end()
          }
        })
        stream.pipe(res)
      })
    }
  }
}

function normalizeHttpProxyTarget(rawTarget, blockedLocalPorts) {
  const value = (rawTarget || '').trim()
  if (!value) return ''
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return ''
    if (!parsed.hostname) return ''
    const host = parsed.hostname.toLowerCase()
    const port = parsed.port || (parsed.protocol === 'https:' ? '443' : '80')
    if ((host === 'localhost' || host === '127.0.0.1' || host === '::1') && blockedLocalPorts.includes(port)) {
      return ''
    }
    return parsed.origin
  } catch {
    return ''
  }
}

/**
 * 当本地未启动 nginx(8088) / GeoServer / Spring Boot(8080) 等外部后端服务，
 * 或代理目标未配置/无效/指向容器自身的反向代理端口导致自环时，
 * 避免 Vite 代理抛出 ECONNREFUSED、空 protocol 异常或死循环 500，优雅返回空瓦片 (204) 或 JSON 兜底。
 */
function offlineBackendFallbackPlugin({ hasApiProxy, hasGeoserverProxy, hasTileProxy }) {
  let apiLoopDetected = false
  return {
    name: 'offline-backend-fallback',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || ''
        const cleanPath = rawUrl.split('?')[0]
        const isProxyLoop = Boolean(req.headers['x-vite-proxy-hop'])
        if (isProxyLoop) {
          apiLoopDetected = true
        }

        if (
          (!hasTileProxy || isProxyLoop) &&
          (cleanPath.startsWith('/tiles_base/') ||
            cleanPath.startsWith('/tiles_toomap/') ||
            cleanPath.startsWith('/tiles_sichuan/') ||
            cleanPath.startsWith('/tiles_osm_sichuan/'))
        ) {
          res.statusCode = 204
          res.end()
          return
        }

        if ((!hasApiProxy || apiLoopDetected || isProxyLoop) && (cleanPath === '/get_geo_pg' || cleanPath.startsWith('/get_geo_pg/'))) {
          if (cleanPath.endsWith('.pbf')) {
            res.statusCode = 204
            res.end()
            return
          }
          if (req.method === 'GET' && cleanPath === '/get_geo_pg/api/tianditu/token') {
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ code: 200, data: { token: '73a87062ca36baaed0feebe7989f453a' } }))
            return
          }
          res.statusCode = 503
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ code: 503, msg: 'Backend service not available in this environment' }))
          return
        }

        if ((!hasGeoserverProxy || isProxyLoop) && (cleanPath === '/geoserver' || cleanPath.startsWith('/geoserver/'))) {
          res.statusCode = 204
          res.end()
          return
        }

        next()
      })
    }
  }
}

function createSafeProxyEntry(target, extra = {}) {
  const isHttpsTarget = /^https:/i.test(target)
  return {
    target,
    changeOrigin: true,
    agent: isHttpsTarget ? httpsProxyAgent : httpProxyAgent,
    proxyTimeout: 30000,
    headers: { 'x-vite-proxy-hop': '1' },
    ...extra,
    configure(proxy) {
      proxy.on('proxyReq', (proxyReq) => {
        proxyReq.on('error', () => {})
        if (proxyReq.getHeader('origin')) {
          proxyReq.setHeader('origin', target)
        }
      })
      proxy.on('error', (_err, req, res) => {
        if (!res || res.headersSent || res.writableEnded) return
        const cleanPath = (req?.url || '').split('?')[0]
        if (cleanPath.endsWith('.pbf')) {
          res.writeHead(204)
          res.end()
        } else {
          res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ code: 502, msg: 'Upstream proxy unreachable' }))
        }
      })
    }
  }
}

/**
 * 开发态高并发瓦片代理中间件（WMTS + 动态 PostGIS 建筑 PBF + 静态矢量瓦片/字体）：
 * 地图缩放/平移时会瞬间并发几十个瓦片请求，并频繁在途取消；
 * 直接走 Vite 内置 http-proxy 会在上游瞬时 reset 或客户端取消连接时打印大量 socket hang up 错误栈。
 * 这里统一改用原生 fetch + 分组并发队列（动态建筑 6 / 静态瓦片与 WMTS 10）+ 瞬断自动重试 + 静默处理客户端中断。
 */
function resilientTileProxyPlugin({
  geoserverTarget,
  apiTarget,
  tileTarget,
  allowFontProxyFallback = false
}) {
  const createLimiter = (maxConcurrent) => {
    let activeCount = 0
    const waitQueue = []
    return (fn) =>
      new Promise((resolve) => {
        const start = () => {
          activeCount++
          Promise.resolve()
            .then(fn)
            .finally(() => {
              activeCount--
              const next = waitQueue.shift()
              if (next) next()
              resolve()
            })
        }
        if (activeCount < maxConcurrent) {
          start()
        } else {
          waitQueue.push(start)
        }
      })
  }

  // 动态 PostGIS 建筑瓦片与静态瓦片/WMTS 分离并发池，避免重查询阻塞底图
  const dynamicTileLimit = createLimiter(6)
  const staticTileLimit = createLimiter(10)

  const resolveTileRoute = (cleanPath) => {
    if (geoserverTarget && cleanPath === '/geoserver/gwc/service/wmts') {
      return { target: geoserverTarget, runWithLimit: staticTileLimit, timeoutMs: 15000 }
    }
    if (apiTarget && cleanPath.startsWith('/get_geo_pg/') && cleanPath.endsWith('.pbf')) {
      return { target: apiTarget, runWithLimit: dynamicTileLimit, timeoutMs: 20000 }
    }
    if (
      tileTarget &&
      (cleanPath.startsWith('/tiles_toomap/') ||
        cleanPath.startsWith('/tiles_base/') ||
        cleanPath.startsWith('/tiles_sichuan/') ||
        cleanPath.startsWith('/tiles_osm_sichuan/') ||
        (allowFontProxyFallback && cleanPath.startsWith('/toomap_fonts/')))
    ) {
      return { target: tileTarget, runWithLimit: staticTileLimit, timeoutMs: 15000 }
    }
    return null
  }

  const registerMiddleware = (middlewares) => {
    middlewares.use((req, res, next) => {
      if (req.method !== 'GET') return next()
      const rawUrl = req.url || ''
      const cleanPath = rawUrl.split('?')[0]
      const route = resolveTileRoute(cleanPath)
      if (!route) return next()

      const targetUrl = `${route.target}${rawUrl}`
      const forwardHeaders = {}
      for (const h of ['accept', 'authorization', 'cookie', 'if-none-match', 'if-modified-since']) {
        if (req.headers[h]) forwardHeaders[h] = req.headers[h]
      }
      forwardHeaders['x-vite-proxy-hop'] = '1'

      let clientClosed = false
      let currentController = null
      res.on('close', () => {
        if (!res.writableEnded) {
          clientClosed = true
          if (currentController) currentController.abort()
        }
      })

      const fetchTile = async () => {
        if (clientClosed || res.writableEnded || res.destroyed) return
        for (let attempt = 0; attempt < 2; attempt++) {
          if (clientClosed || res.writableEnded || res.destroyed) return
          const controller = new AbortController()
          currentController = controller
          const timer = setTimeout(() => controller.abort(), route.timeoutMs)
          try {
            const upstream = await fetch(targetUrl, {
              method: 'GET',
              headers: forwardHeaders,
              signal: controller.signal
            })
            clearTimeout(timer)
            if (clientClosed || res.writableEnded || res.destroyed) return

            if (upstream.status === 204 || upstream.status === 304) {
              res.statusCode = upstream.status
              for (const h of ['cache-control', 'etag', 'last-modified']) {
                const val = upstream.headers.get(h)
                if (val) res.setHeader(h, val)
              }
              res.end()
              return
            }

            const buf = Buffer.from(await upstream.arrayBuffer())
            if (clientClosed || res.writableEnded || res.destroyed) return

            res.statusCode = upstream.status
            // Node fetch 已自动解压 gzip/br，不转发 content-encoding，按解压后字节长度输出
            for (const h of ['content-type', 'cache-control', 'etag', 'last-modified']) {
              const val = upstream.headers.get(h)
              if (val) res.setHeader(h, val)
            }
            res.setHeader('content-length', buf.byteLength)
            res.end(buf)
            return
          } catch {
            clearTimeout(timer)
            if (clientClosed || res.writableEnded || res.destroyed) return
            if (attempt === 0) {
              await new Promise((r) => setTimeout(r, 150))
              continue
            }
            if (!res.headersSent && !res.writableEnded) {
              res.statusCode = 204
              res.end()
            }
          } finally {
            currentController = null
          }
        }
      }

      route.runWithLimit(fetchTile)
    })
  }

  return {
    name: 'resilient-tile-proxy',
    configureServer(server) {
      registerMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      registerMiddleware(server.middlewares)
    }
  }
}

function builtinAssetsPlugin() {
  const virtualId = 'virtual:builtin-assets'
  const resolvedId = '\0' + virtualId

  const scanGlbDir = (subDir, pinFirstName) => {
    const dir = resolve(__dirname, 'public', subDir)
    if (!fs.existsSync(dir)) return []
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith('.glb'))
      .sort((a, b) => a.localeCompare(b, 'zh-CN'))

    const items = files.map((file) => {
      const name = file.replace(/\.glb$/i, '')
      return {
        id: `${subDir === 'models' ? 'model' : 'anim'}:${name}`,
        name,
        url: `/${subDir}/${encodeURIComponent(file)}`,
        source: 'builtin'
      }
    })

    if (pinFirstName) {
      const idx = items.findIndex((item) => item.name.toLowerCase() === pinFirstName.toLowerCase())
      if (idx > 0) {
        const [pinned] = items.splice(idx, 1)
        items.unshift(pinned)
      }
    }
    return items
  }

  return {
    name: 'builtin-glb-assets',
    resolveId(id) {
      if (id === virtualId) return resolvedId
      return null
    },
    load(id) {
      if (id !== resolvedId) return null
      const models = scanGlbDir('models', 'y_bot')
      const animations = scanGlbDir('animations', '街舞')
      return `export const BUILTIN_MODELS = ${JSON.stringify(models)};\nexport const BUILTIN_ANIMATIONS = ${JSON.stringify(animations)};\n`
    }
  }
}

export default defineConfig(({ mode }) => {
  // 加载环境变量，根据当前工作目录和 mode (例如 development)
  const env = loadEnv(mode, process.cwd(), '')
  // 云端沙盒容器特征：入口反代占用 8080 端口，且无本地 nginx(8088) / Spring Boot(8080)
  const isCloudSandbox = Boolean(process.env.K_SERVICE || process.env.PORT === '8080')
  const blockedLocalPorts = isCloudSandbox ? ['3000', '8080'] : ['3000']

  let apiProxyTarget = ''
  let geoserverProxyTarget = ''
  let tileProxyTarget = ''
  let allowFontProxyFallback = false

  if (isCloudSandbox) {
    // 云端沙盒：屏蔽 8080 自环与非法值，统一回退到 VITE_API_BASE_URL（默认 https://www.fungis.site）
    const fallbackOrigin =
      normalizeHttpProxyTarget(env.VITE_API_BASE_URL, blockedLocalPorts) || 'https://www.fungis.site'
    apiProxyTarget = normalizeHttpProxyTarget(env.VITE_PROXY_TARGET, blockedLocalPorts) || fallbackOrigin
    geoserverProxyTarget = normalizeHttpProxyTarget(env.VITE_GEOSERVER_TARGET, blockedLocalPorts) || fallbackOrigin
    tileProxyTarget = normalizeHttpProxyTarget(env.VITE_TILE_PROXY_TARGET, blockedLocalPorts) || fallbackOrigin
    allowFontProxyFallback = Boolean(tileProxyTarget)
  } else {
    // 本地 IDE 开发：默认走本地 127.0.0.1:8088 (nginx 切片) 与 127.0.0.1:8080 (后端/GeoServer)
    apiProxyTarget = normalizeHttpProxyTarget(env.VITE_PROXY_TARGET, blockedLocalPorts) || 'http://127.0.0.1:8080'
    geoserverProxyTarget = normalizeHttpProxyTarget(env.VITE_GEOSERVER_TARGET, blockedLocalPorts) || 'http://127.0.0.1:8080'
    tileProxyTarget = normalizeHttpProxyTarget(env.VITE_TILE_PROXY_TARGET, blockedLocalPorts) || 'http://127.0.0.1:8088'
    allowFontProxyFallback = false
  }

  const proxy = {}
  if (geoserverProxyTarget) {
    proxy['/geoserver'] = createSafeProxyEntry(geoserverProxyTarget)
  }
  if (apiProxyTarget) {
    proxy['/get_geo_pg'] = createSafeProxyEntry(apiProxyTarget, { timeout: 600000 })
  }
  if (tileProxyTarget) {
    proxy['/tiles_base'] = createSafeProxyEntry(tileProxyTarget)
    proxy['/tiles_toomap'] = createSafeProxyEntry(tileProxyTarget)
    proxy['/tiles_sichuan'] = createSafeProxyEntry(tileProxyTarget)
    // OSM 底图（/maplibre-osm）：本地 nginx 8088 /tiles_osm_sichuan/ → D:/OSM_SC_PBF/tiles_sichuan_1015
    proxy['/tiles_osm_sichuan'] = createSafeProxyEntry(tileProxyTarget)
    if (allowFontProxyFallback) {
      proxy['/toomap_fonts'] = createSafeProxyEntry(tileProxyTarget)
    }
  }

  return {
    plugins: [
      vue(),
      builtinAssetsPlugin(),
      cesium({ devMinifyCesium: true }),
      removeCesiumInjectPlugin(),
      localToomapFontsPlugin(env.TOOMAP_FONTS_DIR || 'D:/TOOMAP_DATA/fonts', allowFontProxyFallback),
      offlineBackendFallbackPlugin({
        hasApiProxy: Boolean(apiProxyTarget),
        hasGeoserverProxy: Boolean(geoserverProxyTarget),
        hasTileProxy: Boolean(tileProxyTarget)
      }),
      resilientTileProxyPlugin({
        geoserverTarget: geoserverProxyTarget,
        apiTarget: apiProxyTarget,
        tileTarget: tileProxyTarget,
        allowFontProxyFallback
      }),
      preventPbfSpaFallbackPlugin()
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    },
    optimizeDeps: {
      // 仅预构建首页首屏核心依赖，避免启动预热阶段同步打包 11MB+ Cesium 造成内存尖峰或进程退出
      include: ['vue', 'vue-router'],
      esbuildOptions: {
        sourcemap: false
      }
    },
    build: {
      outDir: env.VITE_OUT_DIR || (process.env.GITHUB_ACTIONS ? 'fungis' : 'dist'),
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
      host: '0.0.0.0',
      allowedHosts: true,
      watch: {
        ignored: ['**/dist/**', '**/fungis/**']
      },
      proxy
    },
    preview: {
      proxy
    }
  }
})
