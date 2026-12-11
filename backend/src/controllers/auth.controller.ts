import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { LoginInput, RegisterInput } from '../validators/auth.validators';

// Bodies are already parsed by validateBody(schema) in the router.
type BodyRequest<T> = Request<Record<string, string>, unknown, T>;

export const register = async (
  req: BodyRequest<RegisterInput>,
  res: Response,
): Promise<void> => {
  const user = await authService.register(req.body);
  res.status(201).json({ user });
};

export const login = async (
  req: BodyRequest<LoginInput>,
  res: Response,
): Promise<void> => {
  const { token, user } = await authService.login(req.body);
  res.status(200).json({ token, user });
};
