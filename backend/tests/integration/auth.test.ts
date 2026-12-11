import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { resetDb, testPrisma } from '../helpers/db';

const app = createApp();

const validUser = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  password: 'S3cure!pass',
};

const register = (body: object = validUser) =>
  request(app).post('/api/auth/register').send(body);

const login = (body: object) => request(app).post('/api/auth/login').send(body);

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await testPrisma.$disconnect();
});

describe('POST /api/auth/register', () => {
  it('creates a user and returns it without the password', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: validUser.name,
      email: validUser.email,
      role: 'USER',
    });
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('stores a hash of the password, never the plain password', async () => {
    await register();

    const stored = await testPrisma.user.findUnique({
      where: { email: validUser.email },
    });

    expect(stored).not.toBeNull();
    expect(stored!.passwordHash).not.toBe(validUser.password);
    expect(stored!.passwordHash.length).toBeGreaterThan(20);
  });

  it('rejects a duplicate email with 409', async () => {
    await register();

    const res = await register({ ...validUser, name: 'Someone Else' });

    expect(res.status).toBe(409);
    expect(res.body.message).toEqual(expect.any(String));
    expect(await testPrisma.user.count()).toBe(1);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await register();
  });

  it('returns a signed JWT and the user for correct credentials', async () => {
    const res = await login({
      email: validUser.email,
      password: validUser.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      email: validUser.email,
      role: 'USER',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const payload = jwt.verify(
      res.body.token,
      process.env.JWT_SECRET as string,
    ) as jwt.JwtPayload;
    expect(payload.sub).toBe(res.body.user.id);
    expect(payload.role).toBe('USER');
  });

  it('returns 401 for a wrong password', async () => {
    const res = await login({
      email: validUser.email,
      password: 'wrong-password',
    });

    expect(res.status).toBe(401);
    expect(res.body).not.toHaveProperty('token');
    expect(res.body.message).toEqual(expect.any(String));
  });

  it('returns the same 401 for an unknown email', async () => {
    const wrongPassword = await login({
      email: validUser.email,
      password: 'wrong-password',
    });
    const unknownEmail = await login({
      email: 'nobody@example.com',
      password: validUser.password,
    });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });
});
