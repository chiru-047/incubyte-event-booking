import { PrismaClient } from '@prisma/client';

// Separate client for test assertions and cleanup, so tests can inspect
// the database directly without going through application code.
export const testPrisma = new PrismaClient();

export async function resetDb(): Promise<void> {
  await testPrisma.booking.deleteMany();
  await testPrisma.event.deleteMany();
  await testPrisma.user.deleteMany();
}
