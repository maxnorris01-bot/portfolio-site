// C3d P1b: the star sky's depth in the solar-system views. Loaded lazily by the first drag in a view where the effect is on (backdrop.ts); nothing of it is read at Live.
// The sky's star places (`pos`: directions on a sphere, shared with the figures, the picks, the star's ring and its line) are moved as the sky camera moves: each star's place = its direction times its
// real distance (the catalogue's, flydata.ts) minus the sky camera's offset, written back as a direction. Planets, orbits and craft are not touched (they are drawn by the page's own camera).
import type * as THREE from 'three'
import { loadStars } from './flydata'
import { RSYS, easeS, shiftSky, skyOffset, type V3 } from './parallax'
import { effectOn } from './parfx'

export type SkyParCtx = {
  host: HTMLElement; pos: Float32Array; cap: number; R: number; geom: THREE.BufferGeometry
  pose?: () => { pos: V3; target: V3 } | undefined; repos: () => void; redraw: () => void
}
/** Starts the effect; returns the per-frame function the sky's draw calls first. */
export function start(c: SkyParCtx): () => void {
  const base = Float32Array.from(c.pos.subarray(0, 3 * c.cap)); let ly: Float32Array | null = null, n0: V3 | null = null, cur = '', s = 0, t = performance.now(), applied: V3 = [0, 0, 0], want = false
  const note = document.createElement('p'); note.className = 'sp2-depthnote'; note.textContent = 'Star depth is exaggerated'; note.hidden = true; note.setAttribute('aria-live', 'polite'); const slot = c.host.querySelector('.sp2-clockscrub'); if (slot) slot.insertBefore(note, slot.querySelector('.sp2-scrubwrap')); else c.host.append(note) // (in the clock row when it is there: one box, laid out with the time)
  void loadStars().then((st) => { ly = Float32Array.from(st.d.ly as ArrayLike<number>); c.redraw() })
  const put = (o: V3) => { // the stars at the offset `o` (zero: back where they were)
    if (o[0] === 0 && o[1] === 0 && o[2] === 0) c.pos.set(base); else shiftSky(c.pos, base, ly!, Math.min(c.cap, ly!.length), o, c.R)
    applied = o; (c.geom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; c.repos()
  }
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__skypar = { off: () => applied, s: () => s, force: undefined as boolean | undefined }
  return () => {
    const now = performance.now(), dt = Math.min(100, now - t); t = now
    const ps = c.pose?.(); if (!ps || !ly) return
    const [body, ta] = (c.host.dataset.fx ?? '|0').split('|'), key = `${body}|${+ta < 1e-3 ? 0 : +ta > 5 ? 2 : 1}`, on = effectOn(body, +ta)
    const d: V3 = [ps.pos[0] - ps.target[0], ps.pos[1] - ps.target[1], ps.pos[2] - ps.target[2]], l = Math.hypot(...d) || 1, nn: V3 = [d[0] / l, d[1] / l, d[2] / l]
    // a change of view that stays on (System to Voyager): the effect fades out, takes the new direction as its zero, and fades in again
    if (key !== cur && s === 0) { cur = key; n0 = nn }
    want = on && key === cur
    if (import.meta.env.DEV) { const f = (window as unknown as { __skypar: { force?: boolean } }).__skypar.force; if (f === false) want = false }
    const s1 = easeS(s, want, dt), o = n0 ? skyOffset(nn, n0, s1) : ([0, 0, 0] as V3)
    const moved = Math.hypot(o[0] - applied[0], o[1] - applied[1], o[2] - applied[2]) > 1e-4 || (s1 === 0 && s !== 0)
    s = s1
    if (moved) put(s === 0 ? [0, 0, 0] : o)
    const len = Math.hypot(applied[0], applied[1], applied[2]), show = want && len > 0.5; if (note.hidden === show) note.hidden = !show
    if (s > 0 && s < 1 || (s === 0 && want)) c.redraw()
  }
}
export { RSYS }
