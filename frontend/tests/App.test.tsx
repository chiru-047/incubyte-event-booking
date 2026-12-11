import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AUTH_STORAGE_KEY, demoUser, renderApp, storeSession } from './helpers/render'

describe('App routing and session', () => {
  it('sends a visitor who is not logged in to the login page', async () => {
    renderApp('/')

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
  })

  it('restores a saved session on load', async () => {
    storeSession()
    renderApp('/')

    expect(await screen.findByText(demoUser.name)).toBeInTheDocument()
  })

  it('treats a corrupted saved session as logged out', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, '{not json')
    renderApp('/')

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
  })

  it('logs out, clears the session and returns to the login page', async () => {
    storeSession()
    const { user } = renderApp('/')

    await user.click(await screen.findByRole('button', { name: /log out/i }))

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })
})
