// The v2 solar system view: one pass, rendered camera-relative. The camera stays at three's origin and every object is placed at its own
// double-precision position minus the camera's (so nothing large ever reaches float32). Near and far planes are set every frame from the
// nearest and farthest things; orbit lines are clipped against the near plane in doubles on the CPU and written camera-relative.
// Sun, lines and markers share the one pass, so the depth test sorts them.
import { arcsFrom, pathFade, refine } from './smoothline'
import { sunTint, tintHex } from './suntint'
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
export const SUN_COLOR = tintHex(0xffd24a) // A7 (M2): the whole-system Sun and its marker carry the Sun tint
const SUN_RGB = new THREE.Color(SUN_COLOR)
export const MARKER_PX = 18 // the glow quad; the core is a fixed fraction of it (look.ts)
export const SUN_MARKER_PX = 24

export type Layers = { orbits: boolean; markers: boolean; sun: boolean; bodies?: boolean; sky?: Backdrop | null }
/** The L2 star backdrop (a lazy module, backdrop.ts): drawn first, from the view's orientation only. */
type Backdrop = { draw(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, g: number): void; tap?(x: number, y: number, type: string): boolean }
/** PR 3: `bodies` adds the per-body frames and passes (globes, rings, the planet's own orbit line, the Moon). */
export type ViewOptions = { bodies?: boolean }

/** A constant-size, soft-edged round point (size in CSS px, times the pixel ratio). */
function marker(color: number, px: number) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3))
  const c = new THREE.Color(color)
  const m = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: px }, uDim: { value: 0 }, uColor: { value: new THREE.Vector3(c.r, c.g, c.b) } },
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

  const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshBasicMaterial({ color: SUN_COLOR }))
  sun.scale.setScalar(SUN_RADIUS_AU)
  sun.frustumCulled = false
  // B4 (U1): the procedural surface and corona (sun.ts) arrive with the backdrop's lazy chunk (`setSunLook`); until then the Sun is the flat disc.
  let sunFx: ((pos: THREE.Vector3, q: THREE.Quaternion, px: number, on: boolean, ms?: number, earth?: readonly [number, number, number]) => void) | null = null
  const sunMarker = marker(SUN_COLOR, SUN_MARKER_PX)
  const earthPos = world.planets.find((p) => p.name === 'Earth')?.pos // A6 (R3): the Sun's map is oriented from the viewer's date and the direction to Earth
  // L3b: a flat ring on each orbit and a short tail behind the planet (tails.ts); the two innermost rings are a little fainter.
  const ringOf = (n: string) => (n === 'Mercury' || n === 'Venus' ? RING_ALPHA_INNER : RING_ALPHA)
  const orbits = world.planets.map((p) => stripLoop(p.orbit, dim(p.color), ringOf(p.name)))
  const tails = world.planets.map((p) => createTail(p.orbit, p.color, p.name))
  const markers = world.planets.map((p) => marker(p.color, MARKER_PX))
  const orbitA: Record<string, number> = { Sun: 40 }, tailTargets: string[] = [], dimK = world.planets.map(() => 1)
  let orbitAllow: string[] | null = null // O1: the planets whose orbit lines (and tails) may show; null = the whole-system rule
  for (const p of world.planets) { let lo = Infinity, hi = 0; for (const v of p.orbit) { const d = len(v); lo = Math.min(lo, d); hi = Math.max(hi, d) } orbitA[p.name] = (lo + hi) / 2 }
  scene.add(sun, sunMarker, ...orbits.map((o) => o.obj), ...tails.map((t) => t.obj), ...markers)
  // Lines can pass nearer the camera than any body: their vertices count for the near plane, down to a floor.
  const lineVerts = [...orbits]

  const layers: Layers = { orbits: true, markers: true, sun: true, bodies: true }
  // PR 3: frames and body passes, only when asked for (the PR 2 view is unchanged without them).
  const frames = opts.bodies && world.moon ? createFrames(world) : null
  const bodies = frames ? createBodyPasses(world, frames, scene, MARKER_PX * pixelRatio, dim) : null
  if (bodies) for (const m of markers) m.visible = false
  let events: HandOff[] = [], lastPose: Pose | null = null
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
    /** O1: with a focus or a selection, only these planets' orbit lines (and tails) are drawn: the focused object's and those of the bodies it goes round. null: every planet, as in the whole-system view. */
    setOrbitAllow(names: string[] | null) { orbitAllow = names },
    /** DEV (the orbit gate reads it): the planet orbit lines drawn now, in the solar pass and in the focused planet's own pass, and the moon lines. */
    drawnOrbits: import.meta.env.DEV ? () => ({ planets: world.planets.filter((_, i) => orbits[i].obj.visible).map((p) => p.name as string), ...(bodies ? bodies.drawn!() : { own: [] as string[], moons: [] as string[] }) }) : undefined,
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
      lastPose = pose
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
      camera.up.set(...(pose.up ?? [0, 1, 0]))
      camera.lookAt(f[0], f[1], f[2])
      camera.updateMatrixWorld()

      const rel = (p: Vec3) => sub(p, cam)
      sun.position.set(...rel([0, 0, 0]))
      sunMarker.position.copy(sun.position)
      sun.visible = sunMarker.visible = layers.sun
      sunFx?.(sun.position, camera.quaternion, (SUN_RADIUS_AU / Math.max(len(rel([0, 0, 0])), 1e-12)) * (renderer.getSize(new THREE.Vector2()).y / 2) / Math.tan((fov * Math.PI) / 360), layers.sun, world.time.getTime(), earthPos) // the corona fades in from 12 px radius (none at the whole-system scale)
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
        const hide = !!orbitAllow && !orbitAllow.includes(p.name), op = hide ? 0 : dimK[i] * (tailTargets.includes(p.name) ? 1 : g); (orbits[i].obj.material as THREE.Material).opacity = op
        orbits[i].obj.visible = layers.orbits && op > 0.002 && !(frames && frames.planet === p.name)
        if (orbits[i].obj.visible) { const st = isInner(p.name) ? settings.inner : settings.outer; orbits[i].style(st.thick, st.bright, ratio, dev); orbits[i].write(cam, f, near * 1.01, scr, sz.x, sz.y) }
        // Planet tails belong to the solar-system view: every planet's tail is multiplied by `g` (below), which is 0 in a focus view.
        const r = tails[i].update(cam, f, scr, orbits[i].obj.visible, dev, ratio, hide ? 0 : g)
        if (!orbits[i].obj.visible) tailInfo[p.name] = { r, fade: g }
        markers[i].position.set(...rel(p.pos))
        markers[i].visible = layers.markers && !bodies
      })
      if (!bodies) { renderer.render(scene, camera); return }
      bodies.placeAttachments(cam, layers.markers, layers.bodies === false ? sz.y / 2 / Math.tan((fov * Math.PI) / 360) : 0, sz.y / 2 / Math.tan((fov * Math.PI) / 360))
      renderer.autoClear = false
      renderer.clear()
      layers.sky?.draw(renderer, camera, g)
      renderer.render(scene, camera)
      bodies.render(renderer, camera, pose, { orbits: layers.orbits, bodies: layers.bodies !== false, vfh: layers.bodies === false, markers: layers.markers, tails: tailInfo })
      renderer.autoClear = true
    },
    /** PR 3: the hand-offs of the last render, the frames and the body passes (null without `bodies`). */
    get events() { return events },
    /** The pose of the last render: the camera everything under the engine was drawn with (the names follow it, so they sit on what is drawn). */
    get lastPose() { return lastPose },
    /** PR 4: the vertical field of view, degrees. */
    get fov() { return fov },
    setFov(deg: number) { fov = deg },
    frames,
    bodies,
    /** The backdrop chunk gives the Sun its surface and corona (sun.ts's attachSun). */
    /** A3: the Sun photograph's credit line once it has loaded (null before, or if it failed), and a hook the page sets to refresh its credit. */
    sunPhoto: null as string | null,
    /** A7 (M2): the Sun's colour multiplier, handed to the backdrop chunk's Sun surface. */
    sunTint,
    onSunPhoto: undefined as (() => void) | undefined,
    setSunLook(attach: (s: THREE.Mesh, sc: THREE.Scene, rAU: number) => NonNullable<typeof sunFx>) { sunFx = attach(sun, scene, SUN_RADIUS_AU) },
    /** The orbit lines and their tails (the gate reads and dims them). */
    parts: { orbits, tails },
    /** The view-dependent line refinement (A15), for the craft layer (a lazy chunk that must not import smoothline itself, or the module becomes a chunk of its own and the main chunk grows by its preload). */
    refine, arcsFrom, pathFade,
    /** DEV (the A15 gate): the body passes (their own-pass lines keep the vertices they drew last). */
    get bodiesDev() { return import.meta.env.DEV ? bodies : null },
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
