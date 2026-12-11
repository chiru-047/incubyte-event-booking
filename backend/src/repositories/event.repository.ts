import { Event, Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { EventSearchFilters } from '../validators/event.validators';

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
  // `contains` uses SQLite LIKE, which ignores case for ASCII text.
  findUpcoming(now: Date, filters: EventSearchFilters = {}): Promise<Event[]> {
    const { title, venue, category, from, to, minPriceCents, maxPriceCents } = filters;

    return this.db.event.findMany({
      where: {
        startsAt: { gt: now, gte: from, lte: to },
        title: title ? { contains: title } : undefined,
        venue: venue ? { contains: venue } : undefined,
        category,
        ticketPriceCents: { gte: minPriceCents, lte: maxPriceCents },
      },
      orderBy: { startsAt: 'asc' },
    });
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
