// SatPOV v2 PR 5d gate on a flag-on preview build (docs/satpov-v2-pr5d-rules.md): E9 the Uranus and Neptune credit lines (inside the
// viewport, contrast, no overlap) at 390, 1011 and 1280 px; E6 Neptune's estimate is never shown without "estimated, not imaged";
// E10 lazy, delayed (3 s) and failed (404) Neptune texture loads; one screenshot of Neptune's north. Helpers copied from rings-preview.mjs.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/pr5d-preview.mjs --dist <flag-on build> [--shots dir] [--json file]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), shots = opt('--shots')
if (!dist) { console.error('needs --dist'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', RING = 'neptune.jpg'
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const fx = readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')
const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const results = [], report = {}
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
async function openPage(vw, vh, ringRoute) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } }), page = await ctx.newPage()
  const errors = [], ring = [], loaded = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => { if (r.url().endsWith('/' + RING)) ring.push(Date.now()) })
  page.on('response', (r) => { if (r.url().endsWith('/' + RING) && r.status() === 200) loaded.push(Date.now()) })
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fx }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
  if (ringRoute) await ctx.route('**/' + RING, ringRoute)
  await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
  return { ctx, page, errors, ring, loaded }
}
const after = (page, ms) => page.evaluate(() => performance.now()).then((t0) => page.waitForFunction(([t, d]) => performance.now() > t + d, [t0, ms], { timeout: ms + 10000 }))
const still = async (page) => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
// I2 contrast of the credit against the real pixels behind it (PR 4b's method), and no overlap with controls, labels or the time caption.
async function creditCheck(page, vw) {
  await still(page)
  const info = await page.evaluate(() => {
    const el = document.querySelector('.sp2-credit'); if (!el || el.hidden) return null
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(), px = (v) => parseFloat(v) || 0
    const box = { x: r.left + px(cs.paddingLeft), y: r.top + px(cs.paddingTop), width: r.width - px(cs.paddingLeft) - px(cs.paddingRight), height: r.height - px(cs.paddingTop) - px(cs.paddingBottom) }
    const others = [...document.querySelectorAll('.sp2-bar > *, .sp2-label, .sp2-satlabel, .sp2-time')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect())
    const overlaps = others.filter((o) => o.left < r.right && r.left < o.right && o.top < r.bottom && r.top < o.bottom).length
    return { color: cs.color, outer: { x: r.left, y: r.top, width: r.width, height: r.height }, box, overlaps, text: el.textContent }
  })
  if (!info) return null
  await page.evaluate(() => { const s = document.createElement('style'); s.id = '__p'; s.textContent = '.sp2-credit { color: transparent !important; }'; document.head.append(s) })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const png = (await page.screenshot({ clip: info.outer, scale: 'css' })).toString('base64')
  await page.evaluate(() => document.getElementById('__p')?.remove())
  const p10 = await page.evaluate(async ({ png, info }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }, L = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
    const t = info.color.match(/[\d.]+/g).map(Number), Lt = L(t[0], t[1], t[2]), rs = []
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const X = info.outer.x + x + 0.5, Y = info.outer.y + y + 0.5; if (X < info.box.x || X > info.box.x + info.box.width || Y < info.box.y || Y > info.box.y + info.box.height) continue; const o = (y * c.width + x) * 4, Lb = L(d[o], d[o + 1], d[o + 2]); rs.push((Math.max(Lt, Lb) + 0.05) / (Math.min(Lt, Lb) + 0.05)) }
    rs.sort((a, b) => a - b); return rs[Math.floor(rs.length * 0.1)] ?? 0
  }, { png, info })
  return { contrast: +p10.toFixed(2), overlaps: info.overlaps, text: info.text, size: vw }
}
const credit = (page) => page.evaluate(() => { const c = document.querySelector('.sp2-credit'); return c && !c.hidden ? c.textContent : '' })
const textured = (page, ms) => page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: ms }).then(() => true, () => false)
const LABEL = /estimated, not imaged/
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  // ---- E10 lazy, E6 label, screenshot of Neptune's north ----
  const a = await openPage(1280, 800)
  await after(a.page, 2000); const onLoad = a.ring.length
  await a.page.selectOption('.sp2-focus', 'Uranus'); await after(a.page, 4800); const afterUranus = a.ring.length
  await a.page.selectOption('.sp2-focus', 'Neptune'); await after(a.page, 4800); const on = await textured(a.page, 10000); const afterNeptune = a.ring.length
  check(`E10 lazy: neptune.jpg requests on load ${onLoad}, after Uranus ${afterUranus}, after Neptune ${afterNeptune}; textured ${on}`, onLoad === 0 && afterUranus === 0 && afterNeptune === 1 && on)
  const lab = await credit(a.page)
  check(`E6 Neptune textured with the label: "${lab.slice(-60)}"`, on && LABEL.test(lab))
  // E6 rule: the estimate is on screen when Neptune is focused and neptune.jpg has loaded (independent of the label); then the visible
  // credit must carry the label. The control hides the credit while the texture stays on: the rule must report a violation.
  const violation = async (p) => p.loaded.length > 0 && (await p.page.evaluate(() => document.querySelector('.sp2-focus').value)) === 'Neptune' && !LABEL.test(await credit(p.page))
  const real = await violation(a)
  await a.page.evaluate(() => { document.querySelector('.sp2-credit').hidden = true })
  const ctl = await violation(a)
  await a.page.evaluate(() => { document.querySelector('.sp2-credit').hidden = false })
  check(`E6 rule: estimate on screen without its label: real ${real} (must be false); control with the label hidden ${ctl} (must be true)`, !real && ctl)
  // amendment 9: Uranus's fill and Voyager zones must be shown with their labels (independent of the label: uranus.jpg loaded and Uranus focused)
  { const u = await openPage(1280, 800); let uLoaded = 0; u.page.on('response', (r) => { if (r.url().endsWith('/uranus.jpg') && r.status() === 200) uLoaded++ })
    await u.page.selectOption('.sp2-focus', 'Uranus'); await after(u.page, 4800); await textured(u.page, 10000)
    const ULAB = (t) => /south of 4° N: Hubble archive images .*blue, green and red filters/.test(t) // PR 5h (was amendment 10's fill label)
    const uv = async () => uLoaded > 0 && (await u.page.evaluate(() => document.querySelector('.sp2-focus').value)) === 'Uranus' && !ULAB(await credit(u.page))
    const r0 = await uv(); await u.page.evaluate(() => { document.querySelector('.sp2-credit').hidden = true }); const c0 = await uv(); await u.page.evaluate(() => { document.querySelector('.sp2-credit').hidden = false })
    check(`Uranus label rule (amendment 9): fill or Voyager shown without its label: real ${r0} (must be false); control with the label hidden ${c0} (must be true)`, !r0 && c0)
    await u.ctx.close() }
  if (shots) {
    mkdirSync(shots, { recursive: true }); const box = await a.page.locator('.sp2-canvas').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2
    await a.page.mouse.move(cx, cy); await a.page.mouse.down(); await a.page.mouse.move(cx, cy + 400, { steps: 20 }); await a.page.mouse.up(); await after(a.page, 500)
    await a.page.locator('.sp2-canvas').screenshot({ path: join(shots, 'neptune-north-1280.png'), scale: 'css' })
  }
  if (shots) { // amendment 6: Uranus's south from the pole view (drag up to the elevation limit), after the final build
    const u = await openPage(1280, 800); await u.page.selectOption('.sp2-focus', 'Uranus'); await after(u.page, 4800); await textured(u.page, 10000)
    await u.page.locator('.sp2-canvas').screenshot({ path: join(shots, 'uranus-equator-1280.png'), scale: 'css' }) // amendment 10: the landing (equator-side) view
    const bx = await u.page.locator('.sp2-canvas').boundingBox(), ux = bx.x + bx.width / 2, uy = bx.y + bx.height / 2
    await u.page.mouse.move(ux, uy); await u.page.mouse.down(); await u.page.mouse.move(ux, uy - 400, { steps: 20 }); await u.page.mouse.up(); await after(u.page, 500)
    await u.page.locator('.sp2-canvas').screenshot({ path: join(shots, 'uranus-south-1280.png'), scale: 'css' }); await u.ctx.close()
  }
  const sizes = [[1280, 800, a]]
  for (const [vw, vh] of [[1011, 800], [390, 844]]) { const p = await openPage(vw, vh); sizes.push([vw, vh, p]) }
  for (const [vw, vh, p] of sizes) {
    for (const body of ['Uranus', 'Neptune']) {
      await p.page.selectOption('.sp2-focus', body); await after(p.page, 4800); await textured(p.page, 10000)
      const box = await p.page.evaluate(() => { const r = document.querySelector('.sp2-credit').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } })
      const inside = box.l >= 0 && box.t >= 0 && box.r <= vw && box.b <= vh, c = await creditCheck(p.page, vw)
      report[`e9_${body}_${vw}`] = { box, ...c }
      const words = body === 'Neptune' ? LABEL.test(c?.text || '') : /south of 4° N: Hubble archive images .*blue, green and red filters/.test(c?.text || '') /* PR 5h */
      check(`E9 ${body} ${vw}x${vh}: box ${Math.round(box.l)},${Math.round(box.t)} to ${Math.round(box.r)},${Math.round(box.b)} inside ${inside}; contrast ${c?.contrast}; overlaps ${c?.overlaps}; wording ${words}; errors ${p.errors.length}`, inside && !!c && c.contrast >= 4.5 && c.overlaps === 0 && words && p.errors.length === 0, p.errors.slice(0, 2).join(' | '))
    }
    await p.ctx.close()
  }
  // ---- E10 delayed (3 s) ----
  let servedAt = null
  const d = await openPage(1280, 800, async (route) => { await new Promise((r) => setTimeout(r, 3000)); servedAt = Date.now(); await route.continue() })
  const t0 = Date.now(); await d.page.selectOption('.sp2-focus', 'Neptune')
  await after(d.page, 1500); const early = (await credit(d.page)) !== ''
  const onAt = await textured(d.page, 15000).then((ok) => (ok ? Date.now() - t0 : null))
  const back = await d.page.evaluate(() => !document.querySelector('.sp2-back').hidden)
  check(`E10 delayed 3 s: current texture (no credit) while waiting ${!early}; served after ${servedAt && servedAt - t0} ms, textured at ${onAt} ms; flight not blocked ${back}; errors ${d.errors.length}`, !early && onAt !== null && back && d.errors.length === 0, d.errors.slice(0, 2).join(' | '))
  await d.ctx.close()
  // ---- E10 failed (404) ----
  const f = await openPage(1280, 800, (route) => route.fulfill({ status: 404, body: '' }))
  await f.page.selectOption('.sp2-focus', 'Neptune'); await after(f.page, 6000)
  const fs = await f.page.evaluate(() => ({ credit: !document.querySelector('.sp2-credit').hidden, focus: document.querySelector('.sp2-focus').value }))
  const pageErrors = f.errors.filter((e) => !/Failed to load resource/.test(e))
  check(`E10 failed (404): placeholder kept (no credit) ${!fs.credit}; focused on ${fs.focus}; script errors ${pageErrors.length}; browser network-log lines ${f.errors.length - pageErrors.length}`, !fs.credit && fs.focus === 'Neptune' && pageErrors.length === 0, f.errors.slice(0, 2).join(' | '))
  await f.ctx.close()
} finally { await browser.close(); srv.kill() }
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report }, null, 2))
process.exit(bad.length ? 1 : 0)
