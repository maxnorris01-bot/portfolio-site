// SatPOV v2 PR 5 harness (docs/satpov-v2-pr5-rules.md, I3). Served only by `vite dev` from scripts/satpov-v2-gate/imagery.mjs; never built.
// A 640x360 measuring view (createSolarView with bodies), textures put on through the shipped `mapTexture` and `setTexture`, rendered
// UNLIT for read-back (measurement only: the texture as the emissive map, diffuse colour black, Saturn's ring hidden). Projection and
// orientation are computed here independently from astronomy-engine.
import * as A from 'astronomy-engine'
import * as THREE from 'three'
import { createSolarView } from '/src/satpov2/view.ts'
import { computeFocusWorld, clockFrom, AU_KM } from '/src/satpov2/world.ts'
import { PLANET_TEXTURES, mapTexture } from '/src/satpov2/textures.ts'
import { landingDistance } from '/src/satpov2/camera.ts'

const W = 640, H = 360, VFOV = 60, D2R = Math.PI / 180
const time = clockFrom(location.search), T = A.MakeTime(time), ROT = A.Rotation_EQJ_ECL()
const BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon'] // PR 5b: the Moon
const RKM = { Moon: 1737.4, Mercury: 2439.7, Venus: 6051.8, Mars: 3396.2, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764 }
const add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), mul = (a, k) => a.map((x) => x * k)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => mul(a, 1 / Math.hypot(...a))
const mapV = (v) => { const e = A.RotateVector(ROT, new A.Vector(v.x, v.y, v.z, T)); return [e.x, e.z, -e.y] }
const centre = (n) => { const e = A.RotateVector(ROT, A.HelioVector(A.Body[n], time)); return [e.x, e.z, -e.y] }
/** Independent body frame: prime meridian x, pole p, east e = p × x (astronomy-engine RotationAxis). */
function frame(n) {
  const a = A.RotationAxis(A.Body[n], time), ra = a.ra * 15 * D2R, p = norm(mapV(a.north)), Q = norm(mapV({ x: -Math.sin(ra), y: Math.cos(ra), z: 0 })), w = (((a.spin % 360) + 360) % 360) * D2R
  const x = add(mul(Q, Math.cos(w)), mul(cross(p, Q), Math.sin(w)))
  return { x, p, e: cross(p, x) }
}
const dirOf = (f, lonE, lat) => { const L = lonE * D2R, B = lat * D2R; return add(mul(add(mul(f.x, Math.cos(L)), mul(f.e, Math.sin(L))), Math.cos(B)), mul(f.p, Math.sin(B))) }
function proj(pose, P) {
  const f = norm(sub(pose.target, pose.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(P, pose.pos), z = dot(d, f)
  if (z <= 0) return null
  const k = H / 2 / Math.tan((VFOV * D2R) / 2)
  return [W / 2 + (dot(d, r) / z) * k, H / 2 - (dot(d, u) / z) * k]
}

const canvas = document.createElement('canvas'); canvas.style.cssText = `width:${W}px;height:${H}px`; document.getElementById('host').append(canvas)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); renderer.setSize(W, H, false)
const gl = renderer.getContext()
const view = createSolarView(renderer, computeFocusWorld(time), 1, { bodies: true }); view.setSize(W, H, 1)
view.setLayers({ grid: false, orbits: false, markers: false })
const readAll = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return (x, y) => { const xi = Math.min(W - 1, Math.max(0, Math.round(x - 0.5))), yi = Math.min(H - 1, Math.max(0, Math.round(y - 0.5))), o = ((H - 1 - yi) * W + xi) * 4; return [b[o], b[o + 1], b[o + 2]] } }
/** Put a texture on a body through the shipped code, then make the globe unlit for read-back (measurement only). */
function apply(n, tex, shiftDeg = 0) {
  view.bodies.setTexture(n, tex)
  tex.offset.x += shiftDeg / 360 // the control: the same texture shifted (only the harness does this)
  const g = view.bodies.passes.get(n).globe, m = g.material
  m.emissiveMap = tex; m.emissive = new THREE.Color(0xffffff); m.color.set(0x000000); m.needsUpdate = true
  const ring = view.bodies.passes.get(n).ring; if (ring) ring.material.visible = false
}
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })
function gridTexture() {
  const c = document.createElement('canvas'); c.width = 1440; c.height = 720; const g = c.getContext('2d')
  for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { g.fillStyle = `rgb(${20 + 19 * i},${20 + 40 * j},128)`; g.fillRect(i * 120, (5 - j) * 120, 120, 120) }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter
  return mapTexture(t, { leftEastLon: -180, dir: 1 })
}
const poseFor = (n, f, dir) => { const C = centre(n), R = RKM[n] / AU_KM, d = landingDistance(W, H); return { pos: add(C, mul(dir, d * R)), target: C } }

/** I3 grid on one body: every visible cell centre decodes to its own (i, j). */
function gridCheck(n, shiftDeg = 0) {
  const f = frame(n); apply(n, gridTexture(), shiftDeg)
  let n0 = 0, bad = 0; const wrong = []
  for (const az of [0, 90, 180, 270]) for (const el of [40, -40]) {
    const camDir = dirOf(f, az, el), pose = poseFor(n, f, camDir); view.render(pose); const px = readAll()
    for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) {
      const lon = -165 + 30 * i, lat = -75 + 30 * j, d = dirOf(f, lon, lat)
      if (Math.acos(Math.min(1, dot(d, camDir))) > 60 * D2R) continue
      const s = proj(pose, add(pose.target, mul(d, RKM[n] / AU_KM))); if (!s) continue
      const c = px(s[0], s[1]), di = Math.round((c[0] - 20) / 19), dj = Math.round((c[1] - 20) / 40)
      const ok = Math.abs(c[2] - 128) <= 6 && Math.abs(20 + 19 * di - c[0]) <= 6 && Math.abs(20 + 40 * dj - c[1]) <= 6 && di === i && dj === j
      n0++; if (!ok) { bad++; if (wrong.length < 3) wrong.push(`(${i},${j})->(${di},${dj})`) }
    }
  }
  return { body: n, samples: n0, wrong: bad, examples: wrong, pass: n0 > 0 && bad === 0 }
}

/** I3 landmark: NCC of the agency template against the render resampled to latitude/longitude, offsets +/-6 degrees. */
const LANDMARKS = { Mars: { name: 'Olympus Mons', lon: -133.8, lat: 18.65, file: 'lm_olympus.png' }, Mercury: { name: 'Caloris Planitia', lon: 162.74, lat: 31.37, file: 'lm_caloris.png' }, Venus: { name: 'Maxwell Montes', lon: 3.3, lat: 65.2, file: 'lm_maxwell.png' }, Moon: { name: 'Tycho', lon: -11.32, lat: -43.31, file: 'lm_tycho.png' } }
async function landmarkCheck(n, shiftDeg = 0) {
  const lm = LANDMARKS[n], f = frame(n)
  const tex = await new THREE.TextureLoader().loadAsync(PLANET_TEXTURES[n].file); mapTexture(tex, PLANET_TEXTURES[n].convention); apply(n, tex, shiftDeg)
  const img = await loadImg(`/scripts/satpov-v2-gate/landmarks/${lm.file}`), c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const td = g.getImageData(0, 0, 64, 64).data, Tl = new Float32Array(64 * 64); for (let i = 0; i < 4096; i++) Tl[i] = 0.2126 * td[i * 4] + 0.7152 * td[i * 4 + 1] + 0.0722 * td[i * 4 + 2]
  const camDir = dirOf(f, lm.lon, lm.lat), pose = poseFor(n, f, camDir); view.render(pose); const px = readAll()
  const lum = (lon, lat) => { const s = proj(pose, add(pose.target, mul(dirOf(f, lon, lat), RKM[n] / AU_KM))); if (!s) return null; const q = px(s[0], s[1]); return 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2] }
  const tm = Tl.reduce((a, b) => a + b, 0) / 4096, ts = Math.sqrt(Tl.reduce((a, b) => a + (b - tm) ** 2, 0))
  let best = { ncc: -2, dlon: 0, dlat: 0 }
  for (let dlat = -6; dlat <= 6; dlat += 0.25) for (let dlon = -6; dlon <= 6; dlon += 0.25) {
    const Rl = new Float32Array(4096); let ok = true
    for (let j = 0; j < 64 && ok; j++) for (let i = 0; i < 64; i++) { const v = lum(lm.lon - 8 + (i + 0.5) * 0.25 + dlon, lm.lat + 8 - (j + 0.5) * 0.25 + dlat); if (v === null) { ok = false; break } Rl[j * 64 + i] = v }
    if (!ok) continue
    const rm = Rl.reduce((a, b) => a + b, 0) / 4096; let num = 0, rs = 0
    for (let k = 0; k < 4096; k++) { num += (Tl[k] - tm) * (Rl[k] - rm); rs += (Rl[k] - rm) ** 2 }
    const ncc = num / (ts * Math.sqrt(rs) || 1); if (ncc > best.ncc) best = { ncc, dlon, dlat }
  }
  const offDeg = Math.hypot(best.dlon * Math.cos(lm.lat * D2R), best.dlat), edge = Math.abs(best.dlon) === 6 || Math.abs(best.dlat) === 6
  return { body: n, landmark: lm.name, ncc: +best.ncc.toFixed(3), dlon: best.dlon, dlat: best.dlat, offsetDeg: +offDeg.toFixed(2), edge, pass: offDeg <= 2 && !edge && (lm.name !== 'Tycho' || best.ncc >= 0.3) /* PR 5b amendment 1: Tycho needs NCC >= 0.30 */ }
}
window.I = { gridCheck, landmarkCheck, BODIES, landmarkBodies: Object.keys(LANDMARKS) }

// ---- I7 readouts for Max (?mode=fps): the shipped mount, full window, native resolution ----
import { mountSolarView } from '/src/satpov2/mount.ts'
if (new URLSearchParams(location.search).get('mode') === 'fps') {
  document.getElementById('host').style.cssText = 'position:relative;width:100vw;height:100vh'
  canvas.remove()
  const ui = document.createElement('div'); ui.style.cssText = 'position:fixed;bottom:8px;left:8px;z-index:5;background:#000a;color:#9fd;font:14px monospace;padding:4px'
  ui.innerHTML = '<button id="b-solar">Solar view 10 s</button> <button id="b-jup">Jupiter (landing, real texture) 10 s</button> <button id="b-jup8k">Jupiter 8k (harness only) 10 s</button> <button id="b-sat">Saturn (landing, rings) 10 s</button> <span id="out">ready</span>'
  document.body.append(ui)
  const r = new THREE.WebGLRenderer({ antialias: true }), M = mountSolarView(document.getElementById('host'), r, time, window.devicePixelRatio || 1)
  window.M = M
  const out = document.getElementById('out')
  const run = (label, step) => new Promise((done) => {
    const dts = []; let t0 = null, last = null
    const tick = (now) => {
      if (t0 === null) t0 = now
      if (last !== null) dts.push(now - last)
      last = now
      if (now - t0 >= 10000) {
        const f = dts.map((d) => 1000 / d).sort((a, b) => a - b), g = r.getContext()
        out.textContent = `${label} | ${f.length} frames | median ${f[f.length >> 1].toFixed(1)} fps | 5th percentile ${f[Math.floor(f.length * 0.05)].toFixed(1)} fps | canvas ${g.drawingBufferWidth}x${g.drawingBufferHeight}, pixel ratio ${window.devicePixelRatio}`
        window.__fps = { label, median: f[f.length >> 1], p5: f[Math.floor(f.length * 0.05)] }
        return done()
      }
      step(); M.draw(); requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const toJupiter = () => new Promise((done) => { M.focusOn('Jupiter'); const t = () => (!M.flying && M.focus ? done() : requestAnimationFrame(t)); t() })
  document.getElementById('b-solar').onclick = async () => { document.querySelector('.sp2-reset').click(); await run('Solar view', () => M.setState({ ...M.state, az: M.state.az + 0.2 * D2R })) }
  document.getElementById('b-jup').onclick = async () => { if (M.focus?.body !== 'Jupiter') await toJupiter(); await run('Jupiter at landing, real texture', () => M.turn(0.2 * D2R)) }
  // PR 5c amendment 3: Saturn at landing with the real rings (waits for the ring texture: the credit shows "Rings:")
  document.getElementById('b-sat').onclick = async () => {
    if (M.focus?.body !== 'Saturn') await new Promise((done) => { M.focusOn('Saturn'); const t = () => (!M.flying && M.focus ? done() : requestAnimationFrame(t)); t() })
    out.textContent = 'waiting for the ring texture...'
    await new Promise((done) => { const t = () => (/Rings:/.test(document.querySelector('.sp2-credit')?.textContent || '') ? done() : requestAnimationFrame(t)); t() })
    await run('Saturn at landing, real rings', () => M.turn(0.2 * D2R))
  }
  document.getElementById('b-jup8k').onclick = async () => {
    if (M.focus?.body !== 'Jupiter') await toJupiter()
    out.textContent = 'building the 8k texture (upscaled from the shipped 3600x1800, harness only)...'
    const img = await loadImg(PLANET_TEXTURES.Jupiter.file), c = document.createElement('canvas'); c.width = 8192; c.height = 4096; c.getContext('2d').drawImage(img, 0, 0, 8192, 4096)
    const t = mapTexture(new THREE.CanvasTexture(c), PLANET_TEXTURES.Jupiter.convention); M.view.bodies.setTexture('Jupiter', t)
    await run('Jupiter at landing, 8k texture (harness only)', () => M.turn(0.2 * D2R))
  }
}
