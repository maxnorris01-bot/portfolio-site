// C3c U1, reversed in C3c2 S3: one layout rule for every box that moves on the map. THE STAR CARD NEVER MOVES: it stays in its own slot (right-aligned with the page) whatever else opens, and is the first obstacle. Every other card (the craft, satellite and
// Moon cards) and every list or panel (the Find lists, the chip panels) that would meet it, or meet one another, makes way: first toward the centre of the map (the other box's width plus a 12 px gap; the CSS `translate` is the output, 150 ms, none under
// reduced motion), else shorter or below / above it, else (a card) a header strip with an Expand button, else hidden until the room returns (a small map). Among those boxes the newest (or the one whose Expand was pressed) is placed first and keeps its place.
// The boxes everything must keep clear of: the header, the bottom bar, the credits and notes, the buttons, the star mode's HUD, the star card. In C3c the star card was the one that moved (the old rule's star-card branch is removed: the star card is no longer in `live`).
// Lazy chunk: avoid.ts (sky chunk) calls it when a card is open.
const G = 12, M = 8, STRIP = 48, MINH = 160
type R = { l: number; t: number; r: number; b: number }
const seq = new WeakMap<HTMLElement, number>()
let counter = 0
const SKIP = /sp2-canvas|sp2-sring|sp2-flysun|sp2-flycons|sp2-names|sp2-pname|sp2-conlabel|sp2-sr-|sp2-engine|sp2-satcv|sp2-ovcv|sp2-craft\b|sp2-label\b|sp2-scard|sp2-ccard|sp2-clist|sp2-skyfind|sp2-panel|sp2-zoom|sp2-skybar/
const shown = (e: HTMLElement) => !e.hidden && e.offsetWidth > 1 && e.offsetHeight > 1 && getComputedStyle(e).display !== 'none'
const hit = (a: R, b: R) => a.l < b.r + 1 && b.l < a.r + 1 && a.t < b.b + 1 && b.t < a.b + 1 // (one pixel of margin: rounding never lets two boxes touch)

export function place(host: HTMLElement, done?: () => void) {
  const hr = host.getBoundingClientRect(), W = host.clientWidth, H = host.clientHeight
  const STAR = '.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard)', cards = [...host.querySelectorAll<HTMLElement>('.sp2-scard, .sp2-ccard, .sp2-clist, .sp2-skyfind, .sp2-panel, .sp2-zoom, .sp2-skybar')].filter((e) => !e.matches('.sp2-skybar') || host.clientWidth <= 600) // (the Constellations bar makes way only on a phone)
  for (const c of cards) { if (shown(c) || (c.hidden === false && c.style.display !== 'none' && c.offsetWidth > 1)) { if (!seq.has(c)) seq.set(c, ++counter) } else seq.delete(c) }
  for (const c of cards) if (!seq.has(c)) { if (c.style.translate) c.style.translate = ''; if ('origMh' in c.dataset) { c.style.maxHeight = c.dataset.origMh ?? ''; delete c.dataset.origMh } c.classList.remove('sp2-collapsed', 'sp2-docked-away'); c.querySelector('.sp2-expand')?.remove() } // (a box that is not shown is left as its owner puts it: what an earlier pass did to it is undone)
  const all = cards.filter((c) => seq.has(c)).sort((a, b) => seq.get(b)! - seq.get(a)!), star = all.find((c) => c.matches(STAR)), live = all.filter((c) => c !== star)
  if (star) { if ('origMh' in star.dataset) { star.style.maxHeight = star.dataset.origMh ?? ''; delete star.dataset.origMh } star.classList.remove('sp2-collapsed', 'sp2-docked-away'); star.querySelector('.sp2-expand')?.remove(); if (star.style.translate) star.style.translate = '' } // (the star card is left exactly as its CSS puts it)
  const rel = (e: Element): R => { const r = e.getBoundingClientRect(); return { l: r.left - hr.left, t: r.top - hr.top, r: r.right - hr.left, b: r.bottom - hr.top } }
  const fixed: R[] = []
  for (const e of [...host.children, ...host.querySelectorAll(host.clientWidth <= 600 ? '.sp2-bar > *' : '.sp2-bar > *, .sp2-skybar > *')] as HTMLElement[]) if (e instanceof HTMLElement && !e.matches('.sp2-bar, .sp2-skybar') && !SKIP.test(e.className.toString()) && e.tagName !== 'CANVAS' && shown(e)) fixed.push(rel(e))
  // natural boxes: the card as the CSS puts it, with no shift, no collapse, no height cap of ours
  const nat = new Map<HTMLElement, R>()
  for (const c of live) { if ('origMh' in c.dataset) c.style.maxHeight = c.dataset.origMh ?? ''; c.classList.remove('sp2-collapsed') } // (the card's own cap, set by its owner, is its natural height: ours is put back to it before measuring) // (offsets do not include the translate, so it stays: a card in a transition is not restarted)
  let starBox: R[] = star ? [{ l: star.offsetLeft, t: star.offsetTop, r: star.offsetLeft + star.offsetWidth, b: star.offsetTop + star.offsetHeight }] : []
  if (star && starBox[0]) { // the star card keeps its place; where its natural height would run into the bottom bar, a credit or a button it is shorter (its rows scroll inside it)
    const sb = starBox[0], below = fixed.filter((f) => f.l < sb.r && sb.l < f.r && f.t > sb.t + 40 && f.t < sb.b + 1).map((f) => f.t)
    if (below.length) { const cap = Math.min(...below) - G - sb.t; if (cap >= 96) { star.dataset.origMh = star.style.maxHeight; star.style.maxHeight = `${Math.floor(cap)}px`; starBox = [{ ...sb, b: sb.t + Math.floor(cap) }] } }
  }
  for (const c of live) nat.set(c, { l: c.offsetLeft, t: c.offsetTop, r: c.offsetLeft + c.offsetWidth, b: c.offsetTop + c.offsetHeight })
  type Out = { dx: number; dy: number; h: number; collapsed: boolean; away: boolean }
  // the placement: the cards in priority order (the forced ones first, as strips: a card that found no room is put into a strip and the placement is run again, so the room for it is kept)
  const run = (forced: Set<HTMLElement>) => {
    const placed: R[] = [...starBox], res = new Map<HTMLElement, Out>()
    for (const c of [...live.filter((x) => forced.has(x)), ...live.filter((x) => !forced.has(x))]) {
      const n = nat.get(c)!, w = n.r - n.l, right = n.l + w / 2 > W / 2
      const find = (h: number, minH: number, dy0 = 0) => {
        const go = (dx: number, dy: number, depth: number, cap = h): { dx: number; dy: number; h: number } | null => {
          const top = n.t + dy, hh = Math.min(cap, H - M - top)
          if (n.l + dx < M - 0.5 || n.r + dx > W - M + 0.5 || top < 0 || hh < minH) return null
          const box = { l: n.l + dx, t: top, r: n.r + dx, b: top + hh }, blk = [...fixed, ...placed].find((f) => hit(box, f))
          if (!blk) return { dx, dy, h: hh }
          if (depth > 7) return null
          if (blk.t > top + 4 && blk.t - G - top >= minH && blk.t - G - top < hh) { const r = go(dx, dy, depth + 1, blk.t - G - top); if (r) return r } // an obstacle below the card's top: the card gets shorter (and scrolls) instead of moving
          return go(right ? blk.l - G - n.r : blk.r + G - n.l, dy, depth + 1) ?? go(dx, blk.b + G - n.t, depth + 1) ?? go(dx, Math.min(...[...fixed, ...placed].filter((r) => r.l < n.r + dx && n.l + dx < r.r && r.t > n.t - 1).map((r) => r.t)) - G - (n.t + h), depth + 1)
        }
        return go(0, dy0, 0)
      }
      const low = (n.t + n.b) / 2 > H / 2 // a card in the lower half is a sheet anchored to the bottom: its strip stays at the bottom
      const strippable = c.matches('.sp2-scard, .sp2-ccard'), full = forced.has(c) ? null : find(n.b - n.t, Math.min(strippable ? MINH : 96, n.b - n.t)), strip = full || !strippable ? null : find(STRIP, STRIP, low ? n.b - n.t - STRIP : 0)
      const r = full ?? strip ?? { dx: 0, dy: 0, h: n.b - n.t }, away = !full && !strip
      res.set(c, { dx: r.dx, dy: r.dy, h: r.h, collapsed: !full && !!strip, away })
      if (!away) placed.push({ l: n.l + r.dx, t: n.t + r.dy, r: n.r + r.dx, b: n.t + r.dy + r.h })
    }
    return res
  }
  const forced = new Set<HTMLElement>()
  let out = run(forced)
  for (let k = 0; k < live.length; k++) { const lost = live.filter((c) => out.get(c)!.away && !forced.has(c)); if (!lost.length) break; for (const c of lost) forced.add(c); out = run(forced) }
  for (const c of live) {
    const o = out.get(c)!, n = nat.get(c)!, mh = o.collapsed ? `${STRIP}px` : o.h < n.b - n.t - 0.5 ? `${Math.floor(o.h)}px` : ''
    if (mh && !('origMh' in c.dataset)) c.dataset.origMh = c.style.maxHeight
    const fin = mh || ('origMh' in c.dataset ? c.dataset.origMh! : c.style.maxHeight)
    if (!mh) delete c.dataset.origMh
    if (c.style.maxHeight !== fin) c.style.maxHeight = fin
    c.classList.toggle('sp2-collapsed', o.collapsed)
    c.classList.toggle('sp2-docked-away', o.away) // (no room at all while a big list or panel is open on a small map: the card waits, hidden and not clickable, and comes back when the room does)
    const head = c.querySelector<HTMLElement>('[class$="-head"]'), ex = head?.querySelector<HTMLButtonElement>('.sp2-expand')
    if (o.collapsed && head && !ex) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sp2-expand'; b.textContent = 'Expand'; b.setAttribute('aria-label', `Expand ${c.querySelector('[class$="-title"]')?.textContent ?? 'card'}`)
      b.addEventListener('click', () => { seq.set(c, ++counter); place(host, done) }); head.prepend(b)
    } else if (!o.collapsed && ex) ex.remove()
    // a card anchored to the bottom grows and shrinks upward: the shift is what puts its top where the placement wants it
    const v = `${o.dx}px ${Math.round((n.t + o.dy - c.offsetTop) * 100) / 100}px`
    if (c.style.translate !== v) c.style.translate = v
  }
  if (import.meta.env.DEV) (window as unknown as { __dock: unknown }).__dock = { fixed, nat: [...nat.values()], out: [...out.values()], W, H }
  done?.()
}
