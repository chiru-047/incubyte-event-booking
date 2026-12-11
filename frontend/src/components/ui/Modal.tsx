import { useEffect, useId, type ReactNode } from 'react'

interface ModalProps {
  title: string
  onClose: () => void
  // Set false while a request is in flight so the dialog cannot be dismissed.
  dismissible?: boolean
  size?: 'md' | 'lg'
  children: ReactNode
}

// Accessible dialog shell: backdrop click and Escape close it, and it is
// announced by its title. Bottom sheet on phones, centered on larger screens.
export function Modal({ title, onClose, dismissible = true, size = 'md', children }: ModalProps) {
  const titleId = useId()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && dismissible) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, dismissible])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={() => dismissible && onClose()}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative max-h-full w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-xl ${
          size === 'lg' ? 'max-w-xl' : 'max-w-md'
        }`}
      >
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        {children}
      </div>
    </div>
  )
}
