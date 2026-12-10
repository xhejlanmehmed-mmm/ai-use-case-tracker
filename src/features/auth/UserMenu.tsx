import { useState } from 'react'
import { Button } from '../../components/Button'
import { useAuth } from '../../context/useAuth'

const ROLE_LABELS = { employee: 'Employee', manager: 'Manager' } as const

// Shown in the header for logged-in users: who they are, their role, and Log out.
export function UserMenu() {
  const { state, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (state.status !== 'signed-in') return null

  const profile = state.profile.status === 'ready' ? state.profile.profile : null
  const displayName = profile?.fullName ?? state.user.email ?? 'Signed in'

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    const message = await signOut()
    // This component stays mounted while logged out (it just renders nothing), so the
    // busy flag must always be reset, or the next login would show a spinning button.
    setSigningOut(false)
    if (message) setError(message)
    // On success the auth listener switches to the log in screen.
  }

  return (
    <div className="flex items-center gap-3">
      <div className="hidden min-w-0 text-right sm:block">
        <p className="truncate text-sm font-medium text-slate-900">{displayName}</p>
        {profile && <p className="text-xs text-slate-600">{ROLE_LABELS[profile.role]}</p>}
      </div>
      <Button type="button" variant="secondary" loading={signingOut} onClick={handleSignOut}>
        Log out
      </Button>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
