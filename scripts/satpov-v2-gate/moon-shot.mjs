// SatPOV v2 PR 5b amendment 3: one Moon screenshot at 1280, taken the same way as imagery-preview.mjs's I6 shots (same viewport, time,
// fixture interception, focus and wait), so it sits next to the pre-stretch one.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/moon-shot.mjs --dist <flag-on build> --out <png>
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), out = opt('--out')
if (!dist || !out) { console.error('needs --dist and --out'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z'
const require = createRequire(import.meta.url)
const { chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))
const fx = readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')
const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
try {
  for (let i = 0; i < 50; i++) { try { await fetch(base); break } catch { await new Promise((r) => setTimeout(r, 200)) } }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fx }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
  await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
  { const s = await page.evaluate(() => performance.now()); await page.waitForFunction(([t, d]) => performance.now() > t + d, [s, 2000]) }
  await page.selectOption('.sp2-focus', 'Moon')
  const t0 = await page.evaluate(() => performance.now()); await page.waitForFunction(([t, d]) => performance.now() > t + d, [t0, 4800], { timeout: 15000 })
  await page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 10000 })
  const credit = await page.locator('.sp2-credit').innerText()
  await page.locator('.sp2-canvas').screenshot({ path: out, scale: 'css' })
  console.log(`Moon screenshot ${out}; credit "${credit}"; page errors ${errors.length}`)
} finally { await browser.close(); srv.kill() }
