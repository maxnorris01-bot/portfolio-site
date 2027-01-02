// The v2 camera, kept in doubles: an orbit around a target (AU), with limits. Pure functions, no three.js.
import { add, cross, len, mul, norm, sub, type Vec3 } from './world'

/** `far`: a flight to a craft beyond the pan limit (the Voyagers, New Horizons) ends there, and the limit is 400 AU while it is set. */
export type CameraState = { target: Vec3; dist: number; az: number; el: number; far?: boolean }
export type Pose = { pos: Vec3; target: Vec3; up?: Vec3 } // up: the Earth view's under-layer follows the engine's camera roll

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
  const t = len(s.target), m = s.far ? 400 : LIMITS.maxTarget, target = t > m ? mul(s.target, m / t) : s.target
  return s.far ? { target, dist, az: s.az, el, far: true } : { target, dist, az: s.az, el }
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
export function project(pose: Pose, p: Vec3, w: number, h: number, fovDeg: number = VFOV_DEG): [number, number] | null {
  const f = norm(sub(pose.target, pose.pos)), r = norm(cross(f, pose.up ?? [0, 1, 0])), u = cross(r, f)
  const d = sub(p, pose.pos), z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]
  if (z <= 0) return null
  const k = h / 2 / Math.tan((fovDeg * D2R) / 2)
  return [w / 2 + ((d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / z) * k, h / 2 - ((d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z) * k]
}

// ---- PR 3: focus on a body, and flights ----

/** In focus the camera orbits the body: distance in the body's radii. */
export type FocusState = { body: string; dist: number; az: number; el: number; aim?: string } // aim: a craft of the body (its slug): the look-at point is the craft, not the body's centre
export const FOCUS_LIMITS = { minDist: 1.05, maxDist: 2500, landDist: 1.1 }
export const FLIGHT_MS = 4000
/** O2: a flight's length by the distance the camera travels (AU): 3 s for a short hop, 6 s for the outer solar system, with the log of the distance in between. */
export const flightMs = (dAU: number) => Math.round(Math.min(6000, Math.max(3000, 3000 + 857 * Math.log10(Math.max(dAU, 1e-9) / 0.05))))

export const clampFocus = (s: FocusState): FocusState => ({ ...s, dist: Math.min(FOCUS_LIMITS.maxDist, Math.max(FOCUS_LIMITS.minDist, s.dist)), el: Math.max(-LIMITS.maxEl, Math.min(LIMITS.maxEl, s.el)) })
/** The pose of a focus state, given the body's centre (AU) and radius (AU). */
export const focusPose = (s: FocusState, centre: Vec3, rAU: number): Pose => ({ pos: add(centre, mul(dirOf(s.az, s.el), s.dist * rAU)), target: centre })

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
function slerpDir(a: Vec3, b: Vec3, t: number): Vec3 {
  const d = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), w = Math.acos(d)
  if (w < 1e-9) return a
  if (Math.PI - w < 1e-6) { const q = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return add(mul(a, Math.cos(Math.PI * t)), mul(q, Math.sin(Math.PI * t))) } // opposite directions: turn through any perpendicular
  const s = Math.sin(w), ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s
  return norm([a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb])
}
/** O2: the share of the way from A's camera to B's that a flight has covered at progress s: the distance to the destination falls steadily in its log (a gentle ease at the ends). */
const travelE = (A: Pose, B: Pose, s: number) => {
  const u = 0.7 * s + 0.3 * smooth(0, 1, s), d0 = len(sub(A.pos, B.target)), d1 = len(sub(B.pos, B.target))
  return d0 > d1 * 1.0001 ? (d0 - Math.exp((1 - u) * Math.log(d0) + u * Math.log(d1))) / (d0 - d1) : smooth(0, 1, s)
}

// ---- A13 (T1): target lock, then fly. One motion at a time: a pan (the camera stays put and turns to centre the target), a hold (the lock, while the label pulses), then a straight travel with the look direction fixed. ----
export const PAN = { peakDps: 39.5, minMs: 1000, maxMs: 4500, minDeg: 3, holdMs: 1200 }
export type LockPlan = { dA: Vec3; dF: Vec3; r: number; pan: number; hold: number; travel: number; total: number }
/** The phases of a lock-then-fly flight, in ms: the pan (none under 3 degrees; max(1 s, the time the 40 degree/s cap needs), at most 4.5 s), the hold while the label pulses (none on the way home to the system view, which has no label to pulse), and the travel (`travelMs`). */
export function lockPlan(A: Pose, B: Pose, travelMs: number, hold: number = PAN.holdMs): LockPlan {
  const dA = norm(sub(A.target, A.pos)), dF = norm(sub(B.target, B.pos)), th = Math.acos(Math.min(1, Math.max(-1, dA[0] * dF[0] + dA[1] * dF[1] + dA[2] * dF[2]))) / D2R
  let r = 0.2, pan = th / (PAN.peakDps * (1 - r)) * 1000
  if (pan > PAN.maxMs) { r = 0.1; pan = th / (PAN.peakDps * (1 - r)) * 1000 } // a very large turn gets shorter ramps before the 4.5 s limit is hit
  pan = th < PAN.minDeg ? 0 : Math.round(Math.min(PAN.maxMs, Math.max(PAN.minMs, pan)))
  return { dA, dF, r, pan, hold, travel: travelMs, total: pan + hold + travelMs }
}
/** Where `t` ms into the flight is: the phase (0 pan, 1 hold, 2 travel) and the progress (0 to 1) within it. */
export const lockAt = (p: LockPlan, t: number): [number, number] => (t < p.pan ? [0, t / p.pan] : t < p.pan + p.hold ? [1, (t - p.pan) / p.hold] : [2, Math.min(1, (t - p.pan - p.hold) / p.travel)])
/** The pan's progress (0 to 1) at x in [0, 1]: the turn rate ramps up and down smoothly (ramps of share r each end) with a flat middle. */
const panEase = (x: number, r: number) => {
  const g = (y: number) => { const a = Math.min(1, y / r); return r * (a * a * a - (a * a * a * a) / 2) }
  const v = x < r ? g(x) : x > 1 - r ? 1 - r - g(1 - x) : x - r / 2
  return Math.min(1, Math.max(0, v / (1 - r)))
}
/** The pose `t` ms into a lock-then-fly flight. The pan holds A's position; the travel holds the look direction. The look-at distance is the distance to the target throughout. */
export function lockPose(A: Pose, B: Pose, p: LockPlan, t: number): Pose {
  const [ph, q] = lockAt(p, t)
  if (ph === 2) {
    const e = travelE(A, B, q), pos = add(mul(A.pos, 1 - e), mul(B.pos, e))
    return { pos, target: add(pos, mul(p.dF, Math.max(len(sub(B.target, pos)), 1e-12))) }
  }
  const x = ph ? 1 : panEase(q, p.r), dT = Math.max(len(sub(B.target, A.pos)), 1e-12), dA0 = Math.max(len(sub(A.target, A.pos)), 1e-12)
  return { pos: A.pos, target: add(A.pos, mul(slerpDir(p.dA, p.dF, x), Math.exp((1 - x) * Math.log(dA0) + x * Math.log(dT)))) }
}

/**
 * A flight from pose A to pose B at progress s in [0, 1]. The camera looks at an anchor that moves from A's target to B's target, at a
 * distance interpolated in log space (with a hump when both ends are close to different targets, so the flight passes through the
 * solar view), in a direction that turns from A's to B's. `kind` shapes it: 'in' (towards a body: the anchor arrives early, so the body
 * stays on screen), 'out' (the mirror image), 'across' (body to body).
 */
export function flightPose(A: Pose, B: Pose, s: number, kind: 'in' | 'out' | 'across' | 'direct'): Pose {
  // B3 (N1): 'direct' goes straight at the new target: the camera moves along the line from A's camera to B's, and B's camera lies between A's camera and B's target (focusOn chooses the side the camera
  // comes from), so the distance to the target only falls; the look-at point moves from A's target to B's.
  if (kind === 'direct') {
    // O2: the camera's distance to the destination falls steadily in its LOG (a gentle ease at the ends), so a long flight shows its motion all the way instead of covering most of it in the middle and creeping at the end.
    const e = travelE(A, B, s)
    const pos = add(mul(A.pos, 1 - e), mul(B.pos, e))
    // P2: the look direction swings to the destination early. The old look-at point slid from A's target to B's (w, over 80% of the flight), so while the camera moved towards B it kept looking back at the start (or at nothing). Now the look direction turns from A's to the direction of B's target seen from the camera in the first eighth of the flight, and from then on aims at it; the look-at distance goes from A's to the true distance in log space, so the pose is continuous at both ends.
    const k = smooth(0, 0.12, s), toB = sub(B.target, pos), dB = Math.max(len(toB), 1e-12), dA = Math.max(len(sub(A.target, A.pos)), 1e-12)
    const dir = slerpDir(norm(sub(A.target, A.pos)), norm(toB), k), ld = Math.exp((1 - k) * Math.log(dA) + k * Math.log(dB))
    return { pos, target: add(pos, mul(dir, ld)) }
  }
  if (kind === 'out') { const p = flightPose(B, A, 1 - s, 'in'); return p }
  const dA = len(sub(A.pos, A.target)), dB = len(sub(B.pos, B.target))
  const w = kind === 'in' ? smooth(0, 0.35, s) : smooth(0.3, 0.7, s)
  const e = kind === 'in' ? smooth(0.1, 1, s) : smooth(0, 1, s)
  let lnd = (1 - e) * Math.log(dA) + e * Math.log(dB)
  if (kind === 'across') { const hump = Math.log(1.5 * len(sub(B.target, A.target))) - 0.5 * (Math.log(dA) + Math.log(dB)); if (hump > 0) lnd += hump * 4 * e * (1 - e) }
  const anchor = add(mul(A.target, 1 - w), mul(B.target, w))
  const dir = slerpDir(norm(sub(A.pos, A.target)), norm(sub(B.pos, B.target)), e)
  return { pos: add(anchor, mul(dir, Math.exp(lnd))), target: anchor }
}

// ---- PR 4d: focus distance from the view (all bodies except Earth) ----

/** The distance (radii) at which a centred sphere fills `fill` of the view height, for a vertical FOV in degrees. */
export const distanceForFill = (fill: number, fovDeg: number) => Math.sqrt(1 + 1 / (fill * Math.tan(((fovDeg * Math.PI) / 180) / 2)) ** 2)
/** Landing: the disc fills 50% of the view height, but never more than 80% of its width. */
export const landingDistance = (w: number, h: number, fovDeg: number = VFOV_DEG) => distanceForFill(Math.min(0.5, (0.8 * w) / h), fovDeg)
/** Moons A: the distance (radii) at which a moon orbit of radius `a` (radii) fits the view with a 10% margin, the planet centred. */
export const moonFitDistance = (a: number, w: number, h: number, fovDeg: number = VFOV_DEG) => a * distanceForFill(Math.min(1, w / h) / 1.1, fovDeg)
/** Zoom-in limit: the disc fills at most 100% of the view height and at most 80% of its width. */
export const zoomInLimit = (w: number, h: number, fovDeg: number = VFOV_DEG) => distanceForFill(Math.min(1, (0.8 * w) / h), fovDeg)
