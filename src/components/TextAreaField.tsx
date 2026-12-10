import { useId, type TextareaHTMLAttributes } from 'react'
import { FieldShell } from './FieldShell'
import { describedBy, fieldClasses } from './field-styles'

type TextAreaFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string
  error?: string | null
  hint?: string
}

export function TextAreaField({ label, error, hint, ...textareaProps }: TextAreaFieldProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <textarea
        {...textareaProps}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={fieldClasses(Boolean(error))}
      />
    </FieldShell>
  )
}
