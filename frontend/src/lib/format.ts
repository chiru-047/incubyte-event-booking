import { CATEGORIES, type Category } from '../api/events'

// Prices are stored in the smallest unit (paise); change these two
// constants to display a different currency.
const LOCALE = 'en-IN'
const CURRENCY = 'INR'
export const CURRENCY_SYMBOL = '₹'

const priceFormatter = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY })

export function formatPrice(cents: number): string {
  return priceFormatter.format(cents / 100)
}

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export function formatDateTime(iso: string): string {
  return dateFormatter.format(new Date(iso))
}

export function seatsLeftLabel(seats: number): string {
  if (seats <= 0) return 'Sold out'
  return seats === 1 ? '1 seat left' : `${seats} seats left`
}

export function ticketsLabel(count: number): string {
  return count === 1 ? '1 ticket' : `${count} tickets`
}

export function categoryLabel(category: Category): string {
  return CATEGORIES.find((c) => c.value === category)?.label ?? category
}
