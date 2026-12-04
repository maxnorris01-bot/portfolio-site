// SatPOV v2 PR 5 gate on a flag-on preview build (docs/satpov-v2-pr5-rules.md): I4 lazy, delayed and failed loads; I2 credit line
// (wording, contrast, no overlap); I6 one 640 px screenshot per body at its landing distance (1280 viewport).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/imagery-preview.mjs --dist <flag-on build> [--shots dir] [--json file]
// Served with `vite preview` on 127.0.0.1:4463; the bucket answered from PR 4's fixture (Earth is not visited).
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), shots = opt('--shots')
if (!dist) { console.error('needs --dist'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z'
const BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon'] // PR 5b: the Moon
const WORDS = { Venus: /radar map, not a photograph/i, Jupiter: /polar caps from JunoCam .*PJ54.*PJ17.*cloud tops as of .*not the planet.s present appearance/i /* PR 5h */, Saturn: /composite of 14 Sep 2026, 22 Aug 2024 .*and 6 Jun 2018 .*cloud tops as of .*not the planet.s present appearance/i /* PR 5f amendment 1 */, Uranus: /south of 4° N: Hubble archive images .*blue, green and red filters.*1997.*F467M.*2006.*F658N.*colour scaled to match.*cloud tops as of .*not the planet.s present appearance/i /* PR 5h, colour build */ /* PR 5d amendment 10 */, Neptune: /cloud tops as of .*not the planet.s present appearance.*estimated, not imaged/i /* PR 5d E6 */, Mercury: /MESSENGER/, Mars: /Viking/, Moon: /LROC WAC.*greyscale/ }
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const fx = readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')
const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const results = [], report = {}
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
async function openPage(vw, vh, textureRoute) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } }), page = await ctx.newPage()
  const errors = [], tex = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
  // gate maintenance (PR 5c): count only the planet textures (*.jpg); Saturn's ring strip (saturn-rings.png) shares the folder
  page.on('request', (r) => { if (r.url().includes('/textures/planets/') && r.url().endsWith('.jpg')) tex.push({ file: r.url().split('/').pop(), at: Date.now() }) })
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fx }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
  if (textureRoute) await ctx.route('**/textures/planets/**', textureRoute)
  await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
  return { ctx, page, errors, tex }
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
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  // ---- I4 lazy + I2 wording and contrast at 1280 + I6 screenshots ----
  const a = await openPage(1280, 800)
  await after(a.page, 2000)
  const onLoad = a.tex.length
  const visited = [], credits = []
  for (const b of BODIES) {
    await a.page.selectOption('.sp2-focus', b); await after(a.page, 4800)
    await a.page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 10000 }).catch(() => {})
    visited.push(b)
    const req = [...new Set(a.tex.map((t) => t.file))]
    const cc = await creditCheck(a.page, 1280)
    credits.push({ body: b, req: req.length, ...cc, words: !!cc && WORDS[b].test(cc.text) })
    if (shots) { mkdirSync(shots, { recursive: true }); await a.page.locator('.sp2-canvas').screenshot({ path: join(shots, `${b.toLowerCase()}-1280.png`), scale: 'css' }) }
  }
  const files = [...new Set(a.tex.map((t) => t.file))]
  report.lazy = { onLoad, files, credits }
  check(`I4 lazy: ${onLoad} texture requests on page load; after visiting ${visited.length} bodies one by one, requested ${files.join(', ')}; requests grew one body at a time ${credits.map((c) => c.req).join('/')}`, onLoad === 0 && files.length === BODIES.length && credits.every((c, i) => c.req === i + 1))
  for (const c of credits) check(`I2 ${c.body} 1280: credit "${(c.text || '').slice(0, 70)}…" wording ${c.words}, contrast ${c.contrast}, overlaps ${c.overlaps}`, c.words && c.contrast >= 4.5 && c.overlaps === 0)
  check(`I4/I2 errors on the 1280 page: ${a.errors.length}`, a.errors.length === 0, a.errors.slice(0, 2).join(' | '))
  await a.ctx.close()
  // ---- I2 at 390 (Jupiter, the longest credit) ----
  const b = await openPage(390, 800)
  await b.page.selectOption('.sp2-focus', 'Jupiter'); await after(b.page, 4800); await b.page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 10000 }).catch(() => {})
  const c390 = await creditCheck(b.page, 390)
  check(`I2 Jupiter 390: contrast ${c390?.contrast}, overlaps ${c390?.overlaps}`, !!c390 && c390.contrast >= 4.5 && c390.overlaps === 0)
  await b.ctx.close()
  // PR 5h: Jupiter's credit at 1011 too (the 390 and 1280 checks above; Uranus and Neptune at all three in pr5d-preview)
  const b2 = await openPage(1011, 800)
  await b2.page.selectOption('.sp2-focus', 'Jupiter'); await after(b2.page, 4800); await b2.page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 10000 }).catch(() => {})
  const c1011 = await creditCheck(b2.page, 1011)
  check(`I2 Jupiter 1011: contrast ${c1011?.contrast}, overlaps ${c1011?.overlaps}`, !!c1011 && c1011.contrast >= 4.5 && c1011.overlaps === 0)
  await b2.ctx.close()
  // ---- I4 delayed (3 s) ----
  let servedAt = null
  const d = await openPage(1280, 800, async (route) => { await new Promise((r) => setTimeout(r, 3000)); servedAt = Date.now(); await route.continue() })
  const t0 = Date.now()
  await d.page.selectOption('.sp2-focus', 'Mars')
  const creditAt = await d.page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 15000 }).then(() => Date.now() - t0, () => null)
  const backShown = await d.page.evaluate(() => !document.querySelector('.sp2-back').hidden)
  report.delayed = { creditAt, servedAfterMs: servedAt && servedAt - t0, errors: d.errors }
  check(`I4 delayed 3 s: texture served after ${servedAt && servedAt - t0} ms; textured focus (credit) at ${creditAt} ms; flight not blocked (4 s flight, credit by 5.5 s) ${creditAt !== null && creditAt <= 5500}; errors ${d.errors.length}`, creditAt !== null && creditAt <= 5500 && backShown && d.errors.length === 0, d.errors.slice(0, 2).join(' | '))
  await d.ctx.close()
  // ---- I4 failed (404) ----
  const f = await openPage(1280, 800, (route) => route.fulfill({ status: 404, body: '' }))
  await f.page.selectOption('.sp2-focus', 'Neptune'); await after(f.page, 5500)
  const fs = await f.page.evaluate(() => ({ credit: !document.querySelector('.sp2-credit').hidden, back: !document.querySelector('.sp2-back').hidden, focus: document.querySelector('.sp2-focus').value }))
  const pageErrors = f.errors.filter((e) => !/Failed to load resource/.test(e)), netLog = f.errors.length - pageErrors.length
  report.failed = { ...fs, errors: f.errors }
  check(`I4 failed (404): placeholder kept (no credit) ${!fs.credit}; flight completed, focused on ${fs.focus}; script errors ${pageErrors.length}; browser network-log lines for the 404 ${netLog}`, !fs.credit && fs.focus === 'Neptune' && pageErrors.length === 0 /* PR 5b J6 clarification: the browser's own resource-failure lines excluded */, f.errors.slice(0, 2).join(' | '))
  await f.ctx.close()
} finally { await browser.close(); srv.kill() }
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report }, null, 2))
process.exit(bad.length ? 1 : 0)
