import { z } from 'zod';

// Extra fields (e.g. a client-sent price) are stripped by zod, never used.
export const bookTicketsSchema = z.object({
  tickets: z.number().int().min(1).max(1000),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
