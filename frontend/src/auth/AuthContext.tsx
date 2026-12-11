import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { loginRequest, registerRequest, type LoginInput, type RegisterInput } from '../api/auth'
import { AuthContext, type AuthContextValue } from './context'
import { clearSession, loadSession, saveSession, type Session } from './session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)

  const login = useCallback(async (input: LoginInput) => {
    const { token, user } = await loginRequest(input)
    const next = { token, user }
    saveSession(next)
    setSession(next)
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

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      login,
      register,
      logout,
    }),
    [session, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
