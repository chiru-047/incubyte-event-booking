import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { cancelBooking, fetchMyBookings, type MyBooking } from '../api/bookings'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { BookingCard } from '../components/bookings/BookingCard'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready' }

export function BookingsPage() {
  const { request } = useAuth()
  const [bookings, setBookings] = useState<MyBooking[]>([])
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [cancelling, setCancelling] = useState<MyBooking | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    fetchMyBookings(request)
      .then(({ bookings }) => {
        if (ignore) return
        setBookings(bookings)
        setLoad({ status: 'ready' })
      })
      .catch((error: unknown) => {
        if (ignore) return
        setLoad({
          status: 'error',
          message: error instanceof ApiError ? error.message : 'Could not load your bookings.',
        })
      })
    return () => {
      ignore = true
    }
  }, [request, reloadKey])

  const retry = () => {
    setLoad({ status: 'loading' })
    setReloadKey((key) => key + 1)
  }

  async function confirmCancel(booking: MyBooking) {
    await cancelBooking(request, booking.id)
    // The seats are released server-side; just mark the booking cancelled here.
    setBookings((current) =>
      current.map((b) => (b.id === booking.id ? { ...b, status: 'CANCELLED' } : b)),
    )
    setNotice(
      `Booking cancelled. ${booking.quantity === 1 ? '1 seat' : `${booking.quantity} seats`} released for ${booking.event.title}.`,
    )
    setCancelling(null)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My bookings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Your tickets, newest first. You can cancel until an event starts.
        </p>
      </div>

      {notice && <Alert tone="success">{notice}</Alert>}

      {load.status === 'error' ? (
        <Alert
          action={
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          }
        >
          {load.message}
        </Alert>
      ) : load.status === 'loading' ? (
        <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
          <span
            aria-hidden="true"
            className="size-5 animate-spin rounded-full border-2 border-indigo-500 border-r-transparent"
          />
          Loading your bookings…
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="font-medium text-slate-900">You have no bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">Find an event and book your first tickets.</p>
          <Link
            to="/"
            className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-500"
          >
            Browse events
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <BookingCard booking={booking} onCancel={setCancelling} />
            </li>
          ))}
        </ul>
      )}

      {cancelling && (
        <ConfirmDialog
          title="Cancel booking"
          confirmLabel="Yes, cancel booking"
          loadingLabel="Cancelling…"
          cancelLabel="Keep booking"
          onConfirm={() => confirmCancel(cancelling)}
          onClose={() => setCancelling(null)}
        >
          <p>
            Cancel your booking for <strong className="text-slate-900">{cancelling.event.title}</strong>
            ? {cancelling.quantity === 1 ? '1 seat' : `${cancelling.quantity} seats`} will be released.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
