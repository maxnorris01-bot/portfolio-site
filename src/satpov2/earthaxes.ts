// SatPOV v2 PR 4: the fixed rotation between v2's axes (ecliptic J2000 as x, z, -y) and the globe engine's scene axes (equator of date as
// x, z, -y) at the clock instant, and the engine's Earth orientation expressed in v2 axes (earthRotationY(gstime), as the engine sets it).
import { CombineRotation, InverseRotation, RotateVector, Rotation_ECL_EQJ, Rotation_EQJ_EQD, Vector, MakeTime } from 'astronomy-engine'
import { gstime } from 'satellite.js'
import { earthRotationY } from '../globe/frames'
import type { Vec3 } from './world'

export function axesAt(time: Date) {
  const t = MakeTime(time)
  const toEngine = CombineRotation(Rotation_ECL_EQJ(), Rotation_EQJ_EQD(t)), toV2 = InverseRotation(toEngine)
  const run = (r: typeof toEngine, v: Vec3): Vec3 => { const e = RotateVector(r, new Vector(v[0], -v[2], v[1], t)); return [e.x, e.z, -e.y] }
  return {
    /** A v2 vector in engine scene axes. */
    v2ToEngine: (v: Vec3) => run(toEngine, v),
    /** An engine scene vector in v2 axes. */
    engineToV2: (v: Vec3) => run(toV2, v),
    /** The engine's Earth spin angle (its earth.rotation.y) at the clock instant. */
    spinY: earthRotationY(gstime(time)),
  }
}
export type Axes = ReturnType<typeof axesAt>
