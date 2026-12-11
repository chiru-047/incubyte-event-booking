import { useId, useState, type FormEvent } from 'react'
import { bookEvent, type EventItem } from '../../api/events'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/useAuth'
import { formatDateTime, formatPrice, seatsLeftLabel } from '../../lib/format'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

interface BookingDialogProps {
  event: EventItem
  onClose: () => void
  onBooked: (tickets: number) => void
}

function parseTickets(value: string, max: number): number | null {
  const tickets = Number(value)
  return value.trim() !== '' && Number.isInteger(tickets) && tickets >= 1 && tickets <= max
    ? tickets
    : null
}

export function BookingDialog({ event, onClose, onBooked }: BookingDialogProps) {
  const { request } = useAuth()
  const inputId = useId()
  const [value, setValue] = useState('1')
  const [inputError, setInputError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const max = event.availableSeats
  const tickets = parseTickets(value, max)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError(null)
    if (tickets === null) {
      setInputError(`Choose between 1 and ${max} tickets`)
      return
    }

    setSubmitting(true)
    try {
      await bookEvent(request, event.id, tickets)
      onBooked(tickets)
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Booking failed. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Book tickets" onClose={onClose} dismissible={!submitting}>
      <div className="mt-3 rounded-xl bg-slate-50 p-4">
        <p className="font-medium text-slate-900">{event.title}</p>
        <p className="mt-1 text-sm text-slate-500">
          {formatDateTime(event.startsAt)} · {event.venue}
        </p>
        <p className="mt-2 text-sm text-slate-600">
          {formatPrice(event.ticketPriceCents)} per ticket · {seatsLeftLabel(max)}
        </p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        {serverError && <Alert>{serverError}</Alert>}

        <div>
          <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
            Number of tickets
          </label>
          <input
            id={inputId}
            type="number"
            min={1}
            max={max}
            step={1}
            inputMode="numeric"
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setInputError(null)
            }}
            aria-invalid={inputError ? true : undefined}
            aria-describedby={inputError ? `${inputId}-error` : undefined}
            className="mt-1.5 block w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 aria-invalid:border-rose-400"
          />
          {inputError && (
            <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-rose-600">
              {inputError}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="text-sm text-slate-600">Total</span>
          <span className="text-lg font-semibold text-slate-900">
            {tickets === null ? '—' : formatPrice(tickets * event.ticketPriceCents)}
          </span>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} loadingText="Booking…">
            Confirm booking
          </Button>
        </div>
      </form>
    </Modal>
  )
}
