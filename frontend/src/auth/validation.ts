import { z } from 'zod'

// Mirrors the backend rules so most mistakes are caught before a request.
const email = z.string().trim().pipe(z.email('Enter a valid email address'))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
})

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name is too long'),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
})

export type FormErrors<T> = Partial<Record<keyof T, string>>

// Parses form values, returning either the cleaned data or the first error
// message for each invalid field.
export function validate<T extends Record<string, unknown>>(
  schema: z.ZodType<T>,
  values: unknown,
): { data: T; errors?: undefined } | { data?: undefined; errors: FormErrors<T> } {
  const result = schema.safeParse(values)
  if (result.success) return { data: result.data }

  const errors: FormErrors<T> = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof T | undefined
    if (field !== undefined && !(field in errors)) errors[field] = issue.message
  }
  return { errors }
}
