import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodType } from 'zod';
import { ValidationError } from '../errors/AppError';

// Validates req.body against a zod schema and replaces it with the parsed
// (trimmed, normalised) value so controllers only ever see clean input.
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ValidationError(details));
    }
    req.body = result.data;
    next();
  };
