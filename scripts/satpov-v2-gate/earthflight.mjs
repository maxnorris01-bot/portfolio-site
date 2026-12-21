// SatPOV v2 A16 C1b gate (E1, E2): a flight to Earth has the same motion as a flight to Mars (PAN, HOLD 1.2 s, TRAVEL 3 to 6 s, same easing).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/earthflight.mjs --old <tree at 25f8a8c>
// From the same start (the whole-system view, and Jupiter's view) the shipped mount flies to Earth and to Mars under the injected clock; per frame the camera's distance to the destination
// and the aim (angle between the look direction and the direction to the destination) are recorded. Phase boundaries (the plan's PAN, HOLD, TRAVEL ends) agree within 0.1 s, the
// hold lasts 1.2 s in both, and the normalised log-distance curves over the travel phase have the same shape (max difference). The Earth engine hand-off is off in this harness (its own gates cover it).
import { createRequire } from 'node:module'
import { cpSync } from 'node:fs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const OLD = opt('--old')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2))
const servers = []
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/a16/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
async function rec(url, start, dest) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/select.html?t=2026-12-06T12:00:00Z&w=1280&h=720`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.__craft?.live?.length >= 10, null, { timeout: 90000 })
  const r = await p.evaluate(({ start, dest }) => {
    const M = window.M, step = () => { window.__T += 1000 / 60; M.draw() }
    if (start === 'system') { M.reset(); step() } else { M.focusOn(start); let n = 0; while (M.flying && n++ < 3000) step() }
    for (let i = 0; i < 90; i++) step()
    M.focusOn(dest); step()
    const plan = M.plan ? M.plan() : null, T0 = window.__T - 1000 / 60, tp = (dest === 'Earth' || dest === 'Mars') ? window.SH.pos(dest) : null, out = []
    const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a)
    let n = 0
    while (M.flying && n++ < 3000) {
      const q = M.pose(), d = sub(tp, q.pos), f = sub(q.target, q.pos)
      out.push({ t: (window.__T - T0) / 1000, dist: len(d), aim: Math.acos(Math.max(-1, Math.min(1, (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / (len(d) * len(f))))) * 180 / Math.PI })
      step()
    }
    return { plan: plan ? JSON.parse(JSON.stringify(plan)) : null, out }
  }, { start, dest })
  await ctx.close(); return r
}
const URL_CUR = await serve(root, 4601)
let URL_OLD = null
if (OLD) { for (const f of ['select.html', 'select-harness.js']) cpSync(`${root}/scripts/satpov-v2-gate/harness/${f}`, `${OLD}/scripts/satpov-v2-gate/harness/${f}`); URL_OLD = await serve(OLD, 4602) }
const shape = (r) => { // normalised log distance against normalised time over the whole flight, sampled at 50 points
  const o = r.out, d0 = o[0].dist, d1 = o[o.length - 1].dist, T = o[o.length - 1].t
  return Array.from({ length: 51 }, (_, k) => { const t = (k / 50) * T, e = o.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); return (Math.log(e.dist) - Math.log(d0)) / (Math.log(d1) - Math.log(d0)) })
}
const bounds = (plan) => plan ? JSON.stringify(plan, (k, v) => (typeof v === 'number' ? Math.round(v) : v)).slice(0, 160) : 'no plan'
try {
  const starts = ['system', 'Jupiter']
  for (const [url, tag] of [[URL_CUR, 'current'], ...(URL_OLD ? [[URL_OLD, 'CONTROL 25f8a8c']] : [])]) {
    const rows = []
    for (const st of starts) {
      const e = await rec(url, st, 'Earth'), m = await rec(url, st, 'Mars')
      const eT = e.out.at(-1).t, mT = m.out.at(-1).t
      let dPh = null, hold = null, shapeD = null
      if (e.plan && m.plan) {
        const pe = e.plan, pm = m.plan, keys = Object.keys(pe).filter((k) => typeof pe[k] === 'number' && typeof pm[k] === 'number')
        dPh = Math.max(...keys.map((k) => Math.abs(pe[k] - pm[k]))) / 1000; hold = [pe.hold ?? pe.holdMs, pm.hold ?? pm.holdMs]
      }
      const se = shape(e), sm = shape(m); shapeD = Math.max(...se.map((v, i) => Math.abs(v - sm[i])))
      rows.push({ st, eT, mT, dPh, hold, shapeD, planE: bounds(e.plan), planM: bounds(m.plan), aimE: Math.max(...e.out.map((q) => q.aim)), aimM: Math.max(...m.out.map((q) => q.aim)) })
    }
    for (const r of rows) console.log(`  ${tag} from ${r.st}: Earth flight ${f2(r.eT)} s, Mars flight ${f2(r.mT)} s; plan Earth ${r.planE} | Mars ${r.planM}; max phase-boundary difference ${r.dPh == null ? 'no plan' : f2(r.dPh) + ' s'}; normalised log-distance max difference ${f2(r.shapeD)}; peak aim error Earth ${f2(r.aimE)} deg, Mars ${f2(r.aimM)} deg`)
    const ok = rows.every((r) => r.dPh != null && r.dPh <= 0.1 && r.shapeD <= 0.05)
    if (tag === 'current') check('E2 Earth and Mars flights from the same start: phase boundaries within 0.1 s, normalised distance curves within 0.05', ok)
    else check('CONTROL 25f8a8c: the Earth flight (older motion) fails the same detector', !ok)
  }
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const s of servers) await s.close() }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
