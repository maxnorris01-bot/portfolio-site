// SatPOV v2 PR 2 harness page (docs/satpov-v2-pr2-rules.md). Served only by `vite dev` from scripts/satpov-v2-gate/solar.mjs; never built.
// Modes (?mode=): measure (default: V1 to V5 on a 640x360 view the harness owns, window.H), mount (the shipped mount at 640x360,
// window.M), fps (V8: the shipped mount full window at native resolution with a 10 s readout).
// The truth here is computed independently: astronomy-engine called directly and a double-precision pinhole projection.
import * as A from 'astronomy-engine'
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
// Iteration 1: the page's own CSS (the first run had the button bar under the canvas, so Reset could not be clicked).
import '/src/satpov2/SatpovV2Page.css'
import { createSolarView, CLEAR, SUN_COLOR } from '/src/satpov2/view.ts'
import { settings, DEFAULTS } from '/src/satpov2/settings.ts'
import { computeWorld, clockFrom } from '/src/satpov2/world.ts'

const q = new URLSearchParams(location.search)
const mode = q.get('mode') || 'measure'
const W = 640, H = 360, VFOV = 60, D2R = Math.PI / 180
const AU_KM = 149597870.7, SUN_R = 695700 / AU_KM
const NAMES = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
const RADIUS = { Uranus: 25559, Neptune: 24764 }
const RINGS = [1, 2, 5, 10, 20, 30, 40]
const BG = [(CLEAR >> 16) & 255, (CLEAR >> 8) & 255, CLEAR & 255]
const SUNC = [(SUN_COLOR >> 16) & 255, (SUN_COLOR >> 8) & 255, SUN_COLOR & 255]

// ---- independent truth ----
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a) => Math.hypot(...a), norm = (a) => mul(a, 1 / len(a))
const ROT = A.Rotation_EQJ_ECL()
const truePos = (name, date) => { const e = A.RotateVector(ROT, A.HelioVector(A.Body[name], date)); return [e.x, e.z, -e.y] }
const dirOf = (az, el) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)]
function proj(pose, p, w = W, h = H) {
  const f = norm(sub(pose.target, pose.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(p, pose.pos), z = dot(d, f)
  if (z <= 0) return null
  const k = h / 2 / Math.tan((VFOV * D2R) / 2)
  return [w / 2 + (dot(d, r) / z) * k, h / 2 - (dot(d, u) / z) * k]
}
const wholeDist = (aspect) => { const v = (VFOV * D2R) / 2, hh = Math.atan(Math.tan(v) * aspect); return 31 / Math.tan(Math.min(v, hh)) }
const orbitPose = (target, dist, azDeg, elDeg) => ({ pos: add(target, mul(dirOf(azDeg * D2R, elDeg * D2R), dist)), target })

// ---- pixels ----
function readAll(gl, w = W, h = H) {
  const buf = new Uint8Array(w * h * 4)
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  return { at: (x, y) => { const o = ((h - 1 - y) * w + x) * 4; return [buf[o], buf[o + 1], buf[o + 2]] }, w, h }
}
const lit = (c) => Math.abs(c[0] - BG[0]) > 8 || Math.abs(c[1] - BG[1]) > 8 || Math.abs(c[2] - BG[2]) > 8
function centroid(px, ref, R = 8) {
  let sw = 0, sx = 0, sy = 0
  for (let y = Math.floor(ref[1]) - R; y <= Math.floor(ref[1]) + R; y++) for (let x = Math.floor(ref[0]) - R; x <= Math.floor(ref[0]) + R; x++) {
    if (x < 0 || y < 0 || x >= px.w || y >= px.h) continue
    const c = px.at(x, y); if (!lit(c)) continue
    const v = Math.max(c[0] - BG[0], c[1] - BG[1], c[2] - BG[2]) / 255; sw += v; sx += v * (x + 0.5); sy += v * (y + 0.5)
  }
  if (sw < 0.2) return null
  const m = { x: sx / sw, y: sy / sw }
  return Math.hypot(m.x - ref[0], m.y - ref[1]) <= 3 ? m : null
}
function diameter(px, ref, color, R = 8) {
  const col = [(color >> 16) & 255, (color >> 8) & 255, color & 255], ch = [0, 1, 2].reduce((a, i) => (col[i] - BG[i] > col[a] - BG[a] ? i : a), 0)
  let s = 0
  for (let y = Math.floor(ref[1]) - R; y <= Math.floor(ref[1]) + R; y++) for (let x = Math.floor(ref[0]) - R; x <= Math.floor(ref[0]) + R; x++) {
    if (x < 0 || y < 0 || x >= px.w || y >= px.h) continue
    s += Math.min(1, Math.max(0, (px.at(x, y)[ch] - BG[ch]) / (col[ch] - BG[ch])))
  }
  return 2 * Math.sqrt(s / Math.PI)
}

// ---- measurement view ----
let measure = null
function setupMeasure() {
  const canvas = document.createElement('canvas'); canvas.id = 'measure'; canvas.style.width = W + 'px'; canvas.style.height = H + 'px'
  document.getElementById('host').append(canvas)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  renderer.setSize(W, H, false)
  measure = { renderer, gl: renderer.getContext() }
}
const time = clockFrom(location.search)
const sabotageWorld = (w) => ({ time: w.time, planets: w.planets.map((p) => ({ ...p, pos: p.pos.map(Math.fround), orbit: p.orbit.map((v) => v.map(Math.fround)) })) })
// Moons A amendment 2 (labelled): the L3b tails come and go with the orbit's on-screen size (a draw call each), which V3's pop count and the marker windows read as pops and contamination; this gate measures markers and ring lines, so the tails are removed from its views (T1 to T5 in tails.mjs cover them).
function viewOf(world) { const v = createSolarView(measure.renderer, world, 1); v.parts?.tails.forEach((t) => { t.update = () => 0 }); v.setSize(W, H, 1); return v }
const only = (v, l) => v.setLayers({ grid: false, orbits: false, markers: false, sun: false, ...l })

/** Markers measurable in a pose: inside by 12 px, 14 px from every other marker, outside the Sun disc + 4 px when asked. */
function measurable(pose, positions, sunDisc = false) {
  const pr = positions.map((p) => proj(pose, p))
  const k = H / 2 / Math.tan((VFOV * D2R) / 2), ds = len(pose.pos), sunPx = ds > SUN_R ? k * Math.tan(Math.asin(SUN_R / ds)) : Infinity, sp = proj(pose, [0, 0, 0])
  return pr.map((p, i) => {
    if (!p || p[0] < 12 || p[1] < 12 || p[0] > W - 12 || p[1] > H - 12) return false
    if (pr.some((o, j) => j !== i && o && Math.hypot(o[0] - p[0], o[1] - p[1]) < 14)) return false
    if (sunDisc && sp && Math.hypot(sp[0] - p[0], sp[1] - p[1]) < sunPx + 4) return false
    return true
  })
}

// ---- V2 cells ----
function cells() {
  const P = (n) => truePos(n, time), U = dirOf(20 * D2R, 35 * D2R)
  const v = P('Venus'), vaz = Math.atan2(v[2], v[0])
  const c7 = mul(dirOf(vaz, 10 * D2R), 0.3)
  return [
    { id: 'P1 whole system', pose: orbitPose([0, 0, 0], wholeDist(W / H), 20, 35) },
    { id: 'P2 Sun 15 AU', pose: orbitPose([0, 0, 0], 15, 20, 35) },
    { id: 'P3 Jupiter 3 AU', pose: orbitPose(P('Jupiter'), 3, 20, 35), want: 'Jupiter' },
    { id: 'P4 Sun 3 AU', pose: orbitPose([0, 0, 0], 3, 20, 35) },
    { id: 'P5 Earth 0.5 AU', pose: orbitPose(P('Earth'), 0.5, 20, 35), want: 'Earth' },
    { id: 'P6 Mars 0.2 AU', pose: orbitPose(P('Mars'), 0.2, 20, 35), want: 'Mars' },
    { id: 'P7 0.3 AU from Sun, at Venus', pose: { pos: c7, target: P('Venus') }, want: 'Venus' },
    { id: 'P8 0.05 AU from Sun, at Mercury', pose: { pos: mul(U, 0.05), target: P('Mercury') }, want: 'Mercury' },
    // Close cells (amendment 2, docs/satpov-v2-pr2-rules-amendment-2.md): 0.5 radii; amendment 1's 1.1 radii reached only 0.62 and 0.88 px under the sabotage.
    ...['Uranus', 'Neptune'].map((n) => ({ id: `C ${n} 0.5 radii`, close: true, pose: { pos: add(P(n), mul(U, (0.5 * RADIUS[n]) / AU_KM)), target: P(n) }, want: n })),
  ]
}
function v2(sabotage) {
  const base = computeWorld(time), world = sabotage ? sabotageWorld(base) : base
  const view = viewOf(world); only(view, { markers: true })
  const truth = NAMES.map((n) => truePos(n, time))
  const out = []
  for (const c of cells()) {
    const ok = measurable(c.pose, truth), rows = []
    for (let i = 0; i < NAMES.length; i++) {
      if (!ok[i]) continue
      const ref = proj(c.pose, truth[i]), cs = []
      for (let f = 0; f < 60; f++) { view.render(c.pose); const m = centroid(readAll(measure.gl), ref); if (m) cs.push(m) }
      rows.push(cs.length ? { name: NAMES[i], found: cs.length, drift: Math.max(...cs.map((m) => Math.hypot(m.x - cs[0].x, m.y - cs[0].y))), err: Math.hypot(cs[0].x - ref[0], cs[0].y - ref[1]) } : { name: NAMES[i], found: 0 })
    }
    const missing = rows.filter((r) => !r.found).map((r) => r.name), measured = rows.filter((r) => r.found === 60)
    const drift = measured.length ? Math.max(...measured.map((r) => r.drift)) : null, err = measured.length ? Math.max(...measured.map((r) => r.err)) : null
    const wantOk = !c.want || rows.some((r) => r.name === c.want && r.found === 60)
    out.push({ id: c.id, close: !!c.close, markers: measured.map((r) => r.name), missing, drift, err, worst: measured.sort((a, b) => b.err - a.err)[0]?.name, pass: wantOk && !missing.length && measured.length > 0 && drift < 0.005 && err <= 1 })
  }
  view.dispose()
  return out
}

// ---- V1 ----
/** B2 V4 amendment: a view has no grid (no gridNormal). */
const gridGone = (v) => typeof v.gridNormal === 'undefined'
function v1() {
  const view = viewOf(computeWorld(time)), view0 = view
  const pos = Object.fromEntries(view.world.planets.map((p) => { const t = truePos(p.name, time); return [p.name, Math.max(...p.pos.map((x, i) => Math.abs(x - t[i])))] }))
  const e0 = A.HelioVector(A.Body.Earth, time), e1 = A.HelioVector(A.Body.Earth, new Date(time.getTime() + 91.3 * 86400000))
  const nEq = cross([e0.x, e0.y, e0.z], [e1.x, e1.y, e1.z]), r = A.RotateVector(ROT, new A.Vector(nEq[0], nEq[1], nEq[2], A.MakeTime(time))), pole = norm([r.x, r.z, -r.y])
  void pole // B2 V4 amendment: the ecliptic grid is removed, so there is no grid normal to compare with the pole; the check is now that the view has none
  view.dispose()
  const worst = Math.max(...Object.values(pos))
  return { worstAU: worst, perPlanet: pos, gridPoleDeg: null, gridRemoved: gridGone(view0), pass: worst <= 1e-9 && gridGone(view0) }
}

// ---- V3 ----
// Amendment 6 (labelled): the baked marker multipliers (inner 1.3) scale a marker's measured diameter spread with them, so the 0.5 px limit is scaled by the largest marker multiplier;
// `sab` is the control: the marker size grows with the zoom, which must fail.
// (a static import: a dynamic one gets a different module instance in the dev server, and the control must change the settings the view reads)
const SETM = { settings, DEFAULTS }
function v3(sab = false) {
  const view = viewOf(computeWorld(time)), truth = NAMES.map((n) => truePos(n, time)), colors = view.world.planets.map((p) => p.color)
  const D0 = wholeDist(W / H), D1 = 0.05, N = 600
  const poseAt = (n) => { const p = n <= N ? n / N : (2 * N - n) / N, s = p * p * (3 - 2 * p); return orbitPose([0, 0, 0], Math.exp(Math.log(D0) + (Math.log(D1) - Math.log(D0)) * s), 20, 35) }
  let lost = 0, maxStepErr = 0, tracked = 0, pops = 0, prevCalls = null, zf = 0, zfFrames = 0
  const prev = new Map(), dia = new Map()
  for (let n = 0; n <= 2 * N; n++) {
    const pose = poseAt(n)
    if (sab && SETM) SETM.settings.markerInner = 1.3 * (1 + 2 * (n <= N ? n / N : (2 * N - n) / N))
    only(view, { markers: true }); view.render(pose)
    const px = readAll(measure.gl), ok = measurable(pose, truth, true)
    const now = new Map()
    for (let i = 0; i < NAMES.length; i++) {
      if (!ok[i]) continue
      tracked++
      const ref = proj(pose, truth[i]), m = centroid(px, ref)
      if (!m) { lost++; continue }
      now.set(i, { m, ref })
      const d = diameter(px, ref, colors[i]); const r = dia.get(i) ?? [Infinity, -Infinity]; dia.set(i, [Math.min(r[0], d), Math.max(r[1], d)])
      const p = prev.get(i)
      if (p) maxStepErr = Math.max(maxStepErr, Math.hypot(m.x - p.m.x - (ref[0] - p.ref[0]), m.y - p.m.y - (ref[1] - p.ref[1])))
    }
    prev.clear(); for (const [k, v] of now) prev.set(k, v)
    view.setLayers({ grid: true, orbits: true, markers: true, sun: true })
    measure.renderer.info.reset(); view.render(pose)
    const calls = measure.renderer.info.render.calls
    if (prevCalls !== null && calls !== prevCalls) pops++
    prevCalls = calls
    if (n % 20 === 0) {
      const k = H / 2 / Math.tan((VFOV * D2R) / 2), ds = len(pose.pos), rpx = k * Math.tan(Math.asin(SUN_R / ds)), c = proj(pose, [0, 0, 0])
      if (rpx >= 6 && c) { zfFrames++; zf += discBleed(readAll(measure.gl), c, rpx - 2) }
    }
  }
  view.dispose()
  if (sab && SETM) SETM.settings.markerInner = SETM.DEFAULTS.markerInner
  const diaSpread = Math.max(0, ...[...dia.values()].map(([a, b]) => b - a)), diaLimit = 0.5 * (SETM ? Math.max(1, SETM.settings.markerInner, SETM.settings.markerOuter) : 1)
  return { frames: 2 * N + 1, trackedMarkerFrames: tracked, lost, maxStepErr, diaSpread, diaLimit, diaRange: Object.fromEntries([...dia].map(([i, r]) => [NAMES[i], r.map((x) => +x.toFixed(2))])), pops, zFightPixels: zf, zFightFramesChecked: zfFrames, pass: lost === 0 && maxStepErr <= 0.5 && diaSpread <= diaLimit && pops === 0 && zf === 0 && tracked > 0 }
}
function discBleed(px, c, r) {
  let n = 0
  for (let y = Math.floor(c[1] - r); y <= Math.ceil(c[1] + r); y++) for (let x = Math.floor(c[0] - r); x <= Math.ceil(c[0] + r); x++) {
    if (x < 0 || y < 0 || x >= px.w || y >= px.h || Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]) > r) continue
    const p = px.at(x, y)
    if (lit(p) && !(Math.abs(p[0] - SUNC[0]) <= 12 && Math.abs(p[1] - SUNC[1]) <= 12 && Math.abs(p[2] - SUNC[2]) <= 12)) n++
  }
  return n
}

// ---- V4 ----
// L3 amendment (docs/satpov-v2-l3-detector-amendment.md): on the flat clear colour any difference is the line (the orbit now fades to 2 to 7 levels).
// `shift` moves every reference point (the control: a line shifted by 3 px must fail).
const litLine = (c) => c[0] !== BG[0] || c[1] !== BG[1] || c[2] !== BG[2]
// shift: [dx, dy] px, or 'normal' (3 px along the line's local normal, from the true path either side of each reference).
function v4(shift = [0, 0]) {
  const base = computeWorld(time), out = []
  const poses = { whole: orbitPose([0, 0, 0], wholeDist(W / H), 20, 35), inner: orbitPose([0, 0, 0], 3, 20, 35) }
  const k = H / 2 / Math.tan((VFOV * D2R) / 2)
  for (const [pname, pose] of Object.entries(poses)) for (const p of base.planets) {
    const view = viewOf({ time, planets: [p] }); only(view, { orbits: true }); view.render(pose)
    const px = readAll(measure.gl), litNear = (ref0, maxD, sh = shift) => {
      const ref = [ref0[0] + sh[0], ref0[1] + sh[1]]
      let best = Infinity
      for (let y = Math.floor(ref[1]) - 3; y <= Math.floor(ref[1]) + 3; y++) for (let x = Math.floor(ref[0]) - 3; x <= Math.floor(ref[0]) + 3; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H || !litLine(px.at(x, y))) continue
        best = Math.min(best, Math.hypot(x + 0.5 - ref[0], y + 0.5 - ref[1]))
      }
      return best <= maxD ? best : best
    }
    const period = A.PlanetOrbitalPeriod(A.Body[p.name]) * 86400000
    const normalAt = (t) => { const a = proj(pose, truePos(p.name, new Date(t.getTime() - period / 720))), b = proj(pose, truePos(p.name, new Date(t.getTime() + period / 720))); if (!a || !b) return [0, 0]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(-(b[1] - a[1]) / l) * 3, ((b[0] - a[0]) / l) * 3] }
    const shiftAt = (t) => (shift === 'normal' ? normalAt(t) : shift)
    const mp = proj(pose, truePos(p.name, time)), through = mp ? litNear(mp, 1, shiftAt(time)) : null
    const ds = len(pose.pos), sunPx = k * Math.tan(Math.asin(SUN_R / ds)), sc = proj(pose, [0, 0, 0])
    let counted = 0, worst = 0, fails = 0
    for (let j = 0; j < 90; j++) {
      const tj = new Date(time.getTime() + ((j + 0.5) / 90) * period), s = proj(pose, truePos(p.name, tj))
      if (!s || s[0] < 2 || s[1] < 2 || s[0] > W - 2 || s[1] > H - 2 || (sc && Math.hypot(s[0] - sc[0], s[1] - sc[1]) < sunPx + 2)) continue
      counted++
      const d = litNear(s, 1, shiftAt(tj)); worst = Math.max(worst, d); if (d > 1) fails++
    }
    view.dispose()
    // Iteration 1: a marker outside this view, or no sample in it, is reported as not measurable here instead of failing (the first run failed
    // Saturn, Uranus and Neptune in the inner view only for that); every line must still be fully measured in at least one of the two views.
    const markerIn = !!mp && mp[0] >= 0 && mp[1] >= 0 && mp[0] <= W && mp[1] <= H
    out.push({ view: pname, planet: p.name, throughPx: markerIn ? through : null, samples: counted, worstPx: worst, fails, measurable: markerIn && counted > 0, pass: (!markerIn || through <= 1) && fails === 0 })
  }
  // depth: camera 0.05 AU from the Sun at elevation 3, everything behind the Sun must stay hidden
  const view = viewOf(base), pose = orbitPose([0, 0, 0], 0.05, 20, 3); view.render(pose)
  const rpx = k * Math.tan(Math.asin(SUN_R / 0.05)), bleed = discBleed(readAll(measure.gl), proj(pose, [0, 0, 0]), rpx - 2)
  view.dispose()
  return { rows: out, depthBleedPixels: bleed, sunDiscPx: rpx, pass: out.every((r) => r.pass) && bleed === 0 && base.planets.every((p) => out.some((r) => r.planet === p.name && r.measurable && r.pass)) }
}

// ---- V5 ----
/** B2 V4 amendment (was: grid stray pixels): with every other layer off the whole-system views must be dark (0 lit pixels), because the grid is gone. `layers` is the control: orbits on must light pixels. */
function v5(layers = {}) {
  const view = viewOf(computeWorld(time)); only(view, layers)
  const out = []
  for (const dist of [wholeDist(W / H), 3]) for (const el of [0, 0.1, 0.5, 10, 35, 80]) {
    const pose = orbitPose([0, 0, 0], dist, 20, el); view.render(pose)
    const px = readAll(measure.gl)
    let litN = 0, stray = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (lit(px.at(x, y))) { litN++; stray++ }
    out.push({ dist: +dist.toFixed(2), el, lit: litN, stray })
  }
  view.dispose()
  return { rows: out, pass: out.every((r) => r.stray === 0) }
}
function stamp(mask, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (L > 4 * W) return
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - 2)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + 2))
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - 2)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + 2))
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5, py = y + 0.5, t = L ? Math.max(0, Math.min(1, ((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / (L * L))) : 0
    if (Math.hypot(px - (a[0] + t * (b[0] - a[0])), py - (a[1] + t * (b[1] - a[1]))) <= 1.5) mask[y * W + x] = 1
  }
}

// ---- modes ----
if (mode === 'measure') {
  setupMeasure()
  window.H = { v1, v2, v3, v4, v5, gridGone, time: time.toISOString() }
} else {
  if (mode === 'fps') document.body.classList.add('fps')
  const host = document.getElementById('host')
  window.__loadNow = Date.now()
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: mode === 'mount' })
  const M = mountSolarView(host, renderer, time, mode === 'fps' ? window.devicePixelRatio || 1 : 1)
  window.M = M
  window.HM = {
    proj: (p) => { const s = M.state; return proj({ pos: add(s.target, mul(dirOf(s.az, s.el), s.dist)), target: s.target }, p, M.size.w, M.size.h) },
    truePos: (n) => truePos(n, time),
    whole: () => ({ target: [0, 0, 0], dist: wholeDist(M.size.w / M.size.h), az: 20 * D2R, el: 35 * D2R }),
    wholeDist: () => wholeDist(M.size.w / M.size.h),
    /** B2 V4 amendment: lit pixels with every layer but the Sun's and orbits' off (no grid, so 0 on a view of nothing but the clear colour). */
    gridLit: () => { M.view.setLayers({ orbits: false, markers: false, sun: false }); M.draw(); const gl = renderer.getContext(), px = readAll(gl, gl.drawingBufferWidth, gl.drawingBufferHeight); let n = 0; for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (lit(px.at(x, y))) n++; M.view.setLayers({ orbits: true, markers: true, sun: true }); M.draw(); return n },
  }
  if (mode === 'fps') {
    const out = document.getElementById('out')
    document.getElementById('run').onclick = () => {
      const start = M.state, dts = []; let t0 = null, last = null
      const step = (now) => {
        if (t0 === null) t0 = now
        if (last !== null) dts.push(now - last)
        last = now
        if (now - t0 >= 10000) {
          const f = dts.map((d) => 1000 / d).sort((a, b) => a - b), med = f[f.length >> 1], p5 = f[Math.floor(f.length * 0.05)]
          const gl = renderer.getContext()
          out.textContent = `10 s | ${f.length} frames | median ${med.toFixed(1)} fps | 5th percentile ${p5.toFixed(1)} fps | canvas ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}, pixel ratio ${window.devicePixelRatio}`
          window.__fps = { median: med, p5, frames: f.length }
          M.setState(start)
          return
        }
        M.setState({ ...M.state, az: M.state.az + 0.2 * D2R }); M.draw(); requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
  }
}
