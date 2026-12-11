import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Role, User } from '@prisma/client';
import { env } from '../config/env';
import { ConflictError, UnauthorizedError } from '../errors/AppError';
import { UserRepository, userRepository } from '../repositories/user.repository';
import { LoginInput, RegisterInput } from '../validators/auth.validators';

const SALT_ROUNDS = 10;
const INVALID_CREDENTIALS = 'Invalid email or password';

// Compared against when the email is unknown, so a login for a missing
// user takes as long as one with a wrong password.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResult {
  token: string;
  user: PublicUser;
}

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export class AuthService {
  constructor(private readonly users: UserRepository = userRepository) {}

  async register(input: RegisterInput): Promise<PublicUser> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
    const user = await this.users.create({
      name: input.name,
      email: input.email,
      passwordHash,
    });

    return toPublicUser(user);
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const user = await this.users.findByEmail(input.email);
    const passwordMatches = await bcrypt.compare(
      input.password,
      user?.passwordHash ?? DUMMY_HASH,
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }

    return { token: this.signToken(user), user: toPublicUser(user) };
  }

  private signToken(user: User): string {
    return jwt.sign({ role: user.role }, env.jwtSecret, {
      subject: user.id,
      expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
    });
  }
}

export const authService = new AuthService();
