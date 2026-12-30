// SatPOV v2 craft tables (PR 6 Stage B): the CRFT v1 binary format and the cubic Hermite rule, from the pipeline's docs/craft-tables.md (read only) and
// src/app/craft/table.py and interp.py. Pure functions, no DOM and no three.js, so the node tests and the lazy craft chunk share them.
// The browser has already gunzipped the file (the bucket serves it with Content-Encoding: gzip): what arrives here is the raw table.
export type Table = { t0: number; step: number; n: number; c: Float64Array[] } // t0: unix seconds; c: x, y, z (km), vx, vy, vz (km/s)

/** A 32-byte header (CRFT, version 1, 8 bytes per value, count, t0, step) then six float64 columns of `count`. null when it is not a valid table. */
export function parseTable(buf: ArrayBuffer): Table | null {
  if (buf.byteLength < 32) return null
  const d = new DataView(buf), n = d.getUint32(8, true), t0 = d.getFloat64(16, true), step = d.getFloat64(24, true)
  if (d.getUint32(0, true) !== 0x54465243 /* "CRFT" */ || d.getUint16(4, true) !== 1 || d.getUint8(6) !== 8 || n < 2 || !(step > 0) || !Number.isFinite(t0) || buf.byteLength !== 32 + 48 * n) return null
  return { t0, step, n, c: Array.from({ length: 6 }, (_, k) => new Float64Array(buf, 32 + 8 * n * k, n)) }
}

export const tEnd = (t: Table) => t.t0 + t.step * (t.n - 1)
export const covers = (t: Table, ms: number) => ms / 1000 >= t.t0 && ms / 1000 <= tEnd(t)

/** Position (km) and velocity (km/s) at `ms` (unix ms) by cubic Hermite between the nodes; the velocity is the derivative of that same curve. null outside the table. */
export function hermite(t: Table, ms: number): { p: [number, number, number]; v: [number, number, number] } | null {
  const u = (ms / 1000 - t.t0) / t.step
  if (!(u >= 0 && u <= t.n - 1)) return null
  const i = Math.min(Math.floor(u), t.n - 2), s = u - i, s2 = s * s, s3 = s2 * s, h = t.step
  const a = 2 * s3 - 3 * s2 + 1, b = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2 // position basis
  const da = 6 * s2 - 6 * s, db = 3 * s2 - 4 * s + 1, dc = -da, de = 3 * s2 - 2 * s // their derivatives in s (divide by step for per second)
  const p: [number, number, number] = [0, 0, 0], v: [number, number, number] = [0, 0, 0]
  for (let k = 0; k < 3; k++) {
    const P = t.c[k], V = t.c[k + 3]
    p[k] = a * P[i] + b * h * V[i] + c * P[i + 1] + e * h * V[i + 1]
    v[k] = (da * P[i] + db * h * V[i] + dc * P[i + 1] + de * h * V[i + 1]) / h
  }
  return { p, v }
}

/** The manifest's craft entry (the fields the viewer reads). */
export type TableRef = { file: string; count: number; step_s: number; start: string; coverage_end: string; centre?: string }
export type Entry = {
  name: string; slug: string; agency: string; class: string; launch: string; home: string; description: string
  status: string; status_date: string; status_confirmed: boolean; checked: string
  table?: TableRef; table_centred?: TableRef; centre?: { id: string; name: string }
}
export type Manifest = { retrieved: string; attribution: { credit: string; terms_note: string }; craft: Entry[] }

/** Find list order: operating, cruising, arriving, then carrier-only and anything unconfirmed. */
const ORDER = ['operating', 'cruising', 'arriving']
export const rank = (e: Entry) => { const i = ORDER.indexOf(e.status); return !e.status_confirmed || i < 0 ? ORDER.length : i }

/** The chips a craft can count on (the planets and the Sun), then System for everything that is not at one of them. */
export const CHIP_ORDER = ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'System']
/**
 * The chip a craft counts on, from the manifest's own fields (no craft list): an orbiter with a planet-centred table counts on that planet; a craft whose status is
 * cruising, or whose home is the outer solar system, counts on System (badge only: the System chip is still the reset); a Sun-Earth point on Earth; a Sun orbit on the
 * Sun; a home that is a planet's name on that planet; anything else on System.
 */
export function chipOf(e: Entry): string {
  const centre = e.table_centred && (e.centre?.name ?? e.table_centred.centre)
  if (centre) return centre === 'Moon' ? 'Earth' : centre // A16 (Q3): a Moon orbiter counts on the Earth chip
  if (e.status === 'cruising' || /outer solar system/i.test(e.home)) return 'System'
  if (/^sun-earth/i.test(e.home)) return 'Earth'
  if (/^sun\b/i.test(e.home) || /solar orbit/i.test(e.home)) return 'Sun' // A16 (Q2): STEREO-A (Earth-leading solar orbit) counts on the Sun
  return CHIP_ORDER.includes(e.home) ? e.home : 'System'
}

/** The one in-transit rule (A1): a craft that counts on System, i.e. not at a planet or the Sun. The System panel and the find list both use it. */
export const inTransit = (e: Entry) => chipOf(e) === 'System'
export const TRANSIT_GROUP = 'In transit'
const centreOf = (e: Entry) => (e.table_centred ? (e.centre?.name ?? e.table_centred.centre) : undefined)
/** A16 (Q1 to Q3): a craft that orbits a planet is listed under that planet's name, one that orbits the Moon under "Moon orbit", STEREO-A under "Sun orbit"; the rest under the manifest's home. */
const groupOf = (e: Entry) => (inTransit(e) ? TRANSIT_GROUP : centreOf(e) === 'Moon' ? 'Moon orbit' : centreOf(e) ?? (/solar orbit/i.test(e.home) ? 'Sun orbit' : e.home))

/** Craft grouped by manifest home, with every in-transit craft in one group "In transit" (groups in chip order, then by label), each group active first, then by name. */
export function groupCraft<T extends Entry>(list: T[]): { home: string; items: T[] }[] {
  const order = (home: string) => Math.min(...list.filter((c) => groupOf(c) === home).map((c) => CHIP_ORDER.indexOf(chipOf(c)))) // a group sits at its first chip
  const homes = [...new Set(list.map(groupOf))].sort((a, b) => order(a) - order(b) || a.localeCompare(b))
  return homes.map((home) => ({ home, items: list.filter((c) => groupOf(c) === home).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)) }))
}

/** GM (km^3/s^2) of the central bodies: the Sun, and the planets that have an orbiter table. */
export const GM: Record<string, number> = { Sun: 1.32712e11, Jupiter: 1.26687e8, Mars: 4.2828e4, Mercury: 2.2032e4, Moon: 4902.8 }
/** Osculating period (s) from the distance r (km) and speed v (km/s) about a body of GM; Infinity when the orbit is unbound (or the body is unknown). */
export function period(r: number, v: number, gm: number | undefined): number {
  if (!gm) return Infinity
  const a = 1 / (2 / r - (v * v) / gm)
  return a > 0 ? 2 * Math.PI * Math.sqrt((a * a * a) / gm) : Infinity
}
/** The stretch of a table that is drawn: one period each way from `nowS` (unix s), clipped to the table. `clipped` is false when the whole period each way fits. */
export function stretch(t: Table, nowS: number, T: number): { from: number; to: number; clipped: boolean } {
  const from = Math.max(t.t0, nowS - T), to = Math.min(tEnd(t), nowS + T)
  return { from, to, clipped: from > nowS - T || to < nowS + T }
}

/** Screen clusters: craft whose diamonds are closer than `px` (chained) merge. Returns member index lists in input order. */
export function cluster(pts: [number, number][], px: number): number[][] {
  const root = pts.map((_, i) => i)
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])))
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < px) root[find(j)] = find(i)
  const out = new Map<number, number[]>()
  pts.forEach((_, i) => { const r = find(i); out.set(r, [...(out.get(r) ?? []), i]) })
  return [...out.values()]
}

// C3c2 W 1, 5: a craft at the clock's time. The time is held at the table's first or last sample outside the table (and the date of that sample says so: no extrapolation here), and a path is rebuilt only when the clock has left the part that is drawn.
/** The time to read the table at for the clock time `ms` (unix ms) and, when held, the date (YYYY-MM-DD) of the sample it is held at. */
export const heldState = (t: Table, ms: number): { T: number; held: string | null } => { const a = t.t0 * 1000, b = tEnd(t) * 1000; return { T: Math.min(b, Math.max(a, ms)), held: ms > b || ms < a ? new Date(ms > b ? b : a).toISOString().slice(0, 10) : null } }
/** A path built at `built` (ms) is due for a rebuild at `ms`: one `spanMs` away (an osculating ellipse: a 720th of its period; a tabulated path: a 200th of its window), or the clock left the window `win` (seconds). */
export const pathDue = (ms: number, built: number, spanMs: number, win?: { from: number; to: number } | null) => Math.abs(ms - built) >= spanMs || (!!win && (ms < win.from * 1000 || ms > win.to * 1000))
