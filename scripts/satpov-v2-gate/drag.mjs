// SatPOV v2 PR 5e gate (docs/satpov-v2-pr5e-rules.md): D1 to D5, the first drag around a planet flight, with real browser input
// (Playwright mouse, CDP touch) on the drag harness and a controlled flight clock.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/drag.mjs [--code main] [--json file]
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
    const j = await D.marker('Jupiter'); if (j) await D.page.mouse.click(j.x, j.y); const still = (await D.snap()).flying; await D.land(); const f = (await D.snap()).focus; await D.close()
    out.d5.tapOnMarker = { startsFlight: fl, marker: m }; out.d5.tapDuringFlight = { jupiterMarker: j, flyingAfter: still, landedBody: f?.body } }
} finally { await browser.close(); await dev.close() }
out.errors = errors
console.log(`code: ${code}`)
for (const [k, v] of Object.entries(out.cases)) console.log(`  ${k.padEnd(10)} ${JSON.stringify(v)}`)
for (const [k, v] of Object.entries(out.d5)) console.log(`  D5 ${k.padEnd(18)} ${JSON.stringify(v)}`)
console.log(`errors ${errors.length}${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(out, null, 2))
