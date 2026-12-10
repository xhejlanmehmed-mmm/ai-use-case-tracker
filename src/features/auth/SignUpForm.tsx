import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { TextField } from '../../components/TextField'
import { signUp } from './auth-api'
import {
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validateFullName,
  validateNewPassword,
} from './validation'

type SignUpFormProps = {
  onSwitchToLogin: () => void
}

type FieldErrors = {
  fullName: string | null
  email: string | null
  password: string | null
}

const NO_ERRORS: FieldErrors = { fullName: null, email: null, password: null }

export function SignUpForm({ onSwitchToLogin }: SignUpFormProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>(NO_ERRORS)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validateNewPassword(password),
    }
    setFieldErrors(errors)
    setFormError(null)
    if (errors.fullName || errors.email || errors.password) return

    setSubmitting(true)
    const result = await signUp({ fullName, email, password })
    if (!result.ok) {
      setFormError(result.message)
      setSubmitting(false)
      return
    }
    if (result.emailConfirmationRequired) {
      setConfirmationSentTo(email.trim())
      setSubmitting(false)
    }
    // Otherwise a session already exists: the auth listener switches screens.
  }

  if (confirmationSentTo) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success">
          <p className="font-medium">Check your email</p>
          <p className="mt-1">
            If <strong>{confirmationSentTo}</strong> can be registered, we sent a confirmation link
            there. Open it, then log in to finish setting up your account.
          </p>
        </FormAlert>
        <Button type="button" variant="secondary" onClick={onSwitchToLogin} fullWidth>
          Back to log in
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}

      <TextField
        label="Full name"
        name="name"
        type="text"
        autoComplete="name"
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        error={fieldErrors.fullName}
        disabled={submitting}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldErrors.email}
        disabled={submitting}
      />
      <TextField
        label="Password"
        name="new-password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        disabled={submitting}
      />

      <p className="text-sm text-slate-600">
        Next you will choose your department. New accounts are always created as employees.
      </p>

      <Button type="submit" loading={submitting} fullWidth>
        {submitting ? 'Creating account…' : 'Create account'}
      </Button>

      <p className="text-center text-sm text-slate-700">
        Already have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          disabled={submitting}
          className="font-medium text-fuchsia-700 underline underline-offset-2 hover:text-fuchsia-900 disabled:cursor-not-allowed disabled:text-slate-500"
        >
          Log in
        </button>
      </p>
    </form>
  )
}
