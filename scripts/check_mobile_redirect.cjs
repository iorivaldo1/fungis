const fs = require('fs')
const path = require('path')
const vm = require('vm')

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8')
const m = html.match(/<script>([\s\S]*?)<\/script>/)
if (!m) {
  console.error('未找到内联 script')
  process.exit(1)
}
const code = m[1]

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15'

const cases = [
  ['iPhone + /', IPHONE, '/', '', 5],
  ['Android + /m', ANDROID, '/m', '', 5],
  ['PC + /mobile', PC, '/mobile', '', 0],
  ['PC + /mobile/ (尾斜杠)', PC, '/mobile/', '', 0],
  ['PC + /mobile?desktop=1', PC, '/mobile', '?desktop=1', 0],
  ['iPhone + /?desktop=1', IPHONE, '/', '?desktop=1', 5],
  ['iPad(Mac+touch) + /', MAC, '/', '', 5],
  ['PC + /cesium/location', PC, '/cesium/location', '', 0],
  ['PC + /', PC, '/', '', 0]
]

for (const [name, ua, pathname, search, touch] of cases) {
  const loc = {
    pathname,
    search,
    hash: '',
    replaced: null,
    replace(u) { this.replaced = u }
  }
  const nav = { userAgent: ua, maxTouchPoints: touch }
  vm.runInNewContext(code, { navigator: nav, location: loc, console })
  const pad = (name + '                                  ').slice(0, 34)
  console.log(pad, '=>', loc.replaced === null ? '(不跳转)' : loc.replaced)
}
