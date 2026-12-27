import { useState, type CSSProperties, type ReactNode } from 'react'
import { demographicLabels, relocatePage, type CityInfo } from '../data/relocate.ts'
import { count, dollars, NO_NEIGHBORHOOD, ordinal, percent } from './format.ts'
import Fingerprint from './Fingerprint.tsx'
import { histogram } from './distribution.ts'
import { Bars, RankMarks, Rings, ShareBar, Split } from './Graphics.tsx'
import { UNRANKED } from './classes.ts'
import { MEASURE_COLOURS, MEASURE_INKS } from './palette.ts'
import { cityBeside, memberOf, schoolLine, wholeWord } from './region.ts'
import CityAbout from './CityAbout.tsx'
import { crimeGap, crimeVisitors, DEFAULT_WEIGHTS, diversity, fingerprint, measureState, measureValue, MEASURES, ranksPending, schoolLevels, type MeasureId, type Ranked, type Weights } from './scoring.ts'
import { caveat, facts, isFurther, NEAR, REACH, SCORED, sharedLevels, statsOf, takeaway, warnings, WELL, type FurtherId, type SectionId, type Spread } from './takeaways.ts'
import type { Area, CityData, Level, School } from './types.ts'

const LEVEL_NAMES: Record<Level, string> = { elementary: 'Elementary', middle: 'Middle', high: 'High' }
// Largest share of residents first; a district list has no shares, so it goes by city rank and then name.
const inOrder = (schools: School[]) =>
  [...schools].sort((a, b) => (b.resident_share ?? 0) - (a.resident_share ?? 0) || (a.city_rank ?? Infinity) - (b.city_rank ?? Infinity) || a.name.localeCompare(b.name))

type Props = {
  data: CityData
  city: CityInfo
  area: Area
  /** The area's place in the ranking, or why it has none. */
  place: { rank: number; of: number; entry: Ranked } | { reason: string }
  onClose: () => void
  /** The priorities set, so that one turned off shows as left out. */
  weights?: Weights
  /** The filters with a row here; by default those named in `weights`. */
  shown?: MeasureId[]
  /** The colour of a score's class, in the set the viewer has chosen. */
  colourOf?: (score: number) => string
  /** The open sections, held by the page so that they stay open from one area to the next. */
  open?: ReadonlySet<SectionId>
  onToggle?: (id: SectionId) => void
}

const oneDecimal = (share: number) => `${(share * 100).toFixed(1)}%`

/** Offense counts as whole numbers: fractions come from splitting at edges, which "About these figures" explains. */
const offenses = (v: number) => (v > 0 && v < 0.5 ? 'under 1' : count(Math.round(v)))
const BINS = 24

/** Why a resident-weighted value is absent. */
function gap(data: CityData, layer: string, survey = false): string {
  const l = data.layers[layer]
  if (!l.available) return l.note ?? 'Not in this city file.'
  return survey ? 'No figure: the Census Bureau publishes none for this block group.' : 'No figure: too few residents to work it out.'
}

/** Where a layer's figures come from, and on what terms. */
function Source({ data, layer }: { data: CityData; layer: string }) {
  const l = data.layers[layer]
  if (!l?.available) return null
  return (
    <p>
      Source: {l.source}, {l.year}. {l.credit}. {l.terms}
    </p>
  )
}

function About({ children }: { children: ReactNode }) {
  return (
    <details className="rl-about">
      <summary>About these figures</summary>
      <div className="rl-note">{children}</div>
    </details>
  )
}

function Crime({ data, city, area }: Pick<Props, 'data' | 'city' | 'area'>) {
  const stats = statsOf(data)
  const whole = wholeWord(data)
  const found = data.report.block_group_crime
  const missing = crimeGap(data, area)
  const member = memberOf(data, area.neighborhood)
  const crime = area.crime
  // What is missing, in a line; the police department's reason is under "About these figures".
  const short = !missing
    ? null
    : member && !member.crime.available
      ? `No crime figure for ${member.name}.`
      : member && !crime && !member.crime.block_groups && member.crime.offenses !== null
        ? `City total only: ${count(member.crime.offenses)} offenses in ${member.crime.year}.`
        : crime
          ? 'No rate: too few residents. Counts only.'
          : 'No figure for this block group.'
  return (
    <>
      {crime && <p className="rl-caption">Violent and property offenses</p>}
      {crime && (
        <Split
          parts={[
            { label: 'Violent offenses', value: crime.violent, text: offenses(crime.violent) },
            { label: 'Property offenses', value: crime.property, text: offenses(crime.property) },
          ]}
        />
      )}
      {short && <p className="rl-gap">{short}</p>}
      <About>
        {missing && <p>{missing}</p>}
        <p>
          The rate is compared with the median of every block group with a rate. “Typical” is within {percent(NEAR.crime)} of it. The bars gather the highest 5% of rates into the last one.
        </p>
        {crimeVisitors(area, stats.crime) && (
          <p>Over 3 times the {whole} median: likely driven by visitors (shops, offices, nightlife), so residents’ own risk may be much lower.</p>
        )}
        {data.layers.crime.available && found && !data.members && (
          <p>
            Police publish locations only to the hundred block, often on a street that divides two areas. An offense within 15 m of an edge is split equally
            between the block groups that share it ({percent(found.split_share)} of those counted), which makes some counts fractions; they are shown as whole numbers, and the rate uses the exact figure. No location is given for{' '}
            {percent(found.violent_no_location_share)} of violent and {percent(found.property_no_location_share)} of property offenses, which are not mapped and are in no
            block group’s count.
          </p>
        )}
        {data.members && found && crime && (
          <p>
            Police locations are approximate, often on a street that divides two areas. An offense within 15 m of an edge is split equally between the block groups
            that share it ({percent(found.split_share)} of those counted across the area), which makes some counts fractions; they are shown as whole numbers, and the rate uses the exact figure.
          </p>
        )}
        {data.layers.crime.available && !data.members && (
          <p>
            {city.crimePeriod} {relocatePage.notComparable}
          </p>
        )}
        {member?.crime.available && (
          <p>
            {member.name}: calendar year {member.crime.year}, {member.crime.source}. {member.crime.counting} {member.crime.note}{' '}
            {member.crime.block_groups &&
              member.crime.no_location_share !== null &&
              `No location is given for ${oneDecimal(member.crime.no_location_share)} of its offenses, which are in no block group’s count.`}
          </p>
        )}
        {data.members && <p>{relocatePage.departments}</p>}
        <Source data={data} layer="crime" />
      </About>
    </>
  )
}

/** One school: a ranked, assigned one has its mark among the city's; a district list is boxed and says so. */
function SchoolRow({ data, city, level, school: s }: { data: CityData; city: CityInfo; level: Level; school: School }) {
  const pending = ranksPending(data)
  const inCity = s.city_rank !== null && s.city_count !== null
  // Every ranked school of this level, for a school that has no city rank of its own.
  const of = s.city_count ?? Math.max(0, ...data.areas.flatMap((a) => a.schools?.[level].map((x) => x.city_count ?? 0) ?? []))
  return (
    <li className={s.district_list ? 'rl-school is-listed' : 'rl-school'}>
      <h5>{s.name}</h5>
      <p className="rl-note">
        {s.district_list
          ? `District list: ${s.district}`
          : s.resident_share === null
            ? 'Share of residents not known'
            : `${percent(s.resident_share)} of residents assigned`}
      </p>
      {!pending && (
        <>
          {of > 0 && <RankMarks rank={s.city_rank} of={of} />}
          {inCity && s.state_top_percent !== null ? (
            <p>
              {ordinal(s.city_rank!)} of {s.city_count} in {city.name} · top {s.state_top_percent}% in {city.state}
            </p>
          ) : s.state_top_percent !== null ? (
            <p>
              top {s.state_top_percent}% in {city.state} · no city rank: no neighborhood has enough of its residents assigned here
            </p>
          ) : (
            <p className="rl-gap">Not ranked: {data.report.school_ranks?.[level].assigned_unranked[s.name] ?? 'no comparable result'}.</p>
          )}
        </>
      )}
    </li>
  )
}

function SchoolLevel({ data, city, level, schools }: { data: CityData; city: CityInfo; level: Level; schools: School[] }) {
  return (
    <div className="rl-level">
      <h4>{LEVEL_NAMES[level]}</h4>
      {schools.length === 0 ? (
        <p className="rl-gap">No assigned school in the data.</p>
      ) : (
        <ul className="rl-schools">
          {inOrder(schools).map((s) => (
            <SchoolRow key={`${s.district}:${s.name}`} data={data} city={city} level={level} school={s} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Schools({ data, city, area }: Pick<Props, 'data' | 'city' | 'area'>) {
  const results = data.layers.school_results
  const pending = ranksPending(data)
  const rows = area.schools ? Object.values(area.schools).flat() : []
  const onlyLists = rows.length > 0 && rows.every((s) => s.district_list)
  // Each district in the list, with its boundary year, from whichever member city names it.
  const named = new Set(rows.flatMap((s) => s.district ?? []))
  const all = data.members?.flatMap((m) => m.schools) ?? []
  const districts = [...named].flatMap((d) => all.find((s) => s.district === d) ?? [])
  const check = city.region?.addressCheck
  const shared = sharedLevels(area)
  return (
    <>
      {shared.map((x) => (
        <p key={x.level}>
          {x.district ? `The ${x.district} boundary data` : 'The boundary data'} lists {x.count} {x.level} schools for the same addresses here, so their shares of residents add to more than 100%.
        </p>
      ))}
      {!area.schools ? (
        <p className="rl-gap">{gap(data, 'attendance_areas')}</p>
      ) : (
        <>
          <p className="rl-caption">
            {onlyLists ? 'District schools (not an address assignment)' : 'Assigned schools'}
            {!pending && !onlyLists && ' · one mark per ranked school, better to the right'}
          </p>
          {!pending && <p className="rl-note">Ranks calculated by (re)Locate.</p>}
          {check && named.has(check.district) && (
            <p className="rl-note">
              <a href={check.url} target="_blank" rel="noreferrer">
                {check.label}
              </a>
            </p>
          )}
          {(Object.keys(LEVEL_NAMES) as Level[]).map((level) => (
            <SchoolLevel key={`${area.id}:${level}`} data={data} city={city} level={level} schools={area.schools![level]} />
          ))}
        </>
      )}
      <About>
        {pending ? <p>Ranks are not available yet. {city.region?.ranksPending}</p> : <p>{city.id === 'washington_dc' ? relocatePage.ratingRanks : relocatePage.schoolRanks}</p>}
        {!pending && <p>{relocatePage.schoolScoring}</p>}
        {!pending && data.members && <p>{relocatePage.listScoring}</p>}
        {!pending && (
          <p>
            The area’s figure is compared with the {wholeWord(data)} median of the same figure. “Typical” is within {NEAR.school} points of it, and “well” above or below is under half or over {WELL === 2 ? 'double' : `${WELL} times`} the median’s “top” share.
          </p>
        )}
        {districts.map((s) => (
          <p key={s.district}>{schoolLine(s)}</p>
        ))}
        {!results?.available && !pending && <p>{results?.note}</p>}
        {results?.available && (
          <p>
            Source of the results: {results.credit}, {results.year}. {results.terms}
          </p>
        )}
        <Source data={data} layer="attendance_areas" />
      </About>
    </>
  )
}

function Access({ data, layer, share, label, metres }: { data: CityData; layer: string; share: number | null; label: string; metres: 500 | 1000 }) {
  return share === null ? (
    <p className="rl-gap">
      {label}: {gap(data, layer)}
    </p>
  ) : (
    <div className="rl-access">
      <Rings metres={metres} share={share} />
      <p>
        <span className="rl-value">{percent(share)}</span> of residents are within {label}
      </p>
    </div>
  )
}

function Housing({ data, area }: Pick<Props, 'data' | 'area'>) {
  const stats = statsOf(data)
  const item = (label: string, value: number | null, spread: Spread | null, layer: string) =>
    value === null ? (
      <p className="rl-gap">
        {label}: {gap(data, layer, true)}
      </p>
    ) : (
      <p>
        {label} <span className="rl-value">{dollars(value)}</span>
        {spread && `, in ${data.members ? 'an area' : 'a city'} that runs from ${dollars(spread.min)} to ${dollars(spread.max)}`}.
      </p>
    )
  return (
    <>
      {item('Home value', area.home_value_usd, stats.homeValue, 'home_value')}
      {item('Monthly rent', area.median_rent_usd, stats.rent, 'rent')}
      <About>
        <p>
          American Community Survey estimates for this block group; margins of error are wide at this size. The bars run from the lowest to the highest block
          group, and the dashed line is the median. Higher is not better or worse. The percentile ranking counts a lower home value as the better one.
        </p>
        <Source data={data} layer="home_value" />
        <Source data={data} layer="rent" />
      </About>
    </>
  )
}

function People({ data, area }: Pick<Props, 'data' | 'area'>) {
  const div = diversity(area)
  return (
    <>
      {area.demographics ? (
        <ul className="rl-shares">
          {Object.entries(demographicLabels).map(([key, label]) => {
            const v = area.demographics![key] ?? null
            return <ShareBar key={key} label={label} share={v} text={v === null ? '—' : percent(v)} />
          })}
          {div !== null && <ShareBar label="Diversity" share={div} text={percent(div)} />}
        </ul>
      ) : (
        <p className="rl-gap">{gap(data, 'demographics', true)}</p>
      )}
      <About>
        <p>{relocatePage.blockGroups}</p>
        <p>Survey estimates for the whole block group. {relocatePage.diversity}</p>
        <Source data={data} layer="demographics" />
        <Source data={data} layer="population" />
      </About>
    </>
  )
}

/** The rows, in order. */
const ROWS: { id: Exclude<SectionId, 'people'>; title: string; ink: string }[] = [
  { id: 'crime', title: 'Crime', ink: MEASURE_INKS.crime },
  { id: 'schools', title: 'Schools', ink: MEASURE_INKS.schools },
  { id: 'reach', title: 'Parks and groceries', ink: MEASURE_INKS.parks },
  { id: 'food', title: 'Places to eat', ink: MEASURE_INKS.food },
  { id: 'housing', title: 'Home price', ink: MEASURE_INKS.price },
  { id: 'commute', title: 'Commute time', ink: MEASURE_INKS.commute },
  { id: 'everyday', title: 'Everyday places', ink: MEASURE_INKS.everyday },
  { id: 'walkability', title: 'Walkability', ink: MEASURE_INKS.walkability },
  { id: 'transit', title: 'Transit access', ink: MEASURE_INKS.transit },
  { id: 'tree_cover', title: 'Tree cover', ink: MEASURE_INKS.tree_cover },
  { id: 'hazards', title: 'Natural hazards', ink: MEASURE_INKS.hazards },
]

/** What an open row says of a further measure, and where it comes from. */
const FURTHER_ABOUT: Record<FurtherId, { layer: string; text: string }> = {
  commute: { layer: 'commute', text: 'The median time residents take to get to work, from survey answers for the block group. Shorter counts as better. Margins of error are wide at this size.' },
  everyday: { layer: 'everyday_places', text: 'Gyms, cafes, libraries, health care and child care within 800 m of the average resident, from OpenStreetMap. Cafes are counted here, not under places to eat.' },
  walkability: { layer: 'walkability', text: 'The EPA’s National Walkability Index, 1 to 20, from how streets connect, how close transit is and how homes and jobs mix.' },
  transit: { layer: 'transit', text: 'Transit stops within 800 m of the average resident. It counts stops, not how often anything runs.' },
  tree_cover: { layer: 'tree_cover', text: 'The share of the block group’s land under tree canopy, from 30 m satellite pixels. National data can read low in cities.' },
  hazards: { layer: 'hazards', text: 'FEMA’s expected annual loss rate from natural hazards, as a percentile of all US census tracts: lower is safer. Every block group in a tract has the same figure. It is not an assessment of one address.' },
}

function Further({ data, area, id }: Pick<Props, 'data' | 'area'> & { id: FurtherId }) {
  const { layer, text } = FURTHER_ABOUT[id]
  return (
    <>
      {measureValue(area, id) === null && <p className="rl-gap">{gap(data, layer, id === 'commute')}</p>}
      <About>
        <p>{text}</p>
        <Source data={data} layer={layer} />
      </About>
    </>
  )
}

/** A level's schools on the closed row: a bar for the state position, or, with no ranks, the names in full. */
function Levels({ data, area }: Pick<Props, 'data' | 'area'>) {
  if (!area.schools) return null
  const pending = ranksPending(data)
  const positions = schoolLevels(area)
  return (
    <span className={pending ? 'rl-levels is-named' : 'rl-levels'}>
      {(Object.keys(LEVEL_NAMES) as Level[]).map((level) => {
        const schools = area.schools![level]
        const listed = schools.length > 0 && schools.every((s) => s.district_list)
        const top = pending ? null : (positions.find((p) => p.level === level)?.value ?? null)
        return (
          <span key={level} className={pending ? 'rl-sb is-named' : 'rl-sb'}>
            <span>{LEVEL_NAMES[level]}</span>
            {pending ? (
              <span className="rl-names">
                {!schools.length
                  ? 'None listed'
                  : listed
                    ? `${schools.length} in the district list`
                    : inOrder(schools).map((s) => <span key={s.name}>{s.name}</span>)}
              </span>
            ) : (
              <>
                <i aria-hidden="true">{top !== null && <em style={{ width: `${100 - Math.round(top)}%` }} />}</i>
                <span>{!schools.length ? 'none' : top === null ? 'no rank' : `top ${Math.round(top)}%`}</span>
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}

/** What a closed row draws under its words. */
function Graphic({ data, area, id, parts }: { data: CityData; area: Area; id: SectionId; parts: MeasureId[] }) {
  const stats = statsOf(data)
  if (isFurther(id)) {
    const shape = histogram(data.areas.flatMap((a) => measureValue(a, id) ?? []), BINS)
    return shape && <Bars shape={shape} here={measureValue(area, id)} median={stats.further[id]} colour={MEASURE_COLOURS[id]} />
  }
  switch (id) {
    case 'crime': {
      const rate = area.crime?.per_1000_residents ?? null
      if (rate === null) return null
      // One bar fewer than 24, for the one the long tail is gathered into.
      const shape = histogram(data.areas.flatMap((a) => a.crime?.per_1000_residents ?? []), BINS - 1, 0.95)!
      return <Bars shape={shape} here={rate} median={stats.crime} colour={MEASURE_COLOURS.crime} />
    }
    case 'schools':
      return <Levels data={data} area={area} />
    case 'reach':
      return (
        <span className="rl-two">
          {[
            { id: 'parks' as const, share: area.park_access_share, label: 'near a park' },
            { id: 'groceries' as const, share: area.grocery_access_share, label: 'near a grocery' },
          ].filter((x) => parts.includes(x.id)).map((x) => (
            <span key={x.label}>
              <strong>{x.share === null ? '–' : percent(x.share)}</strong> {x.label}
            </span>
          ))}
        </span>
      )
    case 'food': {
      if (area.food_nearby === null) return null
      const most = Math.max(area.food_nearby, stats.food ?? 0)
      const line = (label: string, v: number, kind: string) => (
        <span className={`rl-vs ${kind}`}>
          <span>{label}</span>
          <i aria-hidden="true">
            <em style={{ width: `${most > 0 ? (100 * v) / most : 0}%` }} />
          </i>
          <span>{Math.round(v)}</span>
        </span>
      )
      return (
        <>
          {line('Here', area.food_nearby, 'is-here')}
          {stats.food !== null && line('Typical', stats.food, 'is-typical')}
        </>
      )
    }
    case 'housing': {
      const shape = histogram(data.areas.flatMap((a) => a.home_value_usd ?? []), BINS)
      return shape && <Bars shape={shape} here={area.home_value_usd} median={stats.homeValue?.median ?? null} colour={MEASURE_COLOURS.price} />
    }
    case 'people':
      return null
  }
}

/** Residents' groups as one bar in neutral greys, darkest for the largest: shown, never scored. */
function Stack({ area }: { area: Area }) {
  const shares = Object.keys(demographicLabels).map((key) => area.demographics?.[key] ?? 0)
  const bySize = [...shares].sort((a, b) => b - a)
  const greys = ['#7b8291', '#a9aeb9', '#c9ccd3', '#dcdee3']
  return (
    <span className="rl-stack" aria-hidden="true">
      {shares.map((s, i) => (s >= 0.005 ? <i key={i} style={{ flex: s * 100, background: greys[Math.min(greys.length - 1, bySize.indexOf(s))] }} /> : null))}
    </span>
  )
}

/** "near 8th Ave NW & NW 80th St" → "8th Ave NW and NW 80th St", as the header gives it. */
const streets = (name: string) => (name.includes(' & ') ? name.replace(/^near /, '').replace(' & ', ' and ') : name)

export default function Profile({ data, city, area, place, onClose, weights = DEFAULT_WEIGHTS, shown: given, colourOf, open, onToggle }: Props) {
  const [own, setOwn] = useState<ReadonlySet<SectionId>>(new Set())
  const opened = open ?? own
  const shown = given ?? MEASURES.filter((m) => m.id in weights).map((m) => m.id)
  const toggle =
    onToggle ??
    ((id: SectionId) => setOwn((all) => new Set(all.has(id) ? [...all].filter((x) => x !== id) : [...all, id])))
  const stats = statsOf(data)
  const beside = cityBeside(data, area.neighborhood)
  const missing = 'entry' in place ? place.entry.missing : []
  const petals = fingerprint(data, [area], weights, shown)
  /** A row's filters that are shown. */
  const partsOf = (id: SectionId) => SCORED[id].filter((m) => shown.includes(m))
  const unavailable = !data.layers.crime.available && data.layers.attendance_areas?.available === false

  const body = (id: SectionId) => {
    if (isFurther(id)) return <Further data={data} area={area} id={id} />
    switch (id) {
      case 'crime':
        return <Crime data={data} city={city} area={area} />
      case 'schools':
        return <Schools data={data} city={city} area={area} />
      case 'reach': {
        const beats = petals.filter((p) => (p.id === 'parks' || p.id === 'groceries') && p.state === 'value')
        return (
          <>
            {beats.length === 2 && (
              <p>
                Parks beats {Math.round(beats[0].good! * 100)}% of block groups and groceries {Math.round(beats[1].good! * 100)}%.
              </p>
            )}
            {partsOf('reach').includes('parks') && (
              <div style={{ '--measure': MEASURE_COLOURS.parks } as CSSProperties}>
                <Access data={data} layer="parks" share={area.park_access_share} metres={500} label="500 m of a park" />
              </div>
            )}
            {partsOf('reach').includes('groceries') && (
              <div style={{ '--measure': MEASURE_COLOURS.groceries } as CSSProperties}>
                <Access data={data} layer="groceries" share={area.grocery_access_share} metres={1000} label="1 km of a grocery" />
              </div>
            )}
            <About>
              <p>
                The share of the block group’s residents within 500 m of a park, and within 1 km of a grocery. “Within reach” means at least {percent(REACH)} of
                them{stats.parks === null || stats.grocery === null ? '' : `; the ${wholeWord(data)} medians are ${percent(stats.parks)} for parks and ${percent(stats.grocery)} for groceries`}.
              </p>
              <Source data={data} layer="parks" />
              <Source data={data} layer="groceries" />
            </About>
          </>
        )
      }
      case 'food':
        return (
          <>
            {area.food_nearby === null ? (
              <p className="rl-gap">Places to eat or drink: {gap(data, 'food_and_drink')}</p>
            ) : (
              <p>
                <span className="rl-value">{Math.round(area.food_nearby * 10) / 10}</span> places to eat or drink within 800 m of the average resident.
              </p>
            )}
            <About>
              <p>Restaurants and bars from OpenStreetMap. Cafes are counted with everyday places.</p>
              <Source data={data} layer="food_and_drink" />
            </About>
          </>
        )
      case 'housing':
        return <Housing data={data} area={area} />
      case 'people':
        return <People data={data} area={area} />
    }
  }

  const row = (id: SectionId, className: string, style: CSSProperties | undefined, summary: ReactNode) => {
    const quiet = facts(data, city, area, id)
    return (
      <details key={id} className={className} style={style} open={opened.has(id)}>
        {/* The page keeps which rows are open, so the click is taken here rather than left to the element. */}
        <summary
          onClick={(e) => {
            e.preventDefault()
            toggle(id)
          }}
        >
          {summary}
        </summary>
        <div className="rl-more-of">
          {quiet.length > 0 && <p>{quiet.join('. ')}.</p>}
          {body(id)}
        </div>
      </details>
    )
  }

  return (
    <article className="rl-profile">
      <div className="rl-hd">
        <header>
          <Fingerprint petals={petals} score={'entry' in place ? place.entry.score : null} colour={'entry' in place && colourOf ? colourOf(place.entry.score) : UNRANKED} />
          <div>
            <h2>{area.neighborhood ?? NO_NEIGHBORHOOD}</h2>
            <p>
              {area.name && (
                <>
                  {streets(area.name)}
                  <br />
                </>
              )}
              {beside && (
                <>
                  In the City of {beside}
                  <br />
                </>
              )}
              {'rank' in place ? `${place.rank === 1 ? 'Best' : `${ordinal(place.rank)} best`} block group in the ${wholeWord(data)}` : `Not ranked (${place.reason})`}
            </p>
          </div>
        </header>
        <div className="rl-ph" aria-hidden="true">
          Percentile
          <br />
          ranking*
        </div>
        <button type="button" className="rl-close" onClick={onClose}>
          Close
        </button>
      </div>

      {ROWS.map(({ id, title, ink }) => {
        const parts = partsOf(id)
        // Without ranks the school names are still worth reading.
        const named = id === 'schools' && ranksPending(data)
        if (!parts.length && !named) return null
        const petal = parts.length === 1 ? petals.find((p) => p.id === parts[0]) : undefined
        const flags = warnings(data, city, area, id, missing)
        const flat = parts.filter((m) => measureState(data, m) === 'flat')
        if (flat.length) flags.push(`${flat.length < parts.length ? `${flat[0]} ` : ''}about the same everywhere here, not scored`)
        // With ranks not in, the row already says so.
        else if (petal?.state === 'off' && !named) flags.push('left out of your score')
        return row(
          id,
          `rl-row rl-row-${id}`,
          { '--c': ink } as CSSProperties,
          <>
            <span className="rl-top">
              <span className="rl-nm">{id === 'reach' && parts.length === 1 ? (parts[0] === 'parks' ? 'Parks' : 'Groceries') : title}</span>
              <span className="rl-vd">{takeaway(data, area, id, parts)}</span>
              {flags.length > 0 && <span className="rl-vd rl-caveat">{caveat(flags)}</span>}
              {petal && id !== 'reach' && (
                <b>
                  <span className="rl-sr">{petal.state === 'value' ? 'Percentile ranking ' : 'No percentile ranking: '}</span>
                  {petal.state === 'value' ? Math.round(petal.good! * 100) : <span aria-hidden="true">–</span>}
                  {petal.state !== 'value' && <span className="rl-sr">{petal.state === 'off' ? 'left out' : 'no data'}</span>}
                </b>
              )}
            </span>
            {/* A measure about the same everywhere has no spread worth drawing. */}
            {!(isFurther(id) && flat.length) && <Graphic data={data} area={area} id={id} parts={parts} />}
          </>,
        )
      })}
      {row(
        'people',
        'rl-ppl',
        undefined,
        <>
          <Stack area={area} />
          {takeaway(data, area, 'people')}
        </>,
      )}
      {unavailable && <p className="rl-gap">Local crime figures and school assignments are not available for {city.name}.</p>}
      {data.city_facts && (
        <details className="rl-city-facts">
          <summary>About {city.name}</summary>
          <div className="rl-more-of">
            <CityAbout data={data} />
          </div>
        </details>
      )}
      <p className="rl-fn">*As compared to all valid areas within this search</p>
    </article>
  )
}
