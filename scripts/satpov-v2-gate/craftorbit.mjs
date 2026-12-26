// SatPOV v2 C1 gate S3 (craft): for every craft that orbits a planet or the Moon (the manifest's planet-centred tables: Juno, MRO, Mars Express, ExoMars TGO, Hope, BepiColombo, LRO, Danuri): the line from the craft to the body's
// centre, the marker where it meets the surface, the latitude and longitude on the card, the orbit's limits, and (a craft table cut short, Juno) the orbit clipped to the data and labelled. The other 20 craft must not get the line.
//   CRAFT_DIR=/tmp/a18/craft28 PLAYWRIGHT_DIR=... node scripts/satpov-v2-gate/craftorbit.mjs [--shots /tmp/c1/s3]
// The craft harness (the shipped mount, injected clock, the craft layer on the real tables: 28 craft); the geometry is computed here independently: the planets by astronomy-engine in node, the craft by a cubic Hermite of the table's own
// columns, the projection by this script's own pinhole of the page's pose.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), SHOTS = opt('--shots', '/tmp/c1/s3'), D = process.env.CRAFT_DIR ?? '/tmp/a18/craft28'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const AE = await import(join(root, 'node_modules/astronomy-engine/astronomy.js')).catch(() => import('astronomy-engine'))
mkdirSync(SHOTS, { recursive: true })
const results = [], check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(join(D, 'manifest.json'), 'utf8')), AU_KM = 149597870.7
const ORBITERS = man.craft.filter((e) => e.table_centred).map((e) => ({ slug: e.slug, name: e.name, planet: e.centre?.name ?? e.table_centred.centre, file: e.table_centred.file }))
const OTHERS = man.craft.filter((e) => !e.table_centred).map((e) => e.slug)
const RADIUS = { Mercury: 2439.7, Mars: 3396.2, Jupiter: 71492, Moon: 1737.4 }, GM = { Mercury: 22031.78, Mars: 42828.37, Jupiter: 126686534, Moon: 4902.8 }
const table = (file, keep) => { const b = gunzipSync(readFileSync(join(D, file))), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(8, true), t0 = dv.getFloat64(16, true), step = dv.getFloat64(24, true), col = (k) => new Float64Array(b.buffer.slice(b.byteOffset + 32 + 8 * n * k, b.byteOffset + 32 + 8 * n * (k + 1))); return { n: keep ?? n, t0, step, c: [0, 1, 2, 3, 4, 5].map((k) => col(k).slice(0, keep ?? n)) } }
const hermite = (tb, t) => { const u = (t - tb.t0) / tb.step, i = Math.min(Math.max(0, Math.floor(u)), tb.n - 2), s = u - i, s2 = s * s, s3 = s2 * s, h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2, d00 = 6 * s2 - 6 * s, d10 = 3 * s2 - 4 * s + 1, d01 = -6 * s2 + 6 * s, d11 = 3 * s2 - 2 * s; const p = [0, 1, 2].map((k) => h00 * tb.c[k][i] + h10 * tb.step * tb.c[k + 3][i] + h01 * tb.c[k][i + 1] + h11 * tb.step * tb.c[k + 3][i + 1]), v = [0, 1, 2].map((k) => (d00 * tb.c[k][i] + d10 * tb.step * tb.c[k + 3][i] + d01 * tb.c[k][i + 1] + d11 * tb.step * tb.c[k + 3][i + 1]) / tb.step); return { p, v } }
const ROT = AE.Rotation_EQJ_ECL()
const world = (vecEQJ) => { const v = AE.RotateVector(ROT, vecEQJ); return [v.x, v.z, -v.y] } // heliocentric AU, v2's world axes (x, z, -y of the ecliptic)
const planetWorld = (name, date) => { if (name === 'Moon') { const e = AE.HelioVector(AE.Body.Earth, date), m = AE.GeoMoon(date); return world(new AE.Vector(e.x + m.x, e.y + m.y, e.z + m.z, e.t)) } return world(AE.HelioVector(AE.Body[name], date)) }
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len3 = (a) => Math.hypot(...a), cr3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm3 = (a) => { const l = len3(a) || 1; return a.map((v) => v / l) }
const pinhole = (pose, fovDeg, w, h) => { const f = nm3(sub3(pose.target, pose.pos)), r = nm3(cr3(f, pose.up ?? [0, 1, 0])), u = cr3(r, f), t = Math.tan(fovDeg * Math.PI / 360); return (P) => { const v = sub3(P, pose.pos), zc = dot3(v, f); if (zc <= 0) return null; return [(dot3(v, r) / zc / (t * w / h) * 0.5 + 0.5) * w, (-dot3(v, u) / zc / t * 0.5 + 0.5) * h] } }
const subpointTruth = (planet, relEcl, date) => { // planetocentric latitude and longitude (east positive) by the IAU rotation: the pole and the prime meridian angle from astronomy-engine, the matrix composed here
  const ax = AE.RotationAxis(planet === 'Moon' ? AE.Body.Moon : AE.Body[planet], date), a0 = ax.ra * 15 * Math.PI / 180, d0 = ax.dec * Math.PI / 180, W = ax.spin * Math.PI / 180
  const R3 = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]], R1 = (a) => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]], mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))
  const M = mm(R3(W), mm(R1(Math.PI / 2 - d0), R3(a0 + Math.PI / 2))), eq = AE.RotateVector(AE.Rotation_ECL_EQJ(), new AE.Vector(relEcl[0], relEcl[1], relEcl[2], date)), b = M.map((r) => r[0] * eq.x + r[1] * eq.y + r[2] * eq.z)
  return { lat: Math.asin(b[2] / len3(b)) * 180 / Math.PI, lon: Math.atan2(b[1], b[0]) * 180 / Math.PI }
}
const server = await createServer({ root, server: { port: 4609, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
async function open(t, { cut } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) errors.push(m.text().slice(0, 200)) })
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
  await ctx.route('**/craft/v1/**', (r) => {
    const u = new URL(r.request().url()).pathname.replace(/^.*\/craft\/v1\//, ''), h = { 'access-control-allow-origin': '*' }
    if (u === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: readFileSync(join(D, 'manifest.json')) })
    try {
      let body = gunzipSync(readFileSync(join(D, u)))
      if (cut && u.includes(cut.slug)) { const tb = table(u, cut.keep), out = Buffer.alloc(32 + 48 * tb.n); body.copy(out, 0, 0, 32); out.writeUInt32LE(tb.n, 8); for (let k = 0; k < 6; k++) for (let i = 0; i < tb.n; i++) out.writeDoubleLE(tb.c[k][i], 32 + 8 * tb.n * k + 8 * i); body = out }
      return r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: h, body })
    } catch { return r.fulfill({ status: 404, headers: h, body: '' }) }
  })
  await p.goto(`http://127.0.0.1:4609/scripts/satpov-v2-gate/harness/craft.html?t=${t}&w=1280&h=720&dpr=1`, { waitUntil: 'load', timeout: 90000 })
  await p.waitForFunction(() => window.__craft?.live?.length >= 20 && window.CH, null, { timeout: 90000 })
  return { ctx, p }
}
const frames = (p, n = 3) => p.evaluate((n) => { for (let i = 0; i < n; i++) { window.__T += 16; window.M.draw() } }, n)
const focusSelect = async (p, c) => {
  await p.evaluate(({ slug, planet }) => { const M = window.M, C = window.__craft, cr = C.live.find((q) => q.e.slug === slug), R = planet === 'Moon' ? 1737.4 : M.view.world.planets.find((q) => q.name === planet).radiusKm; M.focusAt(planet, Math.max(3, Math.min(60, cr.relKm / R * 1.7))); window.CH.fly(); C.select(slug) }, c)
  await frames(p, 4)
}
const T0 = '2026-12-20T12:00:00Z'
const list = []
{
  const { ctx, p } = await open(T0)
  check(`S3: the craft that orbit a planet or the Moon in the 28-craft manifest: ${ORBITERS.map((o) => `${o.name} (${o.planet})`).join(', ')}; the other ${OTHERS.length} (Sun-centred: ${OTHERS.slice(0, 6).join(', ')} ...) do not`, ORBITERS.length === 8 && OTHERS.length === 20)
  for (const o of ORBITERS) {
    await focusSelect(p, o)
    const date = new Date(T0), tb = table(o.file), tsec = date.getTime() / 1000, h = hermite(tb, tsec)
    const info = await p.evaluate((slug) => ({ nadir: window.__craft.nadir, per: window.__craft.periodOf(slug), line: window.__craft.lineDbg[slug], sub: window.__craft.subpoint(slug), pose: window.M.pose(), fov: window.M.view.fov, size: window.M.size, cardRow: [...document.querySelectorAll('.sp2-ccard-line')].map((e) => e.textContent).find((t) => t.startsWith('Under the craft')) ?? null, label: document.querySelector('.sp2-ccard-path')?.textContent, pathKind: document.querySelector('.sp2-ccard-path')?.dataset.path }), o.slug)
    const proj = pinhole(info.pose, info.fov, info.size.w, info.size.h), cen = planetWorld(o.planet, date), rKm = o.planet === 'Moon' ? 1737.4 : (await p.evaluate((pl) => window.M.view.world.planets.find((q) => q.name === pl).radiusKm, o.planet))
    const craftW = [cen[0] + h.p[0] / AU_KM, cen[1] + h.p[2] / AU_KM, cen[2] - h.p[1] / AU_KM], cPx = proj(cen), sPx = proj(craftW), nd = info.nadir
    const mW = (() => { const d = sub3(craftW, cen), l = len3(d); return [cen[0] + d[0] / l * rKm / AU_KM, cen[1] + d[1] / l * rKm / AU_KM, cen[2] + d[2] / l * rKm / AU_KM] })(), mPx = proj(mW)
    const eC = nd && cPx ? Math.hypot(nd.centre[0] - cPx[0], nd.centre[1] - cPx[1]) : 99, eS = nd && sPx ? Math.hypot(nd.sat[0] - sPx[0], nd.sat[1] - sPx[1]) : 99
    const mR = nd ? Math.hypot(...sub3(nd.markerWorld, nd.centreWorld)) * AU_KM : 0, col = nd ? len3(cr3(nm3(sub3(nd.markerWorld, nd.centreWorld)), nm3(sub3(craftW, cen)))) : 1
    check(`S3 ${o.name} (${o.planet}): the line's far end is the planet's centre (${eC.toFixed(3)} px from the independent projection, limit 0.5) and its craft end is on the craft (${eS.toFixed(3)} px, limit 1)`, eC <= 0.5 && eS <= 1)
    check(`S3 ${o.name}: the surface marker is at the planet's radius (${mR.toFixed(1)} km against ${rKm} km: ${(Math.abs(mR / rKm - 1) * 100).toFixed(2)}% off, limit 1%) on the line to the craft (off the line by ${col.toExponential(1)})${nd?.marker ? '' : ' (hidden behind the disc)'}`, nd && Math.abs(mR / rKm - 1) < 0.01 && col < 1e-4)
    // the orbit's limits from the independent osculating elements of the table's own state
    const r = len3(h.p), v = len3(h.v), mu = GM[o.planet], a = 1 / (2 / r - v * v / mu), hv = cr3(h.p, h.v), e = Math.sqrt(Math.max(0, 1 - dot3(hv, hv) / (mu * a))), rp = a * (1 - e), ra = a * (1 + e)
    const pts = (info.line ?? []).map((q) => len3(sub3(q, cen)) * AU_KM), lo = Math.min(...pts), hi = Math.max(...pts)
    check(`S3 ${o.name}: ${info.per.long ? 'the data is shorter than the orbit, the path is the table path' : 'the orbit (' + pts.length + ' drawn points) stays between the independent low and high points'}: ${lo.toFixed(0)} to ${hi.toFixed(0)} km from the centre; independent periapsis ${rp.toFixed(0)} and apoapsis ${ra.toFixed(0)} km (period ${(info.per.period / 86400).toFixed(2)} d, data ${(info.per.window / 86400).toFixed(1)} d)`, pts.length > 20 && (info.per.long || (lo >= rp * 0.99 && hi <= ra * 1.01)))
    // the card: latitude and longitude, against the independent IAU rotation
    const tr = subpointTruth(o.planet, h.p, date), shown = info.cardRow, m = shown && /([\d.]+)° ([NS]), ([\d.]+)° ([EW])/.exec(shown), lat = m ? (m[2] === 'S' ? -1 : 1) * parseFloat(m[1]) : NaN, lon = m ? (m[4] === 'W' ? -1 : 1) * parseFloat(m[3]) : NaN
    const dlon = Math.abs(((lon - tr.lon + 540) % 360) - 180)
    check(`S3 ${o.name}: the card gives the point under the craft "${shown}" against the independent ${tr.lat.toFixed(2)}, ${tr.lon.toFixed(2)} (off ${Math.abs(lat - tr.lat).toFixed(3)} and ${dlon.toFixed(3)} degrees; limit 0.05)`, !!m && Math.abs(lat - tr.lat) < 0.05 && dlon < 0.05)
    list.push({ o, info, cen, craftW, h })
    if (o.slug === 'mro' || o.slug === 'lro') await p.screenshot({ path: `${SHOTS}/${o.slug}.png` })
    // the bend of the drawn stroke against the true curve (as the Earth's orbit check): both projected by this script's pinhole
    if (o.slug === 'mro') {
      const bendOf = (q) => { let worst = 0; for (let i = 0; i < q.length; i++) { if (!q[i]) continue; const chord = (j, dir) => { let k = j, s = 0; while (k + dir >= 0 && k + dir < q.length && q[k + dir] && s < 6) { s += Math.hypot(q[k + dir][0] - q[k][0], q[k + dir][1] - q[k][1]); k += dir } return s >= 6 ? k : -1 }, b = chord(i, -1), c = chord(i, 1); if (b < 0 || c < 0) continue; const v1 = [q[i][0] - q[b][0], q[i][1] - q[b][1]], v2 = [q[c][0] - q[i][0], q[c][1] - q[i][1]], ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1)))) * 180 / Math.PI; worst = Math.max(worst, ang) } return worst }
      const drawn = (info.line ?? []).map((q) => proj(q)), truth = [], hv2 = cr3(h.p, h.v), ev = [0, 1, 2].map((k) => cr3(h.v, hv2)[k] / mu - h.p[k] / r), eN = len3(ev), pp = dot3(hv2, hv2) / mu, rh = nm3(h.p), yh = nm3(cr3(nm3(hv2), rh)), eh = eN > 1e-9 ? nm3(ev) : rh, nu0 = Math.atan2(dot3(cr3(eh, rh), nm3(hv2)), dot3(eh, rh))
      for (let k = 0; k <= 2880; k++) { const phi = k * Math.PI * 2 / 2880, rr = pp / (1 + eN * Math.cos(nu0 + phi)), x = [0, 1, 2].map((j) => rr * (Math.cos(phi) * rh[j] + Math.sin(phi) * yh[j])); truth.push(proj([cen[0] + x[0] / AU_KM, cen[1] + x[2] / AU_KM, cen[2] - x[1] / AU_KM])) }
      const bd = bendOf(drawn), bt = bendOf(truth), bc = bendOf(truth.filter((_, k) => k % 120 === 0))
      check(`S3 ${o.name}: the drawn orbit (${drawn.length} points, 1.6 px stroke) bends ${bd.toFixed(1)} degrees over 6 px chords where the true ellipse (2881 samples) bends ${bt.toFixed(1)}: ${(bd - bt).toFixed(1)} more (limit 10)`, bd - bt <= 10)
      check(`CONTROL S3 ${o.name}: the same orbit from 25 samples bends ${bc.toFixed(1)} degrees: ${(bc - bt).toFixed(1)} more than the true curve and the 10 degree check FAILS`, bc - bt > 10)
      const first = (info.line ?? [])[0], atCraft = (info.line ?? []).find((q) => Math.hypot(...sub3(q, craftW)) * AU_KM < 1)
      check(`S3 ${o.name}: the orbit closes (the loop starts at the craft's own position: ${first ? (len3(sub3(first, craftW)) * AU_KM).toFixed(2) : '?'} km from it, ${proj(first ?? craftW) && sPx ? Math.hypot(proj(first)[0] - sPx[0], proj(first)[1] - sPx[1]).toFixed(2) : '?'} px; limit 2 px)`, !!first && !!sPx && Math.hypot(proj(first)[0] - sPx[0], proj(first)[1] - sPx[1]) <= 2 || (atCraft !== undefined))
    }
    // the control: the wrong centre (the same planet's centre moved 0.15 radii) fails the 0.5 px check
    if (o.slug === 'mro') { const wc = proj([cen[0] + 0.15 * rKm / AU_KM, cen[1], cen[2]]); const ew = Math.hypot(nd.centre[0] - wc[0], nd.centre[1] - wc[1]); check(`CONTROL S3 ${o.name}: against a centre 0.15 radii off the drawn end is ${ew.toFixed(1)} px away and the 0.5 px check FAILS`, ew > 0.5) }
  }
  // the craft that are not bound to a planet get neither the line nor the row
  const non = []
  for (const slug of ['voyager-1', 'jwst', 'parker-solar-probe']) {
    await p.evaluate((s) => { window.M.reset(); window.__craft.select(s) }, slug); await frames(p, 3)
    non.push(await p.evaluate(() => ({ nadir: window.__craft.nadir, row: [...document.querySelectorAll('.sp2-ccard-line')].some((e) => e.textContent.startsWith('Under the craft')) })))
  }
  check(`S3: craft that do not orbit a planet (Voyager 1, JWST, Parker) show no nadir line (${non.map((n) => n.nadir === null).join(', ')}) and no "Under the craft" row (${non.map((n) => !n.row).join(', ')})`, non.every((n) => n.nadir === null && !n.row))
  await ctx.close()
}
// the craft end follows the craft over time: three more times, all eight craft
{
  let worst = 0, n = 0
  const na = []
  for (const t of ['2026-12-12T03:00:00Z', '2026-12-31T18:30:00Z', '2027-01-15T09:15:00Z']) {
    const { ctx, p } = await open(t), date = new Date(t)
    for (const o of ORBITERS) {
      if (!(await p.evaluate((slug) => !!window.__craft.live.find((q) => q.e.slug === slug), o.slug))) { na.push(`${o.slug} ${t.slice(0, 10)}`); continue } // its table does not cover this date
      await focusSelect(p, o)
      const info = await p.evaluate(() => ({ nadir: window.__craft.nadir, pose: window.M.pose(), fov: window.M.view.fov, size: window.M.size })), proj = pinhole(info.pose, info.fov, info.size.w, info.size.h), tb = table(o.file), h = hermite(tb, date.getTime() / 1000), cen = planetWorld(o.planet, date)
      const craftW = [cen[0] + h.p[0] / AU_KM, cen[1] + h.p[2] / AU_KM, cen[2] - h.p[1] / AU_KM], sPx = proj(craftW), cPx = proj(cen)
      if (info.nadir && sPx && cPx) { worst = Math.max(worst, Math.hypot(info.nadir.sat[0] - sPx[0], info.nadir.sat[1] - sPx[1]), Math.hypot(info.nadir.centre[0] - cPx[0], info.nadir.centre[1] - cPx[1]) * 2); n++ }
    }
    await ctx.close()
  }
  check(`S3: at three other times the line follows the craft and the planet's centre within 1 px for all eight craft (${n} readings, worst ${worst.toFixed(2)} px; the centre counted double${na.length ? '; not loaded on that date (its table does not cover it): ' + na.join(', ') : ''})`, n + na.length === 24 && n >= 18 && worst <= 1)
}
// the long orbit: Juno's table cut to 15 days (its period is 32.7 days): the line is the table path over the data, and the card says so
{
  const o = ORBITERS.find((q) => q.slug === 'juno'), { ctx, p } = await open(T0, { cut: { slug: 'juno', keep: 1440 } })
  await focusSelect(p, o)
  const info = await p.evaluate(() => ({ per: window.__craft.periodOf('juno'), kind: document.querySelector('.sp2-ccard-path')?.dataset.path, text: document.querySelector('.sp2-ccard-path')?.textContent, line: window.__craft.lineDbg.juno?.length ?? 0 }))
  check(`S3 Juno with 15 days of data: the period (${(info.per.period / 86400).toFixed(1)} d) is longer than the data (${(info.per.window / 86400).toFixed(1)} d), so the line is the path over the data (${info.line} points) and the card says "${info.text}"`, info.per.long && info.kind === 'clipped' && /longer than the data/.test(info.text))
  await ctx.close()
  const ok = list.find((l) => l.o.slug === 'juno')
  check(`CONTROL S3 Juno with its real 41 days of data: the same label is absent (long ${ok?.info.per.long}, label "${ok?.info.label}"), so the detector can fail`, ok && !ok.info.per.long && ok.info.pathKind === 'osculating')
}
check(`console and page errors ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ') : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok)
console.log(bad.length ? `FAILED (${results.length - bad.length} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); await server.close(); process.exit(bad.length ? 1 : 0)
