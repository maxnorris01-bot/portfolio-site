// SatPOV v2 PR 5: builds the shipped planet textures from the agency files (see docs/imagery-credits.md and docs/satpov-v2-pr5-rules.md).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/textures/build.mjs <proc dir> <out dir>
// Input: the `sips` outputs (mars.jpg, mercury.jpg 4096x2048; venus_w.png = 240->60 E and venus_e.png = 60->240 E, 2048x2048 each; the
// four OPAL maps as PNG). Uses headless Chromium's canvas (no image library is installed):
//   - Venus: the two 180-degree halves side by side, left edge 240 E.
//   - Jupiter, Saturn, Uranus, Neptune: no-data pixels (luma < 10) are filled. Runs touching the top or bottom edge (polar caps, Uranus's
//     unobserved south) take the mean colour of the nearest observed latitude ring; runs inside a column (Saturn's ring band) are
//     interpolated between the observed pixels above and below. The filled latitude ranges are printed for the credit lines.
//   - Every texture is encoded as JPEG at the highest quality from 0.90 down that keeps it at most 1.5 MB.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [proc, out] = process.argv.slice(2)
if (!proc || !out) { console.error('usage: build.mjs <proc dir> <out dir>'); process.exit(2) }
mkdirSync(out, { recursive: true })
const require = createRequire(import.meta.url)
const { chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))
const url = (f) => `data:image/${f.endsWith('.png') ? 'png' : f.endsWith('.bmp') ? 'bmp' : 'jpeg'};base64,` + readFileSync(join(proc, f)).toString('base64')
// PR 5b: `--only name[,name]` builds just those textures (the Moon from moon.py's BMP; the stopped bodies keep their PR 5 files)
const onlyArg = process.argv.indexOf('--only'), only = onlyArg > 0 ? process.argv[onlyArg + 1].split(',') : null
const jobs = [
  { name: 'mars', parts: ['mars.jpg'] },
  { name: 'mercury', parts: ['mercury.jpg'] },
  { name: 'venus', parts: ['venus_w.png', 'venus_e.png'], join: true },
  // PR 5b: Jupiter stopped under J3 (jupiter.py's JunoCam composite left 20,984 cap pixels without real data); PR 5's job and file stay
  // PR 5b: Jupiter stopped under J3; PR 5's job and file stay. PR 5g: the JunoCam caps (jupiter.py --pj35 --twilight) are a preview for
  // Max's look, not shipped (E13 and the north-pole twilight band, checkpoint 2); build it with --only jupiter-junocam (writes jupiter-junocam.jpg)
  // PR 5h (Max's decision after checkpoint 2): JunoCam caps, north PJ54/62/65/66/67, south PJ17/PJ21 (jupiter_v3.py with amendment 1), 0 filled
  { name: 'jupiter', parts: ['jupiter_v3.bmp'], fill: true },
  { name: 'jupiter-junocam', parts: ['jupiter_comp.bmp'], fill: true, preview: true },
  // PR 5h: Jupiter's caps from JunoCam, north from the lit PJ41 to PJ72 maps (jupiter_v3.py); a preview until Max's look
  // PR 5b amendment 1: the ring band from OPAL 2024a (saturn.py); the north cap keeps PR 5's fill, as decided
  // PR 5f amendment 1: the north cap from OPAL 2018a anchored to 2026a (saturn_north.py), shipped as a labelled E13 exception; 0 fill
  { name: 'saturn', parts: ['saturn_north.bmp'], fill: true, darkRows: true },
  // PR 5d (amendment 10): Uranus as real Hubble north of 4 N and a flat labelled fill south of it (uranus_fill.py); the Voyager builds are follow-up 5d-2
  // PR 5h (Max's decision after checkpoint 2): south of 4 N from Hubble archive frames 1997 to 2006 (uranus_hst.py, amendments 1 and 2), 100% coverage
  // PR 5h: the shipped Uranus is checkpoint 3's single-band build (uranus_hst.py). The colour build (uranus_color.py -> uranus_color.bmp) met every rule
  // except the blue join (4.95 against the granted 4.90, after JPEG), so it is a preview job (--only uranus-color writes uranus-color.jpg); branch
  // wip/satpov-v2-pr5h-uranus-colour holds it ready to adopt if Max extends the exception.
  { name: 'uranus', parts: ['uranus_hst.bmp'], fill: true },
  { name: 'uranus-color', parts: ['uranus_color.bmp'], fill: true, preview: true },
  // PR 5g: Uranus south from Voyager 2 (uranus_v2.py), a preview until it passes (--only uranus-v2 writes uranus-v2.jpg)
  { name: 'uranus-v2', parts: ['uranus_v2.bmp'], fill: true, preview: true },
  // PR 5d (E6, amendment 7): Neptune's north from 30 N as a labelled estimate (neptune_a7.py writes neptune_est.bmp); no fill left to do
  // PR 5h (K3, Max's decisions 3 and 4): north of 27 N extrapolated from the real 17 to 27 N band (smartfill.py on neptune_est.bmp,
  // --grow-deg 3, writes neptune_sf.bmp), labelled; the 12-cycle OPAL median failed its checks
  { name: 'neptune', parts: ['neptune_sf.bmp'], fill: true },
  // PR 5g: Neptune's north from Voyager 2 (neptune_v2.py), a preview until it passes (--only neptune-v2 writes neptune-v2.jpg)
  { name: 'neptune-v2', parts: ['neptune_v2.bmp'], fill: true, preview: true },
  { name: 'moon', parts: ['moon_area_4096.bmp'] },
  // PR 5g: Venus's UV cloud tops (venus_clouds.py), grey, no fill (uncovered polar pixels stay black and are reported, not filled);
  // a preview, not shipped (99.09% coverage, checkpoint 2)
  { name: 'venus-clouds', parts: ['venus_clouds.bmp'], preview: true },
].filter((j) => (only ? only.includes(j.name) : !j.preview)) // PR 5g: preview jobs only when named
const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
for (const j of jobs) {
  const r = await page.evaluate(async ({ srcs, join: isJoin, fill, darkRows }) => {
    const imgs = await Promise.all(srcs.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); return i }))
    const w = isJoin ? imgs[0].width + imgs[1].width : imgs[0].width, h = imgs[0].height
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d'); g.drawImage(imgs[0], 0, 0); if (isJoin) g.drawImage(imgs[1], imgs[0].width, 0)
    let filled = null
    if (fill) {
      const im = g.getImageData(0, 0, w, h), d = im.data, L = (o) => 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]
      const bad = new Uint8Array(w * h); for (let p = 0; p < w * h; p++) bad[p] = L(p * 4) < 10 ? 1 : 0
      // Iteration 1 (Saturn): the ring-occultation band is noisy dark stripes, not black. Whole rows whose median luma is under 40% of
      // the map's median are no-data too (interpolated below between the nearest good rows).
      let darkRowCount = 0
      if (darkRows) {
        const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] }
        const rowMed = Array.from({ length: h }, (_, y) => med(Array.from({ length: w }, (_, x) => L((y * w + x) * 4))))
        const all = med(rowMed.filter((v) => v >= 10))
        for (let y = 0; y < h; y++) if (rowMed[y] < 0.4 * all) { darkRowCount++; for (let x = 0; x < w; x++) bad[y * w + x] = 1 }
      }
      const ringMean = (y) => { let n = 0, s = [0, 0, 0]; for (let x = 0; x < w; x++) if (!bad[y * w + x]) { const o = (y * w + x) * 4; s[0] += d[o]; s[1] += d[o + 1]; s[2] += d[o + 2]; n++ } return n > w * 0.5 ? s.map((v) => v / n) : null }
      // nearest well-observed ring from each edge (more than half the ring observed)
      let top = 0; while (top < h && !ringMean(top)) top++
      let bot = h - 1; while (bot >= 0 && !ringMean(bot)) bot--
      const mt = ringMean(top), mb = ringMean(bot)
      let nFill = 0, capTop = 0, capBot = 0, inner = 0
      for (let x = 0; x < w; x++) {
        let y = 0
        while (y < h) {
          if (!bad[y * w + x]) { y++; continue }
          let e = y; while (e < h && bad[e * w + x]) e++
          for (let k = y; k < e; k++) {
            const o = (k * w + x) * 4
            let col
            if (y === 0) { col = mt; capTop = Math.max(capTop, e) }
            else if (e === h) { col = mb; capBot = Math.max(capBot, h - y) }
            else { const t = (k - y + 1) / (e - y + 1), a = ((y - 1) * w + x) * 4, b = (e * w + x) * 4; col = [0, 1, 2].map((i) => d[a + i] * (1 - t) + d[b + i] * t); inner++ }
            d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; nFill++
          }
          y = e
        }
      }
      g.putImageData(im, 0, 0)
      const deg = (rows) => +((rows / h) * 180).toFixed(1)
      filled = { darkRows: darkRowCount, pctFilled: +((nFill / (w * h)) * 100).toFixed(1), northCapDeg: deg(capTop), southCapDeg: deg(capBot), innerPixels: inner }
    }
    let q = 0.9, data
    for (; q >= 0.4; q -= 0.05) { data = c.toDataURL('image/jpeg', q); if ((data.length - 23) * 0.75 <= 1.5e6) break }
    return { w, h, q: +q.toFixed(2), data, filled }
  }, { srcs: j.parts.map(url), join: !!j.join, fill: !!j.fill, darkRows: !!j.darkRows })
  const buf = Buffer.from(r.data.split(',')[1], 'base64')
  writeFileSync(join(out, `${j.name}.jpg`), buf)
  console.log(`${j.name}.jpg ${r.w}x${r.h} q${r.q} ${(buf.length / 1e6).toFixed(2)} MB${r.filled ? ` filled ${r.filled.pctFilled}% (dark rows ${r.filled.darkRows}) (north cap ${r.filled.northCapDeg} deg, south cap ${r.filled.southCapDeg} deg, inner ${r.filled.innerPixels} px)` : ''}`)
}
await browser.close()
