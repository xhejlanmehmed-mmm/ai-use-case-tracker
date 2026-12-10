import { useMemo, useState } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { LoadingScreen } from '../../components/LoadingScreen'
import { SelectField } from '../../components/SelectField'
import { TextField } from '../../components/TextField'
import { USE_CASE_STATUSES, type UseCaseStatus } from '../../types/use-case'
import { useDepartments } from '../auth/useDepartments'
import { saveReview } from './review-api'
import { EMPTY_FILTERS, filterUseCases, NO_DEPARTMENT, totalHours, type ReviewFilters } from './review-filters'
import { ReviewCard } from './ReviewCard'
import { useReviewQueue } from './useReviewQueue'

type ReviewPageProps = {
  userId: string
}

// Manager screen: every submission, with a status and comment form on each. The UI is
// only shown to managers, but the database is what refuses everyone else.
export function ReviewPage({ userId }: ReviewPageProps) {
  const { state, retry, applyReview } = useReviewQueue()
  const departments = useDepartments()
  const [filters, setFilters] = useState<ReviewFilters>(EMPTY_FILTERS)

  const visible = useMemo(
    () => (state.status === 'ready' ? filterUseCases(state.useCases, filters) : []),
    [state, filters],
  )

  const departmentOptions = [
    ...(departments.state.status === 'ready'
      ? departments.state.departments.map((department) => ({ value: department.id, label: department.name }))
      : []),
    { value: NO_DEPARTMENT, label: 'No department' },
  ]

  async function handleSave(id: string, status: UseCaseStatus, comment: string) {
    const result = await saveReview(id, status, comment)
    if (result.ok) {
      const trimmed = comment.trim()
      applyReview(id, { status, managerComment: trimmed.length > 0 ? trimmed : null })
    }
    return result
  }

  return (
    <section aria-labelledby="review-heading" className="max-w-4xl space-y-6">
      <div>
        <h1 id="review-heading" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Review use cases
        </h1>
        <p className="mt-1 text-slate-700">
          Set a status and leave a comment on any submission.
        </p>
      </div>

      {state.status === 'loading' && <LoadingScreen label="Loading use cases…" />}

      {state.status === 'error' && (
        <div className="space-y-3">
          <FormAlert tone="error">{state.message}</FormAlert>
          <Button type="button" variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && state.useCases.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-slate-900">No use cases have been submitted yet.</p>
        </div>
      )}

      {state.status === 'ready' && state.useCases.length > 0 && (
        <>
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
            <SelectField
              label="Status"
              placeholder="All statuses"
              options={USE_CASE_STATUSES.map((value) => ({ value, label: value }))}
              value={filters.status}
              onChange={(event) => setFilters({ ...filters, status: event.target.value as UseCaseStatus | '' })}
            />
            <SelectField
              label="Department"
              placeholder="All departments"
              options={departmentOptions}
              value={filters.departmentId}
              onChange={(event) => setFilters({ ...filters, departmentId: event.target.value })}
            />
            <TextField
              label="Search"
              type="search"
              placeholder="Title, problem or name"
              value={filters.search}
              onChange={(event) => setFilters({ ...filters, search: event.target.value })}
            />
          </div>

          <p aria-live="polite" className="text-sm text-slate-700">
            Showing {visible.length} of {state.useCases.length} use cases ·{' '}
            {totalHours(visible)} hours saved per week
          </p>

          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-medium text-slate-900">No use cases match these filters.</p>
              <div className="mt-3">
                <Button type="button" variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                  Clear filters
                </Button>
              </div>
            </div>
          ) : (
            <ul className="space-y-4">
              {visible.map((useCase) => (
                <ReviewCard
                  key={useCase.id}
                  useCase={useCase}
                  isOwn={useCase.userId === userId}
                  onSave={(status, comment) => handleSave(useCase.id, status, comment)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
