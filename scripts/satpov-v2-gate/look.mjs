// SatPOV v2 PR 5f look (evidence only): render Saturn with a given texture, looking down its north pole and in a 3/4 view of the north cap.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/look.mjs --tex <saturn texture .jpg> --name <prefix> --out <dir>
// The harness clock is 6 Jun 2018 (Saturn's north was sunlit then; in 2026 the north pole is dark), so only the lighting date differs from the page.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const tex = opt('--tex') ? readFileSync(opt('--tex')) : null, name = opt('--name'), out = opt('--out'), PORT = 4463
// amendment 1: --t <ISO time> for the lighting date (default 2018-06-06, north sunlit) and --kinds pole,threequarter,southpole
const T = opt('--t') ?? '2018-06-06T00:00:00Z', KINDS = (opt('--kinds') ?? 'pole,threequarter').split(',')
// PR 5g: --body <name> (default Saturn; --tex then replaces <body>.jpg), --toggle <selector> (click it, wait for the credit to change, shoot
// the same views again as <name>-toggled-*); console errors are counted with page errors
const BODY = opt('--body') ?? 'Saturn', TOGGLE = opt('--toggle')
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const dev = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push('console: ' + msg.text()) })
  const texReqs = [] // PR 5g: texture requests, to show a toggled texture loads only on the click
  page.on('request', (r) => { if (r.url().includes('/textures/planets/')) texReqs.push(r.url().split('/').pop()) })
  if (tex) await ctx.route(`**/textures/planets/${BODY.toLowerCase()}.jpg`, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: tex }))
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  await page.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/look.html?t=${T}&body=${BODY}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.LK, null, { timeout: 60000 })
  await page.evaluate(() => window.LK.focus())
  await page.waitForFunction(() => window.LK.ready(), null, { timeout: 60000 })
  const shoot = async (tag) => {
    for (const kind of KINDS) {
      const v = await page.evaluate((k) => window.LK.view(k), kind)
      await page.locator('#host').screenshot({ path: join(out, `${tag}-${kind}-1280.png`) })
      console.log(`${tag} ${kind}: az ${v.az.toFixed(3)} el ${v.el.toFixed(3)}; credit: ${await page.locator('.sp2-credit').textContent()}`)
    }
  }
  await shoot(name)
  if (TOGGLE) {
    console.log(`texture requests before the click: ${texReqs.join(', ')}`)
    const before = await page.locator('.sp2-credit').textContent()
    await page.locator(TOGGLE).click()
    await page.waitForFunction((b) => document.querySelector('.sp2-credit').textContent !== b, before, { timeout: 60000 })
    console.log(`toggle ${TOGGLE}: label now "${await page.locator(TOGGLE).textContent()}", aria-pressed ${await page.locator(TOGGLE).getAttribute('aria-pressed')}`)
    console.log(`texture requests after the click: ${texReqs.join(', ')}`)
    await shoot(`${name}-toggled`)
  }
} finally { await browser.close(); await dev.close() }
console.log(`errors ${errors.length}${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`)
