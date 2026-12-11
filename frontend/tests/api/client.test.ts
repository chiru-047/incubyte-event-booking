import { describe, expect, it } from 'vitest'
import { ApiError, apiRequest } from '../../src/api/client'
import { API_URL, fetchCall, jsonResponse, mockFetch } from '../helpers/fetch'

describe('apiRequest', () => {
  it('sends JSON to the API URL and returns the parsed response', async () => {
    const fetchMock = mockFetch(jsonResponse(201, { ok: true }))

    const result = await apiRequest('/api/things', { method: 'POST', body: { a: 1 } })

    expect(result).toEqual({ ok: true })
    const call = fetchCall(fetchMock)
    expect(call.url).toBe(`${API_URL}/api/things`)
    expect(call.method).toBe('POST')
    expect(call.headers.get('Content-Type')).toBe('application/json')
    expect(call.body).toEqual({ a: 1 })
  })

  it('adds a Bearer token when one is given', async () => {
    const fetchMock = mockFetch(jsonResponse(200, {}))

    await apiRequest('/api/things', { token: 'abc123' })

    expect(fetchCall(fetchMock).headers.get('Authorization')).toBe('Bearer abc123')
  })

  it('returns undefined for 204 No Content', async () => {
    mockFetch(jsonResponse(204))

    await expect(apiRequest('/api/things/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('throws an ApiError with the server message and field errors', async () => {
    mockFetch(
      jsonResponse(400, {
        message: 'Validation failed',
        errors: [
          { path: 'email', message: 'Invalid email address' },
          { path: 'password', message: 'Too short' },
        ],
      }),
    )

    const error = await apiRequest('/api/things').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      message: 'Validation failed',
      fieldErrors: { email: 'Invalid email address', password: 'Too short' },
    })
  })

  it('throws an ApiError with a generic message when the body is not JSON', async () => {
    mockFetch(new Response('Bad gateway', { status: 502 }))

    const error = await apiRequest('/api/things').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 502, message: expect.stringMatching(/went wrong/i) })
  })

  it('throws an ApiError with status 0 when the server cannot be reached', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    const error = await apiRequest('/api/things').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, message: expect.stringMatching(/reach the server/i) })
  })
})
