import { Request, Response } from 'express';
import { BodyRequest, IdParams, currentUser } from '../lib/http';
import { bookingService } from '../services/booking.service';
import { BookTicketsInput } from '../validators/booking.validators';

export const bookEvent = async (
  req: BodyRequest<BookTicketsInput, IdParams>,
  res: Response,
): Promise<void> => {
  const booking = await bookingService.book(currentUser(req).id, req.params.id, req.body.tickets);
  res.status(201).json({ booking });
};

export const listMyBookings = async (req: Request, res: Response): Promise<void> => {
  const bookings = await bookingService.listForUser(currentUser(req).id);
  res.status(200).json({ bookings });
};

export const cancelBooking = async (req: Request<IdParams>, res: Response): Promise<void> => {
  const booking = await bookingService.cancel(currentUser(req).id, req.params.id);
  res.status(200).json({ booking });
};
