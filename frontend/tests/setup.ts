import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

beforeEach(() => {
  // No test may reach a real server: unmocked requests fail like a
  // network error. Tests replace this with mockFetch().
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.reject(new Error(`fetch not mocked: ${url}`))),
  )
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})
