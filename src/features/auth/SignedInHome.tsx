import type { Profile } from '../../types/profile'

type SignedInHomeProps = {
  email: string | undefined
  profile: Profile
}

const ROLE_LABELS = { employee: 'Employee', manager: 'Manager' } as const

// Placeholder for the logged-in area. Use-case features come in later pull requests.
export function SignedInHome({ email, profile }: SignedInHomeProps) {
  return (
    <section aria-labelledby="home-heading" className="max-w-2xl">
      <h1 id="home-heading" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        Welcome{profile.fullName ? `, ${profile.fullName}` : ''}
      </h1>

      <dl className="mt-6 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        <div className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
          <dt className="text-sm font-medium text-slate-600">Email</dt>
          <dd className="break-all text-slate-900 sm:col-span-2">{email ?? 'Not available'}</dd>
        </div>
        <div className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
          <dt className="text-sm font-medium text-slate-600">Department</dt>
          <dd className="text-slate-900 sm:col-span-2">{profile.departmentName ?? 'Not set'}</dd>
        </div>
        <div className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
          <dt className="text-sm font-medium text-slate-600">Role</dt>
          <dd className="text-slate-900 sm:col-span-2">{ROLE_LABELS[profile.role]}</dd>
        </div>
      </dl>

      <p className="mt-6 text-slate-700">
        {profile.role === 'manager'
          ? 'Reviewing use cases is coming soon.'
          : 'Submitting your AI use cases is coming soon.'}
      </p>
    </section>
  )
}
