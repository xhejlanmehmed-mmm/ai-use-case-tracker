import { useState } from 'react'
import { LoginForm } from './LoginForm'
import { SignUpForm } from './SignUpForm'

type Mode = 'login' | 'signup'

// Shown to visitors who are not logged in: intro text plus a log in / sign up card.
export function AuthPage() {
  const [mode, setMode] = useState<Mode>('login')

  return (
    <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
      <section
        aria-labelledby="landing-heading"
        className="rounded-2xl bg-fuchsia-700 p-6 text-white shadow-sm sm:p-8"
      >
        <h1
          id="landing-heading"
          className="text-3xl font-bold tracking-tight text-white sm:text-4xl"
        >
          Turn AI experiments into time saved
        </h1>
        <p className="mt-4 text-lg text-fuchsia-50">
          Share the ways you use AI at work, and see which ideas are paying off across the company.
        </p>

        <dl className="mt-8 space-y-5">
          <div>
            <dt className="font-semibold text-white">For employees</dt>
            <dd className="mt-1 text-fuchsia-50">
              Submit a use case: the problem, the AI tool you used, your department, and how many
              hours it saves each week.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-white">For managers</dt>
            <dd className="mt-1 text-fuchsia-50">
              Review every submission, update its status, leave a comment, and see the total impact.
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="auth-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h2 id="auth-heading" className="text-xl font-semibold text-slate-900">
          {mode === 'login' ? 'Log in' : 'Create your account'}
        </h2>
        <div className="mt-6">
          {mode === 'login' ? (
            <LoginForm onSwitchToSignUp={() => setMode('signup')} />
          ) : (
            <SignUpForm onSwitchToLogin={() => setMode('login')} />
          )}
        </div>
      </section>
    </div>
  )
}
