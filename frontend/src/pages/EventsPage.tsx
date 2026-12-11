import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { searchEvents, type EventItem, type EventSearchFilters } from '../api/events'
import { useAuth } from '../auth/useAuth'
import { BookingDialog } from '../components/events/BookingDialog'
import { EventCard } from '../components/events/EventCard'
import { EventFilters } from '../components/events/EventFilters'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ticketsLabel } from '../lib/format'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready' }

export function EventsPage() {
  const { request } = useAuth()
  const [filters, setFilters] = useState<EventSearchFilters>({})
  const [reloadKey, setReloadKey] = useState(0)
  const [events, setEvents] = useState<EventItem[]>([])
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [bookingFor, setBookingFor] = useState<EventItem | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false // drop responses from searches that were superseded
    searchEvents(request, filters)
      .then(({ events }) => {
        if (ignore) return
        setEvents(events)
        setLoad({ status: 'ready' })
      })
      .catch((error: unknown) => {
        if (ignore) return
        setLoad({
          status: 'error',
          message: error instanceof ApiError ? error.message : 'Could not load events.',
        })
      })
    return () => {
      ignore = true
    }
  }, [request, filters, reloadKey])

  // Loading is set here, in the handlers that start a search, not in the effect.
  const reload = () => {
    setLoad({ status: 'loading' })
    setReloadKey((key) => key + 1)
  }

  const handleSearch = (next: EventSearchFilters) => {
    setNotice(null)
    setLoad({ status: 'loading' })
    setFilters(next) // a new object always triggers a fresh search
  }

  const closeDialog = useCallback(() => setBookingFor(null), [])

  const handleBooked = (tickets: number) => {
    setNotice(`Booked ${ticketsLabel(tickets)} for ${bookingFor?.title}.`)
    setBookingFor(null)
    reload() // seat counts changed
  }

  // Keep showing the current list while a refresh is in flight.
  const showSpinner = load.status === 'loading' && events.length === 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Upcoming events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Find something to do and book your tickets in seconds.
          </p>
        </div>
        {load.status === 'ready' && (
          <p className="text-sm text-slate-500">
            {events.length === 1 ? '1 event' : `${events.length} events`}
          </p>
        )}
      </div>

      <EventFilters onSearch={handleSearch} busy={load.status === 'loading'} />

      {notice && <Alert tone="success">{notice}</Alert>}

      {load.status === 'error' ? (
        <Alert
          action={
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          }
        >
          {load.message}
        </Alert>
      ) : showSpinner ? (
        <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
          <span
            aria-hidden="true"
            className="size-5 animate-spin rounded-full border-2 border-indigo-500 border-r-transparent"
          />
          Loading events…
        </div>
      ) : load.status === 'ready' && events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="font-medium text-slate-900">No events match your filters</p>
          <p className="mt-1 text-sm text-slate-500">Try widening the dates or price range.</p>
        </div>
      ) : (
        <ul
          className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 ${
            load.status === 'loading' ? 'opacity-60 transition-opacity' : ''
          }`}
        >
          {events.map((event) => (
            <li key={event.id} className="flex">
              <EventCard event={event} onBook={setBookingFor} />
            </li>
          ))}
        </ul>
      )}

      {bookingFor && (
        <BookingDialog event={bookingFor} onClose={closeDialog} onBooked={handleBooked} />
      )}
    </div>
  )
}
