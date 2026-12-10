import { useState } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import type { UseCase, UseCaseStatus } from '../../types/use-case'
import type { MutationResult } from './use-cases-api'

const STATUS_CLASSES: Record<UseCaseStatus, string> = {
  Idea: 'bg-slate-100 text-slate-800',
  Testing: 'bg-amber-100 text-amber-900',
  'In use': 'bg-green-100 text-green-900',
  Rejected: 'bg-red-100 text-red-900',
}

type UseCaseCardProps = {
  useCase: UseCase
  onEdit: () => void
  onDelete: () => Promise<MutationResult>
}

export function UseCaseCard({ useCase, onEdit, onDelete }: UseCaseCardProps) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    setDeleting(true)
    setError(null)
    const result = await onDelete()
    // On success the card disappears when the list reloads.
    if (!result.ok) {
      setError(result.message)
      setDeleting(false)
      setConfirming(false)
    }
  }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 break-words text-lg font-semibold text-slate-900">{useCase.title}</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${STATUS_CLASSES[useCase.status]}`}>
          {useCase.status}
        </span>
      </div>

      <p className="mt-2 whitespace-pre-wrap break-words text-slate-700">{useCase.problem}</p>

      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-700">
        <div className="flex gap-1">
          <dt className="font-medium">Tool:</dt>
          <dd>{useCase.aiTool}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-medium">Department:</dt>
          <dd>{useCase.departmentName ?? 'Not set'}</dd>
        </div>
        <div className="flex gap-1">
          <dt className="font-medium">Hours saved / week:</dt>
          <dd>{useCase.hoursSavedPerWeek}</dd>
        </div>
      </dl>

      {useCase.managerComment && (
        <div className="mt-3 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm text-indigo-950">
          <p className="font-medium">Manager comment</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{useCase.managerComment}</p>
        </div>
      )}

      {error && (
        <div className="mt-3">
          <FormAlert tone="error">{error}</FormAlert>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {confirming ? (
          <>
            <span className="text-sm font-medium text-slate-800">Delete this use case?</span>
            <Button type="button" onClick={handleDelete} loading={deleting} className="!bg-red-700 hover:!bg-red-800">
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirming(false)} disabled={deleting}>
              Keep it
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="secondary" onClick={onEdit}>
              Edit
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirming(true)}>
              Delete
            </Button>
          </>
        )}
      </div>
    </li>
  )
}
