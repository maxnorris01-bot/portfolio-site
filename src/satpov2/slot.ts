// C2f 1: one rule, by geometry, for every chip panel while the satellite card is open. The panel's natural box is under its own chip (topnav.ts writes its left); the card's is where it sits
// unshifted. When they overlap or are closer than 16 px the panel opens in the LEFT SLOT (the left edge the System panel has, 8 px, the same for every chip) and avoid.ts moves the card the
// least that clears it. Otherwise the panel stays under its chip and the card does not move. Without the card the panel is always under its chip.
const GAP = 16
export function panelSlot(host: HTMLElement) {
  let raf = 0
  const run = () => {
    raf = 0
    const panel = host.querySelector<HTMLElement>('.sp2-panel'), card = host.querySelector<HTMLElement>('.sp2-satcard')
    if (!panel) return
    let slot = false
    if (!panel.hidden && panel.offsetWidth > 0 && card && !card.hidden && card.offsetWidth > 0 && panel.style.left !== 'auto') { // (C3j 2: in View from here the panel is right-aligned (left auto): it is never in the left slot)
      const l = parseFloat(panel.style.left) || 0, r = l + panel.offsetWidth
      slot = l < card.offsetLeft + card.offsetWidth + GAP && card.offsetLeft < r + GAP && panel.offsetTop < card.offsetTop + card.offsetHeight + GAP && card.offsetTop < panel.offsetTop + panel.offsetHeight + GAP
    }
    if (panel.classList.contains('sp2-slot') !== slot) panel.classList.toggle('sp2-slot', slot)
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(run) }
  const mo = new MutationObserver(go)
  mo.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'style'] })
  window.addEventListener('resize', go)
  go()
  return () => { mo.disconnect(); window.removeEventListener('resize', go); cancelAnimationFrame(raf) }
}
