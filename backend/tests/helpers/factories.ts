import { Event, EventCategory } from '@prisma/client';
import { testPrisma } from './db';

const DAY_MS = 24 * 60 * 60 * 1000;
let counter = 0;

export const daysFromNow = (days: number): Date => new Date(Date.now() + days * DAY_MS);

export interface EventInput {
  eventCode: string;
  title: string;
  description: string;
  category: EventCategory;
  venue: string;
  startsAt: string;
  totalSeats: number;
  ticketPriceCents: number;
}

// Request body for POST /api/events.
export function buildEventInput(overrides: Partial<EventInput> = {}): EventInput {
  counter += 1;
  return {
    eventCode: `EVT-${String(counter).padStart(4, '0')}`,
    title: `Test Event ${counter}`,
    description: 'An event used in tests',
    category: 'CONCERT',
    venue: 'Main Hall',
    startsAt: daysFromNow(7).toISOString(),
    totalSeats: 100,
    ticketPriceCents: 2500,
    ...overrides,
  };
}

// Inserts an event straight into the database, bypassing the API.
export function createEvent(
  createdById: string,
  overrides: Partial<Omit<EventInput, 'startsAt'>> & { startsAt?: Date } = {},
): Promise<Event> {
  const { startsAt, ...rest } = overrides;
  const input = buildEventInput(rest);
  return testPrisma.event.create({
    data: {
      ...input,
      startsAt: startsAt ?? new Date(input.startsAt),
      availableSeats: input.totalSeats,
      createdById,
    },
  });
}
