// SatPOV v2 L3 harness (gate and renders only; never built). Mounts the shipped mountSolarView (textures on) in a w x h box (?w=&h=, ?nav=1 for the chip bar)
// and offers pixel reads of the WebGL canvas, projection of world points, and the focus and terminator views.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom, computeFocusWorld } from '/src/satpov2/world.ts'
import { project, poseOf, wholeSystem } from '/src/satpov2/camera.ts'
import '/src/satpov2/SatpovV2Page.css'
let SET = null
const SETTINGS_PATH = '/src/satpov2/settings.ts' // a variable, so builds from before the settings object (the gate's controls) still load
try { SET = await import(/* @vite-ignore */ SETTINGS_PATH) } catch { /* builds before the settings object */ }

const q = new URLSearchParams(location.search), time = clockFrom(location.search)
const W = +q.get('w') || 1280, H = +q.get('h') || 800
const host = document.getElementById('host'); host.style.width = W + 'px'; host.style.height = H + 'px'
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
window.__T = 0 // the flight clock, stepped by the gate when ?clock=1
const DPR = +q.get('dpr') || 1 // amendment 3: the brightness gate renders at device pixel ratio 2; every other gate keeps 1
const M = mountSolarView(host, renderer, time, DPR, { topNav: q.get('nav') === '1', textures: q.get('tex') !== '0', earthHandoff: q.get('eh') !== '0', ...(q.get('clock') ? { now: () => window.__T } : {}) })
const world = computeFocusWorld(time)
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
let img = null
const lum = (i) => 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]
// The site's .btn display rule (src/index.css, not loaded here) beats the hidden attribute; the harness carries it so a hidden button is judged as the page renders it.
document.head.append(Object.assign(document.createElement('style'), { textContent: '.btn{display:inline-flex}' }))
// L2: ?sky=0 keeps the star backdrop off (the gates whose detectors compare pixels against the clear colour)
if (q.get('sky') === '0') Object.defineProperty(M.view.layers, 'sky', { get: () => null, set: () => {} })
window.L3 = {
  M, W, H, world, dpr: DPR,
  /** L2: hide (false) or restore (true) the star backdrop; the part-isolating shots hide it. */
  sky(on) { const l = M.view.layers; if (!on && l.sky) { window.__skyKept = l.sky; l.sky = null } else if (on && window.__skyKept) { l.sky = window.__skyKept; window.__skyKept = null } },
  /** One device pixel of the snapped canvas (device coordinates). */
  devRgb(x, y) { const i = (Math.max(0, Math.min(img.height - 1, Math.round(y))) * img.width + Math.max(0, Math.min(img.width - 1, Math.round(x)))) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]] },
  planets: world.planets.map((p) => ({ name: p.name, pos: p.pos, color: p.color, orbit: p.orbit })),
  whole() { M.setState(wholeSystem(W / H)); M.draw() },
  state(s) { M.setState(s); M.draw() },
  whole0: () => wholeSystem(W / H),
  /** Projection with the current pose (a focus, a flight or the solar view). */
  projF(pos) { return project(M.pose(), pos, W, H, M.view.fov) },
  sats: world.satellites,
  async showMoons(body) { const r = await this.landed(body); document.querySelector('.sp2-moons').click(); for (let i = 0; i < 100 && M.flying; i++) await new Promise((q) => setTimeout(q, 50)); await new Promise((q) => setTimeout(q, 300)); return { ...r, dist: M.focus?.dist } }, // M8: landed, then Show moons
  async landed(body) { M.focusOn(body); for (let i = 0; i < 400 && (M.flying || !M.focus); i++) await new Promise((r) => setTimeout(r, 50)); await new Promise((r) => setTimeout(r, 800)); return { dist: M.focus?.dist, body: M.focus?.body } },
  proj(pos) { return project(poseOf(M.state), pos, W, H, M.view.fov) },
  /** Copy the canvas (the WebGL drawing buffer) into memory for pixel reads. */
  snap() { const c = document.querySelector('.sp2-canvas'), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const g = t.getContext('2d'); g.drawImage(c, 0, 0); img = g.getImageData(0, 0, t.width, t.height); return [t.width, t.height] },
  rgb(x, y) { const i = (Math.round(y) * img.width + Math.round(x)) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]] },
  /** The brightest luminance (0 to 255) in a (2r+1) square around (x, y). */
  peak(x, y, r = 2) { let m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue; m = Math.max(m, lum((Y * img.width + X) * 4)) } return m },
  /** The core's area in px (pixels above 55 % of the peak, weighted), phase-robust: diameter = 2 sqrt(area / pi). */
  coreArea(x, y, r = 12) { const P = this.peak(x, y, r); let A = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j, v = lum((Y * img.width + X) * 4); A += Math.max(0, Math.min(1, (v - 0.55 * P) / (0.45 * P))) } return { A, P } },
  /** Luminance along a horizontal line y from x0 to x1. */
  row(y, x0, x1) { const out = []; for (let x = x0; x <= x1; x++) out.push(lum((Math.round(y) * img.width + x) * 4)); return out },
  /** Focus on a body at once at `dist` radii, looking from `deg` degrees round (about the ecliptic pole) from the Sun's direction (0 = the lit face, 90 = the terminator a vertical line). */
  async focusView(body, deg, dist, wait = 0, el = null) {
    M.focusAt(body, dist)
    const pos = world.planets.find((p) => p.name === body).pos, s = norm(pos.map((v) => -v)), a = (deg * Math.PI) / 180
    const d = norm([s[0] * Math.cos(a) - s[2] * Math.sin(a), s[1], s[0] * Math.sin(a) + s[2] * Math.cos(a)])
    M.focus.az = Math.atan2(d[2], d[0]); M.focus.el = el ?? Math.asin(d[1]) // `el`: a tilted view (the orbits seen edge-on overlap)
    M.draw(); if (wait) { await new Promise((r) => setTimeout(r, wait)); M.draw() }
  },
  hover(x, y) { const c = document.querySelector('.sp2-canvas'), r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, pointerType: 'mouse', bubbles: true })) },
  labels() { return [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden).map((e) => { const b = e.getBoundingClientRect(), h = host.getBoundingClientRect(); return { name: e.textContent, r: [b.left - h.left, b.top - h.top, b.right - h.left, b.bottom - h.top] } }) },
  ready: true,
}

// ---- Moons A amendment 2 (L3b tails): measurement helpers for tails.mjs (gate only) ----
{
  const L = window.L3, sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  const BG = 7, lumAt = (x, y) => { const c = L.rgb(x, y); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] - BG }
  // Step ratios are read in linear light (the canvas holds sRGB): alpha is linear in it.
  const linAt = (x, y) => { const c = L.rgb(x, y), g = (v) => (v / 255) ** 2.2; return 1000 * (0.2126 * g(c[0]) + 0.7152 * g(c[1]) + 0.0722 * g(c[2]) - (0.2126 * g(5) + 0.7152 * g(7) + 0.0722 * g(13))) }
  const peakLin = (x, y) => { let m = -99; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) m = Math.max(m, linAt(Math.round(x) + i, Math.round(y) + j)); return m }
  const sum3 = (x, y) => { if (!onScreen(x, y)) return 0; let m = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) m += Math.max(0, lumAt(Math.round(x) + i, Math.round(y) + j)); return m } // a 1 px line's flux: the same at any sub-pixel offset
  const onScreen = (x, y) => x >= 2 && y >= 2 && x <= L.W - 3 && y <= L.H - 3
  const peak3 = (x, y) => { if (!onScreen(x, y)) return 0; let m = -99; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) m = Math.max(m, lumAt(Math.round(x) + i, Math.round(y) + j)); return m }
  /** The projected orbit's on-screen radius: half its longest width over all directions (the semi-major axis; independent of the app's own code). */
  const semiMinor = (abs) => { const sp = abs.map((p) => L.projF(p)).filter(Boolean); let best = 0; for (let a = 0; a < 180; a++) { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); let lo = 1e9, hi = -1e9; for (const p of sp) { const v = p[0] * c + p[1] * s; lo = Math.min(lo, v); hi = Math.max(hi, v) } best = Math.max(best, (hi - lo) / 2) } return best }
  /** The tail the rules ask for: its on-screen radius, ramp, length and the path (screen px, every 0.5 px) walking back from the body along the true orbit. */
  // Amendment 6: the tail's length is the formula times the tail-length setting and the owner's tail size (Max's baked values).
  const truth = (abs, owner = 'Jupiter') => {
    const R = semiMinor(abs), ramp = sstep(10, 40, R), len = (6 + 0.14 * R) * (SET ? SET.settings.tailLength * SET.tailOf(owner).size : 1), n = abs.length, dense = []
    let prev = L.projF(abs[0]), s = 0
    if (!prev) return { R: 0, ramp: 0, len: 6, dense: [] } // the body is off screen or behind the camera
    dense.push({ x: prev[0], y: prev[1], s: 0 })
    for (let j = 1; j <= n && s < len + 12; j++) { // the path runs 12 px past the formula's length so the stray test allows the app's own radius to differ a little
      const cur = L.projF(abs[(n - j) % n]); if (!cur) break
      const d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]), end = Math.min(len + 12, s + d)
      for (let t = Math.floor(s * 2) / 2 + 0.5; t <= end + 1e-9; t += 0.5) { const u = d ? (t - s) / d : 0; dense.push({ x: prev[0] + (cur[0] - prev[0]) * u, y: prev[1] + (cur[1] - prev[1]) * u, s: t }) }
      s = end; prev = cur
    }
    return { R, ramp, len, dense }
  }
  // B4 (G3, G4) amendment: since B3 (O1) the view writes each orbit ring's opacity on every draw (the fade with the focus), so a shot that sets a ring's opacity to 0 (tails alone, own line alone) was overwritten
  // and the rings leaked into the tail shots (stray pixels, tails measured against a ring). The shot now pins the opacity (writes ignored) for the one draw, and unpins afterwards (the view takes over again).
  const pin = (m, val) => { if (!m.__op) m.__op = Object.getOwnPropertyDescriptor(m, 'opacity'); m.uniforms.uOpacity.value = val; Object.defineProperty(m, 'opacity', { configurable: true, get: () => val, set: () => {} }) }
  const unpin = (m) => { if (m.__op) { Object.defineProperty(m, 'opacity', m.__op); m.__op = null; m.uniforms.uOpacity.value = 1 } }
  /** Shoot the tails alone (rings off) or the rings alone; markers, Sun, grid and globes hidden. */
  const shoot = (what) => {
    const v = L.M.view, P = v.parts
    v.setLayers({ grid: false, markers: false, sun: false, bodies: false, orbits: true })
    const ring = what === 'rings' || what === 'both' ? 1 : 0, tail = what === 'tails' || what === 'both' ? 1 : 0
    P.orbits.forEach((o) => pin(o.obj.material, ring)); P.tails.forEach((t) => { t.obj.material.opacity = tail })
    v.bodies?.sats.forEach((s) => { s.line.obj.material.opacity = ring; s.tail.obj.material.opacity = tail })
    for (const p of L.planets) { const ol = v.bodies?.ownLine?.(p.name), ot = v.bodies?.ownTail?.(p.name); if (ol) ol.obj.material.opacity = ring; if (ot) ot.mat.opacity = tail }
    const keep = v.setDimOthers; v.setDimOthers = () => {} // the mount re-applies the dimming on every draw; the shot sets its own opacities
    L.sky(false); L.M.draw(); L.snap(); v.setDimOthers = keep; L.sky(true); P.orbits.forEach((o) => unpin(o.obj.material))
  }
  /** Markers alone (rings, tails, Sun, grid, globes hidden). */
  const shootMarkers = () => { const v = L.M.view; v.setLayers({ grid: false, markers: true, sun: false, bodies: false, orbits: false }); L.sky(false); L.M.draw(); L.snap(); L.sky(true); v.setLayers({ orbits: true }) }
  /** Only the focused planet's own orbit line (as the Show moons dimming leaves it): every other part at 0, the real dimming applied. */
  const shootOwn = () => {
    const v = L.M.view, P = v.parts, keep = v.setDimOthers
    v.setLayers({ grid: false, markers: false, sun: false, bodies: false, orbits: true })
    v.setDimOthers = (h) => { keep(h); P.orbits.forEach((o) => pin(o.obj.material, 0)); P.tails.forEach((t) => { t.obj.material.opacity = 0 }); v.bodies?.sats.forEach((s) => { s.line.obj.material.opacity = 0; s.tail.obj.material.opacity = 0 }) }
    L.sky(false); L.M.draw(); L.snap(); v.setDimOthers = keep; L.sky(true); P.orbits.forEach((o) => unpin(o.obj.material))
  }
  const measure = (tr, shift = [0, 0]) => {
    const lit = (p) => peak3(p.x + shift[0], p.y + shift[1]) >= 2
    // Amendment 6: a tail longer than what is left of the view (Neptune's, 167 px, runs off the bottom edge) is judged on its on-screen part.
    let onMax = 0; for (const p of tr.dense) { if (!onScreen(p.x, p.y)) break; onMax = p.s }
    // Amendment 5: the tail fades continuously, so its last stretch is under the visibility floor (luminance 2); coverage is judged up to 1 px short of where the fade reaches it.
    const h0 = (tr.dense.find((p) => p.s >= 1.5) ?? tr.dense[0]), headLum = h0 ? peak3(h0.x + shift[0], h0.y + shift[1]) : 0, vis = Math.min(tr.len * (1 - Math.pow(Math.min(1, 2 / Math.max(2.01, headLum)), 0.625)), onMax) - 1
    let last = 0, miss = 0, cover = 0, tot = 0
    for (const p of tr.dense) { if (p.s > Math.min(tr.len, vis) + 1e-9) break; tot++; if (lit(p)) { cover++; last = p.s; miss = 0 } else if (++miss > 6 && p.s > last + 3) { /* a gap */ } }
    const at = (f) => { let b = tr.dense[0]; for (const p of tr.dense) if (Math.abs(p.s - f * tr.len) < Math.abs(b.s - f * tr.len)) b = p; return sum3(b.x + shift[0], b.y + shift[1]) }
    const hp = tr.dense.find((p) => p.s >= 1.5) ?? tr.dense[0]
    return { onMax, clipped: onMax < tr.len, head: hp ? peak3(hp.x + shift[0], hp.y + shift[1]) : 0, R: tr.R, ramp: tr.ramp, len: tr.len, cover: tot ? cover / tot : 0, end: last, v: [at(1 / 6), at(0.5), at(5 / 6)] }
  }
  /** Lit pixels (above 3) farther than 1.6 px from every expected path: strays. Returns the count and the lit pixels' owners. */
  // Amendment 4: the tail is a 5 device px strip (2.5 px each side at pixel ratio 1), so the mask is that much wider; `shift` moves the expected path (the control).
  const strays = (trs, extra = 0, shift = [0, 0]) => {
    const W2 = L.W, H2 = L.H, mask = new Uint8Array(W2 * H2)
    for (const tr of trs) for (const p of tr.dense) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i, j) <= 1.7 + extra) { const x = Math.round(p.x + shift[0]) + i, y = Math.round(p.y + shift[1]) + j; if (x >= 0 && y >= 0 && x < W2 && y < H2) mask[y * W2 + x] = 1 }
    let n = 0; const ex = []
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (!mask[y * W2 + x] && lumAt(x, y) >= 3) { n++; if (ex.length < 4) ex.push([x, y]) }
    return { n, ex }
  }
  const rectDist = (x, y, r) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3]))
  window.TG = { sstep, truth, shoot, shootMarkers, shootOwn, measure, strays, peak3, sum3, lumAt, rectDist, semiMinor,
    planetTruth: () => L.planets.map((p) => ({ name: p.name, ...truth(p.orbit, p.name) })),
    moonTruth: (host) => { const h = L.planets.find((p) => p.name === host).pos; return L.sats.filter((s) => s.host === host).map((s) => ({ name: s.name, ...truth(s.track.map((o) => [h[0] + o[0], h[1] + o[1], h[2] + o[2]])) })) },
  }
}

// ---- Amendment 6: the planet's tail while the camera flies in and out (F-T gates) ----
window.FT = {
  /** The tail's level now (fade times ramp; 1 when the older build has no level), from whichever object draws it. */
  level(name) {
    const v = L3.M.view, i = L3.planets.findIndex((p) => p.name === name), t = v.parts.tails[i], own = v.frames?.planet === name ? v.bodies?.ownTail?.(name) : null // a planet's own tail is drawn only while its pass is active; the object keeps its last values after that
    const solar = t.obj.visible ? (t.level ?? 1) : 0, mine = own && own.obj.visible ? own.level : 0
    return Math.max(solar, mine)
  },
  /** The planet's disc diameter on screen (px), independently of the app. */
  disc(name) {
    const p = L3.world.planets.find((q) => q.name === name), pose = L3.M.pose(), d = Math.hypot(p.pos[0] - pose.pos[0], p.pos[1] - pose.pos[1], p.pos[2] - pose.pos[2]), r = p.radiusKm / 149597870.7
    return 2 * Math.tan(Math.asin(Math.min(1, r / Math.max(d, r)))) * (L3.H / 2 / Math.tan((L3.M.view.fov * Math.PI) / 360))
  },
  /** Step the flight clock frame by frame until it ends; one sample per frame. */
  async fly(kind, name) {
    const out = []
    if (kind === 'in') L3.M.focusOn(name); else L3.M.back()
    for (let i = 0; i < 600; i++) { window.__T += 1000 / 60; L3.M.draw(); out.push({ level: this.level(name), disc: this.disc(name) }); if (!L3.M.flying && i > 5) break }
    L3.M.draw(); out.push({ level: this.level(name), disc: this.disc(name) })
    return out
  },
}
