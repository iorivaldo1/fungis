/**
 * CI 预检：Windows 本地能过、GitHub Actions（Ubuntu）会挂的两类隐患
 *
 * 1) 裸包名未写进 package.json —— CI 用 `npm ci`，只装 package.json 里的依赖，
 *    本地 node_modules 里残留的包会让构建“本地过、线上挂”。
 * 2) import 路径大小写不一致 —— Windows 文件系统不区分大小写，Linux 区分，
 *    `import '@/views/foo.vue'` 在本地能解析，CI 直接 Module not found。
 *
 * 运行：node scripts/check_ci_preflight.cjs
 * 退出码：发现问题 = 1（可直接用在 CI 的 preflight 步骤里）
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const SKIP_DIRS = new Set(['node_modules', '.git', 'fungis', 'dist', '__pycache__'])
const pkg = require(path.join(ROOT, 'package.json'))
const declared = new Set([
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys(pkg.devDependencies || {})
])

/** 逐段比对文件名，避开 Windows 不区分大小写的 fs.existsSync */
function existsExact(absPath) {
  const { root } = path.parse(absPath)
  let cur = root
  for (const seg of absPath.slice(root.length).split(/[\\/]/).filter(Boolean)) {
    let entries
    try { entries = fs.readdirSync(cur) } catch (e) { return false }
    if (!entries.includes(seg)) return false
    cur = path.join(cur, seg)
  }
  return true
}

function resolveLocal(fromFile, spec) {
  const specPath = spec.split('?')[0]
  const base = specPath.startsWith('@/')
    ? path.join(ROOT, 'src', specPath.slice(2))
    : path.resolve(path.dirname(fromFile), specPath)
  const candidates = [base, base + '.js', base + '.vue', base + '.json',
    path.join(base, 'index.js'), path.join(base, 'index.vue')]
  return candidates.some(existsExact)
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(p, out)
    } else if (/\.(js|mjs|cjs|vue)$/.test(e.name)) {
      out.push(p)
    }
  }
  return out
}

const files = walk(path.join(ROOT, 'src'))
const IMPORT_RE = /(?:import|export)[\s\S]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|import\s*['"]([^'"]+)['"]/g

const undeclared = new Map()
const caseErrors = []

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8')
  for (const m of src.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2] || m[3]
    // '...' 是注释/文档里的占位写法（如 import('...')），不是真实模块
    if (!spec || spec === '...' || /^(https?:|data:|\/\/)/.test(spec)) continue
    if (spec.startsWith('.') || spec.startsWith('@/')) {
      if (!resolveLocal(file, spec)) {
        caseErrors.push(`${path.relative(ROOT, file)} -> ${spec}`)
      }
      continue
    }
    const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]
    if (!declared.has(name)) {
      if (!undeclared.has(name)) undeclared.set(name, [])
      undeclared.get(name).push(path.relative(ROOT, file))
    }
  }
}

console.log(`扫描 ${files.length} 个源文件`)

if (undeclared.size) {
  console.log('\n[FAIL] 未在 package.json 声明的裸包名（npm ci 后会在 CI 构建失败）：')
  for (const [name, where] of undeclared) {
    console.log(`  ${name}  <- ${where.slice(0, 3).join(', ')}${where.length > 3 ? ` 等 ${where.length} 处` : ''}`)
  }
} else {
  console.log('\n[OK] 所有裸包名都已在 package.json 声明')
}

if (caseErrors.length) {
  console.log('\n[FAIL] 本地路径无法在 Linux 上按大小写解析：')
  caseErrors.slice(0, 40).forEach((s) => console.log('  ' + s))
  if (caseErrors.length > 40) console.log(`  ... 共 ${caseErrors.length} 处`)
} else {
  console.log('[OK] 相对路径 / @ 别名全部按大小写精确命中')
}

process.exit(undeclared.size || caseErrors.length ? 1 : 0)
