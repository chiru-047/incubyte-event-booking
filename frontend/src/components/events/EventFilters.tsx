import { useState, type FormEvent, type ReactNode } from 'react'
import { CATEGORIES, type EventSearchFilters } from '../../api/events'
import {
  EMPTY_FILTER_VALUES,
  toSearchFilters,
  type FilterErrors,
  type FilterValues,
} from '../../lib/filters'
import { CURRENCY_SYMBOL } from '../../lib/format'
import { Button } from '../ui/Button'

const inputClass =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 aria-invalid:border-rose-400'

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-600">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </div>
  )
}

interface EventFiltersProps {
  onSearch: (filters: EventSearchFilters) => void
  busy?: boolean
}

export function EventFilters({ onSearch, busy = false }: EventFiltersProps) {
  const [values, setValues] = useState<FilterValues>(EMPTY_FILTER_VALUES)
  const [errors, setErrors] = useState<FilterErrors>({})

  const set = (field: keyof FilterValues) => (value: string) =>
    setValues((current) => ({ ...current, [field]: value }))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = toSearchFilters(values)
    setErrors(result.errors ?? {})
    if (result.filters) onSearch(result.filters)
  }

  function handleClear() {
    setValues(EMPTY_FILTER_VALUES)
    setErrors({})
    onSearch({})
  }

  const invalid = (field: keyof FilterErrors) =>
    errors[field] ? { 'aria-invalid': true, 'aria-describedby': `filter-${field}-error` } : {}

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label="Search events"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="filter-title" label="Event name">
          <input
            id="filter-title"
            type="search"
            placeholder="e.g. Rock Night"
            className={inputClass}
            value={values.title}
            onChange={(e) => set('title')(e.target.value)}
          />
        </Field>
        <Field id="filter-venue" label="Venue">
          <input
            id="filter-venue"
            type="search"
            placeholder="e.g. City Arena"
            className={inputClass}
            value={values.venue}
            onChange={(e) => set('venue')(e.target.value)}
          />
        </Field>
        <Field id="filter-category" label="Category">
          <select
            id="filter-category"
            className={inputClass}
            value={values.category}
            onChange={(e) => set('category')(e.target.value)}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="filter-minPrice" label={`Min price (${CURRENCY_SYMBOL})`} error={errors.minPrice}>
            <input
              id="filter-minPrice"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              className={inputClass}
              value={values.minPrice}
              onChange={(e) => set('minPrice')(e.target.value)}
              {...invalid('minPrice')}
            />
          </Field>
          <Field id="filter-maxPrice" label={`Max price (${CURRENCY_SYMBOL})`} error={errors.maxPrice}>
            <input
              id="filter-maxPrice"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              className={inputClass}
              value={values.maxPrice}
              onChange={(e) => set('maxPrice')(e.target.value)}
              {...invalid('maxPrice')}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:col-span-2">
          <Field id="filter-from" label="From date">
            <input
              id="filter-from"
              type="date"
              className={inputClass}
              value={values.from}
              onChange={(e) => set('from')(e.target.value)}
            />
          </Field>
          <Field id="filter-to" label="To date" error={errors.to}>
            <input
              id="filter-to"
              type="date"
              className={inputClass}
              value={values.to}
              onChange={(e) => set('to')(e.target.value)}
              {...invalid('to')}
            />
          </Field>
        </div>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2 lg:justify-end">
          <Button type="button" variant="secondary" onClick={handleClear} className="flex-1 lg:flex-none">
            Clear filters
          </Button>
          <Button type="submit" disabled={busy} className="flex-1 lg:flex-none">
            Search
          </Button>
        </div>
      </div>
    </form>
  )
}
