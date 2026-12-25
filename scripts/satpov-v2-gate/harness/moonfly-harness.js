// SatPOV v2 A17 harness (not shipped): the select harness (window.M, window.SH, injected clock window.__T) plus window.TRUE.at(name, ms): where astronomy-engine says the Moon or a Galilean moon is at a clock time,
// the planet it goes round standing where the viewer has it (the viewer's planets do not move; only the moons follow the dev clock).
import './select-harness.js'
import * as A from 'astronomy-engine'
const ROT = A.Rotation_EQJ_ECL(), t0 = Date.parse(new URLSearchParams(location.search).get('t'))
const map = (v, d) => { const e = A.RotateVector(ROT, new A.Vector(v.x, v.y, v.z, A.MakeTime(d))); return [e.x, e.z, -e.y] }
const KEY = { Io: 'io', Europa: 'europa', Ganymede: 'ganymede', Callisto: 'callisto' }
window.TRUE = {
  t0,
  at(name, ms) {
    const d = new Date(ms), host = name === 'Moon' ? 'Earth' : 'Jupiter', h = window.SH.pos(host), o = name === 'Moon' ? map(A.GeoMoon(d), d) : map(A.JupiterMoons(d)[KEY[name]], d)
    return [h[0] + o[0], h[1] + o[1], h[2] + o[2]]
  },
}
