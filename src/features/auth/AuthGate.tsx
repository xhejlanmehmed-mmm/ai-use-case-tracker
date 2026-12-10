import { LoadingScreen } from '../../components/LoadingScreen'
import { useAuth } from '../../context/useAuth'
import { SignedInApp } from '../../routes/SignedInApp'
import { AuthPage } from './AuthPage'
import { DepartmentSetup } from './DepartmentSetup'
import { ProfileLoadError } from './ProfileLoadError'

// Chooses what to show based on who is logged in. This only decides which screen to
// display; what a user may actually read or change is enforced by the database.
export function AuthGate() {
  const { state } = useAuth()

  if (state.status === 'loading') return <LoadingScreen label="Checking your session…" />
  if (state.status === 'signed-out') return <AuthPage />

  const { user, profile: profileState } = state
  if (profileState.status === 'loading') return <LoadingScreen label="Loading your profile…" />
  if (profileState.status === 'error') return <ProfileLoadError message={profileState.message} />

  const { profile } = profileState
  if (profile.departmentId === null) {
    return <DepartmentSetup userId={user.id} fullName={profile.fullName} />
  }
  return <SignedInApp userId={user.id} profile={profile} />
}
