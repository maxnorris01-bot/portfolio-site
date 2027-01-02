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
/** A17b U3: the info box's imagery row of every moon that has one (the credits record, docs/imagery-credits.md, has the sources). */
const CASS = 'Global map: Cassini enhanced colour (extends into UV and IR), NASA/JPL-Caltech/SSI/LPI', JPL = 'Caltech/JPL/USGS', NONE = 'No global imagery. Colour indicative.'
const FILL = ' Partial coverage: unmapped areas shown as a plain average tone.' // A17c: the maps whose voids the build filled (scripts/moon-maps/build.mjs)
const coloured = (src: string, credit: string, basis: string, fill = false) => `Global map: ${src}, ${credit}. Greyscale map with indicative colour (${basis}); not measured colour.${fill ? FILL : ''}`
const URA = 'grey, slightly reddened with distance from Uranus (Miranda least, Titania and Oberon most)', U = `Global map: Voyager 2, ${JPL}. Greyscale map with indicative colour (${URA}). Voyager 2 imaged mainly the southern hemisphere; the rest is a mirrored copy, not real imagery.`, VIK = `Global map: Viking, ${JPL}. Greyscale map with an indicative reddish tint; not measured colour.`
const GAL = (basis: string, fill = false) => coloured('JPL Solar System Simulator texture', 'NASA/JPL-Caltech', basis, fill)
const IMG: Record<string, string> = {
  Mimas: CASS, Enceladus: CASS, Tethys: CASS, Dione: CASS, Rhea: CASS, Iapetus: CASS + FILL, Hyperion: NONE, Phoebe: NONE, Proteus: NONE, Phobos: VIK, Deimos: VIK + FILL,
  Titan: coloured('Cassini ISS mosaic', 'NASA/JPL-Caltech/SSI (Cassini ISS Team), published by USGS Astrogeology; please cite the authors', 'orange from the atmospheric haze; surface map (infrared, seen through the haze) shown faintly'),
  Io: 'Global map: Voyager with Galileo false-colour mosaic (violet, green, near-infrared), NASA/JPL-Caltech/USGS. Enhanced colour.',
  Europa: GAL('blue-white water ice, reddish-brown where non-ice material is concentrated'), Ganymede: GAL('brownish-grey rock and ice mixture'), Callisto: GAL('dark ice-poor material with brighter ice; hue assumed', true),
  Ariel: U, Umbriel: U, Titania: U, Oberon: U, Miranda: U, Triton: `Global map: Voyager 2, ${JPL}. Partial coverage; colour approximate.${FILL}`,
}
export const SIMPLE = ['Phobos', 'Deimos', 'Hyperion', 'Proteus', 'Phoebe', 'Mimas']
/** Moons left out of the sky for now: no global map has been vetted for them, so they would be plain grey balls. Their table rows stay (the moon indexes do not change); remove a name here to bring it back. */
export const HIDDEN = new Set(['Hyperion', 'Phoebe', 'Proteus'])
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

/** One table moon at `ms`: its offset from the host (AU), the osculating ellipse through it (360 points, vertex 0 the moon, then the next half orbit, then the half before it), its period and its distance from the host (km); null outside the table. */
function moonAt(host: string, tb: MoonTable, m: number, ms: number) {
  const h = at(tb, m, ms)
  if (!h) return null
  const r = h.p, v = h.v, rl = Math.hypot(...r), gm = GM[host], L = cr(r, v), hl = Math.hypot(...L), hh = L.map((x) => x / hl), vh = cr(v, L)
  const ev = [0, 1, 2].map((k) => vh[k] / gm - r[k] / rl), e = Math.hypot(...ev), p = (hl * hl) / gm, rh = r.map((x) => x / rl), yh = cr(hh, rh), eh = e > 1e-9 ? ev.map((x) => x / e) : rh
  const nu0 = Math.atan2(cr(eh, rh).reduce((s, x, k) => s + x * hh[k], 0), eh.reduce((s, x, k) => s + x * rh[k], 0)), N = 360, track: Vec3[] = []
  for (let k = 0; k < N; k++) {
    const phi = (k <= N / 2 ? k : k - N) * ((2 * Math.PI) / N), rr = p / (1 + e * Math.cos(nu0 + phi)), cs = Math.cos(phi), sn = Math.sin(phi)
    track.push(ax([0, 1, 2].map((j) => rr * (cs * rh[j] + sn * yh[j]))))
  }
  return { off: ax(r), track, days: days(rl, Math.hypot(...v), gm), km: rl }
}
/** C3c2 W 2: the clock moved to `ms`: every table moon read so far is placed at its table's state for that time (held at the table's first or last sample outside it), in place (the arrays keep their identity); `hostPos` gives a host's current heliocentric position. */
export function retime(sats: Satellite[], ms: number, hostPos: (h: string) => Vec3 | undefined): number {
  let n = 0
  for (const s of sats) {
    const e = TBL.get(s.host), m = e ? e.names.indexOf(s.name) : -1, hp = hostPos(s.host)
    if (!e || m < 0 || !hp) continue
    const t = Math.min(e.tb.t0 * 1000 + (e.tb.n - 1) * e.tb.step * 1000, Math.max(e.tb.t0 * 1000, ms)), q = moonAt(s.host, e.tb, m, t)
    if (!q) continue
    for (let k = 0; k < 3; k++) { s.offset[k] = q.off[k]; s.pos[k] = hp[k] + q.off[k] }
    s.track.length = 0; s.track.push(...q.track); s.days = q.days; (s as { kmFromHost?: number }).kmFromHost = q.km; n++
  }
  return n
}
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
    if (HIDDEN.has(mo.name)) return
    const q = moonAt(host, tb, m, ms)
    if (!q) return
    out.push({ host: host as Satellite['host'], name: mo.name, color: COLOR[host], radiusKm: R[mo.name] ?? 0, pos: [hostPos[0] + q.off[0], hostPos[1] + q.off[1], hostPos[2] + q.off[2]], offset: q.off, track: q.track, days: q.days, kmFromHost: q.km })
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
  return s ? [['Orbits', s.host], ['Mean radius', `${fmt(s.radiusKm, 1)} km`], [`Distance from ${s.host}`, `${fmt(Math.hypot(...s.offset) * AU_KM)} km`], ['Orbital period', `${fmt(s.days ?? PERIOD[n], 2)} days`], ['Orbit line shown', s.days != null ? 'A two-body ellipse through the table position' : 'The path over one period, from the ephemeris'], ...(n === 'Moon' ? [] : [['Shape', SIMPLE.includes(n) ? 'Simplified shape' : 'Sphere of the mean radius'], ...(n === 'Hyperion' ? [['Orientation', 'Orientation not modelled']] : []), ['Imagery', IMG[n] ?? 'No global imagery']] as [string, string][])] : null
}
/** Read the host's moons and add them to the viewer's lists (satellites, targets, hosts) and, through the callbacks, the scene and the names. */
export async function read(host: string, ms: number, hostPos: Vec3, sats: Satellite[], targets: { name: string; pos: Vec3 }[], hosts: Map<string, string>, add: (s: Satellite) => void, label: (t: { name: string; pos: Vec3 }) => void): Promise<void> {
  try { for (const s of await loadMoons(host, ms, hostPos)) { const t = { name: s.name, pos: s.pos }; sats.push(s); targets.push(t); hosts.set(s.name, host); add(s); label(t) } } catch { /* the moons stay absent */ }
}

/** A17b U1: the lock on a moon (A13: craft.ts's pulse and growth). While the flight's target is a moon its marker pulses with the hold (opacity eased 100% to 45%, three times: `uDim` is the share taken off) and is drawn at half size, growing to full over the last 30% of the travel
 *  (`userData.k`, read by bodies.ts's applyMarkers); none under reduced motion. `lk` is camera.ts's lockAt: [phase (1 the hold, 2 the travel), progress]. */
export function lock(sats: { name: string; marker: unknown }[] | undefined, n: string | undefined, lk: number[] | null, calm: boolean) {
  for (const s of sats ?? []) {
    const m = s.marker as { userData: { k?: number }; material: { uniforms: { uDim: { value: number } } } } | null
    if (!m) continue
    const on = s.name === n && !!lk && !calm, g = on ? Math.min(1, Math.max(0, ((lk![0] === 2 ? lk![1] : 0) - 0.7) / 0.3)) : 1
    m.material.uniforms.uDim.value = on && lk![0] === 1 ? 0.55 * (0.5 - 0.5 * Math.cos(6 * Math.PI * lk![1])) : 0
    m.userData.k = on ? 0.5 + 0.5 * g * g * (3 - 2 * g) : 1
  }
}

/**
 * A17b U2: the target under a click or tap. A moon is hit within its marker radius (9 css px times the marker scale setting) plus 14 css px (a touch: at least 22 px), or on its name's text box (or the highlight label that replaces a hovered name); a planet or the Sun within 12 px of its marker or on its name's text box.
 * Where areas overlap the nearest marker centre wins. `at` projects a target to css px (null: behind the camera); the names are the DOM labels of `host`.
 */
const NAMES = new Map<string, number[]>()
export function pick<T extends { name: string }>(ts: T[], at: (t: T) => number[] | null, hosts: Map<string, string>, on: string | null, x: number, y: number, touch: boolean, scale: { markerOuter: number }, host: HTMLElement): T | null {
  const o = host.getBoundingClientRect(), box = new Map<string, number[]>()
  // A17d: the boxes are kept in the host's coordinates; a hovered name is replaced by its highlight label, so its box is the label's together with the name's last box (the pointer is still where the name was)
  for (const e of host.querySelectorAll<HTMLElement>('.sp2-pname:not([hidden]), .sp2-label:not([hidden])')) {
    const r = e.getBoundingClientRect(), k = e.textContent ?? '', n = [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top], was = e.className === 'sp2-label' ? NAMES.get(k) : undefined
    if (e.className !== 'sp2-label') NAMES.set(k, n)
    box.set(k, was ? [Math.min(n[0], was[0]), Math.min(n[1], was[1]), Math.max(n[2], was[2]), Math.max(n[3], was[3])] : n)
  }
  let best: T | null = null, bd = 1e9
  for (const t of ts) {
    const m = hosts.has(t.name)
    if (m && hosts.get(t.name) !== on) continue
    const p = at(t)
    if (!p) continue
    const d = Math.hypot(p[0] - x, p[1] - y), b = box.get(t.name)
    if (d < bd && ((m ? d <= Math.max(9 * scale.markerOuter + 14, touch ? 22 : 0) : d < 12) || (!!b && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]))) { bd = d; best = t }
  }
  return best
}

/**
 * Moons A, A17b: the host whose moons show: the focus's (a moon's host, or the planet itself); in a flight, the host of the moon it flies to (a table moon or a Galilean one, so the marker and name that pulse in the lock are there
 * from the start; the Moon's own flights are as before), else a host the camera is within 50 radii of. `hs` are the hosts that have moons; `rel(h)` is the camera's distance from h in its radii.
 */
export function on(focus: { body: string } | null, flight: { kind: string; body?: string } | null, hosts: Map<string, string>, hs: string[], rel: (h: string) => number): string | null {
  let o: string | null = focus ? hosts.get(focus.body) ?? focus.body : null
  if (!o && flight) { const b = flight.kind !== 'out' && flight.body ? hosts.get(flight.body) : undefined; o = b && b !== 'Earth' ? b : hs.find((h) => rel(h) <= 50) ?? null }
  return o && hs.includes(o) ? o : null
}
