/**
 * MapLibre 旗舰页去 jQuery 回归（headless Chrome + CDP）
 * 覆盖：A 底部面板互斥/点击拾取、B 坐标定位表单/台账/当前定位、C 矢量图层、
 *       D 量算与照片 EXIF、E 路径规划面板（模式/选点/坐标/多点集合）、
 *       F 规划请求与结果卡（请求态/结果文案/单多路线/卡片选中）、
 *       G 导航抽屉与 A* 堆演进动画控制条（步骤卡/键盘/播放与步进/显隐）、
 *       H 路网级别胶囊与下拉 + 图层控制面板（过滤/空提示/选路网/展开收起/道路切片）、
 *       I 路网管理弹窗 + 底图控制条 + 路线面板开合与缩放文本（级别过滤/改名/保护项/显隐/主题）
 *       J 行政区建网弹窗 + SHP 上传弹窗（级别/搜索防抖/选中汇总/相交建网/模式切换/文件识别/两段式提交）
 * 运行：先启动 dev server（默认 http://localhost:3010/maplibre-gl），再执行 node scripts/maplibre_jq_regress.cjs
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const http = require('node:http')
const { spawn } = require('node:child_process')

const PORT = 9334
const PAGE_URL = 'http://localhost:3010/maplibre-gl'
const OUT_DIR = path.join(os.tmpdir(), 'fungis-jq-regress')
fs.mkdirSync(OUT_DIR, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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
      res.on('end', () => {
        try { resolve(JSON.parse(body)) } catch (e) { reject(e) }
      })
    }).on('error', reject)
  })
}

async function connect(wsUrl) {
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
        msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
      } else if (msg.method) {
        client.events.push(msg)
      }
    })
  })
}

function send(client, method, params = {}) {
  const id = ++client.id
  return new Promise((resolve, reject) => {
    client.pending.set(id, { resolve, reject })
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

async function waitFor(client, expression, timeout = 6000) {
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
  throw new Error('waitFor timeout: ' + expression + ' | last=' + JSON.stringify(last))
}

async function clickAt(client, x, y) {
  await send(client, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 })
  await send(client, 'Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1, buttons: 1 })
  await send(client, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, buttons: 0 })
}

async function pressEscape(client) {
  const base = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 }
  await send(client, 'Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
  await send(client, 'Input.dispatchKeyEvent', { type: 'keyUp', ...base })
}

async function shot(client, name) {
  const r = await send(client, 'Page.captureScreenshot', { format: 'png' })
  const file = path.join(OUT_DIR, name)
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'))
  return file
}

const results = []
function record(id, ok, detail) {
  results.push({ id, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${detail || ''}`)
}

async function main() {
  const chromeExe = findChrome()
  if (!chromeExe) throw new Error('未找到 Chrome')

  const child = spawn(chromeExe, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--enable-unsafe-swiftshader',
    '--window-size=1280,900',
    `--user-data-dir=${path.join(OUT_DIR, 'profile-' + Date.now())}`,
    'about:blank'
  ], { stdio: 'ignore' })

  let wsUrl = null
  for (let i = 0; i < 40 && !wsUrl; i++) {
    await sleep(300)
    try {
      const list = await getJson(`http://127.0.0.1:${PORT}/json/list`)
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
      if (page) wsUrl = page.webSocketDebuggerUrl
    } catch (e) { /* 端口尚未就绪 */ }
  }
  if (!wsUrl) throw new Error('无法连接 CDP')

  const client = await connect(wsUrl)
  await send(client, 'Runtime.enable')
  await send(client, 'Page.enable')
  try { await send(client, 'Page.bringToFront') } catch (e) { /* noop */ }
  // 导航前注入：记录 window 上注册的 keydown 监听，用于区分「未注册」与「未生效」
  await send(client, 'Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__kd = []; window.__kdr = []; (function () {
      var origAdd = window.addEventListener
      var origRemove = window.removeEventListener
      window.addEventListener = function (type, fn, opts) {
        if (type === 'keydown') { window.__kd.push(String(fn).slice(0, 90)) }
        return origAdd.call(window, type, fn, opts)
      }
      window.removeEventListener = function (type, fn, opts) {
        if (type === 'keydown') { window.__kdr.push(String(fn).slice(0, 90)) }
        return origRemove.call(window, type, fn, opts)
      }
    })()`
  })
  // 当前定位回归需要地理权限与固定坐标（headless 默认拒绝）
  try {
    await send(client, 'Browser.grantPermissions', { origin: 'http://localhost:3010', permissions: ['geolocation'] })
    await send(client, 'Emulation.setGeolocationOverride', { latitude: 30.05, longitude: 104.06, accuracy: 8 })
  } catch (e) {
    console.log('geo override failed: ' + e.message)
  }
  await send(client, 'Page.navigate', { url: PAGE_URL })

  try {
    // A1 页面与脚本就绪（等地图实例、WmtsRoadManager.init 与 window keydown 注册全部完成）
    await waitFor(client, `!!document.querySelector('.maplibregl-canvas')`, 25000)
    await waitFor(client, `!!(window.WmtsRoadManager && window.WmtsRoadManager.map) && window.__kd.length > 0`, 25000)
    const btnCount = await evalJs(client, `document.querySelectorAll('.fungis-btn-group .btn-circle-tool').length`)
    const panelCount = await evalJs(client, `document.querySelectorAll('.fungis-popup-panel').length`)
    record('A1', btnCount === 8 && panelCount === 6, `buttons=${btnCount} panels=${panelCount}`)

    if (process.argv.includes('--geo')) {
      const geo = await evalJs(client, `(async () => {
        const perm = await navigator.permissions.query({ name: 'geolocation' }).then((p) => p.state).catch((e) => 'ERR ' + e.message)
        const direct = await new Promise((resolve) => {
          const t = setTimeout(() => resolve('TIMEOUT'), 6000)
          navigator.geolocation.getCurrentPosition(
            (p) => { clearTimeout(t); resolve('OK ' + p.coords.longitude + ',' + p.coords.latitude) },
            (e) => { clearTimeout(t); resolve('ERR code=' + e.code + ' ' + e.message) },
            { enableHighAccuracy: true, timeout: 4000 }
          )
        })
        return { perm, direct, hasGeo: typeof navigator.geolocation, origin: location.origin, secure: window.isSecureContext }
      })()`)
      console.log('GEO ' + JSON.stringify(geo))
      const clickProbe = await evalJs(client, `(async () => {
        const btn = document.getElementById('btnCurrentLoc')
        const st = (btn.__vueParentComponent && btn.__vueParentComponent.setupState) || null
        const before = btn.className
        btn.click()
        await new Promise((r) => setTimeout(r, 200))
        const during = btn.className
        await new Promise((r) => setTimeout(r, 1800))
        return {
          before, during, after: btn.className,
          locFn: st ? typeof st.locateCurrent : 'NO_STATE',
          locating: st ? st.currentLocating : 'NO_STATE',
          hasMap: !!(window.WmtsRoadManager && window.WmtsRoadManager.map),
          marker: !!document.querySelector('.mlgl-user-location-marker'),
          keys: st ? Object.keys(st).filter((k) => /locat|Locat/.test(k)) : []
        }
      })()`)
      console.log('CLICK ' + JSON.stringify(clickProbe))
      return
    }

    if (process.argv.includes('--diag')) {
      await sleep(2500)
      const evts = client.events
        .filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(e.params.type)))
        .map((e) => e.method + ' :: ' + (e.params.exceptionDetails?.exception?.description || (e.params.args || []).map((a) => a.value || a.description).join(' ')))
      console.log('DIAG EVENTS:\n' + evts.slice(0, 20).join('\n---\n'))
      console.log('DIAG toolsMap=' + await evalJs(client, `!!(window.WmtsRoadManager && window.WmtsRoadManager.map)`))
      console.log('DIAG jquery=' + await evalJs(client, `typeof window.$`))
      return
    }

    if (process.argv.includes('--probe')) {
      const r = await evalJs(client, `(async () => {
        document.getElementById('btnClickInfo').click()
        await new Promise(r => setTimeout(r, 300))
        const inlineAfterOpen = document.getElementById('panelClickInfo').style.display
        const legacyBind = typeof window.FungisMapLibreTools
        const legacyInit = typeof window.FungisMapLibreTools
        let got = 0
        let lastKey = null
        const probe = (ev) => { got++; lastKey = ev.key }
        window.addEventListener('keydown', probe)
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        await new Promise(r => setTimeout(r, 400))
        const afterEsc = getComputedStyle(document.getElementById('panelClickInfo')).display
        window.removeEventListener('keydown', probe)
        // 直接通过组件实例调用 setup 里的 closePanel / 读 activePanelId
        const el = document.getElementById('panelClickInfo')
        const comp = el.__vueParentComponent
        const st = comp && comp.setupState ? comp.setupState : null
        const setupPanelId = st ? st.activePanelId : 'NO_SETUP'
        let afterSetupClose = 'NO_FN'
        if (st && typeof st.closePanel === 'function') {
          st.closePanel()
          await new Promise(r => setTimeout(r, 300))
          afterSetupClose = getComputedStyle(el).display + ' | state=' + JSON.stringify(st.activePanelId)
        }
        return { inlineAfterOpen, legacyBind, legacyInit, probeGot: got, lastKey, afterEsc, kd: window.__kd, kdr: window.__kdr, measureTip: document.getElementById('measureTipText').textContent.trim(), setupPanelId, afterSetupClose }
      })()`)
      console.log('PROBE ' + JSON.stringify(r))
      const logs = client.events
        .filter((e) => e.method === 'Runtime.consoleAPICalled')
        .map((e) => e.params.type + ': ' + (e.params.args || []).map((a) => a.value ?? a.description).join(' '))
      console.log('CONSOLE:\n' + logs.slice(-15).join('\n'))
      return
    }

    // A2 初始全部收起
    const hiddenAll = await evalJs(client, `Array.from(document.querySelectorAll('.fungis-popup-panel')).every(p => getComputedStyle(p).display === 'none')`)
    record('A2', hiddenAll === true, `allHidden=${hiddenAll}`)

    // A3 点击圆形按钮展开面板 + 按钮 active
    await evalJs(client, `document.getElementById('btnClickInfo').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelClickInfo')).display !== 'none'`)
    const activeCls = await evalJs(client, `document.getElementById('btnClickInfo').classList.contains('active')`)
    record('A3', activeCls === true, `panelVisible + active=${activeCls}`)

    // A4 互斥：点定位按钮 → 点击查询收起
    await evalJs(client, `document.getElementById('btnLocate').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelLocate')).display !== 'none'`)
    const mutual = await evalJs(client, `getComputedStyle(document.getElementById('panelClickInfo')).display === 'none'
      && !document.getElementById('btnClickInfo').classList.contains('active')
      && document.getElementById('btnLocate').classList.contains('active')`)
    record('A4', mutual === true, `mutualExclusive=${mutual}`)

    // A5 再次点击同一按钮收起
    await evalJs(client, `document.getElementById('btnLocate').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelLocate')).display === 'none'`)
    const collapsed = await evalJs(client, `!document.getElementById('btnLocate').classList.contains('active')`)
    record('A5', collapsed === true, `collapsed=${collapsed}`)

    // A6 面板内关闭按钮
    await evalJs(client, `document.getElementById('btnShpPanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelShpPanel')).display !== 'none'`)
    await evalJs(client, `document.querySelector('#panelShpPanel .fungis-panel-close').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelShpPanel')).display === 'none'`)
    record('A6', true, 'close button works')

    // A7 Esc 关闭面板
    await evalJs(client, `document.getElementById('btnJsonPanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelJsonPanel')).display !== 'none'`)
    await pressEscape(client)
    await waitFor(client, `getComputedStyle(document.getElementById('panelJsonPanel')).display === 'none'`)
    record('A7', true, 'Esc closes panel')

    // A8 量算：Esc 优先退出测量且面板保持展开
    await evalJs(client, `document.getElementById('btnMeasurePanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelMeasurePanel')).display !== 'none'`)
    await evalJs(client, `document.getElementById('btnMeasureDistance').click()`)
    await waitFor(client, `document.getElementById('measureTipText').textContent.includes('测距中')`)
    await pressEscape(client)
    await waitFor(client, `document.getElementById('measureTipText').textContent.includes('测量已完成')`)
    const panelStillOpen = await evalJs(client, `getComputedStyle(document.getElementById('panelMeasurePanel')).display !== 'none'`)
    record('A8', panelStillOpen === true, `measureStopped, panelKept=${panelStillOpen}`)

    // A9 Esc 第二次才关面板
    await pressEscape(client)
    await waitFor(client, `getComputedStyle(document.getElementById('panelMeasurePanel')).display === 'none'`)
    record('A9', true, 'second Esc closes panel')

    // A10 点击拾取：勾选后点地图 → 三系坐标更新 + 红点标记
    await evalJs(client, `document.getElementById('btnClickInfo').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelClickInfo')).display !== 'none'`)
    await evalJs(client, `document.getElementById('chkClickInfoActive').click()`)
    await waitFor(client, `document.getElementById('chkClickInfoActive').checked === true`)
    await clickAt(client, 640, 420)
    const wgs = await waitFor(client, `(() => { const t = document.getElementById('valWgsLng').textContent.trim(); return t !== '--' ? t : '' })()`, 8000)
    const detail = await evalJs(client, `({
      wgsLat: document.getElementById('valWgsLat').textContent.trim(),
      bdLng: document.getElementById('valBdLng').textContent.trim(),
      zone: document.getElementById('valProjZone').textContent.trim(),
      projX: document.getElementById('valProjX').textContent.trim(),
      marker: !!document.querySelector('.mlgl-click-marker')
    })`)
    const pickOk = /^-?\d+\.\d+$/.test(wgs) && /^-?\d+\.\d+$/.test(detail.wgsLat) && detail.zone.includes('带') && /^\d+\.\d+$/.test(detail.projX) && detail.marker
    record('A10', !!pickOk, `wgs=${wgs},${detail.wgsLat} bd=${detail.bdLng} zone=${detail.zone} projX=${detail.projX} marker=${detail.marker}`)

    // A11 关闭面板后再次点击地图 → 自动展开（原 togglePanel 行为保留）
    await pressEscape(client)
    await waitFor(client, `getComputedStyle(document.getElementById('panelClickInfo')).display === 'none'`)
    await clickAt(client, 700, 460)
    await waitFor(client, `getComputedStyle(document.getElementById('panelClickInfo')).display !== 'none'`, 8000)
    record('A11', true, 'map click auto-opens panel')

    // A12 取消勾选 → 红点清除，且后续点击不再弹面板
    await evalJs(client, `document.getElementById('chkClickInfoActive').click()`)
    await waitFor(client, `!document.querySelector('.mlgl-click-marker')`)
    await pressEscape(client)
    await waitFor(client, `getComputedStyle(document.getElementById('panelClickInfo')).display === 'none'`)
    await clickAt(client, 760, 500)
    await sleep(600)
    const stayHidden = await evalJs(client, `getComputedStyle(document.getElementById('panelClickInfo')).display === 'none'`)
    record('A12', stayHidden === true, `disabledPicking, panelStaysHidden=${stayHidden}`)

    // A13 未迁移模块（坐标定位）表单联动仍正常
    await evalJs(client, `document.getElementById('btnLocate').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelLocate')).display !== 'none'`)
    await evalJs(client, `(() => { const s = document.getElementById('locateCrsSelect'); s.value = 'CGCS2000'; s.dispatchEvent(new Event('change')) })()`)
    await waitFor(client, `getComputedStyle(document.getElementById('rowLocateZone')).display !== 'none'`)
    const locateOk = await evalJs(client, `getComputedStyle(document.getElementById('rowLocateFormat')).display === 'none'
      && document.getElementById('lblCoordX').textContent.trim() === 'X (东向):'`)
    record('A13', locateOk === true, `locateFormLinkage=${locateOk}`)
    await evalJs(client, `document.getElementById('btnLocate').click()`)

    // ============ B 组：坐标定位表单 / 定位台账 / 当前定位（刀 2 迁入 Vue）============
    // alert 换成记录器避免原生对话框阻塞 CDP；记录行数只数首列以 # 开头的行（排除空态行）
    await evalJs(client, `window.__alerts = []; window.__origAlert = window.alert; window.alert = (m) => window.__alerts.push(String(m)); window.__rowCount = () => Array.from(document.querySelectorAll('#locationTableBody tr')).filter((r) => r.cells[0].textContent.trim().startsWith('#')).length`)
    const setVal = (id, v) => evalJs(client, `(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(String(v))}; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })) })()`)
    const cellText = (i, c) => evalJs(client, `(() => { const rows = Array.from(document.querySelectorAll('#locationTableBody tr')).filter((r) => r.cells[0].textContent.trim().startsWith('#')); const row = rows[${i}]; return row ? row.cells[${c}].textContent.trim() : '' })()`)

    // B1 表单联动：CGCS2000 → 分带行显示、格式行隐藏、标签 X/Y；切回 WGS84 → 标签复位（原实现会残留 X/Y）
    await evalJs(client, `document.getElementById('btnLocate').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelLocate')).display !== 'none'`)
    await setVal('locateCrsSelect', 'CGCS2000')
    await waitFor(client, `getComputedStyle(document.getElementById('rowLocateZone')).display !== 'none'`)
    const b1a = await evalJs(client, `getComputedStyle(document.getElementById('rowLocateFormat')).display === 'none'
      && document.getElementById('lblCoordX').textContent.trim() === 'X (东向):'
      && document.getElementById('lblCoordY').textContent.trim() === 'Y (北向):'`)
    await setVal('locateCrsSelect', 'WGS84')
    await waitFor(client, `getComputedStyle(document.getElementById('rowLocateZone')).display === 'none'`)
    const b1b = await evalJs(client, `document.getElementById('lblCoordX').textContent.trim() === '经度:'
      && document.getElementById('lblCoordY').textContent.trim() === '纬度:'`)
    record('B1', b1a === true && b1b === true, `crsRows=${b1a} labelReset=${b1b}`)

    // B2 WGS84 度数定位 → 台账 1 行 / marker 1 个 / 徽标 1 / 地图飞行
    await setVal('locateCoordX', '102.5542')
    await setVal('locateCoordY', '35.1036')
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await waitFor(client, `window.__rowCount() === 1`)
    const b2 = await evalJs(client, `({
      text: (() => { const r = Array.from(document.querySelectorAll('#locationTableBody tr')).find((x) => x.cells[0].textContent.trim().startsWith('#')); return r ? r.cells[1].textContent.trim() : '' })(),
      markers: document.querySelectorAll('.mlgl-locate-marker').length,
      badge: document.getElementById('btnLocTableBadge').textContent.trim(),
      badgeShown: getComputedStyle(document.getElementById('btnLocTableBadge')).display !== 'none'
    })`)
    record('B2', b2.text === '102.55420, 35.10360' && b2.markers === 1 && b2.badge === '1' && b2.badgeShown === true, `text=${b2.text} markers=${b2.markers} badge=${b2.badge}/${b2.badgeShown}`)

    // B3 度分秒定位 → 102°33'15.12" = 102.55420
    await setVal('locateFormatSelect', 'dms')
    await waitFor(client, `getComputedStyle(document.getElementById('rowLocateDmsX')).display !== 'none'
      && getComputedStyle(document.getElementById('rowLocateDecimal')).display === 'none'`)
    await setVal('dmsXdeg', '102'); await setVal('dmsXmin', '33'); await setVal('dmsXsec', '15.12')
    await setVal('dmsYdeg', '35'); await setVal('dmsYmin', '6'); await setVal('dmsYsec', '12.96')
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await waitFor(client, `window.__rowCount() === 2`)
    const b3 = await cellText(1, 1)
    record('B3', b3 === '102.55420, 35.10360', `dms=${b3}`)

    // B4 BD09 定位 → 结果与页面 bd09ToWgs84 一致
    await setVal('locateCrsSelect', 'BD09')
    const bd = await evalJs(client, `(() => { const w = window.bd09ToWgs84(102.5542, 35.1036); return w[0].toFixed(5) + ', ' + w[1].toFixed(5) })()`)
    await setVal('locateCoordX', '102.5542')
    await setVal('locateCoordY', '35.1036')
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await waitFor(client, `window.__rowCount() === 3`)
    const b4 = await cellText(2, 1)
    record('B4', b4 === bd, `bd09=${b4} expect=${bd}`)

    // B5 CGCS2000 带号前缀（34 + 550531.46）→ 反算回经纬度
    await setVal('locateCrsSelect', 'CGCS2000')
    const cg = await evalJs(client, `(() => {
      const projStr = '+proj=tmerc +lat_0=0 +lon_0=102 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs'
      const p = window.proj4('EPSG:4326', projStr, [102.5542, 35.1036])
      return { x: p[0].toFixed(2), y: p[1].toFixed(2) }
    })()`)
    await setVal('locateCoordX', '34' + cg.x)
    await setVal('locateCoordY', cg.y)
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await waitFor(client, `window.__rowCount() === 4`)
    const b5 = await cellText(3, 1)
    record('B5', b5 === '102.55420, 35.10360', `x=34${cg.x} y=${cg.y} got=${b5}`)

    // B6 台账显隐：隐藏 → marker 少一个且 title 变「显示」；再点 → 恢复
    await evalJs(client, `Array.from(document.querySelectorAll('#locationTableBody tr')).find((r) => r.cells[0].textContent.trim() === '#1').querySelectorAll('.table-action-icon-btn')[0].click()`)
    await waitFor(client, `document.querySelectorAll('.mlgl-locate-marker').length === 3`)
    const b6a = await evalJs(client, `Array.from(document.querySelectorAll('#locationTableBody tr')).find((r) => r.cells[0].textContent.trim() === '#1').querySelector('.table-action-icon-btn').title`)
    await evalJs(client, `Array.from(document.querySelectorAll('#locationTableBody tr')).find((r) => r.cells[0].textContent.trim() === '#1').querySelectorAll('.table-action-icon-btn')[0].click()`)
    await waitFor(client, `document.querySelectorAll('.mlgl-locate-marker').length === 4`)
    const b6b = await evalJs(client, `Array.from(document.querySelectorAll('#locationTableBody tr')).find((r) => r.cells[0].textContent.trim() === '#1').querySelector('.table-action-icon-btn').title`)
    record('B6', b6a === '显示' && b6b === '隐藏', `hiddenTitle=${b6a} shownTitle=${b6b}`)

    // B7 聚焦第 2 条 + 删除第 1 条 → 剩 3 行、marker 3 个、ID 不重排
    await evalJs(client, `Array.from(document.querySelectorAll('#locationTableBody tr')).find((r) => r.cells[0].textContent.trim() === '#2').querySelectorAll('.table-action-icon-btn')[1].click()`)
    await sleep(900)
    const b7focus = await evalJs(client, `(() => { const c = window.WmtsRoadManager.map.getCenter(); return Math.abs(c.lng - 102.5542) < 0.6 && Math.abs(c.lat - 35.1036) < 0.6 })()`)
    await evalJs(client, `Array.from(document.querySelectorAll('#locationTableBody tr')).find((r) => r.cells[0].textContent.trim() === '#1').querySelectorAll('.table-action-icon-btn')[2].click()`)
    await waitFor(client, `window.__rowCount() === 3`)
    const b7 = await evalJs(client, `({ markers: document.querySelectorAll('.mlgl-locate-marker').length, ids: Array.from(document.querySelectorAll('#locationTableBody tr')).filter((r) => r.cells[0].textContent.trim().startsWith('#')).map((r) => r.cells[0].textContent.trim()) })`)
    record('B7', b7focus === true && b7.markers === 3 && b7.ids[0] === '#2', `focus=${b7focus} markers=${b7.markers} ids=${JSON.stringify(b7.ids)}`)

    // B8 清空表单
    await evalJs(client, `document.getElementById('btnClearLocateForm').click()`)
    const b8 = await evalJs(client, `['locateCoordX','locateCoordY','dmsXdeg','dmsXmin','dmsXsec','dmsYdeg','dmsYmin','dmsYsec'].every((id) => document.getElementById(id).value === '')`)
    record('B8', b8 === true, `formCleared=${b8}`)

    // B9 空输入 → 提示且不新增记录
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await sleep(400)
    const b9 = await evalJs(client, `({ alerts: window.__alerts.slice(), rows: window.__rowCount() })`)
    record('B9', b9.alerts[0] === '请输入有效的坐标数值' && b9.rows === 3, `alerts=${JSON.stringify(b9.alerts)} rows=${b9.rows}`)

    // B10 清空所有标记 → 空态、marker 归零、徽标隐藏
    await evalJs(client, `document.getElementById('btnClearAllLocations').click()`)
    await waitFor(client, `document.querySelectorAll('.mlgl-locate-marker').length === 0`)
    const b10 = await evalJs(client, `({ rows: window.__rowCount(), empty: document.getElementById('locationTableBody').textContent.includes('暂无定位点数据'), badgeShown: getComputedStyle(document.getElementById('btnLocTableBadge')).display !== 'none' })`)
    record('B10', b10.rows === 0 && b10.empty === true && b10.badgeShown === false, JSON.stringify(b10))

    // B11 当前设备定位（geolocation 已 mock 到 104.06, 30.05）
    await evalJs(client, `document.getElementById('btnCurrentLoc').click()`)
    let geoOk = false
    let geoErr = ''
    try {
      await waitFor(client, `!!document.querySelector('.mlgl-user-location-marker')`, 12000)
      // flyTo 有动画，要轮询到相机到位后再判定
      await waitFor(client, `(() => { const c = window.WmtsRoadManager.map.getCenter(); return Math.abs(c.lng - 104.06) < 1 && Math.abs(c.lat - 30.05) < 1 })()`, 12000)
      geoOk = true
    } catch (e) {
      geoErr = await evalJs(client, `window.__alerts.slice(-1)[0] || ''`)
    }
    const geoCenter = await evalJs(client, `(() => { const c = window.WmtsRoadManager.map.getCenter(); return c.lng.toFixed(3) + ',' + c.lat.toFixed(3) })()`)
    record('B11', geoOk === true, `userMarker=${geoOk} center=${geoCenter} lastAlert=${geoErr}`)

    // 恢复原生 alert，避免影响后续断言
    await evalJs(client, `window.alert = window.__origAlert`)

    // B12 截图留证：造 2 条记录后展开台账面板
    await setVal('locateCrsSelect', 'WGS84')
    await setVal('locateFormatSelect', 'degree')
    await setVal('locateCoordX', '102.5542'); await setVal('locateCoordY', '35.1036')
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await waitFor(client, `window.__rowCount() === 1`)
    await setVal('locateCoordX', '103.0011'); await setVal('locateCoordY', '35.5022')
    await evalJs(client, `document.getElementById('btnDoLocate').click()`)
    await waitFor(client, `window.__rowCount() === 2`)
    await evalJs(client, `document.getElementById('btnLocationTable').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelLocationTable')).display !== 'none'`)
    await sleep(500)
    const fileTable = await shot(client, 'maplibre-locate-table.png')
    record('B12', true, fileTable)

    // ============ C 组：SHP / JSON 矢量图层（刀 3 迁入 Vue）============
    await evalJs(client, `window.__alerts = []; window.alert = (m) => window.__alerts.push(String(m))`)

    // C1 SHP 面板空态 + 拖拽态类名来回切换
    await evalJs(client, `document.getElementById('btnShpPanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelShpPanel')).display !== 'none'`)
    const c1empty = await evalJs(client, `document.getElementById('shpLayerList').textContent.includes('暂无加载图层')`)
    await evalJs(client, `document.getElementById('shpDropBox').dispatchEvent(new Event('dragover', { bubbles: true }))`)
    const c1on = await evalJs(client, `document.getElementById('shpDropBox').classList.contains('dragging')`)
    await evalJs(client, `document.getElementById('shpDropBox').dispatchEvent(new Event('dragleave', { bubbles: true }))`)
    const c1off = await evalJs(client, `document.getElementById('shpDropBox').classList.contains('dragging')`)
    record('C1', c1empty === true && c1on === true && c1off === false, `empty=${c1empty} dragOn=${c1on} dragOff=${c1off}`)

    // C2 SHP 面板注入非 shp 文件 → 提示且列表不变
    await evalJs(client, `(() => {
      const dt = new DataTransfer()
      dt.items.add(new File(['hello'], 'note.txt', { type: 'text/plain' }))
      const input = document.getElementById('shpFileInput')
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await waitFor(client, `window.__alerts.length > 0`)
    const c2 = await evalJs(client, `({ alerts: window.__alerts.slice(), cards: document.querySelectorAll('#shpLayerList .layer-item-card').length, inputCleared: document.getElementById('shpFileInput').value === '' })`)
    record('C2', c2.alerts[0] === '未检测到 .shp 或 .zip 压缩包文件' && c2.cards === 0 && c2.inputCleared === true, `alerts=${JSON.stringify(c2.alerts)} cards=${c2.cards} cleared=${c2.inputCleared}`)

    // C3 JSON 面板注入 geojson → 卡片 1 张（名称/色点/3 按钮/标注下拉 2 字段）
    await evalJs(client, `document.getElementById('btnJsonPanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelJsonPanel')).display !== 'none'`)
    await evalJs(client, `(() => {
      const gj = { type: 'FeatureCollection', features: [
        { type: 'Feature', properties: { name: 'pt-a', code: 101 }, geometry: { type: 'Point', coordinates: [102.5, 35.1] } },
        { type: 'Feature', properties: { name: 'pt-b', code: 102 }, geometry: { type: 'Point', coordinates: [102.6, 35.2] } },
        { type: 'Feature', properties: { name: 'poly', code: 103 }, geometry: { type: 'Polygon', coordinates: [[[102.4, 35.0], [102.7, 35.0], [102.7, 35.3], [102.4, 35.3], [102.4, 35.0]]] } }
      ] }
      const dt = new DataTransfer()
      dt.items.add(new File([JSON.stringify(gj)], 'demo.geojson', { type: 'application/json' }))
      const input = document.getElementById('jsonFileInput')
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await waitFor(client, `document.querySelectorAll('#jsonLayerList .layer-item-card').length === 1`)
    const c3 = await evalJs(client, `(() => {
      const card = document.querySelector('#jsonLayerList .layer-item-card')
      const sel = card.querySelector('select')
      return {
        name: card.querySelector('.layer-card-left span:last-child').textContent.trim(),
        dot: !!card.querySelector('.layer-color-dot'),
        buttons: card.querySelectorAll('.table-action-icon-btn').length,
        options: sel ? Array.from(sel.options).map((o) => o.value) : [],
        empty: document.getElementById('jsonLayerList').textContent.includes('暂无加载图层')
      }
    })()`)
    record('C3', c3.name === 'demo.geojson' && c3.dot === true && c3.buttons === 2
      && JSON.stringify(c3.options) === JSON.stringify(['', 'name', 'code']) && c3.empty === false,
      `name=${c3.name} dot=${c3.dot} buttons=${c3.buttons} options=${JSON.stringify(c3.options)}`)

    // C4 地图上 source / fill / line / circle 均已注册，且视野飞到数据范围
    const c4 = await evalJs(client, `(() => {
      const m = window.WmtsRoadManager.map
      return { src: !!m.getSource('src_json_1'), fill: !!m.getLayer('fill_json_1'), line: !!m.getLayer('line_json_1'), circle: !!m.getLayer('circle_json_1') }
    })()`)
    let c4fit = false
    try {
      await waitFor(client, `(() => { const c = window.WmtsRoadManager.map.getCenter(); return Math.abs(c.lng - 102.55) < 0.5 && Math.abs(c.lat - 35.15) < 0.5 })()`, 8000)
      c4fit = true
    } catch (e) { c4fit = false }
    record('C4', c4.src && c4.fill && c4.line && c4.circle && c4fit, `src=${c4.src} fill=${c4.fill} line=${c4.line} circle=${c4.circle} fit=${c4fit}`)

    // C5 取消/恢复勾选 → 三层 visibility 同步（label 尚未创建，跳过不报错）
    await evalJs(client, `document.querySelector('#jsonLayerList .layer-item-card input[type=checkbox]').click()`)
    await waitFor(client, `window.WmtsRoadManager.map.getLayoutProperty('fill_json_1', 'visibility') === 'none'`)
    const c5a = await evalJs(client, `(() => { const m = window.WmtsRoadManager.map; return ['fill_json_1','line_json_1','circle_json_1'].every((id) => m.getLayoutProperty(id, 'visibility') === 'none') })()`)
    await evalJs(client, `document.querySelector('#jsonLayerList .layer-item-card input[type=checkbox]').click()`)
    await waitFor(client, `window.WmtsRoadManager.map.getLayoutProperty('fill_json_1', 'visibility') === 'visible'`)
    const c5b = await evalJs(client, `(() => { const m = window.WmtsRoadManager.map; return ['fill_json_1','line_json_1','circle_json_1'].every((id) => m.getLayoutProperty(id, 'visibility') === 'visible') })()`)
    record('C5', c5a === true && c5b === true, `hidden=${c5a} shown=${c5b}`)

    // C6 标注下拉选 name → label 图层创建，text-field 为 get name；选空 → 图层移除
    await evalJs(client, `(() => { const s = document.querySelector('#jsonLayerList .layer-item-card select'); s.value = 'name'; s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await waitFor(client, `!!window.WmtsRoadManager.map.getLayer('label_json_1')`)
    const c6field = await evalJs(client, `JSON.stringify(window.WmtsRoadManager.map.getLayoutProperty('label_json_1', 'text-field'))`)
    await evalJs(client, `(() => { const s = document.querySelector('#jsonLayerList .layer-item-card select'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await waitFor(client, `!window.WmtsRoadManager.map.getLayer('label_json_1')`)
    record('C6', c6field === '["get","name"]', `textField=${c6field} removedOnEmpty=true`)

    // C7 聚焦按钮 → 地图回到图层范围
    await evalJs(client, `(() => { window.WmtsRoadManager.map.jumpTo({ center: [110, 40], zoom: 8 }); return true })()`)
    await evalJs(client, `document.querySelectorAll('#jsonLayerList .layer-item-card .table-action-icon-btn')[0].click()`)
    let c7 = false
    try {
      await waitFor(client, `(() => { const c = window.WmtsRoadManager.map.getCenter(); return Math.abs(c.lng - 102.55) < 0.5 && Math.abs(c.lat - 35.15) < 0.5 })()`, 8000)
      c7 = true
    } catch (e) { c7 = false }
    record('C7', c7 === true, `focusFit=${c7}`)

    // C8 删除按钮 → 卡片消失、source 摘除、回空态
    await evalJs(client, `document.querySelectorAll('#jsonLayerList .layer-item-card .table-action-icon-btn')[1].click()`)
    await waitFor(client, `document.querySelectorAll('#jsonLayerList .layer-item-card').length === 0`)
    const c8 = await evalJs(client, `({
      src: !!window.WmtsRoadManager.map.getSource('src_json_1'),
      empty: document.getElementById('jsonLayerList').textContent.includes('暂无加载图层')
    })`)
    record('C8', c8.src === false && c8.empty === true, `src=${c8.src} empty=${c8.empty}`)

    // C9 一次注入 2 个文件 → 2 张卡片；清空全部图层 → 卡片与 source 全清
    await evalJs(client, `(() => {
      const mk = (n, lng) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: n }, geometry: { type: 'Point', coordinates: [lng, 35] } }] })
      const dt = new DataTransfer()
      dt.items.add(new File([JSON.stringify(mk('a', 102.5))], 'a.geojson', { type: 'application/json' }))
      dt.items.add(new File([JSON.stringify(mk('b', 103.5))], 'b.geojson', { type: 'application/json' }))
      const input = document.getElementById('jsonFileInput')
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await waitFor(client, `document.querySelectorAll('#jsonLayerList .layer-item-card').length === 2`)
    const c9names = await evalJs(client, `Array.from(document.querySelectorAll('#jsonLayerList .layer-item-card .layer-card-left span:last-child')).map((s) => s.textContent.trim())`)
    await evalJs(client, `document.getElementById('btnClearAllJson').click()`)
    await waitFor(client, `document.querySelectorAll('#jsonLayerList .layer-item-card').length === 0`)
    const c9 = await evalJs(client, `({
      srcs: ['src_json_2', 'src_json_3'].filter((id) => !!window.WmtsRoadManager.map.getSource(id)).length,
      empty: document.getElementById('jsonLayerList').textContent.includes('暂无加载图层')
    })`)
    record('C9', JSON.stringify(c9names) === JSON.stringify(['a.geojson', 'b.geojson']) && c9.srcs === 0 && c9.empty === true,
      `names=${JSON.stringify(c9names)} leftSources=${c9.srcs} empty=${c9.empty}`)

    // C10 截图留证：造 2 个图层 + 选一个标注字段，展开 JSON 面板
    await evalJs(client, `(() => {
      const gj = { type: 'FeatureCollection', features: [
        { type: 'Feature', properties: { name: 'p1' }, geometry: { type: 'Point', coordinates: [102.5, 35.1] } },
        { type: 'Feature', properties: { name: 'p2' }, geometry: { type: 'Point', coordinates: [102.6, 35.2] } },
        { type: 'Feature', properties: { name: 'poly' }, geometry: { type: 'Polygon', coordinates: [[[102.4, 35.0], [102.7, 35.0], [102.7, 35.3], [102.4, 35.3], [102.4, 35.0]]] } }
      ] }
      const dt = new DataTransfer()
      dt.items.add(new File([JSON.stringify(gj)], 'demo.geojson', { type: 'application/json' }))
      dt.items.add(new File([JSON.stringify(gj)], 'demo2.geojson', { type: 'application/json' }))
      const input = document.getElementById('jsonFileInput')
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await waitFor(client, `document.querySelectorAll('#jsonLayerList .layer-item-card').length === 2`)
    await evalJs(client, `(() => { const s = document.querySelector('#jsonLayerList .layer-item-card select'); s.value = 'name'; s.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await sleep(900)
    const fileLayer = await shot(client, 'maplibre-vector-layers.png')
    record('C10', true, fileLayer)

    // ===================== D 组：空间量算 + 照片 EXIF（最后两个 jQuery 模块 Vue 化） =====================
    await evalJs(client, `document.getElementById('btnMeasurePanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelMeasurePanel')).display !== 'none'`)
    const rect = await evalJs(client, `(() => { const r = document.querySelector('.maplibregl-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } })()`)
    const cx = rect.x + Math.round(rect.w / 2)
    const cy = rect.y + Math.round(rect.h / 2)

    // dblclick 用 CDP 合成；部分环境不会派发地图的 dblclick，补一条 DOM 事件兜底
    async function dblclickAt(x, y, doneExpr) {
      await send(client, 'Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 2, buttons: 1 })
      await send(client, 'Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 2, buttons: 0 })
      let ok = false
      try { await waitFor(client, doneExpr, 3000); ok = true } catch (e) { /* 交给兜底 */ }
      if (!ok) {
        await evalJs(client, `document.querySelector('.maplibregl-canvas').dispatchEvent(new MouseEvent('dblclick', { clientX: ${x}, clientY: ${y}, bubbles: true }))`)
      }
    }

    // D1 启动测距：按钮 active 派生 + 光标十字 + 提示文案
    await evalJs(client, `document.getElementById('btnMeasureDistance').click()`)
    await waitFor(client, `document.querySelector('.maplibregl-canvas').style.cursor === 'crosshair'`)
    const d1 = await evalJs(client, `({
      dist: document.getElementById('btnMeasureDistance').classList.contains('active'),
      area: document.getElementById('btnMeasureArea').classList.contains('active'),
      tip: document.getElementById('measureTipText').textContent.trim(),
      cursor: document.querySelector('.maplibregl-canvas').style.cursor
    })`)
    record('D1', d1.dist === true && d1.area === false && d1.tip.includes('测距中') && d1.cursor === 'crosshair',
      `active=${d1.dist} tip=${d1.tip.slice(0, 10)} cursor=${d1.cursor}`)

    // D2 三点折线 + 双击收尾 → measure-source 有几何、段距离与总长气泡
    await clickAt(client, cx - 90, cy - 50)
    await clickAt(client, cx + 50, cy - 50)
    await clickAt(client, cx + 50, cy + 70)
    await dblclickAt(cx + 50, cy + 70, `document.getElementById('measureTipText').textContent.includes('测量已完成')`)
    await waitFor(client, `document.getElementById('measureTipText').textContent.includes('测量已完成')`)
    const d2 = await evalJs(client, `(() => {
      const src = window.WmtsRoadManager.map.getSource('measure-source')
      const feats = (src && src._data && src._data.features) || []
      const texts = Array.from(document.querySelectorAll('.mlgl-measure-badge')).map((e) => e.textContent.trim())
      return {
        kinds: feats.map((f) => f.geometry.type),
        badges: texts,
        total: texts.filter((t) => t.startsWith('总长: ')),
        active: document.getElementById('btnMeasureDistance').classList.contains('active'),
        cursor: document.querySelector('.maplibregl-canvas').style.cursor
      }
    })()`)
    record('D2', d2.kinds.includes('LineString') && d2.kinds.includes('Point') && d2.total.length === 1 && /^总长: [\d.]+ (km|m)$/.test(d2.total[0]) && d2.active === false && d2.cursor === '',
      `kinds=${d2.kinds.join('/')} total=${d2.total[0]} active=${d2.active}`)

    // D3 测面：三点 + 双击闭合 → 面和总面积气泡（含亩换算）
    await evalJs(client, `document.getElementById('btnMeasureArea').click()`)
    await waitFor(client, `document.getElementById('measureTipText').textContent.includes('测面中')`)
    const badgesBeforeArea = await evalJs(client, `document.querySelectorAll('.mlgl-measure-badge').length`)
    await clickAt(client, cx - 110, cy + 30)
    await clickAt(client, cx - 20, cy - 40)
    await clickAt(client, cx + 110, cy + 40)
    await dblclickAt(cx + 110, cy + 40, `document.getElementById('measureTipText').textContent.includes('测量已完成')`)
    await waitFor(client, `Array.from(document.querySelectorAll('.mlgl-measure-badge')).some((e) => e.textContent.includes('总面积'))`)
    const d3 = await evalJs(client, `(() => {
      const src = window.WmtsRoadManager.map.getSource('measure-source')
      const feats = (src && src._data && src._data.features) || []
      const area = Array.from(document.querySelectorAll('.mlgl-measure-badge')).map((e) => e.textContent.trim()).filter((t) => t.startsWith('总面积: '))
      return { hasPolygon: feats.some((f) => f.geometry.type === 'Polygon'), area, badgesBefore: ${badgesBeforeArea} }
    })()`)
    record('D3', d3.hasPolygon === true && d3.area.length === 1 && /^总面积: [\d.]+ (km²|m²)/.test(d3.area[0]),
      `polygon=${d3.hasPolygon} area=${d3.area[0]}`)

    // D4 清除：气泡与几何全清、提示回到初始文案、按钮不再 active
    await evalJs(client, `document.getElementById('btnMeasureClear').click()`)
    await waitFor(client, `document.querySelectorAll('.mlgl-measure-badge').length === 0`)
    const d4 = await evalJs(client, `(() => {
      const src = window.WmtsRoadManager.map.getSource('measure-source')
      return {
        feats: ((src && src._data && src._data.features) || []).length,
        tip: document.getElementById('measureTipText').textContent.trim(),
        actives: document.querySelectorAll('.measure-btn.active').length
      }
    })()`)
    record('D4', d4.feats === 0 && d4.tip === '选择上方测距或测面工具开始测量。' && d4.actives === 0,
      `features=${d4.feats} tip=${d4.tip.slice(0, 8)} actives=${d4.actives}`)

    // D5 照片 EXIF：用桩替掉解析库（只验证本页的落点/预览接线），注入带 GPS 的照片
    await evalJs(client, `(() => {
      window.__origExif = window.EXIF
      window.__fakeExifTags = {
        GPSLatitude: [{ numerator: 35, denominator: 1 }, { numerator: 6, denominator: 1 }, { numerator: 12, denominator: 1 }],
        GPSLatitudeRef: 'N',
        GPSLongitude: [{ numerator: 102, denominator: 1 }, { numerator: 33, denominator: 1 }, { numerator: 15, denominator: 1 }],
        GPSLongitudeRef: 'E',
        DateTimeOriginal: '2026:11:27 10:00:00'
      }
      window.EXIF = {
        getData(file, cb) { cb.call({}) },
        getTag(img, tag) { return (window.__fakeExifTags || {})[tag] }
      }
      const bin = atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==')
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      const dt = new DataTransfer()
      dt.items.add(new File([bytes], 'gps-photo.png', { type: 'image/png' }))
      const input = document.getElementById('photoFileInputGeneral')
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
    await waitFor(client, `document.querySelectorAll('.mlgl-photo-marker').length === 1`)
    await waitFor(client, `(() => { const c = window.WmtsRoadManager.map.getCenter(); return Math.abs(c.lng - 102.554167) < 0.02 && Math.abs(c.lat - 35.103333) < 0.02 })()`, 12000)
    const d5a = await evalJs(client, `({
      markers: document.querySelectorAll('.mlgl-photo-marker').length,
      inputCleared: document.getElementById('photoFileInputGeneral').value === ''
    })`)
    await evalJs(client, `document.querySelector('.mlgl-photo-marker').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('modalPhotoPreview')).display === 'flex'`)
    const filePreview = await shot(client, 'maplibre-photo-preview.png')
    const d5b = await evalJs(client, `({
      title: document.getElementById('photoPreviewTitle').textContent.trim(),
      meta: document.getElementById('photoPreviewMeta').textContent.replace(/\\s+/g, ' ').trim(),
      srcIsBlob: document.getElementById('photoPreviewImg').getAttribute('src').startsWith('blob:')
    })`)
    record('D5', d5a.markers === 1 && d5a.inputCleared === true && d5b.title === 'gps-photo.png'
      && d5b.meta.includes('2026:11:27 10:00:00') && d5b.meta.includes('102.554167, 35.103333') && d5b.srcIsBlob === true,
      `markers=${d5a.markers} title=${d5b.title} meta=${d5b.meta.slice(0, 46)} shot=${filePreview}`)

    // D6 预览浮层关闭（CSS 默认 display:none，显式写回 none）
    await evalJs(client, `document.getElementById('btnClosePhotoPreview').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('modalPhotoPreview')).display === 'none'`)
    // 收尾：还原解析库并摘掉照片标记，避免影响后续截图
    await evalJs(client, `(() => {
      window.EXIF = window.__origExif
      document.querySelectorAll('.mlgl-photo-marker').forEach((el) => el.remove())
      return true
    })()`)
    record('D6', true, 'preview closed on close button')

    // D7 截图留证：量算面板展开态（按钮 active + 提示文案），面板全程保持展开
    const d7open = await evalJs(client, `getComputedStyle(document.getElementById('panelMeasurePanel')).display !== 'none'`)
    await evalJs(client, `document.getElementById('btnMeasureArea').click()`)
    await sleep(400)
    const fileMeasure = await shot(client, 'maplibre-measure-photo.png')
    record('D7', d7open === true, fileMeasure)
    await evalJs(client, `document.getElementById('btnMeasureClear').click()`)
    await evalJs(client, `document.getElementById('btnMeasurePanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelMeasurePanel')).display === 'none'`)

    // ============ E 组：路径规划面板（模式/选点/坐标/多点集合迁入 Vue）============
    // 坐标输入框不再是状态存储：断言同时看管理器快照与 Vue 渲染出的文本/样式/图钉要素
    await evalJs(client, `document.getElementById('btnToggleRoutePanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('routePanel')).display !== 'none'
      && !!window.PgrbRouteManager && window.PgrbRouteManager.isInitialized === true`)
    const e1 = await evalJs(client, `({
      active: document.getElementById('paradigm1to1').classList.contains('active'),
      start: getComputedStyle(document.getElementById('groupSingleStart')).display,
      end: getComputedStyle(document.getElementById('groupSingleEnd')).display,
      multiOrig: getComputedStyle(document.getElementById('groupMultiOrigins')).display,
      multiDest: getComputedStyle(document.getElementById('groupMultiDestinations')).display,
      bridge: typeof window.PgrbRouteManager.subscribeUi === 'function'
    })`)
    record('E1', e1.active === true && e1.start === 'flex' && e1.end === 'flex'
      && e1.multiOrig === 'none' && e1.multiDest === 'none' && e1.bridge === true, JSON.stringify(e1))

    // E2 切到 1 对 N：active 迁移、终点集合出现、终点行隐藏
    await evalJs(client, `document.getElementById('paradigm1toN').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('groupMultiDestinations')).display !== 'none'`)
    const e2 = await evalJs(client, `({
      active: document.getElementById('paradigm1toN').classList.contains('active'),
      oldActive: document.getElementById('paradigm1to1').classList.contains('active'),
      end: getComputedStyle(document.getElementById('groupSingleEnd')).display,
      start: getComputedStyle(document.getElementById('groupSingleStart')).display,
      paradigm: window.PgrbRouteManager.currentParadigm
    })`)
    record('E2', e2.active === true && e2.oldActive === false && e2.end === 'none' && e2.start === 'flex'
      && e2.paradigm === '1_to_n', JSON.stringify(e2))

    // E3 切回 1 对 1：分组复原
    await evalJs(client, `document.getElementById('paradigm1to1').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('groupMultiDestinations')).display === 'none'`)
    const e3 = await evalJs(client, `({
      start: getComputedStyle(document.getElementById('groupSingleStart')).display,
      end: getComputedStyle(document.getElementById('groupSingleEnd')).display,
      multi: getComputedStyle(document.getElementById('groupMultiOrigins')).display
    })`)
    record('E3', e3.start === 'flex' && e3.end === 'flex' && e3.multi === 'none', JSON.stringify(e3))

    // E4 坐标弹窗：逐字输入即写回管理器快照，面板文本/高亮/图钉要素同步
    await evalJs(client, `document.getElementById('btnOpenCoordModal').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('coordInputModal')).display === 'flex'`)
    await setVal('startLng', '102.5542')
    await setVal('startLat', '35.1036')
    await setVal('endLng', '103.5')
    await setVal('endLat', '35.9')
    await waitFor(client, `document.getElementById('textStartCoord').textContent.trim() === '102.55420, 35.10360'`)
    const e4 = await evalJs(client, `({
      endText: document.getElementById('textEndCoord').textContent.trim(),
      hasCoord: document.getElementById('groupSingleStart').classList.contains('has-coord'),
      pins: window.PgrbRouteManager.currentPinsGeojson.features.length,
      store: window.PgrbRouteManager.routeCoords.startLng
    })`)
    record('E4', e4.endText === '103.50000, 35.90000' && e4.hasCoord === true && e4.pins === 2
      && e4.store === '102.5542', JSON.stringify(e4))

    // E5 确定关闭弹窗 + 互换起终点（只读管理器状态，不再读 DOM value）
    await evalJs(client, `document.getElementById('btnConfirmCoordModal').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('coordInputModal')).display === 'none'`)
    await evalJs(client, `document.getElementById('btnSwapWaypoints').click()`)
    await waitFor(client, `document.getElementById('textStartCoord').textContent.trim() === '103.50000, 35.90000'`)
    const e5 = await evalJs(client, `({
      startInput: document.getElementById('startLng').value,
      start: window.PgrbRouteManager.routeCoords.startLng,
      end: window.PgrbRouteManager.routeCoords.endLng
    })`)
    record('E5', e5.startInput === '103.5' && e5.start === '103.5' && e5.end === '102.5542', JSON.stringify(e5))

    // E6 地图选点：按钮文案/高亮切换，点图后坐标写回并自动复位拾取态
    await evalJs(client, `document.getElementById('btnPickStart').click()`)
    await waitFor(client, `document.getElementById('btnPickStart').textContent.trim() === '正在选点...'`)
    const e6a = await evalJs(client, `({
      active: document.getElementById('btnPickStart').classList.contains('active'),
      endLabel: document.getElementById('btnPickEnd').textContent.trim(),
      cursor: window.WmtsRoadManager.map.getContainer().classList.contains('picking-cursor')
    })`)
    await clickAt(client, 700, 420)
    await waitFor(client, `window.PgrbRouteManager.routeCoords.startLng !== '103.5'`)
    await waitFor(client, `document.getElementById('btnPickStart').textContent.trim() === '地图选点'`)
    const e6b = await evalJs(client, `({
      lng: parseFloat(window.PgrbRouteManager.routeCoords.startLng),
      lat: parseFloat(window.PgrbRouteManager.routeCoords.startLat),
      picking: window.PgrbRouteManager.pickingMode,
      cursor: window.WmtsRoadManager.map.getContainer().classList.contains('picking-cursor')
    })`)
    record('E6', e6a.active === true && e6a.endLabel === '地图选点' && e6a.cursor === true
      && e6b.lng > 100 && e6b.lat > 30 && e6b.picking === null && e6b.cursor === false,
      JSON.stringify({ e6a, e6b }))

    // E7 N 对 1：起点集合连续选点 → 列表渲染/删除/清空
    await evalJs(client, `document.getElementById('paradigmNto1').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('groupMultiOrigins')).display !== 'none'`)
    const e7a = await evalJs(client, `({
      start: getComputedStyle(document.getElementById('groupSingleStart')).display,
      end: getComputedStyle(document.getElementById('groupSingleEnd')).display
    })`)
    await evalJs(client, `document.getElementById('btnContinuousPickOrigins').click()`)
    await waitFor(client, `document.getElementById('btnContinuousPickOrigins').textContent.trim() === '正在连续选起点 (点击地图添加)'`)
    await clickAt(client, 600, 380)
    await clickAt(client, 640, 460)
    await waitFor(client, `document.querySelectorAll('#origPointsList .multi-point-row').length === 2`)
    const e7b = await evalJs(client, `({
      count: document.getElementById('origPointsCount').textContent.trim(),
      tags: Array.from(document.querySelectorAll('#origPointsList .point-tag-badge')).map((e) => e.textContent.trim()),
      pins: window.PgrbRouteManager.currentPinsGeojson.features.filter((f) => f.properties.type === 'orig').length
    })`)
    await evalJs(client, `document.querySelectorAll('#origPointsList .btn-del-point')[0].click()`)
    await waitFor(client, `document.querySelectorAll('#origPointsList .multi-point-row').length === 1`)
    const e7c = await evalJs(client, `Array.from(document.querySelectorAll('#origPointsList .point-tag-badge')).map((e) => e.textContent.trim())`)
    await evalJs(client, `document.getElementById('btnClearOrigins').click()`)
    await waitFor(client, `document.querySelectorAll('#origPointsList .multi-point-row').length === 0`)
    const e7d = await evalJs(client, `({
      empty: !!document.querySelector('#origPointsList .empty-points-tip'),
      count: document.getElementById('origPointsCount').textContent.trim()
    })`)
    record('E7', e7a.start === 'none' && e7a.end === 'flex' && e7b.count === '2'
      && e7b.tags.join(',') === 'S1,S2' && e7b.pins === 2 && e7c.join(',') === 'S1'
      && e7d.empty === true && e7d.count === '0',
      JSON.stringify({ e7a, e7b, e7c, e7d }))

    // E8 重置：坐标、面板文本、多点集合全部回空态
    await evalJs(client, `document.getElementById('btnResetRoute').click()`)
    await waitFor(client, `document.getElementById('textStartCoord').textContent.trim() === '在地图上点击选起点'`)
    const e8 = await evalJs(client, `({
      inputs: ['startLng', 'startLat', 'endLng', 'endLat'].every((id) => document.getElementById(id).value === ''),
      store: window.PgrbRouteManager.routeCoords,
      hasCoord: document.getElementById('groupSingleStart').classList.contains('has-coord'),
      dests: document.querySelectorAll('#destPointsList .multi-point-row').length,
      origs: document.querySelectorAll('#origPointsList .multi-point-row').length
    })`)
    const fileRoute = await shot(client, 'maplibre-route-panel.png')
    record('E8', e8.inputs === true && e8.store.startLng === '' && e8.store.endLng === ''
      && e8.hasCoord === false && e8.dests === 0 && e8.origs === 0, JSON.stringify(e8) + ' shot=' + fileRoute)

    // ============ F 组：规划请求与结果卡（请求态 / 结果文案 / 单多路线 / 卡片选中）============
    // 后端不可达，规划请求用桩 fetch 代替：先断言进行中态，再断言失败文案与按钮复位
    const f1 = await evalJs(client, `({
      section: getComputedStyle(document.getElementById('routeResultSection')).display,
      status: document.getElementById('resStatus').textContent.trim(),
      color: getComputedStyle(document.getElementById('resStatus')).color,
      navAction: getComputedStyle(document.getElementById('rowNavAction')).display
    })`)
    record('F1', f1.section === 'none' && f1.status === '已重置' && f1.color === 'rgb(56, 189, 248)'
      && f1.navAction === 'none', JSON.stringify(f1))

    await evalJs(client, `document.getElementById('paradigm1to1').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('groupSingleEnd')).display === 'flex'`)
    await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      mgr.selectedNetworkId = 'regress-net'
      // 本组只验证结果卡状态机，不验证边界：清掉后端下发的边界，避免坐标落在范围外提前返回
      mgr.currentNetworkBoundary = null
      mgr.currentNetworkMeta = null
      mgr.setRouteCoords({ startLng: '104.03', startLat: '30.32', endLng: '104.03', endLat: '30.44' })
      if (!window.__origFetch) window.__origFetch = window.fetch
      window.fetch = () => new Promise((resolve) => setTimeout(() => resolve(new Response(
        JSON.stringify({ code: 500, message: '模拟规划失败' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      )), 600))
      return true
    })()`)
    await evalJs(client, `document.getElementById('btnPlanRoute').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('routeResultSection')).display !== 'none'
      && document.getElementById('btnPlanRoute').disabled === true
      && document.getElementById('btnPlanRoute').textContent.trim() === '计算中...'`, 3000)
    const f2a = await evalJs(client, `({
      section: getComputedStyle(document.getElementById('routeResultSection')).display,
      status: document.getElementById('resStatus').textContent.trim()
    })`)
    await waitFor(client, `document.getElementById('resStatus').textContent.trim() === '模拟规划失败'
      && document.getElementById('btnPlanRoute').disabled === false`, 8000)
    const f2b = await evalJs(client, `({
      status: document.getElementById('resStatus').textContent.trim(),
      color: getComputedStyle(document.getElementById('resStatus')).color,
      label: document.getElementById('btnPlanRoute').textContent.trim(),
      iconKept: !!document.querySelector('#btnPlanRoute svg'),
      planning: window.PgrbRouteManager.isPlanning,
      visible: window.PgrbRouteManager.routeResult.visible
    })`)
    record('F2', f2a.section === 'flex' && f2a.status === '计算中...'
      && f2b.status === '模拟规划失败' && f2b.color === 'rgb(239, 68, 68)'
      && f2b.label === '开始规划路径' && f2b.iconKept === true && f2b.planning === false && f2b.visible === true,
      JSON.stringify({ f2a, f2b }))
    await evalJs(client, `window.fetch = window.__origFetch`)

    // F3 1:1 成功结果：里程/节点/导航按钮/路径图层全部由快照驱动
    await evalJs(client, `window.PgrbRouteManager.renderRouteResult({
      code: 200,
      data: {
        totalDistance: 12345,
        startNode: 11,
        endNode: 99,
        geometry: { type: 'LineString', coordinates: [[102.55, 35.1], [102.8, 35.3], [103.5, 35.9]] }
      }
    }, '12.3 ms')`)
    await waitFor(client, `document.getElementById('resStatus').textContent.trim() === '规划成功 (12.3 ms)'`)
    const f3 = await evalJs(client, `({
      status: document.getElementById('resStatus').textContent.trim(),
      color: getComputedStyle(document.getElementById('resStatus')).color,
      distance: document.getElementById('resDistance').textContent.trim(),
      nodes: document.getElementById('resNodes').textContent.trim(),
      rowDistance: getComputedStyle(document.getElementById('rowDistance')).display,
      rowNodes: getComputedStyle(document.getElementById('rowNodes')).display,
      multiStats: getComputedStyle(document.getElementById('multiRouteStats')).display,
      navAction: getComputedStyle(document.getElementById('rowNavAction')).display,
      routeFeatures: window.WmtsRoadManager.map.getSource('route-single-source')._data.features.length
    })`)
    const fileResult = await shot(client, 'maplibre-route-result.png')
    record('F3', f3.status === '规划成功 (12.3 ms)' && f3.color === 'rgb(16, 185, 129)'
      && f3.distance === '12.35 km' && f3.nodes === '11 -> 99'
      && f3.rowDistance === 'flex' && f3.rowNodes === 'block' && f3.multiStats === 'none'
      && f3.navAction === 'block' && f3.routeFeatures === 1,
      JSON.stringify(f3) + ' shot=' + fileResult)

    // F4 多路线结果：单路线行隐藏、汇总与卡片列表出现
    await evalJs(client, `window.PgrbRouteManager.renderMultiRoutesResult([
      { totalDistance: 5000, geometry: { coordinates: [[102.55, 35.1], [102.7, 35.2]] } },
      { totalDistance: 6100, geometry: { coordinates: [[102.55, 35.1], [102.9, 35.6]] } }
    ], '8.0 ms', '1_to_n')`)
    await waitFor(client, `document.querySelectorAll('#multiRouteList .multi-route-card-item').length === 2`)
    const f4 = await evalJs(client, `({
      status: document.getElementById('resStatus').textContent.trim(),
      rowDistance: getComputedStyle(document.getElementById('rowDistance')).display,
      rowNodes: getComputedStyle(document.getElementById('rowNodes')).display,
      multiStats: getComputedStyle(document.getElementById('multiRouteStats')).display,
      count: document.getElementById('resMultiCount').textContent.trim(),
      tags: Array.from(document.querySelectorAll('#multiRouteList .point-tag-badge')).map((e) => e.textContent.trim()),
      dists: Array.from(document.querySelectorAll('#multiRouteList .multi-route-card-item > span')).map((e) => e.textContent.trim()),
      selected: Array.from(document.querySelectorAll('#multiRouteList .multi-route-card-item')).map((e) => e.classList.contains('selected')),
      navAction: getComputedStyle(document.getElementById('rowNavAction')).display
    })`)
    const fileMulti = await shot(client, 'maplibre-route-multi-result.png')
    record('F4', f4.status === '规划成功 (8.0 ms)' && f4.rowDistance === 'none' && f4.rowNodes === 'none'
      && f4.multiStats === 'block' && f4.count === '2' && f4.tags.join(',') === 'D1,D2'
      && f4.dists.join(',') === '5.00 km,6.10 km' && f4.selected.join(',') === 'true,false'
      && f4.navAction === 'block', JSON.stringify(f4) + ' shot=' + fileMulti)

    // F5 点第二张卡片：选中态与地图高亮同步
    await evalJs(client, `document.querySelectorAll('#multiRouteList .multi-route-card-item')[1].click()`)
    await waitFor(client, `document.querySelectorAll('#multiRouteList .multi-route-card-item')[1].classList.contains('selected')`)
    const f5 = await evalJs(client, `(() => {
      const data = window.WmtsRoadManager.map.getSource('route-multi-source')._data
      return {
        selected: Array.from(document.querySelectorAll('#multiRouteList .multi-route-card-item')).map((e) => e.classList.contains('selected')),
        flags: data.features.map((f) => f.properties.selected),
        focused: window.PgrbRouteManager.currentFocusedMultiIdx
      }
    })()`)
    record('F5', f5.selected.join(',') === 'false,true' && f5.flags.join(',') === 'false,true'
      && f5.focused === 1, JSON.stringify(f5))

    // F6 重置：结果区收起、状态回“已重置”、卡片列表清空
    await evalJs(client, `document.getElementById('btnResetRoute').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('routeResultSection')).display === 'none'`)
    const f6 = await evalJs(client, `({
      section: getComputedStyle(document.getElementById('routeResultSection')).display,
      status: document.getElementById('resStatus').textContent.trim(),
      color: getComputedStyle(document.getElementById('resStatus')).color,
      cards: document.querySelectorAll('#multiRouteList .multi-route-card-item').length,
      multiStats: getComputedStyle(document.getElementById('multiRouteStats')).display,
      navAction: getComputedStyle(document.getElementById('rowNavAction')).display,
      rowDistance: getComputedStyle(document.getElementById('rowDistance')).display
    })`)
    record('F6', f6.section === 'none' && f6.status === '已重置' && f6.color === 'rgb(56, 189, 248)'
      && f6.cards === 0 && f6.multiStats === 'none' && f6.navAction === 'none'
      && f6.rowDistance === 'flex', JSON.stringify(f6))
    await evalJs(client, `document.getElementById('btnCloseRoutePanel').click()`)
    await sleep(400)

    // ============ G 组：导航抽屉 + A* 堆演进动画控制条（刀 3 迁入 Vue）============
    // 用 guideCache 直给三节点引导，不依赖路名接口；动画仍用桩 fetch 造帧
    await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      const steps = [
        { maneuver: 'depart', instruction: '从起点出发向南', distanceText: '0 m', coordinate: [104.03, 30.32], coords: [[104.03, 30.32], [104.04, 30.33]] },
        { maneuver: 'right', instruction: '右转进入天府大道', distanceText: '800 m', coordinate: [104.04, 30.33], coords: [[104.04, 30.33], [104.05, 30.35]] },
        { maneuver: 'arrive', instruction: '到达终点', distanceText: '0 m', coordinate: [104.05, 30.35], coords: [[104.05, 30.35], [104.06, 30.36]] }
      ]
      mgr.currentRouteData = { coordinates: [[104.03, 30.32], [104.04, 30.33], [104.05, 30.35]], totalDistance: 5000, guideCache: { steps } }
      mgr.setRouteResult({ navActionVisible: true })
      return true
    })()`)
    await evalJs(client, `document.getElementById('btnOpenNavDrawer').click()`)
    await waitFor(client, `document.getElementById('navDrawerPanel').classList.contains('open')
      && document.querySelectorAll('#navThreeStepsList .nav-three-node-item').length === 3`)
    await sleep(450)
    const g1 = await evalJs(client, `({
      open: document.getElementById('navDrawerPanel').classList.contains('open'),
      visible: window.PgrbRouteManager.navDrawer.visible,
      transform: getComputedStyle(document.getElementById('navDrawerPanel')).transform,
      tx: (() => {
        const m = getComputedStyle(document.getElementById('navDrawerPanel')).transform.match(/matrix\\(([^)]+)\\)/)
        return m ? Math.abs(parseFloat(m[1].split(',')[4])) : 999
      })(),
      subtitle: document.getElementById('navTripSubtitle').textContent.trim(),
      progress: document.getElementById('navStepProgressText').textContent.trim(),
      prevDisabled: document.getElementById('btnNavPrevStep').disabled,
      nextDisabled: document.getElementById('btnNavNextStep').disabled,
      cards: document.querySelectorAll('#navThreeStepsList .nav-three-node-item').length,
      emptyHint: (document.querySelector('#navThreeStepsList .empty-hint') || {}).textContent,
      badges: Array.from(document.querySelectorAll('#navThreeStepsList .maneuver-badge')).map((e) => e.textContent.trim()),
      roles: Array.from(document.querySelectorAll('#navThreeStepsList .step-role-tag')).map((e) => e.textContent.trim())
    })`)
    const fileNav = await shot(client, 'maplibre-nav-drawer.png')
    record('G1', g1.open === true && g1.visible === true && g1.tx < 0.5
      && g1.subtitle === '总里程 5.00 km · 共 3 个转向节点' && g1.progress === '步骤 1 / 3'
      && g1.prevDisabled === true && g1.nextDisabled === false && g1.cards === 3
      && String(g1.emptyHint).trim() === '已是路线起点，无前置步骤'
      && g1.badges.join(',') === '起点,右转' && g1.roles.join(',') === '当前步,后一步',
      JSON.stringify(g1) + ' shot=' + fileNav)

    // G2 后一步：计数、前后禁用态、当前步高亮与地图分段同步
    await evalJs(client, `document.getElementById('btnNavNextStep').click()`)
    await waitFor(client, `document.getElementById('navStepProgressText').textContent.trim() === '步骤 2 / 3'`)
    const g2 = await evalJs(client, `({
      progress: document.getElementById('navStepProgressText').textContent.trim(),
      prevDisabled: document.getElementById('btnNavPrevStep').disabled,
      nextDisabled: document.getElementById('btnNavNextStep').disabled,
      idx: window.PgrbRouteManager.currentNavStepIdx,
      currBadge: (document.querySelector('#navThreeStepsList .role-curr .maneuver-badge') || {}).textContent,
      roles: Array.from(document.querySelectorAll('#navThreeStepsList .step-role-tag')).map((e) => e.textContent.trim()),
      segment: (window.WmtsRoadManager.map.getSource('nav-segment-source')._data.features || []).length
    })`)
    record('G2', g2.progress === '步骤 2 / 3' && g2.prevDisabled === false && g2.nextDisabled === false
      && g2.idx === 1 && String(g2.currBadge).trim() === '右转'
      && g2.roles.join(',') === '前一步,当前步,后一步' && g2.segment === 1, JSON.stringify(g2))

    // G3 点第三张步骤卡 → 直接跳到末步，后一步禁用且末卡提示已到终点
    await evalJs(client, `document.querySelectorAll('#navThreeStepsList .nav-three-node-item')[2].click()`)
    await waitFor(client, `document.getElementById('navStepProgressText').textContent.trim() === '步骤 3 / 3'`)
    const g3 = await evalJs(client, `({
      progress: document.getElementById('navStepProgressText').textContent.trim(),
      idx: window.PgrbRouteManager.currentNavStepIdx,
      nextDisabled: document.getElementById('btnNavNextStep').disabled,
      emptyHint: (document.querySelector('#navThreeStepsList .empty-hint') || {}).textContent,
      currBadge: (document.querySelector('#navThreeStepsList .role-curr .maneuver-badge') || {}).textContent
    })`)
    record('G3', g3.progress === '步骤 3 / 3' && g3.idx === 2 && g3.nextDisabled === true
      && String(g3.emptyHint).trim() === '已到达目的地，无后续步骤'
      && String(g3.currBadge).trim() === '到达', JSON.stringify(g3))

    // G4 键盘左方向键：抽屉展开时才接管，回退到第 2 步
    await evalJs(client, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))`)
    await waitFor(client, `document.getElementById('navStepProgressText').textContent.trim() === '步骤 2 / 3'`)
    const g4 = await evalJs(client, `({
      progress: document.getElementById('navStepProgressText').textContent.trim(),
      idx: window.PgrbRouteManager.currentNavStepIdx
    })`)
    record('G4', g4.progress === '步骤 2 / 3' && g4.idx === 1, JSON.stringify(g4))

    // G5 收起：抽屉回到屏外，地图分段高亮清空
    await evalJs(client, `document.getElementById('btnNavClose').click()`)
    await waitFor(client, `!document.getElementById('navDrawerPanel').classList.contains('open')`)
    await sleep(450)
    const g5 = await evalJs(client, `({
      open: document.getElementById('navDrawerPanel').classList.contains('open'),
      visible: window.PgrbRouteManager.navDrawer.visible,
      transform: getComputedStyle(document.getElementById('navDrawerPanel')).transform,
      segment: (window.WmtsRoadManager.map.getSource('nav-segment-source')._data.features || []).length
    })`)
    record('G5', g5.open === false && g5.visible === false && g5.transform !== 'matrix(1, 0, 0, 1, 0, 0)'
      && g5.segment === 0, JSON.stringify(g5))

    // G6 分析演进：桩 fetch 返回 4 帧，控制条展开并自动播放（拉大速度避免跑完）
    await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      mgr.setRouteCoords({ startLng: '104.03', startLat: '30.32', endLng: '104.06', endLat: '30.36' })
      mgr.animSpeed = 60000
      window.fetch = () => Promise.resolve(new Response(JSON.stringify({
        code: 200,
        data: {
          steps: [
            { action: 'PUSH', node: 1, coord: [104.03, 30.32] },
            { action: 'PUSH', node: 2, coord: [104.04, 30.33] },
            { action: 'POP', node: 2, coord: [104.04, 30.33] },
            { action: 'PUSH', node: 3, coord: [104.05, 30.35] }
          ],
          geometry: { type: 'FeatureCollection', features: [] }
        }
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      return true
    })()`)
    await evalJs(client, `document.getElementById('btnAnimateRoute').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('animateCtrlBar')).display === 'flex'`, 8000)
    const g6 = await evalJs(client, `({
      bar: getComputedStyle(document.getElementById('animateCtrlBar')).display,
      playing: window.PgrbRouteManager.isAnimPlaying,
      playLabel: document.getElementById('btnAnimPlayPause').textContent.trim(),
      badge: document.getElementById('animStateBadge').textContent.trim(),
      stepCur: document.getElementById('animStepCur').textContent.trim(),
      stepTotal: document.getElementById('animStepTotal').textContent.trim(),
      progress: document.getElementById('animProgressBar').style.width,
      btnLabel: document.getElementById('btnAnimateRoute').textContent.trim(),
      btnDisabled: document.getElementById('btnAnimateRoute').disabled,
      nodes: (window.WmtsRoadManager.map.getSource('anim-nodes-source')._data.features || []).length
    })`)
    record('G6', g6.bar === 'flex' && g6.playing === true && g6.playLabel === '暂停' && g6.badge === '播放中'
      && g6.stepCur === '1' && g6.stepTotal === '4' && g6.progress === '25%'
      && g6.btnLabel === '分析演进' && g6.btnDisabled === false && g6.nodes === 1, JSON.stringify(g6))

    // G7 暂停 + 下一步 + 速度输入：文案与进度都随状态变
    await evalJs(client, `document.getElementById('btnAnimPlayPause').click()`)
    await evalJs(client, `document.getElementById('btnAnimNext').click()`)
    await evalJs(client, `(() => {
      const range = document.getElementById('animSpeedRange')
      range.value = '25'
      range.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    })()`)
    await waitFor(client, `document.getElementById('animStepCur').textContent.trim() === '2'`)
    const g7 = await evalJs(client, `({
      playing: window.PgrbRouteManager.isAnimPlaying,
      playLabel: document.getElementById('btnAnimPlayPause').textContent.trim(),
      badge: document.getElementById('animStateBadge').textContent.trim(),
      stepCur: document.getElementById('animStepCur').textContent.trim(),
      progress: document.getElementById('animProgressBar').style.width,
      speedText: document.getElementById('animSpeedVal').textContent.trim(),
      speed: window.PgrbRouteManager.animSpeed
    })`)
    record('G7', g7.playing === false && g7.playLabel === '播放' && g7.badge === '暂停'
      && g7.stepCur === '2' && g7.progress === '50%' && g7.speedText === '25ms' && g7.speed === 25,
      JSON.stringify(g7))

    // G8 清除：控制条收起、帧图层清空
    await evalJs(client, `document.getElementById('btnAnimStop').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('animateCtrlBar')).display === 'none'`)
    const g8 = await evalJs(client, `({
      bar: getComputedStyle(document.getElementById('animateCtrlBar')).display,
      playing: window.PgrbRouteManager.isAnimPlaying,
      stepCur: document.getElementById('animStepCur').textContent.trim(),
      nodes: (window.WmtsRoadManager.map.getSource('anim-nodes-source')._data.features || []).length
    })`)
    record('G8', g8.bar === 'none' && g8.playing === false && g8.stepCur === '0' && g8.nodes === 0,
      JSON.stringify(g8))

    // ============ H 组：路网级别胶囊/下拉 + 图层控制面板（刀 4 迁入 Vue）============
    // 直接喂 networksList 并冻结范围请求，避免回归依赖后端路网接口
    await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      window.__origLoadRange = mgr.loadRoadNetworkRange
      mgr.loadRoadNetworkRange = () => Promise.resolve()
      mgr.networksList = [
        { id: 'xzq_city_1_3d', name: '成都市城市路网', level: 'city' },
        { id: 'xzq_city_2_3d', name: '绵阳市城市路网', level: 'city' },
        { id: 'xzq_county_1_3d', name: '成华区立体路网', level: 'county' }
      ]
      mgr.selectedLevelFilter = 'county'
      mgr.updateNetworkDropdown(null, false)
      return true
    })()`)
    await waitFor(client, `document.querySelectorAll('#selRoadNetwork option').length === 1
      && document.getElementById('selRoadNetwork').value === 'xzq_county_1_3d'`)
    const h1 = await evalJs(client, `({
      pills: document.querySelectorAll('.level-pill-group .level-radio-item').length,
      active: (document.querySelector('.level-pill-group .level-radio-item.active') || {}).id,
      checked: (document.querySelector('.level-pill-group input[name="levelFilter"]:checked') || {}).value,
      options: Array.from(document.querySelectorAll('#selRoadNetwork option')).map((e) => e.textContent.trim()),
      value: document.getElementById('selRoadNetwork').value,
      level: window.PgrbRouteManager.networkUi.level,
      selectedId: window.PgrbRouteManager.networkUi.selectedId
    })`)
    record('H1', h1.pills === 5 && h1.active === 'levelItemCounty' && h1.checked === 'county'
      && h1.options.join(',') === '成华区立体路网' && h1.value === 'xzq_county_1_3d'
      && h1.level === 'county' && h1.selectedId === 'xzq_county_1_3d', JSON.stringify(h1))

    // H2 点「市级」胶囊：active/checked 跟随镜像，下拉换成两条市级路网
    await evalJs(client, `document.getElementById('levelItemCity').click()`)
    await waitFor(client, `document.querySelectorAll('#selRoadNetwork option').length === 2`)
    const h2 = await evalJs(client, `({
      active: (document.querySelector('.level-pill-group .level-radio-item.active') || {}).id,
      checked: (document.querySelector('.level-pill-group input[name="levelFilter"]:checked') || {}).value,
      countyActive: document.getElementById('levelItemCounty').classList.contains('active'),
      options: Array.from(document.querySelectorAll('#selRoadNetwork option')).map((e) => e.textContent.trim()),
      value: document.getElementById('selRoadNetwork').value,
      level: window.PgrbRouteManager.selectedLevelFilter,
      mirrorLevel: window.PgrbRouteManager.networkUi.level
    })`)
    record('H2', h2.active === 'levelItemCity' && h2.checked === 'city' && h2.countyActive === false
      && h2.options.join(',') === '成都市城市路网,绵阳市城市路网' && h2.value === 'xzq_city_1_3d'
      && h2.level === 'city' && h2.mirrorLevel === 'city', JSON.stringify(h2))

    // H3 切到 SHP：无自定义路网时只显示空提示，选中值清空
    await evalJs(client, `document.getElementById('levelItemShp').click()`)
    await waitFor(client, `document.getElementById('selRoadNetwork').value === ''
      && document.querySelectorAll('#selRoadNetwork option').length === 1`)
    const h3 = await evalJs(client, `({
      active: (document.querySelector('.level-pill-group .level-radio-item.active') || {}).id,
      text: document.getElementById('selRoadNetwork').options[0].textContent.trim(),
      value: document.getElementById('selRoadNetwork').value,
      emptyTip: window.PgrbRouteManager.networkUi.emptyTip,
      selectedId: window.PgrbRouteManager.networkUi.selectedId,
      options: window.PgrbRouteManager.networkUi.options.length
    })`)
    record('H3', h3.active === 'levelItemShp'
      && h3.text === '当前暂无自定义 SHP 路网配置，请在“路网管理”中上传添加'
      && h3.value === '' && h3.emptyTip.indexOf('SHP 路网配置') > -1
      && h3.selectedId === '' && h3.options === 0, JSON.stringify(h3))

    // H4 下拉选第二条市级路网：选中值写回管理器镜像并落 localStorage
    await evalJs(client, `document.getElementById('levelItemCity').click()`)
    await waitFor(client, `document.getElementById('selRoadNetwork').value === 'xzq_city_1_3d'`)
    await evalJs(client, `(() => {
      const sel = document.getElementById('selRoadNetwork')
      sel.value = 'xzq_city_2_3d'
      sel.dispatchEvent(new Event('change', { bubbles: true }))
      return true
    })()`)
    await waitFor(client, `window.PgrbRouteManager.selectedNetworkId === 'xzq_city_2_3d'`)
    const h4 = await evalJs(client, `({
      value: document.getElementById('selRoadNetwork').value,
      selectedId: window.PgrbRouteManager.selectedNetworkId,
      mirrorId: window.PgrbRouteManager.networkUi.selectedId,
      stored: localStorage.getItem('pgrb_last_network_id')
    })`)
    record('H4', h4.value === 'xzq_city_2_3d' && h4.selectedId === 'xzq_city_2_3d'
      && h4.mirrorId === 'xzq_city_2_3d' && h4.stored === 'xzq_city_2_3d', JSON.stringify(h4))

    // H5 图层控制展开：面板 display 与按钮 active 同源，保留 CSS 入场动画
    await evalJs(client, `document.getElementById('btnToggleLayerControl').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('layerControlPanel')).display === 'block'`)
    const h5 = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('layerControlPanel')).display,
      btnActive: document.getElementById('btnToggleLayerControl').classList.contains('active'),
      roads: document.getElementById('chkShowRoads').checked,
      title: document.querySelector('#layerControlPanel .layer-panel-title').textContent.trim()
    })`)
    const shotLayer = await shot(client, 'maplibre-layer-panel.png')
    record('H5', h5.display === 'block' && h5.btnActive === true && h5.roads === false
      && h5.title.indexOf('图层控制') > -1, JSON.stringify(h5) + ' shot=' + shotLayer)

    // H6 勾选背景道路切片：Vue 勾选态 / WMTS 状态位 / 栅格图层可见性三处同步
    await evalJs(client, `document.getElementById('chkShowRoads').click()`)
    await waitFor(client, `window.WmtsRoadManager.roadsVisible === true`)
    const h6 = await evalJs(client, `({
      checked: document.getElementById('chkShowRoads').checked,
      roads: window.WmtsRoadManager.roadsVisible,
      visibility: window.WmtsRoadManager.map.getLayoutProperty('wmts-roads-layer', 'visibility')
    })`)
    record('H6', h6.checked === true && h6.roads === true && h6.visibility === 'visible', JSON.stringify(h6))

    // H7 点击面板外区域：document 监听收起面板并清掉按钮 active
    await evalJs(client, `document.body.click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('layerControlPanel')).display === 'none'`)
    const h7 = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('layerControlPanel')).display,
      btnActive: document.getElementById('btnToggleLayerControl').classList.contains('active')
    })`)
    record('H7', h7.display === 'none' && h7.btnActive === false, JSON.stringify(h7))

    // H8 收尾：关闭按钮收起面板、取消道路切片，并还原级别与范围请求
    await evalJs(client, `document.getElementById('btnToggleLayerControl').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('layerControlPanel')).display === 'block'`)
    await evalJs(client, `document.getElementById('btnCloseLayerPanel').click()`)
    await evalJs(client, `document.getElementById('chkShowRoads').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('layerControlPanel')).display === 'none'
      && window.WmtsRoadManager.roadsVisible === false`)
    const h8 = await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      mgr.loadRoadNetworkRange = window.__origLoadRange
      mgr.selectedLevelFilter = 'county'
      mgr.updateNetworkDropdown(null, false)
      return {
        display: getComputedStyle(document.getElementById('layerControlPanel')).display,
        roads: window.WmtsRoadManager.roadsVisible,
        checked: document.getElementById('chkShowRoads').checked,
        visibility: window.WmtsRoadManager.map.getLayoutProperty('wmts-roads-layer', 'visibility'),
        level: mgr.networkUi.level
      }
    })()`)
    record('H8', h8.display === 'none' && h8.roads === false && h8.checked === false
      && h8.visibility === 'none' && h8.level === 'county', JSON.stringify(h8))

    // ============ I 组：路网管理弹窗 + 底图控制条 + 路线面板开合（刀 5 迁入 Vue）============
    // 预置三条可编辑路网并拦截改名请求，避免回归依赖后端写接口
    await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      mgr.editableNetworks = [
        { id: 'xzq_city_1_3d', name: '成都市城市路网', fileSizeFmt: '30.2 MB', buildTime: '2026-11-02 09:00' },
        { id: 'xzq_county_1_3d', name: '成华区立体路网', fileSizeFmt: '12.3 MB', buildTime: '2026-11-01 10:00' },
        { id: 'shjd_road', name: '成都市成华区沙河街道', fileSizeFmt: '8.1 MB', buildTime: '' }
      ]
      window.__savedNameReq = null
      window.fetch = (url, opts) => {
        const u = String(url)
        if (u.indexOf('/update-name') > -1) {
          window.__savedNameReq = String(opts && opts.body)
          return Promise.resolve({ json: () => Promise.resolve({ code: 200 }) })
        }
        if (u.indexOf('/pgrb/list') > -1) {
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: [
            { networkId: 'xzq_city_1_3d', networkName: '成都市城市路网', level: 'city', fileSizeFmt: '30.2 MB' },
            { networkId: 'xzq_county_1_3d', networkName: '成华区路网改名', level: 'county', fileSizeFmt: '12.3 MB' },
            { networkId: 'shjd_road', networkName: '成都市成华区沙河街道', level: 'county', fileSizeFmt: '8.1 MB' }
          ] }) })
        }
        return window.__origFetch(url, opts)
      }
      return true
    })()`)

    // I1 打开管理弹窗：默认区县过滤两条，表格行与级别胶囊来自快照
    await evalJs(client, `document.getElementById('btnManageNetworks').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('manageModal')).display === 'block'`)
    await sleep(250)
    const shotManage = await shot(client, 'maplibre-manage-modal.png')
    const i1 = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('manageModal')).display,
      level: window.PgrbRouteManager.manageUi.level,
      active: (document.querySelector('.manage-level-radio .level-radio-item.active .radio-text') || {}).textContent,
      rows: document.querySelectorAll('#manageTableBody tr').length,
      firstId: (document.querySelector('#manageTableBody tr td.net-id-cell div') || {}).textContent,
      inputs: document.querySelectorAll('#manageTableBody input.edit-name-input').length,
      pills: document.querySelectorAll('.manage-level-radio .level-radio-item').length
    })`)
    record('I1', i1.display === 'block' && i1.level === 'county' && i1.active === '区县'
      && i1.rows === 2 && i1.firstId === 'xzq_county_1_3d' && i1.inputs === 2 && i1.pills === 6,
      JSON.stringify(i1) + ' shot=' + shotManage)

    // I2 切到「全部」：三条全出，系统保护项不给删除按钮
    await evalJs(client, `document.querySelector('.manage-level-radio input[value="all"]').click()`)
    await waitFor(client, `document.querySelectorAll('#manageTableBody tr').length === 3`)
    const i2 = await evalJs(client, `({
      active: (document.querySelector('.manage-level-radio .level-radio-item.active .radio-text') || {}).textContent,
      rows: document.querySelectorAll('#manageTableBody tr').length,
      badges: document.querySelectorAll('#manageTableBody .protected-badge').length,
      delBtns: document.querySelectorAll('#manageTableBody .btn-del-net').length
    })`)
    record('I2', i2.active === '全部' && i2.rows === 3 && i2.badges === 1 && i2.delBtns === 2,
      JSON.stringify(i2))

    // I3 改名保存：v-model 写入行副本，保存时把 id 与新名称写给管理器
    await evalJs(client, `(() => {
      const row = Array.from(document.querySelectorAll('#manageTableBody tr')).find(r => r.textContent.indexOf('xzq_county_1_3d') > -1)
      const input = row.querySelector('input.edit-name-input')
      input.value = '成华区路网改名'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    })()`)
    await sleep(80)
    await evalJs(client, `(() => {
      const row = Array.from(document.querySelectorAll('#manageTableBody tr')).find(r => r.textContent.indexOf('xzq_county_1_3d') > -1)
      row.querySelectorAll('.btn-sm-action')[0].click()
      return true
    })()`)
    await waitFor(client, `!!window.__savedNameReq`)
    const i3 = await evalJs(client, `({
      body: decodeURIComponent(window.__savedNameReq || '')
    })`)
    record('I3', i3.body.indexOf('networkId=xzq_county_1_3d') > -1
      && i3.body.indexOf('networkName=成华区路网改名') > -1, JSON.stringify(i3))

    // I4 关闭管理弹窗：显隐只看快照 visible
    await evalJs(client, `document.getElementById('btnCloseManageModalBtn').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('manageModal')).display === 'none'`)
    const i4 = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('manageModal')).display,
      visible: window.PgrbRouteManager.manageUi.visible
    })`)
    record('I4', i4.display === 'none' && i4.visible === false, JSON.stringify(i4))

    // I5 取消勾选矢量底图：状态位与白名单外图层显隐同步
    await evalJs(client, `document.getElementById('chkShowBaseMap').click()`)
    await waitFor(client, `window.WmtsRoadManager.baseMapVisible === false`)
    const i5 = await evalJs(client, `(() => {
      const map = window.WmtsRoadManager.map
      const custom = new Set(['wmts-roads-layer', 'xzq-boundary-fill', 'xzq-boundary-outline',
        'route-single-casing', 'route-single-glow', 'route-single-core', 'route-single-arrows',
        'route-dash-casing', 'route-dash-layer', 'route-multi-casing', 'route-multi-glow', 'route-multi-core', 'route-multi-arrows',
        'nav-segment-halo', 'nav-segment-casing', 'nav-segment-core', 'nav-segment-pulse',
        'nav-segment-line-shader-layer', 'nav-node-beacon-shader-layer', 'anim-edges-layer', 'anim-nodes-layer',
        'anim-optimal-glow', 'anim-optimal-core', 'anim-optimal-dash',
        'route-pins-glow', 'route-pins-halo', 'route-pins-core', 'route-pins-dot', 'route-pins-label'])
      const targets = (map.getStyle().layers || []).filter(l => !custom.has(l.id) && l.type !== 'background')
      const hidden = targets.filter(l => map.getLayoutProperty(l.id, 'visibility') === 'none').length
      return {
        checked: document.getElementById('chkShowBaseMap').checked,
        visible: window.WmtsRoadManager.baseMapVisible,
        targets: targets.length,
        hidden: hidden
      }
    })()`)
    record('I5', i5.checked === false && i5.visible === false && i5.targets > 0 && i5.hidden === i5.targets,
      JSON.stringify(i5))
    await evalJs(client, `document.getElementById('chkShowBaseMap').click()`)
    await waitFor(client, `window.WmtsRoadManager.baseMapVisible === true`)

    // I6 切主题：地图实例暂时摘掉避免重载样式，只验证状态位与激活态
    await evalJs(client, `(() => { window.__wmtsMapRef = window.WmtsRoadManager.map; window.WmtsRoadManager.map = null; return true })()`)
    await evalJs(client, `document.querySelector('.pbf-style-btn[data-theme="dark"]').click()`)
    await sleep(80)
    const i6 = await evalJs(client, `({
      theme: window.WmtsRoadManager.currentPbfTheme,
      active: (document.querySelector('.pbf-style-btn.active') || {}).getAttribute('data-theme'),
      count: document.querySelectorAll('.pbf-style-btn').length
    })`)
    record('I6', i6.theme === 'dark' && i6.active === 'dark' && i6.count === 3, JSON.stringify(i6))
    await evalJs(client, `document.querySelector('.pbf-style-btn[data-theme="standard"]').click()`)
    await evalJs(client, `(() => { window.WmtsRoadManager.map = window.__wmtsMapRef; return true })()`)

    // I7 路线面板开合：按钮 active 与面板 display 同源，关闭按钮只改页面状态
    await evalJs(client, `document.getElementById('btnCloseRoutePanel').click()`)
    await sleep(100)
    await evalJs(client, `document.getElementById('btnToggleRoutePanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('routePanel')).display === 'block'`)
    const i7open = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('routePanel')).display,
      active: document.getElementById('btnToggleRoutePanel').classList.contains('active')
    })`)
    await evalJs(client, `document.getElementById('btnCloseRoutePanel').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('routePanel')).display === 'none'`)
    const i7closed = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('routePanel')).display,
      active: document.getElementById('btnToggleRoutePanel').classList.contains('active')
    })`)
    record('I7', i7open.display === 'block' && i7open.active === true
      && i7closed.display === 'none' && i7closed.active === false,
      JSON.stringify({ open: i7open, closed: i7closed }))

    // I8 缩放文本：页面自己订阅 zoom 事件，保留一位小数
    await evalJs(client, `(() => { window.WmtsRoadManager.map.jumpTo({ zoom: 13 }); return true })()`)
    await waitFor(client, `document.getElementById('zoomValue').textContent.trim() === '13.0'`)
    const i8 = await evalJs(client, `({
      text: document.getElementById('zoomValue').textContent.trim()
    })`)
    record('I8', i8.text === '13.0', JSON.stringify(i8))

    // ============ J 组：行政区建网弹窗 + SHP 上传弹窗（刀 6 迁入 Vue，jQuery 已摘除）============
    // 拦截行政区 / 建网 / 上传接口，回归不依赖后端；范围请求保持冻结
    await evalJs(client, `(() => {
      const mgr = window.PgrbRouteManager
      window.__origLoadRangeJ = mgr.loadRoadNetworkRange
      mgr.loadRoadNetworkRange = () => Promise.resolve()
      window.__jq = { listUrl: '', buildReq: '', uploadReq: null, compileReq: '', listCount: 0 }
      window.fetch = (url, opts) => {
        const u = String(url)
        if (u.indexOf('/xzq/levels') > -1) {
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: [
            { key: 'county', name: '区县' },
            { key: 'town', name: '乡镇' },
            { key: 'village', name: '村社区' }
          ] }) })
        }
        if (u.indexOf('/xzq/list') > -1) {
          window.__jq.listUrl = u
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: {
            fields: ['区县名', '乡镇名'],
            total: 3,
            list: [
              { id: '510108001', name: '成华区猛追湾街道', fields: { '区县名': '成华区', '乡镇名': '猛追湾街道' } },
              { id: '510108002', name: '成华区建设路街道', fields: { '区县名': '成华区', '乡镇名': '建设路街道' } },
              { id: '510108003', name: '成华区双桥子街道', fields: { '区县名': '成华区', '乡镇名': '双桥子街道' } }
            ]
          } }) })
        }
        if (u.indexOf('/xzq/detail') > -1) {
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: {} }) })
        }
        if (u.indexOf('/build-and-save') > -1) {
          window.__jq.buildReq = decodeURIComponent(String(opts && opts.body))
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: { msg: '路网相交构建成功！' } }) })
        }
        if (u.indexOf('/upload-shp-folder') > -1) {
          const body = opts && opts.body
          window.__jq.uploadReq = {
            networkId: body.get('networkId'),
            networkName: body.get('networkName'),
            encoding: body.get('encoding'),
            files: body.getAll('files').length
          }
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: {} }) })
        }
        if (u.indexOf('/pgrb/recompile') > -1) {
          window.__jq.compileReq = decodeURIComponent(String(opts && opts.body))
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: { fileSizeFmt: '3.2 MB' } }) })
        }
        if (u.indexOf('/pgrb/list') > -1) {
          window.__jq.listCount++
          return Promise.resolve({ json: () => Promise.resolve({ code: 200, data: [
            { networkId: 'xzq_county_1_3d', networkName: '成华区立体路网', level: 'county', fileSizeFmt: '12.3 MB' },
            { networkId: 'xzq_county_510108001_3d', networkName: '成华区猛追湾街道', level: 'county', fileSizeFmt: '5.1 MB' },
            { networkId: 'shp_a_3d', networkName: 'a (SHP)', level: 'shp', fileSizeFmt: '3.2 MB' }
          ] }) })
        }
        return window.__origFetch(url, opts)
      }
      return true
    })()`)

    // J1 打开行政区建网弹窗：级别胶囊 / 表格行列 / 已建图过滤提示全部来自快照
    await evalJs(client, `document.getElementById('btnOpenXzqFromManage').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('xzqModal')).display === 'flex'
      && document.querySelectorAll('#xzqListWrapper tbody tr').length === 3`)
    await sleep(200)
    const shotXzq = await shot(client, 'maplibre-xzq-modal.png')
    const j1 = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('xzqModal')).display,
      level: window.PgrbRouteManager.xzqUi.level,
      pills: Array.from(document.querySelectorAll('#xzqLevelBtnContainer .xzq-lvl-btn')).map(b => b.textContent.trim()),
      active: ((document.querySelector('#xzqLevelBtnContainer .xzq-lvl-btn.active') || {}).textContent || ''),
      rows: document.querySelectorAll('#xzqListWrapper tbody tr').length,
      headers: document.querySelectorAll('#xzqListWrapper thead th').length,
      summary: !!document.getElementById('selectedSummaryBar'),
      tip: ((document.getElementById('existingFilterTip') || {}).textContent || '')
    })`)
    record('J1', j1.display === 'flex' && j1.level === 'county' && j1.pills.length === 3
      && j1.active.trim() === '区县' && j1.rows === 3 && j1.headers === 2 && j1.summary === false
      && j1.tip.indexOf('个行政区') > -1, JSON.stringify(j1) + ' shot=' + shotXzq)

    // J2 点选第二行：选中态、汇总条文案与管理器 selectedXzqItem 三处同步
    await evalJs(client, `document.querySelectorAll('#xzqListWrapper tbody tr')[1].click()`)
    await waitFor(client, `!!document.getElementById('selectedSummaryBar')`)
    const j2 = await evalJs(client, `({
      selected: document.querySelectorAll('#xzqListWrapper tbody tr.selected').length,
      label: document.getElementById('summaryValue').textContent.trim(),
      itemId: window.PgrbRouteManager.selectedXzqItem && window.PgrbRouteManager.selectedXzqItem.id,
      mirror: window.PgrbRouteManager.xzqUi.selected && window.PgrbRouteManager.xzqUi.selected.id
    })`)
    record('J2', j2.selected === 1 && j2.label === '成华区建设路街道' && j2.itemId === '510108002'
      && j2.mirror === '510108002', JSON.stringify(j2))

    // J3 搜索框输入：250ms 防抖后带 keyword 重新请求，选中被清空
    await evalJs(client, `(() => {
      const input = document.getElementById('xzqSearchInput')
      input.value = '龙泉'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    })()`)
    await waitFor(client, `window.__jq.listUrl.indexOf('keyword=%E9%BE%99%E6%B3%89') > -1`)
    const j3 = await evalJs(client, `({
      keyword: window.PgrbRouteManager.xzqUi.keyword,
      input: document.getElementById('xzqSearchInput').value,
      encoded: window.__jq.listUrl.indexOf('keyword=%E9%BE%99%E6%B3%89') > -1,
      summary: !!document.getElementById('selectedSummaryBar')
    })`)
    record('J3', j3.keyword === '龙泉' && j3.input === '龙泉' && j3.encoded === true && j3.summary === false,
      JSON.stringify(j3))

    // J4 切换「乡镇」级别：状态位、激活态与新请求的 level 参数一致
    await evalJs(client, `Array.from(document.querySelectorAll('#xzqLevelBtnContainer .xzq-lvl-btn')).find(b => b.textContent.trim() === '乡镇').click()`)
    await waitFor(client, `window.PgrbRouteManager.xzqUi.level === 'town'
      && window.__jq.listUrl.indexOf('level=town') > -1
      && document.querySelectorAll('#xzqListWrapper tbody tr').length === 3`)
    const j4 = await evalJs(client, `({
      level: window.PgrbRouteManager.xzqUi.level,
      active: ((document.querySelector('#xzqLevelBtnContainer .xzq-lvl-btn.active') || {}).textContent || ''),
      rows: document.querySelectorAll('#xzqListWrapper tbody tr').length,
      summary: !!document.getElementById('selectedSummaryBar')
    })`)
    record('J4', j4.level === 'town' && j4.active.trim() === '乡镇' && j4.rows === 3 && j4.summary === false,
      JSON.stringify(j4))

    // J5 选中后提交相交建网：请求体带 featureId/networkId，绿字提示后 1.5s 自动关闭
    await evalJs(client, `document.querySelectorAll('#xzqListWrapper tbody tr')[0].click()`)
    await waitFor(client, `!!document.getElementById('selectedSummaryBar')`)
    await evalJs(client, `document.getElementById('btnSubmitXzqBuild').click()`)
    await waitFor(client, `!!window.__jq.buildReq && !!document.getElementById('xzqMsg')
      && document.getElementById('xzqMsg').textContent.indexOf('相交构建成功') > -1`)
    const j5 = await evalJs(client, `({
      req: window.__jq.buildReq,
      msg: (document.getElementById('xzqMsg') || {}).textContent || '',
      color: document.getElementById('xzqMsg').style.color,
      disabled: document.getElementById('btnSubmitXzqBuild').disabled
    })`)
    record('J5', j5.req.indexOf('featureId=510108001') > -1
      && j5.req.indexOf('networkId=xzq_town_510108001_3d') > -1
      && j5.req.indexOf('networkName=成华区猛追湾街道') > -1
      && j5.msg.indexOf('相交构建成功') > -1 && j5.color.indexOf('16, 185, 129') > -1
      && j5.disabled === false, JSON.stringify(j5))
    await waitFor(client, `getComputedStyle(document.getElementById('xzqModal')).display === 'none'`, 4000)

    // J6 打开上传弹窗（文件夹模式）：模式按钮激活态与两个分组显隐同源
    await evalJs(client, `document.getElementById('btnOpenUploadFolder').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('uploadModal')).display === 'flex'`)
    await sleep(150)
    const j6 = await evalJs(client, `({
      display: getComputedStyle(document.getElementById('uploadModal')).display,
      mode: window.PgrbRouteManager.uploadUi.mode,
      folderActive: document.getElementById('btnModeFolder').classList.contains('active'),
      filesActive: document.getElementById('btnModeFiles').classList.contains('active'),
      folderGroup: getComputedStyle(document.getElementById('groupUploadFolder')).display,
      filesGroup: getComputedStyle(document.getElementById('groupUploadFiles')).display,
      netId: document.getElementById('netIdInput').value,
      encoding: document.getElementById('netEncodingInput').value,
      submitText: document.getElementById('btnSubmitUpload').textContent.trim(),
      summary: !!document.getElementById('shpFilesSummary')
    })`)
    record('J6', j6.display === 'flex' && j6.mode === 'folder' && j6.folderActive === true
      && j6.filesActive === false && j6.folderGroup !== 'none' && j6.filesGroup === 'none'
      && j6.netId === '' && j6.encoding === 'GBK' && j6.submitText.indexOf('上传并编译') > -1
      && j6.summary === false, JSON.stringify(j6))

    // J7 切多选模式并注入 shp/dbf/shx/prj：id 与名称自动填充，summary 报 4 项齐备
    await evalJs(client, `document.getElementById('btnModeFiles').click()`)
    await waitFor(client, `window.PgrbRouteManager.uploadUi.mode === 'files'`)
    await evalJs(client, `(() => {
      const dt = new DataTransfer()
      for (const n of ['a.shp', 'a.dbf', 'a.shx', 'a.prj']) dt.items.add(new File(['demo'], n))
      const input = document.getElementById('shpFilesInput')
      input.files = dt.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
      return true
    })()`)
    await waitFor(client, `document.getElementById('netIdInput').value === 'shp_a'`)
    await sleep(150)
    const shotUpload = await shot(client, 'maplibre-upload-modal.png')
    const j7 = await evalJs(client, `({
      mode: window.PgrbRouteManager.uploadUi.mode,
      folderGroup: getComputedStyle(document.getElementById('groupUploadFolder')).display,
      filesGroup: getComputedStyle(document.getElementById('groupUploadFiles')).display,
      netId: document.getElementById('netIdInput').value,
      netName: document.getElementById('netNameInput').value,
      encoding: document.getElementById('netEncodingInput').value,
      summary: ((document.getElementById('shpFilesSummary') || {}).textContent || ''),
      color: (document.getElementById('shpFilesSummary') || { style: {} }).style.color || '',
      detected: window.PgrbRouteManager.detectedMatchedFiles.length
    })`)
    record('J7', j7.mode === 'files' && j7.folderGroup === 'none' && j7.filesGroup !== 'none'
      && j7.netId === 'shp_a' && j7.netName === 'a (SHP)' && j7.encoding === 'GBK'
      && j7.summary.indexOf('4个核心要素文件已齐备') > -1
      && j7.color.indexOf('16, 185, 129') > -1 && j7.detected === 4,
      JSON.stringify(j7) + ' shot=' + shotUpload)

    // J8 提交上传：FormData 带 4 个文件与表单值，编译请求带 level=shp，绿字后 1.2s 关闭
    await evalJs(client, `document.getElementById('btnSubmitUpload').click()`)
    await waitFor(client, `!!window.__jq.compileReq && !!document.getElementById('uploadMsg')
      && document.getElementById('uploadMsg').textContent.indexOf('落盘成功') > -1`)
    const j8 = await evalJs(client, `({
      upload: window.__jq.uploadReq,
      compile: window.__jq.compileReq,
      msg: (document.getElementById('uploadMsg') || {}).textContent || '',
      color: document.getElementById('uploadMsg').style.color
    })`)
    record('J8', j8.upload && j8.upload.networkId === 'shp_a' && j8.upload.networkName === 'a (SHP)'
      && j8.upload.files === 4 && j8.upload.encoding === 'GBK'
      && j8.compile.indexOf('networkId=shp_a') > -1 && j8.compile.indexOf('level=shp') > -1
      && j8.msg.indexOf('最新文件体积: 3.2 MB') > -1 && j8.color.indexOf('16, 185, 129') > -1,
      JSON.stringify(j8))
    await waitFor(client, `getComputedStyle(document.getElementById('uploadModal')).display === 'none'`, 5000)
    await sleep(900)
    const j8tail = await evalJs(client, `({
      level: window.PgrbRouteManager.networkUi.level,
      selectedId: window.PgrbRouteManager.networkUi.selectedId,
      listCount: window.__jq.listCount
    })`)
    record('J9', j8tail.level === 'shp' && j8tail.selectedId === 'shp_a_3d' && j8tail.listCount > 0,
      JSON.stringify(j8tail))

    await evalJs(client, `(() => { window.PgrbRouteManager.loadRoadNetworkRange = window.__origLoadRangeJ; return true })()`)

    await evalJs(client, `window.fetch = window.__origFetch`)

    // 恢复原生 alert
    await evalJs(client, `window.alert = window.__origAlert`)

    // A14 截图留证（展开点击查询面板，含已拾取的坐标值）
    await evalJs(client, `document.getElementById('btnClickInfo').click()`)
    await waitFor(client, `getComputedStyle(document.getElementById('panelClickInfo')).display !== 'none'`)
    await sleep(400)
    const file = await shot(client, 'maplibre-panels.png')
    record('A14', true, file)

    // A15 无未捕获异常 / 无 console error
    const badExceptions = client.events.filter((e) => e.method === 'Runtime.exceptionThrown')
    const badErrors = client.events.filter((e) => e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')
    const firstErr = badErrors[0] ? JSON.stringify(badErrors[0].params.args?.map((a) => a.value || a.description)) : ''
    record('A15', badExceptions.length === 0 && badErrors.length === 0, `exceptions=${badExceptions.length} consoleErrors=${badErrors.length} ${firstErr.slice(0, 300)}`)
  } finally {
    try { client.ws.close() } catch (e) { /* noop */ }
    try { child.kill() } catch (e) { /* noop */ }
  }

  const failed = results.filter((r) => !r.ok)
  console.log(`\n==== ${results.length - failed.length}/${results.length} PASS ====`)
  if (failed.length) {
    failed.forEach((f) => console.log('FAILED: ' + f.id + ' ' + f.detail))
    process.exit(1)
  }
}

main().catch((e) => {
  console.error('REGRESS ERROR:', e.message)
  process.exit(1)
})