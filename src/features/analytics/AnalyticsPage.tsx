import { useMemo } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { LoadingScreen } from '../../components/LoadingScreen'
import { useReviewQueue } from '../review/useReviewQueue'
import { formatHours, groupByDepartment, groupByStatus, groupByTool, summarize } from './analytics-calc'
import { BarList } from './BarList'
import { StatTile } from './StatTile'

// Manager screen: totals and breakdowns of every submission. It reads the same data as
// the review screen; the database only returns everyone's rows to managers.
export function AnalyticsPage() {
  const { state, retry } = useReviewQueue()

  const stats = useMemo(() => {
    if (state.status !== 'ready') return null
    return {
      summary: summarize(state.useCases),
      byDepartment: groupByDepartment(state.useCases),
      byTool: groupByTool(state.useCases),
      byStatus: groupByStatus(state.useCases),
    }
  }, [state])

  return (
    <section aria-labelledby="analytics-heading" className="max-w-4xl space-y-6">
      <div>
        <h1 id="analytics-heading" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Analytics
        </h1>
        <p className="mt-1 text-slate-700">Hours employees estimate AI saves them each week.</p>
      </div>

      {state.status === 'loading' && <LoadingScreen label="Loading analytics…" />}

      {state.status === 'error' && (
        <div className="space-y-3">
          <FormAlert tone="error">{state.message}</FormAlert>
          <Button type="button" variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {stats && stats.summary.count === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-slate-900">No use cases have been submitted yet.</p>
          <p className="mt-1 text-slate-700">Analytics will appear once employees submit some.</p>
        </div>
      )}

      {stats && stats.summary.count > 0 && (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            <StatTile
              label="Hours saved per week"
              value={formatHours(stats.summary.hours)}
              note={`${formatHours(stats.summary.hoursInUse)} h from use cases already in use`}
            />
            <StatTile label="Use cases" value={String(stats.summary.count)} />
            <StatTile label="Employees contributing" value={String(stats.summary.contributors)} />
          </dl>
          <div className="grid gap-4 md:grid-cols-2">
            <BarList title="By department" groups={stats.byDepartment} />
            <BarList title="By AI tool" groups={stats.byTool} />
            <BarList title="By status" groups={stats.byStatus} />
          </div>
        </>
      )}
    </section>
  )
}
