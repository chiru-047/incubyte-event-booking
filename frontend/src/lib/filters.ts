import type { Category, EventSearchFilters } from '../api/events'

export interface FilterValues {
  title: string
  venue: string
  category: Category | ''
  from: string // YYYY-MM-DD from <input type="date">
  to: string
  minPrice: string // in rupees, as typed
  maxPrice: string
}

export const EMPTY_FILTER_VALUES: FilterValues = {
  title: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
}

export type FilterErrors = Partial<Record<'minPrice' | 'maxPrice' | 'to', string>>

function parsePrice(value: string): number | undefined | null {
  if (value.trim() === '') return undefined
  const amount = Number(value)
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null
}

// Turns the form values into API filters, or returns the errors to show.
// Dates cover whole local days: "from" at 00:00, "to" at 23:59:59.999.
export function toSearchFilters(
  values: FilterValues,
): { filters: EventSearchFilters; errors?: undefined } | { filters?: undefined; errors: FilterErrors } {
  const errors: FilterErrors = {}
  const minPriceCents = parsePrice(values.minPrice)
  const maxPriceCents = parsePrice(values.maxPrice)

  if (minPriceCents === null) errors.minPrice = 'Enter a valid price'
  if (maxPriceCents === null) errors.maxPrice = 'Enter a valid price'
  if (
    minPriceCents != null &&
    maxPriceCents != null &&
    minPriceCents > maxPriceCents
  ) {
    errors.minPrice = 'Min price cannot be more than max price'
  }
  if (values.from && values.to && values.from > values.to) {
    errors.to = 'From date cannot be after to date'
  }
  if (Object.keys(errors).length > 0) return { errors }

  return {
    filters: {
      title: values.title.trim() || undefined,
      venue: values.venue.trim() || undefined,
      category: values.category || undefined,
      from: values.from ? new Date(`${values.from}T00:00:00`).toISOString() : undefined,
      to: values.to ? new Date(`${values.to}T23:59:59.999`).toISOString() : undefined,
      minPriceCents: minPriceCents ?? undefined,
      maxPriceCents: maxPriceCents ?? undefined,
    },
  }
}
