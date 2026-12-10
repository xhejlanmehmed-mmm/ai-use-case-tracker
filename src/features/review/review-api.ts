// Supabase calls for the manager review screen. The database decides who may do this:
// only managers can read everyone's use cases or change status / manager_comment.
import { requireSupabase } from '../../lib/supabase'
import type { ReviewUseCase, UseCaseStatus } from '../../types/use-case'
import { UNEXPECTED_ERROR_MESSAGE } from '../auth/auth-errors'
import {
  isRecord,
  parseEmbeddedText,
  parseUseCase,
  USE_CASE_COLUMNS,
  type MutationResult,
} from '../use-cases/use-cases-api'

export type ReviewQueueResult =
  | { status: 'ready'; useCases: ReviewUseCase[] }
  | { status: 'error'; message: string }

function parseReviewUseCase(row: unknown): ReviewUseCase | null {
  const useCase = parseUseCase(row)
  if (!useCase || !isRecord(row) || typeof row.user_id !== 'string') return null
  return {
    ...useCase,
    userId: row.user_id,
    submitterName: parseEmbeddedText(row.profiles, 'full_name'),
  }
}

export async function fetchAllUseCases(): Promise<ReviewQueueResult> {
  try {
    const { data, error } = await requireSupabase()
      .from('use_cases')
      .select(`${USE_CASE_COLUMNS}, user_id, profiles(full_name)`)
      .order('created_at', { ascending: false })
    if (error) return { status: 'error', message: `Could not load use cases: ${error.message}` }
    const useCases = (data as unknown[]).flatMap((row) => {
      const parsed = parseReviewUseCase(row)
      return parsed ? [parsed] : []
    })
    return { status: 'ready', useCases }
  } catch {
    return { status: 'error', message: UNEXPECTED_ERROR_MESSAGE }
  }
}

// Sends ONLY status and manager_comment; nothing else about a use case can be changed
// by a reviewer. An empty comment is stored as NULL.
export async function saveReview(
  id: string,
  status: UseCaseStatus,
  comment: string,
): Promise<MutationResult> {
  try {
    const trimmed = comment.trim()
    const { data, error } = await requireSupabase()
      .from('use_cases')
      .update({ status, manager_comment: trimmed.length > 0 ? trimmed : null })
      .eq('id', id)
      .select('id')
    if (error) return { ok: false, message: `Could not save the review: ${error.message}` }
    if (data.length !== 1) {
      return { ok: false, message: 'This review could not be saved. Reload and try again.' }
    }
    return { ok: true }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}
