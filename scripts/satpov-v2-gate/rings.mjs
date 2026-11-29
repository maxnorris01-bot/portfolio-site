// SatPOV v2 PR 5c gate (docs/satpov-v2-pr5c-rules.md): R2 landmark radii (shipped PNG colour and alpha, and the face-on render), R3 transparency
// ratio, R4 bands, shimmer and edge-on, R5 unlit side, on the rings harness.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/rings.mjs [--control] [--json file] [--shots dir]
// --control runs only R2's render read-back with the texture scaled 3% in radius (harness only) and R4's nearest-filter shimmer view;
// it exits 0 when the scaled texture FAILS R2, as required (the shimmer control is reported against the real run's numbers in step 2).
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const control = args.includes('--control')
// amendment 3: --unlit-shot <png> only renders the unlit face (30 deg opening) and saves a screenshot, for the before/after pair
const unlitShot = opt('--unlit-shot')
const PORT = 4463, T = '2026-01-01T00:00:00Z', TOL = 621
const AG = { 'C inner': 74658, 'B outer': 117507, 'Cassini Division (A inner)': 122340, 'Encke gap': 133410, 'A outer': 136780 }

/** The rules' landmark detectors on a profile sampled at r0 + i*step km (null = no sample). */
function detect(vals, r0, step, win = 3000) {
  const sm = vals.map((_, i) => { let s = 0, n = 0; for (let k = -3; k <= 3; k++) { const v = vals[i + k]; if (v != null) { s += v; n++ } } return n ? s / n : 0 })
  const at = (r) => Math.round((r - r0) / step), rOf = (i) => r0 + i * step, h = Math.max(1, Math.round(60 / step))
  const g = (i) => (sm[Math.min(sm.length - 1, i + h)] ?? 0) - (sm[Math.max(0, i - h)] ?? 0)
  const arg = (a, b, f) => { let bi = at(a), bv = -Infinity; for (let i = at(a); i <= at(b); i++) { const v = f(i); if (v > bv) { bv = v; bi = i } } return rOf(bi) }
  // amendment 1: the control's windows are +/-6,000 km (win), the real run's the locked +/-3,000
  const w = (r) => [r - win, r + win]
  const medR = (a, b) => { const v = []; for (let i = Math.max(0, at(a)); i <= Math.min(sm.length - 1, at(b)); i++) v.push(sm[i]); v.sort((x, y) => x - y); return v[v.length >> 1] ?? 0 }
  // amendment 2 (iteration 1): C inner = first radius where the profile exceeds 50% of the C ring's median; A inner = the last upward
  // crossing of the midpoint between the Division's and the inner A ring's medians
  const cHalf = 0.5 * medR(76000, 90000), mid = (medR(118500, 120500) + medR(123500, 125500)) / 2
  let cIn = w(74658)[1]; for (let i = Math.max(0, at(w(74658)[0])); i <= at(w(74658)[1]); i++) if (sm[i] > cHalf) { cIn = rOf(i); break }
  let aIn = w(122340)[0]; for (let i = Math.max(1, at(w(122340)[0])); i <= Math.min(sm.length - 1, at(w(122340)[1])); i++) if (sm[i - 1] < mid && sm[i] >= mid) aIn = rOf(i)
  const bOut = arg(...w(117507), (i) => -g(i)), aOut = arg(...w(136780), (i) => -g(i))
  const encke = arg(aIn + 500, aOut - 500, (i) => -sm[i])
  return { 'C inner': cIn, 'B outer': bOut, 'Cassini Division (A inner)': aIn, 'Encke gap': encke, 'A outer': aOut }
}
const judge = (found) => Object.entries(AG).map(([k, v]) => ({ landmark: k, agency: v, found: Math.round(found[k]), err: Math.round(found[k] - v), pass: Math.abs(found[k] - v) <= TOL }))

// R2 (a): the shipped PNG, decoded here (4096 x 1 RGBA, filter 0)
const png = readFileSync(join(root, 'public/textures/planets/saturn-rings.png'))
let p = 8, idat = []; while (p < png.length) { const len = png.readUInt32BE(p), type = png.toString('ascii', p + 4, p + 8); if (type === 'IDAT') idat.push(png.subarray(p + 8, p + 8 + len)); p += 12 + len }
const raw = inflateSync(Buffer.concat(idat)), NS = 4096, R0 = 72800, STEP = (141000 - 72800) / NS
const colL = [], alp = []
for (let i = 0; i < NS; i++) { const o = 1 + i * 4; colL.push(0.2126 * raw[o] + 0.7152 * raw[o + 1] + 0.0722 * raw[o + 2]); alp.push(raw[o + 3]) }
const r2a = control ? null : { colour: judge(detect(colL, R0 + STEP / 2, STEP)), alpha: judge(detect(alp, R0 + STEP / 2, STEP)) }

let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const dev = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], out = { control }
try {
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 1300 } })).newPage()
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/rings.html?t=${T}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.I, null, { timeout: 60000 })
  out.setup = await page.evaluate((s) => window.I.setup({ scale: s }), control ? 1.03 : 1)
  if (unlitShot) { await page.evaluate(() => window.I.unlitView()); await page.locator('canvas').screenshot({ path: unlitShot }); console.log(`unlit screenshot ${unlitShot}; errors ${errors.length}`); await browser.close(); await dev.close(); process.exit(errors.length ? 1 : 0) }
  out.r2b = judge(detect(await page.evaluate(() => window.I.faceOn()), 72800, 20, control ? 6000 : 3000))
  if (control) {
    await page.evaluate(() => window.I.setup({ scale: 1, nearest: true }))
    out.shimmerNearestLow = await page.evaluate(() => window.I.look(4))
  } else {
    const black = await page.evaluate(() => window.I.faceOn()), white = await page.evaluate(() => window.I.faceOn({ bg: 0xffffff }))
    const Tm = (a, b) => { const v = []; for (let i = 0; i < black.length; i++) { const r = 72800 + 20 * i; if (r >= a && r <= b && black[i] != null) v.push((white[i] - black[i]) / 255) } v.sort((x, y) => x - y); return v[v.length >> 1] }
    out.r3 = { tCassini: +Tm(118500, 121500).toFixed(3), tB: +Tm(100000, 110000).toFixed(3) }
    out.r3.ratio = +(out.r3.tCassini / Math.max(1e-3, out.r3.tB)).toFixed(2); out.r3.pass = out.r3.ratio >= 3
    const shot = async (name) => { if (opt('--shots')) await page.locator('canvas').screenshot({ path: join(opt('--shots'), name) }) }
    out.r4 = { low: await page.evaluate(() => window.I.look(4)) }; await shot('rings-low-tilt-4deg.png')
    out.r4.high = await page.evaluate(() => window.I.look(50)); await shot('rings-high-tilt-50deg.png')
    out.r4.edge = await page.evaluate(() => window.I.edgeOn()); await shot('rings-edge-on-0.2deg.png')
    // amendment 3: the nearest-filter shimmer control in the same run, then the mipmapped texture back
    await page.evaluate(() => window.I.setup({ scale: 1, nearest: true })); out.r4.nearestLow = await page.evaluate(() => window.I.look(4)); await page.evaluate(() => window.I.setup({ scale: 1 }))
    if (opt('--unlit-after')) { await page.evaluate(() => window.I.unlitView()); await page.locator('canvas').screenshot({ path: opt('--unlit-after') }) }
    const unlit = await page.evaluate(() => window.I.faceOn({ side: -window.I.lit })), med = (a, b, arr) => { const v = []; for (let i = 0; i < arr.length; i++) { const r = 72800 + 20 * i; if (r >= a && r <= b && arr[i] != null) v.push(arr[i]) } v.sort((x, y) => x - y); return v[v.length >> 1] }
    out.r5 = { litB: med(100000, 110000, black), unlitA: med(124000, 132000, unlit), unlitB: med(100000, 110000, unlit), unlitC: med(80000, 90000, unlit) }
    out.r5.pass = out.r5.unlitB < out.r5.unlitA && out.r5.unlitB < out.r5.unlitC && out.r5.unlitB < out.r5.litB && out.r5.unlitB >= 0.4 * out.r5.unlitA // amendment 4: B at least 40% of A
  }
  await page.context().close()
} finally { await browser.close(); await dev.close() }
out.r2a = r2a; out.errors = errors
const show = (t, rows) => { console.log(t); for (const r of rows) console.log(`  ${r.landmark.padEnd(28)} agency ${r.agency}  found ${r.found}  error ${r.err >= 0 ? '+' : ''}${r.err} km (limit ${TOL})  ${r.pass ? 'pass' : 'FAIL'}`) }
console.log(`setup: ${JSON.stringify(out.setup)}`)
if (r2a) { show('R2 (a) shipped PNG, colour:', r2a.colour); show('R2 (a) shipped PNG, alpha:', r2a.alpha) }
show(`R2 (b) face-on render${control ? ', CONTROL (texture scaled 3% in radius, windows +/-6,000 km, amendment 1)' : ''}:`, out.r2b)
if (control) for (const r of out.r2b) console.log(`  ${r.landmark.padEnd(28)} measured shift ${r.err >= 0 ? '+' : ''}${r.err} km, expected +${Math.round(0.03 * r.agency)} km`)
if (control) console.log(`R4 shimmer control (nearest, no mipmaps), low tilt: ${JSON.stringify(out.shimmerNearestLow)}`)
else {
  console.log(`R3 transmission: Cassini Division ${out.r3.tCassini}, B ring ${out.r3.tB}, ratio ${out.r3.ratio} (need >= 3)  ${out.r3.pass ? 'pass' : 'FAIL'}`)
  for (const k of ['low', 'high']) { const v = out.r4[k]; console.log(`R4 ${k} tilt ${v.tilt} deg: extrema ${v.extrema} (>= 20), sd ${v.sd} (>= 10), shimmer ${v.shimmer} (<= 3) over ${v.ringPixels} px  ${v.extrema >= 20 && v.sd >= 10 && v.shimmer <= 3 ? 'pass' : 'FAIL'}`) }
  const nr = out.r4.nearestLow, ratio = nr.shimmer / Math.max(1e-3, out.r4.low.shimmer)
  console.log(`R4 shimmer control (nearest, no mipmaps, 4 deg): ${nr.shimmer} over ${nr.ringPixels} px = ${ratio.toFixed(2)} x the real low-tilt ${out.r4.low.shimmer} (need >= 2)  ${ratio >= 2 ? 'control sees aliasing' : 'CONTROL TOO WEAK'}`)
  const e = out.r4.edge; console.log(`R4 edge-on: ring beyond limbs ${e.ringBeyondLimbs.join(', ')} (>= 8 above black), globe 0.3 R above centre ${e.globeWithRing} with ring vs ${e.globeNoRing} without  ${e.ringBeyondLimbs.every((v) => v != null && v >= 8) && Math.abs(e.globeWithRing - e.globeNoRing) <= 2 ? 'pass' : 'FAIL'}`)
  console.log(`R5 unlit face: A ${out.r5.unlitA}, B ${out.r5.unlitB} (${(100 * out.r5.unlitB / out.r5.unlitA).toFixed(1)}% of A, need >= 40), C ${out.r5.unlitC}; lit B ${out.r5.litB}  ${out.r5.pass ? 'pass' : 'FAIL'}`)
}
console.log(`errors ${errors.length}${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(out, null, 2))
const r2ok = out.r2b.every((r) => r.pass)
if (control) { console.log(r2ok ? 'CONTROL PASSES R2: STOP' : 'CONTROL FAILS R2, as required'); process.exit(r2ok ? 1 : 0) }
const ok = r2ok && r2a.colour.every((r) => r.pass) && r2a.alpha.every((r) => r.pass) && out.r3.pass && out.r5.pass && !errors.length
console.log(ok ? 'R2 R3 R5 PASS (R4 judged per line above)' : 'FAIL somewhere above'); process.exit(ok ? 0 : 1)
