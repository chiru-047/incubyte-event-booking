import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  listEvents,
  updateEvent,
} from '../controllers/event.controller';
import { authenticate, requireRole } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { createEventSchema, updateEventSchema } from '../validators/event.validators';

export const eventRouter = Router();

// Every events route needs a logged-in user.
eventRouter.use(authenticate);

eventRouter.get('/', listEvents);

// Role check runs before validation, so non-admins get 403 regardless of body.
const adminOnly = requireRole('ADMIN');

eventRouter.post('/', adminOnly, validateBody(createEventSchema), createEvent);
eventRouter.put('/:id', adminOnly, validateBody(updateEventSchema), updateEvent);
eventRouter.delete('/:id', adminOnly, deleteEvent);
