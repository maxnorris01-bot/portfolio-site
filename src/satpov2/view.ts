// The v2 solar system view: one pass, rendered camera-relative. The camera stays at three's origin and every object is placed at its own
// double-precision position minus the camera's (so nothing large ever reaches float32). Near and far planes are set every frame from the
// nearest and farthest things; orbit and grid lines are clipped against the near plane in doubles on the CPU and written camera-relative.
// Sun, lines and markers share the one pass, so the depth test sorts them.
import * as THREE from 'three'
import { type Pose, VFOV_DEG } from './camera'
import { GRID_RINGS_AU, SUN_RADIUS_AU, len, norm, sub, type BodyName, type Vec3, type World } from './world'
import { createBodyPasses } from './bodies'
import { createFrames, type HandOff } from './frames'
import { GRID_DIM, MARKER_FRAGMENT, MARKER_VERTEX, clipColors } from './look'
import { LINE_WHITE, RING_ALPHA, RING_ALPHA_INNER, createTail, screenOf, sstep } from './tails'
import { stripLoop } from './strips'
import { isInner, settings } from './settings'

export const CLEAR = 0x05070d
/** The planet tails' fade ends at this fraction of the target's orbit radius (0.01 gave a 0.8 s fade, the gate asks for 1 s). */
const TAIL_NEAR = 0.0005
export const SUN_COLOR = 0xffd24a
const SUN_RGB = new THREE.Color(SUN_COLOR)
export const GRID_COLOR = new THREE.Color(0x2a4466).multiplyScalar(GRID_DIM).getHex()
export const MARKER_PX = 18 // the glow quad; the core is a fixed fraction of it (look.ts)
export const SUN_MARKER_PX = 24
const RING_SEGMENTS = 256

export type Layers = { grid: boolean; orbits: boolean; markers: boolean; sun: boolean; bodies?: boolean; sky?: Backdrop | null }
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

/** A set of closed polylines (world AU doubles) drawn as segments, clipped and written camera-relative each frame. */
function lineSet(loops: Vec3[][], color: number, alphaOf?: (i: number, n: number) => number) {
  const segs = loops.reduce((n, l) => n + l.length, 0)
  const pts = new Float64Array(segs * 6), cols = new Float32Array(segs * 8), c = new THREE.Color(color)
  let k = 0, q = 0
  for (const l of loops) for (let i = 0; i < l.length; i++) {
    const a = l[i], b = l[(i + 1) % l.length]; pts.set(a, k); pts.set(b, k + 3); k += 6
    const A = (j: number) => (alphaOf ? alphaOf(j, l.length) : 1)
    cols.set([c.r, c.g, c.b, A(i), c.r, c.g, c.b, A((i + 1) % l.length)], q); q += 8
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 6), 3))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segs * 8), 4))
  const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }))
  obj.frustumCulled = false
  obj.renderOrder = 1
  return { obj, pts, cols }
}

/** Clip every segment against the plane `dot(p - cam, f) = m` and write the kept parts relative to the camera. */
function clipInto(set: ReturnType<typeof lineSet>, cam: Vec3, f: Vec3, m: number) {
  const src = set.pts, cols = set.cols, attr = set.obj.geometry.attributes.position as THREE.BufferAttribute, out = attr.array as Float32Array
  const cattr = set.obj.geometry.attributes.color as THREE.BufferAttribute, co = cattr.array as Float32Array
  let k = 0
  for (let i = 0; i < src.length; i += 6) {
    const ax = src[i] - cam[0], ay = src[i + 1] - cam[1], az = src[i + 2] - cam[2], bx = src[i + 3] - cam[0], by = src[i + 4] - cam[1], bz = src[i + 5] - cam[2]
    const da = ax * f[0] + ay * f[1] + az * f[2] - m, db = bx * f[0] + by * f[1] + bz * f[2] - m
    if (da < 0 && db < 0) continue
    const t = da / (da - db)
    if (da < 0) { out[k] = ax + (bx - ax) * t; out[k + 1] = ay + (by - ay) * t; out[k + 2] = az + (bz - az) * t } else { out[k] = ax; out[k + 1] = ay; out[k + 2] = az }
    if (db < 0) { out[k + 3] = ax + (bx - ax) * t; out[k + 4] = ay + (by - ay) * t; out[k + 5] = az + (bz - az) * t } else { out[k + 3] = bx; out[k + 4] = by; out[k + 5] = bz }
    clipColors(cols, co, i / 6, k / 6, da < 0 ? t : -1, db < 0 ? t : -1)
    k += 6
  }
  set.obj.geometry.setDrawRange(0, k / 3)
  attr.needsUpdate = true
  cattr.needsUpdate = true
}

const ringLoop = (r: number): Vec3[] => Array.from({ length: RING_SEGMENTS }, (_, i) => { const a = (i / RING_SEGMENTS) * 2 * Math.PI; return [r * Math.cos(a), 0, r * Math.sin(a)] as Vec3 })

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
  const sunMarker = marker(SUN_COLOR, SUN_MARKER_PX)
  const grid = lineSet(GRID_RINGS_AU.map(ringLoop), GRID_COLOR)
  // L3b: a flat ring on each orbit and a short tail behind the planet (tails.ts); the two innermost rings are a little fainter.
  const ringOf = (n: string) => (n === 'Mercury' || n === 'Venus' ? RING_ALPHA_INNER : RING_ALPHA)
  const orbits = world.planets.map((p) => stripLoop(p.orbit, dim(p.color), ringOf(p.name)))
  const tails = world.planets.map((p) => createTail(p.orbit, p.color, p.name))
  const markers = world.planets.map((p) => marker(p.color, MARKER_PX))
  const orbitA: Record<string, number> = {}, tailTargets: string[] = []
  for (const p of world.planets) { let lo = Infinity, hi = 0; for (const v of p.orbit) { const d = len(v); lo = Math.min(lo, d); hi = Math.max(hi, d) } orbitA[p.name] = (lo + hi) / 2 }
  scene.add(sun, sunMarker, grid.obj, ...orbits.map((o) => o.obj), ...tails.map((t) => t.obj), ...markers)
  // Lines can pass nearer the camera than any body: their vertices count for the near plane, down to a floor.
  const lineVerts = [grid, ...orbits]

  const layers: Layers = { grid: true, orbits: true, markers: true, sun: true, bodies: true }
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
      world.planets.forEach((p, i) => { const k = host && p.name !== host ? 0.05 / RING_ALPHA : 1; ;(orbits[i].obj.material as THREE.Material).opacity = k; ;(tails[i].obj.material as THREE.Material).opacity = k })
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
        if ((s === grid && !layers.grid) || (s !== grid && !layers.orbits)) continue
        if (s !== grid && frames && frames.planet === world.planets[orbits.indexOf(s as (typeof orbits)[number])].name) continue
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
      sun.visible = sunMarker.visible = layers.sun
      grid.obj.position.set(0, 0, 0)
      grid.obj.visible = layers.grid
      if (layers.grid) clipInto(grid, cam, f, near * 1.01)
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
        const tp = n === 'Moon' ? world.moon?.pos : world.planets.find((q) => q.name === n)?.pos, a = orbitA[n === 'Moon' ? 'Earth' : n]
        if (tp && a) g = Math.min(g, sstep(0, 1, Math.log(len(sub(tp, cam)) / (TAIL_NEAR * a)) / Math.log(2 / TAIL_NEAR)))
      }
      world.planets.forEach((p, i) => {
        // The active planet's orbit is drawn in its own pass, so it sorts against the sphere.
        orbits[i].obj.visible = layers.orbits && !(frames && frames.planet === p.name)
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
    /** The grid's normal in world axes (its local +Y). */
    gridNormal(): Vec3 {
      const v = new THREE.Vector3(0, 1, 0).applyQuaternion(grid.obj.quaternion)
      return [v.x, v.y, v.z]
    },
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
