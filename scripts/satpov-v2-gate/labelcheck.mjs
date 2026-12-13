// A8 (F1): the in-page detector shared by labels.mjs and earthlook.mjs. For every planet and the Sun in frame (inside the view, below the chip bar, not behind another body's disc), either its name is shown,
// or something blocks it: the view's edge or the chip bar, another body's disc, another marker, or another name, on BOTH of its two places (right of the marker, then left). Also: no name overlaps the chip bar,
// the buttons, the credit boxes or the caption.
export const DETECT = async ({ pose, bodyName }) => {
  const { project } = await import('/src/satpov2/camera.ts')
  const M = window.M, sz = M.size, fov = M.view.fov, W = M.view.world, k = sz.h / 2 / Math.tan((fov * Math.PI) / 360)
  const bodies = [['Sun', [0, 0, 0], 695700 / 149597870.7], ...W.planets.map((q) => [q.name, q.pos, q.radiusKm / 149597870.7])]
  const P = pose ?? M.pose(), at = (pos) => project(P, pos, sz.w, sz.h, fov), dist = (pos) => Math.hypot(...pos.map((v, i) => v - P.pos[i]))
  const nav = document.querySelector('.sp2-nav'), top = nav ? nav.offsetTop + nav.offsetHeight : 0
  const els = new Map([...document.querySelectorAll('.sp2-pname')].map((e) => [e.textContent, e])), host = document.getElementById('host').getBoundingClientRect()
  const rectOf = (e) => { const r = e.getBoundingClientRect(); return [r.left - host.left, r.top - host.top, r.right - host.left, r.bottom - host.top] }
  const shownRects = [...els].filter(([, e]) => !e.hidden && e.offsetWidth > 0).map(([n, e]) => [n, rectOf(e)])
  const discs = bodies.map(([n, pos, r]) => { const p = at(pos); return p ? { n, x: p[0], y: p[1], r: (r / dist(pos)) * k } : null }).filter(Boolean)
  const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
  const cv = document.createElement('canvas').getContext('2d'); const sample = [...els.values()][0]; cv.font = getComputedStyle(sample).font
  const clear = [...document.querySelectorAll('.sp2-nav, .sp2-bar > :not([hidden]), .sp2-panel:not([hidden]), .sp2-ccard:not([hidden]), .sp2-clist:not([hidden]), .sp2-credit:not([hidden]), .sp2-skycredit, .sp2-time')].map((x) => x.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - host.left, r.top - host.top, r.right - host.left, r.bottom - host.top])
  const out = { inFrame: 0, labelled: 0, blocked: 0, violations: [], overlaps: [] }
  for (const [n, pos] of bodies) {
    if (n === bodyName) continue
    const p = at(pos); if (!p || p[0] < 0 || p[0] > sz.w || p[1] < top || p[1] > sz.h) continue
    const d = discs.find((q) => q.n === n); if (discs.some((q) => q.n !== n && Math.hypot(p[0] - q.x, p[1] - q.y) < q.r && dist(bodies.find((b) => b[0] === q.n)[1]) < dist(pos))) continue // hidden behind a nearer body's disc
    out.inFrame++
    const e = els.get(n)
    if (e && !e.hidden && e.offsetWidth > 0) { out.labelled++; continue }
    const wd = cv.measureText(n).width + 4, y = Math.round(p[1] - 7), px = n === 'Sun' ? 24 : 18 // the markers' own quads (MARKER_PX, SUN_MARKER_PX), the size the collision rule uses
    const free = (x) => { const r = [x, y, x + wd, y + 15]; return !(clear.some((c) => hit(r, c)) || r[0] < 0 || r[2] > sz.w || r[1] < top || r[3] > sz.h || discs.some((q) => Math.hypot(Math.max(r[0] - q.x, 0, q.x - r[2]), Math.max(r[1] - q.y, 0, q.y - r[3])) < q.r) || bodies.some(([m, mp]) => { if (m === n) return false; const q = at(mp), mpx = m === 'Sun' ? 24 : 18; return q && hit(r, [q[0] - mpx / 2, q[1] - mpx / 2, q[0] + mpx / 2, q[1] + mpx / 2]) }) || shownRects.some(([m, rr]) => m !== n && hit(r, rr))) }
    if (free(Math.round(p[0] + px / 2 + 2)) || free(Math.round(p[0] - px / 2 - 2 - wd))) out.violations.push(`${n}@${Math.round(p[0])},${Math.round(p[1])}w${Math.round(wd)}`); else out.blocked++
  }
  const keep = [...document.querySelectorAll('.sp2-bar > :not([hidden]), .sp2-nav, .sp2-credit:not([hidden]), .sp2-skycredit, .sp2-time')].map((x) => [x.className, x.getBoundingClientRect()]).filter(([, r]) => r.width)
  for (const [n, rr] of shownRects) for (const [c, r] of keep) { if (hit(rr, [r.left - host.left, r.top - host.top, r.right - host.left, r.bottom - host.top])) out.overlaps.push(`${n} x ${String(c).split(' ').pop()}`) }
  return out
}
