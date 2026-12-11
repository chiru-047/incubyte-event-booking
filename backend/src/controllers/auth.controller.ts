import { Request, Response } from 'express';
import { authService } from '../services/auth.service';

export const register = async (req: Request, res: Response): Promise<void> => {
  const user = await authService.register(req.body);
  res.status(201).json({ user });
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { token, user } = await authService.login(req.body);
  res.status(200).json({ token, user });
};
