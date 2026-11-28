// SatPOV v2 PR 4d gate (docs/satpov-v2-pr4d-rules.md): Z1 landing size and, with --z2, the zoom-in limit, orbit at the minimum and the
// zoom-out limit. On a flag-on preview build served on 127.0.0.1:4463 (bucket answered from PR 4's fixture; Earth is not visited).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/landing.mjs --dist <flag-on build> [--tag name] [--z2] [--json file] [--shots dir]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), tag = opt('--tag') ?? 'run', shots = opt('--shots')
if (!dist) { console.error('needs --dist'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z'
const BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon']
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const fx = readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')
const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const rows = [], z2 = [], errors = []
// The disc's run along the canvas's centre column (non-background, contiguous through the centre pixel), from a screenshot.
async function disc(page) {
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const png = (await page.locator('.sp2-canvas').screenshot()).toString('base64')
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data, x = Math.floor(c.width / 2), lit = (y) => { const o = (y * c.width + x) * 4; return Math.abs(d[o] - 5) > 8 || Math.abs(d[o + 1] - 7) > 8 || Math.abs(d[o + 2] - 13) > 8 }
    const cy = Math.floor(c.height / 2); if (!lit(cy)) return { run: 0, w: c.width, h: c.height }
    let a = cy, b = cy; while (a > 0 && lit(a - 1)) a--; while (b < c.height - 1 && lit(b + 1)) b++
    return { run: b - a + 1, w: c.width, h: c.height }
  }, png)
}
const settled = (page) => page.evaluate(() => performance.now()).then((t0) => page.waitForFunction((t) => performance.now() > t + 4800, t0, { timeout: 15000 }))
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  for (const [vw, vh] of [[1280, 800], [390, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: true }), page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
    await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fx }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
    await page.goto(`${base}/satpov-v2?t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
    for (const b of BODIES) {
      await page.selectOption('.sp2-focus', b); await settled(page)
      const m = await disc(page), fh = m.run / m.h, fw = m.run / m.w
      // Z1: 50% of the height (+/-2%) unless 80% of the width is stricter, then 80% of the width (+/-2%); never wider than 80%.
      const widthRules = 0.8 * m.w < 0.5 * m.h
      const ok = widthRules ? Math.abs(fw - 0.8) <= 0.02 : Math.abs(fh - 0.5) <= 0.02 && fw <= 0.8 + 1e-9
      rows.push({ size: vw, body: b, view: `${m.w}x${m.h}`, run: m.run, fillH: +(fh * 100).toFixed(1), fillW: +(fw * 100).toFixed(1), rule: widthRules ? 'width 80%' : 'height 50%', pass: ok })
      if (shots && vw === 1280 && ['Jupiter', 'Saturn'].includes(b)) { mkdirSync(shots, { recursive: true }); await page.locator('.sp2-canvas').screenshot({ path: join(shots, `${tag}-${b.toLowerCase()}-1280.png`), scale: 'css' }) }
      if (args.includes('--z2') && ['Mercury', 'Jupiter', 'Moon'].includes(b)) {
        const box = await page.locator('.sp2-canvas').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2
        await page.mouse.move(cx, cy); for (let i = 0; i < 400; i++) await page.mouse.wheel(0, -500)
        const wheel = await disc(page)
        const cdp = await ctx.newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
        await touch('touchStart', [[cx - 20, cy], [cx + 20, cy]]); for (let k = 1; k <= 10; k++) await touch('touchMove', [[cx - 20 - 20 * k, cy], [cx + 20 + 20 * k, cy]]); await touch('touchEnd', [])
        const pinch = await disc(page)
        const before = (await page.locator('.sp2-canvas').screenshot()).toString('base64')
        await page.mouse.move(cx - 100, cy); await page.mouse.down(); await page.mouse.move(cx + 100, cy, { steps: 8 }); await page.mouse.up()
        const orbit = (await page.locator('.sp2-canvas').screenshot()).toString('base64') !== before
        await page.mouse.move(cx, cy); for (let i = 0; i < 400; i++) await page.mouse.wheel(0, 500)
        const out = await disc(page)
        const lim = (x) => x.run / x.h <= 1 + 1e-9 && x.run / x.w <= 0.8 + 0.01
        z2.push({ size: vw, body: b, wheelH: +(wheel.run / wheel.h * 100).toFixed(1), wheelW: +(wheel.run / wheel.w * 100).toFixed(1), pinchH: +(pinch.run / pinch.h * 100).toFixed(1), pinchW: +(pinch.run / pinch.w * 100).toFixed(1), orbit, outRun: out.run, pass: lim(wheel) && lim(pinch) && orbit && out.run <= 2 })
        await page.click('.sp2-back'); await settled(page)
      }
    }
    await ctx.close()
  }
} finally { await browser.close(); srv.kill() }
const bad = rows.filter((r) => !r.pass)
console.log(`Z1 landing (${tag}): ${rows.length - bad.length} of ${rows.length} pass; errors ${errors.length}`)
for (const r of rows) console.log(`  ${String(r.size).padEnd(5)} ${r.body.padEnd(8)} view ${r.view.padEnd(9)} disc ${String(r.run).padStart(4)} px = ${String(r.fillH).padStart(5)}% of height, ${String(r.fillW).padStart(5)}% of width (${r.rule})${r.pass ? '' : '  FAIL'}`)
for (const z of z2) console.log(`Z2 ${z.size} ${z.body}: wheel in ${z.wheelH}% h / ${z.wheelW}% w; pinch ${z.pinchH}% h / ${z.pinchW}% w; orbit at the minimum ${z.orbit}; zoomed out disc ${z.outRun} px${z.pass ? '' : '  FAIL'}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ rows, z2, errors }, null, 2))
process.exit(bad.length || z2.some((z) => !z.pass) || errors.length ? 1 : 0)
