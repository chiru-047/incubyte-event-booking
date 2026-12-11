import { Booking, Prisma, PrismaClient } from '@prisma/client';
import { prisma, TRANSACTION_OPTIONS } from '../lib/prisma';

const eventSummary = {
  select: {
    id: true,
    eventCode: true,
    title: true,
    venue: true,
    category: true,
    startsAt: true,
  },
} satisfies Prisma.EventDefaultArgs;

export type BookingWithEvent = Prisma.BookingGetPayload<{ include: { event: typeof eventSummary } }>;

export interface ReserveSeatsData {
  userId: string;
  eventId: string;
  quantity: number;
  now: Date;
}

export class BookingRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  findByIdWithEvent(id: string): Promise<BookingWithEvent | null> {
    return this.db.booking.findUnique({ where: { id }, include: { event: eventSummary } });
  }

  findByUserWithEvent(userId: string): Promise<BookingWithEvent[]> {
    return this.db.booking.findMany({
      where: { userId },
      include: { event: eventSummary },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Takes the seats and creates the booking in one transaction. The seat
  // decrement is a single conditional UPDATE (enough seats AND not started),
  // so concurrent requests can never push availableSeats below zero.
  // Returns null when the seats could not be reserved.
  reserveSeats({ userId, eventId, quantity, now }: ReserveSeatsData): Promise<Booking | null> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.event.updateMany({
        where: { id: eventId, availableSeats: { gte: quantity }, startsAt: { gt: now } },
        data: { availableSeats: { decrement: quantity } },
      });
      if (count === 0) return null;

      // Price read inside the same transaction as the reservation.
      const { ticketPriceCents } = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
        select: { ticketPriceCents: true },
      });

      return tx.booking.create({
        data: {
          userId,
          eventId,
          quantity,
          unitPriceCents: ticketPriceCents,
          totalPriceCents: ticketPriceCents * quantity,
        },
      });
    }, TRANSACTION_OPTIONS);
  }

  // Marks a confirmed booking cancelled and gives its seats back, in one
  // transaction. The status check is part of the UPDATE, so two concurrent
  // cancels cannot both return seats. Returns null if it was not confirmed.
  cancelAndReleaseSeats(booking: Booking): Promise<Booking | null> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.booking.updateMany({
        where: { id: booking.id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' },
      });
      if (count === 0) return null;

      await tx.event.update({
        where: { id: booking.eventId },
        data: { availableSeats: { increment: booking.quantity } },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: booking.id } });
    }, TRANSACTION_OPTIONS);
  }
}

export const bookingRepository = new BookingRepository();
