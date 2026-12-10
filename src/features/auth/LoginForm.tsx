import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { TextField } from '../../components/TextField'
import { signIn } from './auth-api'
import { validateEmail, validateExistingPassword } from './validation'

type LoginFormProps = {
  onSwitchToSignUp: () => void
}

type FieldErrors = {
  email: string | null
  password: string | null
}

export function LoginForm({ onSwitchToSignUp }: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({ email: null, password: null })
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = { email: validateEmail(email), password: validateExistingPassword(password) }
    setFieldErrors(errors)
    setFormError(null)
    if (errors.email || errors.password) return

    setSubmitting(true)
    const result = await signIn(email, password)
    if (!result.ok) {
      setFormError(result.message)
      setSubmitting(false)
    }
    // On success the auth listener switches screens and this form goes away.
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}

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
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password}
        disabled={submitting}
      />

      <Button type="submit" loading={submitting} fullWidth>
        {submitting ? 'Logging in…' : 'Log in'}
      </Button>

      <p className="text-center text-sm text-slate-700">
        New here?{' '}
        <button
          type="button"
          onClick={onSwitchToSignUp}
          disabled={submitting}
          className="font-medium text-fuchsia-700 underline underline-offset-2 hover:text-fuchsia-900 disabled:cursor-not-allowed disabled:text-slate-500"
        >
          Create an account
        </button>
      </p>
    </form>
  )
}
