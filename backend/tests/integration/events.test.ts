import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../src/app';
import { resetDb, testPrisma } from '../helpers/db';
import { AuthedUser, createUserWithToken } from '../helpers/auth';
import { buildEventInput, createBooking, createEvent, daysFromNow } from '../helpers/factories';

const app = createApp();

let admin: AuthedUser;
let user: AuthedUser;

beforeEach(async () => {
  await resetDb();
  admin = await createUserWithToken(app, 'ADMIN');
  user = await createUserWithToken(app, 'USER');
});

afterAll(async () => {
  await testPrisma.$disconnect();
});

describe('POST /api/events', () => {
  const create = (body: object, authHeader?: string) => {
    const req = request(app).post('/api/events');
    if (authHeader) req.set('Authorization', authHeader);
    return req.send(body);
  };

  it('lets an admin create an event with all seats available', async () => {
    const input = buildEventInput({ category: 'SPORTS', totalSeats: 50 });

    const res = await create(input, admin.authHeader);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      id: expect.any(String),
      ...input,
      availableSeats: 50,
      createdById: admin.user.id,
    });
    expect(await testPrisma.event.count()).toBe(1);
  });

  it('returns 409 for a duplicate eventCode', async () => {
    await createEvent(admin.user.id, { eventCode: 'EVT-DUP' });

    const res = await create(buildEventInput({ eventCode: 'EVT-DUP' }), admin.authHeader);

    expect(res.status).toBe(409);
    expect(res.body.message).toEqual(expect.any(String));
    expect(await testPrisma.event.count()).toBe(1);
  });

  it('returns 400 for an invalid body', async () => {
    const res = await create(
      buildEventInput({ totalSeats: 0, category: 'OPERA' as never }),
      admin.authHeader,
    );

    expect(res.status).toBe(400);
    expect(await testPrisma.event.count()).toBe(0);
  });

  it('returns 401 without a token', async () => {
    const res = await create(buildEventInput());

    expect(res.status).toBe(401);
    expect(await testPrisma.event.count()).toBe(0);
  });

  it('returns 401 for an invalid token', async () => {
    const res = await create(buildEventInput(), 'Bearer not-a-real-token');

    expect(res.status).toBe(401);
  });

  it('returns 403 for a regular user', async () => {
    const res = await create(buildEventInput(), user.authHeader);

    expect(res.status).toBe(403);
    expect(await testPrisma.event.count()).toBe(0);
  });
});

describe('PUT /api/events/:id', () => {
  const update = (id: string, body: object, authHeader?: string) => {
    const req = request(app).put(`/api/events/${id}`);
    if (authHeader) req.set('Authorization', authHeader);
    return req.send(body);
  };

  it('lets an admin update an event', async () => {
    const event = await createEvent(admin.user.id);

    const res = await update(
      event.id,
      { title: 'Renamed Event', ticketPriceCents: 4000, category: 'THEATRE' },
      admin.authHeader,
    );

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      id: event.id,
      eventCode: event.eventCode,
      title: 'Renamed Event',
      ticketPriceCents: 4000,
      category: 'THEATRE',
    });

    const stored = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(stored).toMatchObject({ title: 'Renamed Event', ticketPriceCents: 4000 });
  });

  it("returns 409 when changing eventCode to another event's code", async () => {
    await createEvent(admin.user.id, { eventCode: 'EVT-TAKEN' });
    const event = await createEvent(admin.user.id, { eventCode: 'EVT-MINE' });

    const res = await update(event.id, { eventCode: 'EVT-TAKEN' }, admin.authHeader);

    expect(res.status).toBe(409);
    const stored = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.eventCode).toBe('EVT-MINE');
  });

  it('allows keeping the same eventCode', async () => {
    const event = await createEvent(admin.user.id, { eventCode: 'EVT-SAME' });

    const res = await update(
      event.id,
      { eventCode: 'EVT-SAME', title: 'Still Mine' },
      admin.authHeader,
    );

    expect(res.status).toBe(200);
    expect(res.body.event.title).toBe('Still Mine');
  });

  it('returns 404 for an unknown event', async () => {
    const res = await update(randomUUID(), { title: 'Ghost' }, admin.authHeader);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/event not found/i);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(admin.user.id);

    const res = await update(event.id, { title: 'Nope' });

    expect(res.status).toBe(401);
  });

  it('returns 403 for a regular user', async () => {
    const event = await createEvent(admin.user.id, { title: 'Original' });

    const res = await update(event.id, { title: 'Hijacked' }, user.authHeader);

    expect(res.status).toBe(403);
    const stored = await testPrisma.event.findUnique({ where: { id: event.id } });
    expect(stored!.title).toBe('Original');
  });
});

describe('DELETE /api/events/:id', () => {
  const remove = (id: string, authHeader?: string) => {
    const req = request(app).delete(`/api/events/${id}`);
    if (authHeader) req.set('Authorization', authHeader);
    return req.send();
  };

  it('lets an admin delete an event', async () => {
    const event = await createEvent(admin.user.id);

    const res = await remove(event.id, admin.authHeader);

    expect(res.status).toBe(204);
    expect(await testPrisma.event.findUnique({ where: { id: event.id } })).toBeNull();
  });

  it('returns 409 and keeps the event when it has confirmed bookings', async () => {
    const event = await createEvent(admin.user.id);
    await createBooking(user.user.id, event, { quantity: 2 });

    const res = await remove(event.id, admin.authHeader);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/confirmed bookings/i);
    expect(await testPrisma.event.findUnique({ where: { id: event.id } })).not.toBeNull();
    expect(await testPrisma.booking.count()).toBe(1);
  });

  it('allows deleting an event whose bookings are all cancelled', async () => {
    const event = await createEvent(admin.user.id);
    await createBooking(user.user.id, event, { status: 'CANCELLED' });

    const res = await remove(event.id, admin.authHeader);

    expect(res.status).toBe(204);
    expect(await testPrisma.event.findUnique({ where: { id: event.id } })).toBeNull();
  });

  it('returns 404 for an unknown event', async () => {
    const res = await remove(randomUUID(), admin.authHeader);

    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/event not found/i);
  });

  it('returns 401 without a token', async () => {
    const event = await createEvent(admin.user.id);

    const res = await remove(event.id);

    expect(res.status).toBe(401);
    expect(await testPrisma.event.count()).toBe(1);
  });

  it('returns 403 for a regular user', async () => {
    const event = await createEvent(admin.user.id);

    const res = await remove(event.id, user.authHeader);

    expect(res.status).toBe(403);
    expect(await testPrisma.event.count()).toBe(1);
  });
});

describe('GET /api/events', () => {
  it('returns only upcoming events, soonest first', async () => {
    const later = await createEvent(admin.user.id, { startsAt: daysFromNow(30) });
    await createEvent(admin.user.id, { startsAt: daysFromNow(-1) });
    const sooner = await createEvent(admin.user.id, { startsAt: daysFromNow(2) });

    const res = await request(app).get('/api/events').set('Authorization', user.authHeader);

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { id: string }) => e.id)).toEqual([sooner.id, later.id]);
    expect(res.body.events[0]).toMatchObject({
      eventCode: sooner.eventCode,
      title: sooner.title,
      category: sooner.category,
      startsAt: sooner.startsAt.toISOString(),
      availableSeats: sooner.availableSeats,
      ticketPriceCents: sooner.ticketPriceCents,
    });
  });

  it('returns an empty list when there are no upcoming events', async () => {
    await createEvent(admin.user.id, { startsAt: daysFromNow(-3) });

    const res = await request(app).get('/api/events').set('Authorization', user.authHeader);

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/events');

    expect(res.status).toBe(401);
  });
});
