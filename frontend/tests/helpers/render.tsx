import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import App from '../../src/App'
import { AuthProvider } from '../../src/auth/AuthContext'

export const AUTH_STORAGE_KEY = 'event-booking.auth'

export const demoUser = {
  id: 'user-1',
  name: 'Demo User',
  email: 'user@example.com',
  role: 'USER' as const,
}

// Puts a session in localStorage as if the user had logged in earlier.
export function storeSession(token = 'stored-token', user = demoUser): void {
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
