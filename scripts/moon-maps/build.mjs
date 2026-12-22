// SatPOV v2 A17c: builds public/textures/moons/<moon>.jpg from the source folder (docs/imagery-credits.md has the sources).
//   PLAYWRIGHT_DIR=<dir with playwright installed> node scripts/moon-maps/build.mjs [--src ~/Desktop/Projects/moon-imagery-src] [--masks <dir>] [--out public/textures/moons] [--only Titan,Callisto] [--report <file.json>]
// Per map: (1) the unmapped mask: connected regions of near-black pixels (all channels <= BLACK) or of flat pixels (local standard deviation below FLAT) of at least MIN_AREA of the map; (2) for the greyscale maps given a palette,
// the luminance is auto-levelled over the mapped pixels (1st to 99th percentile -> 0..1) and the unmapped pixels are set to the mean luminance; (3) the palette turns luminance into colour; for the colour maps the unmapped pixels
// take the mean colour of the mapped ones; the edge is feathered over FEATHER px into the mapped side; (4) JPEG at the highest quality that keeps the file at most MAX_BYTES. Maps with no void and no palette are copied (JPL) or
// resized the way they were first built (sips). Needs macOS sips for the large Cassini files and the Titan tif, and Playwright's Chromium (already installed for the gates) for the pixels. No invented detail: a void gets one flat tone.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const HOME = process.env.HOME, SRC = opt('--src', `${HOME}/Desktop/Projects/moon-imagery-src`), OUT = opt('--out', 'public/textures/moons'), MASKS = opt('--masks', null), ONLY = opt('--only', null)?.split(','), REPORT = opt('--report', null)
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR ?? `${HOME}/Desktop/Projects/ui-editor`] }))
// ---- the constants (one place) ----
const QMAX = 0.8 /* JPEG quality ceiling of the maps this script writes: keeps the total under 4 MB */, BLACK = 8, FLAT = 0, FLAT_OF = { callisto: 9, deimos: 2.5 }, LIGHT_OF = { deimos: 165 } /* Deimos: the unimaged sky is a flat light grey (about 176 to 184), and a smooth strip along the bottom */,  MIN_AREA = 0.0005, FEATHER = 6, MAX_BYTES = 400 * 1024
const PALETTE = {
  // Titan: haze orange with the surface faintly visible: out = (214,142,58) x (0.65 + 0.35 L)
  titan: { kind: 'haze', rgb: [214, 142, 58], base: 0.65, gain: 0.35 },
  // gradient maps: dark -> light
  europa: { kind: 'gradient', dark: [150, 105, 85], light: [240, 243, 248] },
  ganymede: { kind: 'gradient', dark: [95, 82, 70], light: [205, 200, 192] },
  callisto: { kind: 'gradient', dark: [48, 42, 38], light: [165, 160, 152] },
  // Uranian moons: L x (1, 1 - 0.02 s, 1 - 0.05 s), s = 0 Miranda, 1 Ariel and Umbriel, 2 Titania and Oberon
  miranda: { kind: 'redden', s: 0 }, ariel: { kind: 'redden', s: 1 }, umbriel: { kind: 'redden', s: 1 }, titania: { kind: 'redden', s: 2 }, oberon: { kind: 'redden', s: 2 },
}
const REDDEN = [0, 0.02, 0.05]
const MIRROR = ['ariel', 'umbriel', 'titania', 'oberon', 'miranda'] // the Uranian maps: the unmapped part is a mirrored copy of the imaged strip (the mirror fill below)
const EDGE_MEDIAN = 25 // columns each side: the edge each column is reflected about is the median of the imaged strip's top edge over 2 x EDGE_MEDIAN + 1 columns (a raw edge gives vertical streaks)
const QMAX_MIRROR = 0.6 // the mirrored maps carry three times the detail of a strip: a lower ceiling keeps the total under 4 MB
const MFEATHER = 4 // px, the real side of the seam between imaged pixels and their mirrored copy
// name: [source file, resize (sips) or null, JPEG quality (sips, when a passthrough needs one)]
const MAPS = {
  mimas: ['color/PIA18437.jpg', 50], enceladus: ['color/PIA18435.jpg', 35], tethys: ['color/PIA18439.jpg', 35], dione: ['color/PIA18434.jpg', 42], rhea: ['color/PIA18438.jpg', 35], iapetus: ['color/PIA18436.jpg', 60],
  titan: ['Titan_ISS_P19658_Mosaic_Global_4km.tif', 70], io: ['jup1vss2.jpg'], europa: ['jup2vss2.jpg'], ganymede: ['jup3vss2.jpg'], callisto: ['jup4vss2.jpg'], phobos: ['mar1kuu2.jpg'], deimos: ['mar2kuu2.jpg'],
  ariel: ['ura1vuu2.jpg'], umbriel: ['ura2vuu2.jpg'], titania: ['ura3vuu2.jpg'], oberon: ['ura4vuu2.jpg'], miranda: ['ura5vuu2.jpg'], triton: ['nep1vuu2.jpg'],
}
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')
const scratch = `${tmpdir()}/moon-maps-build`; mkdirSync(scratch, { recursive: true }); mkdirSync(OUT, { recursive: true }); if (MASKS) mkdirSync(MASKS, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage(); await page.setContent('<canvas id=c></canvas>')
const report = {}
for (const [name, [file, q0]] of Object.entries(MAPS)) {
  if (ONLY && !ONLY.map((x) => x.toLowerCase()).includes(name)) continue
  const src = `${SRC}/${file}`
  // a decodable copy no larger than 2048 x 1024 (sips: the Cassini files are up to 15960 x 7980)
  const small = `${scratch}/${name}.png`
  if (/PIA|Titan/.test(file)) execFileSync('sips', ['-z', '1024', '2048', '-s', 'format', 'png', src, '--out', small], { stdio: 'ignore' }); else execFileSync('sips', ['-s', 'format', 'png', src, '--out', small], { stdio: 'ignore' })
  const png = 'data:image/png;base64,' + readFileSync(small).toString('base64')
  const res = await page.evaluate(async ({ png, pal, c: C }) => {
    const { BLACK, MIN_AREA, FEATHER, MAX_BYTES, REDDEN, QMAX, EDGE_MEDIAN } = C, FLAT = C.FLAT, LIGHT = C.LIGHT
    const im = new Image(); im.src = png; await im.decode()
    const cv = document.getElementById('c'); cv.width = im.width; cv.height = im.height
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0)
    const W = cv.width, H = cv.height, N = W * H, id = g.getImageData(0, 0, W, H), d = id.data
    const Y = new Float32Array(N); let colour = false
    for (let i = 0; i < N; i++) { const r = d[4 * i], gg = d[4 * i + 1], b = d[4 * i + 2]; Y[i] = 0.299 * r + 0.587 * gg + 0.114 * b; if (Math.abs(r - gg) > 6 || Math.abs(gg - b) > 6) colour = true }
    // candidates: near-black, or (only for the maps listed in FLAT_OF) flat: the standard deviation of the luminance over a 7 x 7 window is below FLAT (a smooth blank, with or without noise)
    const cand = new Uint8Array(N), S = new Float64Array((W + 1) * (H + 1)), S2 = new Float64Array((W + 1) * (H + 1))
    for (let y = 0; y < H; y++) { let a = 0, a2 = 0; for (let x = 0; x < W; x++) { const v = Y[y * W + x]; a += v; a2 += v * v; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + a; S2[(y + 1) * (W + 1) + x + 1] = S2[y * (W + 1) + x + 1] + a2 } }
    const R = 3
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, black = d[4 * i] <= BLACK && d[4 * i + 1] <= BLACK && d[4 * i + 2] <= BLACK
      const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1), n = (x1 - x0) * (y1 - y0)
      const sum = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0], sum2 = S2[y1 * (W + 1) + x1] - S2[y0 * (W + 1) + x1] - S2[y1 * (W + 1) + x0] + S2[y0 * (W + 1) + x0]
      cand[i] = black || (FLAT > 0 && Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2)) < FLAT && (!LIGHT || Y[i] >= LIGHT || y > 0.93 * H)) ? 1 : 0
    }
    if (FLAT > 0) { // close the ragged edge of a flat void: dilate then erode by CLOSE px (a box)
      const box = (src, grow) => { const t = new Uint8Array(N), o = new Uint8Array(N), K = 4; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let hit = grow ? 0 : 1; for (let u = -K; u <= K; u++) { const xx = x + u; const v = xx < 0 || xx >= W ? (grow ? 0 : 1) : src[y * W + xx]; if (grow) hit = hit || v; else hit = hit && v } t[y * W + x] = hit ? 1 : 0 }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let hit = grow ? 0 : 1; for (let v2 = -K; v2 <= K; v2++) { const yy = y + v2; const v = yy < 0 || yy >= H ? (grow ? 0 : 1) : t[yy * W + x]; if (grow) hit = hit || v; else hit = hit && v } o[y * W + x] = hit ? 1 : 0 } return o }
      const closed = box(box(cand, true), false); for (let i = 0; i < N; i++) cand[i] = closed[i]
    }
    // connected regions (4-connected) of at least MIN_AREA of the map
    const lab = new Int32Array(N), mask = new Uint8Array(N), stack = new Int32Array(N); let regions = 0
    for (let s = 0; s < N; s++) {
      if (!cand[s] || lab[s]) continue
      let sp = 0, cnt = 0; stack[sp++] = s; lab[s] = 1; const members = []
      while (sp) { const i = stack[--sp]; members.push(i); cnt++; const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && cand[j] && !lab[j]) { lab[j] = 1; stack[sp++] = j } }
      if (cnt >= MIN_AREA * N) { regions++; for (const i of members) mask[i] = 1 }
    }
    // one pixel wider (the rim of a void is a blend)
    const m2 = mask.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!mask[i] && (mask[i - 1] || mask[i + 1] || mask[i - W] || mask[i + W])) m2[i] = 1 }
    let nm = 0; for (let i = 0; i < N; i++) { mask[i] = m2[i]; nm += mask[i] }
    const share = nm / N
    // distance (chamfer, px) from each pixel to a set
    const chamfer = (set) => {
      const D = new Float32Array(N).fill(1e9); for (let i = 0; i < N; i++) if (set[i]) D[i] = 0
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = D[i]; if (x > 0) v = Math.min(v, D[i - 1] + 1); if (y > 0) { v = Math.min(v, D[i - W] + 1); if (x > 0) v = Math.min(v, D[i - W - 1] + 1.4142); if (x < W - 1) v = Math.min(v, D[i - W + 1] + 1.4142) } D[i] = v }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let v = D[i]; if (x < W - 1) v = Math.min(v, D[i + 1] + 1); if (y < H - 1) { v = Math.min(v, D[i + W] + 1); if (x < W - 1) v = Math.min(v, D[i + W + 1] + 1.4142); if (x > 0) v = Math.min(v, D[i + W - 1] + 1.4142) } D[i] = v }
      return D
    }
    const D = chamfer(mask)
    const alpha = (i) => (mask[i] ? 1 : Math.max(0, 1 - D[i] / FEATHER))
    // the mean tone of the mapped pixels
    let mr = 0, mg = 0, mb = 0, my = 0, nmap = 0; for (let i = 0; i < N; i++) if (!mask[i]) { mr += d[4 * i]; mg += d[4 * i + 1]; mb += d[4 * i + 2]; my += Y[i]; nmap++ }
    mr /= nmap; mg /= nmap; mb /= nmap; my /= nmap
    const preview = (() => { const o = document.createElement('canvas'); o.width = W * 2; o.height = H; const x = o.getContext('2d'); x.drawImage(im, 0, 0); const m = x.createImageData(W, H); for (let i = 0; i < N; i++) { const v = mask[i] ? 255 : 0; m.data[4 * i] = v; m.data[4 * i + 1] = v; m.data[4 * i + 2] = v; m.data[4 * i + 3] = 255 } x.putImageData(m, W, 0); return o.toDataURL('image/png') })()
    if (!pal && !share) return { share, colour, regions, copied: true, W, H, mean: [mr, mg, mb], preview }
    let mir = null
    if (pal) {
      // auto-level over the mapped pixels: 1st to 99th percentile -> 0..1
      const vals = []; for (let i = 0; i < N; i += 3) if (!mask[i]) vals.push(Y[i]); vals.sort((a, b) => a - b)
      const lo = vals[Math.floor(vals.length * 0.01)], hi = vals[Math.floor(vals.length * 0.99)], L = new Float32Array(N); let ml = 0
      for (let i = 0; i < N; i++) { L[i] = Math.min(1, Math.max(0, (Y[i] - lo) / (hi - lo))); if (!mask[i]) ml += L[i] }
      ml /= nmap
      if (C.mirror) {
        // Mirror fill (the five Uranian maps): each column is reflected about its own top edge e(x), the first row from which the column stays mapped for 4 rows (a median over +-EDGE_MEDIAN columns): a void pixel above the edge copies the
        // mapped pixel the same distance below it, so the seam is continuous; folded again at the last row (ping-pong) for the polar cap. The seam is smoothed over MFEATHER px (a 3-row mean); what no copy reaches takes the mean tone.
        const H1 = H - 1, E = new Int32Array(W).fill(-1)
        for (let x = 0; x < W; x++) for (let y = 0; y + 4 < H; y++) { let ok = true; for (let k = 0; k < 4 && ok; k++) if (mask[(y + k) * W + x]) ok = false; if (ok) { E[x] = y; break } }
        const E2 = E.slice(); for (let x = 0; x < W; x++) { const v = []; for (let k = -EDGE_MEDIAN; k <= EDGE_MEDIAN; k++) if (E[x + k] !== undefined && E[x + k] >= 0) v.push(E[x + k]); if (v.length) { v.sort((p, q) => p - q); E2[x] = v[v.length >> 1] } }
        const copied = new Uint8Array(N); let ncopy = 0
        const src = new Float32Array(L)
        for (let x = 0; x < W; x++) { const e = E2[x]; if (e < 1) continue; const Lh = H1 - e; if (Lh < 1) continue
          for (let y = 0; y < e; y++) { const i = y * W + x; if (!mask[i]) continue; const dd = e - y, t = dd % (2 * Lh), sy = e + (t <= Lh ? t : 2 * Lh - t), j = sy * W + x; if (!mask[j]) { copied[i] = 1; L[i] = src[j]; ncopy++ } } }
        const seam = new Float32Array(L); for (let x = 0; x < W; x++) { const e = E2[x]; if (e < 1) continue; for (let y = Math.max(1, e - C.MFEATHER); y < Math.min(H1, e + C.MFEATHER); y++) seam[y * W + x] = (L[(y - 1) * W + x] + L[y * W + x] + L[(y + 1) * W + x]) / 3 }
        for (let i = 0; i < N; i++) L[i] = seam[i]
        const rem = new Uint8Array(N); let nrem = 0; for (let i = 0; i < N; i++) if (mask[i] && !copied[i]) { rem[i] = 1; nrem++ }
        const Drem = chamfer(rem)
        for (let i = 0; i < N; i++) { const a = rem[i] ? 1 : Math.max(0, 1 - Drem[i] / FEATHER); if (a > 0) L[i] = L[i] * (1 - a) + ml * a }
        const es = [...E2].filter((v) => v >= 0).sort((p, q) => p - q)
        mir = { row: es[es.length >> 1], rowMin: es[0], rowMax: es[es.length - 1], real: 1 - nm / N, mirrored: ncopy / N, plain: nrem / N }
      }
      for (let i = 0; i < N; i++) {
        const a = mir ? 0 : alpha(i), l = L[i] * (1 - a) + ml * a; let r, gg, b
        if (pal.kind === 'haze') { const k = pal.base + pal.gain * l; [r, gg, b] = pal.rgb.map((c) => c * k) }
        else if (pal.kind === 'gradient') [r, gg, b] = pal.dark.map((c, j) => c + (pal.light[j] - c) * l)
        else [r, gg, b] = [255 * l, 255 * l * (1 - REDDEN[1] * pal.s), 255 * l * (1 - REDDEN[2] * pal.s)]
        d[4 * i] = r; d[4 * i + 1] = gg; d[4 * i + 2] = b
      }
      var levels = [lo, hi, ml]
    } else {
      for (let i = 0; i < N; i++) { const a = alpha(i); if (a > 0) { d[4 * i] = d[4 * i] * (1 - a) + mr * a; d[4 * i + 1] = d[4 * i + 1] * (1 - a) + mg * a; d[4 * i + 2] = d[4 * i + 2] * (1 - a) + mb * a } }
    }
    g.putImageData(id, 0, 0)
    let q = C.QM, url = ''; for (; q > 0.2; q -= 0.01) { url = cv.toDataURL('image/jpeg', q); if ((url.length - 23) * 0.75 <= MAX_BYTES) break }
    // the shipped file's mean colour of the disc-like area is measured in the gate; here the file's mean
    let sr = 0, sg = 0, sb = 0; for (let i = 0; i < N; i++) { sr += d[4 * i]; sg += d[4 * i + 1]; sb += d[4 * i + 2] }
    return { share, colour, regions, W, H, q: +q.toFixed(2), jpeg: url, mirror: mir, mean: [mr, mg, mb], levels: levels ?? null, fileMean: [sr / N, sg / N, sb / N], preview }
  }, { png, pal: PALETTE[name] ?? null, c: { EDGE_MEDIAN, QM: MIRROR.includes(name) ? QMAX_MIRROR : QMAX, mirror: MIRROR.includes(name), MFEATHER, QMAX, BLACK, LIGHT: LIGHT_OF[name] ?? 0, FLAT: FLAT_OF[name] ?? FLAT, MIN_AREA, FEATHER, MAX_BYTES, REDDEN } })
  const dst = `${OUT}/${name}.jpg`
  if (res.copied) {
    // no void and no palette: the file as it was first built
    if (/PIA|Titan/.test(file)) execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(q0), small, '--out', dst], { stdio: 'ignore' }); else copyFileSync(src, dst) // as first built: resized to a PNG, then JPEG
  } else writeFileSync(dst, Buffer.from(res.jpeg.split(',')[1], 'base64'))
  if (MASKS) writeFileSync(`${MASKS}/${name}.png`, Buffer.from(res.preview.split(',')[1], 'base64'))
  if (MASKS && res.mirror) { const ba = await page.evaluate(async ({ a, b }) => { const ia = new Image(), ib = new Image(); ia.src = a; ib.src = b; await ia.decode(); await ib.decode(); const c = document.createElement('canvas'); c.width = ia.width * 2; c.height = ia.height; const g = c.getContext('2d'); g.drawImage(ia, 0, 0); g.drawImage(ib, ia.width, 0, ia.width, ia.height); return c.toDataURL('image/png') }, { a: png, b: res.jpeg }); writeFileSync(`${MASKS}/${name}-before-after.png`, Buffer.from(ba.split(',')[1], 'base64')) }
  report[name] = { unmappedShare: +res.share.toFixed(4), regions: res.regions, colourFile: res.colour, mapped: res.copied ? 'copied or resized as first built' : (PALETTE[name] ? `recoloured (${PALETTE[name].kind})` : 'void filled'), jpegQuality: res.q ?? null, bytes: readFileSync(dst).length, sha256: sha(dst), originalSha256: sha(src), meanMapped: res.mean.map((x) => +x.toFixed(1)), levels: res.levels && res.levels.map((x) => +x.toFixed(3)), mirror: res.mirror && { reflectionRowMedian: res.mirror.row, reflectionRowRange: [res.mirror.rowMin, res.mirror.rowMax], real: +res.mirror.real.toFixed(4), mirrored: +res.mirror.mirrored.toFixed(4), plainTone: +res.mirror.plain.toFixed(4) } }
  console.log(name, JSON.stringify(report[name]))
}
if (REPORT) writeFileSync(REPORT, JSON.stringify(report, null, 1))
await browser.close()
