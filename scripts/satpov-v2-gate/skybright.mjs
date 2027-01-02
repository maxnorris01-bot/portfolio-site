// SatPOV v2 C1 gate (S0 measure, S1 check): star brightness of v2 against the old tool (v1, the bare engine in its Satellite view, ISS looking out), view by view.
//   PLAYWRIGHT_DIR=... node scripts/satpov-v2-gate/skybright.mjs [--out /tmp/c1/s0] [--check] [--control] [--dirs 4]
// For each v2 view state (the whole system, a planet focus, the Earth focus, a craft's planet) and each of N look directions the same sky is drawn by both: v2's sky layer alone (as that view's frame would draw it, with
// that view's own focus dim g) and v1's Satellite view turned to the same direction at the same field of view, both 1280 x 720 css px at pixel ratio 1, as PNG with every other element hidden.
// Reported per view: pixels above luminance 32, 64, 128 and 200, mean luminance, median (the floor), summed over the directions. --check: S1, counts above 64, 128 and 200 of v2 within +-10% of v1 in every view.
// --control: the same check with the earlier build's focus dim (0.35) put back by the settings, which must fail it.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), OUT = opt('--out', '/tmp/c1/s0'), CHECK = args.includes('--check'), CONTROL = args.includes('--control'), NDIR = +opt('--dirs', 4)
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
mkdirSync(OUT, { recursive: true })
const glow = readFileSync('/tmp/glow-o7.jpg')
const file = JSON.parse(readFileSync(`${root}/tests/fixtures/objects-stations-2026-10-10.json`, 'utf8')), objects = []
file.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}` }) })
const FIX = JSON.stringify({ schema_version: 1, run_id: 'f', ...file, generated_at_utc: new Date(Date.now() - 6 * 3600000).toISOString(), object_count: objects.length, objects })
const server = await createServer({ root, server: { port: 4602, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => { const u = r.request().url(), h = { 'access-control-allow-origin': '*' }; if (u.endsWith('/objects/current.json')) return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: FIX }); if (u.endsWith('glow-o7.jpg')) return r.fulfill({ status: 200, contentType: 'image/jpeg', headers: h, body: glow }); return r.fulfill({ status: 404, headers: h, body: '' }) })
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
await p.goto('http://127.0.0.1:4602/scripts/satpov-v2-gate/harness/skybright.html?t=2026-12-20T12:00:00Z', { waitUntil: 'load' })
await p.waitForFunction(() => window.M && window.V1 && window.V2, null, { timeout: 60000 })
await p.waitForFunction(() => window.V2.ready(), null, { timeout: 60000, polling: 300 }) // the sky chunk and its data
await p.evaluate(() => window.V1.ready()); await p.evaluate(() => window.V1.pov())
console.log('v1 glow loaded:', await p.evaluate(() => window.V1.glowOn())); await p.waitForTimeout(3000)
const D2R = Math.PI / 180

// directions near the zenith of the satellite (engine axes), found from the satellite view itself: the zenith and offsets of up to 40 degrees from it
const zen = await p.evaluate(() => window.V1.dir())
const OFFS = [[0, 0], [30, 10], [-30, 25], [10, -20], [-15, 35], [40, 0]].slice(0, NDIR)
const dirsAll = await p.evaluate(async ([z, offs]) => { const out = []; for (const [yw, pt] of offs) { await window.V1.look(z); window.engine.povNudge(yw, pt); await new Promise((r) => setTimeout(r, 300)); out.push({ e: window.V1.dir(), v2: window.V1.dirV2() }) } return out }, [zen, OFFS])
const dirsEngine = dirsAll.map((x) => x.e), dirsV2 = dirsAll.map((x) => x.v2)

const hideAllBut = async (cls) => { await p.addStyleTag({ content: 'body *{visibility:hidden !important} .__t{visibility:visible !important}' }); await p.evaluate((c) => { window.__target = c }, cls) }
const stats = (png) => p.evaluate(async (b64) => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); const d = g.getImageData(0, 0, bm.width, bm.height).data; const th = { 32: 0, 64: 0, 128: 0, 200: 0 }, hist = new Uint32Array(256); let s = 0; for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; s += l; hist[Math.min(255, Math.round(l))]++; for (const k of Object.keys(th)) if (l > +k) th[k]++ } let acc = 0, med = 0; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= d.length / 8) { med = k; break } } return { w: bm.width, h: bm.height, mean: s / (d.length / 4), median: med, above: th } }, png.toString('base64'))
const shot = async (sel, name) => {
  await p.evaluate((s) => { document.querySelector(s).classList.add('__t') }, sel); await p.waitForTimeout(250)
  const png = await p.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 720 }, timeout: 40000 }); writeFileSync(`${OUT}/${name}.png`, png); await p.evaluate((s) => document.querySelector(s).classList.remove('__t'), sel)
  return stats(png)
}
await p.addStyleTag({ content: 'body *{visibility:hidden !important} .__t{visibility:visible !important}' })

const VIEWS = [
  { id: 'system view', fov: 58.716, setup: 'system' },
  { id: 'planet view (Mars)', fov: 58.716, setup: ['Mars', 8] },
  { id: 'planet view (Jupiter, craft host)', fov: 58.716, setup: ['Jupiter', 10] },
  { id: 'Earth view', fov: 40, setup: ['Earth', 30] },
]
const sum = (a, b) => ({ mean: a.mean + b.mean, median: a.median + b.median, above: Object.fromEntries(Object.keys(a.above).map((k) => [k, a.above[k] + b.above[k]])) })
const zero = () => ({ mean: 0, median: 0, above: { 32: 0, 64: 0, 128: 0, 200: 0 } })
const rows = []
for (const v of VIEWS) {
  let t1 = zero(), t1b = zero(), t2 = zero(), t2s = zero(), gs = [], uni2 = null
  const f1 = await p.evaluate((f) => window.V1.setFov(f), v.fov)
  for (let k = 0; k < dirsEngine.length; k++) {
    const de = dirsEngine[k]
    const set = await p.evaluate(async ({ v, dv, CONTROL }) => {
      const M = window.M, el = Math.asin(-dv[1]), az = Math.atan2(-dv[2], -dv[0])
      const V = M.view; if (!window.__fovLocked) { V.setFov(v.fov); const orig = V.setFov; V.setFov = () => {}; window.__fovLocked = true; window.__setFov = orig } else window.__setFov.call(V, v.fov)
      M.reset()
      const earthLike = v.setup !== 'system', body = earthLike ? v.setup[0] : null, pl = body ? V.world.planets.find((q) => q.name === body) : null
      if (!earthLike) M.setState({ target: [0, 0, 0], dist: M.state.dist, az, el })
      else { M.setState({ target: pl.pos, dist: v.setup[1] * pl.radiusKm / 149597870.7, az, el }); M.draw(); M.focusAt(body, v.setup[1]) }
      const fr = window.V2.frame(), u = window.__sky.points.material.uniforms
      if (CONTROL) window.__sky.settings.backdrop.dim = 0.35 // the control: the focus dim of the earlier build, put back
      return { fr, dir: window.V2.dir(), uni: { limitMag: u.limitMag.value, grow: u.grow.value, dim: u.dim.value, bright: u.bright.value, glowGain: window.__sky.sphere.material.uniforms.gain.value, glowCap: window.__sky.sphere.material.uniforms.cap.value } }
    }, { v, dv: dirsV2[k], CONTROL })
    uni2 = set.uni; gs.push(+set.fr.g.toFixed(3))
    const err = await p.evaluate((d) => window.V1.look(d), de)
    await p.waitForTimeout(500)
    const uni1 = await p.evaluate(() => window.V1.sky())
    // v2: the sky alone (with and without the glow), v1: the satellite view
    const basis = await p.evaluate(() => window.V1.basisV2()), aspect = 1280 / 720
    const drawV2 = () => p.evaluate(([b, fov, asp]) => { window.V2.skyWith(b.f, b.u, fov, asp); return true }, [basis, v.fov, aspect])
    await drawV2()
    const s2 = await shot('#v2 canvas.sp2-canvas', `${v.id.replace(/\W+/g, '_')}-d${k}-v2`)
    await p.evaluate(([b, fov, asp]) => { window.__sky.sphere.visible = false; window.V2.skyWith(b.f, b.u, fov, asp) }, [basis, v.fov, aspect]); const s2s = await shot('#v2 canvas.sp2-canvas', `${v.id.replace(/\W+/g, '_')}-d${k}-v2-stars-only`); await p.evaluate(() => { window.__sky.sphere.visible = true })
    await p.evaluate(() => window.V1.bodies(true)); const s1b = await shot('#v1 canvas', `${v.id.replace(/\W+/g, '_')}-d${k}-v1-with-bodies`)
    await p.evaluate(() => window.V1.bodies(false)); const s1 = await shot('#v1 canvas', `${v.id.replace(/\W+/g, '_')}-d${k}-v1`); await p.evaluate(() => window.V1.bodies(true))
    t1 = sum(t1, s1); t1b = sum(t1b, s1b); t2 = sum(t2, s2); t2s = sum(t2s, s2s)
    if (k === 0) { v.glow1 = await p.evaluate(() => window.V1.glow()); v.uni1 = uni1; v.fov1 = f1; v.err = err }
  }
  v.uni2 = uni2; v.g = gs
  const n = dirsEngine.length, r = (o) => ({ mean: +(o.mean / n).toFixed(2), median: +(o.median / n).toFixed(1), above: o.above })
  rows.push({ id: v.id, fov: v.fov, v1: r(t1), v1bodies: r(t1b), v2: r(t2), v2stars: r(t2s), g: gs, uni1: v.uni1, glow1: v.glow1, uni2, look1Err: v.err })
}
for (const r of rows) {
  console.log(`\n${r.id}: fov ${r.fov} (v1 ${rows[0] && r.fov}), v2 focus factor g ${r.g.join('/')}; summed over ${dirsEngine.length} directions`)
  for (const [lab, o] of [['v1 (no bodies)', r.v1], ['v1 + bodies', r.v1bodies], ['v2', r.v2], ['v2 stars only', r.v2stars]]) console.log(`  ${lab.padEnd(14)} mean ${o.mean} median ${o.median}  above 32/64/128/200: ${o.above[32]}/${o.above[64]}/${o.above[128]}/${o.above[200]}`)
  console.log(`  v1 glow ${JSON.stringify(r.glow1)}; v1 uniforms ${JSON.stringify(r.uni1.uniforms)}; v2 uniforms ${JSON.stringify(r.uni2)}`)
}
writeFileSync(`${OUT}/rows.json`, JSON.stringify(rows, null, 1))
if (CHECK || CONTROL) {
  for (const r of rows) {
    const rat = [64, 128, 200].map((k) => r.v2.above[k] / r.v1.above[k]), ok = rat.every((x) => Math.abs(x - 1) <= 0.1)
    check(`S1 ${r.id}: pixels above 64/128/200 of v2 against v1 ${rat.map((x) => (x * 100).toFixed(1) + '%').join(' / ')} (within 90 to 110%)`, ok, `v1 ${r.v1.above[64]}/${r.v1.above[128]}/${r.v1.above[200]} v2 ${r.v2.above[64]}/${r.v2.above[128]}/${r.v2.above[200]}`)
  }
}
console.log(`page errors ${errs.length}${errs.length ? ' ' + errs.slice(0, 2).join(' | ') : ''}`)
const bad = results.filter((x) => !x.ok)
if (CHECK || CONTROL) console.log(bad.length ? `FAILED (${results.length - bad.length} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); await server.close(); process.exit(CONTROL ? (bad.length ? 0 : 1) : bad.length ? 1 : 0)
