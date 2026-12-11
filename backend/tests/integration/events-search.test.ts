import request from 'supertest';
import { Event } from '@prisma/client';
import { createApp } from '../../src/app';
import { resetDb, testPrisma } from '../helpers/db';
import { AuthedUser, createUserWithToken } from '../helpers/auth';
import { createEvent, daysFromNow } from '../helpers/factories';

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

const search = (query: Record<string, string | number>) =>
  request(app).get('/api/events/search').query(query).set('Authorization', user.authHeader);

const ids = (events: Event[]) => events.map((e) => e.id);

describe('GET /api/events/search', () => {
  it('matches part of the title, ignoring case', async () => {
    const rock = await createEvent(admin.user.id, { title: 'Rock Night', startsAt: daysFromNow(2) });
    await createEvent(admin.user.id, { title: 'Jazz Evening' });
    const boat = await createEvent(admin.user.id, { title: 'rock the boat', startsAt: daysFromNow(5) });

    const res = await search({ title: 'ROCK' });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual(ids([rock, boat]));
  });

  it('matches part of the venue, ignoring case', async () => {
    const arena = await createEvent(admin.user.id, { venue: 'City Arena' });
    await createEvent(admin.user.id, { venue: 'Town Hall' });

    const res = await search({ venue: 'arena' });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual([arena.id]);
  });

  it('filters by category', async () => {
    await createEvent(admin.user.id, { category: 'CONCERT' });
    const match = await createEvent(admin.user.id, { category: 'SPORTS' });

    const res = await search({ category: 'SPORTS' });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual([match.id]);
  });

  it('filters by a date range, including both ends', async () => {
    const from = daysFromNow(5);
    const to = daysFromNow(15);
    await createEvent(admin.user.id, { startsAt: daysFromNow(2) });
    const atStart = await createEvent(admin.user.id, { startsAt: from });
    const inside = await createEvent(admin.user.id, { startsAt: daysFromNow(10) });
    const atEnd = await createEvent(admin.user.id, { startsAt: to });
    await createEvent(admin.user.id, { startsAt: daysFromNow(20) });

    const res = await search({ from: from.toISOString(), to: to.toISOString() });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual(ids([atStart, inside, atEnd]));
  });

  it('filters by a price range in cents, including both ends', async () => {
    await createEvent(admin.user.id, { ticketPriceCents: 1000 });
    const low = await createEvent(admin.user.id, { ticketPriceCents: 2500, startsAt: daysFromNow(3) });
    const high = await createEvent(admin.user.id, { ticketPriceCents: 5000, startsAt: daysFromNow(4) });
    await createEvent(admin.user.id, { ticketPriceCents: 7500 });

    const res = await search({ minPriceCents: 2500, maxPriceCents: 5000 });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual(ids([low, high]));
  });

  it('combines filters so every one must match', async () => {
    const match = await createEvent(admin.user.id, {
      title: 'Summer Rock Fest',
      venue: 'City Arena',
      category: 'CONCERT',
      ticketPriceCents: 3000,
      startsAt: daysFromNow(10),
    });
    // Each of these fails exactly one filter
    await createEvent(admin.user.id, { title: 'Summer Jazz', venue: 'City Arena', category: 'CONCERT', ticketPriceCents: 3000, startsAt: daysFromNow(10) });
    await createEvent(admin.user.id, { title: 'Winter Rock', venue: 'Town Hall', category: 'CONCERT', ticketPriceCents: 3000, startsAt: daysFromNow(10) });
    await createEvent(admin.user.id, { title: 'Rock Opera', venue: 'City Arena', category: 'THEATRE', ticketPriceCents: 3000, startsAt: daysFromNow(10) });
    await createEvent(admin.user.id, { title: 'Rock Gala', venue: 'City Arena', category: 'CONCERT', ticketPriceCents: 9000, startsAt: daysFromNow(10) });
    await createEvent(admin.user.id, { title: 'Rock Later', venue: 'City Arena', category: 'CONCERT', ticketPriceCents: 3000, startsAt: daysFromNow(40) });

    const res = await search({
      title: 'rock',
      venue: 'arena',
      category: 'CONCERT',
      maxPriceCents: 5000,
      to: daysFromNow(20).toISOString(),
    });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual([match.id]);
  });

  it('never returns past events, even when they match', async () => {
    await createEvent(admin.user.id, { title: 'Old Rock Show', startsAt: daysFromNow(-5) });
    const upcoming = await createEvent(admin.user.id, { title: 'New Rock Show' });

    const res = await search({ title: 'rock', from: daysFromNow(-30).toISOString() });

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual([upcoming.id]);
  });

  it('returns all upcoming events, soonest first, when no filters are given', async () => {
    const later = await createEvent(admin.user.id, { startsAt: daysFromNow(9) });
    const sooner = await createEvent(admin.user.id, { startsAt: daysFromNow(1) });
    await createEvent(admin.user.id, { startsAt: daysFromNow(-1) });

    const res = await search({});

    expect(res.status).toBe(200);
    expect(res.body.events.map((e: Event) => e.id)).toEqual(ids([sooner, later]));
  });

  it('treats % and _ in title and venue as plain text, not wildcards', async () => {
    const percent = await createEvent(admin.user.id, { title: '100% Fun', venue: 'Hall_A', startsAt: daysFromNow(2) });
    await createEvent(admin.user.id, { title: 'Rock Night', venue: 'HallBA', startsAt: daysFromNow(3) });

    const byTitle = await search({ title: '%' });
    const byTitlePattern = await search({ title: '_ock' });
    const byVenue = await search({ venue: 'hall_' });

    expect(byTitle.body.events.map((e: Event) => e.id)).toEqual([percent.id]);
    expect(byTitlePattern.body.events).toEqual([]);
    expect(byVenue.body.events.map((e: Event) => e.id)).toEqual([percent.id]);
  });

  it('returns an empty list when nothing matches', async () => {
    await createEvent(admin.user.id, { title: 'Jazz Evening' });

    const res = await search({ title: 'polka' });

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it.each([
    ['an unknown category', { category: 'OPERA' }],
    ['an invalid date', { from: 'not-a-date' }],
    ['from after to', { from: daysFromNow(10).toISOString(), to: daysFromNow(5).toISOString() }],
    ['a non-numeric price', { minPriceCents: 'cheap' }],
    ['a negative price', { minPriceCents: -1 }],
    ['minPriceCents above maxPriceCents', { minPriceCents: 5000, maxPriceCents: 1000 }],
  ])('returns 400 for %s', async (_label, query) => {
    const res = await search(query);

    expect(res.status).toBe(400);
    expect(res.body.message).toEqual(expect.any(String));
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/events/search').query({ title: 'rock' });

    expect(res.status).toBe(401);
  });
});
