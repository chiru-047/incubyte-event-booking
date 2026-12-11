import type { Category, EventChanges, EventItem, EventPayload } from '../api/events'

// Text exactly as typed in the admin event form.
export interface EventFormValues {
  eventCode: string
  title: string
  description: string
  category: Category
  venue: string
  startsAt: string // YYYY-MM-DDTHH:mm from <input type="datetime-local">
  totalSeats: string
  price: string // in rupees, e.g. "49.99"
}

export type EventFormErrors = Partial<Record<keyof EventFormValues, string>>

export const EMPTY_EVENT_FORM: EventFormValues = {
  eventCode: '',
  title: '',
  description: '',
  category: 'CONCERT',
  venue: '',
  startsAt: '',
  totalSeats: '',
  price: '',
}

const pad = (n: number) => String(n).padStart(2, '0')

// ISO instant -> the local-time value a datetime-local input expects.
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// "49.99" -> 4999. Null if it is not a non-negative amount with at most two decimals.
export function parsePriceToCents(value: string): number | null {
  const text = value.trim()
  return /^\d+(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : null
}

export function formFromEvent(event: EventItem): EventFormValues {
  return {
    eventCode: event.eventCode,
    title: event.title,
    description: event.description,
    category: event.category,
    venue: event.venue,
    startsAt: toLocalInputValue(event.startsAt),
    totalSeats: String(event.totalSeats),
    price: String(event.ticketPriceCents / 100),
  }
}

export function validateEventForm(
  values: EventFormValues,
  mode: 'create' | 'edit',
): EventFormErrors {
  const errors: EventFormErrors = {}
  if (!values.eventCode.trim()) errors.eventCode = 'Event code is required'
  if (!values.title.trim()) errors.title = 'Title is required'
  if (!values.description.trim()) errors.description = 'Description is required'
  if (!values.venue.trim()) errors.venue = 'Venue is required'
  if (!values.startsAt || Number.isNaN(new Date(values.startsAt).getTime())) {
    errors.startsAt = 'Choose a start date and time'
  }
  if (parsePriceToCents(values.price) === null) errors.price = 'Enter a valid price, e.g. 25 or 25.50'
  // Seats are fixed when editing; use "Add seats" to change them.
  if (mode === 'create') {
    const seats = values.totalSeats.trim()
    if (!/^\d+$/.test(seats) || Number(seats) < 1) {
      errors.totalSeats = 'Enter a whole number of at least 1 seat'
    }
  }
  return errors
}

// Assumes validateEventForm passed.
export function toCreatePayload(values: EventFormValues): EventPayload {
  return {
    eventCode: values.eventCode.trim(),
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    venue: values.venue.trim(),
    startsAt: new Date(values.startsAt).toISOString(),
    totalSeats: Number(values.totalSeats),
    ticketPriceCents: parsePriceToCents(values.price)!,
  }
}

// Only the fields that differ from the starting values, so an untouched
// start time is never rewritten (the form only holds minutes).
export function toUpdatePayload(values: EventFormValues, initial: EventFormValues): EventChanges {
  const changes: EventChanges = {}
  const next = toCreatePayload({ ...values, totalSeats: initial.totalSeats })
  const was = toCreatePayload(initial)

  if (values.eventCode.trim() !== initial.eventCode.trim()) changes.eventCode = next.eventCode
  if (values.title.trim() !== initial.title.trim()) changes.title = next.title
  if (values.description.trim() !== initial.description.trim()) changes.description = next.description
  if (values.category !== initial.category) changes.category = next.category
  if (values.venue.trim() !== initial.venue.trim()) changes.venue = next.venue
  if (values.startsAt !== initial.startsAt) changes.startsAt = next.startsAt
  if (next.ticketPriceCents !== was.ticketPriceCents) changes.ticketPriceCents = next.ticketPriceCents
  return changes
}
