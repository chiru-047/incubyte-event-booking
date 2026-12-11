import express, { Express } from 'express';
import { authRouter } from './routes/auth.routes';
import { bookingRouter } from './routes/booking.routes';
import { eventRouter } from './routes/event.routes';
import { healthRouter } from './routes/health.routes';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';

export function createApp(): Express {
  const app = express();

  app.use(express.json());

  app.use('/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/events', eventRouter);
  app.use('/api/bookings', bookingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
