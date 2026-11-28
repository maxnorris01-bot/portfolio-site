// SatPOV v2 PR 1 flag check (docs/satpov-v2-pr1-rules.md, K1 K2 K3), modelled on scripts/ui-editor-gate/flags.mjs.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/flags.mjs [--out dir] [--only off|on] [--dist dir]
// Builds the site with VITE_SHOW_SATPOV_V2 unset (OFF) and "true" (ON) into <out>/dist-off and <out>/dist-on (default out: the OS temp
// folder), serves each with `vite preview` on port 4463 and checks it in headless Chromium:
//   OFF (K1)  no "SatPOV v2" nav entry, no v2 text on /, /satellite-conjunction-screening or /satpov-v2, /satpov-v2 is the NotFound page
//             with no canvas, and the page's chunk (assets/SatpovV2*.js) is never requested
//   ON  (K2)  the nav entry is the last tool button; five rounds of entering /satpov-v2 from the nav and leaving to Home: one WebGL
//             context while on the page (a canvas filling the view), none after leaving; 0 console errors and 0 page errors
//   K3        no robots.txt or sitemap in public/ or the build; vercel.json has no /satpov-v2 entry (noindex is not part of PR 1)
// --only off|on runs one part; --dist uses an existing build for it instead of building (the control: --only off --dist <a flag-ON build>
// must FAIL).
import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const args = process.argv.slice(2)
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const out = opt('--out') ?? join(tmpdir(), 'satpov-v2-gate')
const only = opt('--only')
const givenDist = opt('--dist')
if (givenDist && !only) { console.error('--dist needs --only off|on'); process.exit(2) }
const PORT = 4463
const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const V2 = /SatPOV v2|satpov-v2/i

let chromium
try {
  const require = createRequire(import.meta.url)
  ;({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined)))
} catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }

const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }

function build(flag) {
  const dir = join(out, flag ? 'dist-on' : 'dist-off')
  mkdirSync(dir, { recursive: true })
  const env = { ...process.env }
  delete env.VITE_SHOW_SATPOV_V2
  if (flag) env.VITE_SHOW_SATPOV_V2 = 'true'
  const b = spawnSync(process.execPath, [vite, 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, env, encoding: 'utf8' })
  if (b.status !== 0) { console.error(b.stdout, b.stderr); process.exit(1) }
  return dir
}

async function serve(dir) {
  const srv = spawn(process.execPath, [vite, 'preview', '--outDir', dir, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) return srv } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 250)) }
  srv.kill(); throw new Error('vite preview did not start')
}

// Runs in the page before any script: counts WebGL contexts and their losses (K2).
function countContexts() {
  const seen = []
  window.__gl = seen
  const orig = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = orig.call(this, type, ...rest)
    if (ctx && /^(webgl|webgl2|experimental-webgl)$/.test(type) && !seen.some((s) => s.ctx === ctx)) {
      const rec = { ctx, canvas: this, lost: false }
      seen.push(rec)
      this.addEventListener('webglcontextlost', () => { rec.lost = true })
    }
    return ctx
  }
}
const glState = () => {
  const mine = window.__gl.filter((s) => s.canvas.classList.contains('sp2-canvas'))
  return { created: mine.length, lost: mine.filter((s) => s.lost).length, others: window.__gl.length - mine.length }
}

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const parts = only ? [only === 'on'] : [false, true]
const summary = {}
try {
  for (const flag of parts) {
    const tag = flag ? 'ON ' : 'OFF'
    const dir = givenDist ?? build(flag)
    const chunks = existsSync(join(dir, 'assets')) ? readdirSync(join(dir, 'assets')).filter((f) => /^SatpovV2.*\.js$/.test(f)) : []
    const srv = await serve(dir)
    try {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      await ctx.addInitScript(countContexts)
      const page = await ctx.newPage()
      const requested = [], consoleErrors = [], pageErrors = []
      page.on('request', (r) => { if (/SatpovV2/.test(r.url())) requested.push(r.url()) })
      page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
      page.on('pageerror', (e) => pageErrors.push(String(e)))
      const base = `http://127.0.0.1:${PORT}`
      await page.goto(`${base}/`, { waitUntil: 'load' })
      await page.waitForSelector('main')
      const nav = (await page.locator('header.nav a, header.nav button').allInnerTexts()).map((t) => t.trim()).filter((t) => t !== 'MAX NORRIS')
      if (!flag) {
        check(`${tag} K1 nav has no v2 entry: ${nav.join(', ')}`, !nav.some((t) => V2.test(t)))
        check(`${tag} K1 no v2 text on Home`, !V2.test(await page.locator('body').innerText()))
        await page.goto(`${base}/satellite-conjunction-screening`, { waitUntil: 'load' })
        await page.waitForSelector('main')
        check(`${tag} K1 no v2 text on /satellite-conjunction-screening`, !V2.test(await page.locator('body').innerText()))
        await page.goto(`${base}/satpov-v2`, { waitUntil: 'load' })
        await page.waitForSelector('main')
        const title = await page.locator('.page-title').first().innerText().catch(() => '')
        check(`${tag} K1 /satpov-v2 is the NotFound page`, title === 'Page not found', `title "${title}"`)
        check(`${tag} K1 /satpov-v2 has no canvas`, (await page.locator('canvas').count()) === 0)
        check(`${tag} K1 no v2 text on /satpov-v2`, !V2.test(await page.locator('body').innerText()))
        check(`${tag} K1 the page's chunk was never requested (in the build: ${chunks.join(', ') || 'none'})`, requested.length === 0, requested.join(' '))
        summary.off = { nav, chunks, requested: requested.length }
      } else {
        check(`${tag} K2 nav: ${nav.join(', ')}`, nav[nav.length - 1] === 'SatPOV v2')
        check(`${tag} K2 Home did not request the page's chunk`, requested.length === 0, requested.join(' '))
        const rounds = []
        let maxLive = 0
        for (let i = 1; i <= 5; i++) {
          await page.getByRole('link', { name: 'SatPOV v2', exact: true }).first().click()
          await page.waitForSelector('.sp2-canvas')
          await page.waitForFunction(() => window.__gl.some((s) => s.canvas.classList.contains('sp2-canvas') && !s.lost))
          const inside = await page.evaluate(glState)
          const box = await page.locator('.sp2-canvas').boundingBox()
          // The container's content box (padding excluded): the width the view can fill (iteration 1: the first run used the border box).
          const container = await page.locator('.sp2-page .page-container').evaluate((el) => { const cs = getComputedStyle(el); return { width: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) } })
          const buf = await page.evaluate(() => { const c = document.querySelector('.sp2-canvas'); return { w: c.width, h: c.height } })
          await page.getByRole('link', { name: 'Home', exact: true }).first().click()
          await page.waitForSelector('.home-slot-live, .home-title')
          const released = await page.waitForFunction((n) => window.__gl.filter((s) => s.canvas.classList.contains('sp2-canvas') && s.lost).length === n, i, { timeout: 5000 }).then(() => true, () => false)
          const after = await page.evaluate(glState)
          const liveIn = inside.created - inside.lost, liveOut = after.created - after.lost
          maxLive = Math.max(maxLive, liveIn)
          rounds.push({ round: i, liveIn, liveOut, released, canvas: box && { w: Math.round(box.width), h: Math.round(box.height) }, container: container && Math.round(container.width), buffer: buf })
          check(`${tag} K2 round ${i}: 1 context on the page, 0 after leaving`, liveIn === 1 && liveOut === 0 && released, `in ${liveIn}, out ${liveOut}`)
          check(`${tag} K2 round ${i}: canvas fills the view`, !!box && !!container && box.width >= container.width - 3 && box.height >= 300 && buf.w > 0 && buf.h > 0, `canvas ${box && Math.round(box.width)}x${box && Math.round(box.height)}, container ${container && Math.round(container.width)}, buffer ${buf.w}x${buf.h}`)
        }
        const total = await page.evaluate(glState)
        check(`${tag} K2 five rounds: ${total.created} created, ${total.lost} released, at most ${maxLive} live (other contexts on the site: ${total.others})`, total.created === 5 && total.lost === 5 && maxLive === 1)
        check(`${tag} K2 the page's chunk is a separate lazy file: ${chunks.join(', ') || 'none'}`, chunks.length >= 1 && requested.length > 0)
        check(`${tag} K2 0 console errors`, consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '))
        check(`${tag} K2 0 page errors`, pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
        summary.on = { nav, chunks, rounds, total, maxLive, consoleErrors, pageErrors }
      }
      await ctx.close()
    } finally { srv.kill() }
    if (!givenDist || only === 'on') {
      const files = readdirSync(dir).filter((f) => /^(robots\.txt|sitemap.*\.xml)$/i.test(f))
      check(`${tag} K3 no robots.txt or sitemap in the build`, files.length === 0, files.join(', '))
    }
  }
  const pub = readdirSync(join(root, 'public')).filter((f) => /^(robots\.txt|sitemap.*\.xml)$/i.test(f))
  check('K3 no robots.txt or sitemap in public/', pub.length === 0, pub.join(', '))
  check('K3 vercel.json has no /satpov-v2 entry', !V2.test(readFileSync(join(root, 'vercel.json'), 'utf8')))
} finally { await browser.close() }

mkdirSync(out, { recursive: true })
writeFileSync(join(out, `flags-${only ?? 'all'}${givenDist ? '-given' : ''}.json`), JSON.stringify({ results, summary }, null, 2))
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
process.exit(bad.length ? 1 : 0)
