// All Supabase calls for use cases live here (never inline in components).
// Row Level Security decides what a user may read or change; these functions only ask.
import { requireSupabase } from '../../lib/supabase'
import type { AiTool, UseCase, UseCaseInput, UseCaseStatus } from '../../types/use-case'
import { UNEXPECTED_ERROR_MESSAGE } from '../auth/auth-errors'
import { isAiTool } from './validation'

export type UseCasesResult =
  | { status: 'ready'; useCases: UseCase[] }
  | { status: 'error'; message: string }

export type MutationResult = { ok: true } | { ok: false; message: string }

const COLUMNS =
  'id, title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment, created_at, departments(name)'

const STATUSES: readonly string[] = ['Idea', 'Testing', 'In use', 'Rejected']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseDepartmentName(value: unknown): string | null {
  const department = Array.isArray(value) ? value[0] : value
  return isRecord(department) && typeof department.name === 'string' ? department.name : null
}

// Defensive parsing: a malformed row is skipped instead of crashing the screen.
function parseUseCase(row: unknown): UseCase | null {
  if (!isRecord(row)) return null
  const { id, title, problem, ai_tool, department_id, status, manager_comment, created_at } = row
  const hours = Number(row.hours_saved_per_week)
  if (
    typeof id !== 'string' ||
    typeof title !== 'string' ||
    typeof problem !== 'string' ||
    typeof ai_tool !== 'string' ||
    !isAiTool(ai_tool) ||
    typeof status !== 'string' ||
    !STATUSES.includes(status) ||
    typeof created_at !== 'string' ||
    !Number.isFinite(hours)
  ) {
    return null
  }
  return {
    id,
    title,
    problem,
    aiTool: ai_tool as AiTool,
    departmentId: typeof department_id === 'string' ? department_id : null,
    departmentName: parseDepartmentName(row.departments),
    hoursSavedPerWeek: hours,
    status: status as UseCaseStatus,
    managerComment: typeof manager_comment === 'string' ? manager_comment : null,
    createdAt: created_at,
  }
}

// Managers can read everyone's rows, so the list is filtered to the current user's own.
export async function fetchMyUseCases(userId: string): Promise<UseCasesResult> {
  try {
    const { data, error } = await requireSupabase()
      .from('use_cases')
      .select(COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (error) return { status: 'error', message: `Could not load your use cases: ${error.message}` }
    const useCases = (data as unknown[]).flatMap((row) => {
      const parsed = parseUseCase(row)
      return parsed ? [parsed] : []
    })
    return { status: 'ready', useCases }
  } catch {
    return { status: 'error', message: UNEXPECTED_ERROR_MESSAGE }
  }
}

// Status and manager comment are deliberately not sent: the database starts every
// new row as "Idea" with no comment.
export async function createUseCase(input: UseCaseInput): Promise<MutationResult> {
  try {
    const { error } = await requireSupabase().from('use_cases').insert({
      title: input.title.trim(),
      problem: input.problem.trim(),
      ai_tool: input.aiTool,
      department_id: input.departmentId,
      hours_saved_per_week: input.hoursSavedPerWeek,
    })
    return error ? { ok: false, message: `Could not save: ${error.message}` } : { ok: true }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}

export async function updateUseCase(id: string, input: UseCaseInput): Promise<MutationResult> {
  try {
    const { data, error } = await requireSupabase()
      .from('use_cases')
      .update({
        title: input.title.trim(),
        problem: input.problem.trim(),
        ai_tool: input.aiTool,
        department_id: input.departmentId,
        hours_saved_per_week: input.hoursSavedPerWeek,
      })
      .eq('id', id)
      .select('id')
    if (error) return { ok: false, message: `Could not save: ${error.message}` }
    // RLS hides rows silently: zero rows updated means it is gone or not yours.
    if (data.length !== 1) return { ok: false, message: 'This use case could not be updated. Reload and try again.' }
    return { ok: true }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}

export async function deleteUseCase(id: string): Promise<MutationResult> {
  try {
    const { data, error } = await requireSupabase().from('use_cases').delete().eq('id', id).select('id')
    if (error) return { ok: false, message: `Could not delete: ${error.message}` }
    if (data.length !== 1) return { ok: false, message: 'This use case could not be deleted. Reload and try again.' }
    return { ok: true }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}
