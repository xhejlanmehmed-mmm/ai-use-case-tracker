import { useState } from 'react'
import type { Profile } from '../types/profile'
import { AnalyticsPage } from '../features/analytics/AnalyticsPage'
import { ReviewPage } from '../features/review/ReviewPage'
import { MyUseCases } from '../features/use-cases/MyUseCases'

type SignedInAppProps = {
  userId: string
  profile: Profile
}

type View = 'review' | 'analytics' | 'mine'

const TABS: { view: View; label: string }[] = [
  { view: 'review', label: 'Review' },
  { view: 'analytics', label: 'Analytics' },
  { view: 'mine', label: 'My use cases' },
]

// Employees go straight to their own use cases. Managers also get the review screen.
// Hiding the tab is only a convenience: the database refuses anyone who is not a manager.
export function SignedInApp({ userId, profile }: SignedInAppProps) {
  const [view, setView] = useState<View>('review')

  if (profile.role !== 'manager') return <MyUseCases userId={userId} profile={profile} />

  return (
    <div className="space-y-6">
      <nav aria-label="Sections" className="flex gap-2 border-b border-slate-200">
        {TABS.map((tab) => (
          <button
            key={tab.view}
            type="button"
            onClick={() => setView(tab.view)}
            aria-current={view === tab.view ? 'page' : undefined}
            className={`-mb-px border-b-2 px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-fuchsia-600 ${
              view === tab.view
                ? 'border-fuchsia-600 text-fuchsia-700'
                : 'border-transparent text-slate-700 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {view === 'review' && <ReviewPage userId={userId} />}
      {view === 'analytics' && <AnalyticsPage />}
      {view === 'mine' && <MyUseCases userId={userId} profile={profile} />}
    </div>
  )
}
