import type { ReactNode } from 'react'

type Tone = 'error' | 'info' | 'success'

const TONES: Record<Tone, string> = {
  error: 'border-rose-200 bg-rose-50 text-rose-700',
  info: 'border-sky-200 bg-sky-50 text-sky-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
}

interface AlertProps {
  tone?: Tone
  children: ReactNode
  action?: ReactNode
}

// Errors are announced immediately (role="alert"); info and success
// messages politely (role="status").
export function Alert({ tone = 'error', children, action }: AlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm ${TONES[tone]}`}
    >
      <div>{children}</div>
      {action}
    </div>
  )
}
