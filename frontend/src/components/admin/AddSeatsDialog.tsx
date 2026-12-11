import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { addSeats, type EventItem } from '../../api/events'
import { useAuth } from '../../auth/useAuth'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

interface AddSeatsDialogProps {
  event: EventItem
  onClose: () => void
  onAdded: (seats: number) => void
}

function parseSeats(value: string): number | null {
  const text = value.trim()
  return /^\d+$/.test(text) && Number(text) >= 1 ? Number(text) : null
}

export function AddSeatsDialog({ event, onClose, onAdded }: AddSeatsDialogProps) {
  const { request } = useAuth()
  const inputId = useId()
  const [value, setValue] = useState('10')
  const [inputError, setInputError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const seats = parseSeats(value)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError(null)
    if (seats === null) {
      setInputError('Enter a whole number of seats, at least 1.')
      return
    }

    setSubmitting(true)
    try {
      await addSeats(request, event.id, seats)
      onAdded(seats)
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Could not add seats.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title="Add seats" onClose={onClose} dismissible={!submitting}>
      <div className="mt-3 rounded-xl bg-slate-50 p-4">
        <p className="font-medium text-slate-900">{event.title}</p>
        <p className="mt-1 text-sm text-slate-600">
          {event.availableSeats} of {event.totalSeats} seats left
        </p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        {serverError && <Alert>{serverError}</Alert>}

        <div>
          <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
            Seats to add
          </label>
          <input
            id={inputId}
            type="number"
            min={1}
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
          {inputError ? (
            <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-rose-600">
              {inputError}
            </p>
          ) : (
            seats !== null && (
              <p className="mt-1.5 text-xs text-slate-500">
                {event.totalSeats + seats} seats in total after this change.
              </p>
            )
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} loadingText="Adding…">
            Add seats
          </Button>
        </div>
      </form>
    </Modal>
  )
}
