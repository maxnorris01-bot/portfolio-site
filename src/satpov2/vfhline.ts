// C3j 1: the orbit loop and the line to the Earth's centre of a satellite picked from View from here. Pure helpers (the drawing is in earthsat.ts, with the colours and widths of the Earth view).
export type V3 = [number, number, number]
// (the same test as vfhpick.ts occludedByEarth, kept here so that this module has no import and the node tests can load it)
const behindEarth = (c: V3, p: V3): boolean => { const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2], a = dx * dx + dy * dy + dz * dz; if (a === 0) return false; const b = 2 * (c[0] * dx + c[1] * dy + c[2] * dz), k = c[0] * c[0] + c[1] * c[1] + c[2] * c[2] - 1, d = b * b - 4 * a * k; if (d <= 0) return false; const t = (-b - Math.sqrt(d)) / (2 * a); return t > 0 && t < 1 }
export const STEPS = 360 // the orbit: 361 samples from half a period before to half a period after
/** Whether a line and orbit are drawn: a satellite is picked and it is not the one the view is from. */
export const drawn = (picked: number, viewing: number): boolean => picked >= 0 && picked !== viewing
/** The loop is built around the time it was built for; it is built again when the time is a quarter of a sample step away from that (the satellite stays within a fraction of a degree of the loop). */
export const orbitDue = (builtMs: number, nowMs: number, periodMs: number): boolean => Math.abs(nowMs - builtMs) >= periodMs / (STEPS * 4)
/** The first and last samples are one period apart, so a perturbed orbit (J2 turns the plane) does not meet itself: the gap is shared out between the two ends, nothing at the satellite (the middle sample). In place. */
export function spreadGap(P: (V3 | null)[]): (V3 | null)[] {
  const n = P.length - 1, a0 = P[0], a1 = P[n]
  if (!a0 || !a1) return P
  const gap: V3 = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]]
  for (let k = 0; k <= n; k++) { const q = P[k]; if (!q) continue; const w = (Math.abs(k - n / 2) / (n / 2)) * (k < n / 2 ? 0.5 : -0.5); P[k] = [q[0] + gap[0] * w, q[1] + gap[1] * w, q[2] + gap[2] * w] }
  return P
}
/** The runs of consecutive samples that can be seen (on the screen and not behind the Earth): a hidden or missing sample ends a run. */
export function visibleRuns(pts: ([number, number] | null)[], vis: boolean[]): [number, number][][] {
  const runs: [number, number][][] = []
  let cur: [number, number][] | null = null
  for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (p && vis[k]) { if (!cur) runs.push((cur = [])); cur.push(p) } else cur = null }
  return runs
}
/** The point where the line from the satellite to the Earth's centre meets the surface (unit radius), and whether it can be seen from the camera (not behind the Earth's disc). */
export function surfacePoint(P: V3, camera: V3): { point: V3; visible: boolean } {
  const l = Math.hypot(P[0], P[1], P[2]) || 1, point: V3 = [P[0] / l, P[1] / l, P[2] / l]
  return { point, visible: !behindEarth(camera, point) }
}
