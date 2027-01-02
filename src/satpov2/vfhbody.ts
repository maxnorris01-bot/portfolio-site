// C3j 2: picking a planet or the Sun from View from here. Pure (no imports). The candidates come from backdrop.ts (projected with the satellite's camera); a body behind the Earth's disc is not pickable; the nearest within its reach wins.
export const BODY_PX = { mouse: 16, touch: 24 } // C3k: was 10 / 16
export type BodyCand = { name: string; x: number; y: number; /** the apparent radius of the disc in css px (0 for a dot) */ discPx: number; /** angle at the camera between the body and the Earth's centre, radians */ angle: number }
/** Whether a body lies behind the Earth's disc: its direction is within the Earth's angular radius (the limb, asin(1 / distance in Earth radii)) of the Earth's centre. */
export const behindEarthDisc = (angle: number, limb: number): boolean => angle < limb
/** The nearest body within max(16 px, its disc radius) of the tap (16 px for touch), not one behind the Earth; null when none. */
export function pickBody(cands: BodyCand[], px: number, py: number, touch: boolean, limb: number): string | null {
  const base = touch ? BODY_PX.touch : BODY_PX.mouse
  let best: string | null = null, bestD = Infinity
  for (const c of cands) {
    if (behindEarthDisc(c.angle, limb)) continue
    const d = Math.hypot(c.x - px, c.y - py)
    if (d <= Math.max(base, c.discPx) && d < bestD) { best = c.name; bestD = d }
  }
  return best
}
/** C3k: the ring on the selected planet or the Sun in View from here: its diameter (the drawn disc plus a margin, never under 26 px) and whether it shows (not behind the Earth's disc, inside the box). */
export const ringSize = (discPx: number): number => Math.max(26, 2 * (discPx + 8))
export const ringShows = (p: { x: number; y: number; behind: boolean } | null, w: number, h: number): boolean => !!p && !p.behind && p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h
export type Hit = 'moon' | 'sat' | 'body' | 'star' | 'none'
/** What a tap selects when several are in reach: the Moon, then a satellite, then a planet or the Sun, then a star. */
export const priority = (h: { moon: boolean; sat: boolean; body: boolean; star: boolean }): Hit => (h.moon ? 'moon' : h.sat ? 'sat' : h.body ? 'body' : h.star ? 'star' : 'none')
/** The pinhole projection of camera.ts project(), kept here so that backdrop.ts needs no import of camera.ts (which would make a chunk of its own): a point to css px for a camera at `pos` looking at `target` with `up`, vertical field of view `fovDeg`; null when behind the camera. */
export function projectPose(pos: number[], target: number[], up: number[], p: number[], w: number, h: number, fovDeg: number): [number, number] | null {
  const n = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cr = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const f = n([target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]]), r = n(cr(f, up)), u = cr(r, f), d = [p[0] - pos[0], p[1] - pos[1], p[2] - pos[2]], z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]
  if (z <= 0) return null
  const k = h / 2 / Math.tan((fovDeg * Math.PI) / 360)
  return [w / 2 + ((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / z) * k, h / 2 - ((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z) * k]
}
