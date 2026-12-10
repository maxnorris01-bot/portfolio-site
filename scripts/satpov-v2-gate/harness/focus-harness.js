// SatPOV v2 PR 3 harness page (docs/satpov-v2-pr3-rules.md). Served only by `vite dev` from scripts/satpov-v2-gate/focus.mjs; never built.
// ?mode=measure (default, window.F): F2 to F7 and the controls on a 640x360 view the harness owns. ?mode=mount (window.M): the shipped
// mount with an injected flight clock (window.__T, ms). ?mode=fps: the shipped mount full window at native resolution (F10).
// The truth is computed here independently: astronomy-engine called directly and a double-precision pinhole projection.
import * as A from 'astronomy-engine'
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { createSolarView } from '/src/satpov2/view.ts'
import { computeFocusWorld, clockFrom } from '/src/satpov2/world.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), mode = q.get('mode') || 'measure'
const W = 640, H = 360, VFOV = 60, D2R = Math.PI / 180, AU_KM = 149597870.7
const NAMES = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon']
const RKM = { Mercury: 2439.7, Venus: 6051.8, Earth: 6378.137, Mars: 3396.2, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764, Moon: 1737.4 }
const time = clockFrom(location.search)

// ---- independent truth ----
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a) => Math.hypot(...a), norm = (a) => mul(a, 1 / len(a))
const ROT = A.Rotation_EQJ_ECL(), T = A.MakeTime(time)
const map = (v) => { const e = A.RotateVector(ROT, new A.Vector(v.x, v.y, v.z, T)); return [e.x, e.z, -e.y] }
const helio = (n, d = time) => { const e = A.RotateVector(ROT, A.HelioVector(A.Body[n], d)); return [e.x, e.z, -e.y] }
const truePos = (n) => (n === 'Moon' ? add(helio('Earth'), map(A.GeoMoon(time))) : helio(n))
const rAU = (n) => RKM[n] / AU_KM
const dirOf = (az, el) => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)]
const U = dirOf(20 * D2R, 35 * D2R), MHAT = (() => { const ax = norm(cross([0, 1, 0], U)), a = 20 * D2R; return add(mul(U, Math.cos(a)), mul(cross(ax, U), Math.sin(a))) })()
const wholeDist = (aspect) => { const v = (VFOV * D2R) / 2, hh = Math.atan(Math.tan(v) * aspect); return 31 / Math.tan(Math.min(v, hh)) }
const WHOLE = { pos: mul(U, wholeDist(W / H)), target: [0, 0, 0] }
function proj(pose, p, w = W, h = H) {
  const f = norm(sub(pose.target, pose.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(p, pose.pos), z = dot(d, f)
  if (z <= 0) return null
  const k = h / 2 / Math.tan((VFOV * D2R) / 2)
  return [w / 2 + (dot(d, r) / z) * k, h / 2 - (dot(d, u) / z) * k]
}
const Mpt = (n) => add(truePos(n), mul(MHAT, 1.5 * rAU(n)))

// ---- pixels ----
let gl = null
function read(x0, y0, x1, y1) {
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1))
  const bw = x1 - x0, bh = y1 - y0; if (bw <= 0 || bh <= 0) return null
  const buf = new Uint8Array(bw * bh * 4); gl.readPixels(x0, H - y1, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  return { at: (x, y) => { const o = ((y1 - 1 - y) * bw + (x - x0)) * 4; return [buf[o], buf[o + 1], buf[o + 2]] }, x0, y0, x1, y1 }
}
function centroid(ref, R = 12) {
  if (!ref) return null
  const b = read(ref[0] - R, ref[1] - R, ref[0] + R + 1, ref[1] + R + 1); if (!b) return null
  // L3 amendment (docs/satpov-v2-l3-detector-amendment.md): the marker is a glow point now, so the centroid uses the core only (the probe signal
  // above half the window's maximum); a wide soft glow, or a neighbour's, no longer pulls it. A solid marker (main's build) is all above half, so it reads the same.
  const vs = []; let sv = 0, vmax = 0
  for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) { const c = b.at(x, y), v = Math.max(0, Math.min(c[0], c[2]) - c[1]) / 255; if (v > 0) { vs.push([x, y, v]); sv += v; vmax = Math.max(vmax, v) } }
  let sw = 0, sx = 0, sy = 0
  for (const [x, y, v] of vs) { const w = Math.max(0, v - 0.5 * vmax); sw += w; sx += w * (x + 0.5); sy += w * (y + 0.5) }
  return sv >= 0.2 && sw > 0 ? { x: sx / sw, y: sy / sw } : null
}
const px = (x, y) => { const b = read(x, y, x + 1, y + 1); return b ? b.at(Math.floor(x), Math.floor(y)) : null }
const near = (c, t, tol) => c && c.every((v, i) => Math.abs(v - t[i]) <= tol)
const hexRGB = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0 }

// ---- measuring views ----
let renderer = null
function setup() {
  const canvas = document.createElement('canvas'); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; document.getElementById('host').append(canvas)
  // Iteration 1: no antialiasing on the measuring view, as spike 2 (the first run's F5 line pixels were split over two columns by MSAA).
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); renderer.setSize(W, H, false); gl = renderer.getContext()
}
const sabotage = (w) => ({ ...w, planets: w.planets.map((p) => ({ ...p, pos: p.pos.map(Math.fround), orbit: p.orbit.map((v) => v.map(Math.fround)) })), moon: { ...w.moon, pos: w.moon.pos.map(Math.fround) } })
function viewOf(kind = 'real') {
  const world = kind === 'sabotage' ? sabotage(computeFocusWorld(time)) : computeFocusWorld(time)
  const v = createSolarView(renderer, world, 1, { bodies: true }); v.setSize(W, H, 1)
  // Iteration 1: probes are drawn last, as spike 2's (the first run's planet markers covered them from 3,000 to about 70 radii).
  const attach = v.attach
  v.attach = (...a) => { const h = attach(...a); for (const p of h.copies.values()) p.renderOrder = 10; return h }
  return v
}
const MAGENTA = 0xff00ff, MAGENTA_P = MAGENTA

// ---- the naive build (spike 1's naive.js, ported): one scene in Earth radii from the Sun, positions baked into float32 vertices ----
function naiveView() {
  const ER = 6378.137 / AU_KM, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(VFOV, W / H, 0.01, 1e7)
  const bake = (p) => mul(p, 1 / ER)
  const pts = (list, color, size) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(list.flatMap(bake)), 3))
    const o = new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false })); o.frustumCulled = false; return o
  }
  for (const n of NAMES) { const r = RKM[n] / 6378.137, s = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), new THREE.MeshBasicMaterial({ color: 0x334466 })); s.position.set(...bake(truePos(n))); s.frustumCulled = false; scene.add(s) }
  const probes = new Map()
  return {
    events: [],
    attach(n, color, size, offsetR) { const o = pts([add(truePos(n), mul(offsetR, rAU(n)))], color, size); scene.add(o); const k = Symbol(); probes.set(k, o); return { detach() { scene.remove(o); probes.delete(k) } } },
    render(pose) { renderer.setClearColor(0x05070d, 1); cam.position.set(...bake(pose.pos)); cam.lookAt(...bake(pose.target)); renderer.render(scene, cam) },
    info: () => renderer.info.render.calls,
    dispose() {},
  }
}

// ---- F2 ----
function f2cells(n) {
  const c = truePos(n), r = rAU(n)
  return [
    { id: 'whole', pose: WHOLE },
    { id: '100R', pose: { pos: add(c, mul(U, 100 * r)), target: c } },
    { id: '10R', pose: { pos: add(c, mul(U, 10 * r)), target: c } },
    { id: '1.1R', pose: { pos: add(c, mul(U, 1.1 * r)), target: Mpt(n) } },
  ]
}
function still(view, pose, truth, shift = [0, 0]) { // shift: the control moves the true projection by 3 px
  const cs = []
  for (let f = 0; f < 60; f++) { view.render(pose); const m = centroid(proj(pose, truth)); if (m) cs.push(m) }
  const ref = proj(pose, truth)
  return cs.length === 60 ? { drift: Math.max(...cs.map((m) => Math.hypot(m.x - cs[0].x, m.y - cs[0].y))), err: Math.hypot(cs[0].x - ref[0] - shift[0], cs[0].y - ref[1] - shift[1]) } : { found: cs.length }
}
/** L3 amendment control: the same whole-view cells with the true projection moved 3 px; every row must FAIL. */
function f2shift() {
  const view = viewOf(), rows = []
  for (const n of NAMES) {
    const probe = view.attach(n, MAGENTA, 6, mul(MHAT, 1.5)), r = still(view, WHOLE, Mpt(n), [3, 0])
    rows.push({ body: n, ...r, pass: r.drift !== undefined && r.drift < 0.005 && r.err <= 1 })
    probe.detach()
  }
  view.dispose()
  return rows
}
function f2(kind = 'real', controlOnly = false) {
  const view = viewOf(kind), rows = []
  if (!controlOnly) for (const n of NAMES) {
    const probe = view.attach(n, MAGENTA, 6, mul(MHAT, 1.5))
    for (const c of f2cells(n)) { const r = still(view, c.pose, Mpt(n)); rows.push({ body: n, cell: c.id, ...r, pass: r.drift !== undefined && r.drift < 0.005 && r.err <= 1 }) }
    probe.detach()
  }
  for (const n of ['Uranus', 'Neptune']) {
    const probe = view.attach(n, MAGENTA, 6, [0, 0, 0]), c = truePos(n), pose = { pos: add(c, mul(U, 0.5 * rAU(n))), target: c }
    const r = still(view, pose, c); rows.push({ body: n, cell: 'control 0.5R', control: true, ...r, pass: r.drift !== undefined && r.drift < 0.005 && r.err <= 1 })
    probe.detach()
  }
  view.dispose()
  return rows
}

// ---- F3 (and F8's off-centre Moon flight) ----
function flightPoses(n, N = 600) {
  const c = truePos(n), r = rAU(n), D0 = len(WHOLE.pos), perp = norm(cross(U, [0, 1, 0]))
  const at = (p) => { const s = p * p * (3 - 2 * p), d = Math.exp(Math.log(D0) + (Math.log(1.1 * r) - Math.log(D0)) * s); return { pos: add(c, mul(U, d)), target: add(c, mul(perp, Math.tan(12 * D2R) * d)), d } }
  return Array.from({ length: 2 * N + 1 }, (_, k) => at(k <= N ? k / N : (2 * N - k) / N))
}
function flight(n, kind = 'real') {
  const view = kind === 'naive' ? naiveView() : viewOf(kind), poses = flightPoses(n), r = rAU(n)
  const M = view.attach(n, MAGENTA, 6, mul(MHAT, 1.5)); let C = null
  const steps = [], errs = [], hand = [], pops = []; let lost = 0, prev = null, prevCalls = null
  for (let k = 0; k < poses.length; k++) {
    const p = poses[k], far = p.d > 20 * r
    let mine = false // iteration 1: the harness's own attach or detach on this frame is not a pop
    if (far && !C) { C = view.attach(n, MAGENTA, 6, [0, 0, 0]); mine = k > 0 }
    if (!far && C) { C.detach(); C = null; mine = true }
    renderer.info.reset(); view.render(p)
    const ev = view.events || [], calls = renderer.info.render.calls
    if (ev.length) hand.push({ frame: k, events: ev.map((e) => `${e.frame} ${e.to}`).join(', ') })
    if (prevCalls !== null && calls !== prevCalls && !ev.length && !mine) pops.push(k)
    prevCalls = calls
    const truth = Mpt(n), ref = proj(p, truth), m = centroid(ref)
    if (!m) { lost++; steps.push(null); errs.push(null); prev = null; continue }
    if (prev) { steps.push(Math.hypot(m.x - prev.m.x, m.y - prev.m.y)); errs.push(Math.hypot(m.x - prev.m.x - (ref[0] - prev.ref[0]), m.y - prev.m.y - (ref[1] - prev.ref[1]))) } else { steps.push(null); errs.push(null) }
    prev = { m, ref }
  }
  M.detach(); if (C) C.detach(); view.dispose()
  let over = 0, maxRatio = 0
  for (let k = 1; k < steps.length; k++) {
    if (steps[k] == null) continue
    const win = steps.slice(Math.max(1, k - 4), k + 5).filter((s) => s != null), base = Math.max(median(win), 0.5)
    maxRatio = Math.max(maxRatio, steps[k] / base)
    if (steps[k] > 3 * base) over++
  }
  const handJumps = hand.map((h) => ({ ...h, jump: errs[h.frame] }))
  const maxHand = Math.max(0, ...handJumps.map((h) => h.jump ?? Infinity))
  const maxErr = Math.max(0, ...errs.filter((e) => e != null))
  return { body: n, kind, frames: poses.length, lost, maxStepErr: maxErr, handoffs: handJumps.length, maxHandJump: maxHand, handList: handJumps.map((h) => `${h.frame}:${h.events}:${h.jump == null ? 'lost' : h.jump.toFixed(3)}`), over3x: over, maxRatio, pops: pops.length,
    pass: lost === 0 && maxHand <= 1 && over === 0 && pops.length === 0 }
}

// ---- Amendment 1 (docs/satpov-v2-pr3-rules-amendment-1.md): F3 diagnostic, probe at the body's centre, globes hidden ----
function flightCentre(n) {
  const view = viewOf('real'), poses = flightPoses(n)
  view.setLayers({ bodies: false })
  const P = view.attach(n, MAGENTA, 6, [0, 0, 0]), truth = truePos(n)
  const steps = [], errs = [], hand = [], pops = []; let lost = 0, prev = null, prevCalls = null
  for (let k = 0; k < poses.length; k++) {
    const p = poses[k]
    renderer.info.reset(); view.render(p)
    const ev = view.events || [], calls = renderer.info.render.calls
    if (prevCalls !== null && calls !== prevCalls && !ev.length) pops.push(k)
    prevCalls = calls
    const ref = proj(p, truth), m0 = centroid(ref), m = m0 && ref && Math.hypot(m0.x - ref[0], m0.y - ref[1]) <= 3 ? m0 : null
    if (ev.length) hand.push({ frame: k, events: ev.map((e) => `${e.frame} ${e.to}`).join(', ') })
    if (!m) { lost++; steps.push(null); errs.push(null); prev = null; continue }
    if (prev) { steps.push(Math.hypot(m.x - prev.m.x, m.y - prev.m.y)); errs.push(Math.hypot(m.x - prev.m.x - (ref[0] - prev.ref[0]), m.y - prev.m.y - (ref[1] - prev.ref[1]))) } else { steps.push(null); errs.push(null) }
    prev = { m, ref }
  }
  P.detach(); view.dispose()
  let over = 0
  for (let k = 1; k < steps.length; k++) { if (steps[k] == null) continue; const win = steps.slice(Math.max(1, k - 4), k + 5).filter((x) => x != null); if (steps[k] > 3 * Math.max(median(win), 0.5)) over++ }
  const all = steps.filter((x) => x != null), e = errs.filter((x) => x != null)
  const jumps = hand.map((h) => ({ ...h, jump: errs[h.frame] }))
  return { body: n, frames: poses.length, lost, maxStepErr: Math.max(0, ...e), medianStep: median(all), maxStep: Math.max(0, ...all), over3x: over, pops: pops.length, jumps,
    pass: lost === 0 && Math.max(0, ...e) <= 1 && over === 0 && pops.length === 0 && jumps.every((j) => j.jump != null && j.jump <= 1) }
}

// ---- F4 rings ----
function f4() {
  const view = viewOf(), S = truePos('Saturn'), r = rAU('Saturn'), o = view.bodies.orientation('Saturn'), pole = o.y
  const h = norm(cross(pole, [0, 1, 0])), RING = hexRGB(0x8c7c68), isRing = (c) => near(c, RING, 6)
  const poseAt = (el) => { const e = el * D2R, c = add(mul(h, Math.cos(e)), mul(pole, Math.sin(e))); return { pos: add(S, mul(c, 8 * r)), target: S } }
  const p = poseAt(25); view.render(p)
  const front = px(...proj(p, add(S, mul(h, 1.7 * r)))), back = px(...proj(p, add(S, mul(h, -1.7 * r))))
  let worst = 0
  const k = H / 2 / Math.tan((VFOV * D2R) / 2)
  for (let i = 0; i < 30; i++) {
    const e = poseAt(0.2 + 0.002 * i); view.render(e)
    const c0 = proj(e, S), c1 = proj(e, add(S, mul(norm(cross(pole, h)), r))), d = [c1[0] - c0[0], c1[1] - c0[1]], dl = Math.hypot(...d), rpx = k * Math.tan(Math.asin(1 / 8)) * 0.9
    const b = read(c0[0] - rpx, c0[1] - rpx, c0[0] + rpx, c0[1] + rpx); let n = 0
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) {
      const dx = x + 0.5 - c0[0], dy = y + 0.5 - c0[1]
      if (Math.hypot(dx, dy) > rpx || Math.abs(dx * d[1] - dy * d[0]) / dl <= 2) continue
      if (isRing(b.at(x, y))) n++
    }
    worst = Math.max(worst, n)
  }
  view.dispose()
  return { front, back, frontIsRing: isRing(front), backIsRing: isRing(back), edgeStray: worst, pass: isRing(front) && !isRing(back) && worst === 0 }
}

// ---- F5 orbit line ----
// L3 amendment: the line is alpha-blended now, so a point has the line when its pixels differ from the same render with orbits hidden (a line behind
// the globe leaves no difference). `perp` (the control) moves the sample 3 px sideways of the line: the front must then read MISSING.
function f5(perp = 0) {
  const out = []
  for (const n of ['Earth', 'Jupiter']) {
    const view = viewOf(), c = truePos(n), r = rAU(n), period = A.PlanetOrbitalPeriod(A.Body[n]) * 86400000
    const df = norm(sub(helio(n, new Date(time.getTime() + period * 1e-6)), c)), db = mul(df, -1)
    const ax = norm(cross(df, [0, 1, 0])), e = 25 * D2R, dir = add(mul(df, Math.cos(e)), mul(cross(ax, df), Math.sin(e)))
    const pose = { pos: add(c, mul(dir, 6 * r)), target: c }
    view.setLayers({ markers: false }); view.render(pose); const withLine = read(0, 0, W, H)
    view.setLayers({ markers: false, orbits: false }); view.render(pose); const without = read(0, 0, W, H)
    const a = proj(pose, add(c, mul(df, 2 * r))), b = proj(pose, add(c, mul(df, 2.2 * r))), tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = [(-(b[1] - a[1]) / tl) * perp, ((b[0] - a[0]) / tl) * perp]
    const lineAt = (p) => { const s = proj(pose, p); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const x = Math.floor(s[0] + side[0] + dx), y = Math.floor(s[1] + side[1] + dy); if (x < 0 || y < 0 || x >= W || y >= H) continue; const p1 = withLine.at(x, y), p0 = without.at(x, y); if (p1.some((v, i) => v !== p0[i])) return true } return false }
    out.push({ body: n, front: lineAt(add(c, mul(df, 2 * r))), back: lineAt(add(c, mul(db, 2 * r))) })
    view.dispose()
  }
  return { rows: out, pass: out.every((o) => o.front && !o.back) }
}

// ---- F6 orientation, F7 frames ----
function f6() {
  const view = viewOf(), rows = []
  // PR 4 gate maintenance (E5): Earth is compared with the globe engine's convention (earthRotationY(gstime) about the equator-of-date
  // pole, mapped to v2 axes, computed here independently); the other eight bodies stay with astronomy-engine.
  const toV2 = A.InverseRotation(A.CombineRotation(A.Rotation_ECL_EQJ(), A.Rotation_EQJ_EQD(T)))
  const eng2v2 = (v) => { const e = A.RotateVector(toV2, new A.Vector(v[0], -v[2], v[1], T)); return [e.x, e.z, -e.y] }
  const gmst = (() => { const jd = time.getTime() / 86400000 + 2440587.5, tu = (jd - 2451545.0) / 36525; let g = -6.2e-6 * tu ** 3 + 0.093104 * tu ** 2 + (876600 * 3600 + 8640184.812866) * tu + 67310.54841; g = ((g * (Math.PI / 180)) / 240) % (2 * Math.PI); return g < 0 ? g + 2 * Math.PI : g })()
  for (const n of NAMES) {
    if (n === 'Earth') {
      const o = view.bodies.orientation(n), pole = eng2v2([0, 1, 0]), pm = eng2v2([Math.cos(gmst), 0, -Math.sin(gmst)])
      rows.push({ body: n, convention: 'engine', poleErr: Math.acos(Math.min(1, dot(norm(o.y), pole))) / D2R, spinErr: Math.acos(Math.min(1, dot(norm(o.x), pm))) / D2R })
      continue
    }
    const a = A.RotationAxis(A.Body[n], time), pole = norm(map(a.north)), al = (a.ra * 15 * Math.PI) / 180, Q = norm(map({ x: -Math.sin(al), y: Math.cos(al), z: 0 }))
    const o = view.bodies.orientation(n), poleErr = Math.acos(Math.min(1, dot(norm(o.y), pole))) / D2R
    const sp = Math.atan2(dot(cross(Q, o.x), pole), dot(Q, o.x)) / D2R, want = ((a.spin % 360) + 360) % 360
    rows.push({ body: n, poleErr, spinErr: Math.abs(((((sp - want) % 360) + 540) % 360) - 180) })
  }
  view.dispose()
  return { rows, pass: rows.every((r) => r.poleErr <= 0.01 && r.spinErr <= 0.01) }
}
function f7() {
  const view = viewOf(), rows = []
  for (const n of NAMES.slice(0, 8)) {
    const P = Mpt(n), inF = view.frames.toFrame(n, P), want = mul(sub(P, truePos(n)), 1 / rAU(n)), back = view.frames.fromFrame(n, inF)
    rows.push({ body: n, convR: len(sub(inF, want)), roundTripR: len(sub(back, P)) / rAU(n) })
  }
  view.dispose()
  return { rows, worst: Math.max(...rows.map((r) => Math.max(r.convR, r.roundTripR))), pass: rows.every((r) => r.convR <= 1e-3 && r.roundTripR <= 1e-3) }
}

// ---- modes ----
if (mode === 'measure') {
  setup()
  window.F = { f2, f2shift, f4, f5, f6, f7, flight, flightCentre, names: NAMES }
} else {
  if (mode === 'fps') document.body.classList.add('fps')
  window.__T = 0
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: mode === 'mount' })
  const M = mountSolarView(document.getElementById('host'), r, time, mode === 'fps' ? window.devicePixelRatio || 1 : 1, mode === 'mount' ? { now: () => window.__T, earthHandoff: false, textures: false } : { earthHandoff: false, textures: false }) /* PR 5 I8: PR 3's placeholder checks run with textures off */ // PR 4 E12: PR 3's checks keep v2's own Earth (harness-only option)
  window.M = M
  window.HM = {
    proj: (p) => { const pose = M.pose(); return proj(pose, p, M.size.w, M.size.h) },
    truePos, rAU, wholeDist: () => wholeDist(M.size.w / M.size.h),
    /** F8: step a flight with a magenta probe at the destination body's centre; the probe's step error on every hand-off frame. */
    flyTrack: (body) => {
      gl = r.getContext()
      const probe = M.view.attach(body, MAGENTA_P, 6, [0, 0, 0]), out = []; let prev = null
      while (M.flying) {
        window.__T += 1000 / 60; const n0 = M.handoffs.length; M.draw()
        const ev = M.handoffs.length > n0 ? M.handoffs[M.handoffs.length - 1].events : []
        const ref = window.HM.proj(truePos(body)), m = ref && centroid(ref)
        if (ev.length) out.push({ events: ev.map((e) => `${e.frame} ${e.to}`).join(', '), jump: prev && prev.m && m ? Math.hypot(m.x - prev.m.x - (ref[0] - prev.ref[0]), m.y - prev.m.y - (ref[1] - prev.ref[1])) : null })
        prev = { m, ref }
      }
      probe.detach()
      return out
    },
    /** Step the injected clock until the flight ends; returns the frames drawn. */
    fly: () => { let n = 0; while (M.flying && n < 2000) { window.__T += 1000 / 60; M.draw(); n++ } return n },
  }
  if (mode === 'fps') {
    const out = document.getElementById('out')
    const run = (label, setup) => {
      setup(); const dts = []; let t0 = null, last = null
      const step = (now) => {
        if (t0 === null) t0 = now
        if (last !== null) dts.push(now - last)
        last = now
        if (now - t0 >= 10000) {
          const f = dts.map((d) => 1000 / d).sort((a, b) => a - b), med = f[f.length >> 1], p5 = f[Math.floor(f.length * 0.05)], g = r.getContext()
          out.textContent = `${label} | ${f.length} frames | median ${med.toFixed(1)} fps | 5th percentile ${p5.toFixed(1)} fps | canvas ${g.drawingBufferWidth}x${g.drawingBufferHeight}, pixel ratio ${window.devicePixelRatio}`
          window.__fps = { label, median: med, p5, frames: f.length }
          return
        }
        if (M.focus) M.turn(0.2 * D2R); else M.setState({ ...M.state, az: M.state.az + 0.2 * D2R })
        M.draw(); requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
    document.getElementById('solar').onclick = () => run('Solar view', () => { M.reset() /* B2 V4 amendment: no Reset view button */ })
    document.getElementById('jupiter').onclick = () => run('Jupiter close-up (1.5 radii)', () => { M.focusAt('Jupiter', 1.5) })
  }
}
