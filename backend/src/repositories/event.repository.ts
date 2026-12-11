import { Event, Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../lib/prisma';

export class EventRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  findById(id: string): Promise<Event | null> {
    return this.db.event.findUnique({ where: { id } });
  }

  findByEventCode(eventCode: string): Promise<Event | null> {
    return this.db.event.findUnique({ where: { eventCode } });
  }

  findUpcoming(now: Date): Promise<Event[]> {
    return this.db.event.findMany({
      where: { startsAt: { gt: now } },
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
