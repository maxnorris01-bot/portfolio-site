// SatPOV v2 A16 C1 gate (N1 to N5): a click or tap on any body SELECTS it (its info panel opens, with Navigate here) and nothing flies: for 3 s the camera does not move.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/select.mjs --old <tree at 25f8a8c>
// Real page code through harness/select.html (injected clock). From 7 views (system, Sun, an inner planet landed, an outer planet landed, a craft view, Earth view, Moon view) a different
// body is clicked where astronomy-engine says it is; then a touch tap at 390 px. The 25f8a8c tree (a click flies) is the failing control; the control tree gets the harness files copied in.
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const OLD = opt('--old')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(3))
const servers = []
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/a16/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
async function open(url, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/select.html?t=2026-12-06T12:00:00Z&w=${w}&h=${h}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.SH, null, { timeout: 90000 })
  return { ctx, p }
}
const NAMES = ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon', 'Io', 'Europa', 'Ganymede', 'Callisto']
// The seven starting views; each leaves the camera still (no flight running).
const VIEWS = {
  system: async (p) => { await p.evaluate(() => { window.M.reset(); window.SH.fly() }) },
  Sun: async (p) => { await p.evaluate(() => { window.M.focusOn('Sun'); window.SH.fly() }) },
  'inner (Mars)': async (p) => { await p.evaluate(() => { window.M.focusOn('Mars'); window.SH.fly() }) },
  'outer (Saturn)': async (p) => { await p.evaluate(() => { window.M.focusOn('Saturn'); window.SH.fly() }) },
  'craft (Juno)': async (p) => { await p.evaluate(() => { window.__craft.select('juno') }); await p.locator('.sp2-ccard-nav').click(); await p.evaluate(() => { window.SH.fly(); window.__craft.select(null); window.SH.fly() }) /* the card is closed so a tap at 390 px does not land on its Navigate here button */ },
  Earth: async (p) => { await p.evaluate(() => { window.M.focusOn('Earth'); window.SH.fly() }) },
  Moon: async (p) => { await p.evaluate(() => { window.M.focusOn('Moon'); window.SH.fly() }) },
}
const FAR = { Sun: 12, 'inner (Mars)': 60, 'outer (Saturn)': 60, Earth: 60, Moon: 60 } // when nothing else is on screen in the landed view the camera is pulled back along the same focus (radii), reported
/** A body on screen, not within 28 px of another, that is not the focus, preferring a planet or moon; returns [name, x, y]. */
const target = (p, avoid, last = false) => p.evaluate(({ NAMES, avoid, last }) => {
  const fb = window.M.focus?.body, host = { Moon: ['Earth', 'Moon'], Io: ['Jupiter'], Europa: ['Jupiter'], Ganymede: ['Jupiter'], Callisto: ['Jupiter'] } // a moon is a marker only while its host is the focus
  const { w, h } = window.M.size, pts = NAMES.filter((n) => !host[n] || host[n].includes(fb)).map((n) => [n, window.SH.proj(n)]).filter(([, q]) => q && q[0] > 40 && q[0] < w - 40 && q[1] > 90 && q[1] < h - 40)
  const ok = pts.filter(([n, q]) => !avoid.includes(n) && pts.every(([m, r]) => m === n || Math.hypot(q[0] - r[0], q[1] - r[1]) > 28))
  const pick = ok[0] ?? (last ? pts.filter(([n]) => !avoid.includes(n))[0] ?? pts.find(([n]) => n === avoid[0]) : undefined) // else a crowded one, else the focused body itself
  return pick ? [pick[0], ...pick[1]] : null
}, { NAMES, avoid, last })
async function run(url, tag, w, h, touch) {
  const out = []
  for (const [vn, setup] of Object.entries(VIEWS)) {
    const { ctx, p } = await open(url, w, h)
    await setup(p)
    let note = ''
    const fb = () => p.evaluate(() => window.M.focus?.body ?? '')
    let t = await target(p, [await fb()])
    for (const d of [60, 400, 3000, 20000]) { // nothing else in the landed view: pull the camera back along the same focus (radii) until another body is on screen
      if (t || !(await fb())) break
      await p.evaluate(({ f, d }) => { window.M.focusAt(f, d); window.SH.fly() }, { f: await fb(), d }); note = `pulled back to ${d} radii`; t = await target(p, [await fb()])
    }
    if (!t) t = await target(p, [await fb()], true)
    for (let k = 0; !t && !(await fb()) && k < 30; k++) { await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, 1500); await p.evaluate(() => window.SH.fly()); note = `zoomed out (${k + 1} wheel steps)`; t = await target(p, [''], true) }
    if (!t) { out.push({ vn, none: true }); await ctx.close(); continue }
    const [name, x, y] = t, before = await p.evaluate(() => window.M.flying)
    if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y)
    const r = await p.evaluate(() => window.SH.watch(3000))
    const panel = await p.evaluate(() => { const e = document.querySelector('.sp2-panel:not([hidden]) .sp2-panel-title'), c = window.__craft.selected, card = !document.querySelector('.sp2-ccard')?.hidden; return { title: e?.textContent ?? (card && c ? `craft card: ${c.e.name}` : null), nav: !!document.querySelector('.sp2-panel:not([hidden]) .sp2-navigate'), viewing: !!document.querySelector('.sp2-panel:not([hidden]) [data-viewing]'), cardNav: card } })
    // Navigate here (and only that) flies
    let flew = null
    if (panel.nav || panel.cardNav) { await p.locator(panel.nav ? '.sp2-panel:not([hidden]) .sp2-navigate' : '.sp2-ccard-nav').click(); flew = await p.evaluate(() => window.M.flying || window.M.focus === null) }
    out.push({ vn, name, note, before, moved: r.worst, flewOnClick: r.flew, panel, flewOnNavigate: flew }); await ctx.close()
  }
  return out
}
const URL_CUR = await serve(root, 4591)
let URL_OLD = null
if (OLD) { const { cpSync } = await import('node:fs'); cpSync(`${root}/scripts/satpov-v2-gate/harness/select.html`, `${OLD}/scripts/satpov-v2-gate/harness/select.html`); cpSync(`${root}/scripts/satpov-v2-gate/harness/select-harness.js`, `${OLD}/scripts/satpov-v2-gate/harness/select-harness.js`); URL_OLD = await serve(OLD, 4592) }
const show = (rs) => rs.map((r) => r.none ? `${r.vn}: no body on screen` : `${r.vn}: ${r.name}${r.note ? ' (' + r.note + ')' : ''} moved ${f2(r.moved)} flew ${r.flewOnClick}${r.before ? " (flying BEFORE the click)" : ""} panel "${r.panel.title}" nav ${r.panel.nav || r.panel.cardNav || (r.panel.viewing ? 'viewing' : false)}`).join('\n    ')
const good = (r) => !r.none && r.moved < 1e-9 && !r.flewOnClick && !r.before && !!r.panel.title && (r.panel.viewing || r.flewOnNavigate === true)
try {
  const cur = await run(URL_CUR, 'cur', 1280, 720, false)
  console.log('  current, mouse, 1280 px:\n    ' + show(cur))
  check(`N1/N4 mouse click from 7 views: ${cur.filter(good).length} of ${cur.length} select (panel opens, camera unmoved for 3 s, Navigate here flies)`, cur.length === 7 && cur.every(good))
  const tap = await run(URL_CUR, 'tap', 390, 760, true)
  console.log('  current, touch tap, 390 px:\n    ' + show(tap))
  check(`N4 touch tap at 390 px wide from 7 views: ${tap.filter(good).length} of ${tap.length}`, tap.every((r) => r.none || good(r)) && tap.filter((r) => !r.none).length >= 5)
  if (URL_OLD) {
    const old = await run(URL_OLD, 'old', 1280, 720, false)
    console.log('  CONTROL 25f8a8c, mouse:\n    ' + show(old))
    check(`CONTROL 25f8a8c (a click flies) fails the same detector in ${old.filter((r) => !r.none && !good(r)).length} of ${old.length} views`, old.some((r) => !r.none && (r.moved >= 1e-9 || r.flewOnClick)))
  } else check('CONTROL needs --old', false)
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const s of servers) await s.close() }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
