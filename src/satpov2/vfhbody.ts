// C3j 2: picking a planet or the Sun from View from here. Pure (no imports). The candidates come from backdrop.ts (projected with the satellite's camera); a body behind the Earth's disc is not pickable; the nearest within its reach wins.
export const BODY_PX = { mouse: 10, touch: 16 }
export type BodyCand = { name: string; x: number; y: number; /** the apparent radius of the disc in css px (0 for a dot) */ discPx: number; /** angle at the camera between the body and the Earth's centre, radians */ angle: number }
/** Whether a body lies behind the Earth's disc: its direction is within the Earth's angular radius (the limb, asin(1 / distance in Earth radii)) of the Earth's centre. */
export const behindEarthDisc = (angle: number, limb: number): boolean => angle < limb
/** The nearest body within max(10 px, its disc radius) of the tap (16 px for touch), not one behind the Earth; null when none. */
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
export type Hit = 'moon' | 'sat' | 'body' | 'star' | 'none'
/** What a tap selects when several are in reach: the Moon, then a satellite, then a planet or the Sun, then a star. */
export const priority = (h: { moon: boolean; sat: boolean; body: boolean; star: boolean }): Hit => (h.moon ? 'moon' : h.sat ? 'sat' : h.body ? 'body' : h.star ? 'star' : 'none')
