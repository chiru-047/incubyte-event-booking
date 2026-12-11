import { Event, Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { EventSearchFilters } from '../validators/event.validators';

function containsText(value: string, search: string | undefined): boolean {
  return search === undefined || value.toLowerCase().includes(search.toLowerCase());
}

export class EventRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  findById(id: string): Promise<Event | null> {
    return this.db.event.findUnique({ where: { id } });
  }

  findByEventCode(eventCode: string): Promise<Event | null> {
    return this.db.event.findUnique({ where: { eventCode } });
  }

  // Upcoming events (starting after `now`) matching every given filter,
  // soonest first. With no filters it returns all upcoming events.
  async findUpcoming(now: Date, filters: EventSearchFilters = {}): Promise<Event[]> {
    const { title, venue, category, from, to, minPriceCents, maxPriceCents } = filters;

    // `contains` becomes SQLite LIKE: case-insensitive for ASCII, but Prisma
    // does not escape % and _, so they act as wildcards. The database narrows
    // the rows; containsText then keeps only real plain-text matches.
    const events = await this.db.event.findMany({
      where: {
        startsAt: { gt: now, gte: from, lte: to },
        title: title ? { contains: title } : undefined,
        venue: venue ? { contains: venue } : undefined,
        category,
        ticketPriceCents: { gte: minPriceCents, lte: maxPriceCents },
      },
      orderBy: { startsAt: 'asc' },
    });

    return events.filter(
      (event) => containsText(event.title, title) && containsText(event.venue, venue),
    );
  }

  create(data: Prisma.EventUncheckedCreateInput): Promise<Event> {
    return this.db.event.create({ data });
  }

  update(id: string, data: Prisma.EventUncheckedUpdateInput): Promise<Event> {
    return this.db.event.update({ where: { id }, data });
  }

  async delete(id: string): Promise<void> {
    await this.db.event.delete({ where: { id } });
  }
}

export const eventRepository = new EventRepository();
