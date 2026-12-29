// The city: a search box over the list of them. Typing narrows the list; arrows and Enter, or a click, choose.
import { useEffect, useId, useState } from 'react'
import type { CityId, CityInfo } from '../data/relocate.ts'
import { findCities } from './cities.ts'

export default function CityPicker({ cities, value, onChange }: { cities: CityInfo[]; value: CityId; onChange: (id: CityId) => void }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const list = useId()
  const found = findCities(cities, query)
  const current = cities.find((c) => c.id === value)!
  const atId = open && found[at] ? `${list}-${found[at].id}` : undefined
  // The list scrolls when it is taller than the window: the city the arrows are on stays in sight.
  useEffect(() => {
    if (atId) document.getElementById(atId)?.scrollIntoView({ block: 'nearest' })
  }, [atId])
  const close = () => {
    setOpen(false)
    setQuery('')
  }
  const show = () => {
    setOpen(true)
    setAt(Math.max(0, cities.findIndex((c) => c.id === value)))
  }
  const choose = (id: CityId) => {
    close()
    if (id !== value) onChange(id)
  }
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return close()
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter') return
    e.preventDefault()
    if (!open) return show()
    if (e.key === 'Enter') {
      if (found[at]) choose(found[at].id)
    } else if (found.length) setAt((at + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length)
  }
  return (
    <div className="rl-picker-city">
      <input
        role="combobox"
        aria-label="City"
        aria-expanded={open}
        aria-controls={list}
        aria-autocomplete="list"
        aria-activedescendant={atId}
        autoComplete="off"
        spellCheck={false}
        value={open ? query : current.label}
        placeholder={open ? 'Search cities' : undefined}
        onFocus={show}
        onClick={show}
        onBlur={close}
        onKeyDown={keys}
        onChange={(e) => {
          setQuery(e.target.value)
          setAt(0)
          setOpen(true)
        }}
      />
      {/* A press in the list, or on its scrollbar, is kept from taking the focus, which would close it before the click lands. */}
      <ul id={list} role="listbox" aria-label="Cities" hidden={!open} onMouseDown={(e) => e.preventDefault()}>
        {found.map((c, i) => (
          <li
            key={c.id}
            id={`${list}-${c.id}`}
            role="option"
            aria-selected={c.id === value}
            className={i === at ? 'is-at' : undefined}
            onClick={(e) => {
              choose(c.id)
              ;(e.currentTarget.closest('.rl-picker-city')?.querySelector('input') as HTMLInputElement).blur()
            }}
          >
            {c.label}
          </li>
        ))}
        {!found.length && <li className="rl-gap">No city by that name.</li>}
      </ul>
    </div>
  )
}
