import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { daysFromNow, endOfDayIso, makeEvent, startOfDayIso } from '../helpers/events'
import { API_URL, fetchCall, jsonResponse, mockFetch, mockPendingFetch } from '../helpers/fetch'
import { AUTH_STORAGE_KEY, renderApp, storeSession } from '../helpers/render'

const searchUrl = (fetchMock: ReturnType<typeof mockFetch>, index = 0) =>
  new URL(fetchCall(fetchMock, index).url)

const card = (title: string) => screen.getByRole('article', { name: title })

describe('EventsPage: listing', () => {
  it('loads upcoming events from the search endpoint with the session token', async () => {
    storeSession('my-token')
    const rock = makeEvent({
      title: 'Summer Rock Night',
      venue: 'City Arena',
      category: 'CONCERT',
      ticketPriceCents: 2500,
      availableSeats: 12,
    })
    const fetchMock = mockFetch(jsonResponse(200, { events: [rock] }))

    renderApp('/')

    const article = await screen.findByRole('article', { name: 'Summer Rock Night' })
    expect(within(article).getByText('City Arena')).toBeInTheDocument()
    expect(within(article).getByText('Concert')).toBeInTheDocument()
    expect(within(article).getByText('₹25.00')).toBeInTheDocument()
    expect(within(article).getByText('12 seats left')).toBeInTheDocument()

    const url = searchUrl(fetchMock)
    expect(`${url.origin}${url.pathname}`).toBe(`${API_URL}/api/events/search`)
    expect([...url.searchParams.keys()]).toEqual([])
    expect(fetchCall(fetchMock).headers.get('Authorization')).toBe('Bearer my-token')
  })

  it('shows a loading state while events load', async () => {
    storeSession()
    mockPendingFetch()

    renderApp('/')

    expect(await screen.findByText(/loading events/i)).toBeInTheDocument()
  })

  it('shows an empty state when nothing matches', async () => {
    storeSession()
    mockFetch(jsonResponse(200, { events: [] }))

    renderApp('/')

    expect(await screen.findByText(/no events match/i)).toBeInTheDocument()
  })

  it('shows an error with a retry button when loading fails', async () => {
    storeSession()
    const event = makeEvent({ title: 'Back Again' })
    mockFetch(jsonResponse(500, { message: 'Internal server error' }), jsonResponse(200, { events: [event] }))
    const { user } = renderApp('/')

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findByRole('article', { name: 'Back Again' })).toBeInTheDocument()
  })

  it('logs out and explains when the session has expired', async () => {
    storeSession()
    mockFetch(jsonResponse(401, { message: 'Invalid or expired token' }))

    renderApp('/')

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByText(/session has expired/i)).toBeInTheDocument()
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })
})

describe('EventsPage: search and filters', () => {
  it('sends every filter to the search endpoint', async () => {
    storeSession()
    const fetchMock = mockFetch(
      jsonResponse(200, { events: [] }),
      jsonResponse(200, { events: [] }),
    )
    const { user } = renderApp('/')
    await screen.findByText(/no events match/i)

    await user.type(screen.getByLabelText(/event name/i), 'rock')
    await user.type(screen.getByLabelText(/venue/i), 'arena')
    await user.selectOptions(screen.getByLabelText(/category/i), 'CONCERT')
    fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: '2027-01-10' } })
    fireEvent.change(screen.getByLabelText(/to date/i), { target: { value: '2027-01-20' } })
    await user.type(screen.getByLabelText(/min price/i), '10')
    await user.type(screen.getByLabelText(/max price/i), '50.5')
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    await screen.findByText(/no events match/i)
    const params = Object.fromEntries(searchUrl(fetchMock, 1).searchParams)
    expect(params).toEqual({
      title: 'rock',
      venue: 'arena',
      category: 'CONCERT',
      from: startOfDayIso('2027-01-10'),
      to: endOfDayIso('2027-01-20'),
      minPriceCents: '1000',
      maxPriceCents: '5050',
    })
  })

  it('leaves out empty filters', async () => {
    storeSession()
    const fetchMock = mockFetch(
      jsonResponse(200, { events: [] }),
      jsonResponse(200, { events: [] }),
    )
    const { user } = renderApp('/')
    await screen.findByText(/no events match/i)

    await user.selectOptions(screen.getByLabelText(/category/i), 'SPORTS')
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    await screen.findByText(/no events match/i)
    expect(Object.fromEntries(searchUrl(fetchMock, 1).searchParams)).toEqual({
      category: 'SPORTS',
    })
  })

  it('clears all filters and searches again', async () => {
    storeSession()
    const fetchMock = mockFetch(
      jsonResponse(200, { events: [] }),
      jsonResponse(200, { events: [] }),
      jsonResponse(200, { events: [] }),
    )
    const { user } = renderApp('/')
    await screen.findByText(/no events match/i)
    await user.type(screen.getByLabelText(/event name/i), 'rock')
    await user.click(screen.getByRole('button', { name: /^search$/i }))
    await screen.findByText(/no events match/i)

    await user.click(screen.getByRole('button', { name: /clear filters/i }))

    await screen.findByText(/no events match/i)
    expect(screen.getByLabelText(/event name/i)).toHaveValue('')
    expect([...searchUrl(fetchMock, 2).searchParams.keys()]).toEqual([])
  })

  it.each([
    ['min price above max price', { min: '50', max: '10' }, /min price cannot be more than max/i],
    ['from date after to date', { from: '2027-02-01', to: '2027-01-01' }, /from date cannot be after/i],
  ])('rejects %s without calling the API', async (_label, input, message) => {
    storeSession()
    const fetchMock = mockFetch(jsonResponse(200, { events: [] }))
    const { user } = renderApp('/')
    await screen.findByText(/no events match/i)

    if ('min' in input) {
      await user.type(screen.getByLabelText(/min price/i), input.min)
      await user.type(screen.getByLabelText(/max price/i), input.max)
    } else {
      fireEvent.change(screen.getByLabelText(/from date/i), { target: { value: input.from } })
      fireEvent.change(screen.getByLabelText(/to date/i), { target: { value: input.to } })
    }
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('EventsPage: Book button', () => {
  it('is enabled for an upcoming event with seats', async () => {
    storeSession()
    mockFetch(jsonResponse(200, { events: [makeEvent({ title: 'Open Show', availableSeats: 3 })] }))
    renderApp('/')

    await screen.findByRole('article', { name: 'Open Show' })
    expect(within(card('Open Show')).getByRole('button', { name: 'Book' })).toBeEnabled()
  })

  it('is disabled and says so when the event is sold out', async () => {
    storeSession()
    mockFetch(jsonResponse(200, { events: [makeEvent({ title: 'Full Show', availableSeats: 0 })] }))
    renderApp('/')

    await screen.findByRole('article', { name: 'Full Show' })
    expect(within(card('Full Show')).getByRole('button', { name: 'Book' })).toBeDisabled()
    expect(within(card('Full Show')).getByText('Sold out')).toBeInTheDocument()
  })

  it('is disabled and says so when the event has already started', async () => {
    storeSession()
    mockFetch(
      jsonResponse(200, { events: [makeEvent({ title: 'Running Show', startsAt: daysFromNow(-0.01) })] }),
    )
    renderApp('/')

    await screen.findByRole('article', { name: 'Running Show' })
    expect(within(card('Running Show')).getByRole('button', { name: 'Book' })).toBeDisabled()
    expect(within(card('Running Show')).getByText('Already started')).toBeInTheDocument()
  })
})

describe('EventsPage: booking dialog', () => {
  const openDialog = async (event = makeEvent({ title: 'Summer Rock Night', availableSeats: 10 })) => {
    storeSession('my-token')
    const fetchMock = mockFetch(jsonResponse(200, { events: [event] }))
    const rendered = renderApp('/')
    await screen.findByRole('article', { name: event.title })
    await rendered.user.click(within(card(event.title)).getByRole('button', { name: 'Book' }))
    const dialog = screen.getByRole('dialog', { name: /book tickets/i })
    return { ...rendered, dialog, event, fetchMock }
  }

  it('opens for the chosen event with one ticket and its price', async () => {
    const { dialog } = await openDialog()

    expect(within(dialog).getByText('Summer Rock Night')).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/number of tickets/i)).toHaveValue(1)
    expect(within(dialog).getByText('₹25.00')).toBeInTheDocument()
    expect(within(dialog).getByText(/10 seats left/i)).toBeInTheDocument()
  })

  it('updates the total as the ticket count changes', async () => {
    const { dialog, user } = await openDialog()
    const input = within(dialog).getByLabelText(/number of tickets/i)

    await user.clear(input)
    await user.type(input, '3')

    expect(within(dialog).getByText('₹75.00')).toBeInTheDocument()
  })

  it('books the tickets, confirms, closes and refreshes the list', async () => {
    const event = makeEvent({ title: 'Summer Rock Night', availableSeats: 10 })
    const { dialog, user, fetchMock } = await openDialog(event)
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(201, {
          booking: { id: 'b1', eventId: event.id, quantity: 3, totalPriceCents: 7500, status: 'CONFIRMED' },
        }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { events: [{ ...event, availableSeats: 7 }] }))
    const input = within(dialog).getByLabelText(/number of tickets/i)

    await user.clear(input)
    await user.type(input, '3')
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booked 3 tickets for Summer Rock Night',
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await within(card('Summer Rock Night')).findByText('7 seats left')).toBeInTheDocument()

    const bookCall = fetchCall(fetchMock, 1)
    expect(bookCall.url).toBe(`${API_URL}/api/events/${event.id}/book`)
    expect(bookCall.method).toBe('POST')
    expect(bookCall.body).toEqual({ tickets: 3 })
    expect(bookCall.headers.get('Authorization')).toBe('Bearer my-token')
  })

  it.each([
    ['zero', '0'],
    ['more than the seats left', '11'],
    ['a fraction', '1.5'],
  ])('rejects %s without calling the API', async (_label, value) => {
    const { dialog, user, fetchMock } = await openDialog()
    const input = within(dialog).getByLabelText(/number of tickets/i)

    await user.clear(input)
    await user.type(input, value)
    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(await within(dialog).findByText(/choose between 1 and 10 tickets/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the server error and stays open when booking fails', async () => {
    const { dialog, user, fetchMock } = await openDialog()
    fetchMock.mockResolvedValueOnce(
      jsonResponse(409, { message: 'Not enough seats: only 1 available' }),
    )

    await user.click(within(dialog).getByRole('button', { name: /confirm booking/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Not enough seats: only 1 available',
    )
    expect(screen.getByRole('dialog', { name: /book tickets/i })).toBeInTheDocument()
  })

  it('closes with the Cancel button or Escape without booking', async () => {
    const { dialog, user, fetchMock } = await openDialog()

    await user.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(within(card('Summer Rock Night')).getByRole('button', { name: 'Book' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
