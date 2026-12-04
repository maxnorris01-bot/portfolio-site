// L3: always-on body names, small, light and muted. A name is hidden when it would overlap another name, a marker or the chip bar; priority goes to the
// hovered body, then the focused one, then the nearest to the pointer. The hovered or tapped body also keeps the highlight label (mount.ts).
import { project, type Pose } from './camera'
import type { Vec3 } from './world'

export type LabelTarget = { name: string; pos: Vec3; px: number } // px: the marker's quad, CSS px
type Rect = [number, number, number, number]
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const LABEL_H = 15

export function createLabels(host: HTMLElement, targets: LabelTarget[], markers: LabelTarget[]) {
  const els = new Map<string, HTMLElement>(), widths = new Map<string, number>()
  const layer = document.createElement('div')
  layer.className = 'sp2-names'
  layer.setAttribute('aria-hidden', 'true')
  for (const t of targets) { const e = document.createElement('div'); e.className = 'sp2-pname'; e.textContent = t.name; e.hidden = true; els.set(t.name, e); layer.append(e) }
  host.append(layer)
  const hideAll = () => { for (const e of els.values()) e.hidden = true }
  return {
    hide: hideAll,
    /** Place the names for this frame; returns the names shown. `top` is the chip bar's bottom edge (px from the view's top). */
    update(a: { pose: Pose; w: number; h: number; fov: number; hovered: string | null; focused: string | null; pointer: readonly [number, number] | null; top: number }): Set<string> {
      const shown = new Set<string>()
      const at = new Map<string, [number, number]>()
      for (const m of markers) { const p = project(a.pose, m.pos, a.w, a.h, a.fov); if (p) at.set(m.name, p) }
      const markerRect = (m: LabelTarget): Rect | null => { const p = at.get(m.name); return p ? [p[0] - m.px / 2, p[1] - m.px / 2, p[0] + m.px / 2, p[1] + m.px / 2] : null }
      const mrects = markers.map((m) => ({ name: m.name, r: markerRect(m) })).filter((m): m is { name: string; r: Rect } => !!m.r)
      const order = targets.slice().sort((p, q) => {
        const rank = (n: string) => (n === a.hovered ? 0 : n === a.focused ? 1 : 2)
        if (rank(p.name) !== rank(q.name)) return rank(p.name) - rank(q.name)
        const d = (n: string) => { const s = at.get(n); return s && a.pointer ? Math.hypot(s[0] - a.pointer[0], s[1] - a.pointer[1]) : 0 }
        return d(p.name) - d(q.name)
      })
      const placed: Rect[] = []
      for (const t of order) {
        const e = els.get(t.name)!, p = at.get(t.name)
        if (!p) { e.hidden = true; continue }
        let w = widths.get(t.name)
        if (w === undefined) { e.hidden = false; w = e.offsetWidth; if (w) widths.set(t.name, w) }
        const x = Math.round(p[0] + t.px / 2 + 2), y = Math.round(p[1] - LABEL_H / 2)
        const r: Rect = [x, y, x + w, y + LABEL_H]
        const ok = r[0] >= 0 && r[2] <= a.w && r[1] >= a.top && r[3] <= a.h && !mrects.some((m) => m.name !== t.name && hit(r, m.r)) && !placed.some((q) => hit(r, q))
        e.hidden = !ok
        if (!ok) continue
        e.style.transform = `translate(${x}px, ${y}px)`
        e.classList.toggle('sp2-pname-hot', t.name === a.hovered || t.name === a.focused)
        placed.push(r); shown.add(t.name)
      }
      return shown
    },
    dispose() { layer.remove() },
  }
}
