// SatPOV v2 A10 gate, P2: the camera aims at the destination from the start. Seven flights, recorded frame by frame with the injected clock:
//   Voyager 2 to Jupiter, Jupiter to Saturn, Saturn to Jupiter, Jupiter to Voyager 2, Earth to Mars, Juno to Earth, Juno to JWST.
// Per flight: (a) from the first quarter of the flight to arrival the destination's centre is inside the viewport; (b) its apparent size (1 / depth along the view axis) never jumps between frames by more than 10% of its final apparent size;
// (c) the log of the remaining distance falls steadily (no 10% slice over 15% of the total; 25% when Earth is an end, whose hand-off flights keep their behaviour).
// A13 amendment (labelled), T1 supersedes A10's early aim: a flight is now a pan (the camera stays put and turns to centre the destination), a 1.2 s hold (the label pulses) and then the travel. So (a) holds from the END OF THE PAN (the destination is centred from then on,
// not from the first quarter), (c) is measured over the travel only, and (d) the 3 to 6 s duration is the travel's; the pan and the hold come on top. Earth flights keep their A10 motion and the A10 rules (first quarter; 4 s).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/aim.mjs --main <tree at 5f65fee> [--shots dir]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const MAIN = opt('--main'), shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f1 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(1))
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA13/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4621), URL_MAIN = MAIN ? await serve(MAIN, 4622) : null
const FLIGHTS = [
  { id: 'Voyager 2 to Jupiter', from: 'voyager-2', to: 'Jupiter' }, { id: 'Jupiter to Saturn', from: 'Jupiter', to: 'Saturn' }, { id: 'Saturn to Jupiter', from: 'Saturn', to: 'Jupiter' },
  { id: 'Jupiter to Voyager 2', from: 'Jupiter', to: 'voyager-2' }, { id: 'Earth to Mars', from: 'Earth', to: 'Mars' }, { id: 'Juno to Earth', from: 'juno', to: 'Earth' }, { id: 'Juno to JWST', from: 'juno', to: 'jwst' },
]
async function record(url, fl, shotAt) {
  const w = 1280, h = 720, ctx = await browser.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=${w}&h=${h}&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
  const shotFrames = []
  const r = await p.evaluate(async ([fl, shotAt]) => {
    const { project } = await import('/src/satpov2/camera.ts'), M = window.M, sz = M.size, W = M.view.world
    const isPlanet = (k) => W.planets.some((q) => q.name === k)
    const posOf = (k) => (isPlanet(k) ? W.planets.find((q) => q.name === k).pos : window.__craft.live.find((x) => x.e.slug === k).pos)
    const go = (k) => { if (isPlanet(k)) M.focusOn(k); else { window.__craft.select(k); document.querySelector('.sp2-ccard .sp2-cnav').click() } }
    const finish = async () => { for (let i = 0; i < 20 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() } let n = 0; while (M.flying && n++ < 3000) { window.__T += 1000 / 60; M.draw() } }
    go(fl.from); await finish(); await finish()
    go(fl.to)
    for (let i = 0; i < 120 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() }
    const T0 = window.__T, rec = [], plan = M.plan ? M.plan() : null; let n = 0
    while (M.flying && n++ < 3000) {
      window.__T += 1000 / 60; M.draw(); const q = M.pose(), tg = posOf(fl.to)
      const f = (() => { const a = q.target.map((v, i) => v - q.pos[i]), l = Math.hypot(...a); return a.map((v) => v / l) })()
      const d = tg.map((v, i) => v - q.pos[i]), z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], pr = project(q, tg, sz.w, sz.h, M.view.fov)
      rec.push({ t: window.__T - T0, dist: Math.hypot(...d), z, inside: !!pr && z > 0 && pr[0] >= 0 && pr[0] <= sz.w && pr[1] >= 0 && pr[1] <= sz.h })
      if (shotAt) { const t = window.__T - T0; for (const s of shotAt) if (!window.__shot?.[s] && t >= s * 1000) { (window.__shot ??= {})[s] = true; window.__want = (window.__want ?? []).concat([s]) } }
    }
    return { rec, total: window.__T - T0, plan }
  }, [fl, shotAt])
  await ctx.close(); return r
}
const analyse = (r, earth) => {
  const { rec, total, plan } = r, t0 = plan ? plan.pan + plan.hold : 0, tv = rec.filter((x) => x.t >= t0 - 1e-6), n = tv.length - 1, L = tv.map((x) => Math.log(x.dist)), tot = L[0] - L[n]
  let steady = 0; for (let k = 0; k < 10; k++) steady = Math.max(steady, (L[Math.round((k * n) / 10)] - L[Math.round(((k + 1) * n) / 10)]) / tot)
  const late = rec.filter((x) => x.t >= (plan ? plan.pan : 0.25 * total)), out = late.filter((x) => !x.inside).length
  const sz = rec.map((x) => 1 / x.dist), end = sz[rec.length - 1]; let jump = 0; for (let i = 1; i < rec.length; i++) jump = Math.max(jump, Math.abs(sz[i] - sz[i - 1]) / end)  // apparent size of a body of any fixed radius is proportional to 1 / distance
  const firstIn = rec.find((x) => x.inside)?.t ?? Infinity
  return { steady, out, jump, ms: total - t0, firstIn, earth, pan: plan ? plan.pan : 0 }
}
try {
  const cur = []; for (const fl of FLIGHTS) { const r = await record(URL_CUR, fl); if (process.env.DBG === fl.id) { const n = r.rec.length; for (const i of [0, 1, 30, 60, 100, 200, n - 6, n - 5, n - 4, n - 3, n - 2, n - 1]) if (r.rec[i]) console.log(i, JSON.stringify(r.rec[i])) } cur.push({ fl, a: analyse(r, /Earth/.test(fl.id)) }) }
  const show = (key, fmt) => cur.map(({ fl, a }) => `${fl.id} ${fmt(a)}`).join('; ')
  check(`P2 the destination is inside the viewport from the end of the pan (Earth flights: the first quarter) to arrival (frames outside; pan ms): ${show('', (a) => a.out + ', pan ' + Math.round(a.pan))}`, cur.every(({ a }) => a.out === 0))
  check(`P2 its apparent size never jumps between frames by over 10% of its final size (largest jump): ${show('', (a) => f1(a.jump * 100) + '%')}`, cur.every(({ a }) => a.jump <= 0.1))
  check(`P2 the log of the distance still falls steadily (largest 10% slice; limit 15%, Earth ends 25%): ${show('', (a) => f1(a.steady * 100) + '%')}`, cur.every(({ a }) => a.steady <= (a.earth ? 0.25 : 0.15)))
  check(`P2 the travel lasts 3 to 6 s (Earth ends keep 4 s in all): ${show('', (a) => f1(a.ms / 1000) + ' s')}`, cur.every(({ a }) => a.ms >= 2990 && a.ms <= 6020))
  if (URL_MAIN) {
    const old = []; for (const fl of FLIGHTS.filter((x) => ['Jupiter to Saturn', 'Voyager 2 to Jupiter'].includes(x.id))) old.push({ fl, a: analyse(await record(URL_MAIN, fl), false) })
    for (const { fl, a } of old) check(`CONTROL P2 the unmodified main tree FAILS ${fl.id}: ${a.out} frames outside the viewport after the first quarter, largest size jump ${f1(a.jump * 100)}%`, a.out > 0 || a.jump > 0.1)
  } else check('CONTROL P2 needs --main', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
