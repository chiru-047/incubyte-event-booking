import { z } from 'zod';
import { EventCategory } from '@prisma/client';

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1).max(50),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(5000),
  category: z.enum(EventCategory),
  venue: z.string().trim().min(1).max(200),
  startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  totalSeats: z.number().int().positive().max(100_000),
  ticketPriceCents: z.number().int().nonnegative(),
});

// totalSeats is deliberately not updatable yet: changing it once bookings
// exist needs rules for availableSeats. strict() turns it into a 400.
export const updateEventSchema = createEventSchema
  .omit({ totalSeats: true })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });

export const addSeatsSchema = z.object({
  seats: z.number().int().positive().max(100_000),
});

const isoDateTime =z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const priceCents = z.coerce.number().int().nonnegative();
const searchText = z.string().trim().min(1).max(200);

export const searchEventsQuerySchema = z
  .object({
    title: searchText.optional(),
    venue: searchText.optional(),
    category: z.enum(EventCategory).optional(),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    minPriceCents: priceCents.optional(),
    maxPriceCents: priceCents.optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '"from" must not be after "to"',
    path: ['from'],
  })
  .refine(
    (q) =>
      q.minPriceCents === undefined ||
      q.maxPriceCents === undefined ||
      q.minPriceCents <= q.maxPriceCents,
    {
      message: '"minPriceCents" must not be greater than "maxPriceCents"',
      path: ['minPriceCents'],
    },
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventSearchFilters = z.infer<typeof searchEventsQuerySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
