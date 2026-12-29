import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { relocatePage, type CityId, type CityInfo } from '../data/relocate.ts'
import { usePageMeta } from '../hooks/usePageMeta.ts'
import { MUTED, NO_VALUE, UNRANKED } from './classes.ts'
import CityAbout from './CityAbout.tsx'
import CityPicker from './CityPicker.tsx'
import { colourAreas } from './colouring.ts'
import { openingCity, parseCities } from './catalog.ts'
import { cityFileUrl, cityListUrl } from './dataAddress.ts'
import Credits from './Credits.tsx'
import { fitGraphics } from './fit.ts'
import { areaTitle, colourOptions, rangeLabel, type ColourBy } from './format.ts'
import { intersectsBox } from './geo.ts'
import { PHONE, type Insets } from './map.ts'
import type { Preview } from './mapstyle.ts'
import MapView, { type Focus, type MapHandle } from './MapView.tsx'
import Profile from './Profile.tsx'
import { NO_CHOICES, panelMeasures, weightsFor, type Choices } from './filters.ts'
import { crimeMedian, measureState, MEASURES, MIN_RANKED_RESIDENTS, rank, ranksPending, type MeasureId } from './scoring.ts'
import { PlaceList, UnplacedList } from './PlaceList.tsx'
import Priorities from './Priorities.tsx'
import { rankPlaces, type Mode, type Place } from './neighborhoods.ts'
import { unpack } from './packed.mjs'
import { cityBeside, crimeLine, inPlaceWords, placeWords, schoolLine, wholeWord } from './region.ts'
import type { SectionId } from './takeaways.ts'
import { onScreen, searchReducer, WHOLE_CITY } from './search.ts'
import { gradientCss, onMap, readScoreSet, saveScoreSet, scoreRange, scoreScale, type ScoreSet } from './palette.ts'
import { cityData, type CityData } from './types.ts'
import './RelocatePage.css'

/** How many of the ranking a phone shows before "Show all". */
const PHONE_ROWS = 10

function usePhone() {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(PHONE)
      query.addEventListener('change', changed)
      return () => query.removeEventListener('change', changed)
    },
    () => window.matchMedia(PHONE).matches,
    () => false,
  )
}

/** Asks search engines not to list the page while it is unreleased. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

function useCity(id: CityId) {
  const [loaded, setLoaded] = useState<Partial<Record<CityId, CityData>>>({})
  const [failed, setFailed] = useState<CityId | null>(null)
  const have = loaded[id] !== undefined
  useEffect(() => {
    if (have) return
    const abort = new AbortController()
    fetch(cityFileUrl(id, import.meta.env.VITE_RELOCATE_DATA_URL), { signal: abort.signal })
      .then(async (r) => (r.ok ? cityData(unpack((await r.json()) as object)) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        setFailed(null)
        setLoaded((all) => ({ ...all, [id]: data }))
      })
      .catch((error: unknown) => {
        if (!abort.signal.aborted) {
          console.warn(error)
          setFailed(id)
        }
      })
    return () => abort.abort()
  }, [id, have])
  return { data: loaded[id] ?? null, failed: failed === id }
}

/** The cities there are, from the data address. */
function useCities() {
  const [cities, setCities] = useState<CityInfo[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    fetch(cityListUrl(import.meta.env.VITE_RELOCATE_DATA_URL), { signal: abort.signal })
      .then(async (r) => (r.ok ? parseCities(await r.json()) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setCities)
      .catch((error: unknown) => {
        if (!abort.signal.aborted) {
          console.warn(error)
          setFailed(true)
        }
      })
    return () => abort.abort()
  }, [])
  return { cities, failed }
}

export default function RelocatePage() {
  usePageMeta(relocatePage.pageTitle, relocatePage.pageDescription)
  useNoIndex()
  const { cities, failed } = useCities()
  if (cities) return <Places cities={cities} />
  return (
    <main className="rl-page">
      <div className="rl-stage">
        <div className="rl-head rl-card">
          <h1>{relocatePage.title}</h1>
        </div>
        <p className="rl-loading" role="status">
          {failed ? 'The list of cities could not be loaded. Reload the page to try again.' : 'Loading…'}
        </p>
      </div>
    </main>
  )
}

function Places({ cities }: { cities: CityInfo[] }) {
  const [cityId, setCityId] = useState<CityId>(() => openingCity(cities))
  /** What the visitor has changed of the filters: kept from city to city. */
  const [choices, setChoices] = useState<Choices>(NO_CHOICES)
  const [colourBy, setColourBy] = useState<ColourBy>('score')
  const [mode, setMode] = useState<Mode>('best')
  const [selected, setSelected] = useState<number | null>(null)
  /** Where the map should go: set on each choice, so that choosing the same thing again goes there again. */
  const [focus, setFocus] = useState<Focus | null>(null)
  const [showAll, setShowAll] = useState(false)
  /** The profile's open sections, kept from one area to the next. */
  const [sections, setSections] = useState<ReadonlySet<SectionId>>(new Set())
  const toggleSection = (id: SectionId) => setSections((all) => new Set(all.has(id) ? [...all].filter((x) => x !== id) : [...all, id]))
  /** Null until the viewer folds or unfolds them: then open on a wide window, folded on a phone so the ranking is in reach. */
  const [slidersOpen, setSlidersOpen] = useState<boolean | null>(null)
  const [tall, setTall] = useState(false)
  const [scoreSet, setScoreSet] = useState<ScoreSet>(() => readScoreSet())
  const friendly = scoreSet === 'friendly'
  const toggleFriendly = () => {
    const next: ScoreSet = friendly ? 'standard' : 'friendly'
    setScoreSet(next)
    saveScoreSet(next)
  }
  const [credits, setCredits] = useState(false)
  /** The region the ranking is narrowed to, and whether the map has moved since. */
  const [{ region, moved }, search] = useReducer(searchReducer, WHOLE_CITY)
  /** What the list is pointing at. */
  const [preview, setPreview] = useState<Preview>(null)
  const map = useRef<MapHandle>(null)
  const phone = usePhone()
  const stage = useRef<HTMLDivElement>(null)
  const mapBox = useRef<HTMLDivElement>(null)
  const side = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const detail = useRef<HTMLElement>(null)
  const city = cities.find((c) => c.id === cityId)!
  const { data, failed } = useCity(cityId)
  const weights = useMemo(() => (data ? weightsFor(data, choices) : {}), [data, choices])
  const shown = useMemo(() => (data ? panelMeasures(data, choices) : []), [data, choices])
  const result = useMemo(() => (data ? rank(data, weights) : null), [data, weights])
  const cityMedian = useMemo(() => (data ? crimeMedian(data) : null), [data])

  /** A measure this city has no figures for; one about the same everywhere can still be looked at. */
  const isOff = (id: string) => !!data && MEASURES.some((m) => m.id === id) && measureState(data, id as MeasureId) === 'unavailable'
  const pending = data ? ranksPending(data) : false
  const whole = data ? wholeWord(data) : 'city'
  /** A measure this city cannot show falls back to the score. */
  const colouring: ColourBy = isOff(colourBy) ? 'score' : colourBy

  /** The block groups compared: null is all of them. */
  const inView = useMemo(() => (data && region ? onScreen(data.areas, region) : null), [data, region])
  const list = useMemo(() => (data && result ? rankPlaces(data, result.ranked, mode, inView) : null), [data, result, mode, inView])
  const coloured = useMemo(() => (data && result ? colourAreas(data, result.ranked, colouring, inView, scoreSet) : null), [data, result, colouring, inView, scoreSet])
  /** The score gradient as it looks on the map, for the chips and the profile whatever the map is coloured by; and its two ends. */
  const scoreKey = useMemo(() => {
    const scores = (result?.ranked ?? []).filter((r) => !inView || inView.has(r.index)).map((r) => r.score)
    const scale = scoreScale(scores, scoreSet)
    return { colourOf: (score: number) => onMap(scale(score)), range: scoreRange(scores) }
  }, [result, inView, scoreSet])
  const colourOf = scoreKey.colourOf

  const hatched = useMemo(() => coloured?.hatched.map((h) => h !== null) ?? [], [coloured])

  const option = colourOptions.find((o) => o.id === colouring)!

  const show = useCallback((index: number | null, to: Focus | null) => {
    setSelected(index)
    setFocus(to)
    setTall(false)
    // Stacked on a phone: bring the map to the top of the screen, above the profile sheet.
    if ((index !== null || to) && window.matchMedia(PHONE).matches) mapBox.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])
  // The profile's graphics grow only where there is room: looked at again when what it shows or the panel's size changes.
  useLayoutEffect(() => {
    const panel = detail.current
    if (!panel) return
    const fit = () => fitGraphics(panel)
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(panel)
    void document.fonts.ready.then(fit)
    return () => observer.disconnect()
  }, [selected, data, weights, shown])
  const pickOnMap = useCallback((index: number | null) => show(index, index === null ? null : { area: index }), [show])
  const pickPlace = (place: Place) => show(place.spot, { neighborhood: place.name, area: place.spot })
  const insets = useCallback((): Insets => {
    const none = { left: 0, right: 0, top: 0, bottom: 0 }
    const box = mapBox.current
    if (!box) return none
    if (window.matchMedia(PHONE).matches) {
      if (!detail.current) return none
      // What is left of the map between the site header and the profile sheet, once the map has scrolled to the top.
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-height')) || 0
      const visible = Math.max(180, window.innerHeight - detail.current.offsetHeight - header)
      const canvas = box.querySelector<HTMLElement>('.rl-canvas')?.clientHeight ?? box.clientHeight
      return { ...none, bottom: Math.max(0, canvas - visible) }
    }
    return {
      left: (side.current?.offsetWidth ?? 0) + 16,
      right: detail.current ? detail.current.offsetWidth + 16 : 0,
      top: (bar.current?.offsetHeight ?? 0) + 16,
      bottom: 28,
    }
  }, [])
  const onMoved = useCallback(() => search({ type: 'moved' }), [])
  const searchHere = () => {
    const box = map.current?.visibleBox()
    if (!box) return
    search({ type: 'search', box })
    setShowAll(false)
  }
  const removeSearch = () => {
    search({ type: 'remove' })
    setShowAll(false)
  }
  /** On a wide window the page is the map and nothing more, so opening the credits moves down to them and closing them moves back. */
  const toggleCredits = (open: boolean, bar: HTMLElement) => {
    setCredits(open)
    if (window.matchMedia(PHONE).matches) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    if (open) bar.scrollIntoView({ behavior, block: 'start' })
    else window.scrollTo({ top: 0, behavior })
  }
  const describe = useCallback(
    (index: number) => {
      const value = coloured?.values[index]
      const outside = inView && !inView.has(index) ? ' · outside this view' : ''
      const beside = cityBeside(data!, data!.areas[index].neighborhood)
      const why = coloured?.hatched[index]
      const hatch = why === 'small' ? ` · under ${MIN_RANKED_RESIDENTS} residents` : why === 'visitors' ? ' · likely driven by visitors' : ''
      return `${areaTitle(data!.areas[index])}${beside ? ` (${beside})` : ''} · ${option.label}: ${value === null || value === undefined ? 'no figure' : option.format(value)}${hatch}${outside}`
    },
    [data, coloured, option, inView],
  )

  const area = data && selected !== null ? data.areas[selected] : undefined
  const place = () => {
    const at = result!.ranked.findIndex((r) => r.index === selected)
    if (at >= 0) return { rank: at + 1, of: result!.ranked.length, entry: result!.ranked[at] }
    return { reason: result!.unranked.find((u) => u.index === selected)?.reason ?? 'not ranked' }
  }

  const found = list?.places ?? []
  const rows = phone && !showAll ? found.slice(0, PHONE_ROWS) : found
  const nothing = region !== null && found.length === 0 && (result?.ranked.length ?? 0) > 0
  const words = placeWords(data ?? {})
  const nothingText = `No ranked ${city.name} ${words.many} are in this view.`
  const unplaced = (list?.unplaced ?? []).filter((u) => !region || data!.neighborhoods.some((n) => n.name === u.name && intersectsBox(n.geometry, region)))
  /** Offers to search the view, or says one is searched. Over the map at every width. */
  const searchTag = (moved || region) && (
    <div className="rl-search">
      {region ? (
        <button type="button" className="rl-viewtag" onClick={removeSearch} title={relocatePage.regionOrder}>
          Searching this view
          <span aria-hidden="true">×</span>
          <span className="rl-sr">, remove</span>
        </button>
      ) : (
        <button type="button" className="rl-reset" onClick={searchHere}>
          Search this view
        </button>
      )}
    </div>
  )
  const gradientKey = scoreKey.range && (
    <>
      <i aria-hidden="true" style={{ background: gradientCss(scoreSet) }} />
      <span>
        <em>{scoreKey.range[0].toFixed(1)} lowest</em>
        <em>{scoreKey.range[1].toFixed(1)} highest</em>
      </span>
    </>
  )
  const chooseCity = (id: CityId) => {
    setCityId(id)
    setSelected(null)
    setFocus(null)
    setShowAll(false)
    search({ type: 'wholeCity' })
    setPreview(null)
  }
  const head = (
    <div className="rl-head rl-card">
      <h1>{relocatePage.title}</h1>
      <CityPicker cities={cities} value={cityId} onChange={chooseCity} />
    </div>
  )

  if (!data || !result || !coloured || !list)
    return (
      <main className="rl-page">
        <div className="rl-stage">
          {head}
          <p className="rl-loading" role="status">
            {failed ? `The data for ${city.name} could not be loaded. Reload the page to try again.` : `Loading ${city.name}…`}
          </p>
        </div>
      </main>
    )

  return (
    <main className="rl-page">
      <div ref={stage} className={area ? 'rl-stage has-area' : 'rl-stage'}>
        {head}

        <div ref={side} className="rl-side">
          <Priorities data={data} choices={choices} onChange={setChoices} open={slidersOpen ?? !phone} onToggle={() => setSlidersOpen(!(slidersOpen ?? !phone))}>
            {data.members && (
              <details className="rl-coverage">
                <summary>{pending ? 'Gaps in crime and school data' : 'Gaps in crime data'}</summary>
                <p className="rl-note">
                  {data.members.some((m) => !m.crime.available) && `No crime figures for ${data.members.filter((m) => !m.crime.available).map((m) => m.name).join(', ')}. `}
                  {data.members
                    .filter((m) => m.crime.available && !m.crime.block_groups)
                    .map((m) => `${m.name} has a city total only, so its block groups have none. `)}
                  {city.crimePeriod} {relocatePage.departments}
                </p>
                {pending && <p className="rl-note">Schools are not in the score: no school ranks yet. {city.region?.ranksPending}</p>}
                <p className="rl-note">
                  <a href="#rl-members" className="rl-link">
                    What each city has
                  </a>
                </p>
              </details>
            )}
          </Priorities>

          <section className="rl-results rl-card">
            <h2 className="rl-heading">Ranked {words.many}</h2>
            {gradientKey && <div className="rl-grad rl-listkey">{gradientKey}</div>}
            <div className="rl-modes" role="group" aria-label={`Order ${words.many} by`}>
              {(['best', 'whole'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className="rl-city"
                  aria-pressed={m === mode}
                  onClick={() => {
                    setMode(m)
                    setShowAll(false)
                  }}
                >
                  {m === 'best' ? 'Best spot' : `Whole ${words.one}`}
                </button>
              ))}
            </div>
            <div className="rl-scroll">
          {result.ranked.length === 0 && <p className="rl-gap">Turn on at least one filter and give it a weight to rank the {words.many}.</p>}
          {nothing && (
            <p className="rl-gap" role="status">
              {nothingText}{' '}
              <button type="button" className="rl-link" onClick={removeSearch}>
                Remove the search
              </button>
            </p>
          )}
          <PlaceList data={data} places={rows} mode={mode} chosen={area?.neighborhood} cityMedian={cityMedian} colourOf={colourOf} onPick={pickPlace} onPreview={setPreview} />
          {phone && found.length > PHONE_ROWS && (
            <button type="button" className="rl-reset rl-more" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? `Show top ${PHONE_ROWS}` : `Show all ${found.length}`}
            </button>
          )}
          {unplaced.length > 0 && <UnplacedList unplaced={unplaced} words={words} onPick={(name) => show(null, { neighborhood: name })} onPreview={setPreview} />}
          {data.members && (
            <section id="rl-members" className="rl-members">
              <h3 className="rl-subheading">What each city has</h3>
              {data.members.map((m) => (
                <div key={m.name}>
                  <h4>{m.name}</h4>
                  <p className="rl-note">{crimeLine(m)}</p>
                  {m.schools.map((s) => (
                    <p key={s.district} className="rl-note">
                      {schoolLine(s)}
                    </p>
                  ))}
                </div>
              ))}
              {city.region && (
                <p className="rl-note">
                  <a href={city.region.addressCheck.url} target="_blank" rel="noreferrer">
                    {city.region.addressCheck.label}
                  </a>
                </p>
              )}
            </section>
          )}
          {data.city_facts && (
            <details className="rl-city-facts rl-note">
              <summary>About {city.name}</summary>
              <CityAbout data={data} />
            </details>
          )}
          <h3 className="rl-subheading">How the score works</h3>
          {region && <p className="rl-note">{relocatePage.regionOrder}</p>}
          <p className="rl-note">
            {inPlaceWords(data, relocatePage.modes[mode])} {relocatePage.blockGroups} The color behind a score follows its value, from the lowest score compared to the highest.
          </p>
          <p className="rl-note">{relocatePage.score.replaceAll('city', whole)}</p>
          <p className="rl-note">{relocatePage.filters}</p>
          <p className="rl-note">{inPlaceWords(data, relocatePage.lead)}</p>
          {data.layers.school_results?.available && (
            <>
              <p className="rl-note">{relocatePage.schoolScoring}</p>
              {data.members && <p className="rl-note">{relocatePage.listScoring}</p>}
              <p className="rl-note">{cityId === 'washington_dc' ? relocatePage.ratingRanks : relocatePage.schoolRanks}</p>
            </>
          )}
          {data.layers.crime.available && (
            <>
              <h3 className="rl-subheading">About the crime figures</h3>
              <p className="rl-note">
                {city.crimePeriod} {data.members ? relocatePage.departments : relocatePage.notComparable}
              </p>
            </>
          )}
            </div>
          </section>
        </div>

        <div className="rl-map" ref={mapBox}>
          <MapView
            key={data.city.id}
            data={data}
            colours={coloured.colours}
            hatched={hatched}
            insets={insets}
            selected={selected}
            focus={focus}
            region={region}
            preview={preview}
            onPick={pickOnMap}
            onMoved={onMoved}
            describe={describe}
            mapRef={map}
          />
          {phone && searchTag}
        </div>

        <div className="rl-over">
        <div className="rl-bar rl-card" ref={bar}>
          <label>
            Color by{' '}
            <select value={colouring} onChange={(e) => setColourBy(e.target.value as ColourBy)}>
              {colourOptions.filter((o) => !isOff(o.id)).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <span className="rl-note">{option.unit}</span>
          <ul className="rl-legend" aria-label={`Legend: ${option.label}`}>
            {colouring === 'score' && gradientKey && <li className="rl-grad">{gradientKey}</li>}
            {coloured.classes.map((c) => (
              <li key={c.colour}>
                <i style={{ background: c.colour }} />
                {rangeLabel(option, c.min, c.max)}
              </li>
            ))}
            <li>
              <i className={colouring === 'score' ? 'rl-nr' : undefined} style={{ backgroundColor: colouring === 'score' ? UNRANKED : NO_VALUE }} />
              {colouring === 'score' ? 'Not ranked' : 'No figure'}
            </li>
            {colouring === 'crime' && (
              <li>
                <i className="rl-hatched" style={{ backgroundColor: MUTED }} />
                Hatched: under {MIN_RANKED_RESIDENTS} residents, or crime likely driven by visitors
              </li>
            )}
          </ul>
          <button type="button" role="switch" aria-checked={friendly} className="rl-switch" onClick={toggleFriendly}>
            <span aria-hidden="true" />
            Color-blind friendly
          </button>
          {colouring === 'diversity' && (
            <details className="rl-note rl-more">
              <summary>How diversity is measured</summary>
              <p>{relocatePage.diversity}</p>
            </details>
          )}
        </div>
          {!phone && searchTag}
        </div>

        {area && (
          <aside ref={detail} className={tall ? 'rl-detail rl-card is-tall' : 'rl-detail rl-card'} aria-live="polite">
            <button type="button" className="rl-reset rl-grow" aria-expanded={tall} onClick={() => setTall(!tall)}>
              {tall ? 'Show more of the map' : 'Show more of the profile'}
            </button>
            <Profile data={data} city={city} area={area} place={place()} onClose={() => setSelected(null)} weights={weights} shown={shown} colourOf={colourOf} open={sections} onToggle={toggleSection} />
          </aside>
        )}
      </div>
      <div className="page-container rl-foot">
        <Credits data={data} open={credits} onToggle={toggleCredits} />
      </div>
    </main>
  )
}
