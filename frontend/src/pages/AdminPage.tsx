import { useEffect, useId, useState } from 'react'
import { ApiError } from '../api/client'
import { deleteEvent, listEvents, type EventItem } from '../api/events'
import { useAuth } from '../auth/useAuth'
import { AddSeatsDialog } from '../components/admin/AddSeatsDialog'
import { EventFormDialog } from '../components/admin/EventFormDialog'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { categoryLabel, formatDateTime, formatPrice } from '../lib/format'

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready' }

// Which dialog is open, and for which event.
type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; event: EventItem }
  | { kind: 'seats'; event: EventItem }
  | { kind: 'delete'; event: EventItem }

function AdminEventRow({
  event,
  onAction,
}: {
  event: EventItem
  onAction: (dialog: Dialog) => void
}) {
  const titleId = useId()

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id={titleId} className="text-base font-semibold text-slate-900">
            {event.title}
          </h3>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
            {event.eventCode}
          </span>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">
          <time dateTime={event.startsAt}>{formatDateTime(event.startsAt)}</time> · {event.venue}
        </p>
        <p className="mt-1 text-xs text-slate-400">{categoryLabel(event.category)}</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        <div className="sm:text-right">
          <p className="text-lg font-semibold text-slate-900">{formatPrice(event.ticketPriceCents)}</p>
          <p className="text-sm text-slate-500">
            {event.availableSeats} / {event.totalSeats} seats left
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => onAction({ kind: 'edit', event })}
            aria-label={`Edit ${event.title}`}
          >
            Edit
          </Button>
          <Button
            variant="secondary"
            onClick={() => onAction({ kind: 'seats', event })}
            aria-label={`Add seats to ${event.title}`}
          >
            Add seats
          </Button>
          <Button
            variant="secondary"
            onClick={() => onAction({ kind: 'delete', event })}
            aria-label={`Delete ${event.title}`}
            className="text-rose-600"
          >
            Delete
          </Button>
        </div>
      </div>
    </article>
  )
}

export function AdminPage() {
  const { request } = useAuth()
  const [events, setEvents] = useState<EventItem[]>([])
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    listEvents(request)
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
  }, [request, reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  const retry = () => {
    setLoad({ status: 'loading' })
    reload()
  }

  // Close the dialog, say what happened and refresh the list.
  const finish = (message: string) => {
    setDialog(null)
    setNotice(message)
    reload()
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Manage events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, edit and remove upcoming events, and open more seats.
          </p>
        </div>
        <Button onClick={() => setDialog({ kind: 'create' })}>New event</Button>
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
          Loading events…
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="font-medium text-slate-900">No upcoming events</p>
          <p className="mt-1 text-sm text-slate-500">Create one to get started.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {events.map((event) => (
            <li key={event.id}>
              <AdminEventRow event={event} onAction={setDialog} />
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === 'create' && <EventFormDialog onClose={closeDialog} onSaved={finish} />}
      {dialog?.kind === 'edit' && (
        <EventFormDialog event={dialog.event} onClose={closeDialog} onSaved={finish} />
      )}
      {dialog?.kind === 'seats' && (
        <AddSeatsDialog
          event={dialog.event}
          onClose={closeDialog}
          onAdded={(seats) =>
            finish(
              `Added ${seats === 1 ? '1 seat' : `${seats} seats`} to ${dialog.event.title}.`,
            )
          }
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete event"
          confirmLabel="Delete event"
          loadingLabel="Deleting…"
          onConfirm={async () => {
            await deleteEvent(request, dialog.event.id)
            finish(`Deleted ${dialog.event.title}.`)
          }}
          onClose={closeDialog}
        >
          <p>
            Delete <strong className="text-slate-900">{dialog.event.title}</strong>? This cannot be
            undone. Events with confirmed bookings cannot be deleted.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
