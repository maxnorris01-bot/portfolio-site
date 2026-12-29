// The priorities: a box that folds away, with the filters to choose from and a slider for each that is on.
import { useState, type ReactNode } from 'react'
import { NO_CHOICES, onMeasures, weightOf, type Choices } from './filters.ts'
import { Icon } from './Graphics.tsx'
import { MAX_WEIGHT, measureState, MEASURES, type MeasureState } from './scoring.ts'
import type { CityData } from './types.ts'

const WHY: Record<MeasureState, string> = { ok: '', unavailable: 'Not available here', flat: 'About the same everywhere here' }

type Props = {
  data: CityData
  choices: Choices
  onChange: (choices: Choices) => void
  open: boolean
  onToggle: () => void
  /** Whether the list of filters is showing to begin with. */
  picking?: boolean
  /** What stays on screen under the sliders, open or not. */
  children?: ReactNode
}

export default function Priorities({ data, choices, onChange, open, onToggle, picking = false, children }: Props) {
  const [picker, setPicker] = useState(picking)
  const on = onMeasures(data, choices)
  return (
    <section className="rl-priorities rl-card">
      <div className="rl-priorities-head">
        <h2 className="rl-heading">
          <button type="button" aria-expanded={open} aria-controls="rl-sliders" onClick={onToggle}>
            What matters to you
            <Icon name="chevron" />
          </button>
        </h2>
        {open && (
          <button type="button" className="rl-link rl-reset-link" aria-label="Reset priorities" onClick={() => onChange(NO_CHOICES)}>
            Reset
          </button>
        )}
      </div>
      <div id="rl-sliders" className="rl-sliders" hidden={!open}>
        <button type="button" className="rl-pick" aria-expanded={picker} aria-controls="rl-picker" onClick={() => setPicker(!picker)}>
          <span>Choose filters ({on.length} on)</span>
          <Icon name="chevron" />
        </button>
        <fieldset id="rl-picker" className="rl-picker" hidden={!picker}>
          <legend className="rl-sr">Filters</legend>
          {MEASURES.map((m) => {
            const state = measureState(data, m.id)
            return (
              <label key={m.id} className={state === 'ok' ? undefined : 'is-off'}>
                <input type="checkbox" checked={on.includes(m.id)} disabled={state !== 'ok'} onChange={(e) => onChange({ ...choices, on: { ...choices.on, [m.id]: e.target.checked } })} />
                <span>{m.label}</span>
                {state !== 'ok' && <small>{WHY[state]}</small>}
              </label>
            )
          })}
        </fieldset>
        {MEASURES.filter((m) => on.includes(m.id)).map((m) => {
          const weight = weightOf(data, choices, m.id)
          return (
            <label key={m.id} className="rl-slider">
              <span>{m.label}</span>
              <input type="range" min={0} max={MAX_WEIGHT} step={1} value={weight} onChange={(e) => onChange({ ...choices, weight: { ...choices.weight, [m.id]: Number(e.target.value) } })} />
              <output>{weight || 'off'}</output>
            </label>
          )
        })}
        {on.length === 0 && <p className="rl-gap">Turn on at least one filter to rank the block groups.</p>}
      </div>
      {children}
    </section>
  )
}
