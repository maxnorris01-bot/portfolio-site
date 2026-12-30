// SatPOV v2 body passes (PR 3). One scene per body in that body's radii, origin its centre, drawn after the solar pass with the depth
// buffer cleared: a placeholder globe (plain lit sphere, a faint latitude/longitude graticule and a tint, so orientation and spin are
// visible), Saturn's rings, the planet's own orbit line (clipped against the near plane in doubles) and the body's marker. Everything that
// must hide something else shares the one pass. Earth's scene also holds the Moon while the Moon frame is not active; the Moon's own scene
// is drawn last when it is. Objects are placed camera-relative from doubles every frame.
import * as THREE from 'three'
import type { Frames, FrameId } from './frames'
import { EARTH_FRAGMENT_SHADER, EARTH_VERTEX_SHADER } from '../globe/daynight'
import { axesAt } from './earthaxes'
import { RING_ALPHA, createTail, screenOf } from './tails'
import { stripLoop } from './strips'
import { arcsFrom } from './smoothline'
import { isInner, settings } from './settings'
import { AMBIENT, KEY_LIGHT, MARKER_FRAGMENT, MARKER_VERTEX, orbitAlpha, softLambert } from './look'
import { AU_KM, len, mul, norm, sub, type BodyName, type Orientation, type Vec3, type World } from './world'

export const BODY_TINT: Record<BodyName, number> = {
  Mercury: 0x9a9088, Venus: 0xd9b46a, Earth: 0x4f7fb8, Mars: 0xb8603c, Jupiter: 0xc9a27a, Saturn: 0xd6c48a, Uranus: 0x8fd0d4, Neptune: 0x4f6fd0, Moon: 0xa8a8a8,
}
export const RING_COLOR = 0x8c7c68
const RING_IN = 1.24, RING_OUT = 2.27
// PR 5c: the textured ring's shader (docs/satpov-v2-pr5c-rules.md). Radius comes from the fragment's ring-plane position (u = (r - r0)/(r1 - r0));
// alpha = 1 - (1 - alpha_n)^(1/mu) (Beer-Lambert along the slant path, mu = |n.v| floored at 0.02 so edge-on stays a line); the unlit face
// (Sun and camera on opposite sides) is light scattered through the layer (amendment 3): composite luminance 0.25 x max(f, 0.08) with
// f = 2e tau_s exp(-2 tau_s), tau_s = tau_n / mu, in the lit hue at fixed luminance; so the dense B ring is darker there than the A and C rings.
const RING_VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const RING_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec3 uNormal;
uniform vec3 uSun;
uniform float uR0;
uniform float uR1;
uniform float uScale;
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  float u = (length(vLocal.xy) * uScale - uR0) / (uR1 - uR0);
  vec4 t = texture2D(map, vec2(u, 0.5));
  if (u < 0.0 || u > 1.0) discard;
  float nv = dot(uNormal, normalize(cameraPosition - vWorld));
  float mu = max(0.02, abs(nv));
  float T = 1.0 - t.a;
  float a = 1.0 - pow(max(T, 1e-6), 1.0 / mu);
  bool lit = (dot(uNormal, uSun) >= 0.0) == (nv >= 0.0);
  float ts = -log(max(T, 1e-6)) / mu;
  float f = max(0.08, 5.43656 * ts * exp(-2.0 * ts)); // amendment 4: floor 0.08, so the B ring is dim, not near black
  vec3 hue = t.rgb / max(1e-3, dot(t.rgb, vec3(0.2126, 0.7152, 0.0722)));
  vec3 unlit = min(vec3(1.0), 0.25 * f * hue / max(a, 1e-3));
  gl_FragColor = vec4(lit ? t.rgb : unlit, a);
  #include <colorspace_fragment>
}`

/** A constant-size soft point (as the solar markers). */
const WHITE3 = new THREE.Vector3(1, 1, 1)
export function pointMarker(color: number, px: number) {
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
  p.userData.c0 = new THREE.Vector3(c.r, c.g, c.b)
  p.frustumCulled = false
  p.renderOrder = 2
  return p
}

const basisQuat = (o: Orientation) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(...(o.basis.map((v) => new THREE.Vector3(...v)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3])))

function graticule() {
  const s: number[] = [], N = 96, r = 1.003
  const pt = (la: number, lo: number) => [r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo)]
  for (let la = -60; la <= 60; la += 30) for (let i = 0; i < N; i++) s.push(...pt((la * Math.PI) / 180, (i / N) * 2 * Math.PI), ...pt((la * Math.PI) / 180, ((i + 1) / N) * 2 * Math.PI))
  for (let lo = 30; lo < 360; lo += 30) for (let i = 0; i < N / 2; i++) s.push(...pt(-Math.PI / 2 + (i / (N / 2)) * Math.PI, (lo * Math.PI) / 180), ...pt(-Math.PI / 2 + ((i + 1) / (N / 2)) * Math.PI, (lo * Math.PI) / 180))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(s, 3))
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }))
  // The prime meridian (local +X), brighter, so the spin is visible.
  const pm: number[] = []
  for (let i = 0; i < N / 2; i++) pm.push(...pt(-Math.PI / 2 + (i / (N / 2)) * Math.PI, 0), ...pt(-Math.PI / 2 + ((i + 1) / (N / 2)) * Math.PI, 0))
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pm, 3))
  const prime = new THREE.LineSegments(pg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }))
  lines.frustumCulled = prime.frustumCulled = false
  return [lines, prime]
}

function globe(name: BodyName, o: Orientation) {
  const mat = new THREE.MeshLambertMaterial({ color: BODY_TINT[name] })
  softLambert(mat) // L3: a smooth terminator and a low ambient floor (look.ts)
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), mat)
  m.quaternion.copy(basisQuat(o))
  m.add(...graticule())
  m.frustumCulled = false
  return m
}


type Attachment = { body: BodyName; offset: Vec3; copies: Map<FrameId, THREE.Points> }

/**
 * PR 4 (E5): v2's Earth is built as the globe engine's: the same sphere, the engine's day/night shader and textures, spun by the engine's
 * earthRotationY(gstime). A group carries the fixed rotation from the engine's axes to v2's. The shader lights by `sunDir` in world (v2) axes.
 */
function engineEarth(time: Date, sunDirV2: Vec3) {
  const axes = axesAt(time)
  const loader = new THREE.TextureLoader()
  const day = loader.load('/textures/earth-day-2k.jpg')
  day.colorSpace = THREE.SRGBColorSpace
  const night = loader.load('/textures/earth-night-2k.jpg')
  night.colorSpace = THREE.SRGBColorSpace
  const uniforms = {
    dayMap: { value: day }, nightMap: { value: night }, tint: { value: new THREE.Color(0xc4c4c4) },
    sunDir: { value: new THREE.Vector3(...sunDirV2) }, enabled: { value: 1 }, hasLights: { value: 1 },
  }
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ uniforms, vertexShader: EARTH_VERTEX_SHADER, fragmentShader: EARTH_FRAGMENT_SHADER }))
  mesh.rotation.y = axes.spinY
  mesh.frustumCulled = false
  const group = new THREE.Mesh()
  const ex = axes.engineToV2([1, 0, 0]), ey = axes.engineToV2([0, 1, 0]), ez = axes.engineToV2([0, 0, 1])
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez)))
  group.add(mesh)
  group.frustumCulled = false
  return { group, mesh, uniforms, ready: () => !!((day.image as HTMLImageElement | undefined)?.complete && (night.image as HTMLImageElement | undefined)?.complete) }
}

/** A15b (Q6): an orbit line drawn in a body's own pass fades out over this many camera distances of path from its object (a planet's line 12, a moon's loop 5). */
const LINE_FADE_K = 6, SAT_FADE_K = 5 // a moon's loop is tight, its far part is a hook in an end-on view much sooner
export function createBodyPasses(world: World, frames: Frames, solarScene: THREE.Scene, markerPx: number, dim: (c: number) => number) {
  const moon = world.moon!
  const bodies = [...world.planets.map((p) => ({ name: p.name as BodyName, color: p.color, rKm: p.radiusKm, orient: p.orient!, track: p.track, trackU: p.trackU })), { name: 'Moon' as BodyName, color: moon.color, rKm: moon.radiusKm, orient: moon.orient, trackU: undefined as number[] | undefined, track: undefined as Vec3[] | undefined }]
  const passes = new Map<BodyName, { scene: THREE.Scene; globe: THREE.Mesh; light: THREE.DirectionalLight; line?: ReturnType<typeof stripLoop>; tail?: ReturnType<typeof createTail>; ring?: THREE.Mesh; moonCopy?: THREE.Mesh }>()
  let earthLook: ReturnType<typeof engineEarth> | null = null
  for (const b of bodies) {
    const scene = new THREE.Scene()
    if (b.name === 'Earth') earthLook = engineEarth(world.time, norm(mul(world.planets.find((p) => p.name === 'Earth')!.pos, -1)))
    const g = b.name === 'Earth' ? earthLook!.group : globe(b.name, b.orient)
    const light = new THREE.DirectionalLight(0xffffff, b.name === 'Earth' ? 2.6 : KEY_LIGHT)
    scene.add(g, light, light.target, new THREE.AmbientLight(0xffffff, b.name === 'Earth' ? 0.35 : AMBIENT))
    const entry: { scene: THREE.Scene; globe: THREE.Mesh; light: THREE.DirectionalLight; line?: ReturnType<typeof stripLoop>; tail?: ReturnType<typeof createTail>; ring?: THREE.Mesh; moonCopy?: THREE.Mesh } = { scene, globe: g, light }
    if (b.track) { const tp = b.track.map((v) => mul(v, AU_KM / b.rKm)); entry.line = stripLoop(tp, dim(b.color), b.trackU?.map((u) => orbitAlpha(u < 0 ? -u : 1 - u)), arcsFrom(tp, b.trackU!.indexOf(0))); scene.add(entry.line.obj)
      // The focused planet's own tail (the solar-pass tail cannot be drawn this near the camera): its path is the track, body first, walking back through the negative offsets.
      const i0 = b.trackU!.indexOf(0), tr = b.track.map((v) => mul(v, AU_KM / b.rKm)); entry.tail = createTail([...tr.slice(i0), ...tr.slice(0, i0)], b.color, b.name, true); scene.add(entry.tail.obj) }
    if (b.name === 'Saturn') {
      const ring = new THREE.Mesh(new THREE.RingGeometry(RING_IN, RING_OUT, 160, 1), new THREE.MeshBasicMaterial({ color: RING_COLOR, side: THREE.DoubleSide }))
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...b.orient.pole))
      ring.frustumCulled = false
      scene.add(ring)
      entry.ring = ring
    }
    if (b.name === 'Earth') { const mc = globe('Moon', moon.orient); mc.scale.setScalar(moon.radiusKm / b.rKm); scene.add(mc); entry.moonCopy = mc }
    passes.set(b.name, entry)
  }
  const rKm = (n: BodyName) => bodies.find((b) => b.name === n)!.rKm
  const posOf = (n: BodyName) => (n === 'Moon' ? moon.pos : world.planets.find((p) => p.name === n)!.pos)
  const sceneOf = (id: FrameId) => (id === 'solar' ? solarScene : passes.get(id)!.scene)
  /** The frames a body's objects can be drawn in, deepest first. */
  const chain = (n: BodyName): FrameId[] => (n === 'Moon' ? ['Moon', 'Earth', 'solar'] : [n, 'solar'])

  const attachments: Attachment[] = []
  /** Anchor a constant-size point to a body at an offset in its radii (the planet markers use this; later PRs' craft will too). */
  function attach(body: BodyName, color: number, px: number, offset: Vec3 = [0, 0, 0]) {
    const a: Attachment = { body, offset, copies: new Map() }
    for (const id of chain(body)) { const p = pointMarker(color, px); a.copies.set(id, p); sceneOf(id).add(p) }
    attachments.push(a)
    return { detach() { const i = attachments.indexOf(a); if (i >= 0) attachments.splice(i, 1); for (const [id, p] of a.copies) { sceneOf(id).remove(p); p.geometry.dispose(); (p.material as THREE.Material).dispose() } }, copies: a.copies }
  }
  for (const b of bodies) attach(b.name, b.color, markerPx)
  let basePx = markerPx
  const native = new Set(attachments) // the planet and Moon markers; probes attached later are never gated

  // Moons A: each moon's path over one period (fading, in its host's pass) and, for the Galilean moons, a glow marker; shown only while `moonsFor` is the host.
  const mkSat = (s: NonNullable<typeof world.satellites>[number]) => {
    const k = AU_KM / rKm(s.host), scene = passes.get(s.host)!.scene
    const pts = s.track.map((v) => mul(v, k)), line = stripLoop(pts, dim(s.color), RING_ALPHA, arcsFrom(pts, 0)), tail = createTail(pts, s.color, 'Jupiter')
    const marker = s.name === 'Moon' ? null : pointMarker(s.color, markerPx)
    scene.add(line.obj, tail.obj)
    if (marker) scene.add(marker)
    return { name: s.name, host: s.host as BodyName, off: mul(s.offset, k), line, tail, marker }
  }
  const sats = (world.satellites ?? []).map(mkSat)
  const lastOwn: string[] = []; const lastMoons: string[] = [] // DEV read-outs of the last pass
  let moonsFor: string | null = null

  const active = (id: FrameId) => id === 'solar' || (id === 'Moon' ? frames.moon : frames.planet === id)
  /** Where a body's object is drawn now. */
  const frameFor = (n: BodyName): FrameId => chain(n).find(active)!

  const api = {
    passes, attachments, attach, frameFor,
    setMarkerSize(px: number) { basePx = px },
    /** Per frame: each marker's size from the settings (planets and the Moon by inner or outer, the Galilean moons outer). */
    applyMarkers() {
      for (const a of attachments) for (const p of a.copies.values()) (p.material as THREE.ShaderMaterial).uniforms.uSize.value = basePx * (isInner(a.body) ? settings.markerInner : settings.markerOuter)
      for (const s of sats) if (s.marker) (s.marker.material as THREE.ShaderMaterial).uniforms.uSize.value = basePx * settings.markerOuter * (s.marker.userData.k ?? 1)
    },
    /** The host whose moons are shown (null: none). */
    setMoonsFor(host: string | null) { moonsFor = host },
    /** Show moons: the focused planet's own tail is hidden; its own orbit line stays at full strength (B8: it used to drop to 0.08). */
    setDimOwn(host: string | null) { for (const [n, e] of passes) { if (e.line) (e.line.obj.material as THREE.Material).opacity = 1; if (e.tail) e.tail.mat.opacity = host === n ? 0 : 1 } },
    sats,
    /** A16 (C3): a moon read later (the moons chunk) joins the host's pass. */
    addSat(s: Parameters<typeof mkSat>[0]) { sats.push(mkSat(s)) },
    /** DEV (the orbit gate): the planet whose own pass drew its orbit line last, and the moon lines drawn. */
    lineOpacity: import.meta.env.DEV ? () => Object.fromEntries([...passes].map(([n, e]) => [n, e.line ? (e.line.obj.material as THREE.Material).opacity : null])) : undefined, // DEV (the check)
    drawn: import.meta.env.DEV ? () => ({ own: [...lastOwn], moons: [...lastMoons] }) : undefined, // DEV read-outs (the gates run on the dev server)
    /** The focused planet's own tail (the gate reads its level). */
    ownTail: import.meta.env.DEV ? (n: string) => passes.get(n as BodyName)?.tail : undefined,
    ownLine: import.meta.env.DEV ? (n: string) => passes.get(n as BodyName)?.line : undefined,
    satLine: import.meta.env.DEV ? (n: string) => sats.find((q) => q.name === n)?.line : undefined,
    /** Place every attachment for this frame (camera at `cam` AU) in the scene it is drawn in, camera-relative. */
    /** `vk` (px per unit tangent) is set in View from here: the Earth's own marker is not drawn there (the Earth is the disc), and the Moon (a true disc) keeps a small glow only while it is under 8 px across. */
    /** C3 P1: `kpx` (px per unit tangent, every view): the host of the moons that are shown, when its globe is under 8 px across the radius (the Earth in Show moons: 60 radii out), keeps a marker 1.6 times larger and half way to white, so it reads like the host in the other planets' views. */
    placeAttachments(cam: Vec3, visible: boolean, vk = 0, kpx = 0) {
      const dMoon = vk ? 2 * (moon.radiusKm / AU_KM) / len(sub(moon.pos, cam)) * vk : 0
      for (const a of attachments) {
        const at = frameFor(a.body), rB = rKm(a.body), own = vk && native.has(a)
        for (const [id, p] of a.copies) {
          p.visible = visible && id === at && (a.body !== 'Moon' || !native.has(a) || moonsFor === 'Earth' || !!own) && !(own && (a.body === 'Earth' || (a.body === 'Moon' && dMoon >= 8)))
          if (own && a.body === 'Moon') (p.material as THREE.ShaderMaterial).uniforms.uSize.value = basePx * 0.8
          if (id !== at) continue
          if (kpx && native.has(a) && a.body === moonsFor && a.body !== 'Moon') { const u = (p.material as THREE.ShaderMaterial).uniforms, c = u.uColor.value.copy(p.userData.c0); if ((rB / AU_KM / len(sub(posOf(a.body), cam))) * kpx < 8) { u.uSize.value *= 1.6; c.lerp(WHITE3, 0.5) } }
          if (id === 'solar') { const o = posOf(a.body); p.position.set(o[0] + (a.offset[0] * rB) / AU_KM - cam[0], o[1] + (a.offset[1] * rB) / AU_KM - cam[1], o[2] + (a.offset[2] * rB) / AU_KM - cam[2]) }
          else {
            const camF = frames.toFrame(id, cam), rF = rKm(id as BodyName)
            const inF = id === a.body ? a.offset : mul(sub(frames.toFrame(id, posOf(a.body)), [0, 0, 0]), 1).map((v, i) => v + (a.offset[i] * rB) / rF) as Vec3
            p.position.set(inF[0] - camF[0], inF[1] - camF[1], inF[2] - camF[2])
          }
        }
      }
    },
    /** Draw the active body passes after the solar pass. Returns the draw calls. */
    render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, pose: { pos: Vec3; target: Vec3; up?: Vec3 }, layers: { orbits: boolean; bodies: boolean; vfh?: boolean; markers: boolean; tails?: Record<string, { r: number; fade: number }> }) {
      if (import.meta.env.DEV) { lastOwn.length = 0; lastMoons.length = 0 }
      const ids: BodyName[] = []
      if (frames.planet) ids.push(frames.planet)
      if (frames.moon) ids.push('Moon')
      for (const id of ids) {
        const e = passes.get(id)!, cam = frames.toFrame(id, pose.pos), tgt = frames.toFrame(id, pose.target), f = norm(sub(tgt, cam))
        const rel = (p: Vec3) => [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]] as const
        e.globe.position.set(...rel([0, 0, 0]))
        e.globe.visible = layers.bodies
        if (e.ring) { e.ring.position.copy(e.globe.position); e.ring.visible = layers.bodies }
        // Sun direction for the light, in this frame.
        const sunDir = norm(mul(frames.origin(id), -1))
        e.light.position.set(e.globe.position.x + sunDir[0], e.globe.position.y + sunDir[1], e.globe.position.z + sunDir[2])
        e.light.target.position.copy(e.globe.position)
        if (e.ring && e.ring.material instanceof THREE.ShaderMaterial) e.ring.material.uniforms.uSun.value.set(sunDir[0], sunDir[1], sunDir[2])
        let dNear = Math.max(1e-4, len(cam) - 1)
        if (e.moonCopy) {
          const mo = frames.toFrame('Earth', moon.pos), rr = moon.radiusKm / rKm('Earth')
          e.moonCopy.position.set(...rel(mo))
          e.moonCopy.visible = (layers.bodies || !!layers.vfh) && !frames.moon
          if (!frames.moon) dNear = Math.min(dNear, Math.max(1e-4 * rr, len(sub(mo, cam)) - rr))
        }
        for (const a of attachments) { const p = a.copies.get(id); if (p && p.visible) dNear = Math.min(dNear, Math.max(1e-6, p.position.length())) }
        let satExtent = 0
        for (const s of sats) if (s.host === id && moonsFor === id) {
          satExtent = Math.max(satExtent, s.line.extent)
          if (s.marker) { s.marker.visible = layers.markers; s.marker.position.set(s.off[0] - cam[0], s.off[1] - cam[1], s.off[2] - cam[2]); if (layers.markers) dNear = Math.min(dNear, Math.max(1e-6, s.marker.position.length())) }
        } else if (s.host === id && s.marker) s.marker.visible = false
        camera.near = 0.2 * dNear
        camera.far = len(cam) + Math.max(RING_OUT, satExtent, e.line ? e.line.extent : 0, e.moonCopy ? len(frames.toFrame('Earth', moon.pos)) + 1 : 0) + 1
        camera.updateProjectionMatrix()
        camera.position.set(0, 0, 0)
        camera.up.set(...(pose.up ?? [0, 1, 0]))
        camera.lookAt(f[0], f[1], f[2])
        camera.updateMatrixWorld()
        camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
        const ratio = renderer.getPixelRatio(), sz = renderer.getSize(new THREE.Vector2()), scr = screenOf(camera, sz.x, sz.y), dev: [number, number] = [sz.x * ratio, sz.y * ratio]
        if (import.meta.env.DEV && e.line && layers.orbits) lastOwn.push(id)
        if (e.line) { e.line.obj.visible = layers.orbits; if (layers.orbits) { const st = isInner(id) ? settings.inner : settings.outer; e.line.style(st.thick, st.bright, ratio, dev); e.line.write(cam, f, camera.near * 1.01, scr, sz.x, sz.y, LINE_FADE_K * Math.max(1e-3, len(cam))) } }
        camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
        if (e.tail) { const ti = layers.tails?.[id]; e.tail.update(cam, f, scr, layers.orbits && !!ti, dev, ratio, ti?.fade, ti?.r) }
        for (const s of sats) if (s.host === id) { const fl = SAT_FADE_K * Math.max(1e-3, len(sub(cam, s.off))); s.line.obj.visible = layers.orbits && moonsFor === id; if (s.line.obj.visible) { if (import.meta.env.DEV) lastMoons.push(s.name as string); const st = s.name === 'Moon' ? settings.inner : settings.outer; s.line.style(st.thick, st.bright, ratio, dev); s.line.write(cam, f, camera.near * 1.01, scr, sz.x, sz.y, fl) } s.tail.update(cam, f, scr, s.line.obj.visible, dev, ratio, 1, undefined, fl) }
        renderer.clearDepth()
        renderer.render(e.scene, camera)
      }
    },
    /** The globe's local +X (prime meridian) and +Y (pole) in world axes. */
    /** PR 5: put a real texture on a body's globe (the material turns white so the map shows its own colours) and hide the graticule. */
    setTexture(n: BodyName, tex: THREE.Texture) {
      const g = passes.get(n)?.globe
      if (!g || n === 'Earth') return
      const m = g.material as THREE.MeshLambertMaterial
      m.map = tex
      m.color.set(0xffffff)
      m.needsUpdate = true
      for (const c of g.children) c.visible = false
      // PR 5b: the Moon is also drawn as a copy inside Earth's pass while its own frame is not active.
      const copy = n === 'Moon' ? passes.get('Earth')?.moonCopy : undefined
      if (copy) { const cm = copy.material as THREE.MeshLambertMaterial; cm.map = tex; cm.color.set(0xffffff); cm.needsUpdate = true; for (const c of copy.children) c.visible = false }
    },
    /** PR 5c: put the real ring strip on Saturn's ring (new geometry r0 to r1 and the ring shader); until then the flat ring stays. */
    setRingTexture(tex: THREE.Texture, r0Km: number, r1Km: number) {
      const ring = passes.get('Saturn')?.ring
      if (!ring) return
      const rS = rKm('Saturn'), pole = new THREE.Vector3(0, 0, 1).applyQuaternion(ring.quaternion)
      ring.geometry.dispose(); (ring.material as THREE.Material).dispose()
      ring.geometry = new THREE.RingGeometry(r0Km / rS, r1Km / rS, 256, 1)
      ring.material = new THREE.ShaderMaterial({
        uniforms: { map: { value: tex }, uNormal: { value: pole }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uR0: { value: r0Km / rS }, uR1: { value: r1Km / rS }, uScale: { value: 1 } },
        vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      })
    },
    /** PR 4: the engine-built Earth (its mesh, shader uniforms and texture readiness). */
    earth: earthLook!,
    orientation(n: BodyName) { const q = n === 'Earth' ? earthLook!.mesh.getWorldQuaternion(new THREE.Quaternion()) : passes.get(n)!.globe.quaternion; const x = new THREE.Vector3(1, 0, 0).applyQuaternion(q), y = new THREE.Vector3(0, 1, 0).applyQuaternion(q); return { x: [x.x, x.y, x.z] as Vec3, y: [y.x, y.y, y.z] as Vec3 } },
    dispose() { for (const e of passes.values()) e.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.() }) },
  }
  /** C3c2 W (DEV only: a production build has no clock yet; assigned here so that a production build carries not even the property): the clock moved to `t`: every globe's orientation from the world's new orientations, Saturn's ring, the Moon copy in Earth's pass, and the engine-built Earth's spin, its Sun direction (day and night) and its axes. */
  if (import.meta.env.DEV) (api as { retime?: (t: Date) => void }).retime = (t: Date) => {
      for (const p of world.planets) { const e = passes.get(p.name as BodyName); if (!e || !p.orient || p.name === 'Earth') continue; e.globe.quaternion.copy(basisQuat(p.orient)); if (e.ring) e.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...p.orient.pole)) }
      const m = passes.get('Moon'); if (m && moon.orient) m.globe.quaternion.copy(basisQuat(moon.orient))
      const ep = passes.get('Earth'); if (ep?.moonCopy && moon.orient) ep.moonCopy.quaternion.copy(basisQuat(moon.orient))
      const ax = axesAt(t), ex = ax.engineToV2([1, 0, 0]), ey = ax.engineToV2([0, 1, 0]), ez = ax.engineToV2([0, 0, 1]), earth = world.planets.find((q) => q.name === 'Earth')!
      earthLook!.mesh.rotation.y = ax.spinY; earthLook!.uniforms.sunDir.value.set(...norm(mul(earth.pos, -1)))
      earthLook!.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez)))
  }
  return api
}
export type BodyPasses = ReturnType<typeof createBodyPasses>
