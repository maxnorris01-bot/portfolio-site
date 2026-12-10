// The v2 solar system view: one pass, rendered camera-relative. The camera stays at three's origin and every object is placed at its own
// double-precision position minus the camera's (so nothing large ever reaches float32). Near and far planes are set every frame from the
// nearest and farthest things; orbit lines are clipped against the near plane in doubles on the CPU and written camera-relative.
// Sun, lines and markers share the one pass, so the depth test sorts them.
import * as THREE from 'three'
import { type Pose, VFOV_DEG } from './camera'
import { SUN_RADIUS_AU, len, norm, sub, type BodyName, type Vec3, type World } from './world'
import { createBodyPasses } from './bodies'
import { createFrames, type HandOff } from './frames'
import { MARKER_FRAGMENT, MARKER_VERTEX } from './look'
import { LINE_WHITE, RING_ALPHA, RING_ALPHA_INNER, createTail, screenOf, sstep } from './tails'
import { stripLoop } from './strips'
import { isInner, settings } from './settings'

export const CLEAR = 0x05070d
/** The planet tails' fade ends at this fraction of the target's orbit radius (0.01 gave a 0.8 s fade, the gate asks for 1 s). */
const TAIL_NEAR = 0.0005
export const SUN_COLOR = 0xffd24a
const SUN_RGB = new THREE.Color(SUN_COLOR)
export const MARKER_PX = 18 // the glow quad; the core is a fixed fraction of it (look.ts)
export const SUN_MARKER_PX = 24

export type Layers = { orbits: boolean; markers: boolean; sun: boolean; bodies?: boolean; sky?: Backdrop | null }
/** The L2 star backdrop (a lazy module, backdrop.ts): drawn first, from the view's orientation only. */
type Backdrop = { draw(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, g: number): void }
/** PR 3: `bodies` adds the per-body frames and passes (globes, rings, the planet's own orbit line, the Moon). */
export type ViewOptions = { bodies?: boolean }

/** A constant-size, soft-edged round point (size in CSS px, times the pixel ratio). */
function marker(color: number, px: number) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3))
  const c = new THREE.Color(color)
  const m = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: px }, uColor: { value: new THREE.Vector3(c.r, c.g, c.b) } },
    transparent: true,
    depthWrite: false,
    vertexShader: MARKER_VERTEX,
    fragmentShader: MARKER_FRAGMENT,
  })
  const p = new THREE.Points(g, m)
  p.frustumCulled = false
  p.renderOrder = 2
  return p
}

/** The view draws with a renderer its owner creates and releases (the page owns the one WebGL context). */
export function createSolarView(renderer: THREE.WebGLRenderer, world: World, pixelRatio = 1, opts: ViewOptions = {}) {
  renderer.setPixelRatio(pixelRatio)
  renderer.setClearColor(CLEAR, 1)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(VFOV_DEG, 1, 1e-6, 1e3)
  const dim = (c: number) => new THREE.Color(c).lerp(new THREE.Color(1, 1, 1), LINE_WHITE).getHex()

  // B4 (U1): a procedural surface (no image files): granulation from layered 3D value noise on the sphere, limb darkening (linear law, u = 0.6) with a slight
  // reddening at the limb, and a soft corona on a camera-facing quad just outside the limb. No sunspots (that would be invented data).
  const sunMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: SUN_RGB.clone() } },
    vertexShader: 'varying vec3 vO; varying vec3 vN; varying vec3 vP; void main(){ vO = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform vec3 uColor; varying vec3 vO; varying vec3 vN; varying vec3 vP;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        float mu = clamp(dot(normalize(vN), normalize(-vP)), 0.0, 1.0);
        float n = 0.5 * vn(vO * 38.0) + 0.3 * vn(vO * 95.0) + 0.2 * vn(vO * 230.0);
        float limb = 1.0 - 0.6 * (1.0 - mu);
        float gran = 1.0 + 0.55 * (n - 0.5) * (0.5 + 0.5 * mu);
        vec3 c = uColor * limb * gran;
        c *= mix(vec3(1.0, 0.82, 0.62), vec3(1.0), pow(mu, 0.4));
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), sunMat)
  sun.scale.setScalar(SUN_RADIUS_AU)
  sun.frustumCulled = false
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uAmt; varying vec2 vUv;
      void main(){ float r = length(vUv) * 4.0; if (r <= 1.0) discard;
        float g = (0.34 * exp(-(r - 1.0) * 3.5) + 0.06 / (r * r)) * (1.0 - smoothstep(2.4, 4.0, r));
        gl_FragColor = vec4(vec3(1.0, 0.8, 0.45) * g * uAmt, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), coronaMat)
  corona.scale.setScalar(SUN_RADIUS_AU * 4)
  corona.frustumCulled = false
  corona.renderOrder = 2
  const sunMarker = marker(SUN_COLOR, SUN_MARKER_PX)
  // L3b: a flat ring on each orbit and a short tail behind the planet (tails.ts); the two innermost rings are a little fainter.
  const ringOf = (n: string) => (n === 'Mercury' || n === 'Venus' ? RING_ALPHA_INNER : RING_ALPHA)
  const orbits = world.planets.map((p) => stripLoop(p.orbit, dim(p.color), ringOf(p.name)))
  const tails = world.planets.map((p) => createTail(p.orbit, p.color, p.name))
  const markers = world.planets.map((p) => marker(p.color, MARKER_PX))
  const orbitA: Record<string, number> = { Sun: 40 }, tailTargets: string[] = [], dimK = world.planets.map(() => 1)
  for (const p of world.planets) { let lo = Infinity, hi = 0; for (const v of p.orbit) { const d = len(v); lo = Math.min(lo, d); hi = Math.max(hi, d) } orbitA[p.name] = (lo + hi) / 2 }
  scene.add(sun, corona, sunMarker, ...orbits.map((o) => o.obj), ...tails.map((t) => t.obj), ...markers)
  // Lines can pass nearer the camera than any body: their vertices count for the near plane, down to a floor.
  const lineVerts = [...orbits]

  const layers: Layers = { orbits: true, markers: true, sun: true, bodies: true }
  // PR 3: frames and body passes, only when asked for (the PR 2 view is unchanged without them).
  const frames = opts.bodies && world.moon ? createFrames(world) : null
  const bodies = frames ? createBodyPasses(world, frames, scene, MARKER_PX * pixelRatio, dim) : null
  if (bodies) for (const m of markers) m.visible = false
  let events: HandOff[] = []
  // PR 4: the vertical field of view can change (v2 meets the globe engine's 40 degrees at the Earth hand-off).
  let fov: number = VFOV_DEG
  let ratio = pixelRatio
  const setMarkerSize = () => {
    for (const m of markers) (m.material as THREE.ShaderMaterial).uniforms.uSize.value = MARKER_PX * ratio
    ;(sunMarker.material as THREE.ShaderMaterial).uniforms.uSize.value = SUN_MARKER_PX * ratio
    bodies?.setMarkerSize(MARKER_PX * ratio)
  }
  setMarkerSize()

  return {
    renderer,
    world,
    layers,
    setLayers(l: Partial<Layers>) { Object.assign(layers, l) },
    /** The planets the camera is flying to, from or focused on (none: the solar-system view): their distance sets the fade of every planet tail. */
    setTailTargets(names: string[]) { tailTargets.length = 0; tailTargets.push(...names) },
    /** Show moons: the other planets' orbit lines and tails, and the focused planet's own line, drop to 0.05 opacity (null: all back to normal). */
    setDimOthers(host: string | null) {
      bodies?.setDimOwn(host)
      world.planets.forEach((p, i) => { const k = host && p.name !== host ? 0.05 / RING_ALPHA : 1; dimK[i] = k; ;(tails[i].obj.material as THREE.Material).opacity = k })
    },
    setSize(w: number, h: number, pr = ratio) {
      ratio = pr
      renderer.setPixelRatio(pr)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      setMarkerSize()
    },
    /** Draw the world from a pose (heliocentric AU doubles). */
    render(pose: Pose) {
      const cam = pose.pos, f = norm(sub(pose.target, cam))
      events = frames ? frames.update(cam) : []
      // With frames, the active planet (and the Moon with it) are drawn in their own passes: they do not set the solar pass's near plane.
      const own = (n: BodyName) => !!frames && (frames.planet === n || (n === 'Moon' && frames.planet === 'Earth'))
      let dBody = len(cam) - SUN_RADIUS_AU
      for (const p of world.planets) if (!own(p.name)) dBody = Math.min(dBody, len(sub(p.pos, cam)))
      if (world.moon && frames && !own('Moon')) dBody = Math.min(dBody, len(sub(world.moon.pos, cam)))
      dBody = Math.max(dBody, 1e-9)
      let dLine = Infinity
      for (const s of lineVerts) {
        if (!layers.orbits) continue
        if (frames && frames.planet === world.planets[orbits.indexOf(s as (typeof orbits)[number])].name) continue
        const a = s.pts
        for (let i = 0; i < a.length; i += 6) dLine = Math.min(dLine, Math.hypot(a[i] - cam[0], a[i + 1] - cam[1], a[i + 2] - cam[2]))
      }
      const near = 0.4 * Math.min(dBody, Math.max(dLine, 0.05 * dBody))
      camera.fov = fov
      camera.near = near
      camera.far = len(cam) + 60
      camera.updateProjectionMatrix()
      camera.position.set(0, 0, 0)
      camera.up.set(0, 1, 0)
      camera.lookAt(f[0], f[1], f[2])
      camera.updateMatrixWorld()

      const rel = (p: Vec3) => sub(p, cam)
      sun.position.set(...rel([0, 0, 0]))
      sunMarker.position.copy(sun.position)
      sun.visible = sunMarker.visible = corona.visible = layers.sun
      corona.position.copy(sun.position); corona.quaternion.copy(camera.quaternion)
      { const sy = renderer.getSize(new THREE.Vector2()).y, px = (SUN_RADIUS_AU / Math.max(len(rel([0, 0, 0])), 1e-12)) * (sy / 2) / Math.tan((fov * Math.PI) / 360)
        coronaMat.uniforms.uAmt.value = Math.min(1, Math.max(0, (px - 12) / 40)) } // none at the whole-system scale (U5): the Sun there is unchanged
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
      const sz = renderer.getSize(new THREE.Vector2()), scr = screenOf(camera, sz.x, sz.y), dev: [number, number] = [sz.x * ratio, sz.y * ratio]
      // Settings, every frame: the planet markers by inner or outer, the Sun's size and brightness.
      world.planets.forEach((p, i) => { ;(markers[i].material as THREE.ShaderMaterial).uniforms.uSize.value = MARKER_PX * ratio * (isInner(p.name) ? settings.markerInner : settings.markerOuter) })
      const su = (sunMarker.material as THREE.ShaderMaterial).uniforms
      su.uSize.value = SUN_MARKER_PX * ratio * settings.sunSize
      su.uColor.value.set(SUN_RGB.r * settings.sunBright, SUN_RGB.g * settings.sunBright, SUN_RGB.b * settings.sunBright)
      bodies?.applyMarkers()
      const tailInfo: Record<string, { r: number; fade: number }> = {}
      // g: 1 with no target (whole-system and inner-system zoom), falling with the log of the camera's distance d to the flight or focus target, from 1 at d = 2a to 0 at d = TAIL_NEAR * a
      // (a: the target planet's orbit radius; for the Moon, Earth's), then smoothstep.
      let g = 1
      for (const n of tailTargets) {
        const tp = n === 'Moon' ? world.moon?.pos : n === 'Sun' ? ([0, 0, 0] as Vec3) : world.planets.find((q) => q.name === n)?.pos, a = orbitA[n === 'Moon' ? 'Earth' : n]
        if (tp && a) g = Math.min(g, sstep(0, 1, Math.log(len(sub(tp, cam)) / (TAIL_NEAR * a)) / Math.log(2 / TAIL_NEAR)))
      }
      world.planets.forEach((p, i) => {
        // The active planet's orbit is drawn in its own pass, so it sorts against the sphere.
        // B3 (O1): the planets that are not the focus (or the flight's ends) have their orbit lines faded out with the same smooth fade as the tails (g), and back in on the whole-system view.
        const op = dimK[i] * (tailTargets.includes(p.name) ? 1 : g); (orbits[i].obj.material as THREE.Material).opacity = op
        orbits[i].obj.visible = layers.orbits && op > 0.002 && !(frames && frames.planet === p.name)
        if (orbits[i].obj.visible) { const st = isInner(p.name) ? settings.inner : settings.outer; orbits[i].style(st.thick, st.bright, ratio, dev); orbits[i].write(cam, f, near * 1.01) }
        // Planet tails belong to the solar-system view: every planet's tail is multiplied by `g` (below), which is 0 in a focus view.
        const r = tails[i].update(cam, f, scr, orbits[i].obj.visible, dev, ratio, g)
        if (!orbits[i].obj.visible) tailInfo[p.name] = { r, fade: g }
        markers[i].position.set(...rel(p.pos))
        markers[i].visible = layers.markers && !bodies
      })
      if (!bodies) { renderer.render(scene, camera); return }
      bodies.placeAttachments(cam, layers.markers)
      renderer.autoClear = false
      renderer.clear()
      layers.sky?.draw(renderer, camera, g)
      renderer.render(scene, camera)
      bodies.render(renderer, camera, pose, { orbits: layers.orbits, bodies: layers.bodies !== false, markers: layers.markers, tails: tailInfo })
      renderer.autoClear = true
    },
    /** PR 3: the hand-offs of the last render, the frames and the body passes (null without `bodies`). */
    get events() { return events },
    /** PR 4: the vertical field of view, degrees. */
    get fov() { return fov },
    setFov(deg: number) { fov = deg },
    frames,
    bodies,
    /** The orbit lines and their tails (the gate reads and dims them). */
    parts: { orbits, tails },
    attach: (body: BodyName, color: number, px: number, offset?: Vec3) => bodies!.attach(body, color, px * ratio, offset),
    dispose() {
      bodies?.dispose()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | undefined
        mat?.dispose()
      })
    },
  }
}
export type SolarView = ReturnType<typeof createSolarView>
