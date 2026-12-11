import { Link, Outlet } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Button } from './ui/Button'

// Shell for logged-in pages: top bar with the user and a log out button.
export function AppLayout() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-full">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-semibold text-slate-900">
            <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              EB
            </span>
            Event Booking
          </Link>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <span className="block text-sm font-medium text-slate-900">{user.name}</span>
                <span className="block text-xs text-slate-500">{user.email}</span>
              </div>
              {user.role === 'ADMIN' && (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                  Admin
                </span>
              )}
              <Button variant="secondary" onClick={logout}>
                Log out
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
