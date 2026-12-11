import { useState, type ReactNode } from 'react'
import { ApiError } from '../../api/client'
import { Alert } from './Alert'
import { Button } from './Button'
import { Modal } from './Modal'

interface ConfirmDialogProps {
  title: string
  children: ReactNode
  confirmLabel: string
  loadingLabel: string
  cancelLabel?: string
  // Runs when confirmed. Throw (e.g. an ApiError) to show the message here
  // and keep the dialog open; on success the caller closes it.
  onConfirm: () => Promise<void>
  onClose: () => void
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  loadingLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    setError(null)
    setSubmitting(true)
    try {
      await onConfirm()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  return (
    <Modal title={title} onClose={onClose} dismissible={!submitting}>
      <div className="mt-3 space-y-4">
        <div className="text-sm text-slate-600">{children}</div>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={handleConfirm}
            loading={submitting}
            loadingText={loadingLabel}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
