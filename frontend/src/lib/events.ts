import type { EventItem } from '../api/events'

export function hasStarted(event: EventItem, now = Date.now()): boolean {
  return new Date(event.startsAt).getTime() <= now
}
