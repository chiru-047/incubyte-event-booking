import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { loginRequest, registerRequest, type LoginInput, type RegisterInput } from '../api/auth'
import { ApiError, apiRequest } from '../api/client'
import { AuthContext, type AuthContextValue, type AuthedRequest } from './context'
import { clearSession, loadSession, saveSession, type Session } from './session'

const SESSION_EXPIRED = 'Your session has expired. Please sign in again.'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [notice, setNotice] = useState<string | null>(null)

  const login = useCallback(async (input: LoginInput) => {
    const { token, user } = await loginRequest(input)
    const next = { token, user }
    saveSession(next)
    setSession(next)
    setNotice(null)
  }, [])

  // The register endpoint returns no token, so sign in straight after.
  const register = useCallback(
    async (input: RegisterInput) => {
      await registerRequest(input)
      await login({ email: input.email, password: input.password })
    },
    [login],
  )

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const token = session?.token ?? null

  const request = useCallback<AuthedRequest>(
    async (path, options) => {
      try {
        return await apiRequest(path, { ...options, token })
      } catch (error) {
        // An expired or invalid token: end the session; RequireAuth then
        // sends the user to the login page, which shows the notice.
        if (error instanceof ApiError && error.status === 401) {
          clearSession()
          setSession(null)
          setNotice(SESSION_EXPIRED)
        }
        throw error
      }
    },
    [token],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token,
      notice,
      login,
      register,
      logout,
      request,
    }),
    [session, token, notice, login, register, logout, request],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
