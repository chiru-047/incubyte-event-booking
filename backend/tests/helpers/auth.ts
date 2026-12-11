import bcrypt from 'bcryptjs';
import request from 'supertest';
import { Express } from 'express';
import { Role, User } from '@prisma/client';
import { testPrisma } from './db';

let counter = 0;
const PASSWORD = 'Password123!';

export interface AuthedUser {
  user: User;
  token: string;
  authHeader: string;
}

// Creates a user straight in the database (so admins can exist without an
// admin-signup endpoint), then logs in through the real API to get a token.
export async function createUserWithToken(
  app: Express,
  role: Role = 'USER',
): Promise<AuthedUser> {
  counter += 1;
  const email = `${role.toLowerCase()}${counter}@example.com`;

  const user = await testPrisma.user.create({
    data: {
      name: `${role} ${counter}`,
      email,
      role,
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    },
  });

  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password: PASSWORD });

  if (res.status !== 200) {
    throw new Error(`Test login failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }

  return { user, token: res.body.token, authHeader: `Bearer ${res.body.token}` };
}
