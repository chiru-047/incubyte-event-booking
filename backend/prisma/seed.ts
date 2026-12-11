/**
 * Demo data for local development: one admin, one regular user, a set of
 * upcoming events across every category, one past event (hidden from
 * listings) and one booking for the regular user.
 *
 * Safe to run repeatedly: existing users (by email), events (by eventCode)
 * and the demo booking are left as they are. For fresh data and dates, run
 * `npx prisma migrate reset`, which wipes the database and re-runs this.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { EventCategory, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DAY_MS = 24 * 60 * 60 * 1000;

// N days from now at the given hour (local time), so dates stay upcoming.
function daysFromNow(days: number, hour = 19): Date {
  const date = new Date(Date.now() + days * DAY_MS);
  date.setHours(hour, 0, 0, 0);
  return date;
}

export const DEMO_ADMIN = {
  name: 'Demo Admin',
  email: 'admin@example.com',
  password: 'Admin123!',
} as const;

export const DEMO_USER = {
  name: 'Demo User',
  email: 'user@example.com',
  password: 'User1234!',
} as const;

interface SeedEvent {
  eventCode: string;
  title: string;
  description: string;
  category: EventCategory;
  venue: string;
  startsAt: Date;
  totalSeats: number;
  ticketPriceCents: number;
}

const EVENTS: SeedEvent[] = [
  {
    eventCode: 'EVT-ROCK-001',
    title: 'Summer Rock Night',
    description: 'An evening of live rock with three local bands.',
    category: 'CONCERT',
    venue: 'City Arena',
    startsAt: daysFromNow(7, 20),
    totalSeats: 500,
    ticketPriceCents: 2500,
  },
  {
    eventCode: 'EVT-JAZZ-002',
    title: 'Jazz by the Lake',
    description: 'Open-air jazz quartet. Bring a blanket.',
    category: 'CONCERT',
    venue: 'Lakeside Amphitheatre',
    startsAt: daysFromNow(21, 18),
    totalSeats: 150,
    ticketPriceCents: 1800,
  },
  {
    eventCode: 'EVT-CONF-003',
    title: 'Frontend Futures 2027',
    description: 'A one-day conference on web platform, tooling and design systems.',
    category: 'CONFERENCE',
    venue: 'Convention Centre Hall B',
    startsAt: daysFromNow(14, 9),
    totalSeats: 300,
    ticketPriceCents: 7500,
  },
  {
    eventCode: 'EVT-SPRT-004',
    title: 'City Derby: Rovers vs United',
    description: 'Season decider at the home ground.',
    category: 'SPORTS',
    venue: 'Riverside Stadium',
    startsAt: daysFromNow(10, 16),
    totalSeats: 2000,
    ticketPriceCents: 4000,
  },
  {
    eventCode: 'EVT-THTR-005',
    title: 'A Midsummer Night’s Dream',
    description: 'A modern staging of the Shakespeare comedy.',
    category: 'THEATRE',
    venue: 'Royal Playhouse',
    startsAt: daysFromNow(5, 19),
    totalSeats: 220,
    ticketPriceCents: 3200,
  },
  {
    eventCode: 'EVT-THTR-006',
    title: 'Improv Comedy Showcase',
    description: 'Small venue, very few seats: good for trying the sold-out case.',
    category: 'THEATRE',
    venue: 'The Basement Club',
    startsAt: daysFromNow(3, 21),
    totalSeats: 5,
    ticketPriceCents: 1200,
  },
  {
    // Already happened: hidden from listings and search, cannot be booked.
    eventCode: 'EVT-PAST-007',
    title: 'Last Month’s Marathon',
    description: 'A past event, kept to show that listings hide it.',
    category: 'SPORTS',
    venue: 'Harbour Front',
    startsAt: daysFromNow(-30, 7),
    totalSeats: 1000,
    ticketPriceCents: 1500,
  },
];

// The regular user starts with one booking so "My bookings" is not empty.
const DEMO_BOOKING = { eventCode: 'EVT-ROCK-001', quantity: 2 };

async function upsertUser(
  account: { name: string; email: string; password: string },
  role: 'ADMIN' | 'USER',
) {
  return prisma.user.upsert({
    where: { email: account.email },
    update: {},
    create: {
      name: account.name,
      email: account.email,
      role,
      passwordHash: await bcrypt.hash(account.password, 10),
    },
  });
}

async function main(): Promise<void> {
  const admin = await upsertUser(DEMO_ADMIN, 'ADMIN');
  const user = await upsertUser(DEMO_USER, 'USER');

  for (const event of EVENTS) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: { ...event, availableSeats: event.totalSeats, createdById: admin.id },
    });
  }

  const bookedEvent = await prisma.event.findUniqueOrThrow({
    where: { eventCode: DEMO_BOOKING.eventCode },
  });
  const hasBooking = await prisma.booking.findFirst({
    where: { userId: user.id, eventId: bookedEvent.id },
  });
  if (!hasBooking) {
    // Same shape as a real booking: seats taken and price saved together.
    await prisma.$transaction([
      prisma.event.update({
        where: { id: bookedEvent.id },
        data: { availableSeats: { decrement: DEMO_BOOKING.quantity } },
      }),
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: bookedEvent.id,
          quantity: DEMO_BOOKING.quantity,
          unitPriceCents: bookedEvent.ticketPriceCents,
          totalPriceCents: bookedEvent.ticketPriceCents * DEMO_BOOKING.quantity,
        },
      }),
    ]);
  }

  console.log('Seed complete.');
  console.log(`  Admin: ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
  console.log(`  User:  ${DEMO_USER.email} / ${DEMO_USER.password}`);
  console.log(`  Events: ${EVENTS.length} (${EVENTS.length - 1} upcoming, 1 past)`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
