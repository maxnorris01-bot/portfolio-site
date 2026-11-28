// SatPOV v2 PR 5 gate (docs/satpov-v2-pr5-rules.md): I3 orientation (grid on the seven bodies, landmarks on Mars, Mercury and Venus).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/imagery.mjs [--control] [--json file]
// --control shifts every texture by 30 degrees (harness only); it exits 0 when the control FAILS both checks on every body, as required.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const control = args.includes('--control'), shift = control ? 30 : 0
// --serve (I7 for Max): only serve the harness on 127.0.0.1:4463 until Ctrl-C
const PORT = 4463, T = '2026-01-01T00:00:00Z'
if (args.includes('--serve')) { const s = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); console.log(`Harness on http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/imagery.html?mode=fps (Ctrl-C to stop)`); await new Promise(() => {}) }
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const dev = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], grid = [], lms = []
try {
  for (const pass of ['grid', 'landmark']) {
    // a fresh page per check kind, so a body's texture from one check does not carry into the other
    const page = await (await browser.newContext({ viewport: { width: 700, height: 420 } })).newPage()
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/imagery.html?t=${T}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.I, null, { timeout: 60000 })
    if (pass === 'grid') for (const b of await page.evaluate(() => window.I.BODIES)) grid.push(await page.evaluate(([n, s]) => window.I.gridCheck(n, s), [b, shift]))
    else for (const b of await page.evaluate(() => window.I.landmarkBodies)) lms.push(await page.evaluate(([n, s]) => window.I.landmarkCheck(n, s), [b, shift]))
    await page.context().close()
  }
} finally { await browser.close(); await dev.close() }
const tag = control ? 'CONTROL (textures shifted 30 deg)' : 'real'
console.log(`I3 grid, ${tag}:`)
for (const g of grid) console.log(`  ${g.body.padEnd(8)} ${g.samples} cells sampled, ${g.wrong} wrong${g.examples.length ? ' e.g. ' + g.examples.join(' ') : ''}  ${g.pass ? 'pass' : 'FAIL'}`)
console.log(`I3 landmarks, ${tag}:`)
for (const l of lms) console.log(`  ${l.body.padEnd(8)} ${l.landmark.padEnd(17)} best offset ${l.offsetDeg} deg (dlon ${l.dlon}, dlat ${l.dlat}), NCC ${l.ncc}${l.edge ? ', on the search edge' : ''}  ${l.pass ? 'pass' : 'FAIL'}`)
console.log(`errors ${errors.length}${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ control, grid, lms, errors }, null, 2))
const ok = control ? grid.every((g) => !g.pass) && lms.every((l) => !l.pass) : grid.every((g) => g.pass) && lms.every((l) => l.pass) && !errors.length
console.log(control ? (ok ? 'CONTROL FAILS both checks on every body, as required' : 'CONTROL PASSES somewhere: STOP') : ok ? 'I3 PASS' : 'I3 FAIL')
process.exit(ok ? 0 : 1)
