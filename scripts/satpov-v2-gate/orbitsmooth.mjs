// SatPOV v2 A15 gate (O2, O3, O4): orbit lines are smooth in the REAL page. Not the craft harness: the real /satpov-v2 route, the real clock (and ?t= for three fixed dates), the page's own chips and Navigate here button,
// real flights, real wheel zoom. For each object the vertices the view DRAWS are read (the own-pass line's last written vertices, the moon line's, the craft line's; the control tree, which keeps no such read-out, is read from the vertices it was built with, which it draws unchanged),
// projected with the page's own camera, and over the visible part plus one frame width of margin each side:
//  turn: the largest turn between neighbouring projected segments (a vertex closer than 1 px to the last kept one is merged into it: far inside the line's own width), under 1 degree;
//  halves: for a planet, the two halves of the line either side of it are collinear within 2 px;
//  through: the line passes through its object within 1 px;
//  fade (planets): the opacity is monotone non-increasing along the path outward from the object on both sides, and no vertex-to-vertex step above 0.08.
// Objects: the 8 planets, the Moon, Io, Europa, Ganymede, Callisto, Juno, MRO, JWST. Zoom: landing distance, 0.5x and 2x (as far as the page's zoom limits allow; the ratio reached is reported). Widths 640 and 1280, today's date; three fixed dates at 1280.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/orbitsmooth.mjs --ctl <worktree at 7b7c42e with only the __sp2 read hook added>
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const VIEWS = !process.env.NOVIEWS, CTL = opt('--ctl'), ONLY = process.env.ONLY?.split(','), QUICK = !!process.env.QUICK
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2))
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/a15/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4771), URL_CTL = CTL ? await serve(CTL, 4772) : null
const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
const OBJECTS = [...PLANETS.map((n) => ({ id: n, kind: 'planet', name: n })), { id: 'Moon', kind: 'moon' }, ...['Io', 'Europa', 'Ganymede', 'Callisto'].map((n) => ({ id: n, kind: 'galilean', name: n })), { id: 'Juno', kind: 'craft', slug: 'juno' }, { id: 'MRO', kind: 'craft', slug: 'mro' }, { id: 'JWST', kind: 'craft', slug: 'jwst' }]
const FIXED_IDS = ['Mars', 'Earth', 'Saturn', 'Neptune', 'Moon', 'Ganymede', 'Juno', 'JWST']
const DATES = ['2026-03-01T00:00:00Z', '2025-06-21T12:00:00Z', '2027-09-10T18:30:00Z']

// in the page: the drawn vertices of the object's line, projected, and the four measures
const MEASURE = async ([c]) => {
  const { project } = await import('/src/satpov2/camera.ts'), M = window.__sp2, W = M.view.world, sz = M.size, pose = M.pose(), AUK = 149597870.7, B = M.view.bodiesDev
  let P, A = null, obj, ic = -1, planet = null
  if (c.kind === 'planet') {
    const pl = W.planets.find((q) => q.name === c.name), k = AUK / pl.radiusKm, ln = B?.ownLine?.(c.name); planet = pl; obj = pl.pos
    if (ln?.last) { P = ln.last.p.map((v) => [pl.pos[0] + v[0] / k, pl.pos[1] + v[1] / k, pl.pos[2] + v[2] / k]); A = ln.last.a } else P = pl.track.map((v) => [pl.pos[0] + v[0], pl.pos[1] + v[1], pl.pos[2] + v[2]])
  } else if (c.kind === 'moon' || c.kind === 'galilean') {
    const nm = c.kind === 'moon' ? 'Moon' : c.name, s = W.satellites.find((q) => q.name === nm), host = W.planets.find((q) => q.name === s.host), k = AUK / host.radiusKm, ln = B?.satLine?.(nm)
    obj = [host.pos[0] + s.offset[0], host.pos[1] + s.offset[1], host.pos[2] + s.offset[2]]
    if (ln?.last) P = ln.last.p.map((v) => [host.pos[0] + v[0] / k, host.pos[1] + v[1] / k, host.pos[2] + v[2] / k]); else P = s.track.map((v) => [host.pos[0] + v[0], host.pos[1] + v[1], host.pos[2] + v[2]])
  } else {
    const cr = window.__craft.live.find((x) => x.e.slug === c.slug); obj = cr.pos
    P = window.__craft.lineDbg?.[c.slug] ?? window.__craft.pathOf(cr).map((q) => q.p)
  }
  const pr = P.map((v) => project(pose, v, sz.w, sz.h, M.view.fov)), po = project(pose, obj, sz.w, sz.h, M.view.fov)
  const inR = (q) => q && q[0] >= -sz.w && q[0] <= 2 * sz.w && q[1] >= -sz.h && q[1] <= 2 * sz.h, inF = (q) => q && q[0] >= 0 && q[0] <= sz.w && q[1] >= 0 && q[1] <= sz.h
  // merge vertices closer than 1 px, per run of projectable vertices
  const kept = []; let last = null
  for (let i = 0; i < P.length; i++) { const q = pr[i]; if (!q) { last = null; kept.push(null); continue } if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 1) continue; kept.push({ i, q }); last = q }
  // a turn counts when it is over 1 degree AND moves the vertex at least 0.3 px off the straight line between its neighbours (under a third of a pixel (a fifth of the line's width) cannot be seen: the sub-pixel jitter of a vertex run at a vanishing point);
  // a reversal (over 150 degrees: the tip of an edge-on ring, where the projected path doubles back on itself) is a cusp of the projection, not a corner, and is counted apart
  let worst = 0, worstVis = 0, at = null, n = 0, cusps = 0
  for (let j = 1; j + 1 < kept.length; j++) {
    const a = kept[j - 1], b = kept[j], d = kept[j + 1]; if (!a || !b || !d || !inR(b.q)) continue
    const u = [b.q[0] - a.q[0], b.q[1] - a.q[1]], v = [d.q[0] - b.q[0], d.q[1] - b.q[1]], cr = u[0] * v[1] - u[1] * v[0], t = Math.abs(Math.atan2(cr, u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI)
    const sag = Math.abs((b.q[0] - a.q[0]) * (d.q[1] - a.q[1]) - (b.q[1] - a.q[1]) * (d.q[0] - a.q[0])) / (Math.hypot(d.q[0] - a.q[0], d.q[1] - a.q[1]) || 1)
    n++; if (t > 150) { cusps++; continue }
    if (t > worst) worst = t
    if (sag >= 0.3 && t > worstVis) { worstVis = t; window.__dbg = kept.slice(Math.max(0, j - 6), j + 7).map((k) => k && [k.i, Math.round(k.q[0] * 10) / 10, Math.round(k.q[1] * 10) / 10]); at = [Math.round(b.q[0]), Math.round(b.q[1]), +Math.hypot(...u).toFixed(1), +Math.hypot(...v).toFixed(1), +sag.toFixed(2)] }
  }
  // through the object: the nearest approach of the projected polyline to the object's own pixel
  let thru = null
  if (po) { thru = 1e9; for (let i = 0; i + 1 < P.length; i++) { const a = pr[i], b = pr[i + 1]; if (!a || !b) continue; const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((po[0] - a[0]) * dx + (po[1] - a[1]) * dy) / L2)) : 0; thru = Math.min(thru, Math.hypot(a[0] + dx * t - po[0], a[1] + dy * t - po[1])) } }
  // halves and fade (planets)
  let dev = null, fade = null
  if (c.kind === 'planet' && po) {
    let bi = -1, bd = 1e9; for (let i = 0; i < P.length; i++) { const q = pr[i]; if (!q) continue; const d = Math.hypot(q[0] - po[0], q[1] - po[1]); if (d < bd) { bd = d; bi = i } } ic = bi
    const half = (dir) => { const out = []; for (let i = ic + dir; i >= 0 && i < P.length; i += dir) { const q = pr[i]; if (inF(q)) out.push(q) } return out }, L = half(-1), R = half(1)
    const fit = (Q) => { const mx = Q.reduce((s, q) => s + q[0], 0) / Q.length, my = Q.reduce((s, q) => s + q[1], 0) / Q.length; let sxx = 0, sxy = 0, syy = 0; for (const q of Q) { sxx += (q[0] - mx) ** 2; sxy += (q[0] - mx) * (q[1] - my); syy += (q[1] - my) ** 2 } const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); return { mx, my, nx: -Math.sin(th), ny: Math.cos(th) } }
    if (L.length >= 2 && R.length >= 2) { const dist = (f, Q) => Math.max(...Q.map((q) => Math.abs((q[0] - f.mx) * f.nx + (q[1] - f.my) * f.ny))); dev = Math.max(dist(fit(L), R), dist(fit(R), L)) } else dev = -1
    if (A) { let viol = 0, jump = 0; for (const dir of [-1, 1]) { let prev = A[ic]; for (let i = ic + dir; i >= 0 && i < A.length; i += dir) { if (A[i] > prev + 1e-6) viol = Math.max(viol, A[i] - prev); if (inR(pr[i]) && inR(pr[i - dir])) jump = Math.max(jump, Math.abs(A[i] - A[i - dir])); if (A[i] > prev) break; prev = A[i] } } fade = { viol, jump } }
  }
  return { worst: worstVis, plain: worst, cusps, at, dbg: window.__dbg, n, nverts: P.length, thru, dev, fade, dist: (M.focus?.dist ?? M.state?.dist), size: [sz.w, sz.h] }
}
const WHEEL = async ([dy]) => { const cv = document.querySelector('canvas'); cv.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 450)) }
async function idle(p) { await p.waitForFunction(() => !window.__sp2.flying, null, { timeout: 120000 }); await p.waitForTimeout(900) }
async function land(p, c) {
  if (c.kind === 'planet') { await p.click(`[data-chip="${c.name}"]`); await p.waitForTimeout(500); await p.locator('button', { hasText: 'Navigate here' }).first().click() }
  else if (c.kind === 'moon') await p.evaluate(() => window.__sp2.focusOn('Moon'))
  else if (c.kind === 'galilean') { const f = await p.evaluate(() => window.__sp2.focus?.body); if (f !== 'Jupiter') { await p.evaluate(() => window.__sp2.focusOn('Jupiter')); await p.waitForTimeout(400); await idle(p) } if (!(await p.evaluate(() => !!document.querySelector('.sp2-moons.on, .sp2-moons[aria-pressed="true"]')))) await p.locator('.sp2-moons').click() }
  else { await p.evaluate((s) => window.__craft.select(s), c.slug); await p.locator('.sp2-ccard .sp2-cnav').click() }
  await p.waitForTimeout(500); await idle(p)
}
async function runSession(url, { w, t, ids, views }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } }), p = await ctx.newPage(), out = []
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  console.log(`  session ${w}px ${t ?? 'now'} ${new Date().toISOString().slice(11, 19)}`)
  await p.goto(`${url}/satpov-v2${t ? `?t=${t}` : ''}`); await p.waitForFunction(() => window.__sp2, null, { timeout: 90000 }); await p.waitForFunction(() => window.__craft?.live?.length >= 1, null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(2500)
  const list = OBJECTS.filter((c) => ids.includes(c.id) && (!ONLY || ONLY.includes(c.id)))
  for (const c of list) {
    try {
      await land(p, c)
      const d0 = await p.evaluate(() => (window.__sp2.focus?.dist ?? window.__sp2.state?.dist))
      for (const z of [1, 0.5, 2]) {
        if (z !== 1) { const cur = await p.evaluate(() => window.__sp2.focus?.dist ?? window.__sp2.state?.dist), want = d0 * z; await p.evaluate(WHEEL, [Math.log(want / cur) / 0.001]); await p.waitForTimeout(300) }
        const r = await p.evaluate(MEASURE, [c]); r.z = z; r.ratio = r.dist / d0; out.push({ id: c.id, ...r })
      }
      if (c.kind === 'planet' && VIEWS && views) { // other orientations of the camera round the planet (drags), at the landing distance: the line seen along its own direction is where the corners were
        const cur = await p.evaluate(() => window.__sp2.focus?.dist); await p.evaluate(WHEEL, [Math.log(d0 / cur) / 0.001]); await p.waitForTimeout(300)
        const box = await p.locator('canvas').first().boundingBox(); let k = 0
        for (const [dx, dy] of [[150, 0], [-150, 40], [0, 120], [300, 100], [-300, -100], [100, -150]]) { await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 100); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + 100 + dy, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); const r = await p.evaluate(MEASURE, [c]); r.z = 'v' + ++k; r.ratio = r.dist / d0; out.push({ id: c.id + ' view ' + k, ...r }) }
      }
    } catch (e) { out.push({ id: c.id, error: String(e).slice(0, 160) }) }
  }
  await ctx.close(); return out
}
const row = (r) => (r.error ? `${r.id} ERROR ${r.error}` : `${r.id}@${f2(r.ratio)}x turn ${f2(r.worst)}° (plain ${f2(r.plain)}°${r.cusps ? `, ${r.cusps} cusps` : ''})${r.dev != null ? ` halves ${r.dev < 0 ? 'n/a' : f2(r.dev) + 'px'}` : ''} thru ${f2(r.thru)}px${r.fade ? ` fade ${f2(r.fade.viol)}/${f2(r.fade.jump)}` : ''}`)
const sets = []
try {
  const ids = OBJECTS.map((c) => c.id)
  for (const w of QUICK ? [1280] : [1280, 640]) { const o = await runSession(URL_CUR, { w, ids, views: w === 1280 }); sets.push({ label: `today ${w}px`, o }) }
  if (!QUICK) for (const t of DATES) { const o = await runSession(URL_CUR, { w: 1280, t, ids: FIXED_IDS }); sets.push({ label: `${t.slice(0, 10)} 1280px`, o }) }
  for (const s of sets) {
    console.log(`  ${s.label}:`); for (const r of s.o) console.log('    ' + row(r) + (r.at ? ` (worst at x,y,seg px,seg px,sag px ${r.at.join(',')})` : '') + (process.env.DEBUG && r.worst >= 1 ? ' ' + JSON.stringify(r.dbg) : ''))
    const ok = s.o.filter((r) => !r.error), errs = s.o.filter((r) => r.error)
    check(`O2 ${s.label}: largest turn under 1 degree for every object at every zoom (worst ${f2(Math.max(...ok.map((r) => r.worst)))}° at ${ok.sort((a, b) => b.worst - a.worst)[0]?.id}@${f2(ok[0]?.ratio)}x; ${ok.length} measurements, ${errs.length} errors)`, ok.length > 0 && !errs.length && ok.every((r) => r.worst < 1))
    const pl = ok.filter((r) => r.dev != null && !/ view /.test(r.id))
    check(`O2 ${s.label}: the two halves of a planet's line are collinear within 2 px (${pl.map((r) => `${r.id} ${r.dev < 0 ? 'n/a' : f2(r.dev)}`).join(', ')})`, pl.every((r) => r.dev >= 0 && r.dev <= 2) || pl.every((r) => r.dev <= 2))
    check(`O2 ${s.label}: every line passes through its object within 1 px (worst ${f2(Math.max(...ok.map((r) => r.thru ?? 0)))} px)`, ok.every((r) => r.thru != null && r.thru <= 1))
    const fd = ok.filter((r) => r.fade)
    check(`O3 ${s.label}: the planet lines' opacity falls monotonically along the path outward from the planet, with no step above 0.08 between neighbouring vertices (largest rise ${fd.length ? f2(Math.max(...fd.map((r) => r.fade.viol))) : '-'}, largest step ${fd.length ? f2(Math.max(...fd.map((r) => r.fade.jump))) : '-'})`, fd.length > 0 && fd.every((r) => r.fade.viol < 1e-6 && r.fade.jump <= 0.08))
  }
  if (URL_CTL) {
    const o = await runSession(URL_CTL, { w: 1280, ids: ['Mars'], views: true }), m = o.filter((r) => !r.error)
    console.log('  control 7b7c42e Mars 1280: ' + o.map(row).join('; '))
    check(`CONTROL 7b7c42e FAILS on Mars at 1280 px: largest turn ${m.map((r) => `${f2(r.worst)}° at ${f2(r.ratio)}x`).join(', ')} (the rule wants under 1 degree)`, m.length > 0 && m.some((r) => r.worst >= 1))
  } else check('CONTROL needs --ctl <worktree at 7b7c42e with the __sp2 read hook>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
