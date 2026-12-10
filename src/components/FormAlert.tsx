import type { ReactNode } from 'react'

type FormAlertProps = {
  tone: 'error' | 'success'
  children: ReactNode
}

const TONE_CLASSES = {
  error: 'border-red-300 bg-red-50 text-red-900',
  success: 'border-green-300 bg-green-50 text-green-900',
} as const

export function FormAlert({ tone, children }: FormAlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-3 py-2 text-sm ${TONE_CLASSES[tone]}`}
    >
      {children}
    </div>
  )
}
