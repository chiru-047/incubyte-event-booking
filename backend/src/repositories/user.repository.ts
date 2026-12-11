import { PrismaClient, User } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
}

export class UserRepository {
  constructor(private readonly db: PrismaClient = prisma) {}

  findByEmail(email: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  create(data: CreateUserData): Promise<User> {
    return this.db.user.create({ data });
  }
}

export const userRepository = new UserRepository();
