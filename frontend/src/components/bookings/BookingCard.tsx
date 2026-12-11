import { useId } from 'react'
import type { MyBooking } from '../../api/bookings'
import { canCancel, eventStarted } from '../../lib/bookings'
import { categoryLabel, formatDateTime, formatPrice, ticketsLabel } from '../../lib/format'
import { Button } from '../ui/Button'

interface BookingCardProps {
  booking: MyBooking
  onCancel: (booking: MyBooking) => void
}

export function BookingCard({ booking, onCancel }: BookingCardProps) {
  const titleId = useId()
  const { event } = booking
  const cancelled = booking.status === 'CANCELLED'
  const started = eventStarted(booking)

  return (
    <article
      aria-labelledby={titleId}
      className={`flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between ${
        cancelled ? 'opacity-75' : ''
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id={titleId} className="text-base font-semibold text-slate-900">
            {event.title}
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
              cancelled
                ? 'bg-slate-100 text-slate-600 ring-slate-200'
                : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            }`}
          >
            {cancelled ? 'Cancelled' : 'Confirmed'}
          </span>
        </div>

        <p className="mt-1.5 text-sm text-slate-600">
          <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
        </p>
        <p className="text-sm text-slate-600">{event.venue}</p>
        <p className="mt-1 text-xs text-slate-400">
          {categoryLabel(event.category)} · Booked {formatDateTime(booking.createdAt)}
        </p>
      </div>

      <div className="flex items-center justify-between gap-6 sm:flex-col sm:items-end sm:gap-1">
        <div className="sm:text-right">
          <p className="text-sm font-medium text-slate-900">{ticketsLabel(booking.quantity)}</p>
          <p className="text-lg font-semibold text-slate-900">{formatPrice(booking.totalPriceCents)}</p>
          <p className="text-xs text-slate-400">{formatPrice(booking.unitPriceCents)} each</p>
        </div>

        {canCancel(booking) ? (
          <Button
            variant="secondary"
            onClick={() => onCancel(booking)}
            aria-label={`Cancel booking for ${event.title}`}
          >
            Cancel
          </Button>
        ) : (
          !cancelled && started && <span className="text-sm text-slate-500">Event started</span>
        )}
      </div>
    </article>
  )
}
