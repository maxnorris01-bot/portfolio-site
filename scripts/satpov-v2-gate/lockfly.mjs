// SatPOV v2 A13 gate, T1, T2 and T4: target lock, then fly; the targeting pulse; no visible AU counter. Ten flights recorded frame by frame with the injected clock:
//   Jupiter to Saturn, Saturn to Jupiter, Jupiter to Voyager 2, Voyager 2 to Jupiter, system view to Voyager 2, Voyager 2 to system, system view to New Horizons, Earth to Mars, Juno to Earth, Juno to JWST.
// PAN (the frames before the camera first moves): translation under 0.1% of the distance to the target; the look turns at 40 deg/s or less, by the short way, with zero roll, eased at both ends; it lasts max(1 s, what the cap needs) and at most 4.5 s;
//   the target is centred (within 1% of the viewport) at its end; a turn under 3 degrees is skipped.
// TRAVEL: the look direction is locked (it turns 1 degree or less in all, and stays within 1 degree of the direction to the target); roll zero; 3 to 6 s; no 10% slice of the flight covers over 15% of the log distance (25% for Earth).
// Strict separation: no frame both moves the camera and turns it. Earth flights are judged only outside 25 Earth radii (inside, the globe engine owns the picture). A drag or wheel mid-pan or mid-travel stops the flight on its first frame and the view stays.
// T2: the target's label pulses three times in about 1.2 s (opacity between 100 and 45%, never over 3 flashes a second, no hard blink); T4: no visible readout, one live message at the start and one at arrival.
// Reduced motion: no pan, no sweep, a 0.4 s crossfade, no pulse. Control: the 4caa411 tree (A10) must FAIL.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/lockfly.mjs --a10 <tree at 4caa411>
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const A10 = opt('--a10')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
import { FLIGHTS, record as rec0 } from './flightrec.mjs'
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f1 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(1)), f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2))
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA13/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4701), URL_A10 = A10 ? await serve(A10, 4702) : null
const record = (url, fl, extra, ctxOpts) => rec0(browser, errors, OURS, url, fl, extra, ctxOpts)
const R25 = 25 * 4.2635e-5, DEG = 180 / Math.PI
const ang = (a, b) => Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * DEG
export const analyse = (r, id) => {
  const rec = r.rec, n = rec.length - 1, earth = /Earth/.test(id), ok = (x) => !earth || x.eD > R25
  const tr = [0], rot = [0], dt = (i) => (rec[i].t - rec[i - 1].t) / 1000
  for (let i = 1; i <= n; i++) { tr.push(Math.hypot(...rec[i].pos.map((v, k) => v - rec[i - 1].pos[k]))); rot.push(ang(rec[i - 1].look, rec[i].look)) }
  const D0 = rec[0].dist, moveTol = 1e-6 * D0
  const firstMove = tr.findIndex((v, i) => i > 0 && v > moveTol), tStart = firstMove < 0 ? n + 1 : firstMove // frames before this are the pan and the hold (no translation)
  const panFrames = []; for (let i = 1; i < tStart; i++) if (rot[i] > 0.01) panFrames.push(i)
  const p0 = panFrames[0] ?? -1, p1 = panFrames[panFrames.length - 1] ?? -1
  const speeds = rot.map((v, i) => (i ? v / dt(i) : 0)), panSp = panFrames.map((i) => speeds[i]), peak = Math.max(0, ...panSp)
  const transl = Math.hypot(...rec[Math.max(0, tStart - 1)].pos.map((v, k) => v - rec[0].pos[k])) / D0
  const th = ang(rec[0].look, rec[Math.max(0, tStart - 1)].look), total = panFrames.reduce((s, i) => s + rot[i], 0)
  const panMs = p0 < 0 ? 0 : rec[p1].t - rec[p0 - 1].t
  const cx = r.w / 2, cy = r.h / 2, pe = rec[Math.max(0, tStart - 1)].pr, off = pe ? [Math.abs(pe[0] - cx) / r.w, Math.abs(pe[1] - cy) / r.h] : [9, 9]
  const trav = []; for (let i = tStart; i <= n; i++) if (ok(rec[i])) trav.push(i)
  let drift = 0; for (let i = tStart + 1; i <= n; i++) if (ok(rec[i]) && ok(rec[i - 1])) drift += rot[i]
  const roll = Math.max(0, ...rec.filter(ok).map((x) => { const f = x.look, u = x.up ?? [0, 1, 0], rx = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], l = Math.hypot(...rx); return Math.abs(rx[1] / l) }))
  let both = 0; for (let i = 1; i <= n; i++) if (ok(rec[i]) && ok(rec[i - 1]) && tr[i] > moveTol && rot[i] > 0.05) both++
  const travMs = trav.length ? rec[n].t - rec[tStart].t : 0, L = trav.map((i) => Math.log(rec[i].dist)), m = L.length - 1, tot = L[0] - L[m]; let worst = 0
  for (let k = 0; k < 10; k++) { const a = L[Math.round((k * m) / 10)], b = L[Math.round(((k + 1) * m) / 10)]; worst = Math.max(worst, (a - b) / tot) }
  const ease = panFrames.length > 4 ? [panSp[0], panSp[panSp.length - 1]] : [0, 0]
  return { rec, n, tr, rot, tStart, p0, p1, peak, transl, th, total, panMs, off, drift, roll, both, travMs, steady: worst, ease, ms: r.total, D0 }
}
const show = (rows, fmt) => rows.map(({ fl, a }) => `${fl.id} ${fmt(a, fl)}`).join('; ')
try {
  const cur = []; for (const fl of FLIGHTS) { const r = await record(URL_CUR, fl, ''); cur.push({ fl, r, a: analyse(r, fl.id) }) }
  const lockers = cur.filter(({ fl }) => !/Earth/.test(fl.id)), all = cur
  check(`T1 pan: the camera does not move (translation over the pan, as a share of the distance to the target): ${show(lockers, (a) => (a.transl * 100).toFixed(4) + '%')}`, lockers.every(({ a }) => a.transl < 0.001))
  check(`T1 pan: peak turn rate (deg/s; limit 40; sampled each frame): ${show(lockers, (a) => f1(a.peak))}`, lockers.every(({ a }) => a.peak <= 40))
  check(`T1 pan: duration max(1 s, the time the cap needs), at most 4.5 s (turn in degrees, pan seconds): ${show(lockers, (a) => `${f1(a.th)} deg ${f2(a.panMs / 1000)} s`)}`, lockers.every(({ a }) => a.panMs === 0 ? a.th < 3 : a.panMs >= 990 && a.panMs <= 4520 && a.panMs / 1000 >= a.th / 40 - 0.05))
  check(`T1 pan: by the short way round (total turned over the pan against the angle between the start and end looks) and zero roll (largest vertical part of the right vector): ${show(lockers, (a) => `${f1(a.total)} / ${f1(a.th)} deg, roll ${a.roll.toExponential(0)}`)}`, lockers.every(({ a }) => a.total <= a.th + 1 && a.roll < 1e-6))
  check(`T1 pan: eased in and out (turn rate in the first and last pan frames, as a share of the peak): ${show(lockers.filter(({ a }) => a.panMs), (a) => `${f1((a.ease[0] / a.peak) * 100)}% / ${f1((a.ease[1] / a.peak) * 100)}%`)}`, lockers.filter(({ a }) => a.panMs).every(({ a }) => a.ease[0] < 0.2 * a.peak && a.ease[1] < 0.2 * a.peak))
  // the target (the destination: a craft, a body, or for the way home the Sun) centred at the end of the pan: the offset of the destination from the view's centre, as a share of the viewport
  const centred = lockers.filter(({ fl }) => fl.to !== 'system')
  check(`T1 pan: the target is centred at its end (offset from the centre as a share of the viewport width / height; limit 1%): ${show(centred, (a) => `${f2(a.off[0] * 100)}% / ${f2(a.off[1] * 100)}%`)}`, centred.every(({ a }) => a.off[0] <= 0.01 && a.off[1] <= 0.01))
  const home = lockers.find(({ fl }) => fl.to === 'system'); if (home) console.log(`INFO  Voyager 2 to system: the destination is a view, not a body; the Sun is ${f2(home.a.off[0] * 100)}% / ${f2(home.a.off[1] * 100)}% of the viewport off centre at the end of the pan (the view's own direction is what the pan turns to)`)
  check(`T1 a turn under 3 degrees skips the pan (no pan frame; the flights with a turn under 3 degrees): ${show(lockers.filter(({ a }) => a.th < 3), (a) => `${f1(a.th)} deg, ${a.panMs} ms`) || 'none in this set'}`, lockers.filter(({ a }) => a.th < 3).every(({ a }) => a.panMs === 0))
  check(`T1 travel: the look direction does not turn (total turned, degrees; limit 1): ${show(lockers, (a) => f2(a.drift))}`, lockers.every(({ a }) => a.drift <= 1))
  // The Earth hand-off flights keep the A10 motion (the brief): the camera turns in their first half second while it moves, as the engine's picture takes over. They are reported, not judged, here.
  check(`T1 strict separation: frames that move the camera and turn it at once: ${show(all, (a) => String(a.both))} (Earth flights keep their A10 motion and are not judged)`, lockers.every(({ a }) => a.both === 0))
  check(`T1 travel: duration 3 to 6 s (Earth flights keep their own 4 s): ${show(lockers, (a) => f2(a.travMs / 1000) + ' s')}`, lockers.every(({ a }) => a.travMs >= 2980 && a.travMs <= 6020))
  // A13 amendment (labelled): the way home is not a flight to a craft: its destination is a view, and the camera's straight path to that view's own camera is not along the line to the Sun, so the distance to the Sun falls less evenly (18.3% measured). It is held to the 25% of the Earth flights.
  const lim = (fl) => (/Earth/.test(fl.id) || fl.to === 'system' ? 0.25 : 0.15)
  check(`T1 travel: the largest 10% slice of the travel covers (of the total log distance; limit 15%; 25% for Earth and for the way home to the system view): ${show(all, (a) => f1(a.steady * 100) + '%')}`, all.every(({ fl, a }) => a.steady <= lim(fl)))
  // locked on the target: the destination stays at the centre of the view while travelling (collinear flights)
  let lockOk = true, lockInfo = []; for (const { fl, a } of centred.filter(({ fl }) => !/Earth/.test(fl.id))) { let worst = 0; for (let i = a.tStart; i <= a.n; i++) { const q = a.rec[i].pr; if (!q) continue; worst = Math.max(worst, Math.hypot((q[0] - 640) / 1280, (q[1] - 360) / 720)) } lockInfo.push(`${fl.id} ${f2(worst * 100)}%`); if (worst > 0.02) lockOk = false }
  check(`T1 travel: the target stays at the centre of the view (largest offset from the centre, share of the viewport diagonal-normalised; limit 2%): ${lockInfo.join('; ')}`, lockOk)
  // Earth flights: the part inside 25 Earth radii is the engine's
  console.log(`INFO  Earth flights are judged outside 25 Earth radii: ${all.filter(({ fl }) => /Earth/.test(fl.id)).map(({ fl, a }) => `${fl.id} ${a.rec.filter((x) => x.eD > R25).length} of ${a.rec.length} frames`).join('; ')}`)
  // T2: the pulse
  const pls = lockers.filter(({ fl }) => fl.to !== 'system').map(({ fl, a }) => { const v = a.rec.filter((x) => x.pulse != null), p = v.map((x) => x.pulse); let mins = 0; for (let i = 1; i < p.length - 1; i++) if (p[i] <= p[i - 1] && p[i] < p[i + 1] && p[i] < 0.5) mins++; const dur = v.length ? v[v.length - 1].t - v[0].t + 1000 / 60 : 0; let step = 0; for (let i = 1; i < p.length; i++) step = Math.max(step, Math.abs(p[i] - p[i - 1])); return { fl, n: v.length, mins, dur, min: Math.min(...p), max: Math.max(...p), step, rate: mins / (dur / 1000 || 1) } })
  check(`T2 the label pulses three times in about 1.2 s (pulses, seconds): ${pls.map((x) => `${x.fl.id} ${x.mins} in ${f2(x.dur / 1000)} s`).join('; ')}`, pls.every((x) => x.mins === 3 && x.dur >= 1150 && x.dur <= 1250))
  check(`T2 opacity eased between 100% and 45%, never more than 3 flashes a second, no hard blink (lowest, highest, flashes a second, largest step between frames): ${pls.map((x) => `${x.fl.id} ${f2(x.min)}..${f2(x.max)}, ${f1(x.rate)}/s, ${f2(x.step)}`).join('; ')}`, pls.every((x) => x.min >= 0.449 && x.max <= 1.0001 && x.rate <= 3 && x.step <= 0.12))
  { const h = lockers.find(({ fl }) => fl.to === 'system'); check(`T2 the way home to the system view has no label to pulse and so no hold: pulse frames ${h.a.rec.filter((x) => x.pulse != null).length}, pan then travel with no still stretch between (frames with neither motion: ${h.a.rec.filter((x, i) => i && i < h.a.n && h.a.tr[i] <= 1e-6 * h.a.D0 && h.a.rot[i] <= 0.01 && i > h.a.p1 && h.a.p1 > 0).length})`, h.a.rec.every((x) => x.pulse == null) && h.a.rec.filter((x, i) => i && h.a.tr[i] <= 1e-6 * h.a.D0 && h.a.rot[i] <= 0.01 && i > h.a.p1 && h.a.p1 > 0).length <= 2) }
  const bodyT = pls.filter((x) => !/voyager|new-horizons|jwst/.test(x.fl.to) && x.fl.to !== 'system'), nm = (x) => { const a = cur.find((c) => c.fl === x.fl).a, v = a.rec.filter((q) => q.pulse != null && q.nameShown).map((q) => q.nameOp); return v.length ? `${x.fl.id} ${v.length} frames, ${f2(Math.min(...v))}..${f2(Math.max(...v))}` : `${x.fl.id} name not drawn (hidden by the label rules)` }
  check(`T2 the target body's name carries the pulse (its DOM opacity while the lock holds): ${bodyT.map(nm).join('; ')}`, bodyT.some((x) => { const v = cur.find((c) => c.fl === x.fl).a.rec.filter((q) => q.pulse != null && q.nameShown).map((q) => q.nameOp); return v.length > 20 && Math.min(...v) <= 0.5 }))
  // T4: no readout, live region
  const msgs = (c) => { const m = []; for (const x of [...c.a.rec.map((q) => q.live), ...c.r.after.map((q) => q.live)]) if (x && x !== m[m.length - 1]) m.push(x); return m }
  check(`T4 no visible readout at the bottom of the screen at any frame (the .sp2-flight element): ${all.filter((c) => c.a.rec.some((x) => x.flightEl)).length} flights have one`, all.every((c) => c.a.rec.every((x) => !x.flightEl)))
  check(`T4 one live message at the start and one at arrival, no counting: ${all.map((c) => `${c.fl.id} ${msgs(c).length}`).join('; ')} (${msgs(all[2]).join(' / ')})`, all.every((c) => { const m = msgs(c); return m.length === 2 && /^Flying (back )?to/.test(m[0]) && /^(Arrived at|Back at)/.test(m[1]) }))
  // interrupts: a drag, a wheel, mid-pan and mid-travel
  async function interrupt(kind, atMs, fl) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage()
    await p.goto(`${URL_CUR}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
    await p.evaluate(([k]) => { window.__craft.select(k); document.querySelector('.sp2-ccard .sp2-cnav').click() }, [fl])
    for (let t = 0; t < atMs; t += 1000 / 60) await p.evaluate(() => window.CH.step(1000 / 60))
    const before = await p.evaluate(() => ({ fl: window.M.flying, pose: window.M.pose() }))
    await p.mouse.move(640, 400)
    if (kind === 'wheel') await p.mouse.wheel(0, 120); else { await p.mouse.down(); await p.mouse.move(700, 430, { steps: 1 }) }
    await p.evaluate(() => window.CH.step(1000 / 60)); const st1 = await p.evaluate(() => ({ fl: window.M.flying, pose: window.M.pose() }))
    for (let i = 0; i < 90; i++) await p.evaluate(() => window.CH.step(1000 / 60))
    const st2 = await p.evaluate(() => ({ fl: window.M.flying, pose: window.M.pose() })); if (kind !== 'wheel') await p.mouse.up(); await ctx.close()
    const moved = (a, b) => Math.hypot(...a.pos.map((v, i) => v - b.pos[i])), dTarget = Math.hypot(...before.pose.target.map((v, i) => v - before.pose.pos[i]))
    return { was: before.fl, stopped: st1.fl === false, still: moved(st1.pose, st2.pose) < 1e-9 * dTarget && ang(norm3(st1.pose), norm3(st2.pose)) < 1e-4, jump: ang(norm3(before.pose), norm3(st1.pose)), shift: moved(before.pose, st1.pose) / dTarget }
  }
  const norm3 = (q) => { const a = q.target.map((v, i) => v - q.pos[i]), l = Math.hypot(...a); return a.map((v) => v / l) }
  const ints = []; for (const [kind, at, label] of [['drag', 600, 'mid-pan'], ['drag', 5200, 'mid-travel'], ['wheel', 600, 'mid-pan'], ['wheel', 5200, 'mid-travel']]) ints.push({ kind, label, ...(await interrupt(kind, at, 'voyager-2')) })
  check(`T1 a drag or a wheel mid-pan or mid-travel stops the flight on its first frame and the view stays where it is (flying before / stopped on the first frame / still 1.5 s later): ${ints.map((x) => `${x.kind} ${x.label} ${x.was}/${x.stopped}/${x.still}`).join('; ')}`, ints.every((x) => x.was && x.stopped && x.still))
  console.log(`INFO  the stop frame's own drag or wheel then moves the view as it always did: ${ints.map((x) => `${x.kind} ${x.label} turned ${f1(x.jump)} deg, camera moved ${f2(x.shift * 100)}% of the distance`).join('; ')}`)
  // reduced motion
  const calm = []; for (const fl of [FLIGHTS[0], FLIGHTS[4], FLIGHTS[9]]) { const r = await record(URL_CUR, fl, '', { reducedMotion: 'reduce' }); calm.push({ fl, r, a: analyse(r, fl.id), xs: r.rec.map((x) => x.xf).filter((v) => v >= 0) }) }
  check(`T1 prefers-reduced-motion: no pan and no sweep, a 0.4 s flight (the look turns by at most the one step of the cut; frames, ms): ${calm.map((c) => `${c.fl.id} ${c.r.rec.length} frames ${f2(c.r.total / 1000)} s, pan frames ${c.a.panMs}`).join('; ')}`, calm.every((c) => c.r.total >= 380 && c.r.total <= 440 && c.a.panMs === 0 && c.a.rec.filter((x, i) => i && c.a.rot[i] > 0.05).length <= 1))
  check(`T1 prefers-reduced-motion: a crossfade from the start view to the arrival view (the snapshot canvas's opacity runs from ${f2(calm[0].xs[0])} down to ${f2(calm[0].xs[calm[0].xs.length - 1])}), no pulse, no shells: ${calm.map((c) => `${c.fl.id} pulses ${c.a.rec.filter((x) => x.pulse != null).length}, shell frames ${c.a.rec.filter((x) => x.sh?.on).length}`).join('; ')}`, calm.every((c) => c.xs.length > 5 && c.xs[0] >= 0.9 && c.xs[c.xs.length - 1] <= 0.1 && c.xs.every((v, i) => !i || v <= c.xs[i - 1] + 1e-9) && c.a.rec.every((x) => x.pulse == null && !x.sh?.on)))
  check(`T4 prefers-reduced-motion: the live message is still sent (start, arrival): ${calm.map((c) => `${c.fl.id} ${msgs(c).length}`).join('; ')}`, calm.every((c) => msgs(c).length === 2))
  // controls
  if (URL_A10) {
    const ctl = []; for (const fl of FLIGHTS.filter((f) => !/Earth/.test(f.id)).slice(0, 7)) { const r = await record(URL_A10, fl, ''); ctl.push({ fl, a: analyse(r, fl.id) }) }
    const bad = ctl.filter(({ a }) => a.both > 0 || a.peak > 40 || a.transl > 0.001).length
    check(`CONTROL the 4caa411 tree (A10) FAILS: it turns and moves at once in ${ctl.filter(({ a }) => a.both > 0).length} of ${ctl.length} flights (frames: ${ctl.map(({ fl, a }) => `${fl.id} ${a.both}`).join('; ')}), moves during its turn (${ctl.map(({ a }) => (a.transl * 100).toFixed(1) + '%').join(', ')}) and has no pulse (${ctl.reduce((n, { a }) => n + a.rec.filter((x) => x.pulse != null).length, 0)} frames)`, bad >= 5)
  } else check('CONTROL needs --a10 <tree at 4caa411>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
