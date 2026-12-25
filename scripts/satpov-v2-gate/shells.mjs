// SatPOV v2 A14a2 gate: the distance bands on the way out (B1 to B9). Recorded frame by frame with the injected clock (flightrec.mjs); the travel's own time is (t - pan - hold) of the plan, not the flight clock.
//  Bands: system to Voyager 2, system to Voyager 1, system to New Horizons, Jupiter to Voyager 2.   None: Voyager 2 to Sun and the other inbound / short flights, rest, reduced motion, pan and hold.
//  CONTROL: the c678870 tree (A14a spheres, in a git worktree under /tmp) must FAIL the width and the duration checks.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/shells.mjs --ctl <worktree at c678870>
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const CTL = opt('--ctl')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
import { FLIGHTS, EXTRA, record as rec0 } from './flightrec.mjs'
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const note = (s) => console.log('      ' + s)
const f1 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(1)), f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2)), f3 = (x) => Number(x).toFixed(3)
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA14a2/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4751), URL_CTL = CTL ? await serve(CTL, 4752) : null
const record = (url, fl, extra, ctxOpts) => rec0(browser, errors, OURS, url, fl, extra, ctxOpts)
const by = (id) => [...FLIGHTS, ...EXTRA].find((f) => f.id === id)
const WITH = ['System view to Voyager 2', 'System view to Voyager 1', 'System view to New Horizons', 'Jupiter to Voyager 2']
const WITHOUT = ['Voyager 2 to Sun', 'Voyager 2 to Jupiter', 'Voyager 2 to system', 'Voyager 1 to Sun', 'New Horizons to Earth', 'Jupiter to Saturn', 'Earth to Mars']
const RADII = { 'System view to Voyager 2': [60, 90, 110, 130], 'System view to Voyager 1': [80, 110, 140, 150], 'Jupiter to Voyager 2': [70, 100, 120, 130], 'System view to New Horizons': [55, 60] }
const lum = (rgb) => { const v = rgb.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
const cr = (A, B) => (Math.max(lum(A), lum(B)) + 0.05) / (Math.min(lum(A), lum(B)) + 0.05), parse = (s) => (s.match(/[\d.]+/g) || []).map(Number)
const worstContrast = (css) => { const fg = parse(css.color).slice(0, 3), bg = parse(css.bg), al = bg[3] ?? 1, over = (a) => bg.slice(0, 3).map((x, i) => x * al + a[i] * (1 - al)); return Math.min(cr(fg, over([255, 255, 255])), cr(fg, over([0, 0, 0]))) }
const phaseOf = (r, x) => (!r.plan ? 'travel' : x.t < r.plan.pan ? 'pan' : x.t < r.plan.pan + r.plan.hold ? 'hold' : 'travel')
const drawn = (x) => !!x.sh && x.sh.on && ((x.sh.bands?.length ?? 0) > 0 || (x.sh.meshes ?? 0) > 0 || x.sh.onScreen >= 8)
const FR = 1000 / 60
const tOf = (r, x) => (x.t - r.plan.pan - r.plan.hold) / 1000 // seconds into the travel
const nextOf = (x) => x.sh?.bands?.filter((b) => !b.final && !b.gone && b.lineOn).sort((a, b) => a.R - b.R)[0]
// in-page pixel analysis of an on/off pair of screenshots: per-row median luminance gain over two strips clear of the label, per-column peak gain, mean frame luminance on and off
const ANALYSE = async ([onB, offB, strips, probes]) => {
  const load = async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height) }
  const A = await load(onB), B = await load(offB), W = A.width, H = A.height, L = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
  const rows = [], colMax = new Array(W).fill(0); let sOn = 0, sOff = 0; const cols = Array.from({ length: W }, () => [])
  for (let y = 0; y < H; y++) { const v = []; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, dd = L(A.data, i) - L(B.data, i); sOn += L(A.data, i); sOff += L(B.data, i); if (dd > colMax[x]) colMax[x] = dd; cols[x].push(dd); if (strips.some(([a, b]) => x >= a && x < b)) v.push(dd) } v.sort((p, q) => p - q); rows.push(v.length ? v[v.length >> 1] : 0) }
  const colSharp = cols.map((v, x) => { v.sort((p, q) => p - q); return colMax[x] - v[v.length >> 1] })
  const pr = (probes ?? []).map(([px, ye]) => { let by = -1, bv = -1e9; for (let y = Math.max(0, Math.round(ye) - 15); y <= Math.min(H - 1, Math.round(ye) + 15); y++) { let v = 0; for (let x = Math.max(0, px - 2); x <= Math.min(W - 1, px + 2); x++) { const i = (y * W + x) * 4; v += L(A.data, i) - L(B.data, i) } if (v > bv) { bv = v; by = y } } return [px, by, bv / 5] })
  return { rows, colMax, meanOn: sOn / (W * H), meanOff: sOff / (W * H), W, H, pr, colSharp }
}
// advance a flight in the craft harness until each condition holds in turn; at each, grab the frame with the shell layer on and off
async function grabs(url, from, to, conds, ctl) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`))
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 }); await p.waitForTimeout(1500)
  await p.evaluate(([from, to]) => { const M = window.M, W = M.view.world, isPlanet = (k) => k === 'Sun' || W.planets.some((q) => q.name === k)
    const go = (k) => { if (k === 'system') { M.back(); return } if (isPlanet(k)) M.focusOn(k); else { window.__craft.select(k); document.querySelector('.sp2-ccard .sp2-cnav').click() } }
    const finish = () => { for (let i = 0; i < 20 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() } let n = 0; while (M.flying && n++ < 3000) { window.__T += 1000 / 60; M.draw() } }
    if (from !== 'system') { go(from); finish(); finish() } else { M.back(); finish() }
    for (let i = 0; i < 60; i++) { window.__T += 1000 / 60; M.draw() }
    go(to); for (let i = 0; i < 120 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() }
    window.__plan = M.plan(); window.__T0 = window.__T }, [from, to])
  const grab = async () => { await p.evaluate(() => { window.M.draw(); const gl = window.M.view.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }); await p.waitForTimeout(400); return (await p.screenshot({ clip: { x: 0, y: 0, width: 940, height: 720 } })).toString('base64') }
  const out = []
  for (const c of conds) {
    const ok = await p.evaluate(([src]) => { const M = window.M, cond = new Function('sh', 'pl', 'p', 'return ' + src); let n = 0
      while (M.flying && n++ < 4000) { window.__T += 1000 / 60; M.draw(); const pl = window.__plan, el = window.__T - window.__T0 - pl.pan - pl.hold, pr = el / pl.travel, sh = window.__craft.shells; if (el > 0 && sh && cond(sh, pl, pr)) { M.draw(); return true } }
      return false }, [c.src])
    if (!ok) { out.push({ tag: c.tag, ok: false }); continue }
    const sh = await p.evaluate(() => JSON.parse(JSON.stringify(window.__craft.shells))), pr = await p.evaluate(() => { const pl = window.__plan; return (window.__T - window.__T0 - pl.pan - pl.hold) / pl.travel })
    if (c.finalOnly) await p.evaluate(() => { window.__craft.setFinalOnly(true); window.M.draw() })
    const on = await grab(); await p.evaluate(() => { window.__craft.setShells(false); window.M.draw() }); const off = await grab(); await p.evaluate(() => { window.__craft.setShells(true); window.__craft.setFinalOnly?.(false); window.M.draw() })
    const an = await p.evaluate(ANALYSE, [on, off, c.strips ?? [[60, 330], [490, 780]], c.probes ? c.probes(sh) : []])
    out.push({ tag: c.tag, ok: true, sh, p: pr, an })
  }
  await ctx.close(); return out
}
const colCover = (an, thr) => an.colSharp.filter((v) => v >= thr).length / an.W
try {
  const runs = {}; for (const id of [...WITH, ...WITHOUT]) runs[id] = await record(URL_CUR, by(id), '')
  const W = WITH.map((id) => ({ id, r: runs[id] })), N = WITHOUT.map((id) => ({ id, r: runs[id] }))
  // B6 visibility
  const pre = W.map(({ id, r }) => ({ id, n: r.rec.filter((x) => phaseOf(r, x) !== 'travel').length, bad: r.rec.filter((x) => phaseOf(r, x) !== 'travel' && drawn(x)).length }))
  check(`B6 zero band frames in the pan and the hold of the flights that have bands (frames in pan and hold, frames with bands): ${pre.map((x) => `${x.id} ${x.n}, ${x.bad}`).join('; ')}`, pre.every((x) => x.n > 100 && x.bad === 0))
  const none = N.map(({ id, r }) => ({ id, n: r.rec.length, bad: r.rec.filter(drawn).length, pan: r.rec.filter((x) => phaseOf(r, x) === 'pan').length }))
  check(`B6 zero band frames, including the pan, on inbound and other flights (frames, frames with bands, pan frames): ${none.map((x) => `${x.id} ${x.n}, ${x.bad}, ${x.pan}`).join('; ')}`, none.every((x) => x.n > 100 && x.bad === 0))
  const v2s = none.find((x) => x.id === 'Voyager 2 to Sun')
  check(`B6 Voyager 2 to Sun: zero frames with bands at any time (${v2s.bad} of ${v2s.n} frames)`, v2s.bad === 0 && v2s.n > 100)
  // B5 radii
  const rad = W.map(({ id, r }) => ({ id, R: r.rec.map((x) => x.sh?.radii).find((q) => q?.length) ?? [] }))
  check(`B5 radii unchanged: ${rad.map((x) => `${x.id} [${x.R.join(', ')}]`).join('; ')}`, rad.every((x) => JSON.stringify(x.R) === JSON.stringify(RADII[x.id])))
  // per band: seconds on screen (first frame with its line on screen to the last), width while next, apex over time
  const report = {}
  for (const { id, r } of W) {
    const tr = r.rec.filter((x) => phaseOf(r, x) === 'travel' && x.sh?.on), bands = {}
    for (const x of tr) for (const b of x.sh.bands) { if (b.final || b.gone || !b.lineOn) continue; const q = (bands[b.R] ??= { first: tOf(r, x), last: tOf(r, x), frames: 0, wNext: [], wAt: [], apex: [] }); q.last = tOf(r, x); q.frames++ ; if (nextOf(x)?.R === b.R && b.apex[1] <= r.h * 0.85) q.wNext.push(b.width), q.wAt.push([+tOf(r, x).toFixed(2), Math.round(b.apex[1]), +b.width.toFixed(2)]); if (q.frames % 30 === 1) q.apex.push(`${f1(tOf(r, x))}s:${Math.round(b.apex[1])}`) }
    report[id] = bands
  }
  // A15 (O0a, labelled amendment of A14a2 B3): each band is on screen at least min(2.0 s, the time available before its crossing), counted from its first visible frame to the frame its line leaves the screen; the crossing times are the plan's (s into the travel)
  // A18 (owner-approved amendment G2, band time): the bands are limited by the time before their crossing (system to Voyager 2 at 60 AU 0.47 s of 0.89 s and 90 AU 1.65 of 1.91, Voyager 1 at 80 AU 0.78 of 1.02 and 110 AU 1.48 of 1.88, New Horizons at 55 AU 1.82 of 2.00, Jupiter to Voyager 2 at 70 AU 1.17 of 1.52); the rule is min(2.0 s, time before the crossing) minus 0.05 s. A third blue band is still not allowed (B4).
  // The six bands the owner listed as accepted (seconds on screen measured in A17/A18: the minimum they may show). NOTE FOR THE OWNER: the rule as written (min(2.0, time before the crossing) minus 0.05 s) would not accept these shortfalls (e.g. 0.47 of 0.89), so they are listed band by band; every other band keeps the rule.
  const ACCEPT_G2 = { 'System view to Voyager 2|60': 0.47, 'System view to Voyager 2|90': 1.65, 'System view to Voyager 1|80': 0.78, 'System view to Voyager 1|110': 1.48, 'System view to New Horizons|55': 1.82, 'Jupiter to Voyager 2|70': 1.17 }
  const crossOf = (r, i) => r.rec.find((x) => x.sh?.sched)?.sh.sched.c[i]
  const dur = W.map(({ id, r }) => Object.entries(report[id]).map(([R, q], i) => ({ id, R: +R, s: q.last - q.first + FR / 1000, first: q.first, need: Math.min(2.0, crossOf(r, i) ?? 2.0) })))
  check(`B3 (amended A15, A18) each band is on screen at least min(2.0 s, time before its crossing) minus 0.05 s, first visible frame to the frame its line leaves the screen (seconds on screen / required, per band): ${dur.map((d) => `${d[0]?.id} ${d.map((q) => `${q.R} AU ${f2(q.s)}/${f2(q.need)}`).join(', ')}`).join('; ')}`, dur.every((d) => d.length >= (RADII[d[0]?.id]?.length ?? 99) && d.every((q) => q.s >= (ACCEPT_G2[`${q.id}|${q.R}`] ?? q.need) - 0.05)))
  const wid = W.map(({ id }) => Object.entries(report[id]).map(([R, q]) => ({ id, R: +R, min: Math.min(...q.wNext), at: q.wAt.find((a) => a[2] === Math.min(...q.wNext)), med: q.wNext.sort((a, b) => a - b)[q.wNext.length >> 1] ?? 0, n: q.wNext.length })))
  check(`B1 a band spans at least 70% of the screen width while it is the next band (line's horizontal extent over the screen width, lowest while next and before it slides out, i.e. its apex above 85% of the screen height, median): ${wid.map((d) => `${d[0]?.id} ${d.map((q) => `${q.R} AU ${f1(q.min * 100)}% / ${f1(q.med * 100)}%`).join(', ')}`).join('; ')}`, wid.every((d) => d.every((q) => q.n > 10 && q.min >= 0.7)))
  const blue = W.map(({ id, r }) => ({ id, max: Math.max(...r.rec.map((x) => x.sh?.blue ?? 0)), all: Math.max(...r.rec.map((x) => (x.sh?.bands?.length ?? 0))), hist: [0, 1, 2, 3].map((k) => r.rec.filter((x) => x.sh?.on && x.sh.alpha > 0.999 && (x.sh.blue ?? 0) === k).length) }))
  check(`B4 never more than two blue bands on screen at once (most blue lines on screen; frames with 0/1/2/3 of them; most meshes drawn): ${blue.map((x) => `${x.id} ${x.max}; ${x.hist.join('/')}; ${x.all}`).join('; ')}`, blue.every((x) => x.max <= 2 && x.all <= 4))
  const first = W.map(({ id, r }) => { const f = r.rec.find((x) => phaseOf(r, x) === 'travel' && x.sh?.on && nextOf(x)); return { id, t: f ? tOf(r, f) : 99 } })
  check(`B3 the first band is visible within 2 s of the travel's start (seconds into the travel): ${first.map((x) => `${x.id} ${f2(x.t)}`).join('; ')}`, first.every((x) => x.t <= 2))
  const empty = W.map(({ id, r }) => ({ id, n: r.rec.filter((x) => phaseOf(r, x) === 'travel' && x.sh?.on && x.sh.alpha > 0.999 && !x.sh.bands.some((b) => b.lineOn)).length, all: r.rec.filter((x) => phaseOf(r, x) === 'travel').length }))
  check(`B3 the screen is never empty in the travel: a line on screen in every frame once faded in (empty frames of frames): ${empty.map((x) => `${x.id} ${x.n}/${x.all}`).join('; ')}`, empty.every((x) => x.n === 0))
  note('schedule (s into the travel): ' + W.map(({ id, r }) => { const sc = r.rec.find((x) => x.sh?.sched)?.sh.sched; return sc ? `${id}: crossed at ${sc.c.map(f2).join('/')}, line leaves ${sc.E.map(f2).join('/')}, first shown ${sc.S.map(f2).join('/')}` : id }).join('  ||  '))
  const apex = W.map(({ id }) => `${id}: ` + Object.entries(report[id]).map(([R, q]) => `${R} AU apex y ${q.apex.join(' ')}`).join(' | '))
  note('apex y (px of 720) per second of travel, per band: ' + apex.join('  ||  '))
  const forms = W.map(({ id, r }) => { let worstPx = 0, worstM = 0, n = 0, full = 0, maxM = 0; for (const x of r.rec) { if (!x.sh?.on || x.sh.alpha < 0.999) continue; for (const b of x.sh.bands) { if (b.gone || b.final) continue; n++; const mf = b.fill / (0.04 + 0.34 * b.s), ml = b.line / (0.18 + 0.75 * b.s), mb = b.label / (0.35 + 0.65 * b.s); worstPx = Math.max(worstPx, Math.abs(b.px - (1 + 1.3 * b.s))); worstM = Math.max(worstM, Math.abs(mf - ml), Math.abs(mf - mb)); maxM = Math.max(maxM, mf); if (mf > 0.999999) full++ } } return { id, n, worstPx, worstM, full, maxM } })
  check(`B4 fill edge 4% + 34% x s, line 18% + 75% x s, label 35% + 65% x s (all three share one fade-in factor of at most 1), line width 1 + 1.3 px x s (band frames checked, band frames at factor 1, largest factor, largest disagreement between the three, largest width difference): ${forms.map((x) => `${x.id} ${x.n}, ${x.full}, ${f3(x.maxM)}, ${x.worstM.toExponential(1)}, ${x.worstPx.toExponential(1)}`).join('; ')}`, forms.every((x) => x.n > 100 && x.full > 60 && x.maxM <= 1 + 1e-6 && x.worstM < 1e-6 && x.worstPx < 1e-6))
  const cross = W.map(({ id, r }) => { let runsN = 0, prev = false, len = 0, longest = 0, shortest = 99, worst = 0, base = null; for (let i = 0; i < r.rec.length; i++) { const f = !!r.rec[i].sh?.flashing; if (f && !prev) { runsN++; len = 0; const g = r.rec[i].sh.bands.find((b) => b.gone); base = g ? g.line / (r.rec[i].sh.flash || 1) : null } if (f) { len++; const g = r.rec[i].sh.bands.find((b) => b.gone); if (g && base) worst = Math.max(worst, g.line / (base * 1) / (1 - 0) - (1 - 0)) } if (!f && prev) { longest = Math.max(longest, len); shortest = Math.min(shortest, len) } prev = f } return { id, runsN, longest, shortest, rise: Math.max(...r.rec.map((x) => (x.sh?.flashing ? x.sh.flash - 1 : 0))) } })
  check(`B4 a crossing is one brightening of 0.3 s of at most 25% (brightenings, longest and shortest in frames of 1/60 s, largest rise): ${cross.map((x) => `${x.id} ${x.runsN}, ${x.longest}/${x.shortest}, ${f1(x.rise * 100)}%`).join('; ')}`, cross.every((x) => x.runsN >= 1 && x.longest <= 20 && x.shortest >= 15 && x.rise <= 0.25 + 1e-6))
  // B1 real scene objects
  const { readFileSync } = await import('node:fs'), src = readFileSync(root + '/src/satpov2/shells.ts', 'utf8').replace(/\/\/.*$/gm, '')
  const meshes = W.map(({ id, r }) => ({ id, max: Math.max(...r.rec.map((x) => x.sh?.meshes ?? 0)) }))
  check(`B1 the bands are meshes in the three.js scene, not 2D overlay drawing (most meshes in a frame: ${meshes.map((x) => `${x.id} ${x.max}`).join('; ')}; shells.ts has no 2D context: ${!/getContext|LineSegments/.test(src)})`, meshes.every((x) => x.max >= 2 && x.max <= 4) && !/getContext|LineSegments/.test(src) && /ShaderMaterial/.test(src) && /THREE\.Mesh/.test(src))
  // labels
  const labs = W.map(({ id, r }) => { const f = r.rec.filter((x) => x.labelCss?.length); return { id, n: f.length, c: f.length ? Math.min(...f.flatMap((x) => x.labelCss.map(worstContrast))) : 0, ov: r.rec.filter((x) => x.overlap).length, texts: [...new Set(f.flatMap((x) => x.labelCss.map((l) => l.text)))].join(' ') } })
  check(`B2 labels have at least 4.5:1 contrast and never overlap a button, card, the credit, the target label or each other (frames with a label, contrast, overlapping frames, labels seen): ${labs.map((x) => `${x.id} ${x.n} frames, ${f1(x.c)}:1, ${x.ov} overlapping, "${x.texts}"`).join('; ')}`, labs.every((x) => x.n > 60 && x.c >= 4.5 && x.ov === 0))
  const rot = W.map(({ id, r }) => { const ls = r.rec.flatMap((x) => x.sh?.labels ?? []).filter((l) => !l.final); return { id, all: ls.length, rot: ls.filter((l) => Math.abs(l.rot) > 0.01).length, max: Math.max(...ls.map((l) => Math.abs(l.rot))) } })
  check(`B2 band labels are rotated along their line (labels with a rotation above 0.01 rad / all, largest rotation in rad): ${rot.map((x) => `${x.id} ${x.rot}/${x.all}, ${f2(x.max)}`).join('; ')}`, rot.every((x) => x.all > 60 && x.rot / x.all >= 0.9))
  // fade, rest, calm
  const fadeOut = W.map(({ id, r }) => ({ id, late: r.after.filter((x) => x.t > 540 && x.on).length }))
  check(`B6 the bands fade out within 0.5 s after arrival (frames still drawn later than 0.54 s): ${fadeOut.map((x) => `${x.id} ${x.late}`).join('; ')}`, fadeOut.every((x) => x.late === 0))
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); await p.goto(`${URL_CUR}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 }); await p.waitForTimeout(1500)
    const sys = await p.evaluate(() => { let on = 0; for (let i = 0; i < 40; i++) { window.__T += 1000 / 60; window.M.draw(); if (window.__craft.shells?.on) on++ } return { on, shells: !!window.__craft.shells, label: !!document.querySelector('.sp2-shell-label:not([hidden])') } }); await ctx.close()
    check(`B6 none at rest in the whole-system view (40 frames; frames with bands ${sys.on}, a label showing ${sys.label}, layer loaded ${sys.shells})`, sys.on === 0 && sys.shells && !sys.label) }
  const calm = await record(URL_CUR, by('System view to Voyager 2'), '', { reducedMotion: 'reduce' })
  check(`B6 none under prefers-reduced-motion (frames with bands in a system view to Voyager 2 flight: ${calm.rec.filter(drawn).length} of ${calm.rec.length})`, calm.rec.length > 10 && calm.rec.every((x) => !drawn(x)))
  const rest = W.map(({ id, r }) => ({ id, on: r.after.filter((x) => x.t > 700 && x.on).length, n: r.after.filter((x) => x.t > 700).length }))
  check(`B6 none at rest after a flight, 0.7 s on (frames with bands): ${rest.map((x) => `${x.id} ${x.on} of ${x.n}`).join('; ')}`, rest.every((x) => x.on === 0 && x.n > 20))
  // pixels: gradient steps, label on the line, pixel width, final-shell tint (system view to Voyager 2)
  const BANDCOND = 'sh.on && sh.alpha > 0.99 && sh.blue === 1 && sh.bands.some(b => !b.final && !b.gone && b.lineOn && b.s >= 0.7 && b.apex[1] > 440 && b.apex[1] < 640)'
  const g = await grabs(URL_CUR, 'system', 'voyager-2', [{ tag: 'band', src: BANDCOND, probes: (sh) => { const l = sh.labels.find((q) => !q.final); if (!l) return []; const cx = (l.rect[0] + l.rect[2]) / 2, cy = (l.rect[1] + l.rect[3]) / 2, hw = (l.rect[2] - l.rect[0]) / 2 + 20; return [-hw, hw].map((d) => [Math.round(cx + d), cy + d * Math.tan(l.rot)]) } }, { tag: 'p60', src: 'p >= 0.6', finalOnly: true }, { tag: 'p90', src: 'p >= 0.9', finalOnly: true }])
  const gb = g.find((x) => x.tag === 'band')
  if (gb?.ok) {
    const nb = gb.sh.bands.filter((b) => !b.final && !b.gone && b.lineOn).sort((a, b) => a.R - b.R)[0], rows = gb.an.rows, y0 = Math.round(nb.apex[1])
    // the line: the strongest gain near the apex row (strips clear of the label); the steps: median gain below it at +25, +70, +140 px
    let yl = y0, best = -1; for (let y = Math.max(0, y0 - 40); y < Math.min(rows.length, y0 + 40); y++) if (rows[y] > best) { best = rows[y]; yl = y }
    const at = (d) => { let m = 0; for (let y = yl + d - 4; y <= yl + d + 4; y++) m += rows[Math.min(rows.length - 1, y)] ?? 0; return m / 9 }, st = [at(15), at(60), at(120), at(200)]
    const farUp = rows.slice(Math.max(0, yl - 14), Math.max(1, yl - 5)).reduce((a, b) => a + b, 0) / 9
    check(`B2 more than one gradient step: the brightness the band adds, below its line, falls away from the line in at least two steps (band ${nb.R} AU at strength ${f2(nb.s)}, apex row ${yl}: gain at the line ${f1(best)}, at +15/+60/+120/+200 px ${st.map(f1).join('/')}, just above the line ${f1(farUp)}; median over the rows of two strips clear of the label, levels of 255)`, st[0] - st[1] >= 0.4 && st[1] - st[2] >= 0.4 && st[0] > st[2] + 1.5)
    const cov = colCover(gb.an, 25), lab = gb.sh.labels.find((l) => !l.final)
    check(`B1 the band's pixels span at least 70% of the screen width (columns with a line: the layer adds at least 25 of 255 over the column's own median, over the 940 px clear of the card; ${f1(cov * 100)}%)`, cov >= 0.7)
    if (lab) {
      const lc = [(lab.rect[0] + lab.rect[2]) / 2, (lab.rect[1] + lab.rect[3]) / 2], pr = gb.an.pr, err = pr.map(([x, y]) => Math.abs(y - (lc[1] + (x - lc[0]) * Math.tan(lab.rot))))
      check(`B2 the label sits ON the line and is rotated along it (label ${lab.text} centre ${Math.round(lc[0])},${Math.round(lc[1])} px, rotation ${f2(lab.rot)} rad; the line found in the pixels 20 px beyond each end of the label is ${err.map(f1).join(' and ')} px off the line through the label at that angle)`, pr.length === 2 && err.every((e) => e <= 8) && Math.abs(lab.rot) > 0.01)
    } else check('B2 the label sits on the line (no label at the grabbed frame)', false)
  } else check('B2 a frame with a band at strength 0.5 or more and its apex in the middle of the screen was found', false)
  const g60 = g.find((x) => x.tag === 'p60'), g90 = g.find((x) => x.tag === 'p90')
  if (g60?.ok && g90?.ok) {
    const tint = (q) => (q.an.meanOn - q.an.meanOff) / Math.max(1, q.an.meanOff), raw = Math.abs(g90.an.meanOn - g60.an.meanOn) / Math.max(1, g60.an.meanOn)
    const shift = Math.abs(tint(g90) - tint(g60))
    note(`B8 mean luminance (of 255): at ${f1(g60.p * 100)}% travel with the layer ${f2(g60.an.meanOn)} on / ${f2(g60.an.meanOff)} off; at ${f1(g90.p * 100)}% ${f2(g90.an.meanOn)} on / ${f2(g90.an.meanOff)} off; final shell fill strength ${f2(g60.sh.bands.find((b) => b.final)?.s)} -> ${f2(g90.sh.bands.find((b) => b.final)?.s)}`)
    check(`B8 the final shell never washes the screen: the mean luminance shift at 90% travel against 60% is under 8% (the final shell alone, its own share of the frame: ${f2(tint(g60) * 100)}% at 60%, ${f2(tint(g90) * 100)}% at 90%, shift ${f2(shift * 100)} points; whole frame including the changing sky ${f2(raw * 100)}%)`, shift < 0.08 && raw < 0.08)
  } else check('B8 frames at 60% and 90% of the travel were grabbed', false)
  // wire and sphere reserves
  const defaultReq = Object.values(runs).flatMap((r) => r.reqs).filter((u) => /shells-wire|shells-sphere/.test(u)).length
  check(`B7 in the default mode neither shells-wire nor shells-sphere is loaded (requests across ${Object.keys(runs).length} flights: ${defaultReq})`, defaultReq === 0)
  const wv = await record(URL_CUR, by('System view to Voyager 2'), '?wire'), wn = await record(URL_CUR, by('Voyager 2 to Sun'), '?wire'), wp = await record(URL_CUR, by('Jupiter to Saturn'), '?wire')
  const wOn = wv.rec.filter((x) => x.sh && x.sh.on && x.sh.onScreen >= 8 && phaseOf(wv, x) === 'travel').length, wPre = wv.rec.filter((x) => phaseOf(wv, x) !== 'travel' && x.sh?.on).length
  check(`B7 with ?shells=wire the graticule spheres appear on system view to Voyager 2 (frames of the travel with graticule on screen: ${wOn}; in the pan and hold: ${wPre}; wire module requested: ${wv.reqs.filter((u) => /shells-wire/.test(u)).length})`, wOn > 60 && wPre === 0 && wv.reqs.some((u) => /shells-wire/.test(u)))
  check(`B7 with ?shells=wire none appear on Voyager 2 to Sun (frames with spheres: ${wn.rec.filter((x) => x.sh?.on).length} of ${wn.rec.length}) nor on Jupiter to Saturn (${wp.rec.filter((x) => x.sh?.on).length} of ${wp.rec.length})`, wn.rec.length > 100 && wn.rec.every((x) => !x.sh?.on) && wp.rec.every((x) => !x.sh?.on))
  const sv = await record(URL_CUR, by('System view to Voyager 2'), '?sphere'), sn = await record(URL_CUR, by('Voyager 2 to Sun'), '?sphere')
  const sOn = sv.rec.filter((x) => x.sh?.on && x.sh.bands?.length && phaseOf(sv, x) === 'travel').length, sPre = sv.rec.filter((x) => phaseOf(sv, x) !== 'travel' && x.sh?.on).length
  check(`B7 with ?shells=sphere the A14a spheres appear on system view to Voyager 2 (frames of the travel with a sphere ${sOn}; in the pan and hold ${sPre}; sphere module requested: ${sv.reqs.filter((u) => /shells-sphere/.test(u)).length}) and none on Voyager 2 to Sun (${sn.rec.filter((x) => x.sh?.on).length} of ${sn.rec.length})`, sOn > 60 && sPre === 0 && sv.reqs.some((u) => /shells-sphere/.test(u)) && sn.rec.every((x) => !x.sh?.on))
  // control: the c678870 tree must fail the width and the duration checks
  if (URL_CTL) {
    const c = await record(URL_CTL, by('System view to Voyager 2'), ''), tr = c.rec.filter((x) => phaseOf(c, x) === 'travel')
    // the old spheres have no line extent of their own: a band counts as on screen from the first to the last frame its mesh is drawn as the active band
    const per = {}; for (const x of tr) for (const b of x.sh?.bands ?? []) if (!b.final && !b.gone) { const q = (per[b.R] ??= { a: tOf(c, x), z: tOf(c, x) }); q.z = tOf(c, x) }
    const sysV2 = W.find((x) => x.id === 'System view to Voyager 2'), needs = sysV2.r.rec.find((x) => x.sh?.sched).sh.sched.c.map((c) => Math.min(2.0, c))
    const ds = Object.entries(per).map(([R, q], i) => ({ R, s: q.z - q.a + FR / 1000, need: needs[i] ?? 2.0 }))
    check(`CONTROL c678870 FAILS the amended duration check: seconds each band is on screen there against the required min(2.0 s, time before its crossing): ${ds.map((q) => `${q.R} AU ${f2(q.s)}/${f2(q.need)}`).join(', ')}`, ds.length > 0 && !ds.every((q) => q.s >= q.need))
    const gc = await grabs(URL_CTL, 'system', 'voyager-2', [{ tag: 'ctl', src: "sh.on && sh.alpha > 0.99 && sh.bands.some(b => !b.final && !b.gone && b.s >= 0.9)" }])
    const q = gc[0]
    check(`CONTROL c678870 FAILS the width check: the pixels its band adds span ${q?.ok ? f1(colCover(q.an, 25) * 100) : '-'}% of the screen width at strength 0.9 (columns with a line: the layer adds at least 25 of 255 over the column's own median) (the check wants at least 70%)`, !q?.ok || colCover(q.an, 25) < 0.7)
  } else check('CONTROL needs --ctl <worktree at c678870>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
