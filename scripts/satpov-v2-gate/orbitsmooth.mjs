// SatPOV v2 A15b gate (Q4, Q5, Q6): orbit lines are smooth in the REAL page, from every way the camera can arrive. The real /satpov-v2 route, the real clock (and ?t= for three fixed dates), the page's own chips and Navigate here, real flights,
// real wheel zoom and real mouse drags, DPR 2. The vertices the view DRAWS are read (the own-pass line's last written vertices; the moon line's; the craft line's), projected with the page's own camera.
// FROZEN MEASURE (A15 moved it three times; it is fixed now): over the visible part plus one frame width of margin each side, merge vertices closer than 1 px into the last kept one and ignore segments under 1 px; a corner counts when the vertex is at least
// 0.3 px off the straight run between its neighbours; a reversal over 150 degrees is a cusp (reported apart); the limit is 1 degree where both neighbouring segments are 20 px or longer and 3 degrees below that. Both the plain and the filtered worst turn are printed.
// States: per planet, arrival from the system view, Back to solar system, another planet, a craft (Juno), 8 mouse drags, zoom 0.5x (the page's limit), 2x, 8x and 20x; Moon, Io, Europa, Ganymede, Callisto, Juno, MRO, JWST at three zooms; today at 1280 and 640 px,
// three fixed dates at 1280. Q6: the opacity along the planet lines is monotone outward from the planet with no step, and the planet's tail has the same 3D path length in every view.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/orbitsmooth.mjs --ctl <worktree at 3f0326a>
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const CTL = opt('--ctl'), ONLY = process.env.ONLY?.split(','), QUICK = !!process.env.QUICK
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2))
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/a15b/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4771), URL_CTL = CTL ? await serve(CTL, 4772) : null
const PLANETS = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
const OTHERS = [{ id: 'Moon', kind: 'moon' }, ...['Io', 'Europa', 'Ganymede', 'Callisto'].map((n) => ({ id: n, kind: 'galilean', name: n })), { id: 'Juno', kind: 'craft', slug: 'juno' }, { id: 'MRO', kind: 'craft', slug: 'mro' }, { id: 'JWST', kind: 'craft', slug: 'jwst' }]
const LIGHT_PLANETS = ['Mercury', 'Earth', 'Mars', 'Saturn', 'Neptune']
const DATES = ['2026-03-01T00:00:00Z', '2025-06-21T12:00:00Z', '2027-09-10T18:30:00Z']

// in the page: the drawn vertices of the object's line, projected, with the frozen measure
const MEASURE = async ([c]) => {
  const { project } = await import('/src/satpov2/camera.ts'), M = window.__sp2, W = M.view.world, sz = M.size, pose = M.pose(), AUK = 149597870.7, B = M.view.bodiesDev
  let P, A = null, obj, pl = null
  const fin = (v) => Number.isFinite(v[0])
  if (c.kind === 'planet') {
    pl = W.planets.find((q) => q.name === c.name); const k = AUK / pl.radiusKm, ln = B?.ownLine?.(c.name); obj = pl.pos
    if (ln?.last) { P = ln.last.p.map((v) => (fin(v) ? [pl.pos[0] + v[0] / k, pl.pos[1] + v[1] / k, pl.pos[2] + v[2] / k] : v)); A = ln.last.a } else P = pl.track.map((v) => [pl.pos[0] + v[0], pl.pos[1] + v[1], pl.pos[2] + v[2]])
  } else if (c.kind === 'moon' || c.kind === 'galilean') {
    const nm = c.kind === 'moon' ? 'Moon' : c.name, s = W.satellites.find((q) => q.name === nm), host = W.planets.find((q) => q.name === s.host), k = AUK / host.radiusKm, ln = B?.satLine?.(nm)
    obj = [host.pos[0] + s.offset[0], host.pos[1] + s.offset[1], host.pos[2] + s.offset[2]]
    if (ln?.last) P = ln.last.p.map((v) => (fin(v) ? [host.pos[0] + v[0] / k, host.pos[1] + v[1] / k, host.pos[2] + v[2] / k] : v)); else P = s.track.map((v) => [host.pos[0] + v[0], host.pos[1] + v[1], host.pos[2] + v[2]])
  } else {
    const cr = window.__craft.live.find((x) => x.e.slug === c.slug); obj = cr.pos
    P = window.__craft.lineDbg?.[c.slug] ?? window.__craft.pathOf(cr).map((q) => q.p)
  }
  const pr = P.map((v) => (fin(v) ? project(pose, v, sz.w, sz.h, M.view.fov) : null)), po = project(pose, obj, sz.w, sz.h, M.view.fov)
  const kept = []; let lastq = null
  for (let i = 0; i < P.length; i++) { const q = pr[i]; if (!q) { lastq = null; kept.push(null); continue } if (lastq && Math.hypot(q[0] - lastq[0], q[1] - lastq[1]) < 1) continue; kept.push({ i, q }); lastq = q }
  let worst = 0, plain = 0, cusps = 0; const fails = []
  for (let j = 1; j + 1 < kept.length; j++) {
    const a = kept[j - 1], b = kept[j], d = kept[j + 1]; if (!a || !b || !d) continue
    if (!(b.q[0] >= -sz.w && b.q[0] <= 2 * sz.w && b.q[1] >= -sz.h && b.q[1] <= 2 * sz.h)) continue
    const u = [b.q[0] - a.q[0], b.q[1] - a.q[1]], v = [d.q[0] - b.q[0], d.q[1] - b.q[1]], lu = Math.hypot(...u), lv = Math.hypot(...v)
    const t = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI), sag = Math.abs((b.q[0] - a.q[0]) * (d.q[1] - a.q[1]) - (b.q[1] - a.q[1]) * (d.q[0] - a.q[0])) / (Math.hypot(d.q[0] - a.q[0], d.q[1] - a.q[1]) || 1)
    if (t > 150) { cusps++; continue }
    plain = Math.max(plain, t)
    if (sag < 0.3) continue
    const lim = lu >= 20 && lv >= 20 ? 1 : 3; worst = Math.max(worst, t)
    if (t > lim) fails.push({ t: +t.toFixed(1), lim, x: Math.round(b.q[0]), y: Math.round(b.q[1]), lu: +lu.toFixed(1), lv: +lv.toFixed(1), sag: +sag.toFixed(2), fromPlanetPx: po ? Math.round(Math.hypot(b.q[0] - po[0], b.q[1] - po[1])) : null })
  }
  fails.sort((x, y) => y.t - x.t)
  let thru = null
  if (po) { thru = 1e9; for (let i = 0; i + 1 < P.length; i++) { const a = pr[i], b = pr[i + 1]; if (!a || !b) continue; const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((po[0] - a[0]) * dx + (po[1] - a[1]) * dy) / L2)) : 0; thru = Math.min(thru, Math.hypot(a[0] + dx * t - po[0], a[1] + dy * t - po[1])) } }
  let dev = null, fade = null, tail3 = null
  if (c.kind === 'planet' && po && pl) {
    const inF = (q) => q && q[0] >= 0 && q[0] <= sz.w && q[1] >= 0 && q[1] <= sz.h, inR = (q) => q && q[0] >= -sz.w && q[0] <= 2 * sz.w && q[1] >= -sz.h && q[1] <= 2 * sz.h
    let bi = -1, bd = 1e9; for (let i = 0; i < P.length; i++) { const q = pr[i]; if (!q) continue; const d = Math.hypot(q[0] - po[0], q[1] - po[1]); if (d < bd) { bd = d; bi = i } }
    const half = (dir) => { const out = []; for (let i = bi + dir; i >= 0 && i < P.length; i += dir) { const q = pr[i]; if (!q && !fin(P[i])) break; if (inF(q)) out.push(q) } return out }, L = half(-1), R = half(1)
    const fit = (Q) => { const mx = Q.reduce((s, q) => s + q[0], 0) / Q.length, my = Q.reduce((s, q) => s + q[1], 0) / Q.length; let sxx = 0, sxy = 0, syy = 0; for (const q of Q) { sxx += (q[0] - mx) ** 2; sxy += (q[0] - mx) * (q[1] - my); syy += (q[1] - my) ** 2 } const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); return { mx, my, nx: -Math.sin(th), ny: Math.cos(th) } }
    if (L.length >= 2 && R.length >= 2) { const dist = (f, Q) => Math.max(...Q.map((q) => Math.abs((q[0] - f.mx) * f.nx + (q[1] - f.my) * f.ny))); dev = Math.max(dist(fit(L), R), dist(fit(R), L)) } else dev = -1
    if (A) { let viol = 0, jump = 0; for (const dir of [-1, 1]) { let prev = A[bi]; for (let i = bi + dir; i >= 0 && i < A.length; i += dir) { if (!fin(P[i])) break; if (A[i] > prev + 1e-6) viol = Math.max(viol, A[i] - prev); if (inR(pr[i]) && inR(pr[i - dir]) && Math.hypot(pr[i][0] - pr[i - dir][0], pr[i][1] - pr[i - dir][1]) >= 6) jump = Math.max(jump, Math.abs(A[i] - A[i - dir])); prev = A[i] } } fade = { viol, jump } }
    const tl = B?.ownTail?.(c.name); tail3 = tl && tl.path3 !== undefined ? tl.path3 : null
  }
  return { worst, plain, cusps, fails: fails.slice(0, 3), nFail: fails.length, thru, dev, fade, tail3, dist: M.focus?.dist ?? M.state?.dist, nverts: P.length }
}
/** A18 (R4): rendered pixels around a flagged vertex (PIXEL=1): the frame with and without the object's own line (a planet's or moon's line object, or the whole craft canvas); within +-40 css px of (x, y) the difference is the stroke.
 *  Its centre line is binned along the principal axis (2 css px), the turn is the change of direction between consecutive 6 css px chords, the width is the stroke's thickness across the bins. n = 0: no stroke pixel there (outside the canvas, or hidden). */
const PIXO = ([c, x0, y0]) => {
  const M = window.__sp2, B = M.view.bodiesDev, cv = M.view.renderer.domElement, hide = { on: false }
  let tgt = null
  if (c.kind === 'planet') tgt = B?.ownLine?.(c.name)?.obj; else if (c.kind === 'moon' || c.kind === 'galilean') tgt = B?.satLine?.(c.kind === 'moon' ? 'Moon' : c.name)?.obj
  const overlay = c.kind === 'craft' ? document.querySelector('canvas.sp2-craft') : null
  if (tgt) { let v = tgt.visible; Object.defineProperty(tgt, 'visible', { configurable: true, get: () => (hide.on ? false : v), set: (q) => { v = q } }) }
  const grab = () => { M.draw(); if (overlay) overlay.style.visibility = hide.on ? 'hidden' : ''; const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0); if (overlay && overlay.width && !hide.on) { g.drawImage(overlay, 0, 0, cv.width, cv.height) } return g.getImageData(0, 0, cv.width, cv.height).data }
  const A = (hide.on = false, grab()); hide.on = true; const Bd = grab(); hide.on = false; if (overlay) overlay.style.visibility = ''
  const w = cv.width, r = w / M.size.w, R = 40 * r, xs = [], ys = []
  for (let y = Math.max(0, Math.floor(y0 * r - R)); y < Math.min(cv.height, y0 * r + R); y++) for (let x = Math.max(0, Math.floor(x0 * r - R)); x < Math.min(w, x0 * r + R); x++) { const i = y * w + x; if (Math.abs(A[4 * i] - Bd[4 * i]) + Math.abs(A[4 * i + 1] - Bd[4 * i + 1]) + Math.abs(A[4 * i + 2] - Bd[4 * i + 2]) > 3) { xs.push(x); ys.push(y) } }
  const X0 = Math.max(0, Math.floor(x0 * r - R)), Y0 = Math.max(0, Math.floor(y0 * r - R)), CW = Math.min(w, Math.floor(x0 * r + R)) - X0, CH = Math.min(cv.height, Math.floor(y0 * r + R)) - Y0; let diffPng = null
  if (CW > 0 && CH > 0) { const t = document.createElement('canvas'); t.width = CW; t.height = CH; const g = t.getContext('2d'), im = g.createImageData(CW, CH); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = (Y0 + y) * w + X0 + x, o = 4 * (y * CW + x), d = Math.abs(A[4 * i] - Bd[4 * i]) + Math.abs(A[4 * i + 1] - Bd[4 * i + 1]) + Math.abs(A[4 * i + 2] - Bd[4 * i + 2]) > 3; im.data[o] = d ? 255 : A[4 * i]; im.data[o + 1] = d ? 0 : A[4 * i + 1]; im.data[o + 2] = d ? 255 : A[4 * i + 2]; im.data[o + 3] = 255 } g.putImageData(im, 0, 0); diffPng = t.toDataURL('image/png') }
  const dbg = { diffPng, hook: !!tgt, overlay: !!overlay, ovPx: overlay ? overlay.width : 0, canvasW: cv.width, cssW: M.size.w, kind: c.kind }
  if (xs.length < 30) return { n: xs.length, bend: 0, width: 0, dbg }
  let mx = 0, my = 0; for (let i = 0; i < xs.length; i++) { mx += xs[i]; my += ys[i] } mx /= xs.length; my /= xs.length
  let sxx = 0, sxy = 0, syy = 0; for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th), bw = 2 * r, bins = new Map()
  for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my, u = dx * ux + dy * uy, q = -dx * uy + dy * ux, k = Math.floor(u / bw), b = bins.get(k) ?? { n: 0, v: 0, lo: 1e9, hi: -1e9 }; b.n++; b.v += q; b.lo = Math.min(b.lo, q); b.hi = Math.max(b.hi, q); bins.set(k, b) }
  const run = [...bins.keys()].sort((a, b) => a - b).map((k) => ({ u: (k + 0.5) * bw, v: bins.get(k).v / bins.get(k).n, wd: (bins.get(k).hi - bins.get(k).lo + 1) / r })), m = 3
  let bend = 0; for (let k = 0; k + 2 * m < run.length; k++) { const a1 = Math.atan2(run[k + m].v - run[k].v, run[k + m].u - run[k].u), a2 = Math.atan2(run[k + 2 * m].v - run[k + m].v, run[k + 2 * m].u - run[k + m].u); let d = a2 - a1; d = Math.atan2(Math.sin(d), Math.cos(d)); bend = Math.max(bend, Math.abs(d) * 180 / Math.PI) }
  const wds = run.map((q) => q.wd).sort((a, b) => a - b)
  return { n: xs.length, bend: +bend.toFixed(1), width: +(wds[wds.length >> 1] ?? 0).toFixed(1), bins: run.length, dbg }
}
const WHEEL = async ([dy]) => { const cv = document.querySelector('canvas'); cv.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 450)) }
async function idle(p) { await p.waitForFunction(() => !window.__sp2.flying, null, { timeout: 120000 }); await p.waitForTimeout(1000) }
async function landPlanet(p, name) { await p.click(`[data-chip="${name}"]`); await p.waitForTimeout(500); await p.locator('button', { hasText: 'Navigate here' }).first().click(); await p.waitForTimeout(400); await idle(p) }
async function landOther(p, c) {
  if (c.kind === 'moon') await p.evaluate(() => window.__sp2.focusOn('Moon'))
  else if (c.kind === 'galilean') { const f = await p.evaluate(() => window.__sp2.focus?.body); if (f !== 'Jupiter') { await p.evaluate(() => window.__sp2.focusOn('Jupiter')); await p.waitForTimeout(400); await idle(p) } if (!(await p.evaluate(() => !!document.querySelector('.sp2-moons.on, .sp2-moons[aria-pressed="true"]')))) await p.locator('.sp2-moons').click() }
  else { await p.evaluate((s) => window.__craft.select(s), c.slug); await p.locator('.sp2-ccard .sp2-cnav').click({ timeout: 15000 }) }
  await p.waitForTimeout(500); await idle(p)
}
const dist = (p) => p.evaluate(() => window.__sp2.focus?.dist ?? window.__sp2.state?.dist)
const zoomTo = async (p, want) => { const cur = await dist(p); await p.evaluate(WHEEL, [Math.log(want / cur) / 0.001]); await p.waitForTimeout(350) }
async function runSession(url, { w, t, full }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), out = []
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  console.log(`  session ${w}px ${t ?? 'now'} ${full ? 'full' : 'light'} ${new Date().toISOString().slice(11, 19)}`)
  await p.goto(`${url}/satpov-v2${t ? `?t=${t}` : ''}`); await p.waitForFunction(() => window.__sp2, null, { timeout: 90000 }); await p.waitForFunction(() => window.__craft?.live?.length >= 1, null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(2500)
  const rec = async (c, label, ratio) => {
    const r = await p.evaluate(MEASURE, [c]); let pix = null
    if (process.env.PIXEL && r.nFail > 0) { pix = await p.evaluate(PIXO, [c, r.fails[0].x, r.fails[0].y]); if (pix.dbg?.diffPng) { const { writeFileSync } = await import('node:fs'); pix.diff = `/tmp/a18/diff-${c.id}-${label.replace(/[^a-z0-9]+/gi, '_')}-${w}px-${t ? t.slice(0, 10) : 'today'}.png`; writeFileSync(pix.diff, Buffer.from(pix.dbg.diffPng.split(',')[1], 'base64')); delete pix.dbg.diffPng }
      pix.shot = `/tmp/a18/corner-${c.id}-${label.replace(/[^a-z0-9]+/gi, '_')}-${w}px-${t ? t.slice(0, 10) : 'today'}.png`; await p.screenshot({ path: pix.shot }); console.log(`    PIXEL ${c.id} ${label} ${w}px ${t ?? 'today'}: vertex turn ${r.fails[0].t} at ${r.fails[0].x},${r.fails[0].y}: ${JSON.stringify(pix)}`) }
    out.push({ id: `${c.id} ${label}`, base: c.id, kind: c.kind, ratio, pix, ...r })
  }
  const planets = (full ? PLANETS : LIGHT_PLANETS).filter((n) => !ONLY || ONLY.includes(n))
  for (const name of planets) {
    const c = { id: name, kind: 'planet', name }
    try {
      await landPlanet(p, name); const d0 = await dist(p); await rec(c, 'A system', 1)
      for (const z of [0.5, 2, 8, 20]) { await zoomTo(p, d0 * z); await rec(c, `zoom ${z}x`, z) } // 0.5x stops at the page's own zoom-in limit
      await zoomTo(p, d0)
      const box = await p.locator('canvas').first().boundingBox(); let k = 0
      for (const [dx, dy] of (full ? [[150, 0], [-150, 40], [0, 120], [300, 100], [-300, -100], [100, -150], [250, -60], [-80, 200]] : [[150, 0], [0, 120], [-300, -100], [250, -60], [-80, 200], [100, -150]])) { await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 100); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + 100 + dy, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(600); await rec(c, `drag ${++k}`, 1) }
      if (full) {
        await p.locator('button', { hasText: 'Back to solar system' }).first().click(); await idle(p); await landPlanet(p, name); await rec(c, 'B back', 1)
        await landPlanet(p, name === 'Jupiter' ? 'Mars' : 'Jupiter'); await landPlanet(p, name); await rec(c, 'C from planet', 1)
        if (await p.evaluate(() => !!window.__craft.live.find((x) => x.e.slug === 'juno'))) { await p.evaluate(() => window.__craft.select('juno')); await p.locator('.sp2-ccard .sp2-cnav').first().click(); await idle(p); await landPlanet(p, name); await rec(c, 'D from craft', 1) }
      }
    } catch (e) { out.push({ id: name, base: name, error: String(e).slice(0, 160) }) }
  }
  for (const c of OTHERS.filter((q) => (full || ['Moon', 'Ganymede', 'Juno', 'JWST'].includes(q.id)) && (!ONLY || ONLY.includes(q.id)))) {
    try {
      if (c.kind === 'craft' && !(await p.evaluate((s) => !!window.__craft.live.find((x) => x.e.slug === s), c.slug))) { out.push({ id: c.id, base: c.id, na: true }); continue } // not in the craft data on this date
      await landOther(p, c); const d0 = await dist(p); await rec(c, 'landed', 1)
      for (const z of [0.5, 2]) { await zoomTo(p, d0 * z); await rec(c, `zoom ${z}x`, z) }
    } catch (e) { out.push({ id: c.id, base: c.id, error: String(e).slice(0, 160) }) }
  }
  await ctx.close(); return out
}
const row = (r) => (r.error ? `${r.id} ERROR ${r.error}` : r.na ? `${r.id} n/a on this date` : `${r.id}: turn ${f2(r.worst)}° (plain ${f2(r.plain)}°${r.cusps ? `, ${r.cusps} cusps` : ''})${r.dev != null && /A system|zoom (0\.5|2)x/.test(r.id) ? ` halves ${r.dev < 0 ? 'n/a' : f2(r.dev) + 'px'}` : ''} thru ${f2(r.thru)}px${r.fade ? ` fade ${f2(r.fade.viol)}/${f2(r.fade.jump)}` : ''}${r.tail3 != null ? ` tail3D ${f2(r.tail3)}` : ''}${r.nFail ? ` FAILS ${r.nFail}: ${JSON.stringify(r.fails[0])}` : ''}`)
const sets = []
try {
  for (const w of QUICK ? [1280] : [1280, 640]) sets.push({ label: `today ${w}px`, o: await runSession(URL_CUR, { w, full: w === 1280 }) })
  if (!QUICK) for (const t of DATES) sets.push({ label: `${t.slice(0, 10)} 1280px`, o: await runSession(URL_CUR, { w: 1280, t, full: false }) })
  for (const s of sets) {
    console.log(`  ${s.label}:`); for (const r of s.o) console.log('    ' + row(r))
    const ok = s.o.filter((r) => !r.error && !r.na), errs = s.o.filter((r) => r.error)
    const bad = ok.filter((r) => r.nFail > 0).sort((a, b) => b.fails[0].t - a.fails[0].t)
    check(`Q4 ${s.label}: no corner over the limit (1 degree on segments of 20 px or more, 3 degrees below) in ${ok.length} states (${errs.length} errors, ${s.o.filter((r) => r.na).length} n/a); ${bad.length} states fail${bad[0] ? `, worst ${bad[0].id} ${bad[0].fails[0].t}° at ${bad[0].fails[0].fromPlanetPx} px from the planet` : ''}`, ok.length > 0 && !errs.length && !bad.length)
    const hv = ok.filter((r) => r.dev != null && /A system|zoom (0\.5|2)x/.test(r.id))
    check(`Q4 ${s.label}: the two halves of a planet's line are collinear within 2 px at landing, 0.5x and 2x (${hv.length} states, worst ${f2(Math.max(...hv.map((r) => (r.dev < 0 ? 0 : r.dev))))} px)`, hv.length > 0 && hv.every((r) => r.dev <= 2))
    check(`Q4 ${s.label}: every line passes through its object within 1 px (worst ${f2(Math.max(...ok.map((r) => r.thru ?? 0)))} px)`, ok.every((r) => r.thru != null && r.thru <= 1))
    const fd = ok.filter((r) => r.fade)
    check(`Q6 ${s.label}: planet-line opacity falls monotonically along the path outward with no step above 0.08 between vertices 6 px or more apart (largest rise ${fd.length ? f2(Math.max(...fd.map((r) => r.fade.viol))) : '-'}, largest step ${fd.length ? f2(Math.max(...fd.map((r) => r.fade.jump))) : '-'})`, fd.length > 0 && fd.every((r) => r.fade.viol < 1e-6 && r.fade.jump <= 0.08))
    const tl = ok.filter((r) => r.tail3 != null && r.tail3 > 0 && r.base === 'Mars' && !/zoom/.test(r.id))
    if (tl.length >= 4) { const mn = Math.min(...tl.map((r) => r.tail3)), mx = Math.max(...tl.map((r) => r.tail3)); check(`Q6 ${s.label}: the focused planet's tail has the same 3D path length in every view of Mars (${tl.length} views, shortest ${f2(mn)}, longest ${f2(mx)} radii; ratio ${f2(mx / mn)}, limit 1.5)`, mx / mn <= 1.5) }
  }
  if (URL_CTL) {
    const o = await runSession(URL_CTL, { w: 1280, full: true }).catch((e) => [{ id: 'control', error: String(e) }])
    console.log('  control 3f0326a (Mercury, Mars, Saturn), states over the limit:'); const m = o.filter((r) => !r.error && !r.na && ['Mercury', 'Mars', 'Saturn'].includes(r.base))
    for (const r of m.filter((q) => q.nFail)) console.log('    ' + row(r))
    for (const n of ['Mercury', 'Mars', 'Saturn']) { const f = m.filter((r) => r.base === n && r.nFail > 0).sort((a, b) => b.fails[0].t - a.fails[0].t); check(`CONTROL 3f0326a FAILS on ${n}: ${f.length} of ${m.filter((r) => r.base === n).length} states over the limit${f[0] ? `, worst ${f[0].id} ${f[0].fails[0].t}° (limit ${f[0].fails[0].lim}°) at ${f[0].fails[0].fromPlanetPx} px from the planet, segments ${f[0].fails[0].lu}/${f[0].fails[0].lv} px` : ''}`, f.length > 0) }
  } else check('CONTROL needs --ctl <worktree at 3f0326a>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const badN = results.filter((r) => !r.ok).length
console.log(badN ? `FAILED (${results.length - badN} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = badN ? 1 : 0
