import { Event } from '@prisma/client';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { EventRepository, eventRepository } from '../repositories/event.repository';
import {
  CreateEventInput,
  EventSearchFilters,
  UpdateEventInput,
} from '../validators/event.validators';

export class EventService {
  constructor(private readonly events: EventRepository = eventRepository) {}

  listUpcoming(now: Date = new Date()): Promise<Event[]> {
    return this.events.findUpcoming(now);
  }

  searchUpcoming(filters: EventSearchFilters, now: Date = new Date()): Promise<Event[]> {
    return this.events.findUpcoming(now, filters);
  }

  async create(input: CreateEventInput, createdById: string): Promise<Event> {
    await this.ensureEventCodeIsFree(input.eventCode);

    return this.events.create({
      ...input,
      availableSeats: input.totalSeats,
      createdById,
    });
  }

  async update(id: string, input: UpdateEventInput): Promise<Event> {
    const event = await this.getOrThrow(id);

    if (input.eventCode !== undefined && input.eventCode !== event.eventCode) {
      await this.ensureEventCodeIsFree(input.eventCode);
    }

    return this.events.update(id, input);
  }

  async addSeats(id: string, seats: number): Promise<Event> {
    await this.getOrThrow(id);
    return this.events.addSeats(id, seats);
  }

  async delete(id: string): Promise<void> {
    await this.getOrThrow(id);
    if (!(await this.events.deleteIfNoConfirmedBookings(id))) {
      throw new ConflictError(
        'Event has confirmed bookings; they must be cancelled before it can be deleted',
      );
    }
  }

  private async getOrThrow(id: string): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    return event;
  }

  private async ensureEventCodeIsFree(eventCode: string): Promise<void> {
    if (await this.events.findByEventCode(eventCode)) {
      throw new ConflictError(`Event code "${eventCode}" is already in use`);
    }
  }
}

export const eventService = new EventService();
