// L3: always-on body names, small, light and muted. A name is hidden when it would overlap another name, a marker or the chip bar; priority goes to the
// hovered body, then the focused one, then the nearest to the pointer. The hovered or tapped body also keeps the highlight label (mount.ts).
import { project, type Pose } from './camera'
import type { Vec3 } from './world'

export type LabelTarget = { name: string; pos: Vec3; px: number } // px: the marker's quad, CSS px
type Rect = [number, number, number, number]
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

export function createLabels(host: HTMLElement, targets: LabelTarget[], markers: LabelTarget[]) {
  const layer = document.createElement('div')
  layer.className = 'sp2-names'
  layer.setAttribute('aria-hidden', 'true')
  host.append(layer)
  const els = new Map(targets.map((t) => { const e = document.createElement('div'); e.className = 'sp2-pname'; e.textContent = t.name; layer.append(e); return [t.name, e] as const }))
  const widths = new Map<string, number>()
  return {
    hide() { layer.hidden = true },
    /** Place the names for this frame; returns the names shown. `top` is the chip bar's bottom edge (px from the view's top). */
    update(a: { pose: Pose; w: number; h: number; fov: number; hovered: string | null; focused: string | null; pointer: readonly [number, number] | null; top: number }): Set<string> {
      layer.hidden = false
      const at = new Map(markers.map((m) => [m.name, project(a.pose, m.pos, a.w, a.h, a.fov)] as const))
      const obstacles = markers.flatMap((m) => { const p = at.get(m.name); return p ? [{ n: m.name, r: [p[0] - m.px / 2, p[1] - m.px / 2, p[0] + m.px / 2, p[1] + m.px / 2] as Rect }] : [] })
      const dist = (n: string) => { const p = at.get(n); return p && a.pointer ? Math.hypot(p[0] - a.pointer[0], p[1] - a.pointer[1]) : 0 }
      const key = (n: string) => (n === a.hovered ? -2 : n === a.focused ? -1 : dist(n))
      const shown = new Set<string>(), placed: Rect[] = []
      for (const t of targets.slice().sort((p, q) => key(p.name) - key(q.name))) {
        const e = els.get(t.name)!, p = at.get(t.name)
        e.hidden = true
        if (!p) continue
        if (!widths.get(t.name)) { e.hidden = false; widths.set(t.name, e.offsetWidth) }
        const x = Math.round(p[0] + t.px / 2 + 2), y = Math.round(p[1] - 7), r: Rect = [x, y, x + widths.get(t.name)!, y + 15]
        if (r[0] < 0 || r[2] > a.w || r[1] < a.top || r[3] > a.h || obstacles.some((o) => o.n !== t.name && hit(r, o.r)) || placed.some((q) => hit(r, q))) { e.hidden = true; continue }
        e.hidden = false
        e.style.transform = `translate(${x}px, ${y}px)`
        e.classList.toggle('sp2-pname-hot', key(t.name) < 0)
        placed.push(r)
        shown.add(t.name)
      }
      return shown
    },
    dispose() { layer.remove() },
  }
}
