// SatPOV v2 A2 harness (not shipped; served only by `vite dev` from scripts/satpov-v2-gate/earthlook.mjs). Mounts the shipped mountSolarView exactly as the page does (top navigation, Earth
// hand-off, craft layer) at ?w x ?h CSS px, pixel ratio ?dpr, with an injected clock (window.__T, ms) that also drives the cross-fade. window.EL steps frames, reads each layer's pixels
// (casts to the engine's private renderer are HERE, not in shipped code) and decodes composited screenshots for the gate.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom, AU_KM } from '/src/satpov2/world.ts'
import { loadObjects } from '/src/globe/data.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), host = document.getElementById('host'), dpr = +(q.get('dpr') ?? 1), W = +(q.get('w') ?? 1280), H = +(q.get('h') ?? 720)
host.style.width = `${W}px`; host.style.height = `${H}px`
window.__T = 0
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
const M = mountSolarView(host, renderer, clockFrom(location.search), dpr, { now: () => window.__T, topNav: true })
window.M = M
const raf = () => new Promise((r) => requestAnimationFrame(r))
const lumOf = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]

// ---- engine hook: the pixels right after each engine render ----
let hooked = null, arm = null
function hook() {
  const e = M.earth?.engine
  if (!e || hooked === e) return
  hooked = e
  const r = e.renderer, orig = r.render.bind(r)
  r.render = (scene, cam) => { orig(scene, cam); window.__engineFrames = (window.__engineFrames || 0) + 1; if (arm) { const f = arm; arm = null; f(r.getContext()) } }
}
const nextEngine = (fn) => new Promise((res) => { arm = (gl) => res(fn(gl)) })
function readGL(gl) { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); return { buf, w, h } }

// ---- disc fit (Kasa) on the largest connected component of a mask (top-down rows) ----
function kasa(xs, ys) {
  const n = xs.length; if (n < 10) return null
  let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0
  for (let i = 0; i < n; i++) { const x = xs[i], y = ys[i], z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z }
  const A = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]
  for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k] } }
  const a = A[0][3] / A[0][0], b = A[1][3] / A[1][1], cc = A[2][3] / A[2][2], cx = a / 2, cy = b / 2
  return { cx, cy, r: Math.sqrt(cc + cx * cx + cy * cy) }
}
function disc(mask, w, h) {
  const lab = new Int32Array(w * h); let best = 0, bestN = 0, id = 0; const st = []
  for (let s0 = 0; s0 < w * h; s0++) {
    if (lab[s0] || !mask[s0]) continue
    id++; let n = 0; st.push(s0); lab[s0] = id
    while (st.length) { const p = st.pop(); n++; const x = p % w, y = (p - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (mask[k] && !lab[k]) { lab[k] = id; st.push(k) } } }
    if (n > bestN) { bestN = n; best = id }
  }
  if (bestN < 50) return null
  const bx = [], by = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (lab[k] !== best) continue; if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || lab[k - 1] !== best || lab[k + 1] !== best || lab[k - w] !== best || lab[k + w] !== best) { bx.push(x + 0.5); by.push(y + 0.5) } }
  let keep = bx.map((_, i) => i), fit = null
  for (let it = 0; it < 6; it++) { fit = kasa(keep.map((i) => bx[i]), keep.map((i) => by[i])); if (!fit || it === 5) break; const nx = keep.filter((i) => Math.abs(Math.hypot(bx[i] - fit.cx, by[i] - fit.cy) - fit.r) <= 1.5); if (nx.length === keep.length || nx.length < 10) break; keep = nx }
  return fit && { cx: fit.cx, cy: fit.cy, d: 2 * fit.r }
}

const zoomIn = () => { if (!M.flying && !M.earth.shown && M.focus?.body === 'Earth' && M.focus.dist > 30) M.focusAt('Earth', M.focus.dist * (M.focus.dist < 80 ? 0.997 : 0.96)) } // slow near the hand-off, like a wheel scroll, so the 30 frames before it are a quiet baseline
const earthRel = () => { const p = M.pose(), E = M.view.world.planets.find((x) => x.name === 'Earth').pos; return Math.hypot(...p.pos.map((x, i) => x - E[i])) * AU_KM / 6378.137 }

/** Pixels of the engine canvas (premultiplied RGBA as drawn, rows bottom-up) right after its next render: the Earth disc by alpha, the dots, the background alpha. */
const engineLayer = (ad) => nextEngine((gl) => {
  const { buf, w, h } = readGL(gl), N = w * h, mask = new Uint8Array(N); let bgA = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4; mask[y * w + x] = buf[o + 3] > 200 ? 1 : 0 }
  const d = ad || disc(mask, w, h); const alphas = []; let maxDotA = 0, bgMax = 0, lumSum = 0, lumN = 0
  if (d) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = ((h - 1 - y) * w + x) * 4, a = buf[o + 3], r = Math.hypot(x + 0.5 - d.cx, y + 0.5 - d.cy)
    if (r > d.d / 2 + 4) { if (a > 15) alphas.push(a); if (a > bgMax) bgMax = a }
    else if (r < d.d / 2 - 6) { lumSum += lumOf(buf, o); lumN++ }
  }
  alphas.sort((x, y) => x - y); maxDotA = alphas.length ? alphas[Math.floor(alphas.length * 0.5)] : 0 // a typical dot's alpha (the median of the dot pixels: single dots, not the pile-ups)
  return { w, h, disc: d, maxAlphaOutside: maxDotA, strongest: bgMax, discLum: lumN ? lumSum / lumN : 0 }
})
/** v2's own Earth disc, drawn once more without the sky (the fit needs the plain background), then the sky is restored and v2 redrawn. */
function v2Layer() {
  const sk = M.view.layers.sky, oldClear = renderer.getClearColor(new THREE.Color()).clone(), oldA = renderer.getClearAlpha()
  if (sk) M.view.layers.sky = null
  renderer.setClearColor(0xff00ff, 1); redrawUnder() // a clear colour no body can have: the night side counts as Earth too
  const { buf, w, h } = readGL(renderer.getContext()), N = w * h, mask = new Uint8Array(N), bg = [255, 0, 255]
  const cr = 255, cg = 0, cb = 255
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4; mask[y * w + x] = Math.abs(buf[o] - cr) + Math.abs(buf[o + 1] - cg) + Math.abs(buf[o + 2] - cb) > 40 ? 1 : 0 }
  const d = disc(mask, w, h)
  renderer.setClearColor(oldClear, oldA); if (sk) M.view.layers.sky = sk; redrawUnder()
  return d && { ...d, bg }
}
function redrawUnder() {
  const p = M.earth.pose()
  if (!p) return M.draw()
  const E = M.view.world.planets.find((x) => x.name === 'Earth'), c = E.pos, r = E.radiusKm / AU_KM
  M.view.setFov(40)
  M.view.render({ pos: [c[0] + p.rel[0] * r, c[1] + p.rel[1] * r, c[2] + p.rel[2] * r], target: c, up: p.up })
}

window.EL = {
  M, W, H, dpr, hook, raf,
  async premount(timeoutMs = 25000) {
    M.earth.ensure(() => loadObjects('current'))
    const t0 = performance.now()
    while (!(M.earth.engine && M.earth.ready() && M.earth.log.some((l) => l.kind === 'catalog'))) { if (performance.now() - t0 > timeoutMs) return false; await raf() }
    hook(); for (let i = 0; i < 5; i++) await raf()
    const t1 = performance.now(); while (!M.view.layers.sky && performance.now() - t1 < 20000) await raf() // the star backdrop is a lazy chunk: both builds must start with it
    return !!M.view.layers.sky
  },
  start() { M.focusOn('Earth') },
  async settle() { for (let k = 0; k < 600; k++) { const st = await this.tick(); if (!st.flying) return st } return this.state() },
  /** One frame of the flight / hand-in: the clock moves by ms, v2 draws. */
  step(ms = 1000 / 60) { window.__T += ms; hook(); zoomIn(); M.draw(); return this.state() },
  async tick(ms = 1000 / 60) { window.__T += ms; hook(); M.draw(); await raf(); await raf(); return this.state() },
  state() {
    const e = M.earth.engine, cv = e?.renderer.domElement
    return { shown: M.earth.shown, flying: M.flying, dE: earthRel(), opacity: cv ? (cv.style.opacity === '' ? 1 : +cv.style.opacity) : null, boxVis: M.earth.box.style.visibility, v2Vis: renderer.domElement.style.visibility, leaving: M.earth.leaving, T: window.__T,
      contexts: window.__ctx ? { ...window.__ctx } : null, toggle: (() => { const b = host.querySelector('.sp2-lowtoggle'); return b && { hidden: b.hidden, state: b.dataset.state, label: b.getAttribute('aria-label'), text: b.textContent, role: b.getAttribute('role') } })(), vis: (() => { const b = host.querySelector('.sp2-vistoggle'); return b && { hidden: b.hidden, state: b.dataset.state, label: b.getAttribute('aria-label') } })() }
  },
  engineLayer, v2Layer,
  /** A6: the strongest alpha (0 to 1) of the engine canvas within 1 px of each listed screen position (CSS px), read right after the engine's next render. */
  alphaAt(list) { return nextEngine((gl) => { const { buf, w, h } = readGL(gl), k = w / W; return list.map((s) => { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = Math.round(s.x * k) + dx, y = Math.round(s.y * k) + dy; if (x >= 0 && y >= 0 && x < w && y < h) m = Math.max(m, buf[((h - 1 - y) * w + x) * 4 + 3]) } return m / 255 }) }) },
  /** The dots' material as the engine holds it now (harness read of private fields): opacity, point size, the page's level. */
  dotMat() { const e = M.earth.engine; return { opacity: e.pointsMaterial.opacity, size: e.pointsMaterial.size, level: e.look.level ?? 0, inspected: e.debugState().inspected, mode: e.getViewMode() } },
  /** The engine's camera, set at `d` Earth radii along (0, 0.28, 0.96) (the engine's default look), for the dot and toggle measurements. */
  camAt(d) { const e = M.earth.engine, v = [0, 0.28 * d, 0.96 * d]; e.setCameraPose(v, [0, 1, 0], [0, 0, 0]) },
  setDots(on) { const e = M.earth.engine, n = e.positions.length / 3, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = on ? 1 : 0 } e.setColors(c) },
  /** Truth for the toggle: each satellite's screen position (CSS px of the engine canvas), altitude from its own TLE at the engine's time, and whether it is on the near side of Earth. */
  sats() {
    const e = M.earth.engine, pos = e.positions, cam = e.camera, v = new THREE.Vector3(), out = []; cam.updateMatrixWorld()
    const eye = cam.position
    for (let i = 0; i < pos.length / 3; i++) {
      v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); const alt = (v.length() - 1) * 6378.137
      const p = v.clone().project(cam), toCam = v.distanceTo(eye)
      // hidden behind the Earth: the ray from the camera to the satellite crosses the unit sphere
      const dir = v.clone().sub(eye).normalize(), b = eye.dot(dir), c = eye.lengthSq() - 1, disc2 = b * b - c, tHit = disc2 >= 0 ? -b - Math.sqrt(disc2) : Infinity
      const occluded = tHit > 0 && tHit < toCam
      out.push({ i, alt, x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, inView: p.z < 1 && Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97, occluded, alpha: e.rgba[i * 4 + 3] })
    }
    return out
  },
  /** Decode a PNG (base64) and measure it: mean luminance outside the Earth disc and its margin (stars included), the mean absolute difference from the previous decoded frame, and the pixels. */
  async decode(b64, reg, keepAs) {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0)
    const px = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, L = new Float32Array(n)
    let bgS = 0, bgN = 0
    for (let i = 0; i < n; i++) { L[i] = lumOf(px, i * 4); if (reg) { const x = i % c.width, y = Math.floor(i / c.width); if (x >= reg.x0 && x < reg.x1 && y >= reg.y0 && y < reg.y1 && L[i] < 60) { bgS += L[i]; bgN++ } } }
    const prev = window.__prev; let diff = null
    let rdiff = null
    if (prev && prev.length === n) { let s = 0; for (let i = 0; i < n; i++) s += Math.abs(L[i] - prev[i]); diff = s / n; if (reg) { let r = 0, rn = 0; for (let y = reg.y0; y < reg.y1; y++) for (let x = reg.x0; x < reg.x1; x++) { r += Math.abs(L[y * c.width + x] - prev[y * c.width + x]); rn++ } rdiff = r / rn } }
    window.__prev = L; if (keepAs) (window.__kept ||= {})[keepAs] = L
    return { bgLum: bgN ? bgS / bgN : null, diff, rdiff, w: c.width, h: c.height }
  },
  /** For each listed satellite (screen x, y): does a dot show there, i.e. do the frames with and without dots differ within 1 px of it. */
  detect(on, off, list) { const A = window.__kept[on], B = window.__kept[off]; return list.map((s) => { let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = Math.round(s.x) + dx, y = Math.round(s.y) + dy; if (x >= 0 && y >= 0 && x < W && y < H) m = Math.max(m, Math.abs(A[y * W + x] - B[y * W + x])) } return m > 6 }) },
  /** The two decoded frames' mean luminance inside a disc (cx, cy, r). */
  discMean(key, cx, cy, r) { const A = window.__kept[key]; let s = 0, n = 0; for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(W, cx + r); x++) if (Math.hypot(x - cx, y - cy) < r) { s += A[y * W + x]; n++ } return s / n },
  diffKept(a, b) { const A = window.__kept[a], B = window.__kept[b]; let s = 0, big = 0; for (let i = 0; i < A.length; i++) { const dd = Math.abs(A[i] - B[i]); s += dd; if (dd > 12) big++ } return { mean: s / A.length, big, n: A.length } },
  dotPixels(a, b, thr = 10) { const A = window.__kept[a], B = window.__kept[b]; let n = 0; for (let i = 0; i < A.length; i++) if (Math.abs(A[i] - B[i]) > thr) n++; return n },
}
