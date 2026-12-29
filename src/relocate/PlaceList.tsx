import { NO_NEIGHBORHOOD } from './format.ts'
import type { Preview } from './mapstyle.ts'
import { inkOn } from './palette.ts'
import { TOP, type Mode, type Place, type Unplaced } from './neighborhoods.ts'
import { cityBeside, placeWords, wholeWord } from './region.ts'
import { crimeVisitors, MEASURES } from './scoring.ts'
import type { Area, CityData } from './types.ts'

/** Pointing at a row with a mouse or pen, or reaching it with the keyboard, shows it on the map. A touch is a choice, not a look. */
function pointing(preview: Preview, onPreview: (preview: Preview) => void) {
  return {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType !== 'touch' && onPreview(preview),
    onPointerLeave: () => onPreview(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => e.currentTarget.matches(':focus-visible') && onPreview(preview),
    onBlur: () => onPreview(null),
  }
}

/** The block group a row shows on the map, by name: its best, or the best inside a searched view. */
function spotText(data: CityData, place: Place): string {
  const spot: Area = data.areas[place.spot]
  const elsewhere = (spot.neighborhood ?? NO_NEIGHBORHOOD) !== place.name
  return !spot.name || elsewhere ? '' : spot.name
}

type Props = {
  data: CityData
  places: Place[]
  mode: Mode
  chosen: string | null | undefined
  cityMedian: number | null
  /** The colour of a score's class, in the set the viewer has chosen. */
  colourOf: (score: number) => string
  onPick: (place: Place) => void
  onPreview: (preview: Preview) => void
}

/** What a row's score needs saying beside it. */
function warned(data: CityData, place: Place, mode: Mode, cityMedian: number | null): string[] {
  const missing = place.missing.map((id) => MEASURES.find((m) => m.id === id)!.short).join(', ')
  return [
    ...(missing ? [`Scored as average${mode === 'whole' ? ' in places' : ''}: ${missing}`] : []),
    ...(mode === 'best' && crimeVisitors(data.areas[place.best], cityMedian) ? ['Visitor-driven crime'] : []),
  ]
}

export function PlaceList({ data, places, mode, chosen, cityMedian, colourOf, onPick, onPreview }: Props) {
  return (
    <ol className="rl-list">
      {places.map((place) => {
        const city = cityBeside(data, place.name)
        const spot = spotText(data, place)
        const colour = colourOf(place.score)
        return (
          <li key={place.name}>
            <button
              type="button"
              aria-current={chosen === place.name}
              title={`${place.top} of its ${place.of} ${place.of === 1 ? 'block group' : 'block groups'} in the ${wholeWord(data)}’s top ${TOP}${place.spot === place.best ? '' : '. Shown: its best in this view'}`}
              onClick={() => onPick(place)}
              {...pointing({ neighborhood: place.name, area: place.spot }, onPreview)}
            >
              <span className="rl-rank">{place.rank}</span>
              <span className="rl-who">
                <span className="rl-name">
                  {place.name}
                  {city && <span className="rl-incity"> {city}</span>}
                </span>
                {spot && <span className="rl-spot">{spot}</span>}
                {warned(data, place, mode, cityMedian).map((w) => (
                  <span key={w} className="rl-warn">
                    {w}
                  </span>
                ))}
              </span>
              <span className="rl-chip" style={{ background: colour, color: inkOn(colour) }}>
                {place.score.toFixed(1)}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export function UnplacedList({ unplaced, words = placeWords({}), onPick, onPreview }: { unplaced: Unplaced[]; words?: ReturnType<typeof placeWords>; onPick: (name: string) => void; onPreview: (preview: Preview) => void }) {
  return (
    <details className="rl-unranked">
      <summary>Not ranked ({unplaced.length} {unplaced.length === 1 ? words.one : words.many})</summary>
      <ul>
        {unplaced.map((u) => (
          <li key={u.name}>
            <button type="button" onClick={() => onPick(u.name)} {...pointing({ neighborhood: u.name }, onPreview)}>
              <span className="rl-name">{u.name}</span>
              <span className="rl-tag">{u.reason}</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}
