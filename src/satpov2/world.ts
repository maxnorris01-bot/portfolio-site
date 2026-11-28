// SatPOV v2 world data in doubles: the solar frame in AU (origin the Sun), ecliptic J2000 mapped to three's axes as (x, z, -y), so +Y
// is the ecliptic north pole. Positions come from astronomy-engine, imported only by the v2 chunk.
import { Body, HelioVector, PlanetOrbitalPeriod, RotateVector, Rotation_EQJ_ECL } from 'astronomy-engine'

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

export type Planet = { name: PlanetName; pos: Vec3; color: number; radiusKm: number; orbit: Vec3[] }
export type World = { time: Date; planets: Planet[] }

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
