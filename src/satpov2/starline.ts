// C3b2 2: the selected star's line to the Sun. The star is at `s`, the Sun's drawn centre at `f` (css px in a w x h map, either may be outside); the part of the segment inside the map is drawn,
// so a Sun off the map leaves the line running from the star toward it and stopping at the map's edge (Liang-Barsky); a segment that misses the map draws nothing (a segment parallel to an edge and outside it is clipped away by the canvas).
export function clipSeg(s: readonly [number, number], f: readonly [number, number], w: number, h: number): [number, number, number, number] | null {
  let a = 0, b = 1
  for (const [q, e, m] of [[s[0], f[0], w], [s[1], f[1], h]]) {
    const d = e - q
    if (d) { const u = -q / d, v = (m - q) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)) }
  }
  return a < b ? [s[0] + (f[0] - s[0]) * a, s[1] + (f[1] - s[1]) * a, s[0] + (f[0] - s[0]) * b, s[1] + (f[1] - s[1]) * b] : null
}
