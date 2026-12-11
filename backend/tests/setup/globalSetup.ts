import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';

// Recreate a clean SQLite test database from the migrations once per test run.
export default function globalSetup(): void {
  // Run Prisma's query engine with 2 worker threads, like a small CI runner.
  // On a many-core machine, concurrent SQLite transactions can hide a stall
  // that only appears with few threads. Set here (the real process
  // environment) because the engine ignores the per-test-file process.env
  // copy, and before any PrismaClient is created.
  process.env.TOKIO_WORKER_THREADS = '2';

  const dbFile = path.join(__dirname, '..', '..', 'prisma', 'test.db');
  rmSync(dbFile, { force: true });
  rmSync(`${dbFile}-journal`, { force: true });

  execSync('npx prisma migrate deploy', {
    cwd: path.join(__dirname, '..', '..'),
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'ignore',
  });
}
