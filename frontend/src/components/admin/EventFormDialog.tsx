import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { CATEGORIES, createEvent, updateEvent, type EventItem } from '../../api/events'
import { useAuth } from '../../auth/useAuth'
import {
  EMPTY_EVENT_FORM,
  formFromEvent,
  toCreatePayload,
  toUpdatePayload,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from '../../lib/eventForm'
import { CURRENCY_SYMBOL } from '../../lib/format'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { SelectField } from '../ui/SelectField'
import { TextAreaField } from '../ui/TextAreaField'
import { TextField } from '../ui/TextField'

interface EventFormDialogProps {
  // The event to edit; omit to create a new one.
  event?: EventItem
  onClose: () => void
  onSaved: (message: string) => void
}

export function EventFormDialog({ event, onClose, onSaved }: EventFormDialogProps) {
  const { request } = useAuth()
  const mode = event ? 'edit' : 'create'
  const [initial] = useState<EventFormValues>(() => (event ? formFromEvent(event) : EMPTY_EVENT_FORM))
  const [values, setValues] = useState<EventFormValues>(initial)
  const [errors, setErrors] = useState<EventFormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (field: keyof EventFormValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFormError(null)

    const found = validateEventForm(values, mode)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }

    setSubmitting(true)
    try {
      if (event) {
        const changes = toUpdatePayload(values, initial)
        if (Object.keys(changes).length === 0) {
          setFormError('Change at least one field to save.')
          setSubmitting(false)
          return
        }
        await updateEvent(request, event.id, changes)
        onSaved('Event updated.')
      } else {
        await createEvent(request, toCreatePayload(values))
        onSaved('Event created.')
      }
    } catch (error) {
      if (error instanceof ApiError) {
        const known = Object.keys(EMPTY_EVENT_FORM)
        const fieldErrors = Object.fromEntries(
          Object.entries(error.fieldErrors).filter(([field]) => known.includes(field)),
        )
        if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors)
        else setFormError(error.message)
      } else {
        setFormError('Something went wrong. Please try again.')
      }
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={event ? 'Edit event' : 'New event'}
      onClose={onClose}
      dismissible={!submitting}
      size="lg"
    >
      <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
        {formError && <Alert>{formError}</Alert>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Event code"
            value={values.eventCode}
            onChange={(e) => set('eventCode')(e.target.value)}
            error={errors.eventCode}
            hint="Unique, e.g. EVT-2027-001"
          />
          <TextField
            label="Title"
            value={values.title}
            onChange={(e) => set('title')(e.target.value)}
            error={errors.title}
          />
        </div>

        <TextAreaField
          label="Description"
          value={values.description}
          onChange={(e) => set('description')(e.target.value)}
          error={errors.description}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Category"
            value={values.category}
            onChange={(e) => set('category')(e.target.value)}
            error={errors.category}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Venue"
            value={values.venue}
            onChange={(e) => set('venue')(e.target.value)}
            error={errors.venue}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField
            label="Starts at"
            type="datetime-local"
            value={values.startsAt}
            onChange={(e) => set('startsAt')(e.target.value)}
            error={errors.startsAt}
          />
          <TextField
            label="Total seats"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={values.totalSeats}
            onChange={(e) => set('totalSeats')(e.target.value)}
            error={errors.totalSeats}
            disabled={mode === 'edit'}
            hint={mode === 'edit' ? 'Use “Add seats” to change this.' : undefined}
          />
          <TextField
            label={`Ticket price (${CURRENCY_SYMBOL})`}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={values.price}
            onChange={(e) => set('price')(e.target.value)}
            error={errors.price}
          />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={submitting}
            loadingText={event ? 'Saving…' : 'Creating…'}
          >
            {event ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
