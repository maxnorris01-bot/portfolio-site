// SatPOV v2 A17b U3 gate: the moon maps. Files (present, each at most 400 KB, total at most 4 MB, none for Hyperion, Phoebe, Proteus), the credits record (complete, shipped sha256 matches, originals match the owner's list when the source folder exists),
// the reddish tint constants (once), the info box rows (exact wording), requests (none at first load, one file on first focus of each moon, none for the three without maps), the texture's longitude mapping on the globe, the tint's rendered mean
// colour at the landing view, and a blocked texture (404 or abort: the plain globe stays, no console or page error).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moontex.mjs [--old <tree at 7cd8a83>]
import { readdirSync, statSync as st, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { readFileSync, copyFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execSync } from 'node:child_process'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined), OLD = opt('--old'), ONLY = opt('--only')?.split(','), SKIPPERF = args.includes('--skip-perf')
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = [], REQS = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((p) => [p.parent, gunzipSync(readFileSync(`${DIR}/${p.file}`))]))
const TABLE = Object.fromEntries(man.parents.flatMap((p) => p.moons.map((m, i) => [m.name, [p.parent, i]])))
const HOST = { Moon: 'Earth', Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter', ...Object.fromEntries(Object.entries(TABLE).map(([n, [h]]) => [n, h])) }
const ALL = Object.keys(HOST).filter((n) => !ONLY || ONLY.includes(n))
/** The file's own offset of a table moon from its host (AU, v2 axes) at ms: cubic Hermite, as the file's format says. */
function truth(name, ms) {
  const [host, mi] = TABLE[name], b = tables[host], dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(8, true), t0 = dv.getFloat64(16, true), h = dv.getFloat64(24, true)
  const col = (k, i) => dv.getFloat64(32 + 8 * (n * (6 * mi + k) + i), true), u = (ms / 1000 - t0) / h, i = Math.min(Math.floor(u), n - 2), s = u - i, s2 = s * s, s3 = s2 * s
  const a = 2 * s3 - 3 * s2 + 1, bb = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2, p = [0, 1, 2].map((k) => a * col(k, i) + bb * h * col(k + 3, i) + c * col(k, i + 1) + e * h * col(k + 3, i + 1)), AU = 149597870.7
  return [p[0] / AU, p[2] / AU, -p[1] / AU]
}
const servers = []
const dir = OLD ?? root
if (OLD) for (const f of ['moonfly.html', 'moonfly-harness.js']) copyFileSync(`${root}/scripts/satpov-v2-gate/harness/${f}`, `${OLD}/scripts/satpov-v2-gate/harness/${f}`)
const s = await createServer({ cacheDir: '/tmp/a17b/vitecache/tex' + (OLD ? 'old' : ''), root: dir, server: { port: OLD ? 4710 : 4709, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s)
const PORT = OLD ? 4710 : 4709
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const T0 = '2026-12-20T12:00:00Z', W = 1280, H = 720
async function open(w = W, h = H, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra }), p = await ctx.newPage()
  p.on('request', (r) => REQS.push(new URL(r.url()).pathname))
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' })
  })
  await p.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/moonfly.html?t=${T0}&w=${w}&h=${h}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.M && window.TRUE, null, { timeout: 90000 })
  await p.waitForFunction(() => { window.__T += 16; window.M.draw(); return window.__craft?.live?.length >= 10 }, null, { timeout: 90000, polling: 300 }).catch(() => {})
  return { ctx, p }
}
/** Run the injected clock until the flight ends (coarse steps: the flight's own settle rule ends it), then a few frames. */
const settle = (p, step = 120) => p.evaluate((st) => { for (let i = 0; i < 400 && window.M.flying; i++) { window.__T += st; window.M.draw() } for (let i = 0; i < 6; i++) { window.__T += 16; window.M.draw() } return !window.M.flying }, step)
const frames = (p, n = 3) => p.evaluate((n) => { for (let i = 0; i < n; i++) { window.__T += 16; window.M.draw() } }, n)
/** Put the camera on the host so the moon's marker is on screen and clear of the host's disc; returns its screen position. */
async function place(p, name) {
  const host = HOST[name]
  await p.evaluate((h) => { window.M.focusOn(h) }, host); await settle(p)
  await p.waitForFunction((n) => { window.__T += 16; window.M.draw(); return window.M.view.world.satellites.some((q) => q.name === n) }, name, { timeout: 40000, polling: 200 }).catch(() => {})
  const off = await p.evaluate(({ name, host }) => { const s = window.M.view.world.satellites.find((q) => q.name === name), hp = window.M.view.world.planets.find((q) => q.name === host); return Math.hypot(s.pos[0] - hp.pos[0], s.pos[1] - hp.pos[1], s.pos[2] - hp.pos[2]) / (hp.radiusKm / 149597870.7) }, { name, host })
  for (const k of [2.5, 4, 1.8]) for (let i = 0; i < 12; i++) {
    await p.evaluate(({ host, d }) => { window.M.focusAt(host, d); window.SH.fly() }, { host, d: Math.max(4, off * k) })
    for (let j = 0; j < i; j++) { await p.evaluate(() => { window.M.turn(0.55); window.M.draw() }) }
    await frames(p, 2)
    const q = await p.evaluate(({ name, host }) => {
      const M = window.M, { w, h } = M.size, s = M.view.world.satellites.find((x) => x.name === name), P = M.pose(), hp = M.view.world.planets.find((x) => x.name === host).pos, rH = M.view.world.planets.find((x) => x.name === host).radiusKm / 149597870.7
      const n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), tn = Math.tan(Math.PI / 6), pr = (pos) => { const v = sub(pos, P.pos), z = dot(v, f); return z <= 0 ? null : [w / 2 + (dot(v, rt) / z / tn) * (h / 2), h / 2 - (dot(v, up) / z / tn) * (h / 2), z] }
      const a = pr(s.pos), b = pr(hp); if (!a || !b) return null
      const hr = (rH / b[2]) * (h / 2) / tn // the host's disc radius in px
      const clear = Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.3 * hr + 14 || a[2] < b[2] - rH
      return a[0] > 70 && a[0] < w - 70 && a[1] > 130 && a[1] < h - 70 && clear ? a : null
    }, { name, host })
    if (q) return q
  }
  return null
}
const phaseOf = (p) => p.evaluate(() => { const pl = window.M.plan?.(); return pl ? { pan: pl.pan, hold: pl.hold, travel: pl.travel, total: pl.total } : null })
const home = (p) => p.evaluate(() => !window.M.focus && !window.M.flying && document.querySelector('.sp2-back')?.hidden === true)
const back = async (p) => { await p.locator('.sp2-back').click(); await settle(p) }

const near = (v, w, tol) => v != null && Math.abs(v - w) <= tol
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')
const D = `${root}/public/textures/moons`, MAPPED = ['Mimas', 'Enceladus', 'Tethys', 'Dione', 'Rhea', 'Iapetus', 'Titan', 'Io', 'Europa', 'Ganymede', 'Callisto', 'Phobos', 'Deimos', 'Ariel', 'Umbriel', 'Titania', 'Oberon', 'Miranda', 'Triton'], PLAIN = ['Hyperion', 'Phoebe', 'Proteus']
const LEFT = { Mimas: 0, Enceladus: 0, Tethys: 0, Dione: 0, Rhea: 0, Iapetus: 0, Titan: 0, Phobos: -175 } // every other map: -180
// ---- files and the record ----
const files = existsSync(D) ? readdirSync(D) : [], sizes = files.map((f) => st(`${D}/${f}`).size)
check(`U3 files: ${files.length} maps present (${MAPPED.length} wanted, none for ${PLAIN.join(', ')}), each at most 400 KB (largest ${Math.max(0, ...sizes)} B), total ${sizes.reduce((a, b) => a + b, 0)} B (limit 4,000,000)`, MAPPED.every((m) => files.includes(`${m.toLowerCase()}.jpg`)) && files.length === MAPPED.length && Math.max(0, ...sizes) <= 400 * 1024 && sizes.reduce((a, b) => a + b, 0) <= 4e6)
const doc = readFileSync(`${root}/docs/imagery-credits.md`, 'utf8'), rec = doc.split('\n').filter((l) => l.startsWith('|') && l.includes('`public/textures/moons/')).map((l) => l.split('|').map((x) => x.trim()))
const OWNER = { mimas: '303d5653875d507e8859a26d0afdedd0173c7d4e691f27c3266ca63d1aa4f97f', enceladus: '5b60d0161efd659f6d95281559ad4b30826fd02ee72944dbb3f8b7679f65ed4d', tethys: 'aa3c249de2432699157638dae11c6f5c5e22c3dda94dd803af8666269f1a3da4', dione: '5e885d0e3bac1e1ee36934063d5c9cdf609dc10ad44677cba31bc9e703b674ff', rhea: '4a3f4c5cca6ec558a6dcd664ee818dd700df527fc07fe623d1c56d4e2ae81bc4', iapetus: '6e0e1d17a50343d9176912d047392c4f7cd67c48bdb30789918a4ff24d9f683b', titan: 'ca0fe5f6f9bdba1b6d03245969a42336a010ddc17d636e5e06fffa939d10ca83',
  io: '71c574f74555552fa4bec70931e954c6139d3489df825c9edf40213d49cba132', europa: '03164d293c46b3eff16678c20dfb73337db8a404e2d83f057bc320b95484b54f', ganymede: '626302a877528d7eab74f4229f6c7249fffc91be8e28e8edc040433aca98cc6d', callisto: '9659f85b76d5cb90cb709b32f3282f3ca94199be4d8b3b159d7d373a1887551c', phobos: '84eb21c08626a0558d1e88ccb666bd1e914606146423f9ebcf6c09953d7543af', deimos: 'e8902c5b34e634c5146e5d8d2bf352bb5f45181c715ed15644edb5f009826ed6',
  ariel: '88e21bc6094ddd3821a58dd9552d5d8496ca7b3e69925ad5085cd561e8500c16', umbriel: 'fbca608955c27872c6276aa17c35b9ac7c81040614b1849b864e9ffd08e943f1', titania: 'cde4432380f44d2cda56c0059ae8ad44b7029bc930aefadf2cbac91379dd41e7', oberon: 'ed29842e1b1fb96ee9626a62d4ee7bbf53756997ef33b1edda2dbead43383460', miranda: 'de6fab3acb9a68bcbe59b3ac0c5b985b63c5b5bf6b75b142f4749cb6eadfca36', triton: '45f107996448c2236ede95624bfb672b56f0db843f084ed61a197454050b3214' }
const bad = []
for (const m of MAPPED) {
  const f = m.toLowerCase(), r = rec.find((c) => c[2] === `\`public/textures/moons/${f}.jpg\``)
  // cells: 1 moon, 2 file, 3 page, 4 direct, 5 archive, 6 credit, 7 licence, 8 sha original, 9 sha shipped, 10 original size, 11 shipped size, 12 retrieved
  if (!r || r.slice(1, 13).some((c) => !c) || !r[12].includes('2026-12-20') || !r[8].includes(OWNER[f]) || !r[9].includes(existsSync(`${D}/${f}.jpg`) ? sha(`${D}/${f}.jpg`) : 'x')) bad.push(m)
}
check(`U3 credits record: every map has page, direct URL, archive URL, credit, licence, sha256 of the original (the owner's list) and of the shipped file (matches the file), sizes, date (failing: ${bad.join(', ') || 'none'})`, bad.length === 0 && rec.length === MAPPED.length)
const mirrored = ['Ariel', 'Umbriel', 'Titania', 'Oberon', 'Miranda'].map((m) => { const r = rec.find((c) => c[2] === `\`public/textures/moons/${m.toLowerCase()}.jpg\``), x = r?.[11].match(/mirror fill: reflection row median (\d+) \(range (\d+) to (\d+)\); real ([\d.]+)%, mirrored ([\d.]+)%, plain tone ([\d.]+)%/); return [m, x ? +x[6] : null] })
check(`U3 mirror fill: the credits record gives the real, mirrored and plain-tone share of each of the five Uranian maps, plain tone at most 5% (${mirrored.map(([m, v]) => `${m} ${v}%`).join(', ')})`, mirrored.every(([, v]) => v !== null && v <= 5))
const SRC = `${process.env.HOME}/Desktop/Projects/moon-imagery-src`
if (existsSync(SRC)) { const o = { mimas: 'color/PIA18437.jpg', enceladus: 'color/PIA18435.jpg', tethys: 'color/PIA18439.jpg', dione: 'color/PIA18434.jpg', rhea: 'color/PIA18438.jpg', iapetus: 'color/PIA18436.jpg', titan: 'Titan_ISS_P19658_Mosaic_Global_4km.tif', io: 'jup1vss2.jpg', europa: 'jup2vss2.jpg', ganymede: 'jup3vss2.jpg', callisto: 'jup4vss2.jpg', phobos: 'mar1kuu2.jpg', deimos: 'mar2kuu2.jpg', ariel: 'ura1vuu2.jpg', umbriel: 'ura2vuu2.jpg', titania: 'ura3vuu2.jpg', oberon: 'ura4vuu2.jpg', miranda: 'ura5vuu2.jpg', triton: 'nep1vuu2.jpg' }, mis = Object.entries(o).filter(([k, v]) => sha(`${SRC}/${v}`) !== OWNER[k]).map(([k]) => k); check(`U3 the downloaded originals match the owner's sha256 list (mismatches: ${mis.join(', ') || 'none'})`, mis.length === 0) }
// ---- the tint constants ----
const src = execSync(`grep -rn "0\\.86" ${root}/src/satpov2 | grep -c REDDISH || true`).toString().trim(), all = execSync(`grep -rn "0\\.86, 0\\.74" ${root}/src | wc -l`).toString().trim()
check(`U3 the tint constants appear exactly once (REDDISH lines in src/satpov2: ${src}; '0.74' anywhere in src: ${all})`, src === '1' && all === '1')
// ---- the rows ----
const CASS = 'Global map: Cassini enhanced colour (extends into UV and IR), NASA/JPL-Caltech/SSI/LPI', J = 'Caltech/JPL/USGS', NO = 'No global imagery. Colour indicative.', FILL = ' Partial coverage: unmapped areas shown as a plain average tone.'
const C = (s, c, basis, fill) => `Global map: ${s}, ${c}. Greyscale map with indicative colour (${basis}); not measured colour.${fill ? FILL : ''}`, V = 'Global map: Viking, Caltech/JPL/USGS. Greyscale map with an indicative reddish tint; not measured colour.'
const MIR = `Global map: Voyager 2, ${'Caltech/JPL/USGS'}. Greyscale map with indicative colour (grey, slightly reddened with distance from Uranus (Miranda least, Titania and Oberon most)). Voyager 2 imaged mainly the southern hemisphere; the rest is a mirrored copy, not real imagery.`
const UR = 'grey, slightly reddened with distance from Uranus (Miranda least, Titania and Oberon most)'
const ROW = { Mimas: CASS, Enceladus: CASS, Tethys: CASS, Dione: CASS, Rhea: CASS, Iapetus: CASS + FILL, Hyperion: NO, Phoebe: NO, Proteus: NO, Phobos: V, Deimos: V + FILL,
  Titan: C('Cassini ISS mosaic', 'NASA/JPL-Caltech/SSI (Cassini ISS Team), published by USGS Astrogeology; please cite the authors', 'orange from the atmospheric haze; surface map (infrared, seen through the haze) shown faintly'),
  Io: 'Global map: Voyager with Galileo false-colour mosaic (violet, green, near-infrared), NASA/JPL-Caltech/USGS. Enhanced colour.',
  Europa: C('JPL Solar System Simulator texture', 'NASA/JPL-Caltech', 'blue-white water ice, reddish-brown where non-ice material is concentrated'), Ganymede: C('JPL Solar System Simulator texture', 'NASA/JPL-Caltech', 'brownish-grey rock and ice mixture'), Callisto: C('JPL Solar System Simulator texture', 'NASA/JPL-Caltech', 'dark ice-poor material with brighter ice; hue assumed', true),
  Ariel: MIR, Umbriel: MIR, Titania: MIR, Oberon: MIR, Miranda: MIR, Triton: `Global map: Voyager 2, ${J}. Partial coverage; colour approximate.${FILL}` }
const ALLM = [...MAPPED, ...PLAIN]
try {
  const { ctx, p } = await open()
  const tex = () => REQS.filter((x) => x.startsWith('/textures/moons/'))
  check(`U3 no moon map is requested at first load (${tex().length} requests)`, tex().length === 0)
  const rows = {}, reqOf = {}
  for (const name of ALLM) {
    await p.keyboard.press('Escape'); await p.evaluate(() => window.M.reset()); await frames(p, 2)
    const q = await place(p, name)
    if (q) { await p.mouse.click(q[0], q[1]); await frames(p, 2); rows[name] = await p.evaluate(() => [...document.querySelectorAll('.sp2-panel:not([hidden]) .sp2-panel-line')].find((l) => l.firstChild.textContent === 'Imagery')?.lastChild.textContent ?? null) }
    const n0 = tex().length
    await p.keyboard.press('Escape'); await p.evaluate((n) => window.M.focusOn(n), name); await settle(p); await frames(p, 6)
    await p.waitForTimeout(MAPPED.includes(name) ? 700 : 100); await frames(p, 4)
    reqOf[name] = tex().slice(n0)
    if (MAPPED.includes(name)) {
      await p.evaluate((n) => { window.__n = n }, name); const m = await p.evaluate(() => { const cv = window.M.view.renderer.domElement, { w, h } = window.M.size, t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height; const g = t.getContext('2d'); g.drawImage(cv, 0, 0); const s = Math.round(h * 0.3), d = g.getImageData(Math.round(cv.width / 2 - s / 2), Math.round(cv.height / 2 - s / 2), s, s).data; let r = 0, gg = 0, b = 0, c = 0; const ls = []; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; c++; ls.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) } ls.sort((a, z) => a - z); const M = window.M, P = M.pose(), sat = M.view.world.satellites.find((q) => q.name === window.__n), pos = M.mgDev().pos(window.__n) ?? sat.pos, u = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, su = u(pos.map((x) => -x)), cu = u(P.pos.map((x, i) => x - pos[i])); return [r / c, gg / c, b / c, ls[Math.floor(ls.length * 0.95)], su[0] * cu[0] + su[1] * cu[1] + su[2] * cu[2]] })
      reqOf[name + '#mean'] = m.slice(0, 3).map((x) => +x.toFixed(1)); reqOf[name + '#lit'] = [+m[3].toFixed(1), +m[4].toFixed(2)]
    }
    const info = await p.evaluate((n) => window.M.mgDev().info(n), name); reqOf[name + '#info'] = info
  }
  const wrongRows = ALLM.filter((n) => rows[n] !== ROW[n])
  check(`U3 info box rows match the wording exactly (failing: ${wrongRows.map((n) => `${n}: ${JSON.stringify(rows[n])}`).join('; ') || 'none'})`, wrongRows.length === 0)
  const wrongReq = ALLM.filter((n) => JSON.stringify(reqOf[n]) !== JSON.stringify(MAPPED.includes(n) ? [`/textures/moons/${n.toLowerCase()}.jpg`] : []))
  check(`U3 each map is requested on the first focus of its moon (once), and nothing for ${PLAIN.join(', ')} (failing: ${wrongReq.map((n) => `${n}: ${JSON.stringify(reqOf[n])}`).join('; ') || 'none'})`, wrongReq.length === 0)
  const wrongMap = MAPPED.filter((n) => { const i = reqOf[n + '#info'], L = LEFT[n] ?? -180; return !(i.map && near(i.map[0], -(0.5 + L / 360), 1e-9) && i.map[1] === 1) })
  check(`U3 each loaded map sits with its left edge at the measured east longitude (offset -(0.5 + L/360); failing: ${wrongMap.join(', ') || 'none'})`, wrongMap.length === 0)
  const col = (n) => reqOf[n + '#info'].color, tint = (c) => near(c[0], 1, 1e-6) && near(c[1], 0.86, 1e-6) && near(c[2], 0.74, 1e-6)
  const white = MAPPED.filter((n) => n !== 'Phobos' && n !== 'Deimos').every((n) => col(n).every((x) => near(x, 1, 1e-6)))
  check(`U3 only Phobos and Deimos carry the tint (1.00, 0.86, 0.74); every other map has an untinted material; Hyperion/Phoebe/Proteus are plain grey (Hyperion ${col('Hyperion').map((x) => x.toFixed(3))}, Phoebe ${col('Phoebe').map((x) => x.toFixed(3))}, Proteus ${col('Proteus').map((x) => x.toFixed(3))})`, tint(col('Phobos')) && tint(col('Deimos')) && white && col('Hyperion')[0] > col('Phoebe')[0] && col('Phoebe')[0] === col('Proteus')[0] && reqOf.Hyperion['#'] === undefined)
  console.log('rendered mean RGB of the central 30% square at the landing view (lit and shaded parts together):', JSON.stringify(Object.fromEntries(Object.keys(reqOf).filter((k) => k.endsWith('#mean')).map((k) => [k.replace('#mean', ''), reqOf[k]]))))
  // the longitude mapping on the sphere: a vertex on the equator at east longitude L has u = 0.5 + L/360 (so the map's fraction from its left edge is (L - left)/360)
  const uv = await p.evaluate(async () => { const T = await import('/node_modules/.vite/deps/three.js').catch(() => null); const g = window.M.mgDev().scene.children.find((o) => o.geometry)?.geometry; if (!g) return null; const P = g.attributes.position, U = g.attributes.uv; let worst = 0; for (let i = 0; i < P.count; i++) { if (Math.abs(P.getY(i)) > 1e-6) continue; const lon = (Math.atan2(-P.getZ(i), P.getX(i)) * 180) / Math.PI, d = (((U.getX(i) - 0.5) * 360 - lon) % 360 + 540) % 360 - 180; worst = Math.max(worst, Math.abs(d)) } return { worst, T: !!T } })
  check(`U3 on the globe, east longitude lambda (local +X the prime meridian, east towards -Z) has u = 0.5 + lambda/360 (worst equator vertex ${uv ? uv.worst.toFixed(4) : 'n/a'} degrees)`, !!uv && uv.worst < 0.01)
  // voids in the shipped files: the largest connected region of near-black pixels (all channels <= 8), and flat light grey in Deimos and Callisto
  const voids = {}
  for (const m of MAPPED) {
    voids[m] = await p.evaluate(async (u) => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, N = W * H
      const cand = new Uint8Array(N); for (let i = 0; i < N; i++) cand[i] = d[4 * i] <= 8 && d[4 * i + 1] <= 8 && d[4 * i + 2] <= 8 ? 1 : 0
      const seen = new Uint8Array(N), st = []; let best = 0; for (let s0 = 0; s0 < N; s0++) { if (!cand[s0] || seen[s0]) continue; let n = 0; st.push(s0); seen[s0] = 1; while (st.length) { const i = st.pop(); n++; const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1]) if (j >= 0 && cand[j] && !seen[j]) { seen[j] = 1; st.push(j) } } best = Math.max(best, n) }
      // flat: 7 x 7 windows (stride 7) with a luminance standard deviation under 2.5 and a mean above 165 (the unimaged sky of the JPL maps), as a share of the map
      let flat = 0, tot = 0; for (let y = 0; y + 7 <= H; y += 7) for (let x = 0; x + 7 <= W; x += 7) { let a = 0, a2 = 0; for (let v = 0; v < 7; v++) for (let u2 = 0; u2 < 7; u2++) { const k = 4 * ((y + v) * W + x + u2), l = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2]; a += l; a2 += l * l } const mn = a / 49; tot++; if (Math.sqrt(Math.max(0, a2 / 49 - mn * mn)) < 2.5 && mn > 165) flat++ }
      let L = 0; for (let i = 0; i < N; i++) L += 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]; return { black: best / N, flat: flat / tot, lum: L / N } }, 'data:image/jpeg;base64,' + readFileSync(`${D}/${m.toLowerCase()}.jpg`).toString('base64'))
  }
  const lumOf = (m) => 0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]
  console.log('brightness (0..255): moon, mean luminance of the shipped map, mean luminance of the rendered disc (central 30% square at the landing view, lit and shaded together)')
  for (const m of MAPPED) console.log('  ', m.padEnd(10), voids[m].lum.toFixed(1).padStart(6), reqOf[m + '#mean'] ? lumOf(reqOf[m + '#mean']).toFixed(1).padStart(6) + '  95th percentile ' + reqOf[m + '#lit'][0] + '  cos(phase) ' + reqOf[m + '#lit'][1] : 'n/a')
  const worstBlack = Math.max(...MAPPED.map((m) => voids[m].black))
  check(`U3 voids: no connected near-black region (all channels <= 8) over 0.2% of any shipped map (largest ${(worstBlack * 100).toFixed(3)}%: ${MAPPED.filter((m) => voids[m].black > 0.001).map((m) => `${m} ${(voids[m].black * 100).toFixed(3)}%`).join(', ') || 'all under 0.1%'})`, worstBlack <= 0.002)
  check(`U3 voids: no flat light-grey void left (Deimos ${(voids.Deimos.flat * 100).toFixed(2)}%, Callisto ${(voids.Callisto.flat * 100).toFixed(2)}% of the map in flat bright windows; limit 0.5%)`, voids.Deimos.flat <= 0.005 && voids.Callisto.flat <= 0.005)
  await ctx.close()
  // blocked maps: Titan answered 404, Mimas aborted
  const e0 = errors.length, b = await open()
  await b.p.route('**/textures/moons/titan.jpg', (r) => r.fulfill({ status: 404, body: '' })); await b.p.route('**/textures/moons/mimas.jpg', (r) => r.abort())
  for (const n of ['Titan', 'Mimas']) { await b.p.evaluate(() => window.M.reset()); await frames(b.p, 2); await b.p.evaluate((x) => window.M.focusOn(x), n); await settle(b.p); await b.p.waitForTimeout(700); await frames(b.p, 6) }
  const bi = await b.p.evaluate(() => ['Titan', 'Mimas'].map((n) => window.M.mgDev().info(n)))
  check(`U3 a blocked map (Titan 404, Mimas aborted) leaves the plain shaded globe and raises no console or page error of ours (maps ${bi.map((i) => i.map).join(' / ')}, scales kept ${bi.map((i) => !!i.scale)}, new errors ${errors.length - e0})`, bi.every((i) => i.map === null && i.color !== null) && errors.length === e0)
  await b.ctx.close()
} catch (e) { check(`U3 browser part ran: ${String(e).slice(0, 200)}`, false) }
check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close(); for (const sv of servers) await sv.close()
const badr = results.filter((r) => !r.ok); console.log(`\n${results.length - badr.length} of ${results.length} checks passed`); process.exit(badr.length ? 1 : 0)
