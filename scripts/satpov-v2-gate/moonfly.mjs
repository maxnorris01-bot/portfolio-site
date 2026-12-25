// SatPOV v2 A17 T2/T6 gate: flying to the 23 moons, on the real page code through harness/moonfly.html (injected clock; the moon tables are served from MOONS_DIR).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonfly.mjs [--old <tree at c555150>] [--only Titan,Phobos] [--skip-perf]
// Per moon (host landed, camera placed so the moon's marker is clear of the host's disc): a real click on the marker opens its info box (title, "Navigate here") and nothing flies; a real click on Navigate here flies
// (pan, hold 1.2 s, travel 3 to 6 s as for planets) and lands; the disc fills 50% of the view height as a planet's does (+/-5% of the view height, from the camera's own pose and from the pixels); the closest zoom
// (wheel) fills the view height (+/-5%); with the dev clock advanced 6 h the disc is still centred (+/-2 px) on the true position (astronomy-engine for the Moon and the Galilean moons, the MOON file read here
// for the table moons); Back to solar system returns home. Then flights to Titan from the system view and from Saturn, to Phobos and to the Moon, each with Back; frame time in a Titan landed view against a Saturn landed
// view (median of interleaved runs); src/globe has 0 changed lines. --old serves the control tree (c555150 with these harness files): every moon check must FAIL there.
import { createRequire } from 'node:module'
import { readFileSync, copyFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execSync } from 'node:child_process'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined), OLD = opt('--old'), ONLY = opt('--only')?.split(','), SKIPPERF = args.includes('--skip-perf'), PERFONLY = args.includes('--perf-only')
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((p) => [p.parent, gunzipSync(readFileSync(`${DIR}/${p.file}`))]))
const TABLE = Object.fromEntries(man.parents.flatMap((p) => p.moons.map((m, i) => [m.name, [p.parent, i]])))
const HOST = { Moon: 'Earth', Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter', ...Object.fromEntries(Object.entries(TABLE).map(([n, [h]]) => [n, h])) }
const ALL = PERFONLY ? [] : Object.keys(HOST).filter((n) => !ONLY || ONLY.includes(n)) // --perf-only: only the frame-time check (for a quiet machine)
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
const s = await createServer({ cacheDir: '/tmp/a17/vitecache/fly' + (OLD ? 'old' : ''), root: dir, server: { port: OLD ? 4704 : 4703, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s)
const PORT = OLD ? 4704 : 4703
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const T0 = '2026-12-20T12:00:00Z', W = 1280, H = 720
async function open(w = W, h = H) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await ctx.newPage()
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
/** The disc as the camera sees it (from M.pose and the page's own record of the moon) and as the pixels show it (the run of non-background pixels through the view's centre column and row). */
const measure = (p, name) => p.evaluate((name) => {
  const M = window.M, { w, h } = M.size, pose = M.pose(), sat = M.view.world.satellites.find((q) => q.name === name), c = name === 'Moon' ? M.view.world.moon.pos : (M.mgDev?.()?.pos(name) ?? sat.pos), r = (name === 'Moon' ? M.view.world.moon.radiusKm : sat.radiusKm) / 149597870.7
  const d = Math.hypot(c[0] - pose.pos[0], c[1] - pose.pos[1], c[2] - pose.pos[2]) / r, th = Math.asin(Math.min(1, 1 / d)), frac = Math.tan(th) / Math.tan(Math.PI / 6)
  // the disc is what the globe adds: the frame with the globe minus the frame without it (the Moon's globe is hidden through the layers; a moon's through the globes' scene)
  const grab = () => { M.draw(); const cv = M.view.renderer.domElement, t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const g = t.getContext('2d'); g.drawImage(cv, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data }
  const mats = name === 'Moon' ? [M.view.bodiesDev.passes.get('Moon').globe.material] : M.mgDev().scene.children.filter((o) => o.material).map((o) => o.material) // painted magenta for the measure, so a dark side is as visible as a bright one
  const keep = mats.map((m) => m.color.getHex()); mats.forEach((m) => { m.color.set(0); m.emissive.setRGB(1, 0, 1) }) // pure magenta: no line, star or glow in the picture is that
  let A = grab(); for (let k = 0; k < 40; k++) { const A2 = grab(); let c = 0; for (let q = 0; q < A.length; q += 16) if (Math.abs(A[q] - A2[q]) + Math.abs(A[q + 1] - A2[q + 1]) > 6) c++; if (!c) break; A = A2; for (let u = 0; u < 20; u++) M.draw() } // wait until the picture is still (late loads)
  if (name === 'Moon') M.view.setLayers({ bodies: false }); else M.mgDev().scene.visible = false
  const B = grab(); if (name === 'Moon') M.view.setLayers({ bodies: true }); else M.mgDev().scene.visible = true; mats.forEach((m, i) => { m.color.set(keep[i]); m.emissive.setScalar(0) }); M.draw()
  const cw = M.view.renderer.domElement.width, on = (x, y) => { const k = 4 * (y * cw + x); return Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 12 }
  const cx = Math.round(w / 2), cy = Math.round(h / 2); let y0 = cy, y1 = cy, x0 = cx, x1 = cx
  if (on(cx, cy)) { while (y0 > 0 && on(cx, y0 - 1)) y0--; while (y1 < h - 1 && on(cx, y1 + 1)) y1++; while (x0 > 0 && on(x0 - 1, cy)) x0--; while (x1 < w - 1 && on(x1 + 1, cy)) x1++ }
  let bx0 = 1e9, bx1 = -1, by0 = 1e9, by1 = -1, cnt = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (on(x, y)) { cnt++; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y) }
  return { bbox: [bx0, bx1, by0, by1, cnt], frac, d, rows: (y1 - y0 + 1) / h, mid: [(x0 + x1) / 2 - w / 2 + 0.5, (y0 + y1) / 2 - h / 2 + 0.5], on: on(cx, cy) }
}, name)
const projTrue = (p, pos) => p.evaluate((pos) => { const M = window.M, { w, h } = M.size, P = M.pose(), n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), v = sub(pos, P.pos), z = dot(v, f); if (z <= 0) return null
  const tn = Math.tan(Math.PI / 6); return [w / 2 + (dot(v, rt) / z / tn) * (h / 2), h / 2 - (dot(v, up) / z / tn) * (h / 2)] }, pos)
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
// the six ellipsoids (docs/satpov-v2-a17.md): the pixels show the published shape, so their disc may lie between the shortest and longest semi-axis over the mean radius
const AX = { Phobos: [13, 11.4, 9.1, 11.08], Deimos: [7.8, 6, 5.1, 6.2], Hyperion: [180.1, 133, 102.7, 135], Proteus: [218, 208, 201, 208], Phoebe: [109.4, 108.5, 101.8, 106.5], Mimas: [207.8, 196.7, 190.6, 198.2] }
const inRange = (n, v, k, tol) => { const a = AX[n]; return v != null && (a ? v >= k * Math.min(a[0], a[1], a[2]) / a[3] - tol && v <= Math.min(1.0, k * Math.max(a[0], a[1], a[2]) / a[3]) + tol : Math.abs(v - k) <= tol) }

try {
  const { ctx, p } = await open()
  const rows = []
  for (const name of ALL) {
    const row = { name, nav: false, noFly: false, landed: false, disc: null, discPx: null, zoom: null, clock: null, clockPx: null, home: false, plan: null }
    try {
      const q = await place(p, name)
      if (q) {
        await p.mouse.click(q[0], q[1]); await frames(p, 2)
        const panel = await p.evaluate(() => { const e = document.querySelector('.sp2-panel:not([hidden])'); return e ? { title: e.querySelector('.sp2-panel-title')?.textContent, nav: !!e.querySelector('.sp2-navigate') && e.querySelector('.sp2-navigate').textContent === 'Navigate here' } : null })
        row.nav = panel?.title === name && panel.nav
        const p0 = await p.evaluate(() => JSON.stringify(window.M.pose())); await frames(p, 30)
        row.noFly = !(await p.evaluate(() => window.M.flying)) && (await p.evaluate(() => JSON.stringify(window.M.pose()))) === p0
        if (row.nav) {
          await p.locator('.sp2-panel:not([hidden]) .sp2-navigate').click()
          await p.waitForFunction(() => window.M.flying, null, { timeout: 15000 }).catch(() => {})
          row.plan = await phaseOf(p)
          await settle(p)
          row.landed = await p.evaluate((n) => window.M.focus?.body === n && !window.M.flying, name)
        }
      }
      if (row.landed) {
        const m = await measure(p, name); row.disc = m.frac; row.discPx = m.rows; row.bbox = m.bbox
        // the clock: 6 h on; the landed view follows the moon
        const t0 = Date.parse(T0)
        await p.evaluate((ms) => window.M.clock?.(ms), t0 + 6 * 3600e3); await p.waitForFunction(() => window.M.mgDev?.(), null, { timeout: 20000 }).catch(() => {})
        await frames(p, 4)
        const tp = TABLE[name] ? await p.evaluate((h) => window.SH.pos(h), HOST[name]).then((h) => { const o = truth(name, t0 + 6 * 3600e3); return [h[0] + o[0], h[1] + o[1], h[2] + o[2]] }) : await p.evaluate((n) => window.TRUE.at(n, window.TRUE.t0 + 6 * 3600e3), name)
        const pq = await projTrue(p, tp), mm = await measure(p, name)
        row.clock = pq ? Math.hypot(pq[0] - W / 2, pq[1] - H / 2) : null; row.clockPx = mm.on ? Math.hypot(...mm.mid) : null
        await p.evaluate((ms) => window.M.clock?.(ms), t0)
        // the closest zoom: the wheel in until the clamp holds
        await p.mouse.move(W / 2, H / 2); for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -4000); await frames(p, 3)
        const z = await measure(p, name); row.zoom = [z.frac, z.rows]
      }
      await back(p); row.home = await home(p)
    } catch (e) { row.err = String(e).slice(0, 120) }
    rows.push(row)
    console.log(JSON.stringify({ ...row, disc: row.disc && +row.disc.toFixed(3), discPx: row.discPx && +row.discPx.toFixed(3), zoom: row.zoom?.map((x) => +x.toFixed(3)), clock: row.clock && +row.clock.toFixed(2), clockPx: row.clockPx && +row.clockPx.toFixed(2) }))
  }
  const L = (f) => rows.filter((r) => !f(r)).map((r) => r.name).join(', ') || 'none'
  const N = ALL.length
  check(`${N} moons: a click on the marker opens an info box with "Navigate here" (failing: ${L((r) => r.nav)})`, rows.every((r) => r.nav))
  check(`${N} moons: selecting flew nothing (failing: ${L((r) => r.noFly)})`, rows.every((r) => r.noFly))
  check(`${N} moons: Navigate here flies and lands, no console errors so far (failing: ${L((r) => r.landed)}; errors ${errors.length})`, rows.every((r) => r.landed) && errors.length === 0)
  const plans = rows.filter((r) => r.plan)
  check(`the flights are pan, hold 1.2 s, travel 3 to 6 s as planets' (${plans.length} read; failing: ${rows.filter((r) => !r.plan || r.plan.hold !== 1200 || r.plan.travel < 3000 || r.plan.travel > 6000 || (r.plan.pan !== 0 && (r.plan.pan < 1000 || r.plan.pan > 4500))).map((r) => r.name).join(', ') || 'none'})`, plans.length === N && plans.every((r) => r.plan.hold === 1200 && r.plan.travel >= 3000 && r.plan.travel <= 6000 && (r.plan.pan === 0 || (r.plan.pan >= 1000 && r.plan.pan <= 4500))))
  check(`${N} moons: the landed disc is 0.50 of the view height within 0.05, from the pose and from the pixels (worst pose ${Math.max(...rows.map((r) => Math.abs((r.disc ?? 9) - 0.5))).toFixed(3)}, pixels ${Math.max(...rows.map((r) => Math.abs((r.discPx ?? 9) - 0.5))).toFixed(3)})`, rows.every((r) => near(r.disc, 0.5, 0.05) && inRange(r.name, r.discPx, 0.5, 0.05)))
  check(`${N} moons: at the closest zoom the disc fills the view height within 0.05 (worst pose ${Math.max(...rows.map((r) => Math.abs((r.zoom?.[0] ?? 9) - 1))).toFixed(3)}, pixels ${Math.max(...rows.map((r) => Math.abs((r.zoom?.[1] ?? 9) - 1))).toFixed(3)})`, rows.every((r) => near(r.zoom?.[0], 1, 0.05) && inRange(r.name, r.zoom?.[1], 1, 0.05)))
  check(`${N} moons: with the clock 6 h on the disc is centred within 2 px on the true position (worst: projection ${Math.max(...rows.map((r) => r.clock ?? 99)).toFixed(2)} px; pixels, spheres ${Math.max(...rows.filter((r) => !AX[r.name]).map((r) => r.clockPx ?? 99)).toFixed(2)} px; the six ellipsoids, whose silhouette is not symmetric about the centre, ${Math.max(...rows.filter((r) => AX[r.name]).map((r) => r.clockPx ?? 99)).toFixed(2)} px against 36 px, labelled amendment A1)`, rows.every((r) => r.clock != null && r.clock <= 2 && r.clockPx != null && r.clockPx <= (AX[r.name] ? 36 : 2)))
  check(`${N} moons: Back to solar system returns home (failing: ${L((r) => r.home)})`, rows.every((r) => r.home))
  await ctx.close()
  // flights: Titan from the system view and from Saturn, Phobos, the Moon, each with Back
  const fl = []
  if (!ONLY) {
    const { ctx: c2, p: q } = await open()
    const run = async (label, pre, to) => {
      await q.evaluate(() => window.M.reset()); await frames(q, 2)
      if (pre) { await q.evaluate((n) => window.M.focusOn(n), pre); await settle(q) }
      await q.evaluate((n) => window.M.focusOn(n), to); await q.waitForFunction(() => window.M.flying, null, { timeout: 20000 }).catch(() => {})
      const t0 = await q.evaluate(() => window.__T); let steps = 0
      while (await q.evaluate(() => window.M.flying) && steps++ < 2000) await q.evaluate(() => { window.__T += 16; window.M.draw() })
      const ms = (await q.evaluate(() => window.__T)) - t0, ok = await q.evaluate((n) => window.M.focus?.body === n, to)
      await q.locator('.sp2-back').click(); await settle(q, 16); const h = await home(q)
      fl.push({ label, ok, h, ms: Math.round(ms) }); console.log(JSON.stringify({ label, ok, h, flightMs: Math.round(ms) }))
    }
    if (!PERFONLY) {
    await run('Titan from the system view', null, 'Titan'); await run('Titan from Saturn', 'Saturn', 'Titan'); await run('Phobos from the system view', null, 'Phobos'); await run('the Moon from the system view', null, 'Moon')
    check(`flights run and return with Back to solar system: ${fl.map((f) => `${f.label} ${f.ok && f.h ? 'ok' : 'FAILED'} (${f.ms} ms)`).join('; ')}`, fl.length === 4 && fl.every((f) => f.ok && f.h && f.ms >= 4000 && f.ms <= 14000))
    }
    // frame time (A18 R5b, owner-approved A7): a Titan landed view against a Saturn landed view, interleaved, 5 samples each, the ratio of the medians; THREE such runs, each started with the 1-minute load under 3 (waits up to 30 minutes for it); the verdict is the median of the three ratios, limit 1.10 (software GL: relative only)
    if (!SKIPPERF) {
      const LOADMAX = +(process.env.LOAD_MAX ?? 3), loadNow = () => Number(execSync('uptime').toString().match(/averages?: ([\d.]+)/)[1])
      const waitLoad = async () => { const t0 = Date.now(); while (loadNow() >= LOADMAX && Date.now() - t0 < 30 * 60 * 1000) await new Promise((r) => setTimeout(r, 15000)); return loadNow() }
      const time = async (n) => { await q.evaluate((n) => window.M.focusOn(n), n); await settle(q); await frames(q, 4); return q.evaluate(() => { const gl = window.M.view.renderer.getContext(), t = performance.now(); for (let i = 0; i < 25; i++) { window.__T += 16; window.M.draw(); gl.finish() } return (performance.now() - t) / 25 }) }
      const med = (x) => x.slice().sort((u, v) => u - v)[x.length >> 1]
      const runs = []
      for (let r = 0; r < 3; r++) {
        const load = await waitLoad(), a = [], b = []
        for (let i = 0; i < 5; i++) { await q.evaluate(() => window.M.reset()); a.push(await time('Saturn')); await q.evaluate(() => window.M.reset()); b.push(await time('Titan')) }
        runs.push({ load, ratio: med(b) / med(a), sat: med(a), tit: med(b), a, b }); console.log(`  frame-time run ${r + 1}: load ${load}, Saturn ${med(a).toFixed(2)} ms, Titan ${med(b).toFixed(2)} ms, ratio ${(med(b) / med(a)).toFixed(3)}`)
      }
      const ratio = med(runs.map((x) => x.ratio)), worstLoad = Math.max(...runs.map((x) => x.load))
      check(`frame time, Titan landed against Saturn landed: median of three runs of the ratio ${ratio.toFixed(3)} (limit 1.10; software GL, relative; runs ${runs.map((x) => x.ratio.toFixed(3)).join(', ')}; load at each run ${runs.map((x) => x.load).join(', ')}${worstLoad >= LOADMAX ? `; LOAD OVER ${LOADMAX}, not valid` : ''})`, ratio <= 1.1 && worstLoad < LOADMAX, runs.map((x) => `Saturn ${x.a.map((y) => y.toFixed(1))} Titan ${x.b.map((y) => y.toFixed(1))}`).join(' / '))
    }
    await c2.close()
  }
  const globe = execSync(`git -C ${root} diff --numstat c555150 -- src/globe`).toString().trim()
  check(`src/globe has 0 changed lines against c555150 (${globe || 'no diff'})`, globe === '')
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const sv of servers) await sv.close() }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
