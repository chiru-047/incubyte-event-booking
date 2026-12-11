import { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      // Set by the authenticate middleware
      user?: AuthUser;
    }
  }
}
