// SatPOV v2 PR 3 gate (docs/satpov-v2-pr3-rules.md): F1 to F9 on the harness page, F9 ownership and F12 on a flag-on preview build.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/focus.mjs [--control] [--preview <flag-on dist>] [--shots dir] [--json file]
//   node scripts/satpov-v2-gate/focus.mjs --serve        (F10 for Max: serves the harness with `vite dev` on 127.0.0.1:4463 until Ctrl-C)
// --control runs only the controls: F2's float32 cells (real and sabotage), the naive build's Earth flight (F3), and the sabotage build's
// hand-off jumps (reported, not gated). It exits 0 when every gating control FAILS as required.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', HARNESS = '/scripts/satpov-v2-gate/harness/focus.html'
const shots = opt('--shots')
const startDev = async () => { const s = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); return s }
if (args.includes('--serve')) { await startDev(); console.log(`Harness on http://127.0.0.1:${PORT}${HARNESS}?mode=fps (Ctrl-C to stop)`); await new Promise(() => {}) }

let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }

const results = [], report = {}, errors = { console: [], page: [] }
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null ? '-' : Number(x).toFixed(Math.abs(x) < 0.01 && x !== 0 ? 4 : 2))
const watch = (page) => { page.on('console', (m) => { if (m.type() === 'error') errors.console.push(m.text()) }); page.on('pageerror', (e) => errors.page.push(String(e))) }
const flightLine = (r) => `${r.body} ${r.kind}: lost ${r.lost}, max step err ${f2(r.maxStepErr)} px, hand-offs ${r.handoffs} (max jump ${f2(r.maxHandJump)} px), >3x median ${r.over3x}, pops ${r.pops}`

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const dev = await startDev()
const open = async (q, viewport = { width: 700, height: 420 }, extra = {}) => {
  const ctx = await browser.newContext({ viewport, ...extra }), page = await ctx.newPage(); watch(page)
  await page.goto(`${base}${HARNESS}?${q}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.F || window.M, null, { timeout: 60000 })
  return { ctx, page }
}
try {
  const { ctx, page } = await open(`t=${T}`)
  if (args.includes('--f3-centre')) {
    // Amendment 1: the F3 diagnostic only (probe at the body's centre, globes hidden). Not a rescore of F3.
    const rows = []
    for (const n of await page.evaluate(() => window.F.names)) rows.push(await page.evaluate((b) => window.F.flightCentre(b), n))
    report.f3centre = rows
    for (const r of rows) console.log(`  ${r.body.padEnd(8)} lost ${r.lost}, worst step err ${f2(r.maxStepErr)} px, median step ${f2(r.medianStep)} px, max step ${f2(r.maxStep)} px, >3x windowed median ${r.over3x}, pops ${r.pops}; hand-offs: ${r.jumps.map((j) => `${j.events} @${j.frame} ${j.jump == null ? 'lost' : f2(j.jump) + ' px'}`).join('; ')}${r.pass ? '' : '  OVER LIMITS'}`)
    const js = rows.flatMap((r) => r.jumps)
    check(`F3 diagnostic (amendment 1): ${rows.filter((r) => r.pass).length} of 9 within the F3 limits; lost ${rows.reduce((a, r) => a + r.lost, 0)}; worst step err ${f2(Math.max(...rows.map((r) => r.maxStepErr)))} px; ${js.length} hand-offs, worst jump ${f2(Math.max(...js.map((j) => j.jump ?? Infinity)))} px; pops ${rows.reduce((a, r) => a + r.pops, 0)}`, rows.every((r) => r.pass))
    await ctx.close(); await dev.close(); await browser.close()
    if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report }, null, 2))
    process.exit(results.every((r) => r.ok) ? 0 : 1)
  }
  // ---- controls ----
  const real = await page.evaluate(() => window.F.f2('real', true)), sab = await page.evaluate(() => window.F.f2('sabotage', true))
  report.control = { real, sab }
  for (const r of real) console.log(`  real     ${r.body} ${r.cell}: drift ${f2(r.drift)} px, err ${f2(r.err)} px ${r.pass ? 'pass' : 'FAIL'}`)
  for (const r of sab) console.log(`  sabotage ${r.body} ${r.cell}: drift ${f2(r.drift)} px, err ${f2(r.err)} px ${r.pass ? 'pass' : 'FAIL'}`)
  check(`F2 control: the float32 sabotage FAILS at a 0.5-radii cell (${sab.map((r) => `${r.body} ${f2(r.err)} px`).join(', ')}) and the real build passes them (${real.map((r) => `${r.body} ${f2(r.err)} px`).join(', ')})`, sab.some((r) => !r.pass && r.err > 1) && real.every((r) => r.pass))
  const naive = await page.evaluate(() => window.F.flight('Earth', 'naive')); report.naive = naive
  check(`F3 naive control FAILS the Earth flight as required (${flightLine(naive)})`, naive.lost > 0 || naive.maxStepErr > 1 || naive.over3x > 0)
  const sabJ = []
  for (const n of ['Earth', 'Uranus', 'Neptune', 'Moon']) sabJ.push(await page.evaluate((b) => window.F.flight(b, 'sabotage'), n))
  report.sabotageFlights = sabJ
  console.log('INFO  sabotage hand-off jumps (not gated, see the rules deviation):\n' + sabJ.map((r) => '  ' + flightLine(r)).join('\n'))
  if (!args.includes('--control')) {
    // ---- F2 ----
    const rows = await page.evaluate(() => window.F.f2('real')); report.f2 = rows
    const bad2 = rows.filter((r) => !r.pass)
    check(`F2 stillness: ${rows.length - bad2.length} of ${rows.length} cells (36 + 2 control); worst drift ${f2(Math.max(...rows.map((r) => r.drift ?? 99)))} px, worst err ${f2(Math.max(...rows.map((r) => r.err ?? 99)))} px`, !bad2.length, bad2.map((r) => `${r.body} ${r.cell} ${r.found !== undefined ? 'found ' + r.found : f2(r.err)}`).join('; '))
    // L3 amendment control: the true projection moved 3 px: every F2 whole-view cell must FAIL.
    const c2 = await page.evaluate(() => window.F.f2shift())
    check(`F2 control (true projection moved 3 px): all ${c2.length} cells FAIL as required (${c2.filter((r) => !r.pass).length} fail; errors ${c2.map((r) => f2(r.err)).join(', ')})`, c2.every((r) => !r.pass))
    // ---- F3 ----
    const fl = []
    for (const n of await page.evaluate(() => window.F.names)) fl.push(await page.evaluate((b) => window.F.flight(b, 'real'), n))
    report.f3 = fl
    for (const r of fl) console.log('  ' + flightLine(r) + (r.pass ? '' : '  FAIL'))
    check(`F3 flights, off-centre (12 deg): ${fl.filter((r) => r.pass).length} of 9; worst hand-off jump ${f2(Math.max(...fl.map((r) => r.maxHandJump)))} px over ${fl.reduce((n, r) => n + r.handoffs, 0)} hand-offs; lost ${fl.reduce((n, r) => n + r.lost, 0)}; >3x median ${fl.reduce((n, r) => n + r.over3x, 0)}; pops ${fl.reduce((n, r) => n + r.pops, 0)}`, fl.every((r) => r.pass))
    // ---- F4 to F7 ----
    const r4 = await page.evaluate(() => window.F.f4()); report.f4 = r4
    check(`F4 rings: front ${r4.front} ring ${r4.frontIsRing}; back ${r4.back} ring ${r4.backIsRing}; edge-on stray ring pixels ${r4.edgeStray}`, r4.pass)
    const r5 = await page.evaluate(() => window.F.f5()); report.f5 = r5
    check(`F5 orbit line: ${r5.rows.map((r) => `${r.body} front ${r.front ? 'visible' : 'MISSING'} back ${r.back ? 'VISIBLE' : 'hidden'}`).join('; ')}`, r5.pass)
    // L3 amendment control: the sample moved 3 px sideways of the line: the front must read MISSING (F5 must fail).
    const c5 = await page.evaluate(() => window.F.f5(3))
    check(`F5 control (sample 3 px off the line): F5 FAILS as required (${c5.rows.map((r) => `${r.body} front ${r.front ? 'visible' : 'MISSING'}`).join('; ')})`, !c5.pass && c5.rows.every((r) => !r.front))
    const r6 = await page.evaluate(() => window.F.f6()); report.f6 = r6
    check(`F6 orientation: worst pole ${Math.max(...r6.rows.map((r) => r.poleErr)).toExponential(2)} deg, worst spin ${Math.max(...r6.rows.map((r) => r.spinErr)).toExponential(2)} deg (9 bodies)`, r6.pass)
    const r7 = await page.evaluate(() => window.F.f7()); report.f7 = r7
    check(`F7 frames: worst ${r7.worst.toExponential(2)} radii (8 planets, 1.5-radii point)`, r7.pass)
  }
  await ctx.close()

  if (!args.includes('--control')) {
    // ---- F1, F8, F9 on the shipped mount with the injected clock ----
    const m = await open(`mode=mount&t=${T}`, { width: 700, height: 420 }, { hasTouch: true })
    const p = m.page, st = () => p.evaluate(() => JSON.parse(JSON.stringify({ focus: window.M.focus, state: window.M.state, flying: window.M.flying, back: !document.querySelector('.sp2-back').hidden })))
    const whole = await p.evaluate(() => window.HM.wholeDist())
    // PR 4d gate maintenance: the landing and zoom-in limits of the shipped camera for this view (PR 3 amendment 2).
    const { LAND, ZMIN } = await p.evaluate(async () => { const c = await import('/src/satpov2/camera.ts'); const s = window.M.size; return { LAND: c.landingDistance(s.w, s.h), ZMIN: c.zoomInLimit(s.w, s.h) } })
    const f1 = []
    for (const n of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon']) {
      await p.evaluate((b) => window.M.focusOn(b), n); const fin = await p.evaluate(() => window.HM.fly()); const s1 = await st()
      const lands = await p.evaluate((b) => { const pose = window.M.pose(), c = window.HM.truePos(b), r = window.HM.rAU(b), d = Math.hypot(pose.pos[0] - c[0], pose.pos[1] - c[1], pose.pos[2] - c[2]) / r, t = Math.hypot(pose.target[0] - c[0], pose.target[1] - c[1], pose.target[2] - c[2]) / r; return { d, t } }, n)
      await p.evaluate(() => window.M.back()); const fout = await p.evaluate(() => window.HM.fly()); const s2 = await st()
      const ret = !s2.focus && Math.abs(s2.state.dist - whole) < 1e-9 && s2.state.target.every((v) => v === 0) && Math.abs(s2.state.el - (35 * Math.PI) / 180) < 1e-12
      const want = n === 'Earth' ? 1.1 : LAND // PR 4d gate maintenance (PR 3 amendment 2)
      f1.push({ n, ok: s1.focus?.body === n && Math.abs(lands.d - want) <= 1e-9 && lands.t <= 1e-9 && s1.back && ret && !s2.back, d: lands.d, fin, fout })
    }
    await p.evaluate(() => window.M.focusOn('Earth')); await p.evaluate(() => window.HM.fly())
    await p.evaluate(() => window.M.focusOn('Mars')); const em = await p.evaluate(() => window.HM.fly()); const sm = await st()
    const mars = await p.evaluate(() => { const pose = window.M.pose(), c = window.HM.truePos('Mars'); return Math.hypot(pose.pos[0] - c[0], pose.pos[1] - c[1], pose.pos[2] - c[2]) / window.HM.rAU('Mars') })
    await p.evaluate(() => window.M.back()); await p.evaluate(() => window.HM.fly())
    f1.push({ n: 'Earth>Mars', ok: sm.focus?.body === 'Mars' && Math.abs(mars - LAND) <= 1e-9, d: mars, fin: em, fout: 0 })
    report.f1 = f1
    check(`F1 flights land at ${LAND.toFixed(3)} radii (Earth 1.1) and return: ${f1.map((r) => `${r.n} ${r.ok ? 'ok' : 'FAIL'} (${r.d.toFixed(6)} R)`).join(', ')}`, f1.every((r) => r.ok))
    // F8: solar -> Earth -> Moon -> back on the shipped mount; a magenta probe at the destination body's centre, its step error on each hand-off frame
    const f8 = []
    await p.evaluate(() => window.M.focusOn('Earth')); f8.push(...(await p.evaluate(() => window.HM.flyTrack('Earth'))))
    await p.evaluate(() => window.M.focusOn('Moon')); f8.push(...(await p.evaluate(() => window.HM.flyTrack('Moon'))))
    await p.evaluate(() => window.M.back()); f8.push(...(await p.evaluate(() => window.HM.flyTrack('Earth'))))
    report.f8 = f8
    const seq = f8.map((h) => `${h.events} (${h.jump == null ? 'not visible' : f2(h.jump) + ' px'})`).join(' | ')
    const jumpsOk = f8.every((h) => h.jump == null || h.jump <= 1) && f8.some((h) => h.jump != null)
    check(`F8 hand-offs solar>Earth>Moon>back: ${seq}`, /Earth in/.test(seq) && /Moon in/.test(seq) && /Moon out/.test(seq) && /Earth out/.test(seq) && jumpsOk)
    const moonFlight = report.f3?.find((r) => r.body === 'Moon')
    check(`F8 Moon off-centre flight (F3): ${moonFlight ? flightLine(moonFlight) : 'not run'}`, !!moonFlight && moonFlight.pass)
    // F9: focus list, marker click, back, focus controls, hover, reset
    const opts = await p.evaluate(() => [...document.querySelectorAll('.sp2-focus option')].filter((o) => o.value).map((o) => o.value))
    await p.focus('.sp2-focus'); await p.selectOption('.sp2-focus', 'Mars'); await p.evaluate(() => window.HM.fly()); const sMars = await st()
    await p.click('.sp2-back'); await p.evaluate(() => window.HM.fly()); const sBack = await st()
    const kb = await p.evaluate(() => { const el = document.querySelector('.sp2-focus'); return el.tabIndex >= 0 && !el.disabled })
    const jp = await p.evaluate(() => window.HM.proj(window.HM.truePos('Jupiter')))
    await p.mouse.click(jp[0], jp[1]); const sClick = await st(); /* A16 C1 amendment 2 (labelled): a click only selects (this harness has no panel); the flight Navigate here starts is focusOn, called here */ report.f9click = { flewOnClick: sClick.flying || !!sClick.focus }; await p.evaluate(() => window.M.focusOn('Jupiter')); await p.evaluate(() => window.HM.fly()); const sJ = await st()
    const f0 = (await st()).focus
    await p.mouse.move(320, 180); await p.mouse.down(); await p.mouse.move(400, 150, { steps: 4 }); await p.mouse.up(); const fDrag = (await st()).focus
    const cdp = await m.ctx.newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
    await touch('touchStart', [[320, 200]]); await touch('touchMove', [[360, 190]]); await touch('touchMove', [[400, 180]]); await touch('touchEnd', []); const fTouch = (await st()).focus
    await p.mouse.move(320, 180); await p.mouse.wheel(0, 300); const fWheel = (await st()).focus
    await touch('touchStart', [[280, 200], [360, 200]]); await touch('touchMove', [[250, 200], [390, 200]]); await touch('touchMove', [[220, 200], [420, 200]]); await touch('touchEnd', []); const fPinch = (await st()).focus
    for (let i = 0; i < 400; i++) await p.mouse.wheel(0, -500)
    const fMin = (await st()).focus
    for (let i = 0; i < 400; i++) await p.mouse.wheel(0, 500)
    const fMax = (await st()).focus
    const focusOk = sMars.focus?.body === 'Mars' && !sBack.focus && sBack.back === false && sJ.focus?.body === 'Jupiter' && kb && opts.length === 9
    check(`F9 focus list ${opts.length} names (${opts.join(' ')}), keyboard-reachable ${kb}; list -> ${sMars.focus?.body}; Back -> ${sBack.focus ? 'still focused' : 'solar'}; marker click -> ${sJ.focus?.body}`, focusOk)
    const ctl = { drag: fDrag.az !== f0.az || fDrag.el !== f0.el, touch: fTouch.az !== fDrag.az || fTouch.el !== fDrag.el, wheel: fWheel.dist > fTouch.dist, pinch: fPinch.dist < fWheel.dist, min: fMin.dist, max: fMax.dist }
    check(`F9 in focus: drag ${ctl.drag}, touch drag ${ctl.touch}, wheel ${ctl.wheel}, pinch ${ctl.pinch}; 400 wheel in -> ${ctl.min.toFixed(4)} R, out -> ${ctl.max.toFixed(1)} R`, ctl.drag && ctl.touch && ctl.wheel && ctl.pinch && ctl.min >= 1.05 && Math.abs(ctl.min - ZMIN) < 1e-9 && ctl.max <= 2500)
    const b4 = await st() // B2 V4 amendment: no Reset view button; the System chip's reset is M.reset(). Control: before it is called the view is NOT the whole-system view
    check('CONTROL F9 (B2 V4 amendment): before the reset the view is a focus or not at the whole-system distance (the reset check can fail)', !!b4.focus || Math.abs(b4.state.dist - whole) > 1e-9)
    await p.evaluate(() => window.M.reset()); const sR = await st()
    await p.evaluate(() => { window.M.setState({ target: [0, 0, 0], dist: 3, az: (20 * Math.PI) / 180, el: (35 * Math.PI) / 180 }); window.M.draw() })
    const ep = await p.evaluate(() => window.HM.proj(window.HM.truePos('Earth'))); await p.mouse.move(ep[0], ep[1])
    await p.waitForFunction(() => !document.querySelector('.sp2-label').hidden, null, { timeout: 3000 }).catch(() => {})
    const hov = await p.evaluate(() => document.querySelector('.sp2-label').hidden ? '' : document.querySelector('.sp2-label').textContent)
    check(`F9 PR 2 still works: Reset -> ${sR.focus ? 'focused' : 'solar'} at ${sR.state.dist.toFixed(3)} AU; hover Earth "${hov}"`, !sR.focus && Math.abs(sR.state.dist - whole) < 1e-9 && hov === 'Earth')
    if (shots) {
      mkdirSync(shots, { recursive: true })
      for (const [n, dist, file] of [['Earth', 1.1, 'earth-1.1R.png'], ['Saturn', 4, 'saturn-4R.png'], ['Jupiter', 3, 'jupiter-3R.png'], ['Moon', 3, 'moon-3R.png']]) {
        await p.evaluate(([b, d]) => { window.M.focusAt(b, d); window.M.draw() }, [n, dist]); await p.locator('#host').screenshot({ path: join(shots, file) })
      }
    }
    await m.ctx.close()
    // F10 headless (relative only)
    const fp = await open('mode=fps', { width: 1280, height: 720 })
    for (const b of ['#solar', '#jupiter']) { await fp.page.evaluate(() => { window.__fps = null }); await fp.page.click(b); await fp.page.waitForFunction(() => window.__fps, null, { timeout: 30000 }); const r = await fp.page.evaluate(() => window.__fps); console.log(`INFO  F10 headless ${r.label} (software GL, relative only): median ${r.median.toFixed(1)} fps, 5th percentile ${r.p5.toFixed(1)} fps`); report['f10' + b] = r }
    await fp.ctx.close()
  }
} finally { await dev.close() }

// ---- F9 ownership and F12 on the flag-on preview ----
const dist = opt('--preview')
if (dist && !args.includes('--control')) {
  const srv = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)) }
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage(); watch(page)
    await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
    const settle = () => page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) })
    const frames2 = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const shot = async () => { await page.evaluate(() => scrollTo(0, 0)); await settle(); await frames2(); return (await page.locator('.sp2-canvas').screenshot()).toString('base64') }
    await frames2(); const a = await shot()
    await page.mouse.move(640, 30); await page.mouse.wheel(0, 300); await settle()
    const afterHeader = await shot()
    const box = await page.locator('.sp2-canvas').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); const y0 = await page.evaluate(() => scrollY); await page.mouse.wheel(0, -300); await settle()
    const y1 = await page.evaluate(() => scrollY); const afterCanvas = await shot()
    check(`F9 ownership (shipped page, fixed scroll, motion ended): header wheel leaves the view ${afterHeader === a}; canvas wheel changes it ${afterCanvas !== a} and scrollY ${y0}->${y1}`, afterHeader === a && afterCanvas !== a && y0 === y1)
    await ctx.close()
    for (const [w, h] of [[1280, 720], [390, 844]]) {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: shots ? 640 / w : 1 }), pg = await c2.newPage(); watch(pg)
      await pg.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await pg.waitForSelector('.sp2-canvas'); await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const L = await pg.evaluate(() => {
        const v = document.querySelector('.sp2-view').getBoundingClientRect(), c = document.querySelector('.sp2-canvas').getBoundingClientRect(), pg = document.querySelector('.sp2-page')
        const items = [...document.querySelectorAll('.sp2-bar > *')].filter((e) => !e.hidden).map((e) => e.getBoundingClientRect())
        const inside = items.every((r) => r.left >= v.left - 1 && r.right <= v.right + 1 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1)
        return { canvas: [Math.round(c.width), Math.round(c.height)], fill: Math.abs(c.width - (v.width - 2)) <= 1 && Math.abs(c.height - (v.height - 2)) <= 1, inside, n: items.length, pageScroll: pg.scrollWidth - pg.clientWidth, docScroll: document.documentElement.scrollWidth - innerWidth }
      })
      check(`F12 ${w}x${h}: canvas ${L.canvas.join('x')} fills the view ${L.fill}; ${L.n} controls inside the view ${L.inside}; v2 page sideways scroll ${L.pageScroll} (document ${L.docScroll})`, L.fill && L.inside && L.pageScroll <= 0)
      if (shots) await pg.screenshot({ path: join(shots, `preview-on-${w}.png`) })
      await c2.close()
    }
  } finally { srv.kill() }
}
await browser.close()
if (!args.includes('--control')) check(`F1/F9 console and page errors over all runs: ${errors.console.length} console, ${errors.page.length} page`, !errors.console.length && !errors.page.length, [...errors.console, ...errors.page].slice(0, 3).join(' | '))
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report, errors }, null, 2))
process.exit(bad.length ? 1 : 0)
