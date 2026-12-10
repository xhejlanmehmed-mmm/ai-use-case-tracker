import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { LoadingScreen } from '../../components/LoadingScreen'
import { useAuth } from '../../context/useAuth'
import { saveDepartment } from './profile-api'
import { useDepartments } from './useDepartments'

type DepartmentSetupProps = {
  userId: string
  fullName: string | null
}

// Step 2 of sign-up. Departments are only readable by logged-in users, so the choice
// is made right after the account exists, before the user reaches the app.
export function DepartmentSetup({ userId, fullName }: DepartmentSetupProps) {
  const { refreshProfile } = useAuth()
  const { state, retry } = useDepartments()
  const [departmentId, setDepartmentId] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    if (!departmentId) {
      setFieldError('Choose your department.')
      return
    }
    setFieldError(null)

    setSubmitting(true)
    const result = await saveDepartment(userId, departmentId)
    if (!result.ok) {
      setFormError(result.message)
      setSubmitting(false)
      return
    }
    // Reloading the profile moves the user on to the app.
    refreshProfile()
  }

  return (
    <section
      aria-labelledby="department-heading"
      className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <h1 id="department-heading" className="text-xl font-semibold text-slate-900">
        {fullName ? `Welcome, ${fullName}` : 'Welcome'}
      </h1>
      <p className="mt-1 text-slate-700">One last step: which department do you work in?</p>

      <div className="mt-6">
        {state.status === 'loading' && <LoadingScreen label="Loading departments…" />}

        {state.status === 'error' && (
          <div className="space-y-4">
            <FormAlert tone="error">{state.message}</FormAlert>
            <Button type="button" variant="secondary" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {state.status === 'ready' && state.departments.length === 0 && (
          <FormAlert tone="error">
            No departments are available yet. Please ask an administrator to add them.
          </FormAlert>
        )}

        {state.status === 'ready' && state.departments.length > 0 && (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && <FormAlert tone="error">{formError}</FormAlert>}

            <div>
              <label htmlFor="department" className="block text-sm font-medium text-slate-800">
                Department
              </label>
              <select
                id="department"
                name="department"
                value={departmentId}
                onChange={(event) => setDepartmentId(event.target.value)}
                disabled={submitting}
                aria-invalid={fieldError ? true : undefined}
                aria-describedby={fieldError ? 'department-error' : undefined}
                className={`mt-1 block w-full rounded-md border bg-white px-3 py-2 text-slate-900 focus:outline-2 focus:outline-offset-0 focus:outline-fuchsia-600 disabled:cursor-not-allowed disabled:bg-slate-100 ${
                  fieldError ? 'border-red-600' : 'border-slate-300'
                }`}
              >
                <option value="">Select your department</option>
                {state.departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
              {fieldError && (
                <p id="department-error" className="mt-1 text-sm font-medium text-red-700">
                  {fieldError}
                </p>
              )}
            </div>

            <Button type="submit" loading={submitting} fullWidth>
              {submitting ? 'Saving…' : 'Continue'}
            </Button>
          </form>
        )}
      </div>
    </section>
  )
}
