// SatPOV v2 A17: the globes of the moons, in their own lazy chunk (fetched when a moon is first flown to, never at first load). One pass drawn after the view, camera-relative, in the focused moon's mean radii.
// Orientation: IAU WGCCRE 2015 pole and prime meridian (the values of NAIF's pck00011.tpc, which implements Archinal et al. 2018; docs/satpov-v2-a17.md): the pole's ra and dec and the prime meridian W, each linear in time, and, where listed
// below, the periodic terms of the report. Triaxial ellipsoids only for the moons docs/satpov-v2-a17.md lists, with the report's semi-axes (km); the rest are spheres of the mean radius.
import * as THREE from 'three'
import type { Satellite, Vec3, World } from './world'

const D = Math.PI / 180, AU_KM = 149597870.7, J2000 = Date.UTC(2000, 0, 1, 12)
/** [ra0, ra rate (deg/century), dec0, dec rate, W0, W rate (deg/day), then a, b, c (km) or none, then periodic terms [angle0, angle rate (deg/century), ra, dec, pm amplitudes (deg)]]. */
type Row = [number, number, number, number, number, number, number[] | null, number[][]?]
const TRITON = Array.from({ length: 9 }, (_, i) => [177.85 * (i + 1), 52.316 * (i + 1), [-32.35, -6.28, -2.08, -0.74, -0.28, -0.11, -0.07, -0.02, -0.01][i], [22.55, 2.1, 0.55, 0.16, 0.05, 0.02, 0.01, 0, 0][i], [22.25, 6.73, 2.05, 0.74, 0.28, 0.11, 0.05, 0.02, 0.01][i]])
const S = [40.66, -0.036, 83.52, -0.004] // the Saturn pole shared by the inner moons
const U = [257.43, 0, -15.1, 0] // the Uranus-system pole
const ROWS: Record<string, Row> = {
  Io: [268.05, -0.009, 64.5, 0.003, 200.39, 203.4889538, null], Europa: [268.08, -0.009, 64.51, 0.003, 36.022, 101.3747235, null],
  Ganymede: [268.2, -0.009, 64.57, 0.003, 44.064, 50.3176081, null], Callisto: [268.72, -0.009, 64.83, 0.003, 259.51, 21.5710715, null],
  Phobos: [317.67071657, -0.10844326, 52.88627266, -0.06134706, 35.1877444, 1128.84475928, [13, 11.4, 9.1]], Deimos: [316.65705808, -0.10518014, 53.50992033, -0.05979094, 79.39932954, 285.16188899, [7.8, 6, 5.1]],
  Mimas: [...S, 333.46, 381.994555, [207.8, 196.7, 190.6], [[177.4, -36505.5, 13.56, -1.53, -13.48], [316.45, 506.2, 0, 0, -44.85]]] as unknown as Row,
  Enceladus: [...S, 6.32, 262.7318996, null] as unknown as Row, Tethys: [...S, 8.95, 190.6979085, null, [[300, -7225.9, 9.66, -1.09, -9.6], [316.45, 506.2, 0, 0, 2.23]]] as unknown as Row, Dione: [...S, 357.6, 131.5349316, null] as unknown as Row,
  Rhea: [40.38, -0.036, 83.55, -0.004, 235.16, 79.6900478, null, [[345.2, -1016.3, 3.1, -0.35, -3.08]]], Titan: [39.4827, 0, 83.4279, 0, 186.5855, 22.5769768, null],
  Hyperion: [0, 0, 0, 0, 0, 0, [180.1, 133, 102.7]], Iapetus: [318.16, -3.949, 75.03, -1.143, 355.2, 4.5379572, null], Phoebe: [356.9, 0, 77.8, 0, 178.58, 931.639, [109.4, 108.5, 101.8]],
  Miranda: [257.43, 0, -15.08, 0, 30.7, -254.6906892, null], Ariel: [...U, 156.22, -142.8356681, null] as unknown as Row, Umbriel: [...U, 108.05, -86.8688923, null] as unknown as Row,
  Titania: [...U, 77.74, -41.3514316, null] as unknown as Row, Oberon: [...U, 6.77, -26.7394932, null] as unknown as Row,
  Triton: [299.36, 0, 41.17, 0, 296.53, -61.2572637, null, TRITON], Proteus: [299.27, 0, 42.91, 0, 93.38, 320.7654228, [218, 208, 201]],
}
/** A17b U3: the global maps (public/textures/moons/<name>.jpg, equirectangular, north up), each with the east longitude of its left edge, east running to the right (measured against IAU Gazetteer features: docs/satpov-v2-a17.md).
 *  A moon not listed has no map (Hyperion, Phoebe and Proteus: a plain grey globe, indicative only). Loaded the first time the moon's globe is drawn (focused or flown to), never at first load; a failed load keeps the plain shaded globe. */
const LEFT: Record<string, number> = {
  Mimas: 0, Enceladus: 0, Tethys: 0, Dione: 0, Rhea: 0, Iapetus: 0, Titan: 0, Io: -180, Europa: -180, Ganymede: -180, Callisto: -180, Phobos: -175, Deimos: -180,
  Ariel: -180, Umbriel: -180, Titania: -180, Oberon: -180, Miranda: -180, Triton: -180,
}
/** The mild reddish tint of Phobos' and Deimos' greyscale maps: a constant multiplier on the map (r, g, b); the owner's to adjust. Not measured colour. */
const REDDISH = [1.0, 0.86, 0.74]
/** The grey of the three moons with no map. */
const PLAIN: Record<string, number> = { Hyperion: 0x808080, Phoebe: 0x484848, Proteus: 0x484848 }
const cr = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const nm = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const EPS = 23.4392911 * D, CE = Math.cos(EPS), SE = Math.sin(EPS)
/** An equatorial (ICRF) vector in v2's axes (ecliptic J2000 as x, z, -y). */
const v2 = (x: number, y: number, z: number): Vec3 => [x, -y * SE + z * CE, -(y * CE + z * SE)]

/** The IAU orientation of a moon at `ms`: [prime meridian x, pole, x cross pole] in v2 axes. Hyperion has no model: a fixed frame. */
export function basisOf(name: string, ms: number): [Vec3, Vec3, Vec3] | null {
  const r = ROWS[name]
  if (!r) return null
  if (name === 'Hyperion') return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  const d = (ms - J2000) / 86400000, T = d / 36525
  let ra = r[0] + r[1] * T, de = r[2] + r[3] * T, w = r[4] + r[5] * d + (name === 'Phobos' ? 9.536137031212154e-9 * d * d : 0)
  for (const t of r[7] ?? []) { const a = (t[0] + t[1] * T) * D; ra += t[2] * Math.sin(a); de += t[3] * Math.cos(a); w += t[4] * Math.sin(a) }
  ra *= D; de *= D; w *= D
  const pole = v2(Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)), node = v2(-Math.sin(ra), Math.cos(ra), 0), pn = cr(pole, node)
  const x = nm([0, 1, 2].map((k) => node[k] * Math.cos(w) + pn[k] * Math.sin(w)) as Vec3)
  return [x, pole, cr(x, pole)]
}

export type Deps = {
  renderer: THREE.WebGLRenderer; world: World; time: Date; sats: Satellite[]
  /** A table moon's offset from its host (AU) at a time, null outside the table. */
  offsetAt?(n: string, ms: number): Vec3 | null
  /** DEV only (the clock setter of the gates): the Moon and the Galilean moons at a time (world.ts's computeSatellites: the planets stay where the viewer has them, the moons move); the viewer's clock never moves on the page. */
  satsAt?(ms: number): Satellite[]
  /** look.ts's smooth-terminator patch (passed in: importing it here, or three's WebGL module, would split the shared chunks). */
  soft(m: THREE.MeshLambertMaterial): void
  /** A map arrived: draw a frame. */
  redraw?(): void
}
export function createMoonGlobes(d: Deps) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 1e-4, 1e3), light = new THREE.DirectionalLight(0xffffff, 2.75)
  scene.add(light, light.target, new THREE.AmbientLight(0xffffff, 0.1)) // look.ts's KEY_LIGHT and AMBIENT
  const globes = new Map<string, THREE.Mesh>(), t0 = d.time.getTime()
  let clock = t0, cache: { ms: number; sats: Satellite[] } | null = null
  const host = (n: string) => d.sats.find((s) => s.name === n)
  /** A moon's heliocentric position (AU) at the clock; null while the clock is at the viewer's time (the viewer's own position then). */
  function pos(n: string): Vec3 | null {
    if (clock === t0) return null
    const s = host(n)
    if (!s) return null
    const o = d.offsetAt?.(n, clock)
    if (o) { const p = d.world.planets.find((q) => q.name === s.host)!.pos; return [p[0] + o[0], p[1] + o[1], p[2] + o[2]] }
    if (!cache || cache.ms !== clock) cache = { ms: clock, sats: d.satsAt!(clock) }
    return cache.sats.find((q) => q.name === n)?.pos ?? null
  }
  function globe(n: string, s: Satellite) {
    let m = globes.get(n)
    if (!m) {
      const mat = new THREE.MeshLambertMaterial({ color: PLAIN[n] ?? s.color })
      d.soft(mat)
      if (LEFT[n] !== undefined) {
        new THREE.TextureLoader().load(`/textures/moons/${n.toLowerCase()}.jpg`, (t) => {
          t.wrapS = THREE.RepeatWrapping; t.offset.x = -(0.5 + LEFT[n] / 360); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
          mat.map = t; mat.color.setRGB(...((n === 'Phobos' || n === 'Deimos' ? REDDISH : [1, 1, 1]) as [number, number, number])); mat.needsUpdate = true; d.redraw?.()
        }, undefined, () => {})
      }
      m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat)
      const ax = ROWS[n]?.[6]
      if (ax) m.scale.set(ax[0] / s.radiusKm, ax[2] / s.radiusKm, ax[1] / s.radiusKm) // local X the prime meridian (a), Y the pole (c), Z = X cross Y (minus b's axis)
      m.frustumCulled = false
      globes.set(n, m); scene.add(m)
    }
    return m
  }
  return {
    pos,
    scene,
    get clock() { return clock },
    /** DEV (the gates): move the clock. The Moon's position in the viewer is updated in place; table moons and the Galilean moons follow through `pos`. */
    setClock(ms: number) { clock = ms; cache = null; const m = d.world.moon; if (m) { const p = d.satsAt?.(ms).find((q) => q.name === 'Moon')?.pos; if (p) { m.pos[0] = p[0]; m.pos[1] = p[1]; m.pos[2] = p[2] } } },
    /** Draw the focused moon's globe (null when it is not one of ours, or too far to matter); returns whether it drew. */
    draw(pose: { pos: Vec3; target: Vec3; up?: Vec3 }, n: string, w: number, h: number, fov: number): boolean {
      const s = host(n)
      if (!s || n === 'Moon') return false
      const c = pos(n) ?? s.pos, r = s.radiusKm / AU_KM, rel = [(c[0] - pose.pos[0]) / r, (c[1] - pose.pos[1]) / r, (c[2] - pose.pos[2]) / r] as Vec3, dist = Math.hypot(...rel)
      for (const g of globes.values()) g.visible = false // only the focused moon's globe is placed each frame
      const m = globe(n, s), ax = ROWS[n]?.[6], ext = ax ? Math.max(...ax) / s.radiusKm : 1
      m.visible = dist < 400
      if (!m.visible) return false
      const b = basisOf(n, clock)
      if (b) m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...b[0]), new THREE.Vector3(...b[1]), new THREE.Vector3(...b[2])))
      m.position.set(...rel)
      const sun = nm([-c[0], -c[1], -c[2]])
      light.position.set(rel[0] + sun[0], rel[1] + sun[1], rel[2] + sun[2]); light.target.position.copy(m.position)
      const f = nm([pose.target[0] - pose.pos[0], pose.target[1] - pose.pos[1], pose.target[2] - pose.pos[2]])
      camera.fov = fov; camera.aspect = w / h; camera.near = Math.max(1e-5, 0.2 * (dist - ext)); camera.far = dist + ext + 2; camera.updateProjectionMatrix()
      camera.position.set(0, 0, 0); camera.up.set(...(pose.up ?? [0, 1, 0])); camera.lookAt(f[0], f[1], f[2]); camera.updateMatrixWorld()
      const rd = d.renderer, ac = rd.autoClear
      rd.autoClear = false; rd.clearDepth(); rd.render(scene, camera); rd.autoClear = ac
      return true
    },
    /** DEV (the gates): the orientation basis at the clock and the globe's scale. */
    info: (n: string) => { const m = globes.get(n), t = (m?.material as THREE.MeshLambertMaterial | undefined) ?? null; return { basis: basisOf(n, clock), scale: m?.scale.toArray() ?? null, map: t?.map ? [t.map.offset.x, t.map.repeat.x] : null, color: t ? t.color.toArray() : null } },
    dispose() { scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.MeshLambertMaterial | undefined)?.map?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.() }) },
  }
}
export type MoonGlobes = ReturnType<typeof createMoonGlobes>
