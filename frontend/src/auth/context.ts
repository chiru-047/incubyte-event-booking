import { createContext } from 'react'
import type { LoginInput, RegisterInput } from '../api/auth'
import type { RequestOptions } from '../api/client'
import type { User } from '../types'

// apiRequest with the session token attached. A 401 ends the session.
export type AuthedRequest = <T>(path: string, options?: Omit<RequestOptions, 'token'>) => Promise<T>

export interface AuthContextValue {
  user: User | null
  token: string | null
  // Message for the login page, e.g. after the session expired.
  notice: string | null
  login: (input: LoginInput) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
  request: AuthedRequest
}

export const AuthContext = createContext<AuthContextValue | null>(null)
