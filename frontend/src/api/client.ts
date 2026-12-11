export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/$/, '')

const NETWORK_ERROR = 'Could not reach the server. Check your connection and try again.'
const GENERIC_ERROR = 'Something went wrong. Please try again.'

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors

  // status 0 means the request never got a response (network failure).
  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface ErrorBody {
  message?: unknown
  errors?: unknown
}

// The backend sends validation errors as [{ path, message }]; keep the
// first message for each field.
function toFieldErrors(errors: unknown): FieldErrors {
  if (!Array.isArray(errors)) return {}
  const result: FieldErrors = {}
  for (const error of errors) {
    if (
      error &&
      typeof error.path === 'string' &&
      typeof error.message === 'string' &&
      error.path &&
      !(error.path in result)
    ) {
      result[error.path] = error.message
    }
  }
  return result
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  token?: string | null
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options

  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, NETWORK_ERROR)
  }

  if (response.status === 204) return undefined as T

  const data: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    const errorBody = (data ?? {}) as ErrorBody
    const message = typeof errorBody.message === 'string' ? errorBody.message : GENERIC_ERROR
    throw new ApiError(response.status, message, toFieldErrors(errorBody.errors))
  }

  return data as T
}
