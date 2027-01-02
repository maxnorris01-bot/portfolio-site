// SatPOV v2 L1: the top navigation row. A bar of chips (System, Sun, the eight planets) flush with the top of the view; a click on a body chip
// opens a small info panel (it does NOT move the camera); the panel's Navigate here button does the flight (the mount's focusOn). Framework-free DOM,
// like mount.ts, so the page and the gate's harness mount exactly the same thing.
import { NAV_BODIES, bodyFacts, dotColor, type NavBody } from './facts'

export type TopNavDeps = {
  host: HTMLElement
  /** The mount's Back, Reset and Grid row; on narrow views the panel sits below it. */
  bar: HTMLElement
  time: Date
  /** The focused body (or the flight's destination), null in the solar view. */
  getFocused: () => string | null
  navigate: (name: string) => void
  /** C1: facts for a body with no chip (the Moon and the other moons): their title lines, or null when the name is not one. */
  extra?: (name: string) => [string, string][] | null
  reset: () => void
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
let uid = 0
const fmt = (v: number, d: number) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })

export function createTopNav(d: TopNavDeps) {
  const id = ++uid
  const nav = document.createElement('div')
  nav.className = 'sp2-nav'
  nav.setAttribute('role', 'group')
  nav.setAttribute('aria-label', 'Navigate the solar system')
  const strip = document.createElement('div')
  strip.className = 'sp2-nav-strip'
  nav.append(strip)
  const chips = new Map<string, HTMLButtonElement>()
  const mkChip = (label: string, color: string, body: boolean) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'sp2-chip'
    b.dataset.chip = label
    if (body) b.setAttribute('aria-expanded', 'false')
    const dot = document.createElement('span')
    dot.className = 'sp2-dot'
    dot.style.background = color
    dot.setAttribute('aria-hidden', 'true')
    b.append(dot, document.createTextNode(label))
    b.tabIndex = -1
    chips.set(label, b)
    strip.append(b)
    return b
  }
  mkChip('System', '#8fa3c4', true) // B3 (N4): the System chip opens a System panel (and flies to the whole-system view)
  for (const n of NAV_BODIES) mkChip(n, hex(dotColor(n)), true)
  const order = ['System', ...NAV_BODIES] as string[]
  let rov = 0
  const setRov = (i: number) => { rov = i; order.forEach((n, k) => { chips.get(n)!.tabIndex = k === i ? 0 : -1 }) }
  setRov(0)

  const panel = document.createElement('div')
  panel.className = 'sp2-panel'
  panel.id = `sp2-panel-${id}`
  panel.hidden = true
  panel.setAttribute('role', 'region')
  panel.tabIndex = -1
  const titleId = `sp2-panel-title-${id}`
  panel.setAttribute('aria-labelledby', titleId)
  d.host.append(nav, panel)

  let open: string | null = null
  const line = (label: string, value: string, attr: string, raw: number) => {
    const r = document.createElement('div')
    r.className = 'sp2-panel-line'
    r.dataset[attr] = String(raw)
    const a = document.createElement('span'), b = document.createElement('span')
    a.textContent = label; b.textContent = value; b.className = 'sp2-panel-value'
    r.append(a, b)
    return r
  }
  const render = (name: string) => {
    panel.replaceChildren()
    const head = document.createElement('div')
    head.className = 'sp2-panel-head'
    const dot = document.createElement('span')
    dot.className = 'sp2-dot'; dot.style.background = name === 'System' ? '#8fa3c4' : chips.has(name) ? hex(dotColor(name as NavBody)) : '#c8c8c8'; dot.setAttribute('aria-hidden', 'true')
    const h = document.createElement('h2')
    h.id = titleId; h.className = 'sp2-panel-title'; h.textContent = name
    head.append(dot, h)
    panel.append(head)
    // The action sits in the header row beside the title (the panel stays short enough to clear the credit box on a narrow view).
    if (name === 'System') {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'sp2-navigate sp2-showall'; b.textContent = 'Show whole system'
      b.addEventListener('click', () => { d.reset(); close(false) }) // B4 (P2): the same flight as Back to solar system
      head.append(b)
      const p = document.createElement('p'); p.className = 'sp2-panel-note'; p.textContent = `The Sun and ${NAV_BODIES.length - 1} planets, as they are at ${d.time.toISOString().slice(0, 16).replace('T', ' ')} UTC. The whole-system view fits Neptune's orbit.`; panel.append(p); return
    }
    const f = chips.has(name) ? bodyFacts(name as NavBody, d.time) : { sunAU: null, earthAU: null, periodDays: null, periodYears: null }
    for (const [a, b] of d.extra?.(name) ?? []) panel.append(line(a, b, 'extra', 0))
    if (f.sunAU !== null) panel.append(line('Distance from the Sun', `${fmt(f.sunAU, 3)} AU`, 'sunAu', f.sunAU))
    if (f.earthAU !== null) panel.append(line('Distance from the Earth', `${fmt(f.earthAU, 3)} AU`, 'earthAu', f.earthAU))
    if (f.periodDays !== null) panel.append(line('Orbital period', `${fmt(f.periodDays, 1)} days (${fmt(f.periodYears!, 2)} years)`, 'periodDays', f.periodDays))
    if (d.host.classList.contains('sp2-vfh')) { // C3j 2: in View from here the panel has a Deselect, as the star and satellite cards do
      const x = document.createElement('button'); x.type = 'button'; x.className = 'sp2-scard-x'; x.textContent = 'Deselect'; x.addEventListener('click', () => close(false)); head.append(x)
    }
    if (d.getFocused() === name) {
      const p = document.createElement('span'); p.className = 'sp2-panel-note sp2-panel-viewing'; p.dataset.viewing = 'true'; p.textContent = "You're viewing this body"; head.append(p)
    } else if (chips.has(name) || d.extra?.(name)) { // A17: every moon the viewer knows has the button
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'sp2-navigate'; b.textContent = 'Navigate here'
      b.addEventListener('click', () => { d.navigate(name); close(false) })
      head.append(b)
    }
  }
  const place = () => {
    if (!open) return
    const hw = d.host.clientWidth, narrow = hw < 600, belowBar = d.bar.offsetTop + d.bar.offsetHeight + 8
    if (narrow) {
      panel.style.left = '8px'; panel.style.width = `${hw - 16}px`; panel.style.top = `${belowBar}px`
    } else if (d.host.classList.contains('sp2-vfh')) { // C3j 2: in View from here the panel takes the right-hand slot, where the star card is
      panel.style.width = `${Math.min(300, hw - 16)}px`; panel.style.left = 'auto'; panel.style.right = '12px'; panel.style.top = '56px'
    } else {
      panel.style.right = ''
      const hr = d.host.getBoundingClientRect(), cr = (chips.get(open) ?? chips.get('Earth')!).getBoundingClientRect(), w = Math.min(300, hw - 16)
      const left = Math.max(8, Math.min(cr.left - hr.left, hw - w - 8))
      panel.style.width = `${w}px`; panel.style.left = `${left}px`
      // Under its chip, unless that would cross the Back, Reset and Grid row (the panel then sits below the row, so it never covers a button).
      const btns = Array.from(d.bar.children).filter((c) => !(c as HTMLElement).hidden).map((c) => c.getBoundingClientRect())
      const crosses = btns.some((b) => b.right - hr.left > left && b.left - hr.left < left + w)
      panel.style.top = `${crosses ? belowBar : nav.offsetHeight + 4}px`
    }
    panel.style.maxHeight = `${Math.max(120, d.host.clientHeight - (parseFloat(panel.style.top) || 0) - 8)}px` // a tall panel (the System panel) scrolls inside the view
  }
  const reveal = (name: string) => {
    const c = chips.get(name), s = strip
    if (!c) return // the Moon is focused from its marker and has no chip
    if (c.offsetLeft < s.scrollLeft) s.scrollLeft = c.offsetLeft - 8
    else if (c.offsetLeft + c.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = c.offsetLeft + c.offsetWidth - s.clientWidth + 8
  }
  function close(returnFocus: boolean) {
    if (!open) return
    const c = chips.get(open)
    c?.setAttribute('aria-expanded', 'false'); c?.classList.remove('sp2-chip-open')
    open = null; panel.hidden = true
    d.host.dispatchEvent(new CustomEvent('sp2-navopen', { detail: null })) // C3k: View from here rings the open body
    if (returnFocus) c?.focus()
  }
  function show(name: string, fromKeyboard: boolean) {
    if (open) close(false)
    open = name
    d.host.dispatchEvent(new CustomEvent('sp2-navopen', { detail: name }))
    const c = chips.get(name)
    c?.setAttribute('aria-expanded', 'true'); c?.classList.add('sp2-chip-open'); c?.setAttribute('aria-controls', panel.id)
    render(name); panel.hidden = false; place(); reveal(name); place()
    if (fromKeyboard) (panel.querySelector('.sp2-navigate') as HTMLElement | null ?? panel).focus()
  }
  chips.forEach((c, label) => {
    c.addEventListener('focus', () => setRov(order.indexOf(label)))
    c.addEventListener('click', (e) => {
      if (open === label) close(false)
      else show(label, e.detail === 0) // a keyboard activation (Enter, Space) has detail 0
    })
  })
  strip.addEventListener('keydown', (e) => {
    const k = e.key
    if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'Home' && k !== 'End') return
    const to = k === 'Home' ? 0 : k === 'End' ? order.length - 1 : Math.max(0, Math.min(order.length - 1, rov + (k === 'ArrowRight' ? 1 : -1)))
    chips.get(order[to])!.focus(); reveal(order[to]); e.preventDefault()
  })
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && open) { e.preventDefault(); close(true) } }
  // An outside press closes the panel and is not stopped, so a press on the 3D view still starts a drag.
  const onDown = (e: Event) => { if (open && !nav.contains(e.target as Node) && !panel.contains(e.target as Node)) close(false) }
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', onDown, true)
  const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place())
  ro?.observe(d.host)

  return {
    el: nav,
    /** C1: a click on a body in the view selects it: its panel opens (a body with no chip gets the same panel); the camera does not move. */
    select(name: string) { if (open !== name) show(name, false) },
    /** C3j 2: close the panel (View from here picks a satellite or a star) */
    close() { close(false) },
    /** The focus changed: the active chip (System when nothing is focused), and an open panel re-reads whether its body is focused. */
    update() {
      const f = d.getFocused()
      chips.forEach((c, label) => {
        const on = label === 'System' ? f === null : label === f
        c.classList.toggle('sp2-chip-active', on)
        if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current')
      })
      if (f) reveal(f)
      if (open) { render(open); place() }
    },
    dispose() {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown, true)
      ro?.disconnect()
      nav.remove(); panel.remove()
    },
  }
}
