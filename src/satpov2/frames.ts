// SatPOV v2 frames (PR 3): the solar frame (AU, origin the Sun), one frame per planet (unit its radius, origin its centre) and the Moon's,
// nested in Earth's. A planet frame is active within 3,000 radii of the nearest planet and released beyond 3,300 (hysteresis). The Moon
// frame is sized from the Moon's distance to Earth: active within a quarter of that distance, released beyond 1.1 times that.
import { AU_KM, len, mul, sub, type BodyName, type PlanetName, type Vec3, type World } from './world'

export const PLANET_IN = 3000
export const PLANET_OUT = 3300
export const MOON_IN_FRACTION = 0.25
export const MOON_OUT_FACTOR = 1.1

export type FrameId = 'solar' | BodyName
export type HandOff = { frame: BodyName; to: 'in' | 'out' }

export function createFrames(world: World) {
  const body = (n: BodyName) => (n === 'Moon' ? world.moon! : world.planets.find((p) => p.name === n)!)
  const rAU = (n: BodyName) => body(n).radiusKm / AU_KM
  const earth = body('Earth')
  const moonIn = MOON_IN_FRACTION * len(sub(world.moon ? world.moon.pos : earth.pos, earth.pos))
  const moonOut = MOON_OUT_FACTOR * moonIn
  let planet: PlanetName | null = null, moon = false
  const dist = (p: Vec3, n: BodyName) => len(sub(p, body(n).pos)) / rAU(n)

  return {
    /** The Moon frame's hand-off distances, AU. */
    moonIn, moonOut,
    get planet() { return planet },
    get moon() { return moon },
    /** The deepest active frame. */
    get deepest(): FrameId { return moon ? 'Moon' : planet ?? 'solar' },
    origin: (id: FrameId): Vec3 => (id === 'solar' ? [0, 0, 0] : body(id).pos),
    radiusAU: (id: FrameId) => (id === 'solar' ? 1 : rAU(id)),
    /** A heliocentric AU point in a frame's units. */
    toFrame(id: FrameId, p: Vec3): Vec3 { return id === 'solar' ? p : mul(sub(p, body(id).pos), 1 / rAU(id)) },
    /** A frame point back to heliocentric AU. */
    fromFrame(id: FrameId, p: Vec3): Vec3 { if (id === 'solar') return p; const o = body(id).pos, r = rAU(id); return [o[0] + p[0] * r, o[1] + p[1] * r, o[2] + p[2] * r] },
    /** Update the active frames for a camera position (AU); returns the hand-offs of this call. */
    update(cam: Vec3): HandOff[] {
      const ev: HandOff[] = []
      if (moon && (planet !== 'Earth' || len(sub(cam, world.moon!.pos)) > moonOut)) { moon = false; ev.push({ frame: 'Moon', to: 'out' }) }
      if (planet && dist(cam, planet) > PLANET_OUT) { ev.push({ frame: planet, to: 'out' }); planet = null }
      if (!planet) {
        let best: PlanetName | null = null, bd = PLANET_IN
        for (const p of world.planets) { const d = dist(cam, p.name); if (d < bd) { bd = d; best = p.name } }
        if (best) { planet = best; ev.push({ frame: best, to: 'in' }) }
      }
      if (!moon && planet === 'Earth' && world.moon && len(sub(cam, world.moon.pos)) < moonIn) { moon = true; ev.push({ frame: 'Moon', to: 'in' }) }
      return ev
    },
  }
}
export type Frames = ReturnType<typeof createFrames>
