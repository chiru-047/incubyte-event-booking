import { z } from 'zod'
import type { User } from '../types'

export const AUTH_STORAGE_KEY = 'event-booking.auth'

export interface Session {
  token: string
  user: User
}

const sessionSchema = z.object({
  token: z.string().min(1),
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.enum(['USER', 'ADMIN']),
  }),
})

// Returns the saved session, or null if there is none or it is unreadable
// (in which case it is removed so the user simply logs in again).
export function loadSession(): Session | null {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!raw) return null
  try {
    return sessionSchema.parse(JSON.parse(raw))
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    return null
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY)
}
