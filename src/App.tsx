import { AppShell } from './components/AppShell'
import { ConfigMessage } from './components/ConfigMessage'
import { AuthProvider } from './context/AuthProvider'
import { AuthGate } from './features/auth/AuthGate'
import { UserMenu } from './features/auth/UserMenu'
import { configProblems } from './lib/supabase'

export function App() {
  // Without valid Supabase settings there is no client, so show the setup message
  // instead of the app (and never create the auth provider).
  if (configProblems.length > 0) {
    return (
      <AppShell>
        <ConfigMessage problems={configProblems} />
      </AppShell>
    )
  }

  return (
    <AuthProvider>
      <AppShell actions={<UserMenu />}>
        <AuthGate />
      </AppShell>
    </AuthProvider>
  )
}
