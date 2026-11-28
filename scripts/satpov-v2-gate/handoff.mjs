// SatPOV v2 PR 4 gate (docs/satpov-v2-pr4-rules.md): the Earth hand-off to the globe engine.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/handoff.mjs [--control] [--json file] [--shots dir]
//   node scripts/satpov-v2-gate/handoff.mjs --serve      (E11 for Max: the harness with `vite dev` on 127.0.0.1:4463, fixture data)
// The bucket is answered from the fixture (tests/fixtures/objects-stations-2026-10-10.json, 15 records x 20 = 300, as in the seam test)
// by request interception; every other bucket request gets 404 and is listed.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', HARNESS = '/scripts/satpov-v2-gate/harness/handoff.html'
const shots = opt('--shots')
const startDev = async () => { const s = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await s.listen(); return s }
if (args.includes('--serve')) { await startDev(); console.log(`Harness on http://127.0.0.1:${PORT}${HARNESS}?mode=fps (Ctrl-C to stop)`); await new Promise(() => {}) }

// ---- the fixture (E10) ----
export function stubFile() {
  const file = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8'))
  const objects = []
  file.objects.forEach((o, i) => {
    for (let k = 0; k < 20; k++) {
      const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360
      const l2 = o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51)
      objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: l2 })
    }
  })
  return { ...file, objects }
}
const FIXTURE = JSON.stringify(stubFile()), stubbed = new Set()
export async function routeBucket(ctx, delayMs = 0) {
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', async (route) => {
    const url = route.request().url()
    if (url.endsWith('/objects/current.json')) { stubbed.add('objects/current.json (fixture, 300 records' + (delayMs ? `, delayed ${delayMs} ms` : '') + ')'); if (delayMs) await new Promise((r) => setTimeout(r, delayMs)); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE }) }
    stubbed.add(url.replace(/^.*tigris\.dev\//, '') + ' (404)')
    return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' })
  })
}

let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], report = {}, errors = { console: [], page: [] }
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null ? '-' : Number(x).toFixed(Math.abs(x) < 0.01 && x !== 0 ? 4 : 2))
const watch = (page) => { page.on('console', (m) => { if (m.type() === 'error') errors.console.push(m.text()) }); page.on('pageerror', (e) => errors.page.push(String(e))) }
const e3line = (r) => r ? `centre ${f2(r.centrePx)} px, diameter ${f2(r.diamPct)}% (v2 ${f2(r.v2?.d)} px, engine ${f2(r.engine?.d)} px), Sun ${f2(r.sunDeg)} deg, Moon ${f2(r.moonDeg)} deg, terminator (analytic) ${f2(r.termDeg)} deg, FOV ${f2(r.fovV2)}/${f2(r.fovEngine)}, same clock ${r.clockSame}, at ${f2(r.dist)} R` : 'no measurement'

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] })
const dev = await startDev()
// Draw calls per canvas (E7: engine draws counted from outside) and WebGL contexts alive (E2).
const INIT = () => {
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const fn of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) { const o = C?.prototype[fn]; if (o) C.prototype[fn] = function (...a) { this.canvas.__draws = (this.canvas.__draws || 0) + 1; return o.apply(this, a) } }
  const reg = new FinalizationRegistry(() => { window.__ctx.alive-- })
  window.__ctx = { alive: 0, created: 0, max: 0 }
  const g = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (t, ...r) {
    const c = g.call(this, t, ...r)
    if (c && /webgl/.test(t) && !this.__ctxCounted) { this.__ctxCounted = true; window.__ctx.alive++; window.__ctx.created++; window.__ctx.max = Math.max(window.__ctx.max, window.__ctx.alive); reg.register(this, 1); this.addEventListener('webglcontextlost', () => { if (!this.__lost) { this.__lost = true; window.__ctx.alive--; reg.unregister?.(this) } }) }
    return c
  }
}
const open = async (q, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts.ctx }), page = await ctx.newPage(); watch(page)
  await ctx.addInitScript(INIT)
  await routeBucket(ctx, opts.delay ?? 0)
  await page.goto(`${base}${HARNESS}?${q}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.M && window.HM, null, { timeout: 60000 })
  return { ctx, page }
}
try {
  if (!args.includes('--control')) {
    // ---- E3 in, E4, E5 (harness, fixture) ----
    const { ctx, page } = await open(`t=${T}`, { ctx: { hasTouch: false } })
    if (shots) { mkdirSync(shots, { recursive: true }); await page.evaluate(() => { window.__wantShots = true }) }
    const savePair = (r, tag) => { if (!shots || !r) return; for (const [k, f] of [['pngV2', `${tag}-v2-last.png`], ['pngEngine', `${tag}-engine.png`]]) if (r[k]) writeFileSync(join(shots, f), Buffer.from(r[k].split(',')[1], 'base64')); delete r.pngV2; delete r.pngEngine }
    const ready = await page.evaluate(() => window.HM.premount())
    const hin = await page.evaluate(() => window.HM.handIn())
    savePair(hin.e3, 'e3-in')
    report.handIn = hin
    const r = hin.e3
    check(`E3 in (25 R): ${e3line(r)}; jump ${f2(r?.centrePx)} px`, !!r && r.pass, `engine ready ${ready}`)
    const rd = hin.rampDots.filter((x) => x != null), fin = rd[rd.length - 1], steps = rd.slice(1).map((x, i) => Math.abs(x - rd[i])), maxStep = Math.max(0, steps.length ? Math.max(...steps) : 0, rd[0] ?? 0)
    check(`E4 dot ramp: dot-pixel count by frame ${rd.slice(0, 11).map((x) => x.toFixed(0)).join(', ')} ... final ${f2(fin)}; largest one-frame change ${f2(maxStep)} (limit final/6 = ${f2(fin / 6)}); orbit and grid line pixels in the last v2 frame ${r?.linePxLastV2}`, fin > 0 && maxStep <= fin / 6 && r?.linePxLastV2 === 0)
    check(`E5 spin at the hand-off: prime meridian ${f2(r?.spin?.spinDeg)} deg, pole ${f2(r?.spin?.poleDeg)} deg`, !!r && r.spin.spinDeg <= 0.01 && r.spin.poleDeg <= 0.01)
    // ---- E9 and E8 with the engine shown (landed at 4 R) ----
    const box = await page.locator('.sp2-engine canvas').boundingBox()
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2
    const dots = await page.evaluate(() => window.HM.nextEngineFrame((e, gl) => window.HM.analyse(window.HM.readGL(gl))?.dots ?? 0))
    const s0 = await page.evaluate(() => ({ e: window.HM.engineState(), v: JSON.parse(JSON.stringify(window.M.focus)) }))
    await page.mouse.move(cx - 100, cy + 150); await page.mouse.down(); await page.mouse.move(cx + 100, cy + 150, { steps: 10 }); await page.mouse.up()
    for (let i = 0; i < 30; i++) await page.evaluate(() => window.HM.raf())
    const s1 = await page.evaluate(() => ({ e: window.HM.engineState(), v: JSON.parse(JSON.stringify(window.M.focus)) }))
    // Iteration 1 (harness): pick before the wheel zoom (the first run zoomed in to 1.3 radii first, with no satellite left on screen).
    const sat = await page.evaluate(() => window.HM.satOnScreen())
    let picked = null
    if (sat) { await page.mouse.click(sat.x, sat.y); await page.waitForFunction((n) => document.querySelector('.sp2-satlabel')?.textContent === n, sat.name, { timeout: 3000 }).catch(() => {}); picked = await page.evaluate(() => ({ label: document.querySelector('.sp2-satlabel').hidden ? '' : document.querySelector('.sp2-satlabel').textContent, inspected: window.HM.engineState().inspected })) }
    await page.mouse.move(cx, cy + 150); for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -120)
    for (let i = 0; i < 30; i++) await page.evaluate(() => window.HM.raf())
    const s2 = await page.evaluate(() => window.HM.engineState())
    const above = await page.evaluate(() => ['.sp2-focus', '.sp2-back'].map((sel) => { const el = document.querySelector(sel), r = el.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el }))
    const moved = s1.e.pos.some((x, i) => Math.abs(x - s0.e.pos[i]) > 1e-6)
    check(`E9 engine view: dots ${f2(dots)}; drag moves the engine camera ${moved}; wheel ${f2(s1.e.fromCentre)} -> ${f2(s2.fromCentre)} R; pick "${sat?.name}" -> label "${picked?.label}" (inspected ${picked?.inspected}); focus list and Back above the engine ${above.join('/')}`, dots > 0 && moved && Math.abs(s2.fromCentre - s1.e.fromCentre) > 1e-3 && !!sat && picked?.label === sat.name && above.every(Boolean))
    check(`E8 engine shown: the drag moved the engine (${moved}) and not v2 (focus unchanged ${JSON.stringify(s1.v) === JSON.stringify(s0.v)})`, moved && JSON.stringify(s1.v) === JSON.stringify(s0.v))
    // momentum: fast drag released while moving, then setCameraPose at once
    await page.mouse.move(cx - 150, cy + 150); await page.mouse.down(); await page.mouse.move(cx + 150, cy + 150, { steps: 3 }); await page.mouse.up()
    const mom = await page.evaluate(async () => {
      const e = window.M.earth.engine, P = [0, 1.5, 4.5]
      e.setCameraPose(P, [0, 1, 0], [0, 0, 0])
      for (let k = 0; k < 20; k++) await window.HM.nextEngineFrame(() => 0)
      const q = e.camera.position.toArray(), a = Math.acos(Math.min(1, (q[0] * P[0] + q[1] * P[1] + q[2] * P[2]) / (Math.hypot(...q) * Math.hypot(...P)))) * 180 / Math.PI
      return { deg: a }
    })
    check(`E8 momentum: a pose set right after a fast drag stays put (${f2(mom.deg)} deg after 20 frames)`, mom.deg <= 0.01)
    // ---- E7 / E3 out by Back (with a selection) ----
    if (sat) { const s3 = await page.evaluate(() => window.HM.satOnScreen()); if (s3) await page.mouse.click(s3.x, s3.y) }
    const insBefore = await page.evaluate(() => window.HM.engineState().inspected)
    const bo = await page.evaluate(() => window.HM.backOut())
    savePair(bo.e3, 'e3-out-back')
    const d0 = await page.evaluate(() => window.HM.engineState().draws); await page.waitForTimeout(1000); const d1 = await page.evaluate(() => window.HM.engineState().draws)
    check(`E7/E3 out by Back: ${e3line(bo.e3)}; selection ${insBefore} -> ${bo.inspectedAfter}; engine draws over 1 s once paused ${d1 - d0}`, !!bo.e3 && bo.e3.pass && bo.inspectedAfter === null && d1 - d0 === 0)
    report.backOut = bo
    // keep/reset after a second hand-in
    await page.evaluate(() => { window.__wantShots = false })
    const hin2 = await page.evaluate(() => window.HM.handIn())
    const st2 = await page.evaluate(() => window.HM.engineState())
    report.keep = st2
    check(`E7 kept across the return: mode ${st2.mode}, clock ${new Date(st2.simMs).toISOString()}, selection ${st2.inspected} (cleared by Back); second hand-in ${e3line(hin2.e3)}`, st2.mode === 'globe' && Math.abs(st2.simMs - Date.parse(T)) < 1 && st2.inspected === null && !!hin2.e3 && hin2.e3.pass)
    // ---- E3 out by zooming out in the engine ----
    await page.evaluate(() => window.HM.captureAll(true))
    await page.mouse.move(cx, cy + 150)
    for (let i = 0; i < 120 && (await page.evaluate(() => window.M.earth.shown)); i++) { await page.mouse.wheel(0, 400); await page.evaluate(() => window.HM.raf()) }
    const zo = await page.evaluate(() => window.HM.afterZoomOut()); await page.evaluate(() => window.HM.captureAll(false))
    report.zoomOut = zo
    check(`E7/E3 out by zoom (27 R): ${e3line(zo.e3)}; v2 focus ${zo.focus?.body} at ${f2(zo.focus?.dist)} R`, !!zo.e3 && zo.e3.pass)
    // E8 with v2 shown
    const v0 = await page.evaluate(() => ({ e: window.HM.engineState().pos, v: JSON.parse(JSON.stringify(window.M.focus)) }))
    await page.mouse.move(cx - 100, cy + 150); await page.mouse.down(); await page.mouse.move(cx + 100, cy + 150, { steps: 10 }); await page.mouse.up()
    const v1 = await page.evaluate(() => ({ e: window.HM.engineState().pos, v: JSON.parse(JSON.stringify(window.M.focus)) }))
    check(`E8 v2 shown: the drag moved v2 (${JSON.stringify(v1.v) !== JSON.stringify(v0.v)}) and not the engine (${v1.e.every((x, i) => x === v0.e[i])})`, JSON.stringify(v1.v) !== JSON.stringify(v0.v) && v1.e.every((x, i) => x === v0.e[i]))
    // E9: the focus list while the engine is shown: zoom back in (hand-in), choose Mars, then Back
    for (let i = 0; i < 60 && !(await page.evaluate(() => window.M.earth.shown)); i++) { await page.mouse.wheel(0, -400); await page.evaluate(() => window.HM.raf()) }
    const shownAgain = await page.evaluate(() => window.M.earth.shown)
    await page.selectOption('.sp2-focus', 'Mars'); await page.evaluate(() => { while (window.M.flying) { window.__T += 1000 / 60; window.M.draw() } })
    const fm = await page.evaluate(() => ({ focus: window.M.focus?.body, shown: window.M.earth.shown }))
    await page.click('.sp2-back'); await page.evaluate(() => { while (window.M.flying) { window.__T += 1000 / 60; window.M.draw() } })
    const fb = await page.evaluate(() => ({ focus: window.M.focus }))
    check(`E9 the list over the engine: zoom-in hand-in ${shownAgain}; Mars chosen -> focus ${fm.focus}, engine shown ${fm.shown}; Back -> ${fb.focus ? 'focused' : 'solar'}`, shownAgain && fm.focus === 'Mars' && !fm.shown && !fb.focus)
    await ctx.close()
    // ---- E6: data delayed 3 s, no pre-mount ----
    const d = await open(`t=${T}`, { delay: 3000 })
    const h6 = await d.page.evaluate(() => window.HM.handIn({ timeoutMs: 20000 }))
    report.slow = h6
    const rd6 = h6.rampDots.filter((x) => x != null), fin6 = rd6[rd6.length - 1], st6 = Math.max(0, ...rd6.slice(1).map((x, i) => Math.abs(x - rd6[i])), rd6[0] ?? 0)
    check(`E6 slow engine (3 s): flight ended at ${(h6.flightEndedMs / 1000).toFixed(1)} s, hand-in at frame ${h6.inFrame} after ${(h6.ms / 1000).toFixed(1)} s; ${e3line(h6.e3)}; ramp largest step ${f2(st6)} of final ${f2(fin6)}`, !!h6.e3 && h6.e3.pass && h6.flightEndedMs !== null && h6.flightEndedMs <= 10000 && fin6 > 0 && st6 <= fin6 / 6)
    await d.ctx.close()
  }
  if (args.includes('--control')) {
    const { ctx, page } = await open(`t=${T}`)
    const ready = await page.evaluate(() => window.HM.premount())
    const r = await page.evaluate(() => window.HM.handIn({ control: true }))
    report.control = r
    check(`E3 CONTROL (no camera matching) FAILS as required: ${e3line(r.e3)} (engine ready ${ready}, hand-in at frame ${r.inFrame})`, !!r.e3 && !r.e3.pass)
    await ctx.close()
  }
} finally { await dev.close() }
await browser.close()
const bad = results.filter((r) => !r.ok)
console.log(`\nstubbed: ${[...stubbed].join('; ') || 'none'}\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report, errors, stubbed: [...stubbed] }, null, 2))
process.exit(bad.length ? 1 : 0)
