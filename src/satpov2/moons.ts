// SatPOV v2 A16 C3: the moons of Mars, Saturn, Uranus and Neptune from the pipeline's MOON v1 files (its own lazy chunk, read when one of those planets is focused).
// MOON v1: a 32-byte header (magic MOON, version u16 = 1, itemsize u8 = 8, nbodies u8, count u32, reserved u32, t0 f64 unix s, step f64 s), then per moon in manifest order six
// float64 columns x, y, z (km), vx, vy, vz (km/s) of `count` values, planet-centred, ecliptic J2000 (ICRF axes). Cubic Hermite between the nodes, as the craft tables.
import type { Satellite, Vec3 } from './world'
const AU_KM = 149597870.7 // a copy: a value import from world.ts would make world.ts a shared chunk (main +30 B)

const BASE = 'https://satellite-conjunction-screening.fly.storage.tigris.dev/moons/v1/'
type Ent = { name: string; id: number; index: number }
type Parent = { parent: string; file: string; count: number; step_s: number; start: string; coverage_end: string; moons: Ent[] }
/** Mean radius (km) and GM of the planet (km^3/s^2), for the info box and the osculating orbit line. */
const GM: Record<string, number> = { Mars: 42828.37, Saturn: 37931207.8, Uranus: 5793951.3, Neptune: 6835099.5 }
const R: Record<string, number> = { Phobos: 11.08, Deimos: 6.2, Mimas: 198.2, Enceladus: 252.1, Tethys: 531.1, Dione: 561.4, Rhea: 763.5, Titan: 2574.76, Hyperion: 135, Iapetus: 734.3, Phoebe: 106.5, Miranda: 235.8, Ariel: 578.9, Umbriel: 584.7, Titania: 788.9, Oberon: 761.4, Triton: 1352.6, Proteus: 208 }
const COLOR: Record<string, number> = { Mars: 0xb59c86, Saturn: 0xd8cfae, Uranus: 0xa8c8d0, Neptune: 0x9eb0d8 }
export const HOSTS = Object.keys(GM)
/** A17: the host of each table moon (so a flight to a moon can read its host's table first), and the moons whose shape is drawn as a triaxial ellipsoid, and those with a global map. */
export const HOST_OF: Record<string, string> = { Phobos: 'Mars', Deimos: 'Mars', Mimas: 'Saturn', Enceladus: 'Saturn', Tethys: 'Saturn', Dione: 'Saturn', Rhea: 'Saturn', Titan: 'Saturn', Hyperion: 'Saturn', Iapetus: 'Saturn', Phoebe: 'Saturn', Miranda: 'Uranus', Ariel: 'Uranus', Umbriel: 'Uranus', Titania: 'Uranus', Oberon: 'Uranus', Triton: 'Neptune', Proteus: 'Neptune' }
export const TEX: string[] = [] // the moons with a global map (T4)
export const SIMPLE = ['Phobos', 'Deimos', 'Hyperion', 'Proteus', 'Phoebe', 'Mimas']
/** The tables read so far, kept so a moon's place can be asked at any time (the landed view follows it). */
const TBL = new Map<string, { tb: MoonTable; names: string[] }>()

/** Orbital period (days) of a moon from its position (km) and speed (km/s) about a body of GM: the osculating one. */
const days = (r: number, v: number, gm: number) => (2 * Math.PI * Math.sqrt((1 / (2 / r - (v * v) / gm)) ** 3 / gm)) / 86400

export type MoonTable = { t0: number; step: number; n: number; c: Float64Array[][] }
export function parse(buf: ArrayBuffer): MoonTable | null {
  if (buf.byteLength < 32) return null
  const d = new DataView(buf), nb = d.getUint8(7), n = d.getUint32(8, true), t0 = d.getFloat64(16, true), step = d.getFloat64(24, true)
  if (d.getUint32(0, true) !== 0x4e4f4f4d /* "MOON" */ || d.getUint16(4, true) !== 1 || d.getUint8(6) !== 8 || n < 2 || !(step > 0) || buf.byteLength !== 32 + 48 * n * nb) return null
  return { t0, step, n, c: Array.from({ length: nb }, (_, m) => Array.from({ length: 6 }, (_, k) => new Float64Array(buf, 32 + 8 * n * (6 * m + k), n))) }
}
/** Position (km) and velocity (km/s) of moon m at `ms` (unix ms); null outside the table. */
export function at(t: MoonTable, m: number, ms: number): { p: number[]; v: number[] } | null {
  const u = (ms / 1000 - t.t0) / t.step
  if (!(u >= 0 && u <= t.n - 1)) return null
  const i = Math.min(Math.floor(u), t.n - 2), s = u - i, s2 = s * s, s3 = s2 * s, h = t.step, a = 2 * s3 - 3 * s2 + 1, b = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2
  const da = 6 * s2 - 6 * s, db = 3 * s2 - 4 * s + 1, de = 3 * s2 - 2 * s, p = [0, 0, 0], v = [0, 0, 0]
  for (let k = 0; k < 3; k++) { const P = t.c[m][k], V = t.c[m][k + 3]; p[k] = a * P[i] + b * h * V[i] + c * P[i + 1] + e * h * V[i + 1]; v[k] = (da * (P[i] - P[i + 1]) + (db * h * V[i] + de * h * V[i + 1])) / h }
  return { p, v }
}
const ax = (a: number[]): Vec3 => [a[0] / AU_KM, a[2] / AU_KM, -a[1] / AU_KM] // ecliptic ICRF km to v2's axes (x, z, -y), AU
const cr = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/**
 * The moons of `host` at `ms` (unix ms) as the viewer's Satellite records (offset from the host in AU, track = the osculating ellipse through the moon, vertex 0 the moon, then the next half orbit,
 * then the half before it, so the seam is on the far side). A moon the table does not cover at that time is left out (never drawn wrongly). `hostPos` is the host's heliocentric position.
 */
export async function loadMoons(host: string, ms: number, hostPos: Vec3): Promise<(Satellite & { days: number; kmFromHost: number })[]> {
  const man = (await (await fetch(BASE + 'manifest.json')).json()) as { parents: Parent[] }, pa = man.parents.find((q) => q.parent === host)
  if (!pa) return []
  const tb = parse(await (await fetch(BASE + pa.file)).arrayBuffer()), out: (Satellite & { days: number; kmFromHost: number })[] = []
  if (!tb) return []
  TBL.set(host, { tb, names: pa.moons.map((q) => q.name) })
  pa.moons.forEach((mo, m) => {
    const h = at(tb, m, ms)
    if (!h) return
    const r = h.p, v = h.v, rl = Math.hypot(...r), gm = GM[host], L = cr(r, v), hl = Math.hypot(...L), hh = L.map((x) => x / hl), vh = cr(v, L)
    const ev = [0, 1, 2].map((k) => vh[k] / gm - r[k] / rl), e = Math.hypot(...ev), p = (hl * hl) / gm, rh = r.map((x) => x / rl), yh = cr(hh, rh), eh = e > 1e-9 ? ev.map((x) => x / e) : rh
    const nu0 = Math.atan2(cr(eh, rh).reduce((s, x, k) => s + x * hh[k], 0), eh.reduce((s, x, k) => s + x * rh[k], 0)), N = 360, track: Vec3[] = []
    for (let k = 0; k < N; k++) {
      const phi = (k <= N / 2 ? k : k - N) * ((2 * Math.PI) / N), rr = p / (1 + e * Math.cos(nu0 + phi)), cs = Math.cos(phi), sn = Math.sin(phi)
      track.push(ax([0, 1, 2].map((j) => rr * (cs * rh[j] + sn * yh[j]))))
    }
    const off = ax(r)
    out.push({ host: host as Satellite['host'], name: mo.name, color: COLOR[host], radiusKm: R[mo.name] ?? 0, pos: [hostPos[0] + off[0], hostPos[1] + off[1], hostPos[2] + off[2]], offset: off, track, days: days(rl, Math.hypot(...v), gm), kmFromHost: rl })
  })
  return out
}

/** A17: a table moon's offset from its host (AU, v2 axes) at `ms`, null when the table is not read or does not cover that time. */
export function offsetAt(name: string, ms: number): Vec3 | null {
  const e = TBL.get(HOST_OF[name]), m = e ? e.names.indexOf(name) : -1, h = e && m >= 0 ? at(e.tb, m, ms) : null
  return h ? ax(h.p) : null
}
const PERIOD: Record<string, number> = { Moon: 27.321661, Io: 1.769138, Europa: 3.551181, Ganymede: 7.154553, Callisto: 16.689018 } // the Moon and the Galilean moons (the viewer's own table, world.ts)
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d })
/** The info box lines of a moon (the Moon and the Galilean moons too): parent, mean radius, distance from the parent, period. */
export function facts(sats: Satellite[], n: string): [string, string][] | null {
  const s = sats.find((q) => q.name === n)
  return s ? [['Orbits', s.host], ['Mean radius', `${fmt(s.radiusKm, 1)} km`], [`Distance from ${s.host}`, `${fmt(Math.hypot(...s.offset) * AU_KM)} km`], ['Orbital period', `${fmt(s.days ?? PERIOD[n], 2)} days`], ['Orbit line shown', s.days != null ? 'A two-body ellipse through the table position' : 'The path over one period, from the ephemeris'], ...(n === 'Moon' ? [] : [['Shape', SIMPLE.includes(n) ? 'Simplified shape' : 'Sphere of the mean radius'], ...(n === 'Hyperion' ? [['Orientation', 'Orientation not modelled']] : []), ...(TEX.includes(n) ? [] : [['Imagery', 'No global imagery']])] as [string, string][])] : null
}
/** Read the host's moons and add them to the viewer's lists (satellites, targets, hosts) and, through the callbacks, the scene and the names. */
export async function read(host: string, ms: number, hostPos: Vec3, sats: Satellite[], targets: { name: string; pos: Vec3 }[], hosts: Map<string, string>, add: (s: Satellite) => void, label: (t: { name: string; pos: Vec3 }) => void): Promise<void> {
  try { for (const s of await loadMoons(host, ms, hostPos)) { const t = { name: s.name, pos: s.pos }; sats.push(s); targets.push(t); hosts.set(s.name, host); add(s); label(t) } } catch { /* the moons stay absent */ }
}
