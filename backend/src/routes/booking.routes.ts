import { Router } from 'express';
import { cancelBooking, listMyBookings } from '../controllers/booking.controller';
import { authenticate } from '../middlewares/auth.middleware';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get('/me', listMyBookings);
bookingRouter.post('/:id/cancel', cancelBooking);
