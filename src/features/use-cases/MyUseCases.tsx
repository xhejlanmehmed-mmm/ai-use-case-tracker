import { useState } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { LoadingScreen } from '../../components/LoadingScreen'
import type { Profile } from '../../types/profile'
import type { UseCaseInput } from '../../types/use-case'
import { useDepartments } from '../auth/useDepartments'
import { UseCaseCard } from './UseCaseCard'
import { UseCaseForm } from './UseCaseForm'
import { createUseCase, deleteUseCase, updateUseCase, type MutationResult } from './use-cases-api'
import { useMyUseCases } from './useMyUseCases'

type MyUseCasesProps = {
  userId: string
  profile: Profile
}

// Which form is open: none, a new use case, or the use case with this id.
type FormMode = { kind: 'closed' } | { kind: 'new' } | { kind: 'edit'; id: string }

// The user's own use cases: submit, list, edit and delete. Managers see only their own
// here too; reviewing everyone's submissions is a separate screen.
export function MyUseCases({ userId, profile }: MyUseCasesProps) {
  const { state, reload, retry } = useMyUseCases(userId)
  const departments = useDepartments()
  const [mode, setMode] = useState<FormMode>({ kind: 'closed' })

  async function afterSave(pending: Promise<MutationResult>): Promise<MutationResult> {
    const result = await pending
    if (result.ok) {
      setMode({ kind: 'closed' })
      reload()
    }
    return result
  }

  const closeForm = () => setMode({ kind: 'closed' })

  function renderForm() {
    if (mode.kind === 'closed') return null
    if (departments.state.status === 'loading') return <LoadingScreen label="Loading departments…" />
    if (departments.state.status === 'error') {
      return (
        <div className="space-y-3">
          <FormAlert tone="error">{departments.state.message}</FormAlert>
          <Button type="button" variant="secondary" onClick={departments.retry}>
            Try again
          </Button>
        </div>
      )
    }
    const editing =
      mode.kind === 'edit' && state.status === 'ready'
        ? state.useCases.find((useCase) => useCase.id === mode.id)
        : undefined
    return (
      <UseCaseForm
        key={editing?.id ?? 'new'}
        departments={departments.state.departments}
        defaultDepartmentId={profile.departmentId}
        existing={editing}
        onCancel={closeForm}
        onSubmit={(input: UseCaseInput) =>
          afterSave(editing ? updateUseCase(editing.id, input) : createUseCase(input))
        }
      />
    )
  }

  return (
    <section aria-labelledby="use-cases-heading" className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="use-cases-heading" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My AI use cases
          </h1>
          <p className="mt-1 text-slate-700">
            {profile.fullName ? `${profile.fullName} · ` : ''}
            {profile.departmentName ?? 'No department'}
          </p>
        </div>
        {mode.kind === 'closed' && (
          <Button type="button" onClick={() => setMode({ kind: 'new' })}>
            Submit a use case
          </Button>
        )}
      </div>

      {renderForm()}

      {state.status === 'loading' && <LoadingScreen label="Loading your use cases…" />}

      {state.status === 'error' && (
        <div className="space-y-3">
          <FormAlert tone="error">{state.message}</FormAlert>
          <Button type="button" variant="secondary" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ready' && state.useCases.length === 0 && mode.kind === 'closed' && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium text-slate-900">You have not submitted any use cases yet.</p>
          <p className="mt-1 text-slate-700">
            Share how you use AI at work, and how many hours it saves you each week.
          </p>
        </div>
      )}

      {state.status === 'ready' && state.useCases.length > 0 && (
        <ul className="space-y-4">
          {state.useCases.map((useCase) => (
            <UseCaseCard
              key={useCase.id}
              useCase={useCase}
              onEdit={() => setMode({ kind: 'edit', id: useCase.id })}
              onDelete={async () => {
                const result = await deleteUseCase(useCase.id)
                if (result.ok) reload()
                return result
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
