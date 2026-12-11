import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'

interface FromState {
  from?: string
}

// Only for logged-in users; others go to /login, remembering where they were.
export function RequireAuth() {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname } satisfies FromState} />
  }
  return <Outlet />
}

// Only for visitors (login, register). Once a session exists, for example
// right after signing in, send the user back to where they were headed.
export function GuestOnly() {
  const { user } = useAuth()
  const location = useLocation()

  if (user) {
    const from = (location.state as FromState | null)?.from
    return <Navigate to={from && from !== '/login' ? from : '/'} replace />
  }
  return <Outlet />
}

// Only for admins; anyone else goes back to the events page. (The backend
// rejects non-admin requests with 403 regardless.)
export function RequireAdmin() {
  const { user } = useAuth()

  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
