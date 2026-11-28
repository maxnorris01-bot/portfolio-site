// The v2 camera, kept in doubles: an orbit around a target (AU), with limits. Pure functions, no three.js.
import { add, cross, len, mul, norm, sub, type Vec3 } from './world'

export type CameraState = { target: Vec3; dist: number; az: number; el: number }
export type Pose = { pos: Vec3; target: Vec3 }

export const VFOV_DEG = 60
const D2R = Math.PI / 180
export const LIMITS = { minDist: 0.02, maxDistFactor: 3, maxEl: 85 * D2R, maxTarget: 45 }
/** Neptune's orbit plus a margin, AU: the whole-system view fits this radius in the shorter side of the view. */
const WHOLE_RADIUS = 31

/** Distance of the whole-system view for a view of this aspect (width / height). */
export function wholeDistance(aspect: number): number {
  const v = (VFOV_DEG * D2R) / 2, h = Math.atan(Math.tan(v) * aspect)
  return WHOLE_RADIUS / Math.tan(Math.min(v, h))
}
export const wholeSystem = (aspect: number): CameraState => ({ target: [0, 0, 0], dist: wholeDistance(aspect), az: 20 * D2R, el: 35 * D2R })

/** Direction from the target to the camera. */
export const dirOf = (az: number, el: number): Vec3 => [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)]
export const poseOf = (s: CameraState): Pose => ({ pos: add(s.target, mul(dirOf(s.az, s.el), s.dist)), target: s.target })

export function clampState(s: CameraState, aspect: number): CameraState {
  const dist = Math.min(LIMITS.maxDistFactor * wholeDistance(aspect), Math.max(LIMITS.minDist, s.dist))
  const el = Math.max(-LIMITS.maxEl, Math.min(LIMITS.maxEl, s.el))
  const t = len(s.target), target = t > LIMITS.maxTarget ? mul(s.target, LIMITS.maxTarget / t) : s.target
  return { target, dist, az: s.az, el }
}
/** Drag by (dx, dy) CSS px: turn around the target. */
export const orbitBy = (s: CameraState, dx: number, dy: number, aspect: number) => clampState({ ...s, az: s.az + dx * 0.005, el: s.el + dy * 0.005 }, aspect)
/** Zoom by a factor (> 1 moves away). */
export const zoomBy = (s: CameraState, factor: number, aspect: number) => clampState({ ...s, dist: s.dist * factor }, aspect)
/** Pan by (dx, dy) CSS px in a view `h` px tall: the target moves with the picture. */
export function panBy(s: CameraState, dx: number, dy: number, h: number, aspect: number): CameraState {
  const { pos } = poseOf(s), f = norm(sub(s.target, pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f)
  const k = (2 * Math.tan((VFOV_DEG * D2R) / 2) * s.dist) / h
  return clampState({ ...s, target: add(s.target, add(mul(r, -dx * k), mul(u, dy * k))) }, aspect)
}

/** Pinhole projection in doubles to CSS px (null when behind the camera). Used for picking and labels. */
export function project(pose: Pose, p: Vec3, w: number, h: number): [number, number] | null {
  const f = norm(sub(pose.target, pose.pos)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f)
  const d = sub(p, pose.pos), z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]
  if (z <= 0) return null
  const k = h / 2 / Math.tan((VFOV_DEG * D2R) / 2)
  return [w / 2 + ((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / z) * k, h / 2 - ((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z) * k]
}
