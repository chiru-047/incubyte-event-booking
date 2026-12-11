import { Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { AddSeatsInput } from '../validators/booking.validators';
import {
  CreateEventInput,
  EventSearchFilters,
  UpdateEventInput,
} from '../validators/event.validators';

type IdParams = { id: string };

export const listEvents = async (_req: Request, res: Response): Promise<void> => {
  const events = await eventService.listUpcoming();
  res.status(200).json({ events });
};

export const searchEvents = async (
  _req: Request,
  res: Response<unknown, { query: EventSearchFilters }>,
): Promise<void> => {
  // validateQuery has parsed and stored the filters
  const events = await eventService.searchUpcoming(res.locals.query);
  res.status(200).json({ events });
};

export const createEvent = async (
  req: Request<Record<string, string>, unknown, CreateEventInput>,
  res: Response,
): Promise<void> => {
  // authenticate has run, so req.user is set
  const event = await eventService.create(req.body, req.user!.id);
  res.status(201).json({ event });
};

export const updateEvent = async (
  req: Request<IdParams, unknown, UpdateEventInput>,
  res: Response,
): Promise<void> => {
  const event = await eventService.update(req.params.id, req.body);
  res.status(200).json({ event });
};

export const addSeats = async (
  req: Request<IdParams, unknown, AddSeatsInput>,
  res: Response,
): Promise<void> => {
  const event = await eventService.addSeats(req.params.id, req.body.seats);
  res.status(200).json({ event });
};

export const deleteEvent =async (req: Request<IdParams>, res: Response): Promise<void> => {
  await eventService.delete(req.params.id);
  res.status(204).send();
};
