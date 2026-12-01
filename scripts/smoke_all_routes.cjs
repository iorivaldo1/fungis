/**
 * 全站路由冒烟（headless Chrome + CDP）
 *
 * 逐条访问：主站门户 15 个业务页 + 5 个独立壳页（含守卫预期）+ 14 条 redirect 兼容路径。
 * 每条记录：最终落地路径、#app 文本长度、canvas 数、pageerror、console error、4xx/5xx 请求、
 * 自动关闭的 alert/confirm 次数（权限不足等提示会阻塞渲染进程，必须自动 accept，否则 CDP 调用永久挂起）。
 * 判定：FAIL = 有 pageerror 或 #app 无内容；WARN = 有 console error / 4xx / 落地路径不符预期；其余 PASS。
 *
 * 运行：
 *   本地  node scripts/smoke_all_routes.cjs                    # 默认 http://localhost:3010
 *   线上  node scripts/smoke_all_routes.cjs --base=https://www.fungis.site
 * 报告写入 %TEMP%\fungis-route-smoke\smoke-report[-host].json
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const http = require('node:http')
const { spawn } = require('node:child_process')

const PORT = 9336
// --base= 可覆盖，用于上线后对生产环境跑同一套用例
let BASE = 'http://localhost:3010'
const OUT_DIR = path.join(os.tmpdir(), 'fungis-route-smoke')
fs.mkdirSync(OUT_DIR, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// settle：探针命中后的额外等待，给懒加载 chunk / 首屏请求留时间
const ROUTES = [
  // ---- 主站门户 ----
  { id: 'home', path: '/', settle: 1500 },
  { id: 'maplibre', path: '/maplibre-gl', settle: 2500, probe: `!!document.querySelector('.maplibregl-canvas')`,
    note: '瓦片走 /tiles_base（Martin），服务未启时 500' },
  { id: 'maplibre-osm', path: '/maplibre-osm', settle: 3000,
    probe: `!!document.querySelector('.maplibregl-canvas') && !!document.querySelector('.osm-tile-query-btn')`,
    note: 'OSM 四川省矢量切片（/tiles_osm_sichuan）+ 4 套风格 + 旗舰版全部功能' },
  { id: 'cesium-location', path: '/cesium/location', settle: 3000, probe: `!!window.Cesium` },
  { id: 'cesium-shader', path: '/cesium/shader', settle: 3000, probe: `!!window.Cesium` },
  { id: 'tdt-location', path: '/tianditu/location', settle: 2500 },
  { id: 'baidu-location', path: '/baidu/location', settle: 2500 },
  { id: 'leaflet-location', path: '/leaflet/location', settle: 2500, probe: `!!document.querySelector('.leaflet-container')` },
  { id: 'routing', path: '/algo/routing', settle: 3000, probe: `!!document.querySelector('.leaflet-container, .map-adapter-host')`,
    note: 'pgRouting 算路依赖后端 /get_geo_pg/geo/route/*' },
  { id: 'spatial-index', path: '/algo/spatial-index', settle: 2500, probe: `!!document.querySelector('canvas')` },
  { id: 'terrain', path: '/lab3d/terrain', settle: 3500, probe: `!!document.querySelector('canvas')` },
  { id: 'simulation', path: '/lab3d/simulation', settle: 3500, probe: `!!document.querySelector('canvas')` },
  { id: 'cesium-river', path: '/lab3d/cesium-river', settle: 4000, probe: `!!document.querySelector('.cesium-widget canvas, canvas')` },
  { id: 'baidu-crs', path: '/tools/baidu-crs', settle: 2500 },
  { id: 'download-wmts', path: '/tianditu/download', settle: 2500 },
  { id: 'blog-glsl', path: '/blog/glsl', settle: 1500 },
  // ---- 独立壳与守卫 ----
  { id: 'mobile', path: '/mobile?desktop=1', expect: '/mobile', settle: 3000, minText: 1,
    probe: `!!document.querySelector('.leaflet-container')`, note: '全屏地图页，正文只有按钮文字' },
  { id: 'hhgl-login', path: '/hhgl', settle: 1500 },
  { id: 'hhgl-guard', path: '/hhgl/tdt', expect: '/hhgl', settle: 1500, clearStorage: true, note: '未登录应踢回 /hhgl' },
  { id: 'admin-login', path: '/server-admin/login', settle: 1500 },
  { id: 'admin-guard', path: '/server-admin/status', expect: '/server-admin/login', settle: 1500, clearStorage: true,
    note: '无 token 应踢回登录页' },
  // ---- redirect 兼容 ----
  { id: 'r-cesium-index', path: '/cesium', expect: '/cesium/location', settle: 3000 },
  { id: 'r-tdt-wmts', path: '/tianditu/wmts', expect: '/lab3d/cesium-river', query: 'tab=wmts', settle: 3500 },
  { id: 'r-tdt-db', path: '/tianditu/database', expect: '/lab3d/terrain', settle: 3500 },
  { id: 'r-tdt-river', path: '/tianditu/river-route-calc', expect: '/algo/routing', query: 'tab=river', settle: 3000 },
  { id: 'r-baidu-tile', path: '/baidu/tile-slice', expect: '/tools/baidu-crs', query: 'mode=slice', settle: 3000,
    note: 'WMTS 依赖 GeoServer imagery:*_bd09mc 图层' },
  { id: 'r-baidu-topic', path: '/baidu/topic-map', expect: '/tools/baidu-crs', query: 'mode=coord', settle: 3000 },
  { id: 'r-algo-qix', path: '/algorithm/quadtree', expect: '/algo/spatial-index', query: 'tab=qix', settle: 3000 },
  { id: 'r-algo-sbn', path: '/algorithm/sbn-kdtree', expect: '/algo/spatial-index', query: 'tab=sbn', settle: 3000 },
  { id: 'r-algo-gist', path: '/algorithm/postgis-rtree', expect: '/algo/spatial-index', query: 'tab=gist', settle: 3000 },
  { id: 'r-algo-astar', path: '/algorithm/astar-3d-route', expect: '/algo/routing', query: 'tab=astar', settle: 3000 },
  { id: 'r-leaflet-pgr', path: '/leaflet/road-route-calc', expect: '/algo/routing', query: 'tab=pgrouting', settle: 3000,
    note: 'pgRouting 算路依赖后端 /get_geo_pg/geo/route/*' },
  { id: 'r-three-particle', path: '/three/particle1', expect: '/lab3d/simulation', query: 'scene=particle', settle: 4000 },
  { id: 'r-three-fluid', path: '/three/fluid', expect: '/lab3d/simulation', query: 'scene=fluid', settle: 4000 },
  { id: 'r-three-river', path: '/three/river', expect: '/lab3d/simulation', query: 'scene=river', settle: 4000 },
  { id: 'r-three-tdt', path: '/three-tdt/live-scan', expect: '/lab3d/terrain', settle: 3500 },
  { id: 'alias-gispros', path: '/gispros', expect: '/gispros', settle: 1500,
    note: '首页 alias：URL 保留 /gispros，渲染首页内容' }
]

function findChrome() {
  const candidates = [
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
  ].filter(Boolean)
  return candidates.find((p) => fs.existsSync(p))
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = ''
      res.on('data', (c) => { body += c })
      res.on('end', () => { try { resolve(JSON.parse(body)) } catch (e) { reject(e) } })
    }).on('error', reject)
  })
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    const client = { ws, id: 0, pending: new Map(), events: [] }
    ws.addEventListener('open', () => resolve(client))
    ws.addEventListener('error', () => reject(new Error('ws connect failed')))
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && client.pending.has(msg.id)) {
        const p = client.pending.get(msg.id)
        client.pending.delete(msg.id)
        clearTimeout(p.timer)
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      } else if (msg.method === 'Page.javascriptDialogOpening') {
        // 模态对话框会阻塞渲染进程（后续 evaluate 永不返回），统一 accept 并记账
        client.events.push(msg)
        send(client, 'Page.handleJavaScriptDialog', { accept: true }).catch(() => {})
      } else if (msg.method) {
        client.events.push(msg)
      }
    })
  })
}

function send(client, method, params = {}, timeout = 15000) {
  const id = ++client.id
  return new Promise((resolve, reject) => {
    // 超时兜底：页面换文档或渲染进程被阻塞时，CDP 可能永不回包
    const timer = setTimeout(() => {
      if (!client.pending.has(id)) return
      client.pending.delete(id)
      reject(new Error(`CDP 超时 ${method}`))
    }, timeout)
    client.pending.set(id, { resolve, reject, timer })
    client.ws.send(JSON.stringify({ id, method, params }))
  })
}

async function evalJs(client, expression) {
  const r = await send(client, 'Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) {
    throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text || ''))
  }
  return r.result.value
}

async function waitFor(client, expression, timeout = 8000) {
  const start = Date.now()
  let last = null
  while (Date.now() - start < timeout) {
    try {
      last = await evalJs(client, expression)
      if (last) return last
    } catch (e) {
      last = e.message
    }
    await sleep(200)
  }
  return null
}

function collect(client) {
  const pageErrors = []
  const consoleErrors = []
  const httpFails = []
  const dialogs = []
  for (const msg of client.events) {
    if (msg.method === 'Page.javascriptDialogOpening') {
      dialogs.push(`${msg.params.type}: ${String(msg.params.message || '').slice(0, 80)}`)
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {}
      // 保留消息 + 第一帧调用位置（用 | 连接），便于判断异常来自业务代码还是第三方库
      const raw = (d.exception && d.exception.description || d.text || 'exception').split('\n').slice(0, 2)
      pageErrors.push(raw.join(' | ').slice(0, 260))
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 200)
      consoleErrors.push(text)
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      consoleErrors.push(String(msg.params.entry.text).slice(0, 200))
    } else if (msg.method === 'Network.responseReceived') {
      const r = msg.params.response
      if (r.status >= 400) httpFails.push(`${r.status} ${String(r.url).replace(BASE, '').slice(0, 300)}`)
    }
  }
  return { pageErrors, consoleErrors, httpFails, dialogs }
}

async function visit(client, route) {
  client.events.length = 0
  const startedAt = Date.now()
  const url = BASE + route.path
  if (route.clearStorage) {
    // 守卫用例：先清掉门户留下的游客 token，否则 requiresAuth 会被放行
    try { await evalJs(client, 'localStorage.clear(); sessionStorage.clear(); true') } catch (e) { /* about:blank 初始态 */ }
  }
  try { await send(client, 'Page.navigate', { url }) } catch (e) { /* 导航竞争 */ }
  await waitFor(client, `document.readyState === 'complete'`, 15000)
  if (route.probe) await waitFor(client, route.probe, 15000)
  await sleep(route.settle || 1200)

  const SNAP_JS = `(function () {
    const app = document.querySelector('#app')
    const text = app ? (app.innerText || '').replace(/\\s+/g, ' ').trim() : ''
    return {
      finalPath: location.pathname + location.search,
      title: document.title,
      appText: text.length,
      appExcerpt: text.slice(0, 60),
      canvas: document.querySelectorAll('canvas').length,
      panels: document.querySelectorAll('.fungis-popup-panel, .deck-panel, .leaflet-container').length,
      vueMounted: !!(app && app.__vue_app__)
    }
  })()`
  // 快照重试：换文档瞬间可能被 context destroyed / 超时打断
  let snap = null
  for (let attempt = 0; attempt < 3 && !snap; attempt++) {
    try { snap = await evalJs(client, SNAP_JS) } catch (e) { await sleep(500) }
  }
  if (!snap) throw new Error('快照失败（页面始终无响应）')
  const errs = collect(client)

  const minText = route.minText ?? 10
  const reasons = []
  if (errs.pageErrors.length) reasons.push(`pageerror×${errs.pageErrors.length}`)
  if (!snap.appText || snap.appText < minText) reasons.push('app 无内容')
  if (route.expect) {
    const okPath = snap.finalPath.split('?')[0] === route.expect
    const okQuery = !route.query || snap.finalPath.includes(route.query)
    if (!okPath || !okQuery) reasons.push(`落地不符: ${snap.finalPath} 期望 ${route.expect}${route.query ? '?' + route.query : ''}`)
  }
  const hardFail = errs.pageErrors.length > 0 || !snap.appText || snap.appText < minText
  const warn = !hardFail && (errs.consoleErrors.length > 0 || errs.httpFails.length > 0
    || (route.expect && reasons.length > 0))

  return {
    id: route.id,
    path: route.path,
    note: route.note || '',
    status: hardFail ? 'FAIL' : (warn ? 'WARN' : 'PASS'),
    reasons,
    ...snap,
    durationMs: Date.now() - startedAt,
    pageErrors: errs.pageErrors.slice(0, 3),
    consoleErrors: errs.consoleErrors.slice(0, 3),
    consoleErrorCount: errs.consoleErrors.length,
    httpFails: [...new Set(errs.httpFails)].slice(0, 4),
    httpFailCount: errs.httpFails.length,
    dialogs: errs.dialogs.slice(0, 3),
    dialogCount: errs.dialogs.length
  }
}

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7)
  const list = only ? ROUTES.filter((r) => r.id.includes(only) || r.path.includes(only)) : ROUTES

  const baseArg = (process.argv.find((a) => a.startsWith('--base=')) || '').slice(7)
  if (baseArg) {
    if (!/^https?:\/\//.test(baseArg)) throw new Error('--base 需带协议，如 https://www.fungis.site')
    BASE = baseArg.replace(/\/+$/, '')
    console.log(`目标: ${BASE}（非本地环境，注意这是真实站点）`)
  }

  const chromeExe = findChrome()
  if (!chromeExe) throw new Error('未找到 Chrome')

  const child = spawn(chromeExe, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--enable-unsafe-swiftshader',
    '--window-size=1440,900',
    '--use-gl=swiftshader',
    `--user-data-dir=${path.join(OUT_DIR, 'profile-' + Date.now())}`,
    'about:blank'
  ], { stdio: 'ignore' })

  let wsUrl = null
  for (let i = 0; i < 40 && !wsUrl; i++) {
    await sleep(300)
    try {
      const pages = await getJson(`http://127.0.0.1:${PORT}/json/list`)
      const page = pages.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
      if (page) wsUrl = page.webSocketDebuggerUrl
    } catch (e) { /* 端口未就绪 */ }
  }
  if (!wsUrl) throw new Error('无法连接 CDP')

  const client = await connect(wsUrl)
  await send(client, 'Runtime.enable')
  await send(client, 'Log.enable')
  await send(client, 'Network.enable')
  await send(client, 'Page.enable')

  const rows = []
  for (let i = 0; i < list.length; i++) {
    const route = list[i]
    let row
    try {
      row = await visit(client, route)
    } catch (e) {
      row = { id: route.id, path: route.path, status: 'FAIL', reasons: ['脚本异常: ' + e.message],
        finalPath: '', appText: 0, canvas: 0, pageErrors: [], consoleErrors: [], httpFails: [],
        consoleErrorCount: 0, httpFailCount: 0 }
    }
    rows.push(row)
    console.log(`[${i + 1}/${list.length}] ${row.status} ${row.id} ${row.path} -> ${row.finalPath} text=${row.appText} canvas=${row.canvas} err=${row.consoleErrorCount} http=${row.httpFailCount} dlg=${row.dialogCount || 0} ${row.durationMs || 0}ms${row.reasons.length ? ' | ' + row.reasons.join('; ') : ''}`)
  }

  const summary = {
    total: rows.length,
    pass: rows.filter((r) => r.status === 'PASS').length,
    warn: rows.filter((r) => r.status === 'WARN').length,
    fail: rows.filter((r) => r.status === 'FAIL').length,
    finishedAt: new Date().toISOString()
  }
  // 第 8 个字符起是协议后的 host:port，用它区分本地/线上报告，避免互相覆盖
  const hostTag = BASE.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_')
  const report = path.join(OUT_DIR, hostTag === 'localhost_3010' ? 'smoke-report.json' : `smoke-report-${hostTag}.json`)
  fs.writeFileSync(report, JSON.stringify({ summary, rows }, null, 2), 'utf8')
  console.log(`\n==== ${summary.pass}/${summary.total} PASS, ${summary.warn} WARN, ${summary.fail} FAIL ====`)
  console.log('report: ' + report)

  try { child.kill() } catch (e) { /* noop */ }
}

main().catch((e) => {
  console.error('SMOKE ERROR: ' + e.message)
  process.exit(1)
})
