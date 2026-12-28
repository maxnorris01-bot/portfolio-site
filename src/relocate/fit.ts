// The profile's graphics are sized from the panel's height, so on a tall window a long profile that only just fitted would be pushed
// into scrolling. Where the closed profile has no room for the larger sizes, the panel is marked and they stay at their smallest
// (RelocatePage.css). Open sections are left out of the measure, so that opening one does not resize the graphics.
export function fitGraphics(panel: HTMLElement): void {
  const at = panel.scrollTop
  panel.removeAttribute('data-full')
  panel.setAttribute('data-measure', '')
  const full = panel.scrollHeight > panel.clientHeight
  panel.removeAttribute('data-measure')
  panel.toggleAttribute('data-full', full)
  panel.scrollTop = at
}
