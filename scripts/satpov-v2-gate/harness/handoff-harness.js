// SatPOV v2 PR 4 harness page (docs/satpov-v2-pr4-rules.md). Served only by `vite dev` from scripts/satpov-v2-gate/handoff.mjs (or by
// `npm run dev` for Max's E11 readouts); never built. It mounts the shipped mountSolarView (Earth hand-off on) in a 1280x720 box. The
// bucket is answered from the fixture by the gate's request interception (on 5173 without ?fixture the real bucket is used). Measurement
// reads of the engine's private fields (renderer, camera, Sun uniform, Earth mesh, view mode) are casts HERE, not in shipped code.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { axesAt } from '/src/satpov2/earthaxes.ts'
import { clockFrom, AU_KM } from '/src/satpov2/world.ts'
import { loadObjects } from '/src/globe/data.ts'
import { sunDirectionScene } from '/src/globe/sun.ts'
import { geocentricBodies, j2000ToDateMatrix } from '/src/globe/planets.ts'
import { geocentricDirection } from '/src/globe/spacebodies.ts'
import { GlobeEngine } from '/src/globe/engine.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), mode = q.get('mode') || 'mount'
const time = clockFrom(location.search), axes = axesAt(time), D2R = Math.PI / 180
const host = document.getElementById('host')
if (mode === 'fps') document.body.classList.add('fps')
window.__T = 0
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
const M = mountSolarView(host, renderer, time, mode === 'fps' ? window.devicePixelRatio || 1 : 1, mode === 'fps' ? {} : { now: () => window.__T })
window.M = M

// ---- the seam's disc measurement (scripts copy of satpov-v2-seam/seam/measure.js) ----
// A2 amendment (labelled): the engine's canvas is now transparent where nothing is drawn (premultiplied RGBA), so a read is composited over the old clear colour (5, 7, 13) first; the measurements below are unchanged otherwise.
function readGL(gl) { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); for (let o = 0; o < buf.length; o += 4) { const k = (255 - buf[o + 3]) / 255; if (k > 0) { buf[o] = Math.min(255, buf[o] + 5 * k); buf[o + 1] = Math.min(255, buf[o + 1] + 7 * k); buf[o + 2] = Math.min(255, buf[o + 2] + 13 * k); buf[o + 3] = 255 } } return { buf, w, h } }
function kasa(xs, ys) {
  const n = xs.length; if (n < 10) return null
  let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0
  for (let i = 0; i < n; i++) { const x = xs[i], y = ys[i], z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z }
  const Mx = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]
  for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(Mx[r][c]) > Math.abs(Mx[p][c])) p = r; [Mx[c], Mx[p]] = [Mx[p], Mx[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = Mx[r][c] / Mx[c][c]; for (let k = c; k < 4; k++) Mx[r][k] -= f * Mx[c][k] } }
  const a = Mx[0][3] / Mx[0][0], b = Mx[1][3] / Mx[1][1], cc = Mx[2][3] / Mx[2][2], cx = a / 2, cy = b / 2
  return { cx, cy, r: Math.sqrt(cc + cx * cx + cy * cy) }
}
function analyse({ buf, w, h }) {
  const N = w * h, on = new Uint8Array(N), lum = new Float32Array(N)
  for (let i = 0; i < N; i++) { const y = h - 1 - Math.floor(i / w), x = i % w, o = i * 4, j = y * w + x; lum[j] = 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2]; on[j] = Math.abs(buf[o] - 5) + Math.abs(buf[o + 1] - 7) + Math.abs(buf[o + 2] - 13) > 6 ? 1 : 0 }
  const lab = new Int32Array(N); let best = 0, bestN = 0, id = 0; const st = []
  for (let s0 = 0; s0 < N; s0++) {
    if (lab[s0] || !on[s0]) continue
    id++; let n = 0; st.push(s0); lab[s0] = id
    while (st.length) { const p = st.pop(); n++; const px = p % w, py = (p - px) / w; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = px + dx, qy = py + dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; const qq = qy * w + qx; if (!lab[qq] && on[qq]) { lab[qq] = id; st.push(qq) } } }
    if (n > bestN) { bestN = n; best = id }
  }
  if (bestN < 50) return null
  const bx = [], by = []
  for (let p = 0; p < N; p++) { if (lab[p] !== best) continue; const x = p % w, y = (p - x) / w; const out = (qx, qy) => qx < 0 || qy < 0 || qx >= w || qy >= h || lab[qy * w + qx] !== best; if (out(x - 1, y) || out(x + 1, y) || out(x, y - 1) || out(x, y + 1)) { bx.push(x + 0.5); by.push(y + 0.5) } }
  let keep = bx.map((_, i) => i), fit = null
  for (let it = 0; it < 6; it++) { fit = kasa(keep.map((i) => bx[i]), keep.map((i) => by[i])); if (!fit || it === 5) break; const next = keep.filter((i) => Math.abs(Math.hypot(bx[i] - fit.cx, by[i] - fit.cy) - fit.r) <= 1.5); if (next.length === keep.length || next.length < 20) break; keep = next }
  if (!fit) return null
  // E4: brightness-weighted non-background pixels outside the disc (radius + 3 px)
  let dots = 0
  for (let p = 0; p < N; p++) { const x = p % w, y = (p - x) / w; if (Math.hypot(x + 0.5 - fit.cx, y + 0.5 - fit.cy) <= fit.r + 3) continue; dots += Math.max(0, lum[p] - 6.8) / 255 }
  return { cx: fit.cx, cy: fit.cy, d: 2 * fit.r, dots }
}
/** A frame buffer (bottom-up rows) as a 640 px wide PNG data URL (E3's visual comparison). */
function toPng({ buf, w, h }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h)
  for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
  g.putImageData(im, 0, 0); const s = document.createElement('canvas'); s.width = 640; s.height = Math.round((640 * h) / w); s.getContext('2d').drawImage(c, 0, 0, s.width, s.height)
  return s.toDataURL('image/png')
}
const compare = (a, b) => (!a || !b ? { ok: false, reason: 'no disc', a, b } : { centrePx: Math.hypot(a.cx - b.cx, a.cy - b.cy), diamPct: (Math.abs(b.d - a.d) / a.d) * 100, a, b })
const ang = (u, v) => (Math.acos(Math.min(1, Math.max(-1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v))))) * 180) / Math.PI
const screenAngle = (cam, dir) => { cam.updateMatrixWorld(); const v = new THREE.Vector3(...dir).transformDirection(cam.matrixWorldInverse); return (Math.atan2(v.y, v.x) * 180) / Math.PI }
const wrap = (d) => { let x = Math.abs(d) % 360; return x > 180 ? 360 - x : x }

// ---- engine hooks (measurement casts) ----
let hooked = null
function hookEngine() {
  const e = M.earth?.engine
  if (!e || hooked === e) return
  hooked = e
  const r = e.renderer, orig = r.render.bind(r)
  r.render = (scene, cam) => { orig(scene, cam); window.__engineFrames = (window.__engineFrames || 0) + 1; if (engArm) { const f = engArm; engArm = null; f(e, r.getContext()) } }
}
let engArm = null
const nextEngineFrame = (fn) => new Promise((res) => { engArm = (e, gl) => res(fn(e, gl)) })
const raf = () => new Promise((r) => requestAnimationFrame(r))
let rampFrames = []
const lumOf = ({ buf }) => { const L = new Float32Array(buf.length / 4); for (let i = 0, j = 0; i < buf.length; i += 4, j++) L[j] = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]; return L }
function rampDiffOf(ref, frames) { return frames.map((L) => { let s = 0; for (let i = 0; i < L.length; i++) s += Math.max(0, L[i] - ref[i]) / 255; return s }) }
const engineSide = (e, gl) => { const fr = readGL(gl); return { ref: lumOf(fr), png: window.__wantShots ? toPng(fr) : null, a: analyse(fr), fov: e.camera.fov, sun: e.earthUniforms.sunDir.value.toArray(), cam: e.camera.clone(), simMs: e.debugState().simMs, pos: e.camera.position.toArray(), up: e.camera.up.toArray() } }
function v2Side() {
  const pose = M.pose(), E = M.view.world.planets.find((p) => p.name === 'Earth').pos, rE = 6378.137 / AU_KM
  const rel = pose.pos.map((x, i) => (x - E[i]) / rE), f = pose.target.map((x, i) => x - pose.pos[i])
  const cam = new THREE.PerspectiveCamera(M.view.fov, 1280 / 720); cam.position.set(...rel); cam.up.set(0, 1, 0); cam.lookAt(rel[0] + f[0], rel[1] + f[1], rel[2] + f[2])
  // L2: the disc and line measurements need the plain background, so the frame is drawn once more without the star backdrop
  const sk = M.view.layers.sky; if (sk) { M.view.layers.sky = null; M.view.render(M.pose()) }
  const gl = renderer.getContext(), fr = readGL(gl)
  if (sk) M.view.layers.sky = sk
  const cols = [...M.view.world.planets.map((p) => new THREE.Color(p.color).multiplyScalar(0.55).getHex()), 0x2a4466].map((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255])
  let linePx = 0
  for (let i = 0; i < fr.buf.length; i += 4) { const r = fr.buf[i], g = fr.buf[i + 1], b = fr.buf[i + 2]; if (cols.some((c) => Math.abs(c[0] - r) <= 4 && Math.abs(c[1] - g) <= 4 && Math.abs(c[2] - b) <= 4)) linePx++ }
  return { png: window.__wantShots ? toPng(fr) : null, linePx, a: analyse(fr), fov: M.view.fov, sun: M.view.bodies.earth.uniforms.sunDir.value.toArray(), cam, rel, dist: Math.hypot(...rel) }
}
function e3(v, g) {
  const c = compare(v.a, g.a)
  const vSunE = axes.v2ToEngine(v.sun), moonV2 = M.view.world.moon.pos.map((x, i) => x - M.view.world.planets.find((p) => p.name === 'Earth').pos[i])
  const moonE = geocentricDirection(geocentricBodies(time).find((b) => b.key === 'moon'), j2000ToDateMatrix(time))
  const termDeg = wrap(screenAngle(v.cam, v.sun) - screenAngle(g.cam, g.sun))
  const out = { ...c, sunDeg: ang(vSunE, sunDirectionScene(time)), engineSunUniformDeg: ang(g.sun, sunDirectionScene(time)), moonDeg: ang(axes.v2ToEngine(moonV2), moonE), termDeg, fovV2: v.fov, fovEngine: g.fov, clockSame: Math.abs(g.simMs - time.getTime()) < 1, dist: v.dist }
  out.pngV2 = v.png; out.pngEngine = g.png
  out.pass = !!(c.a && c.b) && out.centrePx <= 2 && out.diamPct <= 2 && out.sunDeg <= 1 && out.moonDeg <= 1 && termDeg <= 1 && Math.abs(v.fov - g.fov) < 1e-9 && out.clockSame && out.centrePx <= 1
  delete out.a; delete out.b
  out.v2 = c.a && { cx: c.a.cx, cy: c.a.cy, d: c.a.d }; out.engine = c.b && { cx: c.b.cx, cy: c.b.cy, d: c.b.d }
  return out
}

/** Mount the engine and wait until it is ready (paused), as the page does the first time Earth is chosen. */
async function premount(timeoutMs = 20000) {
  M.earth.ensure(() => loadObjects('current'))
  const t0 = performance.now()
  while (!(M.earth.engine && M.earth.ready() && M.earth.log.some((l) => l.kind === 'catalog'))) { if (performance.now() - t0 > timeoutMs) return false; await raf() }
  hookEngine()
  for (let i = 0; i < 5; i++) await raf() // let it pause
  return true
}
/** Fly to Earth from the solar view (injected clock), measuring the hand-in. `control`: no camera matching. */
// Moons A probe change (labelled): Earth now lands at its outermost moon orbit (about 137 R), outside the 25 R hand-in, so after the flight the probe
// zooms in 4% a frame, as the wheel does, until the engine takes over. The camera and engine matching being measured are unchanged.
const zoomIn = () => { if (!M.flying && !M.earth.shown && M.focus?.body === 'Earth' && M.focus.dist > 30) M.focusAt('Earth', M.focus.dist * 0.96) }
async function handIn({ control = false, shots = false, timeoutMs = 60000 } = {}) {
  window.__inCalled = false
  const t0 = performance.now()
  M.focusOn('Earth')
  let lastV2 = null, res = null, frames = 0, inFrame = null, rampDots = [], flightEnded = null
  while (M.flying || !M.earth.shown) {
    window.__T += 1000 / 60; frames++
    hookEngine()
    if (control && M.earth.engine && !M.earth.engine.__noop) { M.earth.engine.setCameraPose = () => {}; M.earth.engine.__noop = true }
    if (performance.now() - t0 > timeoutMs) break
    zoomIn()
    const wasShown = M.earth.shown
    M.draw()
    if (!M.flying && flightEnded === null) flightEnded = performance.now() - t0
    if (!wasShown && !M.earth.shown) { const p = M.pose(), E = M.view.world.planets.find((pp) => pp.name === 'Earth').pos; if (Math.hypot(...p.pos.map((x, i) => x - E[i])) * AU_KM / 6378.137 < 40) lastV2 = v2Side() }
    if (window.__inCalled && !res) {
      // this draw triggered the hand-in: the engine's next frame is its first
      const g = await nextEngineFrame((e, gl) => engineSide(e, gl))
      if (shots) await window.__shot?.('handin-engine')
      res = e3(lastV2, g); inFrame = frames; res.linePxLastV2 = lastV2.linePx; res.spin = spin()
      rampFrames = []
      for (let k = 0; k < 20; k++) rampDots.push(await nextEngineFrame((e, gl) => { const fr = readGL(gl); rampFrames.push(lumOf(fr)); return analyse(fr)?.dots ?? null }))
      // Amendment 1 (round 2): what the dots add against the alpha-0 reference (the engine's first frame), same camera.
      res.rampDiff = rampDiffOf(g.ref, rampFrames)
    }
    await raf()
    if (frames > 2000) break
  }
  return { e3: res, frames, inFrame, rampDots, shown: M.earth.shown, flying: M.flying, ms: performance.now() - t0, flightEndedMs: flightEnded }
}
// E5: v2 Earth's prime meridian (world, v2 axes) mapped to engine axes against the engine Earth's (cast read of earth.rotation.y).
function spin() {
  const q = M.view.bodies.earth.mesh.getWorldQuaternion(new THREE.Quaternion()), xV2 = new THREE.Vector3(1, 0, 0).applyQuaternion(q).toArray(), yV2 = new THREE.Vector3(0, 1, 0).applyQuaternion(q).toArray()
  const e = M.earth.engine, ry = e.earth.rotation.y
  return { spinDeg: ang(axes.v2ToEngine(xV2), [Math.cos(ry), 0, -Math.sin(ry)]), poleDeg: ang(axes.v2ToEngine(yV2), [0, 1, 0]) }
}
/** E3 out by Back: the engine's last frame, then v2's first frame at that pose. */
async function backOut() {
  const g = await nextEngineFrame((e, gl) => engineSide(e, gl))
  M.back(); M.draw()
  const v = v2Side(), r = e3(v, g)
  for (let n = 0; M.earth.shown && n < 400; n++) { window.__T += 1000 / 60; await raf() } // A2 amendment (labelled): let the hand-back fade finish on the injected clock before the Back flight runs
  while (M.flying) { window.__T += 1000 / 60; M.draw() }
  return { e3: r, inspectedAfter: M.earth.engine.debugState().inspected, shown: M.earth.shown, focus: M.focus }
}
/** Capture every engine frame (for the zoom-out hand-back, whose last engine frame is not known in advance). */
function captureAll(on) { window.__lastEng = null; hookEngine(); const e = M.earth.engine, r = e.renderer, base = r.render; if (on) { r.__base = base; r.render = (sc, c) => { base(sc, c); if (M.earth.shown) window.__lastEng = engineSide(e, r.getContext()) } } else if (r.__base) r.render = r.__base }
function afterZoomOut() { M.draw(); const v = v2Side(); return { e3: e3(v, window.__lastEng), focus: M.focus } }
/** A fixture satellite on screen in the engine view (cast reads of positions and camera), for the pick. */
function satOnScreen() {
  const e = M.earth.engine, pos = e.positions, cam = e.camera, w = 1280, h = 720, v = new THREE.Vector3()
  cam.updateMatrixWorld()
  for (let i = 0; i < pos.length / 3; i++) {
    v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
    const d = v.distanceTo(cam.position), toC = cam.position.length(), p = v.clone().project(cam)
    if (p.z > 1 || Math.abs(p.x) > 0.8 || Math.abs(p.y) > 0.8 || d > toC) continue // in view and on the near side
    return { i, name: M.earth.objects[i].name, x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h }
  }
  return null
}
const engineState = () => { const e = M.earth.engine; return { mode: e.viewMode, simMs: e.debugState().simMs, inspected: e.debugState().inspected, fromCentre: e.debugState().cameraFromCentre, pos: e.camera.position.toArray(), draws: e.renderer.domElement.__draws || 0 } }
/** Round 2 diagnostic: Back, with what each side has just before and just after. The hand-back now waits for the dots to ramp out, so
 *  the engine's LAST frame (captured on every engine render) is compared with v2's first frame. */
/** Round 2 fix: the engine's frames until the hand-back swap; returns the last one (the swap follows it). */
async function lastFrameUntilSwap(each) {
  let last = null, n = 0
  while (M.earth.shown && n++ < 400) {
    window.__T += 1000 / 60 // A2 amendment (labelled): the hand-back fade runs on the injected clock, which moves with each engine frame here
    each?.()
    const f = await Promise.race([nextEngineFrame((e, gl) => engineSide(e, gl)), raf().then(raf).then(() => null)])
    if (f) last = f
  }
  engArm = null
  return { last, n }
}
async function backDiag() {
  const e = M.earth.engine
  const before = { pose: e.getCameraPose(), fov: e.camera.fov, fromCentre: e.debugState().cameraFromCentre, viewOffset: e.camera.view ? { ...e.camera.view } : null, zoom: e.camera.zoom, aspect: e.camera.aspect, inspected: e.debugState().inspected }
  M.back()
  const { last: g, n } = await lastFrameUntilSwap()
  M.draw()
  const v = v2Side(), r = g ? e3(v, g) : { pass: false, reason: 'no engine frame' }, pose = M.pose()
  const out = { e3: r, framesToSwap: n, engine: before, engineAfter: e.getCameraPose(), v2: { dist: v.dist, fov: v.fov, target: pose.target, aspect: M.size.w / M.size.h } }
  while (M.flying) { window.__T += 1000 / 60; M.draw() }
  delete out.e3.pngV2; delete out.e3.pngEngine
  return out
}
/** Round 2: after the zoom-out hand-back. v2's first frame against (a) the engine's last frame (now drawn with the dots ramped out) and,
 *  at that same camera, (b) an engine frame with the dots hidden and (c) one with the dots shown (public setColors; resume one frame, pause). */
async function zoomDiag() {
  // wheel on the engine canvas every frame (synthetic events, as the seam's wheel probe) until the hand-back
  const e = M.earth.engine, cv = e.renderer.domElement
  const { last } = await lastFrameUntilSwap(() => cv.dispatchEvent(new WheelEvent('wheel', { deltaY: 400, bubbles: true, cancelable: true })))
  M.draw(); const v = v2Side()
  const n = M.earth.objects.length, frame = async (alpha) => { const c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = alpha } e.setColors(c); e.resume(); const f = await nextEngineFrame((en, gl) => engineSide(en, gl)); e.pause(); return f }
  const hidden = await frame(0), shownDots = await frame(1)
  e.setColors(new Float32Array(n * 4))
  const res = { last: last ? e3(v, last) : null, dotsHidden: e3(v, hidden), dotsShown: e3(v, shownDots), v2dist: v.dist, engineFromCentre: e.debugState().cameraFromCentre }
  for (const x of [res.last, res.dotsHidden, res.dotsShown]) if (x) { delete x.pngV2; delete x.pngEngine }
  return res
}
window.HM = { premount, handIn, backDiag, zoomDiag, spin, backOut, captureAll, afterZoomOut, satOnScreen, engineState, hookEngine, v2Side, engineSide: () => nextEngineFrame(engineSide), analyseV2: () => analyse(readGL(renderer.getContext())), e3, axes, raf: async () => { window.__T += 1000 / 60; await raf() } /* A2 amendment (labelled): the gate's frame waits move the injected clock that the fade runs on */, nextEngineFrame, analyse, readGL }
// Spy on handIn (harness wrapper; shipped code unchanged).
const hi = M.earth?.handIn
if (M.earth && hi) M.earth.handIn = (...a) => { window.__inCalled = true; return hi.apply(M.earth, a) }

// ---- E11 readouts (Max) ----
if (mode === 'fps') {
  const out = document.getElementById('out')
  const run = async (label, step) => {
    const dts = []; let t0 = null, last = null, d0 = window.__engineFrames || 0
    await new Promise((done) => {
      const tick = (now) => { if (t0 === null) t0 = now; if (last !== null) dts.push(now - last); last = now; if (now - t0 >= 10000) return done(); step(); requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    })
    const f = dts.map((d) => 1000 / d).sort((a, b) => a - b), med = f[f.length >> 1], p5 = f[Math.floor(f.length * 0.05)]
    out.textContent = `${label} | ${f.length} frames | median ${med.toFixed(1)} fps | 5th percentile ${p5.toFixed(1)} fps | engine frames during run ${(window.__engineFrames || 0) - d0} | pixel ratio ${window.devicePixelRatio}`
    window.__fps = { label, median: med, p5 }
  }
  document.getElementById('solar').onclick = async () => {
    out.textContent = 'mounting the engine (Earth once, then back)...'
    if (!M.earth.engine) { await premount() }
    document.querySelector('.sp2-reset').click()
    await run('Solar view, engine hidden and paused', () => { M.setState({ ...M.state, az: M.state.az + 0.2 * D2R }); M.draw() })
  }
  let az = 0
  const earthPose = () => { az += 0.2 * D2R; const r = 4, el = 20 * D2R; return [r * Math.cos(el) * Math.cos(az), r * Math.sin(el), r * Math.cos(el) * Math.sin(az)] }
  document.getElementById('earthv').onclick = async () => {
    out.textContent = 'flying to Earth...'
    if (!M.earth.engine) await premount()
    if (!M.earth.shown) { M.focusOn('Earth'); await new Promise((done) => { const t = () => { zoomIn(); return M.earth.shown && !M.flying ? done() : requestAnimationFrame(t) }; t() }) }
    await run('Earth view (engine shown)', () => M.earth.engine.setCameraPose(earthPose(), [0, 1, 0], [0, 0, 0]))
  }
  document.getElementById('bare').onclick = async () => {
    M.dispose(); renderer.dispose(); renderer.forceContextLoss(); host.replaceChildren()
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0'; host.append(box)
    const e = new GlobeEngine(box, '/textures/earth-day-2k.jpg', {}, '/textures/earth-night-2k.jpg')
    e.setClock({ kind: 'frozen', speed: 1, atMs: time.getTime() }, true)
    e.setCatalog((await loadObjects('current')).objects)
    window.__bare = e
    await run('Bare engine', () => e.setCameraPose(earthPose(), [0, 1, 0], [0, 0, 0]))
  }
}
