// SatPOV v2 C1 harness (not shipped; served by `vite dev` from scripts/satpov-v2-gate/skybright.mjs): the old tool's bare engine (v1, read only import) and v2's mount, each in a 1280 x 720 box at pixel ratio 1,
// so the star sky of each can be measured under the same direction, field of view, canvas size and pixel ratio.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom } from '/src/satpov2/world.ts'
import { axesAt } from '/src/satpov2/earthaxes.ts'
import { GlobeEngine } from '/src/globe/engine.ts'
import { loadObjects } from '/src/globe/data.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), time = clockFrom(location.search), axes = axesAt(time)
window.__T = 0
const v1box = document.getElementById('v1'), v2box = document.getElementById('v2')
const renderer = new THREE.WebGLRenderer({ antialias: true })
const M = mountSolarView(v2box, renderer, time, 1, { now: () => window.__T, earthHandoff: false, textures: false, topNav: false })
window.M = M
window.axes = axes
// v2's sky layer, recorded: the camera and g of each draw; `skyOnly` draws just the sky again into the canvas, as that view's frame would have it
let last = null, skyLayer = null
function hook() {
  const s = M.view.layers.sky
  if (!s || s === skyLayer) return !!s
  skyLayer = s; const draw = s.draw.bind(s)
  s.draw = (r, camera, g) => { last = { camera, g }; return draw(r, camera, g) }
  s.drawRaw = draw
  return true
}
window.V2 = {
  ready: () => hook(),
  frame() { for (let i = 0; i < 3; i++) { window.__T += 16; M.draw() } return last && { g: last.g, fov: last.camera.fov, aspect: last.camera.aspect } },
  /** the sky of the last frame alone, on the canvas (everything else cleared) */
  skyOnly() { const r = M.view.renderer; r.autoClear = true; r.clear(); r.autoClear = false; skyLayer.drawRaw(r, last.camera, last.g); r.autoClear = true; return { g: last.g, fov: last.camera.fov } },
  /** the sky alone, seen by a camera with this forward and up (v2's scene axes) at this field of view: the focus factor g and everything else are the last frame's */
  skyWith(f, u, fov, aspect) {
    const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100), m = new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(...f), new THREE.Vector3(...u))
    cam.quaternion.setFromRotationMatrix(m); cam.updateMatrixWorld()
    const r = M.view.renderer; r.autoClear = true; r.clear(); r.autoClear = false; skyLayer.drawRaw(r, cam, last.g); r.autoClear = true
    return { g: last.g }
  },
  /** the camera's forward direction in v2's axes */
  dir() { const d = new THREE.Vector3(); last.camera.getWorldDirection(d); return d.toArray() },
  canvas: () => M.view.renderer.domElement,
}
// ---- v1 ----
let engine = null, objects = []
window.V1 = {
  async ready() {
    if (engine) return true
    const file = await loadObjects('current'); objects = file.objects
    engine = new GlobeEngine(v1box, '/textures/earth-day-2k.jpg', { onTick() {}, onPick() {} }, '/textures/earth-night-2k.jpg')
    engine.setClock({ kind: 'frozen', speed: 1, atMs: time.getTime() }, true)
    engine.setCatalog(objects)
    window.engine = engine
    return true
  },
  engine: () => engine,
  names: () => objects.map((o) => o.name),
  canvas: () => v1box.querySelector('canvas'),
}

// ---- v1 control: a satellite (ISS), looking out, a field of view and a direction (engine axes) ----
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const fwd = () => new THREE.Vector3(0, 0, -1).applyQuaternion(engine.povCamera.quaternion) // the satellite view's own camera (private in the engine; read here by the harness)
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180 / Math.PI
Object.assign(window.V1, {
  async pov(name = 'ISS (ZARYA)') {
    const i = objects.findIndex((o) => o.name.startsWith(name)); engine.enterPov(i); engine.setPovPreset('out'); await sleep(1500); return i
  },
  fov: () => engine.povInfo().fov,
  /** Zoom to a field of view (deg): out to the cap first, then in by the ratio. */
  async setFov(target) {
    engine.povZoom(4); await sleep(300); const cap = engine.povInfo().fov
    if (target < cap - 1e-6) { engine.povZoom(target / cap); await sleep(300) }
    return engine.povInfo().fov
  },
  dir: () => fwd().toArray(),
  /** the same direction in J2000 axes (the engine's own conversion: the stars' frame), then in v2's scene axes (the backdrop's toScene) */
  /** the satellite view's forward and up as v2 scene vectors (the same frame the stars are turned by) */
  basisV2() {
    const q = engine.povCamera.quaternion, conv = (v) => { const j = engine.space.sceneToJ2000Dir(v.toArray()); return window.__sky.toScene(j[0], j[1], j[2]) }
    return { f: conv(new THREE.Vector3(0, 0, -1).applyQuaternion(q)), u: conv(new THREE.Vector3(0, 1, 0).applyQuaternion(q)) }
  },
  dirV2: () => { const j = engine.space.sceneToJ2000Dir(fwd().toArray()); return window.__sky.toScene(j[0], j[1], j[2]) },
  /** Turn the view to a direction (unit, engine axes) with the pov nudge, by its measured response; returns the error, degrees. */
  async look(D) {
    const T = new THREE.Vector3(...D).normalize()
    const probe = async (yaw, pitch) => { const d0 = fwd(); engine.povNudge(yaw, pitch); await sleep(120); const d1 = fwd(); engine.povNudge(-yaw, -pitch); await sleep(120); return d1.sub(d0).multiplyScalar(180 / Math.PI / (yaw || pitch)) }
    let err = 99
    for (let it = 0; it < 8 && err > 0.05; it++) {
      const d = fwd(), ey = await probe(2, 0), ep = await probe(0, 2), want = T.clone().sub(d)
      // solve want = ey * dyaw + ep * dpitch in the least squares sense
      const a = ey.dot(ey), b = ey.dot(ep), c = ep.dot(ep), r1 = ey.dot(want), r2 = ep.dot(want), det = a * c - b * b
      if (Math.abs(det) < 1e-12) break
      engine.povNudge((r1 * c - r2 * b) / det, (a * r2 - b * r1) / det); await sleep(200)
      err = ang(fwd(), T)
    }
    return err
  },
  /** the Sun, Moon and planet sprites the satellite view draws (v2 draws its own planets as separate objects, so the sky comparison leaves them out) */
  /** v1 loads its Milky Way glow only after its Gaia tile index is ready; the gate's bucket stub has no such index, so the glow is asked for here (the engine's own private loader, the same atlas). */
  async glowOn() { if (!engine.glowShown) { await engine.loadGlow(engine.space, 'https://satellite-conjunction-screening.fly.storage.tigris.dev/stars/v1'); await sleep(500) } return engine.glowShown },
  bodies(on) { engine.space.bodies.group.visible = on; return on },
  glow: () => { const g = engine.space.glow?.mesh; return g ? { visible: g.visible, gain: g.material.uniforms?.gain?.value ?? null } : null },
  sky: () => { const u = engine.space?.starField?.starMaterial?.uniforms; return { uniforms: u && Object.fromEntries(Object.entries(u).map(([k, v]) => [k, +(+v.value).toFixed(4)])), info: engine.povInfo().sky.stars } },
})
