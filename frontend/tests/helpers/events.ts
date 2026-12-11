const DAY_MS = 24 * 60 * 60 * 1000

let counter = 0

export interface TestEvent {
  id: string
  eventCode: string
  title: string
  description: string
  category: 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE'
  venue: string
  startsAt: string
  totalSeats: number
  availableSeats: number
  ticketPriceCents: number
}

export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString()

// An event as the API returns it.
export function makeEvent(overrides: Partial<TestEvent> = {}): TestEvent {
  counter += 1
  return {
    id: `event-${counter}`,
    eventCode: `EVT-${counter}`,
    title: `Test Event ${counter}`,
    description: 'An event used in tests',
    category: 'CONCERT',
    venue: 'Main Hall',
    startsAt: daysFromNow(7),
    totalSeats: 100,
    availableSeats: 100,
    ticketPriceCents: 2500,
    ...overrides,
  }
}

// Local midnight / last millisecond of a YYYY-MM-DD day, as ISO strings:
// what the date filters should send.
export const startOfDayIso = (day: string) => new Date(`${day}T00:00:00`).toISOString()
export const endOfDayIso = (day: string) => new Date(`${day}T23:59:59.999`).toISOString()
