import { daysFromNow, type TestEvent } from './events'

export interface TestBooking {
  id: string
  eventId: string
  quantity: number
  unitPriceCents: number
  totalPriceCents: number
  status: 'CONFIRMED' | 'CANCELLED'
  createdAt: string
  event: Pick<TestEvent, 'id' | 'eventCode' | 'title' | 'venue' | 'category' | 'startsAt'>
}

let counter = 0

// A booking as GET /api/bookings/me returns it (with an event summary).
export function makeBooking(
  overrides: Partial<Omit<TestBooking, 'event'>> & { event?: Partial<TestBooking['event']> } = {},
): TestBooking {
  counter += 1
  const { event, ...rest } = overrides
  const eventId = event?.id ?? `booked-event-${counter}`
  const quantity = overrides.quantity ?? 2
  return {
    id: `booking-${counter}`,
    eventId,
    quantity,
    unitPriceCents: 2500,
    totalPriceCents: 2500 * quantity,
    status: 'CONFIRMED',
    createdAt: daysFromNow(-1),
    ...rest,
    event: {
      id: eventId,
      eventCode: `EVT-B${counter}`,
      title: `Booked Event ${counter}`,
      venue: 'Main Hall',
      category: 'CONCERT',
      startsAt: daysFromNow(7),
      ...event,
    },
  }
}
