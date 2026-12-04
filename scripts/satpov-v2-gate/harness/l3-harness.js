// SatPOV v2 L3 harness (gate and renders only; never built). Mounts the shipped mountSolarView (textures on) in a w x h box (?w=&h=, ?nav=1 for the chip bar)
// and offers pixel reads of the WebGL canvas, projection of world points, and the focus and terminator views.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom, computeFocusWorld } from '/src/satpov2/world.ts'
import { project, poseOf, wholeSystem } from '/src/satpov2/camera.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), time = clockFrom(location.search)
const W = +q.get('w') || 1280, H = +q.get('h') || 800
const host = document.getElementById('host'); host.style.width = W + 'px'; host.style.height = H + 'px'
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const M = mountSolarView(host, renderer, time, 1, { topNav: q.get('nav') === '1' })
const world = computeFocusWorld(time)
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
let img = null
const lum = (i) => 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]
window.L3 = {
  M, W, H, world,
  planets: world.planets.map((p) => ({ name: p.name, pos: p.pos, color: p.color, orbit: p.orbit })),
  whole() { M.setState(wholeSystem(W / H)); M.draw() },
  state(s) { M.setState(s); M.draw() },
  whole0: () => wholeSystem(W / H),
  proj(pos) { return project(poseOf(M.state), pos, W, H, M.view.fov) },
  /** Copy the canvas (the WebGL drawing buffer) into memory for pixel reads. */
  snap() { const c = document.querySelector('.sp2-canvas'), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const g = t.getContext('2d'); g.drawImage(c, 0, 0); img = g.getImageData(0, 0, t.width, t.height); return [t.width, t.height] },
  rgb(x, y) { const i = (Math.round(y) * img.width + Math.round(x)) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]] },
  /** The brightest luminance (0 to 255) in a (2r+1) square around (x, y). */
  peak(x, y, r = 2) { let m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue; m = Math.max(m, lum((Y * img.width + X) * 4)) } return m },
  /** Luminance along a horizontal line y from x0 to x1. */
  row(y, x0, x1) { const out = []; for (let x = x0; x <= x1; x++) out.push(lum((Math.round(y) * img.width + x) * 4)); return out },
  /** The Sun's direction from a body, and a focus view 90 degrees round from it (half the disc lit, the terminator a vertical line). */
  async focus(body, side = 'terminator') {
    M.focusOn(body)
    for (let i = 0; i < 400 && (M.flying || !M.focus); i++) await new Promise((r) => setTimeout(r, 50))
    await new Promise((r) => setTimeout(r, 1500))
    const pos = world.planets.find((p) => p.name === body).pos, s = norm(pos.map((v) => -v))
    if (side === 'terminator') { const d = norm([s[2], 0, -s[0]]); M.focus.az = Math.atan2(d[2], d[0]); M.focus.el = 0 } // perpendicular to the Sun, in the ecliptic plane
    else if (side === 'sunlit') { M.focus.az = Math.atan2(s[2], s[0]); M.focus.el = Math.asin(s[1]) }
    M.draw()
  },
  hover(x, y) { const c = document.querySelector('.sp2-canvas'), r = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + x, clientY: r.top + y, pointerType: 'mouse', bubbles: true })) },
  labels() { return [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden).map((e) => { const b = e.getBoundingClientRect(), h = host.getBoundingClientRect(); return { name: e.textContent, r: [b.left - h.left, b.top - h.top, b.right - h.left, b.bottom - h.top] } }) },
  ready: true,
}
