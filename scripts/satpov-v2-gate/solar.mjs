// SatPOV v2 PR 2 gate (docs/satpov-v2-pr2-rules.md): V1 to V7 on the harness page, V6 ownership and V10 on a flag-on preview build.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/solar.mjs [--control] [--preview <flag-on dist>] [--shots dir] [--json file]
//   node scripts/satpov-v2-gate/solar.mjs --serve        (V8 for Max: serves the harness with `vite dev` on port 4463 until Ctrl-C)
// --control runs only V2 on the float32 sabotage world; it exits 0 when the control FAILS V2 as required (a close cell fails).
// The harness page (scripts/satpov-v2-gate/harness/solar.html) is served only by `vite dev` here; `vite build` never sees it.
import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z'
const HARNESS = '/scripts/satpov-v2-gate/harness/solar.html'
const shots = opt('--shots')

const startDev = async () => {
  const s = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } })
  await s.listen()
  return s
}
if (args.includes('--serve')) {
  await startDev()
  console.log(`Harness on http://localhost:${PORT}${HARNESS}?mode=fps (Ctrl-C to stop)`)
  await new Promise(() => {})
}

let chromium
try {
  const require = createRequire(import.meta.url)
  ;({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined)))
} catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }

const results = [], report = {}
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null ? '-' : x.toFixed(x < 0.01 && x > 0 ? 4 : 2))
const errors = { console: [], page: [] }
const watch = (page) => { page.on('console', (m) => { if (m.type() === 'error') errors.console.push(m.text()) }); page.on('pageerror', (e) => errors.page.push(String(e))) }
const table = (rows) => rows.map((r) => `  ${r.pass ? 'ok  ' : 'FAIL'} ${r.id.padEnd(32)} drift ${f2(r.drift)} px  err ${f2(r.err)} px  (${r.markers.length} markers, worst ${r.worst ?? '-'}${r.missing.length ? ', missing ' + r.missing.join(' ') : ''})`).join('\n')

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const dev = await startDev()
let exitCode = 0
try {
  const open = async (q, viewport = { width: 700, height: 420 }, ctxOpts = {}) => {
    const ctx = await browser.newContext({ viewport, ...ctxOpts }), page = await ctx.newPage(); watch(page)
    await page.goto(`${base}${HARNESS}?${q}`, { waitUntil: 'load' })
    await page.waitForFunction(() => window.H || window.M, null, { timeout: 60000 })
    return { ctx, page }
  }
  if (args.includes('--control')) {
    const { ctx, page } = await open(`t=${T}`)
    const rows = await page.evaluate(() => window.H.v2(true))
    report.control = rows
    console.log('V2 control (float32 sabotage):\n' + table(rows))
    const close = rows.filter((r) => r.close), failed = close.some((r) => !r.pass)
    check(`CONTROL fails V2 at a close cell as required (close: ${close.map((r) => `${r.id} ${f2(r.err)} px ${r.pass ? 'pass' : 'FAIL'}`).join('; ')}; product cells failing: ${rows.filter((r) => !r.close && !r.pass).length} of 8)`, failed)
    await ctx.close()
  } else {
    // ---- V1 to V5 on the measuring view ----
    const { ctx, page } = await open(`t=${T}`)
    const r1 = await page.evaluate(() => window.H.v1()); report.v1 = r1
    check(`V1 positions: worst ${r1.worstAU.toExponential(2)} AU; the grid is removed (B2 V4 amendment: no grid normal to compare with the pole; gridRemoved ${r1.gridRemoved})`, r1.pass)
    check('CONTROL V1 (B2 V4 amendment): a view that still has a grid (gridNormal present) FAILS the grid-removed check', (await page.evaluate(() => window.H.gridGone({ gridNormal: () => [0, 1, 0] }))) === false)
    const r2 = await page.evaluate(() => window.H.v2(false)); report.v2 = r2
    console.log(table(r2))
    check(`V2 stillness: ${r2.filter((r) => r.pass).length} of ${r2.length} cells (8 product + 2 close); worst drift ${f2(Math.max(...r2.map((r) => r.drift ?? 0)))} px, worst err ${f2(Math.max(...r2.map((r) => r.err ?? 0)))} px`, r2.every((r) => r.pass))
    const r3 = await page.evaluate(() => window.H.v3()); report.v3 = r3
    check(`V3 zoom ${r3.frames} frames: ${r3.lost} lost of ${r3.trackedMarkerFrames} marker-frames; max step beyond motion ${f2(r3.maxStepErr)} px; diameter spread ${f2(r3.diaSpread)} px (limit ${f2(r3.diaLimit ?? 0.5)}); pops ${r3.pops}; z-fight pixels ${r3.zFightPixels} over ${r3.zFightFramesChecked} frames`, r3.pass)
    { const c3 = await page.evaluate(() => window.H.v3(true)); check(`CONTROL V3: a marker that grows with the zoom FAILS (diameter spread ${f2(c3.diaSpread)} px against ${f2(c3.diaLimit ?? 0.5)})`, !c3.pass) }
    const r4 = await page.evaluate(() => window.H.v4()); report.v4 = r4
    for (const v of ['whole', 'inner']) {
      const rows = r4.rows.filter((r) => r.view === v)
      check(`V4 orbit lines, ${v} view: measurable ${rows.filter((r) => r.measurable).map((r) => r.planet).join(' ') || 'none'}; through marker worst ${f2(Math.max(0, ...rows.filter((r) => r.throughPx != null).map((r) => r.throughPx)))} px; path worst ${f2(Math.max(...rows.map((r) => r.worstPx)))} px over ${rows.reduce((n, r) => n + r.samples, 0)} samples; failing: ${rows.filter((r) => !r.pass).map((r) => `${r.planet} (through ${f2(r.throughPx)}, ${r.fails} of ${r.samples})`).join(', ') || 'none'}`, rows.every((r) => r.pass))
    }
    // L3 amendment control (ruled by Max after seeing results): every reference point moved 3 px along the line's local NORMAL: every measurable line must FAIL.
    // The sideways and up shifts are kept as a combined control: every line must fail under at least one of the three.
    const shifts = {}
    for (const [name, sh] of [['sideways', [3, 0]], ['up', [0, 3]], ['normal', 'normal']]) {
      const c4 = await page.evaluate((sh) => window.H.v4(sh), sh); shifts[name] = c4.rows.filter((r) => r.measurable)
      const failing = shifts[name].filter((r) => !r.pass).length, passing = shifts[name].filter((r) => r.pass).map((r) => `${r.view} ${r.planet}`)
      if (name === 'normal') check(`V4 control (reference moved 3 px along the line's normal): all ${shifts[name].length} measurable lines FAIL as required (${failing} fail; passing: ${passing.join(', ') || 'none'})`, shifts[name].length > 0 && passing.length === 0)
      else console.log(`  V4 control, ${name}: ${failing} of ${shifts[name].length} fail; passing: ${passing.join(', ') || 'none'}`)
    }
    const key = (r) => `${r.view} ${r.planet}`, allLines = shifts.normal.map(key)
    check(`V4 combined control: every one of the ${allLines.length} lines fails under at least one of the sideways, up and normal shifts`, allLines.every((l) => Object.values(shifts).some((m) => m.some((r) => key(r) === l && !r.pass))))
    check(`V4 depth: ${r4.depthBleedPixels} pixels behind the Sun bleed through (disc ${f2(r4.sunDiscPx)} px)`, r4.depthBleedPixels === 0)
    const r5 = await page.evaluate(() => window.H.v5()); report.v5 = r5
    check(`V5 (B2 V4 amendment, was grid stray pixels) no grid: every other layer off, 12 whole-system views are dark: ${r5.rows.map((r) => `${r.dist}AU/${r.el}deg ${r.lit} lit`).join(', ')}`, r5.pass)
    const r5c = await page.evaluate(() => window.H.v5({ orbits: true }))
    check(`CONTROL V5 (B2 V4 amendment): with the orbit lines on the same detector finds lit pixels in every view and FAILS (${r5c.rows.map((r) => r.lit).join(', ')})`, !r5c.pass && r5c.rows.every((r) => r.lit > 0))
    await ctx.close()

    // ---- V5 toggle, V6, V7 on the shipped mount ----
    const m = await open(`mode=mount&t=${T}`, { width: 700, height: 420 }, { hasTouch: true })
    const p = m.page, cdp = await m.ctx.newCDPSession(p)
    const state = () => p.evaluate(() => JSON.parse(JSON.stringify(window.M.state)))
    const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
    // B2 V4 amendment (was: the Grid toggle): there is no Grid button and no pressed toolbar button; the control is the same query finding the Back button
    const noGrid = (await p.locator('.sp2-grid, .sp2-reset').count()) === 0 && (await p.locator('.sp2-bar [aria-pressed]').count()) === 0, hasBack = (await p.locator('.sp2-back').count()) === 1
    check('V5 (B2 V4 amendment) no Grid or Reset view button on the toolbar', noGrid)
    check('CONTROL V5 (B2 V4 amendment): the same toolbar query finds the Back button (the detector can see a button)', hasBack)

    const s0 = await state()
    await p.mouse.move(320, 180); await p.mouse.down(); await p.mouse.move(420, 150, { steps: 5 }); await p.mouse.up()
    const s1 = await state()
    await p.mouse.move(320, 180); await p.mouse.wheel(0, -300); const s2 = await state()
    await p.keyboard.down('Shift'); await p.mouse.move(320, 180); await p.mouse.down(); await p.mouse.move(380, 200, { steps: 5 }); await p.mouse.up(); await p.keyboard.up('Shift')
    const s3 = await state()
    await touch('touchStart', [[320, 180]]); await touch('touchMove', [[360, 170]]); await touch('touchMove', [[400, 160]]); await touch('touchEnd', [])
    const s4 = await state()
    await touch('touchStart', [[280, 180], [360, 180]]); await touch('touchMove', [[260, 180], [380, 180]]); await touch('touchMove', [[230, 180], [410, 180]]); await touch('touchEnd', [])
    const s5 = await state()
    const works = { drag: s1.az !== s0.az || s1.el !== s0.el, wheel: s2.dist < s1.dist, pan: JSON.stringify(s3.target) !== JSON.stringify(s2.target), touchDrag: s4.az !== s3.az || s4.el !== s3.el, pinch: s5.dist < s4.dist }
    check(`V6 inputs work: ${Object.entries(works).map(([k, v]) => `${k} ${v ? 'yes' : 'NO'}`).join(', ')}`, Object.values(works).every(Boolean))

    const D = await p.evaluate(() => window.HM.wholeDist()), lims = []
    const inLimits = (s) => s.dist >= 0.02 - 1e-12 && s.dist <= 3 * D + 1e-9 && Math.abs(s.el) <= (85 * Math.PI) / 180 + 1e-12 && Math.hypot(...s.target) <= 45 + 1e-9
    await p.mouse.move(320, 180); for (let i = 0; i < 400; i++) await p.mouse.wheel(0, -500)
    let s = await state(); lims.push(['zoom in', s.dist, inLimits(s)])
    for (let i = 0; i < 400; i++) await p.mouse.wheel(0, 500)
    s = await state(); lims.push(['zoom out', s.dist, inLimits(s)])
    for (let i = 0; i < 40; i++) { await p.mouse.move(320, 300); await p.mouse.down(); await p.mouse.move(320, 200); await p.mouse.up() } // iteration 1: 40 in-canvas drags of 100 px (moves outside the window are not delivered)
    s = await state(); lims.push(['drag up', (s.el * 180) / Math.PI, inLimits(s)])
    for (let i = 0; i < 40; i++) { await p.mouse.move(320, 60); await p.mouse.down(); await p.mouse.move(320, 160); await p.mouse.up() }
    s = await state(); lims.push(['drag down', (s.el * 180) / Math.PI, inLimits(s)])
    await p.keyboard.down('Shift'); await p.mouse.move(320, 180); await p.mouse.down(); for (let i = 1; i <= 100; i++) await p.mouse.move(320 + i * 200, 180); await p.mouse.up(); await p.keyboard.up('Shift')
    s = await state(); lims.push(['pan 20000 px', Math.hypot(...s.target), inLimits(s)])
    check(`V6 limits: ${lims.map(([n, v, ok]) => `${n} ${v.toFixed(3)}${ok ? '' : ' OUT'}`).join(', ')} (distance [0.02, ${(3 * D).toFixed(1)}] AU, elevation +-85 deg, target <= 45 AU)`, lims.every((l) => l[2]))
    // B2 V4 amendment: the Reset view button is gone; the System chip calls the mount's reset, which the harness reaches as M.reset(). Control: before it is called the view is NOT the whole-system view.
    const before = await state(), want0 = await p.evaluate(() => window.HM.whole())
    check('CONTROL V6 (B2 V4 amendment): before reset the view is not the whole-system view (the reset check can fail)', Math.abs(before.dist - want0.dist) > 1e-6 || before.target.some((v) => v !== 0))
    await p.evaluate(() => window.M.reset())
    const sr = await state(), want = await p.evaluate(() => window.HM.whole())
    const resetOk = Math.abs(sr.dist - want.dist) < 1e-12 && Math.abs(sr.az - want.az) < 1e-12 && Math.abs(sr.el - want.el) < 1e-12 && sr.target.every((v) => v === 0)
    check(`V6 reset returns to the whole-system view (distance ${sr.dist.toFixed(3)} AU, az ${((sr.az * 180) / Math.PI).toFixed(1)}, el ${((sr.el * 180) / Math.PI).toFixed(1)})`, resetOk)

    await p.evaluate(() => { window.M.setState({ target: [0, 0, 0], dist: 3, az: (20 * Math.PI) / 180, el: (35 * Math.PI) / 180 }); window.M.draw() })
    const ep = await p.evaluate(() => window.HM.proj(window.HM.truePos('Earth')))
    await p.mouse.move(ep[0], ep[1])
    await p.waitForFunction(() => !document.querySelector('.sp2-label').hidden, null, { timeout: 3000 }).catch(() => {})
    const hover = await p.evaluate(() => ({ hidden: document.querySelector('.sp2-label').hidden, text: document.querySelector('.sp2-label').textContent }))
    if (shots) { mkdirSync(shots, { recursive: true }); await p.locator('#host').screenshot({ path: join(shots, 'harness-inner-hover-earth.png') }) }
    await p.mouse.move(20, 340)
    await p.waitForFunction(() => document.querySelector('.sp2-label').hidden, null, { timeout: 3000 }).catch(() => {})
    const away = await p.evaluate(() => document.querySelector('.sp2-label').hidden)
    const mp = await p.evaluate(() => window.HM.proj(window.HM.truePos('Mars')))
    await touch('touchStart', [[mp[0], mp[1]]]); await touch('touchEnd', [])
    await p.waitForFunction(() => document.querySelector('.sp2-label').textContent === 'Mars' && !document.querySelector('.sp2-label').hidden, null, { timeout: 3000 }).catch(() => {})
    const tap = await p.evaluate(() => ({ hidden: document.querySelector('.sp2-label').hidden, text: document.querySelector('.sp2-label').textContent }))
    check(`V6 names: hover Earth "${hover.hidden ? '' : hover.text}", moved away hidden ${away}, tap Mars "${tap.hidden ? '' : tap.text}"`, !hover.hidden && hover.text === 'Earth' && away && !tap.hidden && tap.text === 'Mars')
    if (shots) {
      await p.evaluate(() => { window.M.setState(window.HM.whole()); window.M.draw() }); await p.locator('#host').screenshot({ path: join(shots, 'harness-whole-system.png') })
      await p.evaluate(() => { window.M.setState({ target: [0, 0, 0], dist: 0.05, az: (20 * Math.PI) / 180, el: (35 * Math.PI) / 180 }); window.M.draw() }); await p.locator('#host').screenshot({ path: join(shots, 'harness-sun-0.05au.png') })
      await p.evaluate(() => { window.M.setState({ target: [0, 0, 0], dist: 3, az: (20 * Math.PI) / 180, el: (0.5 * Math.PI) / 180 }); window.M.draw() }); await p.locator('#host').screenshot({ path: join(shots, 'harness-grid-edge-on.png') })
    }
    // V7
    const t1 = await p.evaluate(() => ({ iso: window.M.view.world.time.toISOString(), caption: document.querySelector('.sp2-time').textContent }))
    await m.ctx.close()
    const n = await open('mode=mount'), tn = await n.page.evaluate(() => ({ t: window.M.view.world.time.getTime(), load: window.__loadNow })); await n.ctx.close()
    const bad = await open('mode=mount&t=not-a-time'), tb = await bad.page.evaluate(() => ({ t: window.M.view.world.time.getTime(), load: window.__loadNow })); await bad.ctx.close()
    const clockDiff = spawnSync('git', ['diff', '--quiet', 'main', '--', 'src/globe/clock.ts'], { cwd: root }).status // maintenance: the PR 1 branch it named was deleted after the merge
    check(`V7 clock: ?t= gives ${t1.iso} ("${t1.caption}"); no t: ${Math.abs(tn.t - tn.load)} ms from now; invalid t: ${Math.abs(tb.t - tb.load)} ms from now; src/globe/clock.ts ${clockDiff === 0 ? 'unchanged' : 'CHANGED'}`, t1.iso === '2026-01-01T00:00:00.000Z' && t1.caption.includes('2026-01-01 00:00 UTC') && Math.abs(tn.t - tn.load) <= 5000 && Math.abs(tb.t - tb.load) <= 5000 && clockDiff === 0)
    // V8 headless (relative only)
    const fp = await open('mode=fps', { width: 1280, height: 720 })
    await fp.page.click('#run'); await fp.page.waitForFunction(() => window.__fps, null, { timeout: 30000 })
    report.v8headless = await fp.page.evaluate(() => window.__fps); await fp.ctx.close()
    console.log(`INFO  V8 headless (software GL, relative only): median ${report.v8headless.median.toFixed(1)} fps, 5th percentile ${report.v8headless.p5.toFixed(1)} fps over ${report.v8headless.frames} frames`)
  }
} finally { await dev.close() }

// ---- V6 ownership and V10 on the flag-on preview build ----
const dist = opt('--preview')
if (dist && !args.includes('--control')) {
  const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js')
  const srv = spawn(process.execPath, [vite, 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)) }
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true }), page = await ctx.newPage(); watch(page)
    await ctx.addInitScript(() => { window.__ctx = 0; const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { const c = o.call(this, t, ...r); if (c && /webgl/.test(t) && !this.__counted) { this.__counted = true; window.__ctx++ } return c } })
    await page.goto(`${base}/satpov-v2?t=${T}`, { waitUntil: 'load' })
    await page.waitForSelector('.sp2-canvas'); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    // Maintenance: every canvas comparison is made at a fixed scroll position (top) after scrolling has stopped (scrollY unchanged over
    // 300 ms) and two frames; the first version compared screenshots while the header wheel's scroll was still moving the page.
    const cv = page.locator('.sp2-canvas')
    const settle = () => page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) })
    const twoFrames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const shot = async () => { await page.evaluate(() => window.scrollTo(0, 0)); await settle(); await twoFrames(); return (await cv.screenshot()).toString('base64') }
    const a = await shot(), box = await cv.boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2
    await page.mouse.move(640, 30); await page.mouse.wheel(0, 300); await settle()
    const afterHeaderWheel = await shot()
    const y0 = await page.evaluate(() => scrollY)
    await page.mouse.move(cx, cy); await page.mouse.wheel(0, -300); await settle()
    const y1 = await page.evaluate(() => scrollY), afterCanvasWheel = await shot()
    await page.mouse.move(cx - 100, cy); await page.mouse.down(); await page.mouse.move(cx + 100, cy + 40, { steps: 6 }); await page.mouse.up()
    const sel = await page.evaluate(() => String(window.getSelection()))
    const cdp = await ctx.newCDPSession(page), ty0 = await page.evaluate(() => scrollY)
    for (const [type, pts] of [['touchStart', [[cx, cy]]], ['touchMove', [[cx, cy - 60]]], ['touchMove', [[cx, cy - 120]]], ['touchEnd', []]]) await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
    await settle()
    const ty1 = await page.evaluate(() => scrollY)
    const canvases = await page.locator('canvas').count(), contexts = await page.evaluate(() => window.__ctx)
    await page.locator('.sp2-chip[data-chip="System"]').click(); await page.mouse.move(640, 30) // B2 V4 amendment: the System chip is the reset
    const afterReset = await shot()
    check(`V6 ownership (shipped page): canvas wheel changes the view ${afterCanvasWheel !== a} and scrollY ${y0}->${y1}; header wheel leaves the view ${afterHeaderWheel === a}; drag selection "${sel}"; touch drag scrollY ${ty0}->${ty1}; ${canvases} canvas, ${contexts} WebGL context; reset gives the first frame ${afterReset === a}`, afterCanvasWheel !== a && y0 === y1 && afterHeaderWheel === a && sel === '' && ty0 === ty1 && canvases === 1 && contexts === 1 && afterReset === a)
    await ctx.close()
    for (const [w, h] of [[1280, 720], [390, 844]]) {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: shots ? 640 / w : 1 }), pg = await c2.newPage(); watch(pg)
      await pg.goto(`${base}/satpov-v2?t=${T}`, { waitUntil: 'load' }); await pg.waitForSelector('.sp2-canvas'); await pg.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const L = await pg.evaluate(() => {
        const content = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el), p = (v) => parseFloat(v) || 0; return { l: r.left + p(cs.borderLeftWidth) + p(cs.paddingLeft), r: r.right - p(cs.borderRightWidth) - p(cs.paddingRight), t: r.top + p(cs.borderTopWidth) + p(cs.paddingTop), b: r.bottom - p(cs.borderBottomWidth) - p(cs.paddingBottom) } }
        const c = document.querySelector('.sp2-canvas').getBoundingClientRect(), v = content(document.querySelector('.sp2-view')), pc = content(document.querySelector('.sp2-page .page-container')), vb = document.querySelector('.sp2-view').getBoundingClientRect(), pg = document.querySelector('.sp2-page')
        return { canvas: [c.left, c.right, c.top, c.bottom], view: [v.l, v.r, v.t, v.b], viewW: vb.width, containerW: pc.r - pc.l, pageScroll: pg.scrollWidth - pg.clientWidth, docScroll: document.documentElement.scrollWidth - innerWidth, navScroll: document.querySelector('header.nav').scrollWidth - document.querySelector('header.nav').clientWidth }
      })
      const fill = L.canvas.every((v, i) => Math.abs(v - L.view[i]) <= 1) && Math.abs(L.viewW - L.containerW) <= 1
      check(`V10 ${w}x${h}: canvas ${Math.round(L.canvas[1] - L.canvas[0])}x${Math.round(L.canvas[3] - L.canvas[2])} fills the view's content box ${fill}; view ${L.viewW.toFixed(1)} vs container ${L.containerW.toFixed(1)}; v2 page sideways scroll ${L.pageScroll}; document ${L.docScroll} (nav ${L.navScroll}, PR 1 known state)`, fill && L.pageScroll <= 0)
      if (shots) await pg.screenshot({ path: join(shots, `preview-on-${w}.png`) })
      await c2.close()
    }
  } finally { srv.kill() }
}
await browser.close()
if (!args.includes('--control')) check(`V6 console and page errors over all runs: ${errors.console.length} console, ${errors.page.length} page`, !errors.console.length && !errors.page.length, [...errors.console, ...errors.page].slice(0, 3).join(' | '))
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report, errors }, null, 2))
exitCode = bad.length ? 1 : 0
process.exit(exitCode)
