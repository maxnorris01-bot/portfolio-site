// The ranked list: each neighborhood once, from the scores of its block groups. Pure functions, tested with the node tests.
import type { MeasureId, Ranked } from './scoring.ts'
import type { CityData } from './types.ts'

export type Mode = 'best' | 'whole'
export const TOP = 20

export type Place = {
  name: string
  /** The score used in this mode, from all its ranked block groups: the best one, or their resident-weighted average. */
  score: number
  /** Its place among the city's neighborhoods in this mode, 1 best. */
  rank: number
  /** The block group (index into the city's areas) with its highest score. */
  best: number
  /** The one to show on the map: `best`, or with a region searched, the highest inside it. */
  spot: number
  /** How many of its ranked block groups are among the city's top 20, and how many it has. */
  top: number
  of: number
  /** Measures scored as average: in the best block group, or in any of them for the whole neighborhood. */
  missing: MeasureId[]
}

export type Unplaced = { name: string; reason: string }

type Member = Ranked & { cityRank: number }

function scoreOf(members: Member[], mode: Mode): number {
  if (mode === 'best') return Math.max(...members.map((m) => m.score))
  const residents = members.reduce((sum, m) => sum + m.area.population!, 0)
  return members.reduce((sum, m) => sum + m.score * m.area.population!, 0) / residents
}

const byScore = (a: { score: number; name: string }, b: { score: number; name: string }) => b.score - a.score || a.name.localeCompare(b.name)

/**
 * `ranked` is every ranked block group of the city, best first. With `inView`, the block groups of a searched region, only
 * neighborhoods with one of them are listed, ordered by those alone; the score, rank and counts on each row remain those of the
 * whole city.
 */
export function rankPlaces(data: CityData, ranked: Ranked[], mode: Mode, inView: Set<number> | null = null): { places: Place[]; unplaced: Unplaced[] } {
  const members = new Map<string, Member[]>()
  ranked.forEach((r, i) => {
    const name = r.area.neighborhood
    if (name === null) return
    if (!members.has(name)) members.set(name, [])
    members.get(name)!.push({ ...r, cityRank: i + 1 })
  })
  const places = [...members]
    .map(([name, all]) => {
      const best = all[0] // `ranked` is in order, so the first is the highest
      return {
        name,
        score: scoreOf(all, mode),
        best: best.index,
        spot: best.index,
        top: all.filter((m) => m.cityRank <= TOP).length,
        of: all.length,
        missing: mode === 'best' ? best.missing : [...new Set(all.flatMap((m) => m.missing))],
      }
    })
    .sort(byScore)
    .map((place, i) => ({ ...place, rank: i + 1 }))

  const held = new Set(data.areas.map((a) => a.neighborhood))
  const unplaced = data.neighborhoods
    .filter((n) => !members.has(n.name))
    .map((n) => ({
      name: n.name,
      reason: !held.has(n.name) ? 'no block group has most of its residents here' : 'none of its block groups can be ranked',
    }))

  if (!inView) return { places, unplaced }
  const shown = places
    .flatMap((place) => {
      const visible = members.get(place.name)!.filter((m) => inView.has(m.index))
      return visible.length ? [{ place: { ...place, spot: visible[0].index }, order: scoreOf(visible, mode) }] : []
    })
    .sort((a, b) => b.order - a.order || a.place.name.localeCompare(b.place.name))
  return { places: shown.map((s) => s.place), unplaced }
}
