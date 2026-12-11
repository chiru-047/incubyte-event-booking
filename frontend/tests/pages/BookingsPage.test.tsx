import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeBooking } from '../helpers/bookings'
import { daysFromNow, makeEvent } from '../helpers/events'
import { API_URL, fetchCall, jsonResponse, mockFetch } from '../helpers/fetch'
import { renderApp, storeSession } from '../helpers/render'

const card = (title: string) => screen.getByRole('article', { name: title })
const cancelButton = (title: string) =>
  within(card(title)).queryByRole('button', { name: /cancel booking/i })

describe('Navigation', () => {
  it('opens My bookings from the header', async () => {
    storeSession('my-token')
    const fetchMock = mockFetch(
      jsonResponse(200, { events: [makeEvent()] }),
      jsonResponse(200, { bookings: [makeBooking({ event: { title: 'Summer Rock Night' } })] }),
    )
    const { user } = renderApp('/')

    await user.click(await screen.findByRole('link', { name: 'My bookings' }))

    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
    expect(await screen.findByRole('article', { name: 'Summer Rock Night' })).toBeInTheDocument()
    const call = fetchCall(fetchMock, 1)
    expect(call.url).toBe(`${API_URL}/api/bookings/me`)
    expect(call.headers.get('Authorization')).toBe('Bearer my-token')
  })
})

describe('BookingsPage: listing', () => {
  it('shows each booking with tickets, total and status', async () => {
    storeSession()
    mockFetch(
      jsonResponse(200, {
        bookings: [
          makeBooking({
            quantity: 3,
            totalPriceCents: 7500,
            event: { title: 'Summer Rock Night', venue: 'City Arena' },
          }),
        ],
      }),
    )

    renderApp('/bookings')

    const article = await screen.findByRole('article', { name: 'Summer Rock Night' })
    expect(within(article).getByText('City Arena')).toBeInTheDocument()
    expect(within(article).getByText('3 tickets')).toBeInTheDocument()
    expect(within(article).getByText('₹75.00')).toBeInTheDocument()
    expect(within(article).getByText('Confirmed')).toBeInTheDocument()
  })

  it('offers Cancel only on confirmed bookings for events that have not started', async () => {
    storeSession()
    mockFetch(
      jsonResponse(200, {
        bookings: [
          makeBooking({ event: { title: 'Upcoming Show' } }),
          makeBooking({ status: 'CANCELLED', event: { title: 'Cancelled Show' } }),
          makeBooking({ event: { title: 'Started Show', startsAt: daysFromNow(-1) } }),
        ],
      }),
    )

    renderApp('/bookings')

    await screen.findByRole('article', { name: 'Upcoming Show' })
    expect(cancelButton('Upcoming Show')).toBeInTheDocument()

    expect(cancelButton('Cancelled Show')).not.toBeInTheDocument()
    expect(within(card('Cancelled Show')).getByText('Cancelled')).toBeInTheDocument()

    expect(cancelButton('Started Show')).not.toBeInTheDocument()
    expect(within(card('Started Show')).getByText('Event started')).toBeInTheDocument()
  })

  it('shows an empty state with a link to browse events', async () => {
    storeSession()
    mockFetch(jsonResponse(200, { bookings: [] }))

    renderApp('/bookings')

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/')
  })

  it('shows an error with a retry button when loading fails', async () => {
    storeSession()
    mockFetch(
      jsonResponse(500, { message: 'Internal server error' }),
      jsonResponse(200, { bookings: [makeBooking({ event: { title: 'Back Again' } })] }),
    )
    const { user } = renderApp('/bookings')

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByRole('article', { name: 'Back Again' })).toBeInTheDocument()
  })
})

describe('BookingsPage: cancelling', () => {
  const setup = async () => {
    storeSession('my-token')
    const booking = makeBooking({ quantity: 3, event: { title: 'Summer Rock Night' } })
    const fetchMock = mockFetch(jsonResponse(200, { bookings: [booking] }))
    const rendered = renderApp('/bookings')
    await screen.findByRole('article', { name: 'Summer Rock Night' })
    await rendered.user.click(
      within(card('Summer Rock Night')).getByRole('button', { name: /cancel booking/i }),
    )
    const dialog = screen.getByRole('dialog', { name: /cancel booking/i })
    return { ...rendered, booking, fetchMock, dialog }
  }

  it('asks for confirmation before cancelling', async () => {
    const { dialog } = await setup()

    expect(within(dialog).getByText(/Summer Rock Night/)).toBeInTheDocument()
    expect(within(dialog).getByText(/3 seats will be released/i)).toBeInTheDocument()
  })

  it('cancels the booking, marks it cancelled and removes the Cancel button', async () => {
    const { dialog, user, booking, fetchMock } = await setup()
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { booking: { ...booking, event: undefined, status: 'CANCELLED' } }),
    )

    await user.click(within(dialog).getByRole('button', { name: /yes, cancel booking/i }))

    expect(await screen.findByRole('status')).toHaveTextContent(/booking cancelled/i)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(card('Summer Rock Night')).getByText('Cancelled')).toBeInTheDocument()
    expect(cancelButton('Summer Rock Night')).not.toBeInTheDocument()

    const call = fetchCall(fetchMock, 1)
    expect(call.url).toBe(`${API_URL}/api/bookings/${booking.id}/cancel`)
    expect(call.method).toBe('POST')
    expect(call.headers.get('Authorization')).toBe('Bearer my-token')
  })

  it('keeps the booking when you choose Keep booking', async () => {
    const { dialog, user, fetchMock } = await setup()

    await user.click(within(dialog).getByRole('button', { name: /keep booking/i }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(cancelButton('Summer Rock Night')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the server error and keeps the booking when cancelling fails', async () => {
    const { dialog, user, fetchMock } = await setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(409, { message: 'Event has already started' }))

    await user.click(within(dialog).getByRole('button', { name: /yes, cancel booking/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Event has already started')
    expect(screen.getByRole('dialog', { name: /cancel booking/i })).toBeInTheDocument()
    expect(within(card('Summer Rock Night')).getByText('Confirmed')).toBeInTheDocument()
  })
})
