import { useState, type FormEvent } from 'react'
import { Button } from '../../components/Button'
import { FormAlert } from '../../components/FormAlert'
import { SelectField } from '../../components/SelectField'
import { TextAreaField } from '../../components/TextAreaField'
import { TextField } from '../../components/TextField'
import { AI_TOOLS, type UseCase, type UseCaseInput } from '../../types/use-case'
import type { Department } from '../../types/profile'
import type { MutationResult } from './use-cases-api'
import {
  isAiTool,
  parseHours,
  PROBLEM_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  validateAiTool,
  validateDepartment,
  validateProblem,
  validateTitle,
} from './validation'

type UseCaseFormProps = {
  departments: Department[]
  // Pre-selected department for a new use case (the user's own).
  defaultDepartmentId: string | null
  // When set, the form edits this use case instead of creating one.
  existing?: UseCase
  onSubmit: (input: UseCaseInput) => Promise<MutationResult>
  onCancel: () => void
}

type FieldErrors = Partial<Record<'title' | 'problem' | 'aiTool' | 'department' | 'hours', string>>

export function UseCaseForm({ departments, defaultDepartmentId, existing, onSubmit, onCancel }: UseCaseFormProps) {
  const [title, setTitle] = useState(existing?.title ?? '')
  const [problem, setProblem] = useState(existing?.problem ?? '')
  const [aiTool, setAiTool] = useState<string>(existing?.aiTool ?? '')
  const [departmentId, setDepartmentId] = useState(existing?.departmentId ?? defaultDepartmentId ?? '')
  const [hours, setHours] = useState(existing ? String(existing.hoursSavedPerWeek) : '')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const parsedHours = parseHours(hours)
    const nextErrors: FieldErrors = {}
    const titleError = validateTitle(title)
    const problemError = validateProblem(problem)
    const toolError = validateAiTool(aiTool)
    const departmentError = validateDepartment(departmentId)
    if (titleError) nextErrors.title = titleError
    if (problemError) nextErrors.problem = problemError
    if (toolError) nextErrors.aiTool = toolError
    if (departmentError) nextErrors.department = departmentError
    if (!parsedHours.ok) nextErrors.hours = parsedHours.message
    setErrors(nextErrors)
    if (!parsedHours.ok || !isAiTool(aiTool) || Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    const result = await onSubmit({
      title,
      problem,
      aiTool,
      departmentId,
      hoursSavedPerWeek: parsedHours.hours,
    })
    // On success the parent closes the form, so only a failure needs handling here.
    if (!result.ok) {
      setFormError(result.message)
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <h2 className="text-lg font-semibold text-slate-900">
        {existing ? 'Edit use case' : 'Submit a use case'}
      </h2>
      {formError && <FormAlert tone="error">{formError}</FormAlert>}

      <TextField
        label="Title"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={TITLE_MAX_LENGTH}
        error={errors.title}
        disabled={submitting}
      />
      <TextAreaField
        label="Problem it solves"
        rows={4}
        value={problem}
        onChange={(event) => setProblem(event.target.value)}
        maxLength={PROBLEM_MAX_LENGTH}
        error={errors.problem}
        disabled={submitting}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="AI tool"
          placeholder="Select a tool"
          options={AI_TOOLS.map((tool) => ({ value: tool, label: tool }))}
          value={aiTool}
          onChange={(event) => setAiTool(event.target.value)}
          error={errors.aiTool}
          disabled={submitting}
        />
        <SelectField
          label="Department"
          placeholder="Select a department"
          options={departments.map((department) => ({ value: department.id, label: department.name }))}
          value={departmentId}
          onChange={(event) => setDepartmentId(event.target.value)}
          error={errors.department}
          disabled={submitting}
        />
      </div>
      <TextField
        label="Hours saved per week"
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={hours}
        onChange={(event) => setHours(event.target.value)}
        error={errors.hours}
        hint="Your best estimate. Use 0 if you are not sure yet."
        disabled={submitting}
      />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={submitting}>
          {submitting ? 'Saving…' : existing ? 'Save changes' : 'Submit use case'}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
