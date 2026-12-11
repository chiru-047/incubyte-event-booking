import { Booking } from '@prisma/client';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError';
import {
  BookingRepository,
  BookingWithEvent,
  bookingRepository,
} from '../repositories/booking.repository';
import { EventRepository, eventRepository } from '../repositories/event.repository';

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository = bookingRepository,
    private readonly events: EventRepository = eventRepository,
  ) {}

  async book(
    userId: string,
    eventId: string,
    tickets: number,
    now: Date = new Date(),
  ): Promise<Booking> {
    const event = await this.events.findById(eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.startsAt <= now) {
      throw new ConflictError('Event has already started');
    }
    if (tickets > event.availableSeats) {
      throw new ConflictError(`Not enough seats: only ${event.availableSeats} available`);
    }

    // The checks above give clear messages; the reservation itself re-checks
    // atomically, in case another booking took the seats in the meantime.
    const booking = await this.bookings.reserveSeats({ userId, eventId, quantity: tickets, now });
    if (!booking) {
      throw new ConflictError('Not enough seats available');
    }
    return booking;
  }

  listForUser(userId: string): Promise<BookingWithEvent[]> {
    return this.bookings.findByUserWithEvent(userId);
  }

  async cancel(userId: string, bookingId: string, now: Date = new Date()): Promise<Booking> {
    const booking = await this.bookings.findByIdWithEvent(bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }
    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }
    if (booking.status === 'CANCELLED') {
      throw new ConflictError('Booking is already cancelled');
    }
    if (booking.event.startsAt <= now) {
      throw new ConflictError('Event has already started');
    }

    const cancelled = await this.bookings.cancelAndReleaseSeats(booking);
    if (!cancelled) {
      throw new ConflictError('Booking is already cancelled');
    }
    return cancelled;
  }
}

export const bookingService = new BookingService();
