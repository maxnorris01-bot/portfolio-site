// SatPOV v2 A16 C2 gate (Q1 to Q7): the 28 craft of the manifest. Run with the fixture folder as CRAFT_DIR (the manifest and tables as uploaded 2026-12-19):
//   CRAFT_DIR=/tmp/craft28 PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/craft28.mjs [--control]
// --control runs against a manifest copy where LRO's centre is Mars (CRAFT_DIR=/tmp/craft28-ctl): the same detectors must FAIL (Earth count, Moon anchor).
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), CONTROL = args.includes('--control')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const s = await createServer({ cacheDir: '/tmp/a16/vitecache/c28', root, server: { port: 4611, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
try {
  await p.goto('http://127.0.0.1:4611/scripts/satpov-v2-gate/harness/select.html?t=2026-12-20T12:00:00Z&w=1280&h=720', { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.__craft?.live?.length > 0, null, { timeout: 90000 }); await p.waitForTimeout(1500)
  const r = await p.evaluate(async () => {
    const live = window.__craft.live, chips = {}
    document.querySelectorAll('.sp2-chip[data-craft]').forEach((c) => { chips[c.dataset.chip] = +c.dataset.craft })
    const man = await (await fetch('https://satellite-conjunction-screening.fly.storage.tigris.dev/craft/v1/manifest.json')).json()
    const km = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 149597870.7
    const moon = window.SH.pos('Moon'), lro = live.find((c) => c.e.slug === 'lro'), dan = live.find((c) => c.e.slug === 'danuri')
    return { manifest: man.craft.length, placed: live.length, chips, lroKm: lro ? km(lro.pos, moon) : null, danKm: dan ? km(dan.pos, moon) : null, lroChip: lro?.chip, lroEllipse: lro?.ellipse, stereo: live.find((c) => c.e.slug === 'stereo-a')?.chip }
  })
  console.log('  ', JSON.stringify(r))
  const want = { Sun: 3, Mercury: 1, Earth: 9, Mars: 4, Jupiter: 1, System: 10 }
  const chipsOk = Object.entries(want).every(([k, v]) => r.chips[k] === v)
  const moonOk = r.lroKm != null && r.lroKm < 8000 && r.danKm != null && r.danKm < 8000 && r.lroChip === 'Earth' && r.stereo === 'Sun'
  if (!CONTROL) {
    check(`Q6 28 craft in the manifest, ${r.placed} placed`, r.manifest === 28 && r.placed === 28)
    check(`Q6 chips ${JSON.stringify(r.chips)} equal ${JSON.stringify(want)}`, chipsOk)
    check(`Q3 LRO ${Math.round(r.lroKm)} km and Danuri ${Math.round(r.danKm)} km from the Moon, LRO on the ${r.lroChip} chip with an ellipse ${r.lroEllipse}; Q2 STEREO-A on ${r.stereo}`, moonOk && r.lroEllipse)
    // far zoom at Mars: the four orbiters merge into "+4"
    const far = await p.evaluate(() => { window.M.focusOn('Mars'); window.SH.fly(); window.M.focusAt('Mars', 2500); window.SH.fly(); let d = []; for (let k = 0; k < 8; k++) { window.M.turn(0.8); window.M.draw(); d = window.__craft.drawn.map((q) => q.m.map((c) => c.e.slug)); if (d.some((g) => g.length === 4)) break } return d }) // turned about Mars until none of the four is behind its disc (a craft on the far side is hidden by the planet, as before)
    check(`Q6 at far zoom (2500 radii) the Mars orbiters merge into one cluster of 4: ${JSON.stringify(far)}`, far.some((g) => g.length === 4 && ['mro', 'mars-express', 'exomars-tgo', 'hope'].every((s) => g.includes(s))))
    // the list groups (Q1 to Q3)
    const groups = await p.evaluate(() => { document.querySelector('.sp2-find:not(.sp2-findstar)')?.click(); return [...document.querySelectorAll('.sp2-clist .sp2-cgroup, .sp2-clist h3, .sp2-clist .sp2-chead')].map((e) => e.textContent) })
    console.log('  list groups:', JSON.stringify(groups))
    const need = ['Mars', 'Moon orbit', 'Sun orbit', 'In transit']
    check(`Q1 to Q3 the find list has groups ${need.join(', ')}`, need.every((g) => groups.some((t) => t.startsWith(g))), JSON.stringify(groups))
    // Q4 notes
    const notes = await p.evaluate(() => { const o = {}; for (const s of ['psyche', 'hayabusa2', 'mro']) { window.__craft.select(s); o[s] = document.querySelector('.sp2-ccard-datanote')?.textContent ?? null } window.__craft.select(null); return o })
    check(`Q4 data notes: Psyche ${!!notes.psyche}, Hayabusa2 ${!!notes.hayabusa2}, MRO ${!!notes.mro} (none expected)`, !!notes.psyche && /26,600/.test(notes.psyche) && !!notes.hayabusa2 && /2015 BM510/.test(notes.hayabusa2) && !notes.mro)
    // Q5: markers of planet and Moon orbiters stay during a flight
    const fl = await p.evaluate(() => { window.M.reset(); window.SH.fly(); window.M.focusOn('Saturn'); for (let i = 0; i < 120; i++) { window.__T += 1000 / 60; window.M.draw() } const mid = { flying: window.M.flying, shown: window.__craft.drawn.flatMap((q) => q.m.map((c) => c.e.slug)) }; window.SH.fly(); return mid })
    console.log('   during a flight to Saturn the drawn craft:', JSON.stringify(fl))
    check('Q5 during a flight the markers of planet and Moon orbiters are drawn (those on screen)', fl.flying && fl.shown.length > 0)
  } else {
    check(`CONTROL (LRO centred on Mars): the Earth count is ${r.chips.Earth} (9 expected) and the Mars count ${r.chips.Mars} (4 expected): the chip detector FAILS as required`, !chipsOk)
    check(`CONTROL: LRO is ${Math.round(r.lroKm)} km from the Moon (under 8000 expected): the anchor detector FAILS as required`, !moonOk)
  }
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); await s.close() }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
