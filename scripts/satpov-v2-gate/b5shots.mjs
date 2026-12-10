// B5 plain renders from the real page: the System panel at 1280 and 640, the whole-system view, the Sun view (DPR 1), one Fly there flight (mid-flight and arrived).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/b3shots.mjs --out <dir>
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2), out = args[args.indexOf('--out') + 1]; mkdirSync(out, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const dev = await createServer({ root, server: { watch: null, hmr: false, port: 4481, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const T0 = '2026-12-06T12:00:00Z'
const shot = async (name, w, h, act) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await c.newPage()
  await p.goto(`http://127.0.0.1:4481/satpov-v2?t=${T0}`, { waitUntil: 'load' })
  await p.waitForFunction(() => document.querySelector('.sp2-craft') && window.__craft?.live?.length >= 1, null, { timeout: 90000 })
  await p.waitForTimeout(2500); await act(p); await p.waitForTimeout(900)
  await p.locator('.sp2-view').screenshot({ path: join(out, name) }); await c.close()
}
const wheel = async (p, dy, n) => { const b = await p.locator('canvas.sp2-canvas').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(150) } }
const go = async (p, chip) => { await p.locator(`.sp2-chip[data-chip="${chip}"]`).click(); await p.locator('.sp2-navigate').click(); await p.waitForTimeout(6500) }
await shot('1-back-after-fly-there-voyager2-1280.png', 1280, 720, async (p) => { await p.locator('.sp2-chip[data-chip="System"]').click(); await p.locator('.sp2-panel .sp2-crow[data-craft="voyager-2"]').click(); await p.waitForTimeout(6500) })
await shot('2-system-panel-1280.png', 1280, 720, async (p) => { await p.locator('.sp2-chip[data-chip="System"]').click(); await p.waitForTimeout(800) })
await shot('3-jupiter-juno-label-1280.png', 1280, 720, async (p) => { await go(p, 'Jupiter'); await wheel(p, 1000, 4); await p.waitForTimeout(800) })
await shot('4-sun-show-spacecraft-1280.png', 1280, 720, async (p) => { await go(p, 'Sun'); await p.locator('.sp2-sunsc').click(); await p.waitForTimeout(6500) })
await shot('5-mars-mro-label-1280.png', 1280, 720, async (p) => { await go(p, 'Mars'); await wheel(p, 400, 2); await p.waitForTimeout(800) })
await shot('6-sun-spacecraft-390.png', 390, 740, async (p) => { await go(p, 'Sun'); await p.locator('.sp2-sunsc').click(); await p.waitForTimeout(6500) })
await browser.close(); await dev.close()
