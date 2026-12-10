import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { SelectField } from '../../components/SelectField'
import { StatusBadge } from '../../components/StatusBadge'
import { TextAreaField } from '../../components/TextAreaField'
import {
  MANAGER_COMMENT_MAX_LENGTH,
  USE_CASE_STATUSES,
  type ReviewUseCase,
  type UseCaseStatus,
} from '../../types/use-case'
import type { MutationResult } from '../use-cases/use-cases-api'

type ReviewCardProps = {
  useCase: ReviewUseCase
  isOwn: boolean
  onSave: (status: UseCaseStatus, comment: string) => Promise<MutationResult>
}

export function ReviewCard({ useCase, isOwn, onSave }: ReviewCardProps) {
  const [status, setStatus] = useState<UseCaseStatus>(useCase.status)
  const [comment, setComment] = useState(useCase.managerComment ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const dirty = status !== useCase.status || comment.trim() !== (useCase.managerComment ?? '')
  const commentTooLong = comment.trim().length > MANAGER_COMMENT_MAX_LENGTH

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (commentTooLong) return
    setSaving(true)
    setError(null)
    setSaved(false)
    const result = await onSave(status, comment)
    setSaving(false)
    if (result.ok) setSaved(true)
    else setError(result.message)
  }

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold text-slate-900">{useCase.title}</h3>
          <p className="text-sm text-slate-600">
            {useCase.submitterName ?? 'Unknown submitter'}
            {isOwn ? ' (you)' : ''} · {new Date(useCase.createdAt).toLocaleDateString()}
          </p>
        </div>
        <StatusBadge status={useCase.status} />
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

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3 border-t border-slate-200 pt-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField
            label="Status"
            placeholder="Select a status"
            options={USE_CASE_STATUSES.map((value) => ({ value, label: value }))}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as UseCaseStatus)
              setSaved(false)
            }}
            disabled={saving}
          />
          <div className="sm:col-span-2">
            <TextAreaField
              label="Comment for the submitter"
              rows={2}
              value={comment}
              onChange={(event) => {
                setComment(event.target.value)
                setSaved(false)
              }}
              error={commentTooLong ? `Use ${MANAGER_COMMENT_MAX_LENGTH} characters or fewer.` : null}
              disabled={saving}
            />
          </div>
        </div>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {saved && <FormAlert tone="success">Review saved.</FormAlert>}
        <Button type="submit" loading={saving} disabled={!dirty || commentTooLong}>
          {saving ? 'Saving…' : 'Save review'}
        </Button>
      </form>
    </li>
  )
}
