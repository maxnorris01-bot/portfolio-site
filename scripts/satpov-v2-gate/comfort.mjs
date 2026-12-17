// SatPOV v2 A13 comfort gate (adapted from A12's, which judged one slow turn through the flight; A13 separates the motions): ten flights, recorded frame by frame with the injected clock:
//   Jupiter to Saturn, Saturn to Jupiter, Jupiter to Voyager 2, Voyager 2 to Jupiter, system view to Voyager 2, Voyager 2 to system, system view to New Horizons, Earth to Mars, Juno to Earth, Juno to JWST.
// (a) the look direction never turns faster than 40 degrees a second; (b) roll is zero (the camera's right vector stays horizontal); (c) the look direction changes only inside ONE unbroken turn (the pan), with one peak of speed, and is still after it;
// (d) the destination's apparent size never jumps between frames by over 10% of its final size; (e) T3: the craft flown to is drawn at about half size until the last 30% of the travel (or its first appearance), grows to full size by arrival, and never steps by over 10% a frame;
// (f) prefers-reduced-motion: no turn at all beyond the cut, a 0.4 s flight. Earth flights (the hand-off flights keep their A10 motion, turning in their first half second) are reported, and judged only on (b) and (d), outside 25 Earth radii.
// Control: the 4caa411 tree (A10) must FAIL (a): its look swings at several hundred degrees a second.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/comfort.mjs --a10 <tree at 4caa411>
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const A10 = opt('--a10')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
import { FLIGHTS, record as rec0 } from './flightrec.mjs'
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f1 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(1))
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA13/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4741), URL_A10 = A10 ? await serve(A10, 4742) : null
const record = (url, fl, extra, ctxOpts) => rec0(browser, errors, OURS, url, fl, extra, ctxOpts)
const R25 = 25 * 4.2635e-5, DEG = 180 / Math.PI
const analyse = (r, id) => {
  const rec = r.rec, n = rec.length - 1, earth = /Earth/.test(id), ok = (x) => !earth || x.eD > R25
  const ang = [0], roll = []; let peak = 0
  for (let i = 1; i <= n; i++) { const a = rec[i - 1].look, b = rec[i].look, d = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), v = (d * DEG) / ((rec[i].t - rec[i - 1].t) / 1000); ang.push(ok(rec[i]) && ok(rec[i - 1]) ? v : 0); peak = Math.max(peak, ang[i]) }
  for (const x of rec) { if (!ok(x)) continue; const f = x.look, u = x.up ?? [0, 1, 0], rx = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], l = Math.hypot(...rx); roll.push(Math.abs(rx[1] / l)) }
  const moving = ang.map((v) => v > 0.05), first = moving.indexOf(true), last = moving.lastIndexOf(true), gaps = first < 0 ? 0 : moving.slice(first, last + 1).filter((m) => !m).length
  const Lm = [], Rm = []; { let m = 0; for (let i = 0; i <= n; i++) { m = Math.max(m, ang[i]); Lm[i] = m } m = 0; for (let i = n; i >= 0; i--) { m = Math.max(m, ang[i]); Rm[i] = m } }
  let maxima = 1; for (let i = first; i <= last && first >= 0; i++) if (Math.min(Lm[i], Rm[i]) - ang[i] > 0.15 * peak) maxima = 2
  const sz = rec.map((x) => 1 / x.dist), end = sz[n]; let jump = 0; for (let i = 1; i <= n; i++) if (ok(rec[i]) && ok(rec[i - 1])) jump = Math.max(jump, Math.abs(sz[i] - sz[i - 1]) / end)
  return { peak, roll: Math.max(0, ...roll), gaps, maxima, jump, ms: r.total }
}
const judge = (rows) => ({
  speed: rows.every(({ a }) => a.peak <= 40), roll: rows.every(({ a }) => a.roll < 1e-6), one: rows.every(({ a }) => a.gaps <= 2 && a.maxima <= 1), jump: rows.every(({ a }) => a.jump <= 0.1),
})
try {
  const cur = []; for (const fl of FLIGHTS) { const r = await record(URL_CUR, fl, ''); cur.push({ fl, r, a: analyse(r, fl.id) }) }
  const show = (rows, fmt) => rows.map(({ fl, a }) => `${fl.id} ${fmt(a)}`).join('; '), lockers = cur.filter(({ fl }) => !/Earth/.test(fl.id)), j = judge(lockers), je = judge(cur.filter(({ fl }) => /Earth/.test(fl.id)))
  check(`T1 the look direction turns at 40 degrees a second or less at every frame (peak): ${show(lockers, (a) => f1(a.peak) + ' deg/s')}`, j.speed)
  console.log(`INFO  the Earth hand-off flights keep their A10 motion (judged outside 25 Earth radii): ${show(cur.filter(({ fl }) => /Earth/.test(fl.id)), (a) => f1(a.peak) + ' deg/s')}`)
  check(`T1 roll is zero on every flight, Earth's included (largest vertical part of the camera's right vector): ${show(cur, (a) => a.roll.toExponential(1))}`, j.roll && je.roll)
  check(`T1 the look direction changes only inside one turn (frames not rotating inside the turn; speed peaks): ${show(lockers, (a) => `${a.gaps} / ${a.maxima}`)}`, j.one)
  check(`T1 the destination's apparent size never jumps between frames by over 10% of its final size (largest): ${show(cur, (a) => f1(a.jump * 100) + '%')}`, j.jump && je.jump)
  const crafts = cur.filter((c) => ['Jupiter to Voyager 2', 'Juno to JWST', 'System view to Voyager 2'].includes(c.fl.id)), seen = (c) => c.r.rec.filter((x) => x.scale != null).map((x) => x.scale)
  const sums = crafts.map((c) => { const s = seen(c), n = s.length, k70 = c.r.rec.findIndex((x) => x.t >= c.r.plan.pan + c.r.plan.hold + 0.7 * c.r.plan.travel), at = c.r.rec.filter((x) => x.scale != null && x.t < c.r.plan.pan + c.r.plan.hold + 0.69 * c.r.plan.travel).map((x) => x.scale), jump = Math.max(0, ...s.slice(1).map((v, i) => Math.abs(v - s[i]) / s[i])); return { id: c.fl.id, n, first: s[0], last: s[n - 1], jump, held: at.length ? Math.max(...at) : 0, k70 } })
  check(`T3 marker growth: the craft flown to appears at 45% to 55% of its size, stays there until 70% of the travel, ends at 100%, and never steps by over 10% a frame: ${sums.map((x) => `${x.id} ${f1(x.first * 100)}% -> ${f1(x.last * 100)}% (held at most ${f1(x.held * 100)}% before 70%, ${x.n} frames, largest step ${f1(x.jump * 100)}%)`).join('; ')}`, sums.length === 3 && sums.every((x) => x.n > 20 && x.first >= 0.45 && x.first <= 0.55 && x.held <= 0.55 && x.last >= 0.99 && x.jump <= 0.1))
  const calm = []; for (const fl of [FLIGHTS[0], FLIGHTS[2], FLIGHTS[4]]) { const r = await record(URL_CUR, fl, '', { reducedMotion: 'reduce' }); calm.push({ fl, r, a: analyse(r, fl.id) }) }
  check(`T1 prefers-reduced-motion: no sweep (the look turns in at most one frame, the cut) and the flight lasts 0.4 s: ${show(calm, (a) => `${f1(a.ms)} ms`)}`, calm.every((c) => c.a.ms >= 380 && c.a.ms <= 440) && calm.every((c) => c.r.rec.filter((x, i) => i && Math.acos(Math.min(1, x.look.reduce((s, v, k) => s + v * c.r.rec[i - 1].look[k], 0))) * DEG > 0.05).length <= 1))
  if (URL_A10) {
    const ctl = []; for (const fl of [FLIGHTS[3], FLIGHTS[4]]) ctl.push({ fl, a: analyse(await record(URL_A10, fl, ''), fl.id) })
    check(`CONTROL the 4caa411 tree (A10) FAILS the 40 degrees a second limit: ${show(ctl, (a) => f1(a.peak) + ' deg/s')}`, ctl.every(({ a }) => a.peak > 40))
    const rc = await record(URL_A10, FLIGHTS[0], '', { reducedMotion: 'reduce' }); check(`CONTROL the 4caa411 tree ignores prefers-reduced-motion: its Jupiter to Saturn flight lasts ${f1(rc.total)} ms (the limit is 440 ms)`, rc.total > 440)
  } else check('CONTROL needs --a10 <tree at 4caa411>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
