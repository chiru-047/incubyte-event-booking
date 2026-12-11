import type { AuthedRequest } from '../auth/context'

export type Category = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'

export const CATEGORIES: Array<{ value: Category; label: string }> = [
  { value: 'CONCERT', label: 'Concert' },
  { value: 'CONFERENCE', label: 'Conference' },
  { value: 'SPORTS', label: 'Sports' },
  { value: 'THEATRE', label: 'Theatre' },
]

export interface EventItem {
  id: string
  eventCode: string
  title: string
  description: string
  category: Category
  venue: string
  startsAt: string
  totalSeats: number
  availableSeats: number
  ticketPriceCents: number
}

export interface Booking {
  id: string
  eventId: string
  quantity: number
  unitPriceCents: number
  totalPriceCents: number
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: string
}

// Query parameters accepted by GET /api/events/search.
export interface EventSearchFilters {
  title?: string
  venue?: string
  category?: Category
  from?: string
  to?: string
  minPriceCents?: number
  maxPriceCents?: number
}

export function toQueryString(filters: EventSearchFilters): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function searchEvents(
  request: AuthedRequest,
  filters: EventSearchFilters,
): Promise<{ events: EventItem[] }> {
  return request(`/api/events/search${toQueryString(filters)}`)
}

export function bookEvent(
  request: AuthedRequest,
  eventId: string,
  tickets: number,
): Promise<{ booking: Booking }> {
  return request(`/api/events/${encodeURIComponent(eventId)}/book`, {
    method: 'POST',
    body: { tickets },
  })
}
