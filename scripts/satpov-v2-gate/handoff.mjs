// SatPOV v2 PR 4 gate (docs/satpov-v2-pr4-rules.md): the Earth hand-off to the globe engine.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/handoff.mjs [--control] [--json file] [--shots dir]
//   node scripts/satpov-v2-gate/handoff.mjs --serve      (E11 for Max: the harness with `vite dev` on 127.0.0.1:4463, fixture data)
// The bucket is answered from the fixture (tests/fixtures/objects-stations-2026-10-10.json, 15 records x 20 = 300, as in the seam test)
// by request interception; every other bucket request gets 404 and is listed.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', HARNESS = '/scripts/satpov-v2-gate/harness/handoff.html'
// L1: the real page offers the top navigation row by default (chips and Navigate here); the harness and ?nav=select offer the drop-down.
const pickBody = async (page, body) => { if (await page.locator('.sp2-focus').count()) return page.selectOption('.sp2-focus', body); await page.locator('button.sp2-chip', { hasText: new RegExp(`^${body}$`) }).click(); await page.locator('.sp2-navigate').click() }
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
    if (c && /webgl/.test(t) && !this.__ctxCounted) { this.__ctxCounted = true; window.__ctx.alive++; window.__ctx.created++; window.__ctx.max = Math.max(window.__ctx.max, window.__ctx.alive); reg.register(this, 1, this); this.addEventListener('webglcontextlost', () => { if (!this.__lost) { this.__lost = true; window.__ctx.alive--; reg.unregister(this) } }) /* round 2: unregister token, so a released context is not counted down twice */ }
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
  if (args.includes('--round2')) {
    // ---- Round 2 (Max): Back diagnostic without and with a pick, zoom-out with dots hidden, amended ramp, E6, E7 ----
    const { ctx, page } = await open(`t=${T}`)
    if (shots) { mkdirSync(shots, { recursive: true }); await page.evaluate(() => { window.__wantShots = true }) }
    await page.evaluate(() => window.HM.premount())
    const hin = await page.evaluate(() => window.HM.handIn())
    if (shots && hin.e3) for (const [k, f] of [['pngV2', 'r2-in-v2-last.png'], ['pngEngine', 'r2-in-engine.png']]) if (hin.e3[k]) writeFileSync(join(shots, f), Buffer.from(hin.e3[k].split(',')[1], 'base64'))
    await page.evaluate(() => { window.__wantShots = false })
    const ramp = (rd) => { const fin = rd[rd.length - 1], st = Math.max(rd[0], ...rd.slice(1).map((x, i) => Math.abs(x - rd[i]))); return { fin, st, pass: fin > 0 && st <= fin / 6 } }
    const r1 = hin.e3, rr = ramp(r1.rampDiff)
    check(`E3 in: ${e3line(r1)}`, r1.pass)
    check(`E4 (amendment 1) dot amount by frame ${r1.rampDiff.slice(0, 10).map((x) => x.toFixed(1)).join(', ')} ... final ${f2(rr.fin)}; largest change ${f2(rr.st)} (limit ${f2(rr.fin / 6)}); orbit/grid line pixels in the last v2 frame ${r1.linePxLastV2}`, rr.pass && r1.linePxLastV2 === 0)
    // Back, no pick
    const b1 = await page.evaluate(() => window.HM.backDiag())
    report.backNoPick = b1
    console.log('DIAG  Back, no pick: ' + JSON.stringify({ engine: b1.engine, engineAfter: b1.engineAfter, v2: b1.v2, framesToSwap: b1.framesToSwap }))
    check(`E3/E7 out by Back, no pick: ${e3line(b1.e3)}`, b1.e3.pass)
    const d0 = await page.evaluate(() => window.HM.engineState().draws); await page.evaluate(() => new Promise((r) => setTimeout(r, 1000))); const d1 = await page.evaluate(() => window.HM.engineState().draws)
    // Back after a pick
    await page.evaluate(() => window.HM.handIn())
    const sat = await page.evaluate(() => window.HM.satOnScreen())
    if (sat) { await page.mouse.click(sat.x, sat.y); await page.waitForFunction((nm) => document.querySelector('.sp2-satlabel')?.textContent === nm, sat.name, { timeout: 3000 }).catch(() => {}); for (let i = 0; i < 100; i++) await page.evaluate(() => window.HM.raf()) }
    const b2 = await page.evaluate(() => window.HM.backDiag())
    report.backPick = b2
    console.log('DIAG  Back after a pick: ' + JSON.stringify({ engine: b2.engine, engineAfter: b2.engineAfter, v2: b2.v2, framesToSwap: b2.framesToSwap, picked: sat?.name }))
    const label = await page.evaluate(() => document.querySelector('.sp2-satlabel').hidden)
    check(`E3/E7 out by Back after picking "${sat?.name}": ${e3line(b2.e3)}; label hidden after Back ${label}; engine draws in 1 s after the first Back ${d1 - d0}`, b2.e3.pass && label && d1 - d0 === 0)
    // zoom-out
    await page.evaluate(() => window.HM.handIn())
    const z = await page.evaluate(() => window.HM.zoomDiag())
    report.zoom = z
    console.log(`DIAG  zoom-out, same camera: dots hidden ${e3line(z.dotsHidden)} | dots shown ${e3line(z.dotsShown)}`)
    check(`E3/E7 out by zoom (engine's last frame, dots ramped out): ${e3line(z.last)}`, !!z.last && z.last.pass)
    await ctx.close()
    // E6
    const d = await open(`t=${T}`, { delay: 3000 })
    const h6 = await d.page.evaluate(() => window.HM.handIn({ timeoutMs: 20000 }))
    const r6 = ramp(h6.e3?.rampDiff ?? [0])
    report.slow = { ...h6, e3: h6.e3 && { ...h6.e3, pngV2: undefined, pngEngine: undefined } }
    check(`E6 slow engine (3 s): flight ended ${(h6.flightEndedMs / 1000).toFixed(1)} s; ${e3line(h6.e3)}; amended ramp final ${f2(r6.fin)}, largest change ${f2(r6.st)}`, !!h6.e3 && h6.e3.pass && h6.flightEndedMs <= 10000 && r6.pass)
    await d.ctx.close()
  }
  if (!args.includes('--control') && !args.includes('--skip-harness') && !args.includes('--round2')) {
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
    // ---- Moons A amendment 1 (M8): Show moons from the engine view, and Hide moons back into it ----
    {
      const o2 = await open(`t=${T}`, { ctx: { hasTouch: false } }), pg = o2.page
      await pg.evaluate(() => window.HM.premount()); await pg.evaluate(() => window.HM.handIn())
      const sm = await pg.evaluate(async () => {
        const M = window.M, cam = await import('/src/satpov2/camera.ts'), wl = await import('/src/satpov2/world.ts'), w = wl.computeFocusWorld(wl.clockFrom(location.search))
        let a = 0; for (const t of w.satellites.filter((x) => x.host === 'Earth')) for (const v of t.track) a = Math.max(a, Math.hypot(...v))
        const fit = cam.moonFitDistance(a / (w.planets.find((x) => x.name === 'Earth').radiusKm / 149597870.7), M.size.w, M.size.h)
        const before = M.earth.shown, btn = document.querySelector('.sp2-moons'), vis = !btn.hidden
        const run = async (until) => { for (let i = 0; i < 1500 && !until(); i++) { window.__T += 1000 / 60; await window.HM.raf(); M.draw() } return until() }
        btn.click(); const outOk = await run(() => !M.earth.shown && !M.flying && M.focus && M.focus.dist > 100)
        const out = { dist: M.focus?.dist, shown: M.earth.shown, label: btn.textContent }
        btn.click(); const inOk = await run(() => M.earth.shown && !M.flying)
        return { before, vis, fit, outOk, out, inOk, back: { shown: M.earth.shown, label: btn.textContent, dist: M.focus?.dist } }
      })
      check(`M8 at Earth with the engine shown: Show moons leaves the engine and lands within 1% of the framing distance; Hide moons returns into the engine`, sm.before && sm.vis && sm.outOk && Math.abs(sm.out.dist / sm.fit - 1) <= 0.01 && !sm.out.shown && sm.out.label === 'Hide moons' && sm.inOk && sm.back.shown && sm.back.label === 'Show moons', JSON.stringify(sm))
      await o2.ctx.close()
    }
    // ---- L2 S5: the star backdrop is not drawn while the globe engine shows, its credit is hidden, and both return on Back ----
    {
      const o3 = await open(`t=${T}`, { ctx: { hasTouch: false } }), pg = o3.page
      await pg.waitForFunction(() => window.M?.view?.layers?.sky, null, { timeout: 60000 }).catch(() => {})
      const r = await pg.evaluate(async () => {
        const M = window.M, s = M.view.layers.sky; if (!s) return { none: true }
        let n = 0; const d = s.draw; s.draw = (...a) => { n++; return d.apply(s, a) }
        await window.HM.premount(); await window.HM.handIn()
        const atIn = n, shown = M.earth.shown; for (let i = 0; i < 20; i++) await window.HM.raf()
        const during = n - atIn, creditIn = getComputedStyle(document.querySelector('.sp2-skycredit')).display
        M.back(); while (M.flying || M.earth.shown) { window.__T += 1000 / 60; M.draw(); await window.HM.raf() }
        for (let i = 0; i < 5; i++) { window.__T += 1000 / 60; M.draw() }
        return { shown, during, creditIn, after: n - atIn - during, creditBack: getComputedStyle(document.querySelector('.sp2-skycredit')).display }
      })
      // A2 amendment (labelled, replaces the L2 S5 rule): the engine's canvas is transparent and v2 keeps drawing its sky under it, so the sky IS drawn while the engine shows (draws in 20 frames above 0) and its credit stays; both are still there after Back. Failing control: the PR 6 behaviour (0 draws, credit hidden) fails this, shown by earthlook.mjs CONTROL E2.
      check('S5 (amended for A2) the star backdrop keeps drawing under the transparent engine canvas its credit stays (v2 redraws it only when the pose changes, so no draw count is asked for), and both are there after Back', !r.none && r.shown && r.creditIn !== 'none' && r.after > 0 && r.creditBack !== 'none', JSON.stringify(r))
      await o3.ctx.close()
    }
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

// ---- preview builds: E2 lifecycle, E13 layout (flag on), E1 old tab (main vs branch, flag off), E10 real-data smoke (4173) ----
const serve = async (dir, port) => {
  const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dir, '--host', port === 4173 ? 'localhost' : '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' })
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://${port === 4173 ? 'localhost' : '127.0.0.1'}:${port}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  return srv
}
// Moons A probe change (labelled): Earth now lands at its outermost moon orbit, outside the 25 R hand-in, so these probes wheel in as a user does until the engine is shown.
const intoEngine = async (page) => {
  const box = await page.locator('.sp2-canvas').boundingBox()
  await page.waitForFunction(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible', null, { timeout: 8000 }).catch(() => {}) // already inside the hand-in: nothing to do
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible')) return
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, -300); await page.waitForTimeout(150)
  }
}
const pv = opt('--preview')
if (pv) {
  const srv = await serve(pv, PORT)
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(); watch(page)
    await ctx.addInitScript(INIT); await routeBucket(ctx)
    const cdp = await ctx.newCDPSession(page)
    const gc = async () => { for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.evaluate(() => new Promise((r) => setTimeout(r, 50))) } }
    await page.goto(`${base}/?t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('main'); await gc()
    const start = await page.evaluate(() => ({ alive: window.__ctx.alive, heap: performance.memory.usedJSHeapSize }))
    const per = []
    for (let c = 0; c < 5; c++) {
      await page.getByRole('link', { name: 'SatPOV v2', exact: true }).first().click(); await page.waitForSelector('.sp2-canvas')
      await pickBody(page, 'Earth'); await intoEngine(page)
      const ok = await page.waitForFunction(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible', null, { timeout: 30000 }).then(() => true, () => false)
      const inV = await page.evaluate(() => ({ alive: window.__ctx.alive, created: window.__ctx.created, engines: document.querySelectorAll('.sp2-engine canvas').length }))
      await page.getByRole('link', { name: 'Home', exact: true }).first().click(); await page.waitForSelector('.home-title, .home-slot-live')
      per.push({ ok, ...inV, engineLeft: await page.evaluate(() => document.querySelectorAll('.sp2-engine').length) })
    }
    await gc(); await page.evaluate(() => new Promise((r) => setTimeout(r, 300))); await gc()
    const end = await page.evaluate(() => ({ alive: window.__ctx.alive, max: window.__ctx.max, created: window.__ctx.created, heap: performance.memory.usedJSHeapSize }))
    report.e2 = { start, end, per }
    const growth = (end.heap / start.heap - 1) * 100
    check(`E2 five cycles: hand-off each time ${per.map((x) => x.ok).join('/')}; engines per visit ${per.map((x) => x.engines).join('/')}, removed on leaving ${per.every((x) => x.engineLeft === 0)}; contexts max alive ${end.max}, start ${start.alive} -> end ${end.alive} after GC (created ${end.created}); heap ${(start.heap / 1e6).toFixed(1)} -> ${(end.heap / 1e6).toFixed(1)} MB (${growth.toFixed(1)}%)`, per.every((x) => x.ok && x.engines === 1 && x.engineLeft === 0) && end.max <= 2 && end.alive === start.alive && growth <= 20)
    await ctx.close()
    for (const [w, h] of [[1280, 720], [390, 844]]) {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: shots ? 640 / w : 1 }), pg = await c2.newPage(); watch(pg); await routeBucket(c2)
      await pg.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await pg.waitForSelector('.sp2-canvas'); await pg.selectOption('.sp2-focus', 'Earth'); await intoEngine(pg)
      await pg.waitForFunction(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible', null, { timeout: 30000 }).catch(() => {})
      await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) })
      const L = await pg.evaluate(() => {
        const v = document.querySelector('.sp2-view').getBoundingClientRect(), e = document.querySelector('.sp2-engine canvas')?.getBoundingClientRect(), pg = document.querySelector('.sp2-page')
        const items = [...document.querySelectorAll('.sp2-bar > *')].filter((x) => !x.hidden).map((x) => x.getBoundingClientRect())
        const inside = (r) => r.left >= v.left - 1 && r.right <= v.right + 1 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1
        return { engine: e && [Math.round(e.width), Math.round(e.height)], engineIn: !!e && inside(e), ctl: items.length, ctlIn: items.every(inside), pageScroll: pg.scrollWidth - pg.clientWidth, shown: document.querySelector('.sp2-engine').style.visibility }
      })
      check(`E13 ${w}x${h} (engine ${L.shown}): engine canvas ${L.engine?.join('x')} inside the view ${L.engineIn}; ${L.ctl} controls inside ${L.ctlIn}; v2 page sideways scroll ${L.pageScroll}`, L.shown === 'visible' && L.engineIn && L.ctlIn && L.pageScroll <= 0)
      if (shots) await pg.screenshot({ path: join(shots, `preview-earth-${w}.png`) })
      await c2.close()
    }
  } finally { srv.kill() }
}
const old = opt('--oldtab')
if (old) {
  const outcome = {}
  for (const [tag, dir] of old.split(',').map((x, i) => [i ? 'branch' : 'main', x])) {
    const srv = await serve(dir, PORT)
    try {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(); watch(page); await routeBucket(ctx)
      await page.goto(`${base}/satellite-conjunction-screening`, { waitUntil: 'load' })
      // Gate crash fix before E1's first result: the page has hidden canvases; use the largest visible one (the globe).
      await page.waitForFunction(() => [...document.querySelectorAll('canvas')].some((c) => c.getBoundingClientRect().width > 300), null, { timeout: 30000 })
      await page.evaluate(() => new Promise((r) => setTimeout(r, 2000)))
      const idx = await page.evaluate(() => { const cs = [...document.querySelectorAll('canvas')]; let b = 0; cs.forEach((c, i) => { if (c.getBoundingClientRect().width * c.getBoundingClientRect().height > cs[b].getBoundingClientRect().width * cs[b].getBoundingClientRect().height) b = i }); return b })
      const box = await page.evaluate((i) => { const r = document.querySelectorAll('canvas')[i].getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height } }, idx)
      const png = await page.screenshot({ clip: box })
      const found = await page.evaluate(async ({ b64, w, h }) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data, lum = (x, y) => { const o = (y * c.width + x) * 4; return 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2] }
        let dots = 0, best = null
        for (let y = 3; y < c.height - 3; y += 1) for (let x = 3; x < c.width - 3; x += 1) {
          const L = lum(x, y); if (L < 200) continue
          if (lum(x + 3, y) < 60 && lum(x - 3, y) < 60 && lum(x, y + 3) < 60 && lum(x, y - 3) < 60) { dots++; const dc = Math.hypot(x - c.width / 2, y - c.height / 2); if (!best || dc < best.dc) best = { x, y, dc } }
        }
        return { dots, best, sx: w / c.width, sy: h / c.height }
      }, { b64: png.toString('base64'), w: box.width, h: box.height })
      let named = false
      if (found.best) { await page.mouse.click(box.x + found.best.x * found.sx, box.y + found.best.y * found.sy); named = await page.waitForFunction(() => / #\d+/.test(document.body.innerText), null, { timeout: 4000 }).then(() => true, () => false) }
      outcome[tag] = { loaded: found.dots > 0, dots: found.dots, named }
      await ctx.close()
    } finally { srv.kill() }
  }
  report.e1 = outcome
  check(`E1 old tab, identical script: main ${JSON.stringify(outcome.main)}; branch ${JSON.stringify(outcome.branch)}`, outcome.main.loaded && outcome.branch.loaded && outcome.main.named === outcome.branch.named && outcome.main.loaded === outcome.branch.loaded)
}
const sm = opt('--smoke')
if (sm) {
  const srv = await serve(sm, 4173)
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage()
    const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', (e) => errs.push(String(e)))
    let count = null
    page.on('response', async (r) => { if (r.url().endsWith('/objects/current.json')) { try { count = (await r.json()).objects.length } catch { count = -1 } } })
    await page.goto('http://localhost:4173/satpov-v2', { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
    await pickBody(page, 'Earth')
    const ok = await page.waitForFunction(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible', null, { timeout: 60000 }).then(() => true, () => false)
    report.smoke = { count, ok, errs }
    check(`E10 real-data smoke (localhost:4173, real bucket): ${count} objects; hand-off ${ok}; errors ${errs.length}`, count >= 15000 && ok && errs.length === 0, errs.slice(0, 2).join(' | '))
    await ctx.close()
  } finally { srv.kill() }
}
await browser.close()
const bad = results.filter((r) => !r.ok)
console.log(`\nstubbed: ${[...stubbed].join('; ') || 'none'}\n${results.length - bad.length} of ${results.length} checks passed`)
if (!args.includes('--control')) check(`errors over all fixture runs: ${errors.console.length} console, ${errors.page.length} page`, !errors.console.length && !errors.page.length, [...errors.console, ...errors.page].slice(0, 3).join(' | '))
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report, errors, stubbed: [...stubbed] }, null, 2))
process.exit(bad.length ? 1 : 0)
