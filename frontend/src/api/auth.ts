import type { User } from '../types'
import { apiRequest } from './client'

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface LoginResponse {
  token: string
  user: User
}

export function loginRequest(input: LoginInput): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', { method: 'POST', body: input })
}

export function registerRequest(input: RegisterInput): Promise<{ user: User }> {
  return apiRequest<{ user: User }>('/api/auth/register', { method: 'POST', body: input })
}
