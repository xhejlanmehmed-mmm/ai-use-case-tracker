import { AppShell } from './components/AppShell'
import { ConfigMessage } from './components/ConfigMessage'
import { LandingPage } from './features/auth/LandingPage'
import { configProblems } from './lib/supabase'

export function App() {
  return (
    <AppShell>
      {configProblems.length > 0 ? <ConfigMessage problems={configProblems} /> : <LandingPage />}
    </AppShell>
  )
}
