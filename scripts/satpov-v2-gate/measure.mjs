// SatPOV v2 PR 1 measurements (docs/satpov-v2-pr1-rules.md, K4c K6 K7) on existing builds, plus the round's screenshots.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/measure.mjs --main <dist> --off <dist> --on <dist> [--shots dir] [--json file]
// --main is a flag-off build of main (from a git worktree outside the repo), --off and --on are this branch's builds (flags.mjs makes them).
//   K6   gzip size of the entry chunk each index.html loads; the v2 page is its own chunk and not in the entry
//   K4c  body text of / and /satellite-conjunction-screening, flag-off PR build against main (footer build line out, digits as #)
//   K7   header and nav item boxes at 1280x720 and 390x844, flag-on against flag-off
// Each build is served in turn with `vite preview` on port 4463 and stopped before the next.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dists = { main: opt('--main'), off: opt('--off'), on: opt('--on') }
if (!dists.main || !dists.off || !dists.on) { console.error('needs --main, --off and --on'); process.exit(2) }
const shots = opt('--shots')
const PORT = 4463
const base = `http://127.0.0.1:${PORT}`
const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js')
let chromium
try {
  const require = createRequire(import.meta.url)
  ;({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined)))
} catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }

const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }

// ---- K6: entry chunk sizes ----
const entry = (dir) => {
  const file = readFileSync(join(dir, 'index.html'), 'utf8').match(/<script type="module"[^>]*src="\/(assets\/index-[^"]+\.js)"/)[1]
  const buf = readFileSync(join(dir, file))
  return { file, raw: buf.length, gzip: gzipSync(buf).length, text: buf.toString('utf8') }
}
const sizes = Object.fromEntries(Object.entries(dists).map(([k, d]) => [k, entry(d)]))
for (const k of ['off', 'on']) check(`K6 entry chunk gzip ${k} ${sizes[k].gzip} B vs main ${sizes.main.gzip} B (${sizes[k].gzip - sizes.main.gzip >= 0 ? '+' : ''}${sizes[k].gzip - sizes.main.gzip} B)`, sizes[k].gzip - sizes.main.gzip <= 1024)
const lazy = readdirSync(join(dists.on, 'assets')).filter((f) => /^SatpovV2.*\.js$/.test(f))
check(`K6 the v2 page is a separate chunk (${lazy.join(', ')}) and its code is not in the entry`, lazy.length >= 1 && !sizes.on.text.includes('sp2-view'))

async function serve(dir) {
  const srv = spawn(process.execPath, [vite, 'preview', '--outDir', dir, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) return srv } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)) }
  srv.kill(); throw new Error('vite preview did not start')
}

const normalise = (t) => t.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && !/^Build \S+/.test(l)).map((l) => l.replace(/\d+/g, '#'))
async function texts(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await ctx.newPage()
  const out = {}
  for (const path of ['/', '/satellite-conjunction-screening']) {
    await page.goto(base + path, { waitUntil: 'load' })
    await page.waitForSelector('main')
    const idle = await page.waitForLoadState('networkidle', { timeout: 15000 }).then(() => true, () => false)
    out[path] = { idle, lines: normalise(await page.locator('body').innerText()) }
  }
  await ctx.close()
  return out
}

async function header(browser, size, path, shot) {
  const [w, h] = size
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: shot ? 640 / w : 1 })
  const page = await ctx.newPage()
  await page.goto(base + path, { waitUntil: 'load' })
  await page.waitForSelector('main')
  const m = await page.evaluate(() => {
    const hd = document.querySelector('header.nav').getBoundingClientRect()
    const items = [...document.querySelectorAll('header.nav a, header.nav button')].filter((e) => e.offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { text: e.innerText.trim(), l: r.left, r: r.right, t: r.top, b: r.bottom, tool: e.classList.contains('nav-tool') } })
    const el = document.querySelector('header.nav')
    return { header: { l: hd.left, r: hd.right, t: hd.top, b: hd.bottom, height: hd.height }, items, headerScroll: el.scrollWidth - el.clientWidth, docScroll: document.documentElement.scrollWidth - window.innerWidth }
  })
  if (shot) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, shot) }) }
  await ctx.close()
  return m
}

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const report = { sizes: Object.fromEntries(Object.entries(sizes).map(([k, v]) => [k, { file: v.file, raw: v.raw, gzip: v.gzip }])), lazy }
const SIZES = [[1280, 720], [390, 844]]
try {
  const txt = {}, hdr = { off: {}, on: {} }
  for (const k of ['main', 'off', 'on']) {
    const srv = await serve(dists[k])
    try {
      if (k !== 'on') txt[k] = await texts(browser)
      if (k !== 'main') for (const s of SIZES) for (const p of ['/', '/satpov-v2']) {
        const name = `${s[0]}-${p === '/' ? 'home' : 'v2'}`
        const shot = shots && ((k === 'on' && p === '/satpov-v2') || (k === 'on' && p === '/' && s[0] === 390) || (k === 'off' && p === '/satpov-v2' && s[0] === 1280)) ? `${k}-${name}.png` : undefined
        hdr[k][name] = await header(browser, s, p, shot)
      }
    } finally { srv.kill() }
  }
  for (const p of ['/', '/satellite-conjunction-screening']) {
    const a = txt.main[p].lines, b = txt.off[p].lines
    const diff = []
    for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) diff.push(`#${i}: main "${a[i] ?? ''}" | PR "${b[i] ?? ''}"`)
    check(`K4c ${p}: flag-off PR text equals main (${b.length} lines; network idle main ${txt.main[p].idle}, PR ${txt.off[p].idle})`, diff.length === 0, diff.slice(0, 5).join(' ; '))
  }
  for (const [name, on] of Object.entries(hdr.on)) {
    const off = hdr.off[name], H = on.header
    const outside = on.items.filter((i) => i.l < H.l - 1 || i.r > H.r + 1 || i.t < H.t - 1 || i.b > H.b + 1).map((i) => i.text)
    const tools = on.items.filter((i) => i.tool), tops = tools.map((i) => Math.round(i.t))
    const v2 = on.items.find((i) => i.text === 'SatPOV v2')
    const oneRow = tools.length > 0 && Math.max(...tops) - Math.min(...tops) <= 1
    check(`K7 ${name}: header ${Math.round(H.height)} px ON vs ${Math.round(off.header.height)} px OFF; v2 entry ${v2 ? 'visible' : 'NOT visible'}; tool tops ${tops.join('/')}`, !!v2 && outside.length === 0 && oneRow && on.headerScroll <= 0 && on.docScroll <= 0 && Math.abs(H.height - off.header.height) <= 1, `outside: ${outside.join(', ') || 'none'}; header scroll ${on.headerScroll}, page scroll ${on.docScroll}`)
  }
  report.headers = hdr
  report.texts = { main: txt.main, off: txt.off }
} finally { await browser.close() }

report.results = results
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(report, null, 2))
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
process.exit(bad.length ? 1 : 0)
