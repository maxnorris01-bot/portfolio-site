// C2d 1 and 3: the cards never sit under a chip panel or a Find dropdown, and the star list is a dropdown under its header button.
// An open overlay (a chip panel, the Find spacecraft list, the Find a star list) that would cover a card moves the card, never the other way:
// the satellite card (left) goes one gap (16 px) to the right of the overlay's right edge, the star card (right) one gap to the left of its left edge; when it would no longer fit
// (a narrow window), or the overlay is one of the Find dropdowns, the card goes down below the overlay instead. The shift is a CSS `translate` (150 ms, none under prefers-reduced-motion).
// Offsets (not bounding boxes) are read, so a card that is mid-shift is measured where it would sit unshifted.
const shown = (e: HTMLElement | null): e is HTMLElement => !!e && !e.hidden && e.offsetWidth > 0

export function createAvoid(host: HTMLElement, findBox: HTMLElement, findBtn: HTMLElement) {
  const put = (e: HTMLElement, prop: 'top' | 'right' | 'left' | 'width' | 'maxHeight', v: string) => { if (e.style[prop] !== v) e.style[prop] = v }
  let raf = 0, dockLoaded = false
  const run = () => {
    raf = 0
    const hdr0 = host.querySelector('.sp2-bar'), nav0 = host.querySelector('.sp2-nav') // the Tab order is the chips, then the header's buttons (Find a star, Find spacecraft, Back): the bar follows the chips in the document
    if (hdr0 && nav0 && hdr0.compareDocumentPosition(nav0) & Node.DOCUMENT_POSITION_FOLLOWING) nav0.after(hdr0)
    const hw = host.clientWidth, hr = host.getBoundingClientRect()
    // the Constellations button and any chip panel stay clear of the credits, whatever length the texture credit has (it wraps): the button sits just above the highest credit, a panel ends above the button
    const sb = host.querySelector<HTMLElement>('.sp2-skybar'), tops = [...host.querySelectorAll<HTMLElement>('.sp2-credit, .sp2-skycredit, .sp2-zoom, .sp2-viewhint')].filter((e) => shown(e)).map((e) => e.getBoundingClientRect().top)
    if (sb) { const nb = host.clientWidth <= 900 && tops.length ? `${Math.ceil(hr.bottom - Math.min(...tops)) + 8}px` : ''; if (sb.style.bottom !== nb) sb.style.bottom = nb }
    if (!findBox.hidden) { // the star list: under its button, right edges aligned (a full-width sheet on a phone)
      const b = findBtn.getBoundingClientRect()
      if (hw < 600) { put(findBox, 'left', '8px'); put(findBox, 'right', '8px'); put(findBox, 'width', 'auto') } else { put(findBox, 'left', 'auto'); put(findBox, 'width', '230px'); put(findBox, 'right', `${Math.max(8, Math.round(hr.right - b.right))}px`) }
      const low = Math.max(b.bottom, ...[...host.querySelectorAll<HTMLElement>('.sp2-bar > .sp2-find, .sp2-bar > .sp2-back, .sp2-moons, .sp2-clouds, .sp2-cycle, .sp2-sunsc')].filter((e) => shown(e)).map((e) => e.getBoundingClientRect().bottom)) // (under the lowest of the three header buttons: on a phone Back sits on the row below)
      const top = Math.round(low - hr.top + 4), sb = host.querySelector<HTMLElement>('.sp2-skybar > *'); put(findBox, 'top', `${top}px`)
      const mh = `${Math.max(120, Math.round((shown(sb) ? sb.getBoundingClientRect().top - hr.top : host.clientHeight) - top - 8))}px`; put(findBox, 'maxHeight', mh) // (it scrolls inside the room above the bottom bar)
    }
    // the header (wider than 900 px): the chips and the (up to) three buttons share one row; the chips scroll in the room the buttons leave (--sp2-grp)
    const strip = host.querySelector<HTMLElement>('.sp2-nav-strip'), hb = [...host.querySelectorAll<HTMLElement>('.sp2-bar > .sp2-findstar, .sp2-bar > .sp2-find, .sp2-bar > .sp2-back')].filter((e) => !e.hidden && e.offsetWidth > 0)
    if (strip && hb.length) {
      const grp = hb.reduce((a, e) => a + e.offsetWidth, 0) + 4 * (hb.length - 1), v = `${grp + 12}px`
      if (host.style.getPropertyValue('--sp2-grp') !== v) host.style.setProperty('--sp2-grp', v)
    }
    const hdr = [...host.querySelectorAll<HTMLElement>('.sp2-bar > *')].filter((e) => shown(e)).map((e) => e.getBoundingClientRect().bottom - hr.top)
    const nv = host.querySelector<HTMLElement>('.sp2-nav'), hdrBottom = Math.round(Math.max(nv && shown(nv) ? nv.offsetHeight : 0, ...hdr)) // the header's lowest edge: a phone's cards start under it
    if (host.style.getPropertyValue('--sp2-hb') !== `${hdrBottom}px`) host.style.setProperty('--sp2-hb', `${hdrBottom}px`)
    if (sb) sb.classList.toggle('sp2-docked-away', host.clientWidth <= 600 && [...host.querySelectorAll<HTMLElement>('.sp2-panel, .sp2-clist, .sp2-skyfind')].some((e) => shown(e))) // (a small map: the Constellations button waits while a panel or a list is open)
    const lim = sb && shown(sb.firstElementChild as HTMLElement | null) ? sb.getBoundingClientRect().top - hr.top - 8 : 0
    for (const pn of host.querySelectorAll<HTMLElement>('.sp2-panel')) if (shown(pn) && lim > 0) { const v = `${Math.max(64, Math.floor(lim - pn.offsetTop))}px`; if (pn.style.getPropertyValue('max-height') !== v) pn.style.setProperty('max-height', v, 'important') }
    if (dockLoaded || host.querySelector('.sp2-scard:not([hidden]), .sp2-ccard:not([hidden])')) { dockLoaded = true; void import('./dock').then((m) => m.place(host, () => mo.takeRecords())) } // C3c U1: the boxes' one layout rule (lazy); once it has run it keeps running (a box that was moved is put back when the card that moved it is gone)
    else mo.takeRecords()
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
