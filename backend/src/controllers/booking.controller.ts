import { Request, Response } from 'express';
import { bookingService } from '../services/booking.service';
import { BookTicketsInput } from '../validators/booking.validators';

type IdParams = { id: string };

// req.user is set by authenticate on every route using these handlers.

export const bookEvent = async (
  req: Request<IdParams, unknown, BookTicketsInput>,
  res: Response,
): Promise<void> => {
  const booking = await bookingService.book(req.user!.id, req.params.id, req.body.tickets);
  res.status(201).json({ booking });
};

export const listMyBookings = async (req: Request, res: Response): Promise<void> => {
  const bookings = await bookingService.listForUser(req.user!.id);
  res.status(200).json({ bookings });
};

export const cancelBooking = async (req: Request<IdParams>, res: Response): Promise<void> => {
  const booking = await bookingService.cancel(req.user!.id, req.params.id);
  res.status(200).json({ booking });
};
