import type { MyBooking } from '../api/bookings'

export function eventStarted(booking: MyBooking, now = Date.now()): boolean {
  return new Date(booking.event.startsAt).getTime() <= now
}

// A booking can be cancelled only while it is confirmed and its event has
// not started (the backend enforces the same rules).
export function canCancel(booking: MyBooking, now = Date.now()): boolean {
  return booking.status === 'CONFIRMED' && !eventStarted(booking, now)
}
