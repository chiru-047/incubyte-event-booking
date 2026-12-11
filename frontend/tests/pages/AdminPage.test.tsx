import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeEvent } from '../helpers/events'
import { API_URL, fetchCall, jsonResponse, mockFetch } from '../helpers/fetch'
import type { User } from '../../src/types'
import { demoUser, renderApp, storeSession } from '../helpers/render'

const adminUser: User = { ...demoUser, id: 'admin-1', name: 'Demo Admin', role: 'ADMIN' }

const card = (title: string) => screen.getByRole('article', { name: title })

const form = (dialog: HTMLElement) => ({
  code: within(dialog).getByLabelText(/^event code/i),
  title: within(dialog).getByLabelText(/^title/i),
  description: within(dialog).getByLabelText(/^description/i),
  category: within(dialog).getByLabelText(/^category/i),
  venue: within(dialog).getByLabelText(/^venue/i),
  startsAt: within(dialog).getByLabelText(/^starts at/i),
  seats: within(dialog).getByLabelText(/^total seats/i),
  price: within(dialog).getByLabelText(/^ticket price/i),
})

describe('Admin access', () => {
  it('shows the Admin link only to admins', async () => {
    storeSession('t', adminUser)
    mockFetch(jsonResponse(200, { events: [] }))
    renderApp('/')

    expect(await screen.findByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin')
  })

  it('hides the Admin link from regular users and keeps them out of /admin', async () => {
    storeSession()
    mockFetch(jsonResponse(200, { events: [] }))
    renderApp('/admin')

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /manage events/i })).not.toBeInTheDocument()
  })
})

describe('AdminPage: listing', () => {
  it('lists upcoming events with their code, seats and price', async () => {
    storeSession('admin-token', adminUser)
    const rock = makeEvent({
      title: 'Summer Rock Night',
      eventCode: 'EVT-ROCK',
      totalSeats: 500,
      availableSeats: 498,
      ticketPriceCents: 2500,
    })
    const fetchMock = mockFetch(jsonResponse(200, { events: [rock] }))

    renderApp('/admin')

    const article = await screen.findByRole('article', { name: 'Summer Rock Night' })
    expect(within(article).getByText('EVT-ROCK')).toBeInTheDocument()
    expect(within(article).getByText('498 / 500 seats left')).toBeInTheDocument()
    expect(within(article).getByText('₹25.00')).toBeInTheDocument()
    expect(fetchCall(fetchMock).url).toBe(`${API_URL}/api/events`)
    expect(fetchCall(fetchMock).headers.get('Authorization')).toBe('Bearer admin-token')
  })
})

describe('AdminPage: create', () => {
  const open = async (...extra: Response[]) => {
    storeSession('admin-token', adminUser)
    const fetchMock = mockFetch(jsonResponse(200, { events: [] }), ...extra)
    const rendered = renderApp('/admin')
    await screen.findByText(/no upcoming events/i)
    await rendered.user.click(screen.getByRole('button', { name: 'New event' }))
    const dialog = screen.getByRole('dialog', { name: 'New event' })
    return { ...rendered, fetchMock, dialog }
  }

  const fill = async (dialog: HTMLElement, user: ReturnType<typeof renderApp>['user']) => {
    const f = form(dialog)
    await user.type(f.code, 'EVT-NEW-1')
    await user.type(f.title, 'New Year Gala')
    await user.type(f.description, 'Countdown party')
    await user.selectOptions(f.category, 'THEATRE')
    await user.type(f.venue, 'Grand Hall')
    fireEvent.change(f.startsAt, { target: { value: '2027-03-15T19:30' } })
    await user.type(f.seats, '120')
    await user.type(f.price, '49.99')
  }

  it('creates an event, closes the dialog and refreshes the list', async () => {
    const created = makeEvent({ title: 'New Year Gala' })
    const { dialog, user, fetchMock } = await open(
      jsonResponse(201, { event: created }),
      jsonResponse(200, { events: [created] }),
    )

    await fill(dialog, user)
    await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/event created/i)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('article', { name: 'New Year Gala' })).toBeInTheDocument()

    const call = fetchCall(fetchMock, 1)
    expect(call.url).toBe(`${API_URL}/api/events`)
    expect(call.method).toBe('POST')
    expect(call.headers.get('Authorization')).toBe('Bearer admin-token')
    expect(call.body).toEqual({
      eventCode: 'EVT-NEW-1',
      title: 'New Year Gala',
      description: 'Countdown party',
      category: 'THEATRE',
      venue: 'Grand Hall',
      startsAt: new Date('2027-03-15T19:30').toISOString(),
      totalSeats: 120,
      ticketPriceCents: 4999,
    })
  })

  it('validates the form without calling the API', async () => {
    const { dialog, user, fetchMock } = await open()
    const f = form(dialog)
    await user.type(f.seats, '0')
    await user.type(f.price, '-5')

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

    expect(await within(dialog).findByText(/event code is required/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/title is required/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/description is required/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/venue is required/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/choose a start date and time/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/at least 1 seat/i)).toBeInTheDocument()
    expect(within(dialog).getByText(/enter a valid price/i)).toBeInTheDocument()
    expect(f.code).toHaveAttribute('aria-invalid', 'true')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the server error and stays open when the event code is taken', async () => {
    const { dialog, user, fetchMock } = await open()
    fetchMock.mockResolvedValueOnce(
      jsonResponse(409, { message: 'Event code "EVT-NEW-1" is already in use' }),
    )
    await fill(dialog, user)

    await user.click(within(dialog).getByRole('button', { name: 'Create event' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already in use/i)
    expect(screen.getByRole('dialog', { name: 'New event' })).toBeInTheDocument()
  })
})

describe('AdminPage: edit', () => {
  const rock = makeEvent({
    title: 'Summer Rock Night',
    eventCode: 'EVT-ROCK',
    description: 'Live rock',
    category: 'CONCERT',
    venue: 'City Arena',
    totalSeats: 500,
    availableSeats: 498,
    ticketPriceCents: 2500,
  })

  const open = async (...extra: Response[]) => {
    storeSession('admin-token', adminUser)
    const fetchMock = mockFetch(jsonResponse(200, { events: [rock] }), ...extra)
    const rendered = renderApp('/admin')
    await screen.findByRole('article', { name: 'Summer Rock Night' })
    await rendered.user.click(screen.getByRole('button', { name: 'Edit Summer Rock Night' }))
    const dialog = screen.getByRole('dialog', { name: 'Edit event' })
    return { ...rendered, fetchMock, dialog }
  }

  it('starts with the current values and keeps total seats read-only', async () => {
    const { dialog } = await open()
    const f = form(dialog)

    expect(f.code).toHaveValue('EVT-ROCK')
    expect(f.title).toHaveValue('Summer Rock Night')
    expect(f.description).toHaveValue('Live rock')
    expect(f.category).toHaveValue('CONCERT')
    expect(f.venue).toHaveValue('City Arena')
    expect(f.price).toHaveValue(25)
    expect(f.seats).toHaveValue(500)
    expect(f.seats).toBeDisabled()
  })

  it('sends only the changed fields and refreshes the list', async () => {
    const { dialog, user, fetchMock } = await open(
      jsonResponse(200, { event: { ...rock, title: 'Renamed Night', ticketPriceCents: 4000 } }),
      jsonResponse(200, { events: [{ ...rock, title: 'Renamed Night', ticketPriceCents: 4000 }] }),
    )
    const f = form(dialog)

    await user.clear(f.title)
    await user.type(f.title, 'Renamed Night')
    await user.clear(f.price)
    await user.type(f.price, '40')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/event updated/i)
    expect(await screen.findByRole('article', { name: 'Renamed Night' })).toBeInTheDocument()

    const call = fetchCall(fetchMock, 1)
    expect(call.url).toBe(`${API_URL}/api/events/${rock.id}`)
    expect(call.method).toBe('PUT')
    expect(call.body).toEqual({ title: 'Renamed Night', ticketPriceCents: 4000 })
  })

  it('does not call the API when nothing was changed', async () => {
    const { dialog, user, fetchMock } = await open()

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await within(dialog).findByText(/change at least one field/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows the server error when the new event code is already taken', async () => {
    const { dialog, user, fetchMock } = await open()
    fetchMock.mockResolvedValueOnce(jsonResponse(409, { message: 'Event code "EVT-X" is already in use' }))
    const f = form(dialog)

    await user.clear(f.code)
    await user.type(f.code, 'EVT-X')
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already in use/i)
  })
})

describe('AdminPage: add seats', () => {
  const rock = makeEvent({ title: 'Summer Rock Night', totalSeats: 100, availableSeats: 40 })

  const open = async (...extra: Response[]) => {
    storeSession('admin-token', adminUser)
    const fetchMock = mockFetch(jsonResponse(200, { events: [rock] }), ...extra)
    const rendered = renderApp('/admin')
    await screen.findByRole('article', { name: 'Summer Rock Night' })
    await rendered.user.click(screen.getByRole('button', { name: 'Add seats to Summer Rock Night' }))
    const dialog = screen.getByRole('dialog', { name: 'Add seats' })
    return { ...rendered, fetchMock, dialog }
  }

  it('adds seats, shows the new totals and refreshes the list', async () => {
    const { dialog, user, fetchMock } = await open(
      jsonResponse(200, { event: { ...rock, totalSeats: 150, availableSeats: 90 } }),
      jsonResponse(200, { events: [{ ...rock, totalSeats: 150, availableSeats: 90 }] }),
    )
    const input = within(dialog).getByLabelText(/seats to add/i)

    expect(within(dialog).getByText(/40 of 100 seats left/i)).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '50')
    expect(within(dialog).getByText(/150 seats in total/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/added 50 seats to summer rock night/i)
    expect(
      await within(card('Summer Rock Night')).findByText('90 / 150 seats left'),
    ).toBeInTheDocument()

    const call = fetchCall(fetchMock, 1)
    expect(call.url).toBe(`${API_URL}/api/events/${rock.id}/add-seats`)
    expect(call.method).toBe('POST')
    expect(call.body).toEqual({ seats: 50 })
    expect(call.headers.get('Authorization')).toBe('Bearer admin-token')
  })

  it.each([
    ['zero', '0'],
    ['a fraction', '2.5'],
    ['negative', '-5'],
  ])('rejects %s without calling the API', async (_label, value) => {
    const { dialog, user, fetchMock } = await open()
    const input = within(dialog).getByLabelText(/seats to add/i)

    await user.clear(input)
    await user.type(input, value)
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }))

    expect(await within(dialog).findByText(/whole number of seats/i)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('AdminPage: delete', () => {
  const rock = makeEvent({ title: 'Summer Rock Night' })

  const open = async (...extra: Response[]) => {
    storeSession('admin-token', adminUser)
    const fetchMock = mockFetch(jsonResponse(200, { events: [rock] }), ...extra)
    const rendered = renderApp('/admin')
    await screen.findByRole('article', { name: 'Summer Rock Night' })
    await rendered.user.click(screen.getByRole('button', { name: 'Delete Summer Rock Night' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete event' })
    return { ...rendered, fetchMock, dialog }
  }

  it('asks for confirmation, deletes the event and refreshes the list', async () => {
    const { dialog, user, fetchMock } = await open(
      jsonResponse(204),
      jsonResponse(200, { events: [] }),
    )

    expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/deleted summer rock night/i)
    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument()

    const call = fetchCall(fetchMock, 1)
    expect(call.url).toBe(`${API_URL}/api/events/${rock.id}`)
    expect(call.method).toBe('DELETE')
    expect(call.headers.get('Authorization')).toBe('Bearer admin-token')
  })

  it('shows the server error when the event has confirmed bookings', async () => {
    const { dialog, user, fetchMock } = await open()
    fetchMock.mockResolvedValueOnce(
      jsonResponse(409, {
        message: 'Event has confirmed bookings; they must be cancelled before it can be deleted',
      }),
    )

    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/confirmed bookings/i)
    expect(card('Summer Rock Night')).toBeInTheDocument()
  })

  it('does nothing when you cancel the dialog', async () => {
    const { dialog, user, fetchMock } = await open()

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
