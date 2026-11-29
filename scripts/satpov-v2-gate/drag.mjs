// SatPOV v2 PR 5e gate (docs/satpov-v2-pr5e-rules.md): D1 to D5, the first drag around a planet flight, with real browser input
// (Playwright mouse, CDP touch) on the drag harness and a controlled flight clock.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/drag.mjs [--code main] [--json file] [--shot png]
// --code main mounts the control copy of main's mount.ts (scripts/satpov-v2-gate/harness/mount-main.ts) instead of the branch's.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const code = opt('--code') === 'main' ? 'main' : 'branch'
const PORT = 4463, T = '2026-01-01T00:00:00Z', K = 0.005
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const dev = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], out = { code, cases: {}, d5: {} }

async function fresh() {
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 760 }, hasTouch: true }), page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/drag.html?t=${T}${code === 'main' ? '&code=main' : ''}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.DM, null, { timeout: 60000 })
  const cdp = await ctx.newCDPSession(page)
  const D = {
    page,
    snap: () => page.evaluate(() => window.DM.snap()),
    clock: (t) => page.evaluate((v) => { window.__T = v }, t),
    land: async () => { await page.evaluate(() => { window.__T = 4100; window.DM.draw() }) },
    marker: (n) => page.evaluate((nm) => window.DM.markerAt(nm), n),
    centre: () => page.evaluate(() => window.DM.centre()),
    // mouse
    mDown: async (x, y, o = {}) => { await page.mouse.move(x, y); if (o.shift) await page.keyboard.down('Shift'); await page.mouse.down({ button: o.button || 'left' }) },
    mMove: async (x, y) => page.mouse.move(x, y, { steps: 10 }),
    mUp: async (o = {}) => { await page.mouse.up({ button: o.button || 'left' }); if (o.shift) await page.keyboard.up('Shift') },
    // touch (CDP)
    tDown: (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }),
    tMove: async (x0, y0, x, y) => { for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x - x0) * i) / 10, y: y0 + ((y - y0) * i) / 10, id: 1 }] }) },
    tUp: () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
    touch: (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }),
    close: () => ctx.close(),
  }
  return D
}
/** Tap on Mars' marker with the device, starting the flight at __T = 0. */
async function tapMars(D, dev) { const m = await D.marker('Mars'); if (dev === 'mouse') await D.page.mouse.click(m.x, m.y); else { await D.tDown(m.x, m.y); await D.tUp() } return m }
const near = (a, b, tol) => Math.abs(a - b) <= tol

try {
  // reference: tap Mars and land with no drag
  for (const dev of ['mouse', 'touch']) {
    let D = await fresh(); await tapMars(D, dev); const fl = (await D.snap()).flying; await D.land(); const ref = (await D.snap()).focus; await D.close()
    out.cases[`ref_${dev}`] = { flyingAfterTap: fl, landed: ref }
    // (a) drag during the flight, released before landing; then a drag after landing
    D = await fresh(); await tapMars(D, dev); await D.clock(1500); const c = await D.centre()
    if (dev === 'mouse') { await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp() } else { await D.tDown(c.x, c.y); await D.tMove(c.x, c.y, c.x + 100, c.y); await D.tUp() }
    const midFlying = (await D.snap()).flying
    await D.land(); const la = (await D.snap()).focus
    if (dev === 'mouse') { await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp() } else { await D.tDown(c.x, c.y); await D.tMove(c.x, c.y, c.x + 100, c.y); await D.tUp() }
    const lb = (await D.snap()).focus; await D.close()
    out.cases[`a_${dev}`] = { flyingDuringDrag: midFlying, landedOnPlan: !!la && !!ref && near(la.az, ref.az, 1e-9) && near(la.el, ref.el, 1e-9) && la.body === ref.body, landedAz: la?.az, refAz: ref?.az, secondDragDaz: lb && la ? lb.az - la.az : null }
    // (b) drag held across landing (D2, D3)
    D = await fresh(); await tapMars(D, dev); await D.clock(1500)
    if (dev === 'mouse') { await D.mDown(c.x, c.y); await D.mMove(c.x + 50, c.y) } else { await D.tDown(c.x, c.y); await D.tMove(c.x, c.y, c.x + 50, c.y) }
    await D.land(); const b0 = (await D.snap()).focus
    if (dev === 'mouse') { await D.mMove(c.x + 150, c.y); } else { await D.tMove(c.x + 50, c.y, c.x + 150, c.y) }
    const b1 = (await D.snap()).focus
    if (dev === 'mouse') await D.mUp(); else await D.tUp()
    await D.close()
    const dAz = b1 && b0 ? b1.az - b0.az : null
    out.cases[`b_${dev}`] = { landedOnPlan: !!b0 && near(b0.az, ref.az, 1e-9), dAzAfterLanding: dAz, expected: 100 * K, pass: dAz !== null && Math.abs(dAz - 0.5) <= 0.005 }
    // (c) first drag on an already landed planet
    D = await fresh(); await D.page.evaluate(() => window.DM.focusAt('Mars')); const c0 = (await D.snap()).focus
    if (dev === 'mouse') { await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp() } else { await D.tDown(c.x, c.y); await D.tMove(c.x, c.y, c.x + 100, c.y); await D.tUp() }
    const c1 = (await D.snap()).focus; await D.close()
    out.cases[`c_${dev}`] = { dAz: c1.az - c0.az, pass: Math.abs(c1.az - c0.az - 0.5) <= 0.005 }
    // (d) first drag in the solar view after load
    D = await fresh(); const s0 = (await D.snap()).state
    if (dev === 'mouse') { await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp() } else { await D.tDown(c.x, c.y); await D.tMove(c.x, c.y, c.x + 100, c.y); await D.tUp() }
    const s1 = (await D.snap()).state; await D.close()
    out.cases[`d_${dev}`] = { dAz: s1.az - s0.az, dEl: s1.el - s0.el, pass: Math.abs(s1.az - s0.az) >= 0.1 || Math.abs(s1.el - s0.el) >= 0.1 }
  }
  // ---- amendment 1: the grab (D2, D3), early grab (clamp), flights not grabbed ----
  const ang = (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], n = Math.hypot(...a) * Math.hypot(...b); return (Math.acos(Math.max(-1, Math.min(1, d / n))) * 180) / Math.PI }
  const sub3 = (a, b) => a.map((v, i) => v - b[i])
  // amendment 2: grabs at 300, 1500 and 3500 ms; before = the last read while flying, after = the first read once grabbed
  for (const dev of ['mouse', 'touch']) for (const tg of [300, 1500, 3500]) {
    const D = await fresh(), c = await D.centre(); await tapMars(D, dev); await D.clock(tg)
    const body = await D.page.evaluate(() => window.DM.bodyAt('Mars'))
    const go = async (x) => { if (dev === 'mouse') await D.page.mouse.move(x, c.y); else await D.touch('touchMove', [{ x, y: c.y, id: 1 }]) }
    const read = () => D.page.evaluate(() => ({ pose: window.DM.pose(), s: window.DM.snap() }))
    if (dev === 'mouse') { await D.page.mouse.move(c.x, c.y); await D.page.mouse.down() } else await D.tDown(c.x, c.y)
    let before = await read(), after = null, xg = null
    for (const dx of [4, 10, 20, 30, 40]) { await go(c.x + dx); const r = await read(); if (r.s.flying) before = r; else { after = r; xg = dx; break } }
    for (let i = 1; i <= 10; i++) await go(c.x + 40 + 10 * i)
    const turned = (await D.snap()).focus
    if (dev === 'mouse') await D.page.mouse.up(); else await D.tUp()
    await D.close()
    const r = { grabbed: !!after, grabAtPx: xg }
    if (after) {
      const rB = Math.hypot(...sub3(before.pose.pos, body)), rA = Math.hypot(...sub3(after.pose.pos, body))
      r.distRadii = +after.s.focus.dist.toFixed(1); r.distPct = +((100 * (rA - rB)) / rB).toFixed(3); r.posDirDeg = +ang(sub3(before.pose.pos, body), sub3(after.pose.pos, body)).toFixed(3)
      r.viewDirDeg = +ang(sub3(before.pose.target, before.pose.pos), sub3(after.pose.target, after.pose.pos)).toFixed(3)
      const px = 140 - xg; r.dAz = +(turned.az - after.s.focus.az).toFixed(5); r.perPxRatio = +(r.dAz / (0.005 * px)).toFixed(4)
      r.pass = Math.abs(r.distPct) <= 1 && r.posDirDeg <= 0.5 && Math.abs(r.perPxRatio - 1) <= 0.01
    } else r.pass = false
    out.cases[`grab_${dev}_${tg}ms`] = r
  }
  // D9, D10, D11 (amendment 2), from a 1500 ms mouse grab
  const grabFar = async () => { const D = await fresh(), c = await D.centre(); await tapMars(D, 'mouse'); await D.clock(1500); await D.mDown(c.x, c.y); await D.mMove(c.x + 20, c.y); await D.mUp(); return { D, c } }
  // on the control (main) there is no grab, so the far-view checks report that instead of measuring
  if (!(await (async () => { const { D } = await grabFar(); const f = (await D.snap()).focus; await D.close(); return f })())) { out.d9 = out.d10 = out.d11 = { grabbed: false, pass: false } } else
  { let { D, c } = await grabFar(); const f0 = (await D.snap()).focus; await D.page.mouse.move(c.x, c.y); await D.page.mouse.wheel(0, -100); await D.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())))
    const f1 = (await D.snap()).focus; await D.page.mouse.wheel(0, 100); await D.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))); const f2 = (await D.snap()).focus; await D.close()
    ;({ D, c } = await grabFar()); const g0 = (await D.snap()).focus
    await D.touch('touchStart', [{ x: c.x - 50, y: c.y, id: 1 }, { x: c.x + 50, y: c.y, id: 2 }])
    for (let i = 1; i <= 10; i++) await D.touch('touchMove', [{ x: c.x - 50 - 5 * i, y: c.y, id: 1 }, { x: c.x + 50 + 5 * i, y: c.y, id: 2 }])
    await D.touch('touchEnd', []); const g1 = (await D.snap()).focus; await D.close()
    out.d9 = { startRadii: +f0.dist.toFixed(1), wheelInRatio: +(f1.dist / f0.dist).toFixed(4), wheelOutRatio: +(f2.dist / f1.dist).toFixed(4), pinchStartRadii: +g0.dist.toFixed(1), pinchRatio: +(g1.dist / g0.dist).toFixed(4) }
    out.d9.pass = f0.dist > 2500 && Math.abs(out.d9.wheelInRatio - Math.exp(-0.1)) <= 0.01 * Math.exp(-0.1) && out.d9.wheelOutRatio === 1 && Math.abs(out.d9.pinchRatio - 0.5) <= 0.025 && g1.dist > 2500 }
  if (out.d10?.grabbed !== false) { let { D } = await grabFar(); await D.page.evaluate(() => window.DM.back()); const fl = (await D.snap()).flying; await D.page.evaluate(() => { window.__T = 1500 + 4100; window.DM.draw() }); const b = await D.snap(); await D.close()
    ;({ D } = await grabFar()); await D.page.evaluate(() => window.DM.reset()); const r = await D.snap(); await D.close()
    out.d10 = { backFlew: fl, backLanded: !b.flying && !b.focus, resetSolar: !r.flying && !r.focus, pass: fl && !b.flying && !b.focus && !r.flying && !r.focus } }
  if (out.d11?.grabbed !== false) { const { D, c } = await grabFar(); const v0 = await D.page.evaluate(() => window.DM.visibleAt('Mars'))
    if (opt('--shot')) await D.page.locator('canvas').first().screenshot({ path: opt('--shot') })
    await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp(); const v1 = await D.page.evaluate(() => window.DM.visibleAt('Mars')); await D.close()
    out.d11 = { marker: { best: +v0.best.toFixed(1), bg: +v0.bg.toFixed(1) }, centreOffsetAfterOrbitPx: +Math.hypot(v1.x - v1.w / 2, v1.y - v1.h / 2).toFixed(2), centreOffsetBeforePx: +Math.hypot(v0.x - v0.w / 2, v0.y - v0.h / 2).toFixed(2) }
    out.d11.pass = v0.best - v0.bg >= 30 && out.d11.centreOffsetAfterOrbitPx <= 2 }
  { const D = await fresh(), c = await D.centre(); await D.page.evaluate(() => window.DM.focusAt('Mars')); await D.page.evaluate(() => window.DM.back())
    const fl = (await D.snap()).flying; await D.clock(1500); await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp()
    const mid = (await D.snap()).flying; await D.land(); const s = await D.snap(); await D.close()
    out.cases.notGrabbed_back = { flyingAtStart: fl, flyingAfterDrag: mid, landedInSolarView: !s.flying && !s.focus, pass: fl && mid && !s.flying && !s.focus } }
  { let D = await fresh(); let m = await D.marker('Earth'); await D.page.mouse.click(m.x, m.y); await D.land(); const ref = (await D.snap()).focus; await D.close()
    D = await fresh(); const c = await D.centre(); m = await D.marker('Earth'); await D.page.mouse.click(m.x, m.y); await D.clock(1500); await D.mDown(c.x, c.y); await D.mMove(c.x + 100, c.y); await D.mUp()
    const mid = (await D.snap()).flying; await D.land(); const f = (await D.snap()).focus; await D.close()
    out.cases.notGrabbed_earth = { flyingAfterDrag: mid, landedOnPlan: !!f && !!ref && f.body === 'Earth' && Math.abs(f.az - ref.az) < 1e-9, pass: mid && !!f && Math.abs(f.az - ref.az) < 1e-9 } }
  { const D = await fresh(), c = await D.centre(), ref = out.cases.ref_touch.landed; await tapMars(D, 'touch'); await D.clock(1500)
    await D.touch('touchStart', [{ x: c.x - 50, y: c.y, id: 1 }, { x: c.x + 50, y: c.y, id: 2 }])
    for (let i = 1; i <= 10; i++) await D.touch('touchMove', [{ x: c.x - 50 - 5 * i, y: c.y, id: 1 }, { x: c.x + 50 + 5 * i, y: c.y, id: 2 }])
    await D.touch('touchEnd', []); const mid = (await D.snap()).flying; await D.land(); const f = (await D.snap()).focus; await D.close()
    out.d5.pinchDuringFlight = { flyingAfter: mid, landedOnPlan: !!f && Math.abs(f.dist - ref.dist) < 1e-9 && Math.abs(f.az - ref.az) < 1e-9 } }
  // ---- amendment 3 (D12): a mouse drag with no pointerdown (Safari's select popup), hand-made PointerEvents on the canvas ----
  const synth = (D, type, x, y, buttons) => D.page.evaluate(([t, X, Y, b]) => { document.querySelector('#host canvas').dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'mouse', isPrimary: true, buttons: b, button: t === 'pointermove' ? -1 : 0, clientX: X, clientY: Y, bubbles: true, cancelable: true })) }, [type, x, y, buttons])
  const adopt = async (D, c, moves, buttons = 1) => { await synth(D, 'pointermove', c.x, c.y, buttons); for (let i = 1; i <= moves; i++) await synth(D, 'pointermove', c.x + 10 * i, c.y, buttons); if (buttons) await synth(D, 'pointerup', c.x + 10 * moves, c.y, 0) }
  { let D = await fresh(); const c = await D.centre(); let s0 = (await D.snap()).state; await adopt(D, c, 10); let s1 = (await D.snap()).state; await D.close()
    out.d12 = { solar: { dAz: +(s1.az - s0.az).toFixed(5), pass: Math.abs(s1.az - s0.az - 0.5) <= 0.005 } }
    D = await fresh(); await D.page.evaluate(() => window.DM.focusAt('Mars')); const f0 = (await D.snap()).focus; await adopt(D, c, 10); const f1 = (await D.snap()).focus; await D.close()
    out.d12.focus = { dAz: +(f1.az - f0.az).toFixed(5), pass: Math.abs(f1.az - f0.az - 0.5) <= 0.005 }
    D = await fresh(); await tapMars(D, 'mouse'); await D.clock(1500)
    await synth(D, 'pointermove', c.x, c.y, 1); await synth(D, 'pointermove', c.x + 10, c.y, 1); const g = await D.snap()
    for (let i = 2; i <= 11; i++) await synth(D, 'pointermove', c.x + 10 * i, c.y, 1)
    const g1 = await D.snap(); await synth(D, 'pointerup', c.x + 110, c.y, 0); await D.close()
    out.d12.flight = { grabbed: !g.flying && !!g.focus, dAzAfterGrab: g.focus && g1.focus ? +(g1.focus.az - g.focus.az).toFixed(5) : null }
    out.d12.flight.pass = out.d12.flight.grabbed && Math.abs(out.d12.flight.dAzAfterGrab - 0.5) <= 0.005
    D = await fresh(); s0 = (await D.snap()).state; await adopt(D, c, 10, 0); s1 = (await D.snap()).state
    await D.page.evaluate(() => window.DM.focusAt('Mars')); const h0 = (await D.snap()).focus; await adopt(D, c, 10, 0); const h1 = (await D.snap()).focus; await D.close()
    out.d12.hover = { solarDAz: s1.az - s0.az, focusDAz: h1.az - h0.az, pass: s1.az === s0.az && h1.az === h0.az }
    out.d12.pass = out.d12.solar.pass && out.d12.focus.pass && out.d12.flight.pass && out.d12.hover.pass }
  // ---- D5 checks ----
  { const D = await fresh(), c = await D.centre(), s0 = (await D.snap()).state
    await D.mDown(c.x, c.y, { shift: true }); await D.mMove(c.x + 100, c.y); await D.mUp({ shift: true }); const s1 = (await D.snap()).state
    await D.mDown(c.x, c.y, { button: 'right' }); await D.mMove(c.x + 100, c.y); await D.mUp({ button: 'right' }); const s2 = (await D.snap()).state; await D.close()
    const moved = (a, b) => Math.hypot(...a.target.map((v, i) => v - b.target[i]))
    out.d5.shiftPan = { targetMoved: moved(s0, s1), dAz: s1.az - s0.az }; out.d5.rightPan = { targetMoved: moved(s1, s2), dAz: s2.az - s1.az } }
  { const D = await fresh(), c = await D.centre(); await D.page.evaluate(() => window.DM.focusAt('Mars')); const f0 = (await D.snap()).focus
    await D.touch('touchStart', [{ x: c.x - 50, y: c.y, id: 1 }, { x: c.x + 50, y: c.y, id: 2 }])
    for (let i = 1; i <= 10; i++) await D.touch('touchMove', [{ x: c.x - 50 - 5 * i, y: c.y, id: 1 }, { x: c.x + 50 + 5 * i, y: c.y, id: 2 }])
    await D.touch('touchEnd', []); const f1 = (await D.snap()).focus; await D.close()
    out.d5.pinch = { distRatio: f1.dist / f0.dist } }
  { const D = await fresh(), c = await D.centre(), ref = out.cases.ref_mouse.landed; await tapMars(D, 'mouse'); await D.clock(1500)
    await D.page.mouse.move(c.x, c.y); await D.page.mouse.wheel(0, 400); await D.land(); const f = (await D.snap()).focus; await D.close()
    out.d5.wheelDuringFlight = { ignored: near(f.dist, ref.dist, 1e-9) && near(f.az, ref.az, 1e-9) } }
  { const D = await fresh(); const m = await tapMars(D, 'mouse'); const fl = (await D.snap()).flying; await D.clock(1500)
    const j = await D.marker('Jupiter'); if (j) await D.page.mouse.click(j.x, j.y); const still = (await D.snap()).flying
    await D.page.evaluate(() => { window.__T = 1500 + 4100; window.DM.draw() }); const f = (await D.snap()).focus; await D.close() // amendment 1: a new flight, as today
    out.d5.tapOnMarker = { startsFlight: fl, marker: m }; out.d5.tapDuringFlight = { jupiterMarker: j, flyingAfter: still, landedBody: f?.body } }
} finally { await browser.close(); await dev.close() }
out.errors = errors
console.log(`code: ${code}`)
for (const [k, v] of Object.entries(out.cases)) console.log(`  ${k.padEnd(10)} ${JSON.stringify(v)}`)
for (const [k, v] of Object.entries(out.d5)) console.log(`  D5 ${k.padEnd(18)} ${JSON.stringify(v)}`)
for (const k of ['d9', 'd10', 'd11', 'd12']) if (out[k]) console.log(`  ${k.toUpperCase().padEnd(21)} ${JSON.stringify(out[k])}`)
console.log(`errors ${errors.length}${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(out, null, 2))
