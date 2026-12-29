// "Search this area" fixes a region: the part of the map that was clear when it was chosen. Only its block groups are coloured and
// listed, compared among themselves. Panning and zooming leave it as it is.
import { intersectsBox, type Box } from './geo.ts'
import type { Area } from './types.ts'

export function onScreen(areas: Area[], box: Box): Set<number> {
  return new Set(areas.flatMap((area, index) => (intersectsBox(area.geometry, box) ? [index] : [])))
}

export type Search = {
  /** The region searched; null is the whole city. */
  region: Box | null
  /** The map has been panned or zoomed since, so a new search is offered. */
  moved: boolean
}

/** `remove` drops the region and leaves the map where it is, so that another search is offered; `wholeCity` starts over. */
export type SearchAction = { type: 'moved' } | { type: 'search'; box: Box } | { type: 'remove' } | { type: 'wholeCity' }

export const WHOLE_CITY: Search = { region: null, moved: false }

export function searchReducer(state: Search, action: SearchAction): Search {
  if (action.type === 'search') return { region: action.box, moved: false }
  if (action.type === 'wholeCity') return WHOLE_CITY
  if (action.type === 'remove') return { region: null, moved: true }
  return state.moved ? state : { ...state, moved: true }
}
