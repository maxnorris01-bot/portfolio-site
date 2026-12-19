// SatPOV v2 PR 4b gate, P8 (docs/satpov-v2-pr4b-rules.md): toolbar text contrast against the real pixels behind each control.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/contrast.mjs --dist <flag-on build> [--tag name] [--json file] [--shots dir]
// Serves the build with `vite preview` on 127.0.0.1:4463, answers the bucket from PR 4's fixture (objects/current.json: 15 station records
// x 20 = 300; anything else 404), and for the solar view, a Jupiter close-up and the Earth engine view, at 1280x720 and 390x844, measures
// every visible toolbar control at rest, on hover and on keyboard focus. Exit 0 when every cell passes.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), tag = opt('--tag') ?? 'run', shots = opt('--shots'), shotSizes = (opt('--shot-sizes') ?? '1280,390').split(',') // PR 4b step 2: limit screenshots to the cap
const layout = [], RING_CONTROL = args.includes('--ring-control') // A6 (R4-1): the failing control: every control's focus ring drawn in the control's own background colour
if (!dist) { console.error('needs --dist'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z'

let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }

// PR 4's fixture (copied here, not imported: importing handoff.mjs runs that gate).
const fx = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')), objects = []
fx.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) { const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360; objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51) }) } })
const FIXTURE = JSON.stringify({ ...fx, objects })
const routeBucket = (ctx) => ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))

const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const cells = [], errors = []
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    for (const view of ['solar', 'jupiter', 'earth']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage()
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
      await routeBucket(ctx)
      if (RING_CONTROL) await ctx.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.sp2-bar > *:focus-visible, .sp2-ccard-nav:focus-visible { outline-color: rgb(5, 7, 13) !important }'; document.head.append(st) }) })
      await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas', { timeout: 30000 }).catch(() => { console.error('the build has no /satpov-v2 page (.sp2-canvas never appeared): --dist must be a build made with VITE_SHOW_SATPOV_V2=true (A15: a plain `npm run build` dist made the gate die with an uncaught TimeoutError)'); process.exit(2) })
      if (view !== 'solar') {
        await page.selectOption('.sp2-focus', view === 'earth' ? 'Earth' : 'Jupiter')
        const t0 = await page.evaluate(() => performance.now())
        if (view === 'earth') { // Moons A probe change (labelled): Earth lands at its outermost moon orbit, so wheel in as a user does until the engine takes over
          const bb = await page.locator('.sp2-canvas').boundingBox(); await page.waitForTimeout(4800); await page.waitForFunction(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible', null, { timeout: 8000 }).catch(() => {})
          for (let i = 0; i < 40 && !(await page.evaluate(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible')); i++) { await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.wheel(0, -300); await page.waitForTimeout(150) }
        }
        if (view === 'earth') await page.waitForFunction(() => document.querySelector('.sp2-engine')?.style.visibility === 'visible', null, { timeout: 30000 })
        await page.waitForFunction((t) => performance.now() > t + 4800, t0, { timeout: 15000 }) // the 4 s flight has ended
      }
      const still = async () => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
      await still()
      // P9 (PR 4b step 2): the bar's controls inside the view, none overlapping another, no sideways scroll from the v2 page.
      layout.push({ size: w, view, ...(await page.evaluate(() => { const v = document.querySelector('.sp2-view').getBoundingClientRect(), rs = [...document.querySelectorAll('.sp2-bar > *')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect()); const inside = rs.every((r) => r.left >= v.left - 1 && r.right <= v.right + 1 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1); let overlaps = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) overlaps++ } const pg = document.querySelector('.sp2-page'); return { controls: rs.length, inside, overlaps, pageScroll: pg.scrollWidth - pg.clientWidth } })) })
      if (shots && shotSizes.includes(String(w))) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, `${tag}-${view}-${w}.png`), scale: 'css', ...(w === 1280 ? { clip: { x: 0, y: 0, width: 1280, height: 720 } } : {}) }) }
      const n = await page.evaluate(() => { const els = [...document.querySelectorAll('.sp2-bar > *')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0); els.forEach((e, i) => e.setAttribute('data-p8', String(i))); return els.length })
      for (let i = 0; i < n; i++) {
        const sel = `[data-p8="${i}"]`
        for (const state of ['rest', 'hover', 'focus']) {
          await page.mouse.move(2, h - 2)
          await page.evaluate(() => document.activeElement?.blur())
          if (state === 'hover') { const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2) }
          if (state === 'focus') { await page.evaluate(() => document.body.focus()); for (let k = 0; k < 80; k++) { await page.keyboard.press('Tab'); if (await page.evaluate((s) => document.activeElement === document.querySelector(s), sel)) break } }
          await still()
          const info = await page.evaluate((s) => {
            const el = document.querySelector(s), cs = getComputedStyle(el), r = el.getBoundingClientRect(), px = (v) => parseFloat(v) || 0
            const box = { x: r.left + px(cs.borderLeftWidth) + px(cs.paddingLeft), y: r.top + px(cs.borderTopWidth) + px(cs.paddingTop) }
            box.width = r.right - px(cs.borderRightWidth) - px(cs.paddingRight) - box.x; box.height = r.bottom - px(cs.borderBottomWidth) - px(cs.paddingBottom) - box.y
            return { label: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24), color: cs.color, outer: { x: r.left, y: r.top, width: r.width, height: r.height }, box, outline: { style: cs.outlineStyle, width: px(cs.outlineWidth), color: cs.outlineColor }, shadow: cs.boxShadow, focused: document.activeElement === el }
          }, sel)
          // effective background: the control with its text made transparent
          await page.evaluate((s) => { const st = document.createElement('style'); st.id = '__p8'; st.textContent = `${s}, ${s} * { color: transparent !important; text-shadow: none !important; }`; document.head.append(st) }, sel)
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
          const pad = 10, clip = { x: Math.max(0, info.outer.x - pad), y: Math.max(0, info.outer.y - pad), width: Math.min(w, info.outer.width + 2 * pad), height: info.outer.height + 2 * pad }
          const png = (await page.screenshot({ clip, scale: 'css' })).toString('base64')
          await page.evaluate(() => document.getElementById('__p8')?.remove())
          const score = await page.evaluate(async ({ png, clip, info }) => {
            const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode()
            const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data
            const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }, L = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
            const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
            const parse = (s) => { const m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 } }
            const inner = [], band = []
            for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
              const X = clip.x + x + 0.5, Y = clip.y + y + 0.5, o = (y * c.width + x) * 4, p = [d[o], d[o + 1], d[o + 2]]
              const inBox = X >= info.box.x && X <= info.box.x + info.box.width && Y >= info.box.y && Y <= info.box.y + info.box.height
              const inOuter = X >= info.outer.x && X <= info.outer.x + info.outer.width && Y >= info.outer.y && Y <= info.outer.y + info.outer.height
              if (inBox) inner.push(p)
              else if (!inOuter && (X < info.outer.x - 5 || X > info.outer.x + info.outer.width + 5 || Y < info.outer.y - 5 || Y > info.outer.y + info.outer.height + 5)) band.push(p)
            }
            const tc = parse(info.color)
            const med = inner.map((p) => p).sort((a, b) => L(...a) - L(...b))[inner.length >> 1] || [0, 0, 0]
            const text = [0, 1, 2].map((k) => tc.a * [tc.r, tc.g, tc.b][k] + (1 - tc.a) * med[k]), Lt = L(...text)
            const rs = inner.map((p) => ratio(Lt, L(...p))).sort((a, b) => a - b), p10 = rs[Math.floor(rs.length * 0.1)] ?? 0
            let ring = null
            if (info.outline.style !== 'none' && info.outline.width >= 2) { const oc = parse(info.outline.color), Lo = L(oc.r, oc.g, oc.b); const br = band.map((p) => ratio(Lo, L(...p))).sort((a, b) => a - b); ring = br[Math.floor(br.length * 0.1)] ?? 0 }
            else if (info.shadow && info.shadow !== 'none') ring = 99
            return { p10, ring }
          }, { png, clip, info })
          const pass = score.p10 >= 4.5 && (state !== 'focus' || (info.focused && score.ring !== null && score.ring >= 3))
          cells.push({ size: `${w}`, view, control: info.label, state, contrast: +score.p10.toFixed(2), ring: score.ring === null ? null : +score.ring.toFixed(2), focused: info.focused, pass })
        }
      }
      await ctx.close()
    }
  }
} finally { await browser.close(); srv.kill() }
const bad = cells.filter((c) => !c.pass)
// summary: worst cell per control and state
const worst = {}
for (const c of cells) { const k = `${c.control} | ${c.state}`; if (!worst[k] || c.contrast < worst[k].contrast) worst[k] = c }
console.log(`P8 contrast (${tag}): ${cells.length - bad.length} of ${cells.length} cells pass; console/page errors ${errors.length}`)
for (const [k, c] of Object.entries(worst)) console.log(`  ${k.padEnd(36)} worst ${String(c.contrast).padStart(6)} (${c.view} ${c.size})${c.state === 'focus' ? ` ring ${c.ring} focused ${c.focused}` : ''}${c.pass ? '' : '  FAIL'}`)
for (const l of layout) console.log(`P9 ${l.view} ${l.size}: ${l.controls} controls inside the view ${l.inside}, overlaps ${l.overlaps}, v2 page sideways scroll ${l.pageScroll}${l.inside && !l.overlaps && l.pageScroll <= 0 ? '' : '  FAIL'}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ cells, layout, errors }, null, 2))
if (RING_CONTROL) { const fc = cells.filter((c) => c.state === 'focus'), allFail = fc.every((c) => c.ring === null || c.ring < 3); console.log(`CONTROL R4-1 a focus ring in the control's own background colour: ${fc.filter((c) => c.ring !== null && c.ring < 3).length} of ${fc.length} focus cells fail the 3:1 ring detector (worst-case ring ${Math.max(...fc.map((c) => c.ring ?? 0))}:1)`); process.exit(allFail && fc.length ? 0 : 1) }
process.exit(bad.length ? 1 : 0)
