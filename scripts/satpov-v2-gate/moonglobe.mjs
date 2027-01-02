// SatPOV v2 A17 T3/T5 gate: the moon globes' orientation, shapes and card lines, the chunk budgets and the first-load requests.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonglobe.mjs [--old <tree at c555150>] [--no-build]
// Orientation: each landed moon's basis (the page's globe) against an independent computation from the `| O |` rows of docs/satpov-v2-a17.md (the standard rotation Rz(ra + 90) Rx(90 - dec) Rz(W), then the ecliptic
// of J2000), at two clock times, within 0.001 degree. Shapes: the six ellipsoids carry the docs' semi-axes, every other moon is a unit sphere (the mean radius); only the six cards say "Simplified shape" and
// Hyperion's says "Orientation not modelled". Budgets: a production build's chunk sizes (bytes). Requests: nothing of the globes (no chunk, no texture) is requested before a moon is focused, and the first-load
// request list equals the control tree's. --old: the control (c555150 plus the harness files); every moon check must FAIL there.
import { createRequire } from 'node:module'
import { readFileSync, copyFileSync, readdirSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execSync } from 'node:child_process'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined), OLD = opt('--old'), NOBUILD = args.includes('--no-build')
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((p) => [p.parent, gunzipSync(readFileSync(`${DIR}/${p.file}`))]))
const HOST = { Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter', ...Object.fromEntries(man.parents.flatMap((p) => p.moons.map((m) => [m.name, p.parent]))) }
// the docs' rows
const O = {}
const docs = readFileSync(`${root}/docs/satpov-v2-a17.md`, 'utf8')
for (const l of docs.split('\n')) { const c = l.split('|').map((x) => x.trim()); if (c[1] === 'O' && c.length > 10) O[c[2]] = { v: c.slice(3, 9).map(Number), terms: c[9] === 'yes', axes: c[10] ? c[10].split(/\s+/).map(Number) : null } }
const D = Math.PI / 180
// the periodic terms listed in the docs: [theta0, theta1, ra, dec, W]
const TERMS = {
  Mimas: [[177.4, -36505.5, 13.56, -1.53, -13.48], [316.45, 506.2, 0, 0, -44.85]], Tethys: [[300, -7225.9, 9.66, -1.09, -9.6], [316.45, 506.2, 0, 0, 2.23]], Rhea: [[345.2, -1016.3, 3.1, -0.35, -3.08]],
  Triton: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => [177.85 * k, 52.316 * k, [-32.35, -6.28, -2.08, -0.74, -0.28, -0.11, -0.07, -0.02, -0.01][k - 1], [22.55, 2.1, 0.55, 0.16, 0.05, 0.02, 0.01, 0, 0][k - 1], [22.25, 6.73, 2.05, 0.74, 0.28, 0.11, 0.05, 0.02, 0.01][k - 1]]),
}
const mm = (A, B) => A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)))
const Rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]], Rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]]
/** [x, pole, x cross pole] in v2 axes from the docs' elements, by the standard rotation matrix. */
function truthBasis(name, ms) {
  const o = O[name]; if (!o || Number.isNaN(o.v[0])) return null
  const [ra0, ra1, de0, de1, W0, Wd] = o.v, d = (ms - Date.UTC(2000, 0, 1, 12)) / 86400000, T = d / 36525
  let ra = ra0 + ra1 * T, de = de0 + de1 * T, W = W0 + Wd * d + (name === 'Phobos' ? 9.536137031212154e-9 * d * d : 0)
  for (const t of TERMS[name] ?? []) { const a = (t[0] + t[1] * T) * D; ra += t[2] * Math.sin(a); de += t[3] * Math.cos(a); W += t[4] * Math.sin(a) }
  const R = mm(mm(Rz((ra + 90) * D), Rx((90 - de) * D)), Rz(W * D)), col = (j) => [R[0][j], R[1][j], R[2][j]]
  const eps = 23.4392911 * D, v2 = ([x, y, z]) => { const ey = y * Math.cos(eps) + z * Math.sin(eps), ez = -y * Math.sin(eps) + z * Math.cos(eps); return [x, ez, -ey] }
  return [v2(col(0)), v2(col(2)), v2(col(1))] // x, the pole (body z), y: the page's third vector is x cross pole = minus body y
    .map((v, i) => (i === 2 ? v.map((q) => -q) : v))
}
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D
const PORT = OLD ? 4706 : 4705
if (OLD) for (const f of ['moonfly.html', 'moonfly-harness.js']) copyFileSync(`${root}/scripts/satpov-v2-gate/harness/${f}`, `${OLD}/scripts/satpov-v2-gate/harness/${f}`)
const s = await createServer({ cacheDir: '/tmp/a17/vitecache/glb' + (OLD ? 'old' : ''), root: OLD ?? root, server: { port: PORT, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const T0 = '2026-12-20T12:00:00Z'
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), reqs = []
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  p.on('request', (r) => reqs.push(new URL(r.url()).pathname))
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' })
  })
  await p.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/moonfly.html?t=${T0}&w=1280&h=720`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.M && window.TRUE, null, { timeout: 90000 })
  await p.waitForFunction(() => { window.__T += 16; window.M.draw(); return window.__craft?.live?.length >= 10 }, null, { timeout: 90000, polling: 300 }).catch(() => {})
  await p.waitForTimeout(1500)
  const first = reqs.filter((u) => !/\/@vite|hot-update/.test(u)), fileSet = [...new Set(first)].sort()
  const early = fileSet.filter((u) => /moonglobe|\/textures\/moons|\/textures\/satellites/.test(u))
  check(`first load: no globe module and no moon texture requested (${fileSet.length} distinct requests; early: ${early.join(', ') || 'none'})`, early.length === 0)
  await p.evaluate(() => window.M.focusOn('Saturn')); await p.evaluate(() => window.SH.fly())
  await p.evaluate(() => { for (let i = 0; i < 4; i++) { window.__T += 16; window.M.draw() } })
  check(`focusing Saturn (a planet) still requests no globe module (${reqs.filter((u) => /moonglobe/.test(u)).length})`, reqs.filter((u) => /moonglobe/.test(u)).length === 0)
  // orientation and shape, moon by moon
  const names = OLD ? ['Titan', 'Phobos', 'Io'] : Object.keys(O) // the control only needs to be seen failing: three moons, not the 21
  const bad = [], shapeBad = [], worst = { v: 0, n: '' }; let checked = 0
  const settle = () => p.evaluate(() => { for (let i = 0; i < 400 && window.M.flying; i++) { window.__T += 120; window.M.draw() } for (let i = 0; i < 6; i++) { window.__T += 16; window.M.draw() } })
  for (const n of names) {
    await p.evaluate((h) => { window.M.focusOn(h) }, HOST[n]); await settle()
    await p.waitForFunction((n) => { window.__T += 16; window.M.draw(); return window.M.view.world.satellites.some((q) => q.name === n) }, n, { timeout: 40000, polling: 200 }).catch(() => {})
    await p.evaluate((n) => { window.M.focusOn(n) }, n)
    await p.waitForFunction(() => window.M.flying, null, { timeout: 15000 }).catch(() => {}); await settle()
    await p.waitForFunction(() => window.M.mgDev?.(), null, { timeout: 15000 }).catch(() => {})
    for (const hrs of [0, 6]) {
      await p.evaluate((ms) => window.M.clock?.(ms), Date.parse(T0) + hrs * 3600e3); await p.evaluate(() => { for (let i = 0; i < 3; i++) { window.__T += 16; window.M.draw() } })
      const got = await p.evaluate((n) => window.M.mgDev?.()?.info(n) ?? null, n), want = truthBasis(n, Date.parse(T0) + hrs * 3600e3)
      if (!got || !want) { if (n === 'Hyperion' && got?.basis) continue; bad.push(`${n}@${hrs}h (${got ? 'no truth' : 'no globe'})`); continue }
      const a = got.basis ? got.basis.map((v, i) => angle(v, want[i])) : [99, 99, 99], w = Math.max(...a)
      checked++; if (w > worst.v) worst.v = w, worst.n = n
      if (w > 0.001) bad.push(`${n}@${hrs}h ${w.toFixed(4)}`)
    }
    const info = await p.evaluate((n) => window.M.mgDev?.()?.info(n) ?? null, n), ax = O[n].axes, R = await p.evaluate((n) => window.M.view.world.satellites.find((q) => q.name === n)?.radiusKm, n)
    const wantScale = ax ? [ax[0] / R, ax[2] / R, ax[1] / R] : [1, 1, 1]
    if (!info?.scale || info.scale.some((x, i) => Math.abs(x - wantScale[i]) > 1e-9)) shapeBad.push(`${n} ${info?.scale?.map((x) => x.toFixed(3)).join(',') ?? 'no globe'}`)
    await p.evaluate(() => window.M.reset())
  }
  check(`orientation: ${checked} bases (${names.length - 1} moons with a model, two times each) within 0.001 degree of the independent computation from the docs; worst ${worst.v.toFixed(5)} deg (${worst.n}); failing: ${bad.slice(0, 6).join(', ') || 'none'}`, bad.length === 0 && checked >= 2 * (names.length - (OLD ? 0 : 1)))
  check(`shapes: the six ellipsoids carry the docs' semi-axes (a, c, b over the mean radius), the other moons are unit spheres; failing: ${shapeBad.slice(0, 5).join('; ') || 'none'}`, shapeBad.length === 0)
  const requested = reqs.filter((u) => /moonglobe/.test(u))
  check(`the globe module is requested once a moon is flown to (${requested.length} request)`, requested.length >= 1)
  // the cards
  const cards = await p.evaluate(async () => { const m = await import('/src/satpov2/moons.ts'), sats = window.M.view.world.satellites; return sats.map((q) => ({ n: q.name, f: JSON.stringify(m.facts(sats, q.name)) })) })
  const SIX = ['Phobos', 'Deimos', 'Hyperion', 'Proteus', 'Phoebe', 'Mimas'], simple = cards.filter((c) => /Simplified shape/.test(c.f)).map((c) => c.n).sort(), notModelled = cards.filter((c) => /Orientation not modelled/.test(c.f)).map((c) => c.n)
  check(`cards: "Simplified shape" on exactly ${SIX.join(', ')} (found ${simple.join(', ') || 'none'}); "Orientation not modelled" on Hyperion only (found ${notModelled.join(', ') || 'none'})`, JSON.stringify(simple) === JSON.stringify([...SIX].sort()) && JSON.stringify(notModelled) === '["Hyperion"]')
  const noImg = cards.filter((c) => c.n !== 'Moon' && /No global imagery/.test(c.f)).length
  console.log(`info: ${noImg} of ${cards.length - 1} cards say "No global imagery" (textures: see docs/imagery-credits.md)`)
  // first-load requests against the control tree's: saved by a --old run (/tmp/a17/first-load-old.json) and compared on the next run
  const { writeFileSync, existsSync } = await import('node:fs')
  const fileName = OLD ? '/tmp/a17/first-load-old.json' : '/tmp/a17/first-load-new.json'
  writeFileSync(fileName, JSON.stringify(fileSet.filter((u) => !/\/src\/satpov2\/moonglobe/.test(u)).map((u) => (/\/@fs\/|\/node_modules\//.test(u) ? u.split('/').pop().replace(/-[A-Za-z0-9_]{8}\.js$/, '.js') : u)).sort()))
  if (existsSync('/tmp/a17/first-load-old.json') && existsSync('/tmp/a17/first-load-new.json') && !OLD) {
    const a = JSON.parse(readFileSync('/tmp/a17/first-load-old.json', 'utf8')), b = JSON.parse(readFileSync('/tmp/a17/first-load-new.json', 'utf8')), onlyNew = b.filter((u) => !a.includes(u)), onlyOld = a.filter((u) => !b.includes(u))
    check(`first-load requests equal the control's (new only: ${onlyNew.join(', ') || 'none'}; control only: ${onlyOld.join(', ') || 'none'})`, onlyNew.length === 0 && onlyOld.length === 0)
  }
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
  await ctx.close()
} finally { await browser.close(); await s.close() }
// the chunk record, from a production build (env unset, as the live site)
if (!OLD && !NOBUILD) {
  execSync('npx vite build --outDir /tmp/a17/dist --emptyOutDir', { cwd: root, stdio: 'ignore', env: { PATH: process.env.PATH, HOME: process.env.HOME } }) // a clean environment: the gate's own VITE_ and NODE_ settings must not reach the build
  const A = '/tmp/a17/dist/assets', size = (re) => { const f = readdirSync(A).find((x) => re.test(x)); return f ? statSync(`${A}/${f}`).size : -1 }
  const rec = { main: size(/^index-.*\.js$/), v2: size(/^SatpovV2Page-.*\.js$/), moonglobe: size(/^moonglobe-.*\.js$/), moons: size(/^moons-.*\.js$/), craft: size(/^craft-.*\.js$/), shells: size(/^shells-[^sw].*\.js$/), sphere: size(/^shells-sphere-.*\.js$/), wire: size(/^shells-wire-.*\.js$/) }
  console.log('chunk record (bytes):', JSON.stringify(rec))
  const mainText = readFileSync(`${A}/${readdirSync(A).find((x) => /^index-.*\.js$/.test(x))}`, 'utf8')
  check(`budgets: main ${rec.main} (limit 244,772), v2 ${rec.v2} (limit 65,208: the product's limit since C3k, was 65,077 since C3j and 64,559 since C3d: the planet ring's position answer in backdrop.ts and the nav panel's open event in topnav.ts), moon globes ${rec.moonglobe} (limit 14,000), moons ${rec.moons} (limit 12,000), craft ${rec.craft} (33,019: the product's limit since C3j, was 32,996 since C3g), shells ${rec.shells} (9,020), sphere ${rec.sphere} (7,053), wire ${rec.wire} (4,434); main names no globe chunk: ${!/moonglobe/.test(mainText)}`,
    rec.main <= 244772 && rec.v2 <= 65208 && rec.moonglobe > 0 && rec.moonglobe <= 14000 && rec.moons <= 12000 && rec.craft <= 33019 && rec.shells <= 9020 && rec.sphere <= 7053 && rec.wire <= 4434 && !/moonglobe/.test(mainText))
}
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
