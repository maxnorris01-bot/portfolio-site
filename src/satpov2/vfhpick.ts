// C3i 5: picking another satellite from View from here. Pure (no imports): the engine's positions are in Earth radii, the camera is the viewing satellite. A click within a small radius of a satellite's dot selects the nearest one; a satellite beats a
// star (it is nearer); a satellite behind the Earth's disc (the line from the camera to it crosses the Earth) and the viewing satellite itself are not pickable.
export type V3 = [number, number, number]
export const PICK_PX = { mouse: 16, touch: 24 } // C3k: was 10 / 16 (the dots are tiny)
/** Whether the straight line from the camera `c` to the point `p` passes through the Earth (a unit sphere), i.e. the point is behind the Earth's disc. */
export function occludedByEarth(c: V3, p: V3): boolean {
  const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2], a = dx * dx + dy * dy + dz * dz
  if (a === 0) return false
  const b = 2 * (c[0] * dx + c[1] * dy + c[2] * dz), k = c[0] * c[0] + c[1] * c[1] + c[2] * c[2] - 1, disc = b * b - 4 * a * k
  if (disc <= 0) return false
  const t = (-b - Math.sqrt(disc)) / (2 * a)
  return t > 0 && t < 1
}
/** The index of the satellite nearest to the click (px, py) within `radius` css px, or null. `project` gives a satellite's screen position (null when it is behind the camera); `visible` is false for a hidden one (the Satellites control); `skip` is the viewing satellite. */
export function pickSatellite(pos: ArrayLike<number>, visible: (i: number) => boolean, project: (x: number, y: number, z: number) => [number, number] | null, camera: V3, px: number, py: number, radius: number, skip = -1, through = false): number | null {
  let best: number | null = null, bestD2 = radius * radius
  const n = Math.floor(pos.length / 3)
  for (let i = 0; i < n; i++) {
    if (i === skip || !visible(i)) continue
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    if (x === 0 && y === 0 && z === 0) continue // (not placed yet)
    const s = project(x, y, z); if (!s) continue
    const d2 = (s[0] - px) ** 2 + (s[1] - py) ** 2
    if (d2 >= bestD2) continue
    if (!through && occludedByEarth(camera, [x, y, z])) continue // C3k: `through` picks a dot drawn through the Earth too
    best = i; bestD2 = d2
  }
  return best
}
/** A click that has both a satellite and a star in reach selects the satellite; with neither, nothing. */
export const winner = (sat: number | null, star: number | null): 'sat' | 'star' | 'none' => (sat !== null ? 'sat' : star !== null ? 'star' : 'none')
