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

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
