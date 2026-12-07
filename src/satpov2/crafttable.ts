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

/** The chip each manifest home label belongs to (docs/checkpoint): a planet's own name maps to its chip; the three non-planet labels are mapped here. */
export const HOME_CHIP: Record<string, string> = { 'Sun orbit': 'Sun', 'Sun-Earth L2': 'Earth', 'outer solar system': 'Neptune' }
export const chipOf = (home: string) => HOME_CHIP[home] ?? home
/** Chip order for the groups of the find list (Sun, then the planets outward). */
export const CHIP_ORDER = ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
export const homeOrder = (home: string) => { const i = CHIP_ORDER.indexOf(chipOf(home)); return i < 0 ? CHIP_ORDER.length : i }

/** Craft grouped by manifest home (groups in chip order, then by label), each group active first, then by name. */
export function groupCraft<T extends Entry>(list: T[]): { home: string; items: T[] }[] {
  const homes = [...new Set(list.map((c) => c.home))].sort((a, b) => homeOrder(a) - homeOrder(b) || a.localeCompare(b))
  return homes.map((home) => ({ home, items: list.filter((c) => c.home === home).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)) }))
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
