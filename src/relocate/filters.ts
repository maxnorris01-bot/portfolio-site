// Which filters are on, and with what weight. The city file sets the defaults; only what the visitor changes is remembered, so it
// carries over to the next city while everything else follows that city's defaults.
import { measureState, MEASURES, type MeasureId, type Weights } from './scoring.ts'
import type { CityData } from './types.ts'

export type Choices = { on: Partial<Record<MeasureId, boolean>>; weight: Partial<Record<MeasureId, number>> }
export const NO_CHOICES: Choices = { on: {}, weight: {} }

const stated = (data: CityData, id: MeasureId) => {
  const found = data.measures?.find((m) => m.id === id)
  const own = MEASURES.find((m) => m.id === id)!
  return { on: found?.default_on ?? own.on, weight: found?.default_weight ?? own.weight }
}

export const isOn = (data: CityData, choices: Choices, id: MeasureId): boolean => measureState(data, id) === 'ok' && (choices.on[id] ?? stated(data, id).on)

export const onMeasures = (data: CityData, choices: Choices): MeasureId[] => MEASURES.filter((m) => isOn(data, choices, m.id)).map((m) => m.id)

export const weightOf = (data: CityData, choices: Choices, id: MeasureId): number => choices.weight[id] ?? stated(data, id).weight

/** What the score is worked out with: the filters that are on. */
export const weightsFor = (data: CityData, choices: Choices): Weights => Object.fromEntries(onMeasures(data, choices).map((id) => [id, weightOf(data, choices, id)]))

/**
 * What a block group's profile has a row for: the filters that are on, and those about the same everywhere (not scored, but still
 * a figure to read) unless the visitor turned them off.
 */
export const panelMeasures = (data: CityData, choices: Choices): MeasureId[] =>
  MEASURES.filter((m) => isOn(data, choices, m.id) || (measureState(data, m.id) === 'flat' && choices.on[m.id] !== false)).map((m) => m.id)
