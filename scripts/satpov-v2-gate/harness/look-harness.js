// SatPOV v2 PR 5f look harness (evidence only). Served by `vite dev` from scripts/satpov-v2-gate/look.mjs; never built. Mounts the shipped
// mountSolarView (textures on) in a 1280x800 box; the gate serves whichever Saturn texture is being shown in place of saturn.jpg. view(kind)
// points the focus camera down Saturn's own north pole ('pole') or 20 degrees off it towards the equator ('threequarter'), using the
// globe's orientation from the shipped bodies code.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom, computeFocusWorld } from '/src/satpov2/world.ts'
import '/src/satpov2/SatpovV2Page.css'

const time = clockFrom(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const M = mountSolarView(document.getElementById('host'), renderer, time, 1)
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
// PR 5g: any body (?body=Venus), and a 'sunlit' view from the body's centre towards the Sun (the whole lit disc)
const BODY = new URLSearchParams(location.search).get('body') ?? 'Saturn'
const pos = computeFocusWorld(time).planets.find((p) => p.name === BODY)?.pos
window.LK = {
  focus: () => M.focusOn(BODY),
  ready: () => !M.flying && !!M.focus && !document.querySelector('.sp2-credit').hidden,
  view(kind) {
    if (kind === 'landing') { M.draw(); return { az: M.focus.az, el: M.focus.el } } // PR 5h U1: the view as it lands (what Max saw)
    const o = M.view.bodies.orientation(BODY), p = norm(o.y), x = norm(o.x)
    let d = kind === 'southpole' ? p.map((v) => -v) : kind === 'sunlit' ? norm(pos.map((v) => -v)) : p // amendment 1: the south pole view too
    if (kind.startsWith('lat:')) { // PR 5h: a view from latitude <deg> on the sunlit side (a 3/4 view across a join)
      const s = norm(pos.map((v) => -v)), e = norm(s.map((v, i) => v - (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) * p[i])), a = (parseFloat(kind.slice(4)) * Math.PI) / 180
      d = norm(e.map((v, i) => Math.cos(a) * v + Math.sin(a) * p[i]))
    }
    if (kind === 'threequarter') { const e = norm(x.map((v, i) => v - (x[0] * p[0] + x[1] * p[1] + x[2] * p[2]) * p[i])); const a = (20 * Math.PI) / 180; d = norm(p.map((v, i) => Math.cos(a) * v + Math.sin(a) * e[i])) }
    M.focus.az = Math.atan2(d[2], d[0]); M.focus.el = Math.asin(Math.max(-1, Math.min(1, d[1])))
    M.draw(); return { az: M.focus.az, el: M.focus.el }
  },
}
