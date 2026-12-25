// SatPOV v2 world data in doubles: the solar frame in AU (origin the Sun), ecliptic J2000 mapped to three's axes as (x, z, -y), so +Y
// is the ecliptic north pole. Positions come from astronomy-engine, imported only by the v2 chunk.
import { Body, GeoMoon, HelioVector, JupiterMoons, MakeTime, PlanetOrbitalPeriod, RotateVector, RotationAxis, Rotation_EQJ_ECL, Vector } from 'astronomy-engine'

export type Vec3 = [number, number, number]

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: Vec3): Vec3 => mul(a, 1 / len(a))

export const AU_KM = 149597870.7
export const SUN_RADIUS_AU = 695700 / AU_KM
export const PLANET_NAMES = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] as const
export type PlanetName = (typeof PLANET_NAMES)[number]
export const PLANET_COLOR: Record<PlanetName, number> = {
  Mercury: 0xb8b8b8, Venus: 0xe8c070, Earth: 0x4aa3ff, Mars: 0xff7040, Jupiter: 0xd8b080, Saturn: 0xe0d090, Uranus: 0x80e0e0, Neptune: 0x6080ff,
}
export const PLANET_RADIUS_KM: Record<PlanetName, number> = {
  Mercury: 2439.7, Venus: 6051.8, Earth: 6378.137, Mars: 3396.2, Jupiter: 71492, Saturn: 60268, Uranus: 25559, Neptune: 24764,
}
/** The ecliptic grid's rings, AU. */
export const GRID_RINGS_AU = [1, 2, 5, 10, 20, 30, 40]
/** Vertices per orbit line (vertex 0 is the planet at the clock time). */
export const ORBIT_VERTICES = 360

const ROT = Rotation_EQJ_ECL()
/** Heliocentric position of a planet in AU, ecliptic J2000 in three's axes. */
export function helio(name: PlanetName, date: Date): Vec3 {
  const e = RotateVector(ROT, HelioVector(Body[name], date))
  return [e.x, e.z, -e.y]
}

export type Planet = { name: PlanetName; pos: Vec3; color: number; radiusKm: number; orbit: Vec3[]; orient?: Orientation; track?: Vec3[]; trackU?: number[] }
export type World = { time: Date; planets: Planet[]; moon?: MoonBody; satellites?: Satellite[] }

// ---- Moons A: the Moon and the four Galilean moons, each with its path over one period ----
/** A moon: `offset` is its position from its host (AU, v2 axes), `pos` heliocentric; `track` the host-relative path over one period, vertex 0 the moon now. */
export type Satellite = { host: PlanetName; name: string; color: number; radiusKm: number; pos: Vec3; offset: Vec3; track: Vec3[]; days?: number }
export const SAT_VERTICES = 180
const SATS = [
  { host: 'Earth', name: 'Moon', key: '', color: 0xc8c8c8, radiusKm: 1737.4, days: 27.321661 },
  { host: 'Jupiter', name: 'Io', key: 'io', color: 0xe0c878, radiusKm: 1821.49, days: 1.769138 },
  { host: 'Jupiter', name: 'Europa', key: 'europa', color: 0xd8d0c0, radiusKm: 1560.8, days: 3.551181 },
  { host: 'Jupiter', name: 'Ganymede', key: 'ganymede', color: 0xb8aa98, radiusKm: 2631.2, days: 7.154553 },
  { host: 'Jupiter', name: 'Callisto', key: 'callisto', color: 0xa09484, radiusKm: 2410.3, days: 16.689018 },
] as const
export function computeSatellites(time: Date, planets: Planet[]): Satellite[] {
  return SATS.map((s) => {
    const at = (d: Date): Vec3 => mapV(s.key ? (JupiterMoons(d) as unknown as Record<string, Vector>)[s.key] : GeoMoon(d), d)
    // P3: each segment of the path is split in eight on a Catmull-Rom curve through the vertices, so the line turns by a fraction of a degree at every vertex (180 chords turned 2 degrees each).
    // A15 (O2): the loop is sampled half a period either side of the moon (vertex 0 the moon now, then the next half period, then the half period before it), so the one place where the path does not close (a perturbed orbit misses
    // by thousands of km after a period) is on the far side of the orbit, not at the moon.
    const N = SAT_VERTICES, uOf = (k: number) => (k <= N / 2 ? k : k - N) / N, c = Array.from({ length: N }, (_, k) => at(new Date(time.getTime() + uOf(k) * s.days * 86400000))), track: Vec3[] = []
    // the miss is shared between the two ends of the far side and faded in over the outer quarter of each half (zero within a quarter period of the moon), so the loop closes without a jump
    const m1 = at(new Date(time.getTime() + 0.5 * s.days * 86400000)), m2 = at(new Date(time.getTime() - 0.5 * s.days * 86400000)), sm = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }
    for (let k = 1; k < N; k++) { const w = sm((Math.abs(uOf(k)) - 0.25) / 0.25) * (k <= N / 2 ? -0.5 : 0.5); for (let m = 0; m < 3; m++) c[k][m] += w * (m1[m] - m2[m]) }
    for (let i = 0; i < N * 8; i++) {
      const j = i >> 3, t = (i & 7) / 8, b = c[j], e = c[(j + 1) % N], a = c[(j + N - 1) % N], d = c[(j + 2) % N]
      track.push([0, 1, 2].map((m) => b[m] + t * (0.5 * (e[m] - a[m]) + t * (a[m] - 2.5 * b[m] + 2 * e[m] - 0.5 * d[m] + t * 0.5 * (3 * b[m] - a[m] - 3 * e[m] + d[m])))) as Vec3)
    }
    return { host: s.host, name: s.name, color: s.color, radiusKm: s.radiusKm, pos: add(planets.find((p) => p.name === s.host)!.pos, track[0]), offset: track[0], track }
  })
}

// ---- PR 3: bodies, orientation, the Moon, and each planet's orbit track around its own position ----

export const MOON_RADIUS_KM = 1737.4
export const MOON_COLOR = 0xc8c8c8
export const BODY_NAMES = [...PLANET_NAMES, 'Moon'] as const
export type BodyName = (typeof BODY_NAMES)[number]
/** Pole (local +Y), prime meridian (local +X) and the basis [x, pole, x × pole], all in world axes; spin in degrees (astronomy-engine's). */
export type Orientation = { pole: Vec3; node: Vec3; spin: number; basis: [Vec3, Vec3, Vec3] }
export type MoonBody = { name: 'Moon'; pos: Vec3; color: number; radiusKm: number; orient: Orientation }

const mapV = (v: { x: number; y: number; z: number }, date: Date): Vec3 => {
  const e = RotateVector(ROT, new Vector(v.x, v.y, v.z, MakeTime(date)))
  return [e.x, e.z, -e.y]
}
/** IAU orientation from astronomy-engine's RotationAxis: pole, node Q = (-sin ra, cos ra, 0) in EQJ, and spin about the pole. */
export function orientationOf(name: BodyName, date: Date): Orientation {
  const a = RotationAxis(Body[name], date), ra = (a.ra * 15 * Math.PI) / 180
  const pole = norm(mapV(a.north, date)), node = norm(mapV({ x: -Math.sin(ra), y: Math.cos(ra), z: 0 }, date))
  const spin = ((a.spin % 360) + 360) % 360, w = (spin * Math.PI) / 180
  const x = add(mul(node, Math.cos(w)), mul(cross(pole, node), Math.sin(w)))
  return { pole, node, spin, basis: [x, pole, cross(x, pole)] }
}
/** The Moon's heliocentric position: Earth's plus the geocentric Moon. */
export function moonPos(date: Date): Vec3 {
  const g = GeoMoon(date), m = mapV(g, date)
  return add(helio('Earth', date), m)
}
/** A planet's orbit as one closed loop of offsets (AU) from its position at the clock time: dense near the planet, coarse far away. */
function trackOf(name: PlanetName, time: Date, pos: Vec3): { pts: Vec3[]; us: number[] } {
  const periodMs = PlanetOrbitalPeriod(Body[name]) * 86400000
  // A15b (Q3): ONE parametrisation, not two tracks joined at a junction (log-spaced out to 2.5e-3 of a period, then 1/360): the step to the next vertex is du = 1 / (1 / (0.12 u) + 360), which is 12% of u close to the planet and
  // eases smoothly into 1/360 of a period (one degree of orbit) far from it, so the spacing changes by at most 12% from one vertex to the next all along the line.
  const us = new Set<number>([0])
  for (const sg of [1, -1]) { let u = 1e-9; while (u < 0.5 - 1e-9) { us.add(sg * u); u += 1 / (1 / (0.12 * u) + 360) } }
  us.add(-0.5)
  const sorted = [...us].sort((a, b) => a - b)
  // A15b: the Earth's own path wobbles by about 4,700 km a month round the Earth-Moon centre; seen end-on that wobble is a hook in the line. The line is the path of the centre (the wobble removed, the line carried through the Earth's present position).
  const wob = (d: Date): Vec3 => (name === 'Earth' ? // EMB - Earth = Moon / 82.3, so the centre's path is Earth's plus the change of this
     mul(mapV(GeoMoon(d), d), 1 / 82.30056) : [0, 0, 0]), w0 = wob(time)
  return { us: sorted, pts: sorted.map((u) => { if (u === 0) return [0, 0, 0] as Vec3; const d = new Date(time.getTime() + u * periodMs); return add(sub(helio(name, d), pos), sub(wob(d), w0)) }) }
}
/** computeWorld plus what the focus view needs: orientation and orbit tracks for the planets, and the Moon. */
export function computeFocusWorld(time: Date): World {
  const w = computeWorld(time)
  for (const p of w.planets) { p.orient = orientationOf(p.name, time); const t = trackOf(p.name, time, p.pos); p.track = t.pts; p.trackU = t.us }
  w.satellites = computeSatellites(time, w.planets)
  w.moon = { name: 'Moon', pos: moonPos(time), color: MOON_COLOR, radiusKm: MOON_RADIUS_KM, orient: orientationOf('Moon', time) }
  return w
}

/** The world at one instant: every planet's position and its orbit over one period starting at that instant. */
export function computeWorld(time: Date): World {
  const planets = PLANET_NAMES.map((name) => {
    const periodMs = PlanetOrbitalPeriod(Body[name]) * 86400000
    const orbit: Vec3[] = []
    for (let k = 0; k < ORBIT_VERTICES; k++) orbit.push(helio(name, new Date(time.getTime() + (k * periodMs) / ORBIT_VERTICES)))
    return { name, pos: orbit[0], color: PLANET_COLOR[name], radiusKm: PLANET_RADIUS_KM[name], orbit }
  })
  return { time, planets }
}

/** The clock: `?t=<ISO time>` when it parses, otherwise now. */
export function clockFrom(search: string, now: () => number = Date.now): Date {
  const t = new URLSearchParams(search).get('t')
  const ms = t ? Date.parse(t) : NaN
  return new Date(Number.isFinite(ms) ? ms : now())
}
