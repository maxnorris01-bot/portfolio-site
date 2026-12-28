// What is said of the city as a whole: shown, never scored.
import { FACT_TITLES } from './cities.ts'
import { count, percent } from './format.ts'
import type { CityData, CityFacts, Fact } from './types.ts'

type Values = Record<string, number | string | null>
const n = (v: Values, key: string) => (typeof v[key] === 'number' ? (v[key] as number) : null)
const share = (v: Values, key: string) => (n(v, key) === null ? '–' : percent(n(v, key)!))

const SAY: Record<keyof CityFacts, (v: Values) => string> = {
  crime_rate: (v) => `${count(Math.round(n(v, 'violent_per_100000')!))} violent and ${count(Math.round(n(v, 'property_per_100000')!))} property offenses per 100,000 people.`,
  climate: (v) =>
    `July highs average ${Math.round(n(v, 'july_average_high_f')!)}°F and January lows ${Math.round(n(v, 'january_average_low_f')!)}°F. ${n(v, 'annual_precipitation_in')} in of rain and snow a year${n(v, 'annual_snowfall_in') === null ? '' : `, with ${n(v, 'annual_snowfall_in')} in of snowfall`}. Measured at ${v.station}, ${n(v, 'distance_km')} km from the middle of the city.`,
  air_quality: (v) =>
    `${v.county} County: ${n(v, 'good_days')} good, ${n(v, 'moderate_days')} moderate and ${n(v, 'unhealthy_for_sensitive_groups_days')! + n(v, 'unhealthy_or_worse_days')!} unhealthy days of ${n(v, 'days_measured')} measured (for sensitive groups or worse).`,
  homes: (v) =>
    `Typically built in ${n(v, 'median_year_built') ?? 'an unstated year'}. ${share(v, 'detached_house_share')} detached houses, ${share(v, 'attached_house_share')} attached, ${share(v, 'two_to_four_unit_share')} in buildings of 2 to 4 homes, ${share(v, 'five_or_more_unit_share')} of 5 or more. ${share(v, 'owner_occupied_share')} are lived in by their owners.`,
}

function One({ id, fact }: { id: keyof CityFacts; fact: Fact }) {
  const byPlace = fact.values?.by_place as Record<string, Values> | undefined
  return (
    <div className="rl-fact">
      <h4>{FACT_TITLES[id]}</h4>
      {!fact.available || !fact.values ? (
        <p className="rl-gap">{fact.note}</p>
      ) : (
        <>
          {byPlace ? (
            <ul>
              {Object.entries(byPlace).map(([place, v]) => (
                <li key={place}>
                  <b>{place}.</b> {SAY[id](v)}
                </li>
              ))}
            </ul>
          ) : (
            <p>{SAY[id](fact.values as Values)}</p>
          )}
          {fact.note && <p>{fact.note}</p>}
          <p>
            {fact.credit}, {fact.year}.
          </p>
        </>
      )}
    </div>
  )
}

export default function CityAbout({ data }: { data: CityData }) {
  const facts = data.city_facts
  if (!facts) return null
  return (
    <>
      <p>For the whole city or county. None of it is in the score.</p>
      {(Object.keys(FACT_TITLES) as (keyof CityFacts)[]).map((id) => (
        <One key={id} id={id} fact={facts[id]} />
      ))}
    </>
  )
}
