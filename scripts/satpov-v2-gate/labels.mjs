// SatPOV v2 A8 gate, F1: planet and Sun names stay on in every planet focus (and Show moons), at 1280 and 390, under the collision rule. The c6db3d1 tree and "no names on the background planets" are the failing controls.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/labels.mjs --old <tree at c6db3d1> [--shots dir]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DETECT } from './labelcheck.mjs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const OLD = opt('--old'), shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA4/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4591), URL_OLD = OLD ? await serve(OLD, 4592) : null
async function sweep(url, w, h, hideAll = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=${w}&h=${h}&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length === 10 && window.CH, null, { timeout: 90000 })
  if (hideAll) await p.addStyleTag({ content: '.sp2-pname:not(.sp2-pname-hot) { display: none !important }' }) // the c6db3d1 look: no names on the background planets
  const tot = { cases: 0, inFrame: 0, labelled: 0, blocked: 0, violations: [], overlaps: [] }
  const views = [['Earth', 'landing'], ['Jupiter', 'landing'], ['Mars', 'landing'], ['Venus', 'landing'], ['Saturn', 'landing'], ['Earth', 'moons'], ['Jupiter', 'moons']]
  const FAR = [1, 8, 40]
  for (const [body, mode] of views) for (let k = 0; k < 12; k++) {
    // a third of the views are pulled back (8 and 40 times the landing distance) so that more of the system is in frame; Show moons keeps its own distance
    await p.evaluate(([b, mode, k, f]) => { window.M.focusOn(b); window.CH.fly(); if (mode === 'moons') { document.querySelector('.sp2-moons').click(); window.CH.fly() } else if (f > 1) window.M.focusAt(b, window.M.focus.dist * f); window.M.turn((k / 12) * 2 * Math.PI); window.M.draw() }, [body, mode, k, FAR[k % 3]])
    const r = await p.evaluate(DETECT, { bodyName: body }); tot.cases++; tot.inFrame += r.inFrame; tot.labelled += r.labelled; tot.blocked += r.blocked; tot.violations.push(...r.violations.map((v) => `${body}/${mode}/${k}:${v}`)); tot.overlaps.push(...r.overlaps)
    if (shots && w === 1280 && k === 0 && !hideAll && url === URL_CUR && (body === 'Earth' || body === 'Jupiter') && mode === 'landing') await p.screenshot({ path: join(shots, `labels-${body.toLowerCase()}-${w}.png`) })
  }
  // whole-system and Sun focus: the set of names shown
  const names = {}
  for (const [key, act] of [['whole', () => { window.M.back(); window.CH.fly() }], ['sun', () => { window.M.focusOn('Sun'); window.CH.fly() }]]) { await p.evaluate(act); names[key] = await p.evaluate(() => [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden).map((e) => e.textContent).sort().join(',')) }
  await ctx.close(); return { ...tot, names }
}
try {
  const cur = {}; for (const [w, h] of [[1280, 720], [390, 844]]) cur[w] = await sweep(URL_CUR, w, h)
  for (const w of [1280, 390]) { const r = cur[w]
    check(`F1-2 (${w}) ${r.cases} focus views (Earth, Jupiter, Mars, Venus, Saturn landing views at twelve azimuths each, Show moons at Earth and Jupiter): ${r.inFrame} planet or Sun markers in frame, ${r.labelled} named, ${r.blocked} blocked by the collision rule (edge, chip bar, a disc, a marker or a name on both sides), ${r.violations.length} unnamed without a blocker${r.violations.length ? ': ' + r.violations.slice(0, 4).join(', ') : ''}; names overlapping the chip bar, buttons or credits: ${r.overlaps.length} ${r.overlaps.slice(0, 4).join('; ')}`, r.inFrame > 20 && r.violations.length === 0 && r.overlaps.length === 0) }
  const hid = await sweep(URL_CUR, 1280, 720, true)
  check(`CONTROL F1-3 no names on the background planets (the c6db3d1 look, as a style rule) FAILS the detector: ${hid.violations.length} unnamed in-frame markers without a blocker (of ${hid.inFrame})`, hid.violations.length > 0)
  if (URL_OLD) { const old = await sweep(URL_OLD, 1280, 720)
    check(`INFO the c6db3d1 tree on the same sweep: ${old.violations.length} unnamed without a blocker of ${old.inFrame} in frame (${old.violations.slice(0, 3).join(', ')})`, true)
    check(`F1-2 whole-system and Sun-focus names are unchanged against c6db3d1: whole "${cur[1280].names.whole}" against "${old.names.whole}", Sun focus "${cur[1280].names.sun}" against "${old.names.sun}"`, cur[1280].names.whole === old.names.whole && cur[1280].names.sun === old.names.sun) }
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
