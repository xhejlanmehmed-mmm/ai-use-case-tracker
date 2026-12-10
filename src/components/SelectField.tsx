import { useId, type SelectHTMLAttributes } from 'react'
import { FieldShell } from './FieldShell'
import { describedBy, fieldClasses } from './field-styles'

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & {
  label: string
  error?: string | null
  hint?: string
  placeholder: string
  options: { value: string; label: string }[]
}

export function SelectField({ label, error, hint, placeholder, options, ...selectProps }: SelectFieldProps) {
  const id = useId()
  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <select
        {...selectProps}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={fieldClasses(Boolean(error))}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  )
}
