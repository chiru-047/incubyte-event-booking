import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { API_URL, fetchCall, jsonResponse, mockFetch } from '../helpers/fetch'
import { AUTH_STORAGE_KEY, renderApp } from '../helpers/render'

const newUser = {
  id: 'user-2',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'USER' as const,
}

const fields = () => ({
  name: screen.getByLabelText(/^name/i),
  email: screen.getByLabelText(/^email/i),
  password: screen.getByLabelText(/^password/i),
  confirm: screen.getByLabelText(/^confirm password/i),
  submit: screen.getByRole('button', { name: /create account/i }),
})

describe('RegisterPage', () => {
  it('shows the register form with a link to sign in', () => {
    renderApp('/register')

    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument()
    expect(fields().password).toHaveAttribute('type', 'password')
    expect(fields().confirm).toHaveAttribute('type', 'password')
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login')
  })

  it('validates every field without calling the API', async () => {
    const fetchMock = mockFetch()
    const { user } = renderApp('/register')

    await user.type(fields().email, 'asha@')
    await user.type(fields().password, 'short')
    await user.type(fields().confirm, 'different')
    await user.click(fields().submit)

    expect(await screen.findByText(/name is required/i)).toBeInTheDocument()
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument()
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument()
    expect(fields().name).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('registers, signs the new user in and goes to the home page', async () => {
    const fetchMock = mockFetch(
      jsonResponse(201, { user: newUser }),
      jsonResponse(200, { token: 'new-token', user: newUser }),
    )
    const { user } = renderApp('/register')

    await user.type(fields().name, 'Asha Rao')
    await user.type(fields().email, 'asha@example.com')
    await user.type(fields().password, 'S3cure!pass')
    await user.type(fields().confirm, 'S3cure!pass')
    await user.click(fields().submit)

    expect(await screen.findByText('Asha Rao')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument()

    const registerCall = fetchCall(fetchMock, 0)
    expect(registerCall.url).toBe(`${API_URL}/api/auth/register`)
    expect(registerCall.method).toBe('POST')
    // confirm password stays in the browser
    expect(registerCall.body).toEqual({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'S3cure!pass',
    })

    const loginCall = fetchCall(fetchMock, 1)
    expect(loginCall.url).toBe(`${API_URL}/api/auth/login`)
    expect(loginCall.body).toEqual({ email: 'asha@example.com', password: 'S3cure!pass' })

    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)!)).toMatchObject({
      token: 'new-token',
    })
  })

  it('shows the server message when the email is already registered', async () => {
    const fetchMock = mockFetch(jsonResponse(409, { message: 'Email is already registered' }))
    const { user } = renderApp('/register')

    await user.type(fields().name, 'Asha Rao')
    await user.type(fields().email, 'asha@example.com')
    await user.type(fields().password, 'S3cure!pass')
    await user.type(fields().confirm, 'S3cure!pass')
    await user.click(fields().submit)

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already registered')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('shows server-side field errors next to the matching field', async () => {
    mockFetch(
      jsonResponse(400, {
        message: 'Validation failed',
        errors: [{ path: 'email', message: 'Email domain is not allowed' }],
      }),
    )
    const { user } = renderApp('/register')

    await user.type(fields().name, 'Asha Rao')
    await user.type(fields().email, 'asha@example.com')
    await user.type(fields().password, 'S3cure!pass')
    await user.type(fields().confirm, 'S3cure!pass')
    await user.click(fields().submit)

    expect(await screen.findByText('Email domain is not allowed')).toBeInTheDocument()
    expect(fields().email).toHaveAttribute('aria-invalid', 'true')
  })
})
