import { Request } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import type { AuthUser } from '../types/express';

export type IdParams = { id: string };

// Request whose body has already been parsed by validateBody(schema).
export type BodyRequest<TBody, TParams = Record<string, string>> = Request<
  TParams,
  unknown,
  TBody
>;

// The logged-in user set by authenticate. Throws a 401 rather than crashing
// if a route using it was ever registered without authenticate.
export function currentUser(req: { user?: AuthUser }): AuthUser {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  return req.user;
}
