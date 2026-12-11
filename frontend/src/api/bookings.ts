import type { AuthedRequest } from '../auth/context'
import type { Category } from './events'

// A booking as GET /api/bookings/me returns it, with a summary of its event.
export interface MyBooking {
  id: string
  eventId: string
  quantity: number
  unitPriceCents: number
  totalPriceCents: number
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: string
  event: {
    id: string
    eventCode: string
    title: string
    venue: string
    category: Category
    startsAt: string
  }
}

export function fetchMyBookings(request: AuthedRequest): Promise<{ bookings: MyBooking[] }> {
  return request('/api/bookings/me')
}

export function cancelBooking(request: AuthedRequest, id: string): Promise<unknown> {
  return request(`/api/bookings/${encodeURIComponent(id)}/cancel`, { method: 'POST' })
}
