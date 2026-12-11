import { Router } from 'express';
import { bookEvent } from '../controllers/booking.controller';
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from '../controllers/event.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { bookTicketsSchema } from '../validators/booking.validators';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validators';

export const eventRouter = Router();

// Every events route needs a logged-in user.
eventRouter.use(authenticate);

eventRouter.get('/', listEvents);
// Registered before any /:id route so "search" is never read as an id.
eventRouter.get('/search', validateQuery(searchEventsQuerySchema), searchEvents);

// Role check runs before validation, so non-admins get 403 regardless of body.
const adminOnly = requireRole('ADMIN');

eventRouter.post('/', adminOnly, validateBody(createEventSchema), createEvent);
eventRouter.put('/:id', adminOnly, validateBody(updateEventSchema), updateEvent);
eventRouter.delete('/:id', adminOnly, deleteEvent);
eventRouter.post('/:id/add-seats', adminOnly, validateBody(addSeatsSchema), addSeats);

// Any logged-in user can book.
eventRouter.post('/:id/book', validateBody(bookTicketsSchema), bookEvent);
