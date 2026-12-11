import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { resetDb, testPrisma } from '../helpers/db';
import { AuthedUser, createUserWithToken } from '../helpers/auth';
import { createBooking, createEvent, daysFromNow } from '../helpers/factories';

const app = createApp();

let admin: AuthedUser;
let user: AuthedUser;
let otherUser: AuthedUser;

beforeEach(async () => {
  await resetDb();
  admin = await createUserWithToken(app, 'ADMIN');
  user = await createUserWithToken(app, 'USER');
  otherUser = await createUserWithToken(app, 'USER');
});

afterAll(async () => {
  await testPrisma.$disconnect();
});

const seatsOf = async (eventId: string) =>
  (await testPrisma.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats;

const book = (eventId: string, body: object, authHeader?: string) => {
  const req = request(app).post(`/api/events/${eventId}/book`);
  if (authHeader) req.set('Authorization', authHeader);
  return req.send(body);
};

const addSeats = (eventId: string, body: object, authHeader?: string) => {
  const req = request(app).post(`/api/events/${eventId}/add-seats`);
  if (authHeader) req.set('Authorization', authHeader);
  return req.send(body);
};

const myBookings = (authHeader?: string) => {
  const req = request(app).get('/api/bookings/me');
  if (authHeader) req.set('Authorization', authHeader);
  return req.send();
};

const cancel = (bookingId: string, authHeader?: string) => {
  const req = request(app).post(`/api/bookings/${bookingId}/cancel`);
  if (authHeader) req.set('Authorization', authHeader);
  return req.send();
};

describe('POST /api/events/:id/book', () => {
  it('books tickets at the current price and takes the seats', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10, ticketPriceCents: 2500 });

    const res = await book(event.id, { tickets: 2 }, user.authHeader);

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      id: expect.any(String),
      userId: user.user.id,
      eventId: event.id,
      quantity: 2,
      unitPriceCents: 2500,
      totalPriceCents: 5000,
      status: 'CONFIRMED',
    });
    expect(await seatsOf(event.id)).toBe(8);
  });

  it('can book every remaining seat', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10, availableSeats: 3 });

    const res = await book(event.id, { tickets: 3 }, user.authHeader);

    expect(res.status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it('returns 409 and changes nothing when tickets exceed available seats', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10, availableSeats: 3 });

    const res = await book(event.id, { tickets: 4 }, user.authHeader);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/seats/i);
    expect(await seatsOf(event.id)).toBe(3);
    expect(await testPrisma.booking.count()).toBe(0);
  });

  it.each([
    ['zero', { tickets: 0 }],
    ['negative', { tickets: -1 }],
    ['fractional', { tickets: 1.5 }],
    ['a numeric string', { tickets: '2' }],
    ['missing', {}],
  ])('returns 400 and changes nothing when tickets is %s', async (_label, body) => {
    const event = await createEvent(admin.user.id, { totalSeats: 10 });

    const res = await book(event.id, body, user.authHeader);

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await testPrisma.booking.count()).toBe(0);
  });

  it('returns 409 for an event that has already started', async () => {
    const event = await createEvent(admin.user.id, { startsAt: daysFromNow(-1), totalSeats: 10 });

    const res = await book(event.id, { tickets: 1 }, user.authHeader);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/started|past/i);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await testPrisma.booking.count()).toBe(0);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await book(randomUUID(), { tickets: 1 }, user.authHeader);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/event not found/i);
  });

  it('never oversells when many bookings arrive at once', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 5 });

    // Capture what the server logs for unexpected errors (500s) so a failure
    // shows the cause, not just the status codes.
    const serverErrors: string[] = [];
    const consoleError = jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      serverErrors.push(args.map(String).join(' ').slice(0, 500));
    });
    let results;
    try {
      results = await Promise.all(
        Array.from({ length: 10 }, () => book(event.id, { tickets: 1 }, user.authHeader)),
      );
    } finally {
      consoleError.mockRestore();
    }

    const statuses = results.map((r) => r.status).sort();
    expect({ statuses, serverErrors }).toEqual({
      statuses: [201, 201, 201, 201, 201, 409, 409, 409, 409, 409],
      serverErrors: [],
    });
    expect(await seatsOf(event.id)).toBe(0);
    expect(await testPrisma.booking.count()).toBe(5);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(admin.user.id);

    const res = await book(event.id, { tickets: 1 });

    expect(res.status).toBe(401);
  });
});

describe('booking price snapshot', () => {
  it('keeps the booked price when the event price changes later', async () => {
    const event = await createEvent(admin.user.id, { ticketPriceCents: 2500 });
    const booked = await book(event.id, { tickets: 2 }, user.authHeader);
    expect(booked.status).toBe(201);

    const priceChange = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', admin.authHeader)
      .send({ ticketPriceCents: 9900 });
    expect(priceChange.status).toBe(200);

    const res = await myBookings(user.authHeader);

    expect(res.body.bookings[0]).toMatchObject({
      id: booked.body.booking.id,
      unitPriceCents: 2500,
      totalPriceCents: 5000,
    });
  });

  it('ignores a price sent in the request body', async () => {
    const event = await createEvent(admin.user.id, { ticketPriceCents: 2500 });

    const res = await book(
      event.id,
      { tickets: 1, unitPriceCents: 1, totalPriceCents: 1 },
      user.authHeader,
    );

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({ unitPriceCents: 2500, totalPriceCents: 2500 });
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats to total and available seats', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 100, availableSeats: 40 });

    const res = await addSeats(event.id, { seats: 50 }, admin.authHeader);

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ id: event.id, totalSeats: 150, availableSeats: 90 });
    expect(await seatsOf(event.id)).toBe(90);
  });

  it.each([
    ['zero', { seats: 0 }],
    ['negative', { seats: -5 }],
    ['fractional', { seats: 2.5 }],
    ['missing', {}],
  ])('returns 400 and changes nothing when seats is %s', async (_label, body) => {
    const event = await createEvent(admin.user.id, { totalSeats: 100 });

    const res = await addSeats(event.id, body, admin.authHeader);

    expect(res.status).toBe(400);
    const stored = await testPrisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored).toMatchObject({ totalSeats: 100, availableSeats: 100 });
  });

  it('returns 404 for an unknown event', async () => {
    const res = await addSeats(randomUUID(), { seats: 10 }, admin.authHeader);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/event not found/i);
  });

  it('returns 403 for a regular user', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 100 });

    const res = await addSeats(event.id, { seats: 50 }, user.authHeader);

    expect(res.status).toBe(403);
    expect(await seatsOf(event.id)).toBe(100);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(admin.user.id);

    const res = await addSeats(event.id, { seats: 50 });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/bookings/me', () => {
  it("returns only the current user's bookings, newest first, with event details", async () => {
    const first = await createEvent(admin.user.id, { title: 'First Show' });
    const second = await createEvent(admin.user.id, { title: 'Second Show' });
    const older = await createBooking(user.user.id, first, { quantity: 1 });
    const newer = await createBooking(user.user.id, second, { quantity: 2, status: 'CANCELLED' });
    await createBooking(otherUser.user.id, first);

    const res = await myBookings(user.authHeader);

    expect(res.status).toBe(200);
    expect(res.body.bookings.map((b: { id: string }) => b.id)).toEqual([newer.id, older.id]);
    expect(res.body.bookings[0]).toMatchObject({
      quantity: 2,
      status: 'CANCELLED',
      event: { id: second.id, title: 'Second Show', startsAt: second.startsAt.toISOString() },
    });
  });

  it('returns an empty list for a user with no bookings', async () => {
    const res = await myBookings(otherUser.authHeader);

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });

  it('returns 401 without a token', async () => {
    const res = await myBookings();

    expect(res.status).toBe(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('lets the owner cancel and returns the seats', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10 });
    const booking = await createBooking(user.user.id, event, { quantity: 3 });
    expect(await seatsOf(event.id)).toBe(7);

    const res = await cancel(booking.id, user.authHeader);

    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ id: booking.id, status: 'CANCELLED' });
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('returns 409 when cancelling twice, without returning seats again', async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10 });
    const booking = await createBooking(user.user.id, event, { quantity: 3 });
    await cancel(booking.id, user.authHeader);

    const res = await cancel(booking.id, user.authHeader);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already cancelled/i);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('returns 409 once the event has started', async () => {
    const event = await createEvent(admin.user.id, { startsAt: daysFromNow(-1), totalSeats: 10 });
    const booking = await createBooking(user.user.id, event, { quantity: 2 });

    const res = await cancel(booking.id, user.authHeader);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/started|past/i);
    const stored = await testPrisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe('CONFIRMED');
    expect(await seatsOf(event.id)).toBe(8);
  });

  it("returns 403 when cancelling someone else's booking", async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10 });
    const booking = await createBooking(user.user.id, event, { quantity: 2 });

    const res = await cancel(booking.id, otherUser.authHeader);

    expect(res.status).toBe(403);
    const stored = await testPrisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe('CONFIRMED');
    expect(await seatsOf(event.id)).toBe(8);
  });

  it("returns 403 when an admin cancels someone else's booking", async () => {
    const event = await createEvent(admin.user.id, { totalSeats: 10 });
    const booking = await createBooking(user.user.id, event);

    const res = await cancel(booking.id, admin.authHeader);

    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown booking', async () => {
    const res = await cancel(randomUUID(), user.authHeader);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/booking not found/i);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(admin.user.id);
    const booking = await createBooking(user.user.id, event);

    const res = await cancel(booking.id);

    expect(res.status).toBe(401);
  });
});
