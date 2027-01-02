// C3h item 0: constellation lines behind the Earth. The figure drawn over the engine's Earth (View from here, the Earth view) is a line on the sky sphere (directions); the parts whose line of sight from the camera meets a body's disc are drawn
// dashed and fainter. Pure maths (no DOM, no three.js), so the node tests run it; the sky chunk loads it the first time a figure is drawn over the engine.
export type V3 = [number, number, number]
/** An occluder as the camera sees it: the unit direction to its centre and the angular radius of its disc, asin(R / d). */
export type Occluder = { c: V3; lim: number }
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const clamp1 = (x: number) => Math.max(-1, Math.min(1, x))
/** The angle (radians) between two unit directions. */
export const angleBetween = (a: V3, b: V3) => Math.acos(clamp1(dot(a, b)))
/** The disc's angular radius from the camera at distance `d` from a body of radius `R` (the same units): asin(R / d); 0 when the camera is inside the body (nothing is hidden by it). */
export const limbAngle = (R: number, d: number) => (d > R ? Math.asin(R / d) : 0)
/** Is a direction blocked: the angle between it and the direction to the body's centre is less than the disc's angular radius. */
export const blockedDir = (dir: V3, centre: V3, lim: number) => angleBetween(dir, centre) < lim
export const blockedByAny = (dir: V3, occ: Occluder[]) => { for (const o of occ) if (angleBetween(dir, o.c) < o.lim) return true; return false }
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
/** The point at fraction t along the great-circle arc from a to b (unit directions). */
export const slerp = (a: V3, b: V3, t: number): V3 => {
  const w = angleBetween(a, b); if (w < 1e-9) return a
  const s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s
  return norm([a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y])
}
/** The least angle (radians) from the direction `c` to the great-circle arc a to b (the arc's ends included). */
export const arcDistance = (a: V3, b: V3, c: V3): number => {
  const w = angleBetween(a, b), ends = Math.min(angleBetween(a, c), angleBetween(b, c)); if (w < 1e-9) return ends
  const n = norm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]), off = Math.asin(clamp1(dot(n, c))) // the angle from c to the arc's great circle
  const p = norm([c[0] - n[0] * dot(n, c), c[1] - n[1] * dot(n, c), c[2] - n[2] * dot(n, c)]) // c's foot on that circle
  return angleBetween(a, p) <= w && angleBetween(b, p) <= w ? Math.min(Math.abs(off), ends) : ends
}
export type Run = { pts: V3[]; blocked: boolean }
/**
 * One figure segment (the great-circle arc from a to b) as runs of the same kind: when no occluder comes near it, a single visible run [a, b] (so that a scene where nothing is blocked draws exactly the same line as before);
 * otherwise the arc is cut into pieces of at most `stepRad`, each classified by its midpoint, and consecutive pieces of one kind are joined into a run (a polyline, so a dash pattern runs on along it). `blocked` and `total` are the arc lengths (radians).
 */
export function splitSegment(a: V3, b: V3, occ: Occluder[], stepRad = (1.5 * Math.PI) / 180): { runs: Run[]; blocked: number; total: number } {
  const total = angleBetween(a, b)
  let near = false; for (const o of occ) if (o.lim > 0 && arcDistance(a, b, o.c) < o.lim + 0.01) { near = true; break }
  if (!near) return { runs: [{ pts: [a, b], blocked: false }], blocked: 0, total }
  const n = Math.max(1, Math.ceil(total / stepRad)), runs: Run[] = []; let blocked = 0
  let prev = a
  for (let i = 1; i <= n; i++) {
    const q = i === n ? b : slerp(a, b, i / n), mid = slerp(a, b, (i - 0.5) / n), bl = blockedByAny(mid, occ), last = runs[runs.length - 1]
    if (bl) blocked += total / n
    if (last && last.blocked === bl) last.pts.push(q); else runs.push({ pts: [prev, q], blocked: bl })
    prev = q
  }
  if (blocked === 0) return { runs: [{ pts: [a, b], blocked: false }], blocked: 0, total } // (near a disc but not behind it: the line is drawn exactly as before, as one segment)
  return { runs, blocked, total }
}
/** The drawing parameters: the visible parts are drawn exactly as before (a 5 px dark halo and a 2 px white core); the blocked parts are fainter and dashed. */
export const VISIBLE = { halo: { width: 5, colour: 'rgba(5,7,13,0.85)' }, core: { width: 2, colour: '#ffffff' } } as const
export const BLOCKED = { halo: { width: 5, colour: 'rgba(5,7,13,0.30)' }, core: { width: 2, colour: 'rgba(255,255,255,0.35)' }, dash: [6, 4] as [number, number] } as const
