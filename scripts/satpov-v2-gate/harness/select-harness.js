// SatPOV v2 A16 harness (not shipped; served by `vite dev` from scripts/satpov-v2-gate/select.mjs). Mounts the shipped mount (top navigation on, Earth engine off, textures off)
// at ?w x ?h with an injected flight clock (window.__T, ms). window.M is the mount; window.SH gives the true screen position of a body (astronomy-engine + a pinhole projection
// written here, not the page's) so the gate can click where a body really is.
import * as A from 'astronomy-engine'
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom } from '/src/satpov2/world.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), host = document.getElementById('host'), time = clockFrom(location.search)
host.style.width = `${q.get('w') ?? 1280}px`; host.style.height = `${q.get('h') ?? 720}px`
window.__T = 0
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const M = mountSolarView(host, r, time, 1, { now: () => window.__T, topNav: true, earthHandoff: false, textures: false })
window.M = M
const ROT = A.Rotation_EQJ_ECL(), T = A.MakeTime(time)
const map = (v) => { const e = A.RotateVector(ROT, new A.Vector(v.x, v.y, v.z, T)); return [e.x, e.z, -e.y] }
const helio = (n) => { const e = A.RotateVector(ROT, A.HelioVector(A.Body[n], time)); return [e.x, e.z, -e.y] }
const SAT = { Moon: ['Earth', () => map(A.GeoMoon(time))], Io: ['Jupiter'], Europa: ['Jupiter'], Ganymede: ['Jupiter'], Callisto: ['Jupiter'] }
const JM = { Io: 'io', Europa: 'europa', Ganymede: 'ganymede', Callisto: 'callisto' }
const truePos = (n) => { if (n === 'Sun') return [0, 0, 0]; if (JM[n]) { const j = helio('Jupiter'), m = map(A.JupiterMoons(time)[JM[n]]); return [j[0] + m[0], j[1] + m[1], j[2] + m[2]] } if (n === 'Moon') { const e = helio('Earth'), m = map(A.GeoMoon(time)); return [e[0] + m[0], e[1] + m[1], e[2] + m[2]] } return helio(n) }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }
window.SH = {
  /** Screen position (CSS px) of a body's centre from the current pose, or null behind the camera. */
  proj(name) {
    const pose = M.pose(), { w, h } = M.size, f = norm(sub(pose.target, pose.pos)), up0 = pose.up ?? [0, 1, 0]
    const rt = norm(cross(f, up0)), up = cross(rt, f), v = sub(truePos(name), pose.pos), z = dot(v, f)
    if (z <= 0) return null
    const t = Math.tan((60 * Math.PI) / 360)
    return [w / 2 + (dot(v, rt) / z / t) * (h / 2), h / 2 - (dot(v, up) / z / t) * (h / 2)]
  },
  /** Run the injected clock for `ms` and return the largest pose change from the start (camera position and target, in view distances) and whether a flight ran. */
  watch(ms) {
    const p0 = M.pose(), d0 = Math.max(1e-12, Math.hypot(...sub(p0.pos, p0.target))); let worst = 0, flew = M.flying
    for (let t = 0; t < ms; t += 1000 / 60) { window.__T += 1000 / 60; M.draw(); const p = M.pose(); flew ||= M.flying; worst = Math.max(worst, Math.hypot(...sub(p.pos, p0.pos)) / d0, Math.hypot(...sub(p.target, p0.target)) / d0) }
    return { worst, flew, focus: M.focus?.body ?? null }
  },
  /** A body's true heliocentric position (v2 axes, AU). */
  pos: (n) => truePos(n),
  fly() { let n = 0; while (M.flying && n++ < 2000) { window.__T += 1000 / 60; M.draw() } for (let i = 0; i < 20; i++) { window.__T += 1000 / 60; M.draw() } },
}
