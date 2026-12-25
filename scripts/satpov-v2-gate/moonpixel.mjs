// SatPOV v2 A17f gate: the moon's orbit line and tail as RENDERED (pixels), on the real /satpov-v2 route (the owner's flow: the Mars chip, Navigate here, then Deimos), moon tables served from MOONS_DIR. At each camera state the frame is
// drawn with and without the moon's line and again with and without its tail; the differences are the line's and the tail's own pixels (stars, the globe and other lines cancel). Checks: no bend over 10 degrees; the tail's vertex opacity at its free end at most 5% of its peak and no step over 15% of the peak between neighbouring vertices (the rendered brightness profile along the centre line is reported too, but its per-bin maxima include the feather and the blend, so it is not the verdict). The verdict is the TAIL's own pixels (its pieces cannot cross themselves; the line's two limbs cross each other and would be merged by the fit, so the line is reported, not judged). Each connected piece (at least 120 px) is binned along its principal
// axis (4 css px bins), the brightness (the largest difference at the piece's pixels, per bin) gives the free end against the peak and the largest step along it, and the turn is the change of direction between consecutive 20 css px chords of its centre line. A state is bent when a piece turns more than 10 degrees over runs of 20 px or more. States: azimuth about the moon in 10 degree
// steps over the full circle, elevation -60 to +60 in 10 degree steps (setState on a freed camera, then focusAt), at the landing distance and at 0.55 and 0.4 of it (the owner's disc is about 880 px on a 1576 px canvas: 0.55), for the moons named.
// The camera is set from a free state (M.reset(), setState): setState is ignored while a body is focused. The A17e tangent sweeps did not do this.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonpixel.mjs [--root <tree>] [--moons Deimos,Phobos] [--azstep 10] [--w 1650] [--dpr 1] [--shots 3]
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const ONLY = opt('--only')?.split(','), WIDTHS = (opt('--widths', '1280')).split(',').map(Number), DIRS = +opt('--dirs', '1')
const s = await createServer({ cacheDir: '/tmp/a17f/vitecache/mp', root: opt('--root', root), server: { port: +opt('--port', 4781), strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const DIR = '/tmp/batchB1a/stage/moons/v1', man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((q) => [q.parent, gunzipSync(readFileSync(`${DIR}/${q.file}`))]))
const route = (r) => { const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, ''); if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) }); const f = man.parents.find((q) => q.file === path); return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' }) }
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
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


const HOSTOF = { Phobos: 'Mars', Deimos: 'Mars', Mimas: 'Saturn', Titan: 'Saturn', Iapetus: 'Saturn', Enceladus: 'Saturn' }
// in the page: the rendered line mask (frame with the moon's line and tail minus the frame without them), its centre line and turn, the angle between the view and the orbit tangent, and the projected-vertex measure
const PIX = async ([name]) => {
  const project0 = (M, s) => { const sz = M.size, P = M.pose(), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }
    const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), tn = Math.tan(Math.PI / 6), v = sub(s.pos, P.pos), z = dot(v, f); return z <= 0 ? null : [sz.w / 2 + (dot(v, rt) / z / tn) * (sz.h / 2), sz.h / 2 - (dot(v, up) / z / tn) * (sz.h / 2)] }
  const M = window.__sp2, W = M.view.world, B = M.view.bodiesDev, cv = M.view.renderer.domElement, sat = B.satLine(name), entry = (M.view.bodies?.sats ?? []).find((q) => q.name === name)
  const hide = { line: false, tail: false }, hook = (o, key) => { let v = o.visible; Object.defineProperty(o, 'visible', { configurable: true, get: () => (hide[key] ? false : v), set: (x) => { v = x } }) }
  hook(sat.obj, 'line'); if (entry?.tail?.obj) hook(entry.tail.obj, 'tail')
  const grab = () => { M.draw(); const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data }
  const A = grab(); hide.line = true; const Bn = grab(); hide.line = false; hide.tail = true; const Bt = grab(); hide.tail = false
  const w = cv.width, h = cv.height, r = w / M.size.w, mo = project0(M, W.satellites.find((q) => q.name === name))
  const s = W.satellites.find((q) => q.name === name), P = M.pose(), T = s.track, nrm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }
  const tan = nrm([T[1][0] - T[T.length - 1][0], T[1][1] - T[T.length - 1][1], T[1][2] - T[T.length - 1][2]]), f = nrm([P.target[0] - P.pos[0], P.target[1] - P.pos[1], P.target[2] - P.pos[2]])
  const ang = (Math.acos(Math.min(1, Math.abs(f[0] * tan[0] + f[1] * tan[1] + f[2] * tan[2]))) * 180) / Math.PI
  const analyse = (Bx) => {
    const mask = new Uint8Array(w * h), dm = new Uint16Array(w * h); let n = 0
    for (let i = 0; i < w * h; i++) { const d = Math.abs(A[4 * i] - Bx[4 * i]) + Math.abs(A[4 * i + 1] - Bx[4 * i + 1]) + Math.abs(A[4 * i + 2] - Bx[4 * i + 2]); if (d > 3) { mask[i] = 1; dm[i] = d; n++ } /* the two frames are identical wherever the object does not draw, so any difference is the object */ }
    const seen = new Uint8Array(w * h), comps = []
    for (let i0 = 0; i0 < w * h; i0++) {
      if (!mask[i0] || seen[i0]) continue
      const xs = [], ys = [], st = [i0]; seen[i0] = 1
      while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0; xs.push(x); ys.push(y); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (mask[j] && !seen[j]) { seen[j] = 1; st.push(j) } } }
      if (xs.length >= 120) comps.push({ xs, ys })
    }
    let best = { bend: 0, at: null, from: null, len: 0 }, prof = { len: 0 }
    for (const c of comps) {
      const { xs, ys } = c; let mx = 0, my = 0; for (let i = 0; i < xs.length; i++) { mx += xs[i]; my += ys[i] } mx /= xs.length; my /= xs.length
      let sxx = 0, sxy = 0, syy = 0; for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy }
      const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux, bw = 4 * r, bins = new Map()
      for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my, u = dx * ux + dy * uy, v = dx * vx + dy * vy, k = Math.floor(u / bw), b = bins.get(k) ?? { n: 0, v: 0, m: 0 }; b.n++; b.v += v; b.m = Math.max(b.m, dm[ys[i] * w + xs[i]]); bins.set(k, b) }
      const ks = [...bins.keys()].sort((a, b) => a - b), run = []; for (const k of ks) { const b = bins.get(k); if (b.n >= 2) run.push({ k, u: (k + 0.5) * bw, v: b.v / b.n, m: b.m }) }
      const m = Math.ceil((20 * r) / bw); if (run.length < 2 * m + 1) continue
      const len = (run[run.length - 1].u - run[0].u) / r
      if (len >= 40) { // brightness along the piece: its free end (the one further from the moon) against its peak, and the largest step between neighbouring bins
        const sm = run.map((q, i) => (run[Math.max(0, i - 1)].m + q.m + run[Math.min(run.length - 1, i + 1)].m) / 3), peak = Math.max(...sm), pos = (q) => [mx + q.u * ux + q.v * vx, my + q.u * uy + q.v * vy]
        const d0 = mo ? Math.hypot(pos(run[0])[0] / r - mo[0], pos(run[0])[1] / r - mo[1]) : 0, d1 = mo ? Math.hypot(pos(run[run.length - 1])[0] / r - mo[0], pos(run[run.length - 1])[1] / r - mo[1]) : 1
        const freeFirst = d0 > d1, eq = freeFirst ? run.slice(0, 3) : run.slice(-3), ep = pos(freeFirst ? run[0] : run[run.length - 1]), edge = ep[0] / r < 8 || ep[1] / r < 8 || ep[0] / r > cv.clientWidth - 8 || ep[1] / r > cv.clientHeight - 8
        let step = 0; for (let i = 1; i < sm.length; i++) step = Math.max(step, Math.abs(sm[i] - sm[i - 1]) / peak)
        if (len > prof.len) prof = { bins: sm.map(Math.round), len: Math.round(len), peak: Math.round(peak), endRatio: +(eq.reduce((a, q) => a + q.m, 0) / eq.length / peak).toFixed(3), step: +step.toFixed(3), atEdge: edge, endAt: [Math.round(ep[0] / r), Math.round(ep[1] / r)] }
      }
      for (let k = 0; k + 2 * m < run.length; k++) { const a1 = Math.atan2(run[k + m].v - run[k].v, run[k + m].u - run[k].u), a2 = Math.atan2(run[k + 2 * m].v - run[k + m].v, run[k + 2 * m].u - run[k + m].u); let d = a2 - a1; d = Math.atan2(Math.sin(d), Math.cos(d)); const deg = Math.abs(d) * 180 / Math.PI
        if (deg > best.bend) { const q = run[k + m], px = mx + q.u * ux + q.v * vx, py = my + q.u * uy + q.v * vy; best = { bend: deg, at: [Math.round(px / r), Math.round(py / r)], from: mo ? Math.round(Math.hypot(px / r - mo[0], py / r - mo[1])) : null, len: Math.round(len) } } }
    }
    return { n, comps: comps.length, ...best, prof }
  }
  // the tail's own vertex alphas (the strip's colour attribute): opacity at its free end against its peak, and the largest step between neighbouring vertices
  const tg = entry?.tail?.obj.geometry, cnt = tg ? tg.drawRange.count / 6 : 0; let geo = null
  if (cnt >= 10) { const col = tg.attributes.color.array, a = [col[3]]; for (let q = 0; q < cnt; q++) a.push(col[(q * 6 + 2) * 4 + 3]); const pk = Math.max(...a); let st = 0; for (let q = 1; q < a.length; q++) st = Math.max(st, Math.abs(a[q] - a[q - 1]) / pk); geo = { n: cnt, peak: +pk.toFixed(3), end: +(a[a.length - 1] / pk).toFixed(4), step: +st.toFixed(4) } }
  const L = analyse(Bn), Tl = analyse(Bt) // Bn: the frame without the line (so A - Bn is the line), Bt: without the tail
  return { geo, angleToTangent: ang, n: L.n + Tl.n, line: L, tail: Tl, bend: Math.max(L.bend, Tl.bend), bendAt: L.bend >= Tl.bend ? L.at : Tl.at, bendFromMoonPx: L.bend >= Tl.bend ? L.from : Tl.from, which: L.bend >= Tl.bend ? 'line' : 'tail' }
}
const idle = async (p) => { await p.waitForFunction(() => window.__sp2.flying, null, { timeout: 30000 }).catch(() => {}); await p.waitForFunction(() => !window.__sp2.flying, null, { timeout: 120000 }); await p.waitForTimeout(800) }
const CFG = { w: +opt('--w', 1576), dpr: +opt('--dpr', 1), root: opt('--root') }
const MOONS = (opt('--moons', 'Deimos')).split(',')
const EL = (opt('--els', '-60,-50,-40,-30,-20,-10,0,10,20,30,40,50,60')).split(',').map(Number), AZSTEP = +opt('--azstep', 10), ZOOMS = (opt('--zooms', '1,0.55,0.3')).split(',').map(Number)
const TANBAND = +opt('--tanband', 0) // >0: only azimuths within +-TANBAND degrees of the orbit tangent (both directions), step AZSTEP
const out = [], ENDS = []
try {
  const ctx = await browser.newContext({ viewport: { width: CFG.w, height: 900 }, deviceScaleFactor: CFG.dpr }), p = await ctx.newPage(), errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  await p.route('**/moons/v1/**', route)
  await p.goto(`http://127.0.0.1:${+opt('--port', 4781)}/satpov-v2`); await p.waitForFunction(() => window.__sp2, null, { timeout: 90000 }); await p.waitForTimeout(2500)
  const bb = await p.locator('canvas').first().boundingBox(); console.log('canvas', JSON.stringify(bb))
  // the owner's flow: the Mars chip, Navigate here, then Deimos
  await p.click('[data-chip="Mars"]'); await p.waitForTimeout(500); await p.locator('button', { hasText: 'Navigate here' }).first().click(); await p.waitForTimeout(400); await idle(p)
  for (const name of MOONS) {
    await p.evaluate((n) => window.__sp2.focusOn(n), name); await p.waitForFunction((n) => window.__sp2.view.world.satellites.some((q) => q.name === n), name, { timeout: 40000 }); await idle(p)
    const d0 = await p.evaluate(() => window.__sp2.focus.dist), tg = await p.evaluate((n) => { const M = window.__sp2, s = M.view.world.satellites.find((q) => q.name === n), T = s.track, l = (a) => Math.hypot(...a), t = [T[1][0] - T[T.length - 1][0], T[1][1] - T[T.length - 1][1], T[1][2] - T[T.length - 1][2]], L = l(t); return { az: (Math.atan2(t[2], t[0]) * 180) / Math.PI, el: (Math.asin(t[1] / L) * 180) / Math.PI } }, name)
    console.log(name, 'landing dist', d0.toFixed(2), 'tangent az/el', tg.az.toFixed(1), tg.el.toFixed(1))
    const rows = [], profs = [], geos = []; let states = 0, bent = 0
    for (const zf of ZOOMS) for (const el of EL) {
      const azs = []; for (let a = -180; a < 180; a += AZSTEP) { if (TANBAND) { const dd = (x) => Math.abs(((x + 540) % 360) - 180); if (dd(a - tg.az) > TANBAND && dd(a - tg.az - 180) > TANBAND) continue } azs.push(a) }
      for (const az of azs) {
        const info = await p.evaluate(([n, dist, a, e]) => { const M = window.__sp2, s = M.view.world.satellites.find((q) => q.name === n); M.reset(); M.setState({ target: s.pos, dist: 1e-6, az: (a * Math.PI) / 180, el: (e * Math.PI) / 180 }); M.focusAt(n, dist); return M.focus.dist }, [name, d0 * zf, az, el])
        const r = await p.evaluate(PIX, [name]); states++
        const row = { name, zf, dist: info, el, az, ...r }
        if (r.geo) geos.push({ zf, el, az, ...r.geo })
        if (r.tail.prof.len > 0 && !r.tail.prof.atEdge) profs.push({ zf, el, az, ...r.tail.prof })
        if (r.tail.bend > 10) { bent++; rows.push({ ...row, bend: r.tail.bend, bendAt: r.tail.at, bendFromMoonPx: r.tail.from }) }
      }
    }
    rows.sort((a, b) => b.bend - a.bend)
    const ends = profs.slice().sort((a, b) => b.endRatio - a.endRatio), over10 = profs.filter((q) => q.endRatio > 0.1).length, over5 = profs.filter((q) => q.endRatio > 0.05).length, stepsOver = profs.filter((q) => q.step > 0.15).length
    console.log(JSON.stringify({ moon: name, tailPieces: profs.length, endOver10pct: over10, endOver5pct: over5, share10: +(over10 / Math.max(1, profs.length)).toFixed(3), stepOver15pct: stepsOver, worstEnds: ends.slice(0, 3), meanLenPx: Math.round(profs.reduce((a, q) => a + q.len, 0) / Math.max(1, profs.length)) }))
    const gEnd = geos.filter((q) => q.end > 0.05), gStep = geos.filter((q) => q.step > 0.15)
    console.log(JSON.stringify({ moon: name, tailsWithGeometry: geos.length, vertexEndOver5pct: gEnd.length, vertexStepOver15pct: gStep.length, worstEnd: geos.slice().sort((a, b) => b.end - a.end).slice(0, 2), worstStep: geos.slice().sort((a, b) => b.step - a.step).slice(0, 2) }))
    ENDS.push({ name, n: profs.length, over5, over10, stepsOver, g: geos.length, gEnd: gEnd.length, gStep: gStep.length })
    for (const q of ends.slice(0, +opt('--endshots', 0))) {
      await p.evaluate(([n, dist, a, e]) => { const M = window.__sp2, s = M.view.world.satellites.find((x) => x.name === n); M.reset(); M.setState({ target: s.pos, dist: 1e-6, az: (a * Math.PI) / 180, el: (e * Math.PI) / 180 }); M.focusAt(n, dist); M.draw() }, [name, d0 * q.zf, q.az, q.el]); await p.waitForTimeout(150)
      const path = `/tmp/a17g/end-${name}-z${q.zf}-el${q.el}-az${q.az}.png`; await p.screenshot({ path }); console.log('  end screenshot', path, 'end ratio', q.endRatio, 'at', JSON.stringify(q.endAt))
    }
    console.log(JSON.stringify({ moon: name, w: CFG.w, dpr: CFG.dpr, states, bentOver10: bent, worst: rows.slice(0, 6).map((r) => ({ zf: r.zf, el: r.el, az: r.az, bend: +r.bend.toFixed(1), at: r.bendAt, fromMoonPx: r.bendFromMoonPx, angleToTangent: +r.angleToTangent.toFixed(2), maskPx: r.n })) }))
    out.push({ name, states, rows })
    // vertex measure and screenshots at the worst states
    for (const r of rows.slice(0, +opt('--shots', 3))) {
      await p.evaluate(([n, dist, a, e]) => { const M = window.__sp2, s = M.view.world.satellites.find((q) => q.name === n); M.reset(); M.setState({ target: s.pos, dist: 1e-6, az: (a * Math.PI) / 180, el: (e * Math.PI) / 180 }); M.focusAt(n, dist); M.draw() }, [name, d0 * r.zf, r.az, r.el]); await p.waitForTimeout(150)
      const vm = await p.evaluate(MEASURE, [{ id: name, kind: 'galilean', name }]), path = `/tmp/a17f/shot-${name}-w${CFG.w}-d${CFG.dpr}-z${r.zf}-el${r.el}-az${r.az}.png`
      await p.screenshot({ path }); console.log('  worst state', path, 'vertex measure: worst', vm.worst.toFixed(2), 'plain', vm.plain.toFixed(2), 'cusps', vm.cusps, 'nFail', vm.nFail, JSON.stringify(vm.fails?.[0] ?? null))
    }
  }
  if (errs.length) console.log('page errors', errs.slice(0, 3))
  await ctx.close()
} finally { await browser.close(); await s.close() }
const bad = out.reduce((a, o) => a + o.rows.length, 0), states = out.reduce((a, o) => a + o.states, 0)
console.log(`${bad > 0 ? 'FAIL' : 'PASS'}  rendered orbit line and tail: no piece turns over 10 degrees over runs of 20 px or more (${states} states, ${bad} bent; worst ${Math.max(0, ...out.flatMap((o) => o.rows.map((r) => r.bend))).toFixed(1)} degrees)`)
if (opt('--json')) (await import('node:fs')).writeFileSync(opt('--json'), JSON.stringify(out))
const pieces = ENDS.reduce((a, o) => a + o.n, 0), e5 = ENDS.reduce((a, o) => a + o.over5, 0), e10 = ENDS.reduce((a, o) => a + o.over10, 0), st = ENDS.reduce((a, o) => a + o.stepsOver, 0)
const gN = ENDS.reduce((a, o) => a + o.g, 0), gE = ENDS.reduce((a, o) => a + o.gEnd, 0), gS = ENDS.reduce((a, o) => a + o.gStep, 0)
console.log(`${gE > 0 ? 'FAIL' : 'PASS'}  the tail's opacity at its free end is at most 5% of its peak (vertex alphas of ${gN} tails of 10 segments or more; ${gE} above 5%)`)
console.log(`${gS > 0 ? 'FAIL' : 'PASS'}  no step over 15% of the peak opacity between neighbouring vertices along a tail (${gS} tails with one)`)
console.log(`INFO  rendered pixels, per bin maxima (they include the strip's feather and the blend over what lies beneath): ${pieces} tail pieces not cut by the view's edge, ${e5} end above 5% of the peak, ${e10} above 10%, ${st} with a step over 15%`)
process.exit(bad > 0 || gE > 0 || gS > 0 ? 1 : 0)
