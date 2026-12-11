import { useId } from 'react'
import type { Category, EventItem } from '../../api/events'
import { hasStarted } from '../../lib/events'
import { categoryLabel, formatDateTime, formatPrice, seatsLeftLabel } from '../../lib/format'
import { Button } from '../ui/Button'

const CATEGORY_STYLES: Record<Category, string> = {
  CONCERT: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200',
  CONFERENCE: 'bg-sky-50 text-sky-700 ring-sky-200',
  SPORTS: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  THEATRE: 'bg-amber-50 text-amber-800 ring-amber-200',
}

interface EventCardProps {
  event: EventItem
  onBook: (event: EventItem) => void
}

export function EventCard({ event, onBook }: EventCardProps) {
  const titleId = useId()
  const started = hasStarted(event)
  const soldOut = event.availableSeats <= 0
  const status = started ? 'Already started' : seatsLeftLabel(event.availableSeats)
  const lowStock = !started && !soldOut && event.availableSeats <= 10

  return (
    <article
      aria-labelledby={titleId}
      className="flex w-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${CATEGORY_STYLES[event.category]}`}
        >
          {categoryLabel(event.category)}
        </span>
        <span className="text-lg font-semibold text-slate-900">
          {formatPrice(event.ticketPriceCents)}
        </span>
      </div>

      <h3 id={titleId} className="mt-3 text-base font-semibold leading-snug text-slate-900">
        {event.title}
      </h3>

      <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
        <div className="flex gap-2">
          <dt className="sr-only">Date</dt>
          <dd>
            <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time>
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Venue</dt>
          <dd>{event.venue}</dd>
        </div>
      </dl>

      <p className="mt-3 line-clamp-2 text-sm text-slate-500">{event.description}</p>

      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <span
          className={`text-sm font-medium ${
            started || soldOut ? 'text-rose-600' : lowStock ? 'text-amber-600' : 'text-emerald-700'
          }`}
        >
          {status}
        </span>
        <Button onClick={() => onBook(event)} disabled={started || soldOut}>
          Book
        </Button>
      </div>
    </article>
  )
}
