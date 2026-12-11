import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { API_URL, fetchCall, jsonResponse, mockFetch, mockPendingFetch } from '../helpers/fetch'
import { AUTH_STORAGE_KEY, demoUser, renderApp, storeSession } from '../helpers/render'

const fields = () => ({
  email: screen.getByLabelText(/^email/i),
  password: screen.getByLabelText(/^password/i),
  submit: screen.getByRole('button', { name: /sign in/i }),
})

describe('LoginPage', () => {
  it('shows the login form with a link to register', () => {
    renderApp('/login')

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    const { email, password } = fields()
    expect(email).toHaveAttribute('type', 'email')
    expect(password).toHaveAttribute('type', 'password')
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
      'href',
      '/register',
    )
  })

  it('validates required fields without calling the API', async () => {
    const fetchMock = mockFetch()
    const { user } = renderApp('/login')

    await user.click(fields().submit)

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByText(/password is required/i)).toBeInTheDocument()
    expect(fields().email).toHaveAttribute('aria-invalid', 'true')
    expect(fields().password).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a malformed email', async () => {
    const fetchMock = mockFetch()
    const { user } = renderApp('/login')

    await user.type(fields().email, 'not-an-email')
    await user.type(fields().password, 'whatever')
    await user.click(fields().submit)

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('logs in, stores the session and goes to the home page', async () => {
    const fetchMock = mockFetch(jsonResponse(200, { token: 'jwt-token', user: demoUser }))
    const { user } = renderApp('/login')

    await user.type(fields().email, 'user@example.com')
    await user.type(fields().password, 'User1234!')
    await user.click(fields().submit)

    expect(await screen.findByText(demoUser.name)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument()

    const call = fetchCall(fetchMock)
    expect(call.url).toBe(`${API_URL}/api/auth/login`)
    expect(call.method).toBe('POST')
    expect(call.body).toEqual({ email: 'user@example.com', password: 'User1234!' })

    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)!)).toEqual({
      token: 'jwt-token',
      user: demoUser,
    })
  })

  it('shows the server message for wrong credentials and stays on the page', async () => {
    mockFetch(jsonResponse(401, { message: 'Invalid email or password' }))
    const { user } = renderApp('/login')

    await user.type(fields().email, 'user@example.com')
    await user.type(fields().password, 'wrong-password')
    await user.click(fields().submit)

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('shows a friendly error when the server cannot be reached', async () => {
    mockFetch(new TypeError('Failed to fetch'))
    const { user } = renderApp('/login')

    await user.type(fields().email, 'user@example.com')
    await user.type(fields().password, 'User1234!')
    await user.click(fields().submit)

    expect(await screen.findByRole('alert')).toHaveTextContent(/reach the server/i)
  })

  it('disables the button while signing in', async () => {
    mockPendingFetch()
    const { user } = renderApp('/login')

    await user.type(fields().email, 'user@example.com')
    await user.type(fields().password, 'User1234!')
    await user.click(fields().submit)

    const button = await screen.findByRole('button', { name: /signing in/i })
    expect(button).toBeDisabled()
  })

  it('sends an already logged-in user to the home page', async () => {
    storeSession()
    renderApp('/login')

    expect(await screen.findByText(demoUser.name)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /sign in/i })).not.toBeInTheDocument()
  })
})
