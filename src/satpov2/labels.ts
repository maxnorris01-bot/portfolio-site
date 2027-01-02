// L3: always-on body names, small, light and muted. A name is hidden when it would overlap another name, a marker or the chip bar; priority goes to the
// focused body. The hovered or tapped body shows the highlight label as before, in place of its name.
import { project, type Pose } from './camera'
import { len, sub, type Vec3 } from './world'

export type LabelTarget = { name: string; pos: Vec3; px: number; rAU: number; host?: string } // px: the marker's quad, CSS px; rAU: the body's radius
type Rect = [number, number, number, number]
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

export function createLabels(host: HTMLElement, targets: LabelTarget[], markers: LabelTarget[]) {
  const layer = document.createElement('div')
  layer.className = 'sp2-names'
  layer.setAttribute('aria-hidden', 'true')
  host.append(layer)
  const els = new Map<string, HTMLElement>(), mk = (t: LabelTarget) => { const e = document.createElement('div'); e.className = 'sp2-pname'; e.textContent = t.name; layer.append(e); els.set(t.name, e) }
  targets.forEach(mk)
  const widths = new Map<string, number>()
  return {
    hide() { layer.hidden = true },
    /** A16 (C3): a name added later (a moon read from the moons chunk). */
    add(t: LabelTarget) { targets.push(t); markers.push(t); mk(t) },
    /** Place the names for this frame; returns the names shown. `top` is the chip bar's bottom edge (px from the view's top). */
    update(a: { pose: Pose; w: number; h: number; fov: number; hovered?: string | null; focused: string | null; moons?: string | null; grow?: number; top: number; avoid?: Rect[]; flip?: boolean }): Set<string> {
      layer.hidden = false
      const px = (t: LabelTarget) => (a.grow && t.name === 'Moon' ? Math.max(t.px, a.grow) : t.px) // (View from here: the Moon's name clears its true disc)
      const at = new Map(markers.map((m) => [m.name, project(a.pose, m.pos, a.w, a.h, a.fov)] as const))
      const obstacles = markers.filter((m) => !m.host || m.host === a.moons).flatMap((m) => { const p = at.get(m.name); return p ? [{ n: m.name, r: [p[0] - px(m) / 2, p[1] - px(m) / 2, p[0] + px(m) / 2, p[1] + px(m) / 2] as Rect }] : [] })
      // A name never sits on a globe: a body's disc (when it is more than 6 px across its radius) hides any name it would cover, whatever is behind it.
      const k = a.h / 2 / Math.tan((a.fov * Math.PI) / 360)
      const discs = markers.flatMap((m) => { const p = at.get(m.name), r = (m.rAU / len(sub(m.pos, a.pose.pos))) * k; return p && r > 6 ? [{ x: p[0], y: p[1], r }] : [] })
      const key = (n: string) => (n === a.focused ? -1 : 0)
      const shown = new Set<string>(), placed: Rect[] = []
      for (const t of targets.slice().sort((p, q) => key(p.name) - key(q.name))) {
        const e = els.get(t.name)!, p = at.get(t.name)
        e.hidden = true
        if (!p || t.name === a.hovered || (t.host && t.host !== a.moons)) continue // the hovered body shows the highlight label instead (mount.ts)
        if (!widths.get(t.name)) { e.hidden = false; widths.set(t.name, e.offsetWidth) }
        // A6 (F1): the name goes right of its marker; where that would cross the view's edge or something else, it tries the left side before it is hidden.
        const wd = widths.get(t.name)!, y = Math.round(p[1] - 7)
        const fits = (x: number) => { const r: Rect = [x, y, x + wd, y + 15]; return !(a.avoid?.some((o) => hit(r, o)) || r[0] < 0 || r[2] > a.w || r[1] < a.top || r[3] > a.h || obstacles.some((o) => o.n !== t.name && hit(r, o.r)) || discs.some((d) => Math.hypot(Math.max(r[0] - d.x, 0, d.x - r[2]), Math.max(r[1] - d.y, 0, d.y - r[3])) < d.r) || placed.some((q) => hit(r, q))) }
        const x = (a.flip ? [Math.round(p[0] + px(t) / 2 + 2), Math.round(p[0] - px(t) / 2 - 2 - wd)] : [Math.round(p[0] + px(t) / 2 + 2)]).find(fits) // the left side only in a planet focus: the whole-system and Sun views keep their names as they were
        if (x === undefined) { e.hidden = true; continue }
        const r: Rect = [x, y, x + wd, y + 15]
        e.hidden = false
        e.style.transform = `translate(${x}px, ${y}px)`
        e.classList.toggle('sp2-pname-hot', key(t.name) < 0)
        placed.push(r)
        shown.add(t.name)
      }
      return shown
    },
  }
}
