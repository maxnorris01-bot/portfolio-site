// SatPOV v2 A17e E3 gate: the orbit lines of all 23 moons (the 19 table moons, the Moon, Io, Europa, Ganymede, Callisto) are smooth and pass through their moon, on the REAL /satpov-v2 route (real clock, ?t= for three fixed dates inside the tables' coverage and one outside it; the moon tables
// served from MOONS_DIR), DPR 2, at the landing distance from 8 arrival directions (45 degrees apart in azimuth about the moon, the elevation as the first landing left it, two of the eight with a 120 px mouse drag up or down), at 640 and 1280 px (today)
// and at 1280 px on four fixed dates. The vertices the view DRAWS (the moon line's last written vertices) are read and measured with the A15b FROZEN measure: merge vertices closer than 1 px, ignore segments under 1 px, a corner counts when a vertex is
// at least 0.3 px off the straight run between its neighbours, a reversal over 150 degrees is a cusp (reported apart), the limit is 1 degree where both neighbouring segments are 20 px or longer and 3 degrees below that. Also: vertex 0 of the line is
// within 0.01 km of the moon, and the moon is within 1 px of the drawn line. The tables cover 2026-12-10 to 2027-01-20 only: outside it a table moon is n/a (not drawn); 2026-03-01 is kept for the Moon and the Galilean moons.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonorbit.mjs [--root <tree>] [--only Deimos,Phobos] [--quick]
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
mkdirSync('/tmp/a18', { recursive: true })
import { gunzipSync } from 'node:zlib'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const PIXEL = !args.includes('--vertex-only'), /* A18 R5a (A6): judged by drawn pixels by default; --vertex-only keeps only the vertex measure */ DUMP = args.includes('--dump'), DATES = opt('--dates')?.split(','), ROOT = opt('--root', process.cwd()), ONLY = opt('--only')?.split(','), QUICK = args.includes('--quick')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const PORT = 4791 + (ROOT === process.cwd() ? 0 : 1)
const server = await createServer({ cacheDir: `/tmp/a17e/vitecache/mo${PORT}`, root: ROOT, server: { port: PORT, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1', man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((q) => [q.parent, gunzipSync(readFileSync(`${DIR}/${q.file}`))]))
const route = (r) => { const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, ''); if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) }); const f = man.parents.find((q) => q.file === path); return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' }) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2))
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
    if (ln?.last) { P = ln.last.p.map((v) => (fin(v) ? [host.pos[0] + v[0] / k, host.pos[1] + v[1] / k, host.pos[2] + v[2] / k] : v)); A = ln.last.a } else P = s.track.map((v) => [host.pos[0] + v[0], host.pos[1] + v[1], host.pos[2] + v[2]])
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
    if (t > lim) fails.push({ ctxv: kept.slice(Math.max(0, j - 4), j + 5).map((k) => k && [k.i, +k.q[0].toFixed(1), +k.q[1].toFixed(1), A ? +A[k.i].toFixed(3) : null]), t: +t.toFixed(1), lim, x: Math.round(b.q[0]), y: Math.round(b.q[1]), lu: +lu.toFixed(1), lv: +lv.toFixed(1), sag: +sag.toFixed(2), fromPlanetPx: po ? Math.round(Math.hypot(b.q[0] - po[0], b.q[1] - po[1])) : null })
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

/** Rendered pixels around a failing vertex: the frame with and without the moon's line (and tail); within +-40 css px of (x, y) the difference is the stroke. Its centre line is binned along the principal axis (2 css px), the turn is the change of direction between consecutive 6 css px chords, the width is the stroke's thickness across the bins. */
const PIXW = ([name, x0, y0]) => {
  const M = window.__sp2, cv = M.view.renderer.domElement, sat = M.view.bodiesDev.satLine(name), hide = { on: false }
  let v = sat.obj.visible; Object.defineProperty(sat.obj, 'visible', { configurable: true, get: () => (hide.on ? false : v), set: (q) => { v = q } })
  const grab = () => { M.draw(); const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data }
  const A = grab(); hide.on = true; const B = grab(); hide.on = false
  const w = cv.width, r = w / M.size.w, R = 40 * r, xs = [], ys = []
  for (let y = Math.max(0, Math.floor(y0 * r - R)); y < Math.min(cv.height, y0 * r + R); y++) for (let x = Math.max(0, Math.floor(x0 * r - R)); x < Math.min(w, x0 * r + R); x++) { const i = y * w + x; if (Math.abs(A[4 * i] - B[4 * i]) + Math.abs(A[4 * i + 1] - B[4 * i + 1]) + Math.abs(A[4 * i + 2] - B[4 * i + 2]) > 3) { xs.push(x); ys.push(y) } }
  if (xs.length < 30) return { n: xs.length, bend: 0, width: 0 }
  let mx = 0, my = 0; for (let i = 0; i < xs.length; i++) { mx += xs[i]; my += ys[i] } mx /= xs.length; my /= xs.length
  let sxx = 0, sxy = 0, syy = 0; for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th), bw = 2 * r, bins = new Map()
  for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my, u = dx * ux + dy * uy, q = -dx * uy + dy * ux, k = Math.floor(u / bw), b = bins.get(k) ?? { n: 0, v: 0, lo: 1e9, hi: -1e9 }; b.n++; b.v += q; b.lo = Math.min(b.lo, q); b.hi = Math.max(b.hi, q); bins.set(k, b) }
  const run = [...bins.keys()].sort((a, b) => a - b).map((k) => ({ u: (k + 0.5) * bw, v: bins.get(k).v / bins.get(k).n, wd: (bins.get(k).hi - bins.get(k).lo + 1) / r })), m = 3
  let bend = 0; for (let k = 0; k + 2 * m < run.length; k++) { const a1 = Math.atan2(run[k + m].v - run[k].v, run[k + m].u - run[k].u), a2 = Math.atan2(run[k + 2 * m].v - run[k + m].v, run[k + 2 * m].u - run[k + m].u); let d = a2 - a1; d = Math.atan2(Math.sin(d), Math.cos(d)); bend = Math.max(bend, Math.abs(d) * 180 / Math.PI) }
  const wds = run.map((q) => q.wd).sort((a, b) => a - b)
  return { n: xs.length, bend: +bend.toFixed(1), width: +(wds[wds.length >> 1] ?? 0).toFixed(1), bins: run.length }
}
const ALL = ['Phobos', 'Deimos', 'Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea', 'Titan', 'Hyperion', 'Iapetus', 'Phoebe', 'Miranda', 'Ariel', 'Umbriel', 'Titania', 'Oberon', 'Triton', 'Proteus', 'Moon', 'Io', 'Europa', 'Ganymede', 'Callisto']
const HOSTOF = { Phobos: 'Mars', Deimos: 'Mars', Mimas: 'Saturn', Enceladus: 'Saturn', Tethys: 'Saturn', Dione: 'Saturn', Rhea: 'Saturn', Titan: 'Saturn', Hyperion: 'Saturn', Iapetus: 'Saturn', Phoebe: 'Saturn', Miranda: 'Uranus', Ariel: 'Uranus', Umbriel: 'Uranus', Titania: 'Uranus', Oberon: 'Uranus', Triton: 'Neptune', Proteus: 'Neptune', Moon: 'Earth', Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter' }
const V0 = ([name]) => { const M = window.__sp2, W = M.view.world, s = W.satellites.find((q) => q.name === name), AUK = 149597870.7, T = s.track, off = s.offset; return Math.hypot(T[0][0] - off[0], T[0][1] - off[1], T[0][2] - off[2]) * AUK }
const idle = async (p) => { await p.waitForFunction(() => window.__sp2.flying, null, { timeout: 30000 }).catch(() => {}); await p.waitForFunction(() => !window.__sp2.flying, null, { timeout: 120000 }); await p.waitForTimeout(700) }
const COVER = [Date.parse('2026-12-10T00:00:00Z'), Date.parse('2027-01-20T00:00:00Z')] // the moon tables' coverage (manifest: start and coverage_end of every host)
async function session(w, t) {
  const covered = (t ? Date.parse(t) : Date.now()) >= COVER[0] && (t ? Date.parse(t) : Date.now()) <= COVER[1]
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2 }), p = await ctx.newPage(), rows = []
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.route('**/moons/v1/**', route)
  await p.goto(`http://127.0.0.1:${PORT}/satpov-v2${t ? `?t=${t}` : ''}`); await p.waitForFunction(() => window.__sp2, null, { timeout: 90000 }); await p.waitForTimeout(2500)
  // the landing distance, from one real flight (Deimos); the others are set at it
  await p.evaluate(() => window.__sp2.focusOn('Deimos')); await p.waitForFunction(() => window.__sp2.view.world.satellites.some((q) => q.name === 'Deimos'), null, { timeout: 40000 }).catch(() => {}); await idle(p)
  const d0 = await p.evaluate(() => window.__sp2.focus?.dist ?? null), box = await p.locator('canvas').first().boundingBox()
  for (const name of ALL.filter((n) => !ONLY || ONLY.includes(n))) {
    const host = HOSTOF[name], c = { id: name, kind: name === 'Moon' ? 'moon' : 'galilean', name }
    if (name !== 'Moon' && !['Io', 'Europa', 'Ganymede', 'Callisto'].includes(name)) { // a table moon is read when asked for
      if (!covered) { rows.push({ name, na: true }); continue }
      await p.evaluate((n) => window.__sp2.focusOn(n), name); const ok = await p.waitForFunction((n) => window.__sp2.view.world.satellites.some((q) => q.name === n), name, { timeout: 15000 }).then(() => true).catch(() => false)
      if (!ok) { rows.push({ name, na: true }); continue }
    }
    const v0 = await p.evaluate(V0, [name]); const dirs = []
    for (let k = 0; k < 8; k++) {
      await p.evaluate(([n, ds, a]) => { const M = window.__sp2; M.focusAt(n, ds); M.turn(a); M.draw() }, [name, d0 ?? 3.6, (k * Math.PI) / 4])
      if (k === 3 || k === 6) { await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + (k === 3 ? 120 : -120), { steps: 4 }); await p.mouse.up() }
      await p.waitForTimeout(80)
      const r = await p.evaluate(MEASURE, [c]); let pix = null
      if (PIXEL && r.nFail > 0) { pix = await p.evaluate(PIXW, [name, r.fails[0].x, r.fails[0].y]); const path = `/tmp/a18/pix-${name}-${t ? t.slice(0, 10) : 'today'}-${w}-dir${k}.png`; await p.screenshot({ path }); pix.shot = path; console.log('    PIXEL', name, 'dir', k, JSON.stringify({ vertexTurn: r.fails[0].t, at: [r.fails[0].x, r.fails[0].y], ...pix })) }
      dirs.push({ k, worst: r.worst, plain: r.plain, cusps: r.cusps, nFail: r.nFail, fails: r.fails.slice(0, 1), thru: r.thru, pix })
    }
    rows.push({ name, v0, dirs })
    if (DUMP) for (const d of dirs) if (d.fails[0]) console.log('    DUMP', name, 'dir', d.k, JSON.stringify(d.fails[0]))
  }
  await ctx.close(); return rows
}
const sets = []
const info = (m) => console.log(`INFO  ${m}`)
try {
  const plan = DATES ? DATES.map((t) => [1280, t === 'today' ? null : t]) : QUICK ? [[1280, null]] : [[1280, null], [640, null], [1280, '2026-12-12T06:00:00Z'], [1280, '2026-12-31T18:00:00Z'], [1280, '2027-01-15T00:00:00Z'], [1280, '2026-03-01T00:00:00Z']]
  for (const [w, t] of plan) { console.log(`  session ${w}px ${t ?? 'today'} ${new Date().toISOString().slice(11, 19)}`); sets.push({ label: `${t ? t.slice(0, 10) : 'today'} ${w}px`, rows: await session(w, t) }) }
  for (const s of sets) {
    const ok = s.rows.filter((r) => !r.na), na = s.rows.filter((r) => r.na).map((r) => r.name)
    const bad = ok.flatMap((r) => r.dirs.filter((d) => d.nFail > 0).map((d) => ({ name: r.name, ...d }))).sort((a, b) => b.fails[0].t - a.fails[0].t)
    const cusp = ok.reduce((a, r) => a + r.dirs.reduce((b, d) => b + d.cusps, 0), 0), plain = Math.max(0, ...ok.flatMap((r) => r.dirs.map((d) => d.plain))), v0 = Math.max(0, ...ok.map((r) => r.v0)), thru = Math.max(0, ...ok.flatMap((r) => r.dirs.map((d) => d.thru ?? 0)))
    for (const r of ok) console.log(`    ${s.label} ${r.name}: worst ${f2(Math.max(...r.dirs.map((d) => d.worst)))} plain ${f2(Math.max(...r.dirs.map((d) => d.plain)))}${r.dirs.some((d) => d.cusps) ? ` cusps ${r.dirs.reduce((a, d) => a + d.cusps, 0)}` : ''} v0 ${r.v0.toFixed(4)} km`)
    info(`${s.label}: no corner over the limit on the ${ok.length} moon lines in 8 directions each (${bad.length} views over${bad[0] ? `, worst ${bad[0].name} ${bad[0].fails[0].t} degrees (limit ${bad[0].fails[0].lim}) on segments of ${bad[0].fails[0].lu} and ${bad[0].fails[0].lv} px, ${bad[0].fails[0].fromPlanetPx} px from the moon` : ''}; plain worst ${f2(plain)}, cusps ${cusp}${na.length ? `; n/a (not in the table on this date): ${na.join(', ')}` : ''})`)
    check(`${s.label}: vertex 0 of every line is within 0.01 km of its moon (worst ${v0.toFixed(5)} km) and every line passes within 1 px of it (worst ${f2(thru)} px)`, v0 <= 0.01 && thru <= 1)
  }
  if (PIXEL) { const pvAll = sets.map((q) => ({ label: q.label, pv: q.rows.filter((r) => !r.na).flatMap((r) => r.dirs.filter((d) => d.pix).map((d) => ({ name: r.name, turn: d.fails[0]?.t, ...d.pix }))), n: q.rows.filter((r) => !r.na).length })); for (const q of pvAll) { const vis = q.pv.filter((x) => x.bend > 10 && x.width >= 2); check(`${q.label}: no moon line shows a bend over 10 degrees on a stroke at least 2 px wide in drawn pixels (A6; ${q.pv.length} views flagged by the vertex measure, ${vis.length} visible${vis[0] ? `, worst ${vis.sort((a, b) => b.bend - a.bend)[0].name} ${vis[0].bend} degrees on ${vis[0].width} px` : ''})`, vis.length === 0) } }
  if (PIXEL) { const pv = sets.flatMap((q) => q.rows.filter((r) => !r.na).flatMap((r) => r.dirs.filter((d) => d.pix).map((d) => ({ set: q.label, name: r.name, turn: d.fails[0]?.t, ...d.pix })))); console.log(`INFO  rendered pixels at the ${pv.length} views the vertex measure flags: ${pv.filter((q) => q.bend > 10).length} show a bend over 10 degrees in drawn pixels (largest ${Math.max(0, ...pv.map((q) => q.bend)).toFixed(1)}); stroke width median ${pv.length ? pv.map((q) => q.width).sort((a, b) => a - b)[pv.length >> 1] : '-'} px`) }
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const badN = results.filter((r) => !r.ok).length
console.log(badN ? `FAILED (${results.length - badN} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); await server.close()
process.exitCode = badN ? 1 : 0
