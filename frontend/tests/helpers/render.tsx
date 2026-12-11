import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from '../../src/App'
import { AuthProvider } from '../../src/auth/AuthContext'
import type { User } from '../../src/types'

export const AUTH_STORAGE_KEY = 'event-booking.auth'

export const demoUser: User = {
  id: 'user-1',
  name: 'Demo User',
  email: 'user@example.com',
  role: 'USER',
}

// Puts a session in localStorage as if the user had logged in earlier.
export function storeSession(token = 'stored-token', user: User = demoUser): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token, user }))
}

// Renders the whole app (routes + auth state) at the given URL.
export function renderApp(route = '/') {
  return {
    user: userEvent.setup(),
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    ),
  }
}
