// C2d 1 and 3: the cards never sit under a chip panel or a Find dropdown, and the star list is a dropdown under its header button.
// An open overlay (a chip panel, the Find spacecraft list, the Find a star list) that would cover a card moves the card, never the other way:
// the satellite card (left) goes one gap (16 px) to the right of the overlay's right edge, the star card (right) one gap to the left of its left edge; when it would no longer fit
// (a narrow window), or the overlay is one of the Find dropdowns, the card goes down below the overlay instead. The shift is a CSS `translate` (150 ms, none under prefers-reduced-motion).
// Offsets (not bounding boxes) are read, so a card that is mid-shift is measured where it would sit unshifted.
const GAP = 16, EDGE = 12
type R = { l: number; t: number; r: number; b: number }
const rect = (e: HTMLElement): R => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight })
const shown = (e: HTMLElement | null): e is HTMLElement => !!e && !e.hidden && e.offsetWidth > 0
const hit = (a: R, b: R) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b

export function createAvoid(host: HTMLElement, findBox: HTMLElement, findBtn: HTMLElement) {
  const put = (e: HTMLElement, prop: 'top' | 'right' | 'left' | 'width' | 'maxHeight', v: string) => { if (e.style[prop] !== v) e.style[prop] = v }
  let raf = 0
  const run = () => {
    raf = 0
    const hdr0 = host.querySelector('.sp2-bar'), nav0 = host.querySelector('.sp2-nav') // the Tab order is the chips, then the header's buttons (Find a star, Find spacecraft, Back): the bar follows the chips in the document
    if (hdr0 && nav0 && hdr0.compareDocumentPosition(nav0) & Node.DOCUMENT_POSITION_FOLLOWING) nav0.after(hdr0)
    const hw = host.clientWidth, hr = host.getBoundingClientRect()
    if (!findBox.hidden) { // the star list: under its button, right edges aligned (a full-width sheet on a phone)
      const b = findBtn.getBoundingClientRect()
      if (hw < 600) { put(findBox, 'left', '8px'); put(findBox, 'right', '8px'); put(findBox, 'width', 'auto') } else { put(findBox, 'left', 'auto'); put(findBox, 'width', '230px'); put(findBox, 'right', `${Math.max(8, Math.round(hr.right - b.right))}px`) }
      const low = Math.max(b.bottom, ...[...host.querySelectorAll<HTMLElement>('.sp2-bar > .sp2-find, .sp2-bar > .sp2-back')].filter((e) => shown(e)).map((e) => e.getBoundingClientRect().bottom)) // (under the lowest of the three header buttons: on a phone Back sits on the row below)
      const top = Math.round(low - hr.top + 4), sb = host.querySelector<HTMLElement>('.sp2-skybar > *'); put(findBox, 'top', `${top}px`)
      const mh = `${Math.max(120, Math.round((shown(sb) ? sb.getBoundingClientRect().top - hr.top : host.clientHeight) - top - 8))}px`; put(findBox, 'maxHeight', mh) // (it scrolls inside the room above the bottom bar)
    }
    // the header: the chips and the (up to) three buttons share the first row when they fit; otherwise the buttons drop to a row of their own under the chips (class sp2-hdrwrap)
    const strip = host.querySelector<HTMLElement>('.sp2-nav-strip'), hb = [...host.querySelectorAll<HTMLElement>('.sp2-bar > .sp2-findstar, .sp2-bar > .sp2-find, .sp2-bar > .sp2-back')].filter((e) => !e.hidden && e.offsetWidth > 0)
    if (strip && hb.length) {
      const grp = hb.reduce((a, e) => a + e.offsetWidth, 0) + 8 * (hb.length - 1), v = `${grp + 12}px`
      if (host.style.getPropertyValue('--sp2-grp') !== v) host.style.setProperty('--sp2-grp', v)
      const wrap = strip.scrollWidth + grp + 36 > hw; if (host.classList.contains('sp2-hdrwrap') !== wrap) host.classList.toggle('sp2-hdrwrap', wrap)
    }
    const ovs = [...host.querySelectorAll<HTMLElement>('.sp2-panel, .sp2-clist, .sp2-skyfind')].filter((o) => shown(o))
    // what a sideways shift must not run into: the header and left-strip buttons, the bottom bar, and the other card where it ends up
    const rel = (e: HTMLElement): R => { const r = e.getBoundingClientRect(); return { l: r.left - hr.left, t: r.top - hr.top, r: r.right - hr.left, b: r.bottom - hr.top } }
    const hdr = [...host.querySelectorAll<HTMLElement>('.sp2-bar > *')].filter((e) => shown(e)).map(rel), fixed = [...hdr, ...[...host.querySelectorAll<HTMLElement>('.sp2-skybar > *')].filter((e) => shown(e)).map(rel)], placed: R[] = [], hh = host.clientHeight
    const nv = host.querySelector<HTMLElement>('.sp2-nav'), hdrBottom = Math.round(Math.max(nv && shown(nv) ? nv.offsetHeight : 0, ...hdr.map((r) => r.b))) // the header's lowest edge: a phone's cards start under it
    if (host.style.getPropertyValue('--sp2-hb') !== `${hdrBottom}px`) host.style.setProperty('--sp2-hb', `${hdrBottom}px`)
    const cards = [...host.querySelectorAll<HTMLElement>('.sp2-scard')].sort((a) => (a.classList.contains('sp2-satcard') ? -1 : 1))
    for (const card of cards) {
      const sat = card.classList.contains('sp2-satcard')
      let dx = 0, dy = 0
      const n = shown(card) ? rect(card) : null
      if (n) {
        const others = cards.filter((o) => o !== card && shown(o)).map(rect) // (the other card where it would sit unshifted: the satellite card's shift must not land on it)
        const free = (dx2: number) => { const c = { l: n.l + dx2, t: n.t, r: n.r + dx2, b: n.b }; return ![...fixed, ...placed, ...(sat ? others : [])].some((f) => hit(c, f)) }
        for (const o of ovs) {
          const r = rect(o), drop = !o.classList.contains('sp2-panel')
          if (!hit({ l: n.l + dx, t: n.t + dy, r: n.r + dx, b: n.b + dy }, r)) continue
          if (!drop) {
            const want = sat ? r.r + GAP - n.l : r.l - GAP - n.r
            if ((sat ? n.r + want <= hw - EDGE : n.l + want >= EDGE) && free(want)) { dx = sat ? Math.max(dx, want) : Math.min(dx, want); continue }
          }
          dy = Math.max(dy, r.b + GAP - n.t)
        }
        placed.push({ l: n.l + dx, t: n.t + dy, r: n.r + dx, b: n.b + dy })
      }
      const v = `${dx}px ${dy}px`; if (card.style.translate !== v) card.style.translate = v
      const mh = n && dy > 0 ? `${Math.max(120, hh - (n.t + dy) - 92)}px` : '' // pushed down: it scrolls inside the room that is left above the bottom bar
      if (card.style.maxHeight !== mh) card.style.maxHeight = mh
    }
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(run) }
  const mo = new MutationObserver(go)
  mo.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] })
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(go)
  ro?.observe(host)
  window.addEventListener('resize', go)
  go()
  return { go, now: () => { cancelAnimationFrame(raf); run() }, dispose() { mo.disconnect(); ro?.disconnect(); window.removeEventListener('resize', go); cancelAnimationFrame(raf) } }
}
