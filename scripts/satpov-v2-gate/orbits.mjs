// SatPOV v2 A9 gate, O1: the orbit lines follow the focus. For each case the drawn orbit lines are read (the solar pass's planet lines through the view's own parts, the focused planet's own-pass line and the moon lines through the
// view's test-only read-out drawnOrbits, the craft lines through the craft layer's test hook) and compared with the expected set.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/orbits.mjs --main <tree at 84c5d27> [--shots dir]
// The unmodified main tree is the failing control for the JWST case (and runs the system case, which must still pass there).
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const MAIN = opt('--main'), shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA13/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4601), URL_MAIN = MAIN ? await serve(MAIN, 4602) : null
async function open(url) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
  return { ctx, p }
}
const read = (p) => p.evaluate(() => {
  const M = window.M, V = M.view, W = V.world; M.draw()
  const solar = W.planets.filter((_, i) => V.parts.orbits[i].obj.visible).map((q) => q.name), d = V.drawnOrbits ? V.drawnOrbits() : { own: [], moons: [] }
  return { planets: [...new Set([...solar, ...d.own])].sort(), moons: [...d.moons].sort(), craft: window.__craft.lines.map((l) => l.slug).sort(), hasHook: !!V.drawnOrbits }
})
const reset = (p) => p.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() })
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
const moonsOf = (p, host) => p.evaluate((h) => (window.M.view.world.satellites ?? []).filter((s) => s.host === h).map((s) => s.name).sort(), host)
const ALL = ['Earth', 'Jupiter', 'Mars', 'Mercury', 'Neptune', 'Saturn', 'Uranus', 'Venus']
const cases = [
  ['system view, nothing selected', async () => {}, () => ({ planets: ALL, moons: [], craft: [] })],
  // A13 (T6) amendment, labelled: with no body focused (the system view) every planet's orbit line shows whatever craft is selected, and the craft adds its own line. A9 (O1) had the selected craft hide the planets' lines it does not belong to (JWST: Earth's, Juno: Jupiter's, Voyager 2: none).
  ['JWST selected', (p) => p.evaluate(() => window.__craft.select('jwst')), () => ({ planets: ALL, moons: [], craft: ['jwst'] })],
  ['Juno selected', (p) => p.evaluate(() => window.__craft.select('juno')), () => ({ planets: ALL, moons: [], craft: ['juno'] })],
  ['Voyager 2 selected', (p) => p.evaluate(() => window.__craft.select('voyager-2')), () => ({ planets: ALL, moons: [], craft: ['voyager-2'] })],
  ['Voyager 2 to the system view (flown there, then back)', async (p) => { await p.evaluate(() => { window.__craft.select('voyager-2'); document.querySelector('.sp2-ccard .sp2-cnav').click(); window.CH.fly(); window.M.back(); window.CH.fly() }) }, () => ({ planets: ALL, moons: [], craft: null })],
  ['Earth focus', (p) => p.evaluate(() => { window.M.focusOn('Earth'); window.CH.fly() }), async (p) => ({ planets: ['Earth'], moons: await moonsOf(p, 'Earth'), craft: ['jwst'] })],
  ['Jupiter focus', (p) => p.evaluate(() => { window.M.focusOn('Jupiter'); window.CH.fly() }), async (p) => ({ planets: ['Jupiter'], moons: await moonsOf(p, 'Jupiter'), craft: ['juno'] })],
  ['Jupiter with Show moons', (p) => p.evaluate(() => { window.M.focusOn('Jupiter'); window.CH.fly(); document.querySelector('.sp2-moons').click(); window.CH.fly() }), async (p) => ({ planets: ['Jupiter'], moons: await moonsOf(p, 'Jupiter'), craft: ['juno'] })],
  ['Moon selected (focused)', (p) => p.evaluate(() => { window.M.focusOn('Moon'); window.CH.fly() }), async (p) => ({ planets: ['Earth'], moons: await moonsOf(p, 'Earth'), craft: [] })],
]
async function run(url, label, only) {
  const { ctx, p } = await open(url), out = {}
  for (const [name, act, want] of cases) {
    if (only && !only.includes(name)) continue
    await reset(p); await act(p); const got = await read(p), exp = await want(p), ok = same(got.planets, exp.planets) && same(got.moons, exp.moons) && (exp.craft === null || same(got.craft, exp.craft))
    out[name] = { ok, got, exp }
    if (shots && name === 'JWST selected') await p.screenshot({ path: join(shots, `orbits-jwst-${label}.png`) })
  }
  await ctx.close(); return out
}
try {
  const cur = await run(URL_CUR, 'new')
  for (const [name, r] of Object.entries(cur)) check(`O1 ${name}: planet orbits [${r.got.planets.join(', ')}], moon orbits [${r.got.moons.join(', ')}], craft [${r.got.craft.join(', ')}]${r.ok ? '' : `; expected [${r.exp.planets.join(', ')}] [${r.exp.moons.join(', ')}] [${(r.exp.craft ?? ['any']).join(', ')}]`}`, r.ok)
  if (URL_MAIN) { const old = await run(URL_MAIN, 'a10', ['system view, nothing selected', 'Voyager 2 selected', 'Voyager 2 to the system view (flown there, then back)'])
    check(`O1 the 4caa411 tree draws the system view with nothing selected as before: ${old['system view, nothing selected'].got.planets.length} planet orbits`, old['system view, nothing selected'].ok)
    const v = old['Voyager 2 selected'], b = old['Voyager 2 to the system view (flown there, then back)']
    check(`CONTROL T6 the 4caa411 tree (A10) FAILS: with Voyager 2 selected it draws [${v.got.planets.join(', ')}] planet orbits (${v.got.planets.length}), and after Voyager 2 to the system view [${b.got.planets.join(', ')}] (${b.got.planets.length}), where all ${ALL.length} are expected`, !v.ok && !b.ok) }
  else check('CONTROL T6 needs --main <tree at 4caa411>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
