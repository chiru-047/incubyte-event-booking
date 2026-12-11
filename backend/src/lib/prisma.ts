import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

// SQLite allows one writer at a time. With several pooled connections,
// concurrent write transactions wait for SQLite's lock inside Prisma's
// query engine, and on machines with few CPUs those waiters can use up the
// engine's threads and stall the transaction holding the lock until it
// times out (every booking but one then fails with a 500). A single
// connection makes requests queue in the pool instead, which loses nothing
// because SQLite serialises writes anyway.
export function withSingleSqliteConnection(url: string | undefined): string | undefined {
  if (!url || !url.startsWith('file:') || /[?&]connection_limit=/.test(url)) return url;
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=1`;
}

export const prisma = new PrismaClient({
  datasourceUrl: withSingleSqliteConnection(process.env.DATABASE_URL),
});

// Transactions now wait in line for the one connection, so allow more than
// Prisma's default 2s to start and 5s to finish.
export const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 10_000 } as const;
