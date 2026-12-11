import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodType } from 'zod';
import { ValidationError } from '../errors/AppError';

function parse(schema: ZodType, input: unknown): unknown {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }
  return result.data;
}

// Validates req.body against a zod schema and replaces it with the parsed
// (trimmed, normalised) value so controllers only ever see clean input.
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    req.body = parse(schema, req.body ?? {});
    next();
  };

// Validates req.query. Express 5 makes req.query read-only, so the parsed
// (coerced, typed) value is stored on res.locals.query instead.
export const validateQuery =
  (schema: ZodType): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    res.locals.query = parse(schema, req.query);
    next();
  };
