// SatPOV v2 A17b U1/U2 gate: the arrival pulse for moons and the selection of moon markers and names, on the real page code through harness/moonfly.html (injected clock; the moon tables are served from MOONS_DIR).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonlock.mjs [--old <tree at 7cd8a83>] [--only Titan,Phobos]
// U1: flying to a moon (Titan, Mimas, Phobos, Io, Triton, from the host's landed view): during the 1.2 s hold the moon's name (DOM opacity) and marker (its shader's dimming) dip to 0.45 +/- 0.05 three times, the marker is drawn,
// and the marker is at half size from the start growing to full by arrival; under prefers-reduced-motion nothing pulses or grows. U2: at 1145x526 a mouse click 12 px from each of the 23 moons' marker centres selects it (the direction
// away from the nearest other marker), a click on a name's text box selects it, a drag starting on a moon turns the view and selects nothing; at 390 px wide (touch) a tap 20 px from the centre selects it.
// --old: the control (A17 head 7cd8a83 with these harness files): the checks must FAIL there.
import { createRequire } from 'node:module'
import { readFileSync, copyFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execSync } from 'node:child_process'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined), OLD = opt('--old'), ONLY = opt('--only')?.split(',')
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((p) => [p.parent, gunzipSync(readFileSync(`${DIR}/${p.file}`))]))
const TABLE = Object.fromEntries(man.parents.flatMap((p) => p.moons.map((m, i) => [m.name, [p.parent, i]])))
const HOST = { Moon: 'Earth', Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter', ...Object.fromEntries(Object.entries(TABLE).map(([n, [h]]) => [n, h])) }
const ALL = Object.keys(HOST).filter((n) => !ONLY || ONLY.includes(n))
/** The file's own offset of a table moon from its host (AU, v2 axes) at ms: cubic Hermite, as the file's format says. */
function truth(name, ms) {
  const [host, mi] = TABLE[name], b = tables[host], dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(8, true), t0 = dv.getFloat64(16, true), h = dv.getFloat64(24, true)
  const col = (k, i) => dv.getFloat64(32 + 8 * (n * (6 * mi + k) + i), true), u = (ms / 1000 - t0) / h, i = Math.min(Math.floor(u), n - 2), s = u - i, s2 = s * s, s3 = s2 * s
  const a = 2 * s3 - 3 * s2 + 1, bb = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2, p = [0, 1, 2].map((k) => a * col(k, i) + bb * h * col(k + 3, i) + c * col(k, i + 1) + e * h * col(k + 3, i + 1)), AU = 149597870.7
  return [p[0] / AU, p[2] / AU, -p[1] / AU]
}
const servers = []
const dir = OLD ?? root
if (OLD) for (const f of ['moonfly.html', 'moonfly-harness.js']) copyFileSync(`${root}/scripts/satpov-v2-gate/harness/${f}`, `${OLD}/scripts/satpov-v2-gate/harness/${f}`)
const s = await createServer({ cacheDir: '/tmp/a17b/vitecache/lock' + (OLD ? 'old' : ''), root: dir, server: { port: OLD ? 4708 : 4707, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s)
const PORT = OLD ? 4708 : 4707
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const T0 = '2026-12-20T12:00:00Z', W = 1280, H = 720
async function open(w = W, h = H, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' })
  })
  await p.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/moonfly.html?t=${T0}&w=${w}&h=${h}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.M && window.TRUE, null, { timeout: 90000 })
  await p.waitForFunction(() => { window.__T += 16; window.M.draw(); return window.__craft?.live?.length >= 10 }, null, { timeout: 90000, polling: 300 }).catch(() => {})
  return { ctx, p }
}
/** Run the injected clock until the flight ends (coarse steps: the flight's own settle rule ends it), then a few frames. */
const settle = (p, step = 120) => p.evaluate((st) => { for (let i = 0; i < 400 && window.M.flying; i++) { window.__T += st; window.M.draw() } for (let i = 0; i < 6; i++) { window.__T += 16; window.M.draw() } return !window.M.flying }, step)
const frames = (p, n = 3) => p.evaluate((n) => { for (let i = 0; i < n; i++) { window.__T += 16; window.M.draw() } }, n)
/** Put the camera on the host so the moon's marker is on screen and clear of the host's disc; returns its screen position. */
async function place(p, name) {
  const host = HOST[name]
  await p.evaluate((h) => { window.M.focusOn(h) }, host); await settle(p)
  await p.waitForFunction((n) => { window.__T += 16; window.M.draw(); return window.M.view.world.satellites.some((q) => q.name === n) }, name, { timeout: 40000, polling: 200 }).catch(() => {})
  const off = await p.evaluate(({ name, host }) => { const s = window.M.view.world.satellites.find((q) => q.name === name), hp = window.M.view.world.planets.find((q) => q.name === host); return Math.hypot(s.pos[0] - hp.pos[0], s.pos[1] - hp.pos[1], s.pos[2] - hp.pos[2]) / (hp.radiusKm / 149597870.7) }, { name, host })
  for (const k of [2.5, 4, 1.8]) for (let i = 0; i < 12; i++) {
    await p.evaluate(({ host, d }) => { window.M.focusAt(host, d); window.SH.fly() }, { host, d: Math.max(4, off * k) })
    for (let j = 0; j < i; j++) { await p.evaluate(() => { window.M.turn(0.55); window.M.draw() }) }
    await frames(p, 2)
    const q = await p.evaluate(({ name, host }) => {
      const M = window.M, { w, h } = M.size, s = M.view.world.satellites.find((x) => x.name === name), P = M.pose(), hp = M.view.world.planets.find((x) => x.name === host).pos, rH = M.view.world.planets.find((x) => x.name === host).radiusKm / 149597870.7
      const n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), tn = Math.tan(Math.PI / 6), pr = (pos) => { const v = sub(pos, P.pos), z = dot(v, f); return z <= 0 ? null : [w / 2 + (dot(v, rt) / z / tn) * (h / 2), h / 2 - (dot(v, up) / z / tn) * (h / 2), z] }
      const a = pr(s.pos), b = pr(hp); if (!a || !b) return null
      const hr = (rH / b[2]) * (h / 2) / tn // the host's disc radius in px
      const clear = Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.3 * hr + 14 || a[2] < b[2] - rH
      return a[0] > 70 && a[0] < w - 70 && a[1] > 130 && a[1] < h - 70 && clear ? a : null
    }, { name, host })
    if (q) return q
  }
  return null
}
const phaseOf = (p) => p.evaluate(() => { const pl = window.M.plan?.(); return pl ? { pan: pl.pan, hold: pl.hold, travel: pl.travel, total: pl.total } : null })
const home = (p) => p.evaluate(() => !window.M.focus && !window.M.flying && document.querySelector('.sp2-back')?.hidden === true)
const back = async (p) => { await p.locator('.sp2-back').click(); await settle(p) }
const near = (v, w, tol) => v != null && Math.abs(v - w) <= tol

/** Every other target's screen position (the viewer's own positions, as the page picks them) and the angle away from the nearest of them. */
const around = (p, name, r) => p.evaluate(({ name, r }) => {
  const M = window.M, { w, h } = M.size, P = M.pose(), n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), tn = Math.tan(Math.PI / 6), pr = (pos) => { const v = sub(pos, P.pos), z = dot(v, f); return z <= 0 ? null : [w / 2 + (dot(v, rt) / z / tn) * (h / 2), h / 2 - (dot(v, up) / z / tn) * (h / 2)] }
  const W = M.view.world, all = [...W.planets.map((q) => [q.name, q.pos]), ...W.satellites.map((q) => [q.name, q.pos]), ['Sun', [0, 0, 0]]], me = pr(W.satellites.find((q) => q.name === name).pos), others = all.filter(([k]) => k !== name).map(([, v]) => pr(v)).filter(Boolean)
  let best = 0, bd = -1; for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI, x = me[0] + r * Math.cos(a), y = me[1] + r * Math.sin(a); if (x < 8 || x > w - 8 || y < 120 || y > h - 8 || !document.elementFromPoint(x + document.getElementById('host').getBoundingClientRect().left, y + document.getElementById('host').getBoundingClientRect().top)?.matches('canvas, .sp2-names, .sp2-names *')) continue; const d = Math.min(...others.map((o) => Math.hypot(o[0] - x, o[1] - y)), 1e9); if (d > bd) { bd = d; best = a } }
  return { me, ang: best, nearestOther: Math.min(...others.map((o) => Math.hypot(o[0] - me[0], o[1] - me[1])), 1e9) }
}, { name, r })
const title = (p) => p.evaluate(() => { const e = document.querySelector('.sp2-panel:not([hidden])'); return e?.querySelector('.sp2-panel-title')?.textContent ?? null })
const nameBox = (p, name) => p.evaluate((name) => { const e = [...document.querySelectorAll('.sp2-pname')].find((x) => x.textContent === name && !x.hidden); if (!e) return null; const r = e.getBoundingClientRect(), h = document.getElementById('host').getBoundingClientRect(); return [r.left - h.left, r.top - h.top, r.right - h.left, r.bottom - h.top] }, name)

// ---- U1: the arrival pulse ----
const dips = (a) => { const mins = []; let cur = null; for (const v of a) { if (v < 0.6) cur = cur === null ? v : Math.min(cur, v); else if (cur !== null) { mins.push(cur); cur = null } } if (cur !== null) mins.push(cur); return mins }
/** Step the clock a frame at a time until the flight ends, recording the moon's name opacity (DOM), its marker's dimming (uDim), its size factor and whether it is drawn. */
const sample = (p, name) => p.evaluate((name) => {
  const M = window.M, out = [], t0 = window.__T
  for (let i = 0; i < 3000; i++) {
    window.__T += 16; M.draw()
    if (!M.flying && i > 2) break
    const el = [...document.querySelectorAll('.sp2-pname')].find((e) => e.textContent === name), mk = M.view.bodies?.sats.find((q) => q.name === name)?.marker, u = mk?.material.uniforms.uDim
    out.push({ t: window.__T - t0, nameOp: el && !el.hidden ? (el.style.opacity === '' ? 1 : Number(el.style.opacity)) : null, dim: u ? u.value : null, k: mk?.userData?.k ?? null, vis: mk ? mk.visible : null })
  }
  return out
}, name)
const U1M = ['Titan', 'Mimas', 'Phobos', 'Io', 'Triton'].filter((n) => !ONLY || ONLY.includes(n))
const u1 = []
async function lockRun(p, name, calm) {
  await p.evaluate(() => window.M.reset()); await frames(p, 2)
  await place(p, name)
  for (let k = 0; k < 12 && !(await nameBox(p, name)); k++) { await p.evaluate(() => { window.M.turn(0.5); window.M.draw(); window.M.draw() }) } // a name the page hides (it would overlap something) has nothing to pulse: turn until it shows
  await p.evaluate((n) => window.M.focusOn(n), name)
  await p.waitForFunction(() => window.M.flying, null, { timeout: 15000 }).catch(() => {})
  const plan = await phaseOf(p), s = await sample(p, name)
  const nm = s.filter((x) => x.nameOp !== null).map((x) => x.nameOp), mk = s.filter((x) => x.dim !== null).map((x) => 1 - x.dim), ks = s.filter((x) => x.k !== null).map((x) => x.k)
  const nd = dips(nm), md = dips(mk), inHold = s.filter((x) => x.dim !== null && x.dim > 0.05), t1 = plan ? plan.pan : 0, t2 = plan ? plan.pan + plan.hold : 0
  const row = { name, calm, plan, samples: s.length, nameSamples: nm.length, nameDips: nd.map((x) => +x.toFixed(3)), markerDips: md.map((x) => +x.toFixed(3)), minName: Math.min(...nm), minMarker: Math.min(...mk), kStart: ks[0], kEnd: ks[ks.length - 1], kMono: ks.every((v, i) => i === 0 || v >= ks[i - 1] - 1e-9), kMax: Math.max(...ks), visInHold: inHold.length > 0 && inHold.every((x) => x.vis), dipsInHold: inHold.length > 0 && inHold.every((x) => x.t >= t1 - 40 && x.t <= t2 + 40) }
  console.log(JSON.stringify(row))
  return row
}
try {
  const { ctx, p } = await open()
  for (const n of U1M) u1.push(await lockRun(p, n, false))
  await ctx.close()
  const { ctx: cc, p: pc } = await open(W, H, { reducedMotion: 'reduce' })
  const calm = []
  for (const n of ['Titan', 'Phobos']) { if (!ONLY || ONLY.includes(n)) calm.push(await lockRun(pc, n, true)) }
  await cc.close()
  const ok3 = (a) => a.length === 3 && a.every((v) => v >= 0.4 && v <= 0.5)
  check(`U1 the moon's name dips to 0.45 +/- 0.05 three times in the lock (${u1.map((r) => `${r.name} ${r.nameDips.join('/') || 'no dip'}`).join('; ')})`, u1.length > 0 && u1.every((r) => ok3(r.nameDips)))
  check(`U1 the moon's marker dips to 0.45 +/- 0.05 three times in the lock, drawn, and only within the hold (${u1.map((r) => `${r.name} ${r.markerDips.join('/') || 'no dip'}`).join('; ')})`, u1.length > 0 && u1.every((r) => ok3(r.markerDips) && r.visInHold && r.dipsInHold))
  check(`U1 the marker is drawn at half size from the start and grows to full by arrival, never shrinking (${u1.map((r) => `${r.name} ${r.kStart?.toFixed(2)}..${r.kEnd?.toFixed(2)}`).join('; ')})`, u1.length > 0 && u1.every((r) => near(r.kStart, 0.5, 0.02) && near(r.kEnd, 1, 0.02) && r.kMono && r.kMax <= 1.0001))
  check(`U1 under prefers-reduced-motion: no pulse and no growth (${calm.map((r) => `${r.name} name min ${r.minName}, marker min ${r.minMarker}, size ${r.kStart}..${r.kEnd}`).join('; ')})`, calm.length > 0 && calm.every((r) => r.nameDips.length === 0 && r.markerDips.length === 0 && r.minMarker === 1 && (r.kMax === null || r.kMax === 1) && (r.kStart === null || r.kStart === 1)))
} catch (e) { check(`U1 ran: ${String(e).slice(0, 160)}`, false) }

// ---- U2: selecting moons ----
async function selectRun(p, touch, dist, label) {
  const rows = []
  let prev = null
  for (const name of ALL) {
    const row = { name, placed: false, hit: false, nearest: null, drag: null, nameHit: null }
    try {
      await p.keyboard.press('Escape'); await p.evaluate(() => window.M.reset()); await frames(p, 2) // the previous moon's info box closed, as a user would
      const q = await place(p, name)
      if (q) {
        row.placed = true
        const a = await around(p, name, dist); row.nearest = Math.round(a.nearestOther)
        if (!touch && prev) { // a drag that starts on the moon turns the view and selects nothing
          await p.keyboard.press('Escape'); const t0 = await title(p), p0 = await p.evaluate(() => JSON.stringify(window.M.pose()))
          await p.mouse.move(a.me[0], a.me[1]); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(a.me[0] + 7 * i, a.me[1] + 2 * i); await p.mouse.up(); await frames(p, 3)
          row.drag = { before: t0, after: await title(p), still: (await title(p)) !== name, turned: (await p.evaluate(() => JSON.stringify(window.M.pose()))) !== p0 }
          await place(p, name)
        }
        const a2 = await around(p, name, dist), x = a2.me[0] + dist * Math.cos(a2.ang), y = a2.me[1] + dist * Math.sin(a2.ang)
        if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y)
        await frames(p, 2); row.hit = (await title(p)) === name
        if (!touch) { // a click on the right end of the name's text box, further from the marker than its hit radius (the mouse first moved away: a hovered moon shows its highlight label in place of its name)
          await p.keyboard.press('Escape'); await p.mouse.move(W - 5, 5); await frames(p, 2)
          const nb = await nameBox(p, name), at = nb && [nb[2] - 3, (nb[1] + nb[3]) / 2]
          if (at && Math.hypot(at[0] - a2.me[0], at[1] - a2.me[1]) > 26) { await p.mouse.click(at[0], at[1]); await frames(p, 2); row.nameHit = (await title(p)) === name; row.nameAt = Math.round(Math.hypot(at[0] - a2.me[0], at[1] - a2.me[1])) }
        }
        prev = name
      }
    } catch (e) { row.err = String(e).slice(0, 100) }
    rows.push(row); console.log(label, JSON.stringify(row))
  }
  return rows
}
try {
  const mouse = await open(1145, 526), mrows = await selectRun(mouse.p, false, 12, 'mouse 1145x526')
  await mouse.ctx.close()
  const crowded = (r) => r.nearest != null && r.nearest < 14
  const bad = (rows, f) => rows.filter((r) => !crowded(r) && !f(r)).map((r) => r.name).join(', ') || 'none'
  check(`U2 at 1145x526 every moon with a visible marker is selected by a click 12 px from its centre (${mrows.filter((r) => r.placed).length} of ${ALL.length} placed; failing: ${bad(mrows, (r) => r.placed && r.hit)}; crowded within 14 px of another marker and exempt: ${mrows.filter(crowded).map((r) => r.name).join(', ') || 'none'})`, mrows.every((r) => r.placed) && mrows.filter((r) => !crowded(r)).every((r) => r.hit))
  const nh = mrows.filter((r) => r.nameHit !== null)
  check(`U2 a click on a moon's name text box selects it (${nh.length} names tested, failing: ${nh.filter((r) => !r.nameHit).map((r) => r.name).join(', ') || 'none'})`, nh.length >= 5 && nh.every((r) => r.nameHit))
  const dr = mrows.filter((r) => r.drag)
  check(`U2 a drag that starts on a moon turns the view and selects nothing (${dr.length} drags; failing: ${dr.filter((r) => !(r.drag.still && r.drag.turned)).map((r) => r.name).join(', ') || 'none'})`, dr.length >= 10 && dr.every((r) => r.drag.still && r.drag.turned))
  const touch = await open(390, 844, { hasTouch: true }), trows = await selectRun(touch.p, true, 20, 'touch 390 wide')
  await touch.ctx.close()
  check(`U2 at 390 px wide a tap 20 px from a moon's marker selects it (${trows.filter((r) => r.placed).length} of ${ALL.length} placed; failing: ${bad(trows, (r) => r.placed && r.hit)}; crowded and exempt: ${trows.filter(crowded).map((r) => r.name).join(', ') || 'none'})`, trows.every((r) => r.placed) && trows.filter((r) => !crowded(r)).every((r) => r.hit))
} catch (e) { check(`U2 ran: ${String(e).slice(0, 160)}`, false) }
check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close(); for (const sv of servers) await sv.close()
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
