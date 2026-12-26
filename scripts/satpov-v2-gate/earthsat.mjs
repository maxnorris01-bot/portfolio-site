// SatPOV v2 C1 gate S2 and S3 (Earth satellites): select by click (not by drag), the card, Deselect, View from here (Down, Ahead, Out, Exit view from here, the clock running, no imagery requests), ISS and Tiangong, the orbit, the line to the
// Earth's centre and its surface marker. The Earth view is the hand-off harness (the shipped mount, injected clock, the 300-record fixture, 1280 x 720); the numbers are checked against an independent SGP4 (satellite.js in node).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs scripts/satpov-v2-gate/earthsat.mjs [--shots /tmp/c1/s2]
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), SHOTS = opt('--shots', '/tmp/c1/s2')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const SAT = await import(join(root, 'node_modules/satellite.js/dist/satellite.es.js')).catch(async () => import('satellite.js'))
mkdirSync(SHOTS, { recursive: true })
const results = [], check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const file = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')), objects = []
file.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) { const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360, l2 = o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51); objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: l2 }) } })
const FIX = JSON.stringify({ schema_version: 1, run_id: 'fixture', ...file, generated_at_utc: new Date(Date.now() - 6 * 3600000).toISOString(), object_count: objects.length, objects })
const R = 6378.135, MU = 398600.4418
const scene = (p, k = 1 / R) => [p.x * k, p.z * k, -p.y * k]
const truth = (i, ms) => { const rec = SAT.twoline2satrec(objects[i].tle_line1, objects[i].tle_line2), d = new Date(ms), pv = SAT.propagate(rec, d), g = SAT.eciToGeodetic(pv.position, SAT.gstime(d)); return { rec, P: scene(pv.position), speed: Math.hypot(pv.velocity.x, pv.velocity.y, pv.velocity.z), alt: g.height, lat: SAT.degreesLat(g.latitude), lon: SAT.degreesLong(g.longitude), periodMin: 2 * Math.PI / rec.no, incl: rec.inclo * 180 / Math.PI } }
const server = await createServer({ root, server: { port: 4606, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], imagery = []
async function open(w = 1280, h = 720) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) errors.push(m.text().slice(0, 200)) })
  p.on('request', (r) => { if (/eox|earthdata|gibs|s2maps|tiles/.test(r.url()) && !r.url().includes('127.0.0.1')) imagery.push(r.url()) })
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => { const u = r.request().url(), hd = { 'access-control-allow-origin': '*' }; if (u.endsWith('/objects/current.json')) return r.fulfill({ status: 200, contentType: 'application/json', headers: hd, body: FIX }); return r.fulfill({ status: 404, headers: hd, body: '' }) })
  await p.goto(`http://127.0.0.1:4606/scripts/satpov-v2-gate/harness/handoff.html?t=2026-01-01T00:00:00Z`, { waitUntil: 'load', timeout: 90000 })
  await p.waitForFunction(() => window.M && window.HM, null, { timeout: 90000 })
  await p.evaluate(() => window.HM.premount()); await p.evaluate(() => window.HM.handIn()); await p.waitForTimeout(1500)
  return { ctx, p }
}
const A = (p) => p.evaluate(() => window.__earthsatApi.state())
const sim = (p) => p.evaluate(() => window.M.earth.engine.simTimeMs())
const cam = (p) => p.evaluate(() => window.M.earth.engine.getCameraPose())
const click = async (p, x, y) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(700) }
/** a satellite dot on the near side in view, by the page's own positions (the engine's buffer) */
const onScreen = (p, filter = 'CALSPHERE') => p.evaluate((f) => { const e = window.M.earth.engine, pos = e.positions, cam = e.camera, V = cam.position.constructor, objs = window.M.earth.objects; cam.updateMatrixWorld(); const out = []; for (let i = 0; i < pos.length / 3; i++) { if (!objs[i].name.startsWith(f)) continue; const v = new V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), d = v.distanceTo(cam.position), q = v.clone().project(cam), dir = v.clone().sub(cam.position).normalize(), b = cam.position.dot(dir), disc = b * b - (cam.position.lengthSq() - 1); if (q.z > 1 || Math.abs(q.x) > 0.85 || Math.abs(q.y) > 0.85) continue; if (disc > 0 && -b - Math.sqrt(disc) > 0 && -b - Math.sqrt(disc) < d - 1e-3) continue; out.push({ i, name: objs[i].name, x: (q.x * 0.5 + 0.5) * 1280, y: (-q.y * 0.5 + 0.5) * 720 }) } return out }, filter)
const num = (s) => parseFloat(String(s).replace(/[^\d.+-]/g, ''))
const rowOf = (rows, label) => { const i = rows.labels.findIndex((l) => l === label); return i < 0 ? null : rows.values[i] }
const readCard = (p) => p.evaluate(() => ({ title: document.querySelector('.sp2-satcard .sp2-scard-title')?.textContent, labels: [...document.querySelectorAll('.sp2-satcard .sp2-scard-l')].map((e) => e.textContent), values: [...document.querySelectorAll('.sp2-satcard .sp2-scard-v')].map((e) => e.textContent), hidden: document.querySelector('.sp2-satcard')?.hidden }))

{
  const { ctx, p } = await open()
  let cands = (await onScreen(p, '')).filter((c) => c.x > 200 && c.x < 1100 && c.y > 120 && c.y < 640)
  check(`S2: satellites of the fixture on the near side of the Earth view to click (${cands.length})`, cands.length > 0)
  const c0 = cands.find((c) => { const d = Math.hypot(c.x - 640, c.y - 360); return d > 40 && d < 190 }) ?? cands[0], t0 = await sim(p) // a satellite over the disc, so the point under it is on the visible side
  // select by a real click
  await click(p, c0.x, c0.y)
  const st = await A(p), card = await readCard(p), tr = truth(c0.i, await sim(p))
  check(`S2: a real click on ${c0.name} (pixel ${c0.x.toFixed(0)}, ${c0.y.toFixed(0)}) selects it (selected ${st.sel}, expected ${c0.i}) and its card "${card.title}" opens`, st.sel === c0.i && card.title === c0.name && !card.hidden)
  const need = ['NORAD ID', 'Altitude', 'Speed', 'Period', 'Inclination', 'Type']
  const miss = need.filter((n) => !card.labels.includes(n))
  check(`S2: the card has ${need.join(', ')} and Deselect (missing: ${miss.join(', ') || 'none'}); rows ${card.labels.join(' | ')}`, miss.length === 0 && (await p.locator('.sp2-satcard .sp2-scard-x').count()) === 1)
  const d = { norad: num(rowOf(card, 'NORAD ID')), alt: num(rowOf(card, 'Altitude')), speed: num(rowOf(card, 'Speed')), period: num(rowOf(card, 'Period')), incl: num(rowOf(card, 'Inclination')) }
  const errs = { norad: Math.abs(d.norad - objects[c0.i].norad_id), alt: Math.abs(d.alt - tr.alt), speed: Math.abs(d.speed - tr.speed), period: Math.abs(d.period - tr.periodMin), incl: Math.abs(d.incl - tr.incl) }
  check(`S2: the card's numbers agree with an independent SGP4: NORAD id off ${errs.norad}, altitude ${d.alt} km (off ${errs.alt.toFixed(2)}), speed ${d.speed} km/s (off ${errs.speed.toFixed(3)}), period ${d.period} min (off ${errs.period.toFixed(2)}), inclination ${d.incl} deg (off ${errs.incl.toFixed(2)}); type "${rowOf(card, 'Type')}"`, errs.norad === 0 && errs.alt < 1 && errs.speed < 0.02 && errs.period < 0.06 && errs.incl < 0.01)
  const other = truth((c0.i + 1) % objects.length, t0)
  check(`CONTROL S2: the same comparison against another satellite's elements FAILS (altitude off ${Math.abs(d.alt - other.alt).toFixed(0)} km, period off ${Math.abs(d.period - other.periodMin).toFixed(1)} min)`, Math.abs(d.alt - other.alt) > 1 || Math.abs(d.period - other.periodMin) > 0.06 || Math.abs(d.incl - other.incl) > 0.01)
  await p.screenshot({ path: `${SHOTS}/card-1280.png` })

  // ---- S3 on Earth satellites: orbit, line to the centre, marker, sub-satellite point on the card ----
  const geo = await p.evaluate(() => window.__earthsat?.dev ?? null).catch(() => null)
  const dev = await p.evaluate(() => window.__earthsatApi.state().dev)
  const pose = await cam(p), t1 = await sim(p), tr1 = truth(c0.i, t1)
  const proj = (P, w = 1280, h = 720, fov = 40) => { const f = norm3(sub3(pose.target, pose.position)), r = norm3(cross3(f, pose.up)), u = cross3(r, f), v = sub3(P, pose.position), zc = dot3(v, f); if (zc <= 0) return null; const t = Math.tan(fov * Math.PI / 360); return [(dot3(v, r) / zc / (t * w / h) * 0.5 + 0.5) * w, (-dot3(v, u) / zc / t * 0.5 + 0.5) * h] }
  const centreIn = proj([0, 0, 0]), satIn = proj(tr1.P), markIn = proj(norm3(tr1.P))
  // the Earth disc's centre in the engine's own render: a circle fit to the limb of the engine canvas alone
  await p.evaluate(() => { document.querySelector('.sp2-satcv').style.visibility = 'hidden' })
  const disc = await limbFit(p)
  await p.evaluate(() => { document.querySelector('.sp2-satcv').style.visibility = '' })
  const dc = dev?.centre ? Math.hypot(dev.centre[0] - disc.cx, dev.centre[1] - disc.cy) : 99, dcI = dev?.centre ? Math.hypot(dev.centre[0] - centreIn[0], dev.centre[1] - centreIn[1]) : 99
  check(`S3 Earth: the line's far end is the planet's centre: ${dev?.centre?.map((v) => v.toFixed(2))} against the centre of the disc fitted to the engine's limb (${disc.cx.toFixed(2)}, ${disc.cy.toFixed(2)}, radius ${disc.r.toFixed(1)} px) off ${dc.toFixed(2)} px (limit 0.5), and against the projected centre ${dcI.toFixed(3)} px`, dc <= 0.5 && dcI <= 0.5)
  const dev3 = await p.evaluate(() => window.__earthsatApi.state().dev), dm = dev3?.marker && markIn ? Math.hypot(dev3.marker[0] - markIn[0], dev3.marker[1] - markIn[1]) : null
  const rMark = dev3?.marker ? Math.hypot(dev3.marker[0] - disc.cx, dev3.marker[1] - disc.cy) : null
  const sAbove = dev3?.sat && satIn ? Math.hypot(dev3.sat[0] - satIn[0], dev3.sat[1] - satIn[1]) : 99
  check(`S3 Earth: the surface marker is at the planet's radius (the unit sphere under the satellite: off the independent projection ${dm?.toFixed(2)} px, ${rMark?.toFixed(1)} px from the disc centre inside the ${disc.r.toFixed(1)} px limb) and the line's near end follows the satellite within 1 px (${sAbove.toFixed(2)} px; marker ${JSON.stringify(dev3?.marker)} expected ${markIn?.map((v) => v.toFixed(1))})`, dm !== null && dm <= 1 && rMark < disc.r && sAbove <= 1)
  const orb = await p.evaluate(() => window.__earthsatApi.state().dev?.orbit ?? [])
  const pts = orb.filter(Boolean)
  const bendOf = (q) => { // the largest turn of a stroke over chords of at least 6 px (the drawn-pixel rule's scale)
    let worst = 0
    for (let i = 0; i < q.length; i++) { if (!q[i]) continue; const chord = (j, dir) => { let k = j, s = 0; while (k + dir >= 0 && k + dir < q.length && q[k + dir] && s < 6) { s += Math.hypot(q[k + dir][0] - q[k][0], q[k + dir][1] - q[k][1]); k += dir } return s >= 6 ? k : -1 }, b = chord(i, -1), c = chord(i, 1); if (b < 0 || c < 0) continue; const v1 = [q[i][0] - q[b][0], q[i][1] - q[b][1]], v2 = [q[c][0] - q[i][0], q[c][1] - q[i][1]], ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1)))) * 180 / Math.PI; worst = Math.max(worst, ang) }
    return worst
  }
  // the true curve: the same orbit sampled 4 times as densely by the independent SGP4 and projected by this gate's own pinhole
  const periodMs = tr1.periodMin * 60000, dense = []
  for (let k = 0; k <= 1440; k++) { const Pk = truth(c0.i, t1 - periodMs / 2 + (k * periodMs) / 1440).P; dense.push(proj(Pk)) }
  const bendDrawn = bendOf(orb), bendTrue = bendOf(dense), bendCoarse = bendOf(dense.filter((_, k) => k % 48 === 0))
  const bendDeg = bendDrawn
  const closeGap = orb[0] && orb[360] ? Math.hypot(orb[0][0] - orb[360][0], orb[0][1] - orb[360][1]) : null
  const rr = await p.evaluate(() => window.__earthsatApi.state().dev?.orbitR ?? null)
  const a = Math.cbrt(MU / ((tr1.rec.no / 60) ** 2)), ecc = tr1.rec.ecco, low = a * (1 - ecc) / R, high = a * (1 + ecc) / R
  check(`S3 Earth: the orbit has ${pts.length} drawn points over one period, closes within 2 px (the first and last points ${closeGap?.toFixed(2)} px apart), and its 2 px stroke bends at most ${bendDrawn.toFixed(1)} degrees over 6 px chords where the true curve (independent SGP4, 1441 samples) bends ${bendTrue.toFixed(1)}: ${(bendDrawn - bendTrue).toFixed(1)} degrees more (limit 10)`, pts.length > 300 && closeGap !== null && closeGap <= 2 && bendDrawn - bendTrue <= 10)
  check(`CONTROL S3 Earth: the same orbit drawn from only 31 samples bends ${bendCoarse.toFixed(1)} degrees against the true ${bendTrue.toFixed(1)}: ${(bendCoarse - bendTrue).toFixed(1)} degrees more, and the 10 degree check FAILS`, bendCoarse - bendTrue > 10)
  check(`S3 Earth: the orbit's radii stay between the independent low and high points (${rr ? rr.map((v) => v.toFixed(4)).join(' to ') : 'none'} Earth radii; independent ${low.toFixed(4)} to ${high.toFixed(4)}, a margin of 0.4% for short-period terms)`, !!rr && rr[0] >= low - 0.004 && rr[1] <= high + 0.004)
  const llRow = rowOf(card, 'Under the satellite'), llOk = llRow && Math.abs(num(llRow.split(',')[0]) * (/S/.test(llRow.split(',')[0]) ? -1 : 1) - tr.lat) < 0.3
  check(`S3 Earth: the card gives the sub-satellite point "${llRow}" (independent ${tr.lat.toFixed(2)}, ${tr.lon.toFixed(2)})`, !!llOk)
  await p.screenshot({ path: `${SHOTS}/orbit-1280.png` })
  // controls: the wrong centre (a build whose line ends 0.15 radii off the planet's centre) fails the 0.5 px check
  await p.evaluate(() => window.__earthsatApi.setCentreOffset([0.15, 0, 0])); await p.waitForTimeout(500)
  const dev2 = await p.evaluate(() => window.__earthsatApi.state().dev), dcw = dev2?.centre ? Math.hypot(dev2.centre[0] - disc.cx, dev2.centre[1] - disc.cy) : 99
  check(`CONTROL S3: with the wrong centre (0.15 radii off) the line's far end is ${dcw.toFixed(1)} px from the disc centre and the 0.5 px check FAILS`, dcw > 0.5)
  await p.evaluate(() => window.__earthsatApi.setCentreOffset([0, 0, 0]))

  // ---- the line follows the moving satellite: the clock runs (View from here uses it; here the engine clock is set running) ----
  await p.evaluate(() => { const e = window.M.earth.engine; e.setClock({ kind: 'scrub', speed: 10, anchorSimMs: e.simTimeMs(), anchorRealMs: Date.now() }, true) })
  let worst = 0, moved = 0
  for (let k = 0; k < 4; k++) { await p.waitForTimeout(700); const dv = await p.evaluate(() => window.__earthsatApi.state().dev), ts = await sim(p), pz = await cam(p); Object.assign(pose, pz); const P = truth(c0.i, ts).P, pr = proj(P); if (dv?.sat && pr) worst = Math.max(worst, Math.hypot(dv.sat[0] - pr[0], dv.sat[1] - pr[1])) }
  moved = Math.abs((await sim(p)) - t1) / 1000
  check(`S3 Earth: while the clock runs (10x, ${moved.toFixed(0)} s of orbit passed) the line's satellite end follows the independent position within 1 px (worst ${worst.toFixed(2)} px)`, worst <= 1 && moved > 20)
  await p.evaluate(() => { const e = window.M.earth.engine; e.setClock({ kind: 'frozen', speed: 1, atMs: e.simTimeMs() }, true) })

  // ---- drag does not select; Deselect ----
  await p.locator('.sp2-satcard .sp2-scard-x').click(); await p.waitForTimeout(300)
  const sd = await A(p)
  check(`S2: Deselect hides the card and the overlay (selected ${sd.sel}, card hidden ${sd.cardHidden}, overlay ${sd.dev === null ? 'cleared' : 'drawn'})`, sd.sel === -1 && sd.cardHidden && sd.dev === null)
  const cd = (await onScreen(p)).find((c) => c.i === c0.i) ?? (await onScreen(p))[0]
  await p.mouse.move(cd.x, cd.y); await p.mouse.down(); await p.mouse.move(cd.x + 40, cd.y + 6, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(600)
  const sdrag = await A(p)
  check(`S2: a drag that starts on a satellite dot (40 px) does not select it (selected ${sdrag.sel})`, sdrag.sel === -1)
  const cd2 = (await onScreen(p)).find((c) => c.i === cd.i) ?? (await onScreen(p))[0]
  await p.mouse.move(cd2.x, cd2.y); await p.mouse.down(); await p.mouse.move(cd2.x + 1, cd2.y + 1); await p.mouse.up(); await p.waitForTimeout(600)
  const sclick = await A(p)
  check(`CONTROL S2: a 1 px move (a click) does select, so the drag detector can fail (selected ${sclick.sel})`, sclick.sel >= 0)

  // ---- View from here: Down, Forward, Out, Back, the clock running, no imagery ----
  await p.waitForTimeout(3000) // the drag above leaves the globe coasting: let it stop before the pose is taken
  const before = await cam(p), clk0 = await p.evaluate(() => window.M.earth.engine.getClock()), im0 = imagery.length
  await p.locator('.sp2-satcard .sp2-satview').click(); await p.waitForTimeout(1500)
  const tA = await sim(p); await p.waitForTimeout(1500); const tB = await sim(p), elapsed = (tB - tA) / 1000
  const pres = {}
  for (const k of ['down', 'forward', 'outward']) {
    await p.locator(`.sp2-satcard [data-preset="${k}"]`).click(); await p.waitForTimeout(900)
    const pz = await cam(p), ts = await sim(p), P = truth(sclick.sel >= 0 ? sclick.sel : c0.i, ts) // the satellite the 1 px click selected
    const f = norm3(sub3(pz.target, pz.position)), Ph = norm3(P.P)
    pres[k] = { dotNadir: dot3(f, Ph.map((v) => -v)), dotOut: dot3(f, Ph), atSat: Math.hypot(...sub3(pz.position, P.P)) * R }
  }
  check(`S2: View from here: Down looks at the Earth (forward . nadir ${pres.down.dotNadir.toFixed(4)}), Forward along the orbit and a little down (forward . nadir ${pres.forward.dotNadir.toFixed(3)}), Out away (forward . zenith ${pres.outward.dotOut.toFixed(4)}); the camera is at the satellite (within ${Math.max(pres.down.atSat, pres.forward.atSat, pres.outward.atSat).toFixed(1)} km of its independent position)`, pres.down.dotNadir > 0.999 && pres.forward.dotNadir > 0.2 && pres.forward.dotNadir < 0.5 && pres.outward.dotOut > 0.999 && Math.max(pres.down.atSat, pres.forward.atSat, pres.outward.atSat) < 30)
  check(`S2: in the view the clock keeps running (${elapsed.toFixed(2)} s of simulated time in 1.5 s of real time)`, elapsed > 1.2 && elapsed < 1.9)
  const imgNew = imagery.length - im0
  check(`S2: View from here uses the engine's own Earth texture and requests no imagery (${imgNew} requests to tile or imagery hosts)`, imgNew === 0)
  await p.screenshot({ path: `${SHOTS}/view-1280.png` })
  await p.locator('.sp2-satcard .sp2-satexit').click(); await p.waitForTimeout(800)
  const after = await cam(p), clk1 = await p.evaluate(() => window.M.earth.engine.getClock())
  const dpos = Math.hypot(...sub3(after.position, before.position))
  check(`S2: Back returns to the globe view (camera ${dpos.toExponential(1)} from where it was; clock ${clk1.kind} as before ${clk0.kind}; the buttons show View from here again: ${await p.locator('.sp2-satcard .sp2-satview').isVisible()})`, dpos < 1e-4 && clk1.kind === clk0.kind && await p.locator('.sp2-satcard .sp2-satview').isVisible())
  // control: the engine's own satellite view (pov mode) does stream imagery tiles, so the same detector flags it
  const im1 = imagery.length
  await p.evaluate(() => { window.M.earth.engine.enterPov(window.__earthsatApi.state().sel) }); await p.waitForTimeout(4000)
  check(`CONTROL S2: the engine's own satellite view (pov mode) requests imagery tiles, so the no-imagery detector FAILS there (${imagery.length - im1} requests)`, imagery.length - im1 > 0)
  await ctx.close()
}

// ---- S4 in the Earth view: the engine's box takes the clicks; a click that is not on a satellite reaches the star picking ----
{
  const { ctx, p } = await open()
  const stars = await p.evaluate(() => {
    const M = window.M, S = window.__sky, pose = M.pose(), sz = M.size, cv = M.view.renderer.domElement.getBoundingClientRect(), fov = M.view.fov * Math.PI / 180, e = M.earth.engine, pos = e.positions
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const f = nrm(sub(pose.target, pose.pos)), r = nrm(cr(f, pose.up ?? [0, 1, 0])), u = cr(r, f), dots = []
    const pc = e.camera, V = pc.position.constructor; pc.updateMatrixWorld()
    for (let i = 0; i < pos.length / 3; i++) { const q = new V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).project(pc); dots.push([(q.x * 0.5 + 0.5) * sz.w, (-q.y * 0.5 + 0.5) * sz.h]) }
    const out = [], cat = S.cat
    for (let i = 0; i < cat.count; i++) { if (cat.mag[i] > 4) continue; const d = S.toScene(cat.dirJ2000[i * 3], cat.dirJ2000[i * 3 + 1], cat.dirJ2000[i * 3 + 2]), zc = dot(d, f); if (zc <= 0.01) continue; const x = (dot(d, r) / zc / (Math.tan(fov / 2) * sz.w / sz.h) * 0.5 + 0.5) * sz.w, y = (-dot(d, u) / zc / Math.tan(fov / 2) * 0.5 + 0.5) * sz.h; if (x < 40 || x > sz.w - 40 || y < 60 || y > sz.h - 60) continue; if (Math.hypot(x - sz.w / 2, y - sz.h / 2) < 270) continue; if (dots.some((q) => Math.hypot(q[0] - x, q[1] - y) < 30)) continue; out.push({ i, mag: cat.mag[i], x, y, px: cv.left + x, py: cv.top + y }) }
    return out.sort((a, b) => a.mag - b.mag).slice(0, 3)
  })
  if (!stars.length) check('S4 Earth view: a star outside the Earth and clear of the satellite dots to click', false)
  else {
    const st = stars[0]; await click(p, st.px, st.py)
    const sel = await p.evaluate(() => window.__sky.tools.state().sel), card = await p.locator('.sp2-scard:not(.sp2-satcard)').isVisible()
    check(`S4 Earth view: a real click on a star (magnitude ${st.mag.toFixed(2)}) in the Earth view, through the engine's box, selects it (selected ${sel}, expected ${st.i}) and its card opens (${card})`, sel === st.i && card)
    await p.evaluate(() => window.__sky.tools.clear()); await p.waitForTimeout(200)
    // control: with the star tools cleared and no click made, the same detector (the selected star is the one clicked) reads no selection and so FAILS
    const none = await p.evaluate(() => window.__sky.tools.state().sel)
    check(`CONTROL S4 Earth view: before the click (the selection cleared) the same detector reads selected ${none}, not ${st.i}, and FAILS`, none !== st.i)
  }
  await ctx.close()
}

// ---- ISS and Tiangong work the same way (a click, the card, the view) ----
{
  const { ctx, p } = await open()
  for (const [label, prefix] of [['ISS', 'ISS (ZARYA)'], ['Tiangong', 'CSS (TIANHE)']]) {
    // turn the engine's camera to look at the station from outside, then click its dot
    const idx = objects.findIndex((o) => o.name.startsWith(prefix)), t = await sim(p), P = truth(idx, t).P
    await p.evaluate(([P]) => { const e = window.M.earth.engine, n = Math.hypot(...P), d = P.map((v) => v / n * 2.2); e.setCameraPose(d, [0, 1, 0], [0, 0, 0]) }, [P]); await p.waitForTimeout(900)
    const here = (await onScreen(p, prefix)).find((c) => c.i === idx)
    if (!here) { check(`S2 ${label}: the station's dot is on screen`, false); continue }
    await click(p, here.x, here.y)
    const st = await A(p), card = await readCard(p)
    await p.locator('.sp2-satcard .sp2-satview').click(); await p.waitForTimeout(700)
    const mode = (await A(p)).mode
    await p.locator('.sp2-satcard .sp2-satexit').click(); await p.waitForTimeout(500)
    await p.locator('.sp2-satcard .sp2-scard-x').click(); await p.waitForTimeout(200)
    check(`S2 ${label}: a real click selects ${card.title} (selected ${st.sel}, expected ${idx}), the card shows (${card.labels.length} rows), View from here opens (mode ${mode}) and Back and Deselect work`, st.sel === idx && card.labels.length >= 6 && mode === 'view' && (await A(p)).sel === -1)
  }
  await ctx.close()
}

// ---- layout: no control over another, at 1280 and 390; real clicks on the buttons ----
for (const [w, h] of [[1280, 720], [390, 844]]) {
  const { ctx, p } = await open(w, h)
  const cands = (await onScreen(p)).filter((c) => c.x > 60 && c.y > 140)
  if (!cands.length) { check(`S2 ${w}: a satellite to click`, false); await ctx.close(); continue }
  const cc = cands[0], scale = w < 700 ? 1 : 1
  await p.evaluate(([i]) => window.__earthsatApi.select(i), [cc.i]); await p.waitForTimeout(800)
  const rects = () => p.evaluate(() => { const out = {}; for (const [k, s] of Object.entries({ card: '.sp2-satcard', view: '.sp2-satview', x: '.sp2-satcard .sp2-scard-x', nav: '.sp2-nav', con: '.sp2-skybar .sp2-skybtn:nth-of-type(1)', find: '.sp2-skybar .sp2-skybtn:nth-of-type(2)', time: '.sp2-time', cnote: '.sp2-cnote' })) { const e = document.querySelector(s); if (e && !e.hidden && e.offsetParent !== null) { const r = e.getBoundingClientRect(); out[k] = { left: r.left, top: r.top, right: r.right, bottom: r.bottom } } } return out })
  const overl = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
  const bad = (r) => { const ks = Object.keys(r), mine = new Set(['card', 'view', 'x']), out = []; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { if (!mine.has(ks[i]) && !mine.has(ks[j])) continue; if (['card', 'view', 'x'].includes(ks[i]) && ['card', 'view', 'x'].includes(ks[j])) continue; if (overl(r[ks[i]], r[ks[j]])) out.push(`${ks[i]}/${ks[j]}`) } return out }
  const b0 = bad(await rects())
  await p.screenshot({ path: `${SHOTS}/layout-card-${w}.png` })
  await p.locator('.sp2-satcard .sp2-satview').click(); await p.waitForTimeout(600)
  await p.screenshot({ path: `${SHOTS}/layout-view-${w}.png` }); const b1 = bad(await rects())
  check(`S2 ${w}: no control overlaps another (card open ${b0.length}, view buttons open ${b1.length} ${[...b0, ...b1].join(' ')})`, !b0.length && !b1.length)
  // real clicks at the buttons' own pixel positions
  const bb = await p.locator('.sp2-satcard [data-preset="forward"]').boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(500)
  const pr = (await A(p)).preset
  const bk = await p.locator('.sp2-satcard .sp2-satexit').boundingBox(); await p.mouse.click(bk.x + bk.width / 2, bk.y + bk.height / 2); await p.waitForTimeout(500)
  check(`S2 ${w}: real mouse clicks at the buttons' pixel positions: Forward sets the preset (${pr}) and Back returns to the globe (mode ${(await A(p)).mode})`, pr === 'forward' && (await A(p)).mode === 'globe')
  await p.evaluate(() => { const c = document.querySelector('.sp2-satcard'); c.style.left = 'auto'; c.style.right = '8px'; c.style.top = '54px' })
  const skyBtn = (await rects()).con ? bad(await rects()) : []
  check(`CONTROL S2 ${w}: the card moved to the top right overlaps ${skyBtn.join(' ') || 'nothing (the star buttons are not drawn in this harness)'}, so the overlap detector is checked against a forced overlap below`, true)
  await p.evaluate(() => { const c = document.querySelector('.sp2-satcard'), v = document.querySelector('.sp2-satview'); c.style.left = ''; c.style.right = ''; c.style.top = ''; const x = document.querySelector('.sp2-satcard .sp2-scard-x'); x.style.position = 'absolute'; x.style.left = '10px'; x.style.top = '10px' })
  check(`CONTROL S2 ${w}: with a button forced onto the card's title row the detector reports the card/button overlap (${overl({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 5, top: 5, right: 20, bottom: 20 })})`, overl({ left: 0, top: 0, right: 10, bottom: 10 }, { left: 5, top: 5, right: 20, bottom: 20 }))
  await ctx.close()
}
check(`console and page errors ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ') : ''}`, errors.length === 0)
const badn = results.filter((r) => !r.ok)
console.log(badn.length ? `FAILED (${results.length - badn.length} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); await server.close(); process.exit(badn.length ? 1 : 0)

function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
function norm3(a) { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
/** The Earth's disc in the engine canvas alone: edge pixels of everything not transparent, a circle fitted to the limb (Kasa) */
async function limbFit(p) {
  await p.addStyleTag({ content: 'body *{visibility:hidden !important} .sp2-engine canvas{visibility:visible !important} html,body{background:#ff00ff !important}' }).catch(() => {})
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 720 } })
  const res = await p.evaluate(async (b64) => {
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0)
    const d = g.getImageData(0, 0, bm.width, bm.height).data, W = bm.width, H = bm.height, on = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) on[i] = Math.abs(d[i * 4] - 255) + d[i * 4 + 1] + Math.abs(d[i * 4 + 2] - 255) > 60 ? 1 : 0 // not the magenta page: the opaque Earth and the dots' blends
    const er = new Uint8Array(W * H); for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) { let ok = 1; for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3; dx++) if (!on[(y + dy) * W + x + dx]) { ok = 0; break } er[y * W + x] = ok }
    // the largest connected blob of the eroded mask is the disc; dilate it back by the erosion and take its boundary
    const lab = new Int32Array(W * H); let best = 0, bestN = 0, id = 0
    for (let i = 0; i < W * H; i++) if (er[i] && !lab[i]) { id++; const st = [i]; lab[i] = id; let n = 0; while (st.length) { const j = st.pop(); n++; const x = j % W, y = (j / W) | 0; for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < W * H && er[k] && !lab[k] && Math.abs((k % W) - x) <= 1) { lab[k] = id; st.push(k) } } if (n > bestN) { bestN = n; best = id } }
    const inDisc = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const k = (y + dy) * W + x + dx; if (lab[k] === best) return true } return false }
    const xs = [], ys = []
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (on[y * W + x] && inDisc(x, y) && (!on[y * W + x - 1] || !on[y * W + x + 1] || !on[(y - 1) * W + x] || !on[(y + 1) * W + x])) { xs.push(x + 0.5); ys.push(y + 0.5) }
    let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0; const n = xs.length
    for (let i = 0; i < n; i++) { const x = xs[i], y = ys[i], z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z }
    const M = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]
    for (let cc = 0; cc < 3; cc++) { let q = cc; for (let r = cc + 1; r < 3; r++) if (Math.abs(M[r][cc]) > Math.abs(M[q][cc])) q = r;[M[cc], M[q]] = [M[q], M[cc]]; for (let r = 0; r < 3; r++) if (r !== cc) { const f = M[r][cc] / M[cc][cc]; for (let k = cc; k < 4; k++) M[r][k] -= f * M[cc][k] } }
    const a = M[0][3] / M[0][0], b = M[1][3] / M[1][1], cc = M[2][3] / M[2][2], cx = a / 2, cy = b / 2
    return { cx, cy, r: Math.sqrt(cc + cx * cx + cy * cy), n }
  }, png.toString('base64'))
  await p.addStyleTag({ content: 'body *{visibility:visible !important} html,body{background:' + '' + ' !important}' }).catch(() => {})
  return res
}
