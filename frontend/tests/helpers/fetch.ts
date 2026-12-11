import { vi, type Mock } from 'vitest'

export const API_URL = 'http://localhost:4000'

export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  })
}

// Replaces global fetch with a mock that returns the given responses in
// order. Pass an Error to simulate a network failure. Calls beyond the
// queued responses fail like a network error.
export function mockFetch(...responses: Array<Response | Error>): Mock {
  const fn = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
    Promise.reject(new Error(`unexpected fetch: ${url}`)),
  )
  for (const response of responses) {
    if (response instanceof Error) fn.mockRejectedValueOnce(response)
    else fn.mockResolvedValueOnce(response)
  }
  vi.stubGlobal('fetch', fn)
  return fn
}

// A fetch that never settles, for asserting loading states.
export function mockPendingFetch(): Mock {
  const fn = vi.fn(() => new Promise<Response>(() => {}))
  vi.stubGlobal('fetch', fn)
  return fn
}

// The URL, method, headers and parsed JSON body of the nth fetch call.
export function fetchCall(fn: Mock, index = 0) {
  const [url, init = {}] = fn.mock.calls[index] as [string, RequestInit | undefined]
  return {
    url,
    method: init.method ?? 'GET',
    headers: new Headers(init.headers),
    body: init.body ? JSON.parse(init.body as string) : undefined,
  }
}
