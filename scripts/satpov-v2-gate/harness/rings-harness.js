// SatPOV v2 PR 5c harness (docs/satpov-v2-pr5c-rules.md, R2 to R5). Served only by `vite dev` from scripts/satpov-v2-gate/rings.mjs; never built.
// A 1280x1280 measuring view (createSolarView with bodies); the ring texture is put on through the shipped loadRingTexture and setRingTexture.
// Ring geometry (Saturn's pole, its centre) is computed here independently from astronomy-engine; pixels are read along a projected radial line.
import * as A from 'astronomy-engine'
import * as THREE from 'three'
import { createSolarView } from '/src/satpov2/view.ts'
import { computeFocusWorld, clockFrom, AU_KM } from '/src/satpov2/world.ts'
import { RING_TEXTURE, loadRingTexture } from '/src/satpov2/textures.ts'
import { landingDistance } from '/src/satpov2/camera.ts'

const W = 1280, H = 1280, VFOV = 60, D2R = Math.PI / 180, RS = 60268, R = RS / AU_KM
const time = clockFrom(location.search), T = A.MakeTime(time), ROT = A.Rotation_EQJ_ECL()
const add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), mul = (a, k) => a.map((x) => x * k)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => mul(a, 1 / Math.hypot(...a))
const mapV = (v) => { const e = A.RotateVector(ROT, new A.Vector(v.x, v.y, v.z, T)); return [e.x, e.z, -e.y] }
const C = (() => { const e = A.RotateVector(ROT, A.HelioVector(A.Body.Saturn, time)); return [e.x, e.z, -e.y] })()
const N = norm(mapV(A.RotationAxis(A.Body.Saturn, time).north)), E1 = norm(cross(N, [0, 1, 0])), E2 = cross(N, E1)
const SUN = norm(mul(C, -1)), LIT = Math.sign(dot(N, SUN)) || 1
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
view.setLayers({ grid: false, orbits: false, markers: false, sun: false })
const readAll = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return (x, y) => { const xi = Math.min(W - 1, Math.max(0, Math.round(x - 0.5))), yi = Math.min(H - 1, Math.max(0, Math.round(y - 0.5))), o = ((H - 1 - yi) * W + xi) * 4; return [b[o], b[o + 1], b[o + 2]] } }
const L = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const pass = () => view.bodies.passes.get('Saturn')
const ring = () => pass().ring
let tex = null
/** Load the shipped ring strip through the shipped code. scale: the control's radius scale (u from r / scale; harness only). nearest: no mipmaps. */
async function setup({ scale = 1, nearest = false } = {}) {
  if (!tex) { tex = await loadRingTexture(); view.bodies.setRingTexture(tex, RING_TEXTURE.r0Km, RING_TEXTURE.r1Km) }
  ring().material.uniforms.uScale.value = 1 / scale
  tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter
  tex.generateMipmaps = !nearest; tex.anisotropy = nearest ? 1 : 8; tex.needsUpdate = true
  return { loaded: !!tex, shader: ring().material.type }
}
const globeVisible = (v) => pass().globe.traverse((o) => { if (o.material) o.material.visible = v })
const ringVisible = (v) => { ring().material.visible = v }
const ringPoint = (rKm, dir = E1) => add(C, mul(dir, rKm / AU_KM))
/** Face-on read-back (R2 b, R3): camera 1.1 R above the ring point at 1.8 R, on the lit or unlit side, globe hidden. Returns luma by radius. */
function faceOn({ side = LIT, bg = 0x000000 } = {}) {
  globeVisible(false); ringVisible(true)
  const P = ringPoint(1.8 * RS), pose = { pos: add(P, mul(N, side * 1.1 * R)), target: P }
  renderer.setClearColor(bg, 1); view.render(pose); const px = readAll(); renderer.setClearColor(0x000000, 1)
  const out = []
  for (let r = 72800; r <= 141000; r += 20) { const s = proj(pose, ringPoint(r)); out.push(s ? L(px(s[0], s[1])) : null) }
  globeVisible(true)
  return out
}
/** A view at the PR 4d landing distance, ring opening `tilt` deg on the lit side, azimuth `az` deg about the pole. */
const tiltPose = (tilt, az = 0, side = LIT) => { const h = add(mul(E1, Math.cos(az * D2R)), mul(E2, Math.sin(az * D2R))), d = landingDistance(W, H) * R; return { pos: add(C, mul(add(mul(h, Math.cos(tilt * D2R)), mul(N, side * Math.sin(tilt * D2R))), d)), target: C } }
/** R4: bands along a radial line (perpendicular to the view's horizontal direction) and shimmer over 10 frames, 0.02 deg apart. */
function look(tilt) {
  globeVisible(true); ringVisible(true)
  const pose = tiltPose(tilt), az0 = 90
  view.render(tiltPose(tilt, 0)); let px = readAll()
  const line = []
  for (let r = 74000; r <= 137000; r += 30) { const s = proj(tiltPose(tilt, 0), ringPoint(r, E2)); line.push(s ? L(px(s[0], s[1])) : 0) }
  let ext = 0; const m = line.reduce((a, b) => a + b, 0) / line.length, sd = Math.sqrt(line.reduce((a, b) => a + (b - m) ** 2, 0) / line.length)
  for (let i = 1, last = line[0], dir = 0; i < line.length; i++) { const d = line[i] - last; if (Math.abs(d) >= 4) { const nd = Math.sign(d); if (nd !== dir && dir !== 0) ext++; dir = nd; last = line[i] } }
  ringVisible(false); view.render(tiltPose(tilt, az0)); const bgpx = readAll(); ringVisible(true)
  const frames = []
  // amendment 3: the ring opening steps 0.02 deg per frame (an azimuth step leaves a radius-only ring's image unchanged)
  for (let k = 0; k < 10; k++) { view.render(tiltPose(tilt + 0.02 * k, az0)); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); frames.push(b) }
  let s = 0, n = 0
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const o = ((H - 1 - y) * W + x) * 4, f0 = frames[0], g = bgpx(x + 0.5, y + 0.5)
    if (L(g) > 12) continue // amendment 3: ring pixels only over the clear background (not over the globe)
    if (Math.abs(f0[o] - g[0]) + Math.abs(f0[o + 1] - g[1]) + Math.abs(f0[o + 2] - g[2]) <= 8) continue
    let a = 0; for (let k = 1; k < 10; k++) { const p = frames[k - 1], q = frames[k]; a += Math.abs(L([q[o], q[o + 1], q[o + 2]]) - L([p[o], p[o + 1], p[o + 2]])) }
    s += a / 9; n++
  }
  return { tilt, extrema: ext, sd: +sd.toFixed(1), shimmer: +(s / Math.max(1, n)).toFixed(2), ringPixels: n }
}
/** R4 edge-on (opening 0.2 deg): ring beyond both limbs, and the globe 0.3 R above its centre unchanged by the ring. */
function edgeOn() {
  globeVisible(true); ringVisible(true)
  const pose = tiltPose(0.2), f = norm(sub(pose.target, pose.pos)), side = norm(cross(f, N))
  view.render(pose); const px = readAll()
  const limb = [1, -1].map((sg) => { const s = proj(pose, ringPoint(1.8 * RS, mul(side, sg))); return s ? L(px(s[0], s[1])) : null })
  const gp = add(C, add(mul(N, 0.3 * R), mul(f, -Math.sqrt(1 - 0.09) * R))), sg = proj(pose, gp), withRing = L(px(sg[0], sg[1]))
  ringVisible(false); view.render(pose); const px2 = readAll(); const noRing = L(px2(sg[0], sg[1])); ringVisible(true)
  return { ringBeyondLimbs: limb.map((v) => +v.toFixed(1)), globeWithRing: +withRing.toFixed(1), globeNoRing: +noRing.toFixed(1) }
}
/** Amendment 3: the unlit face at a 30 deg opening, landing distance, globe shown (for the before/after screenshots). */
function unlitView() { globeVisible(true); ringVisible(true); view.render(tiltPose(30, 0, -LIT)); return true }
window.I = { setup, faceOn, look, edgeOn, unlitView, lit: LIT }
