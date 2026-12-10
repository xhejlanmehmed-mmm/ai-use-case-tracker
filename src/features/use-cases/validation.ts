import { AI_TOOLS, type AiTool } from '../../types/use-case'

// Friendly, instant checks only; the database CHECK constraints are the real rules.
export const TITLE_MAX_LENGTH = 200
export const PROBLEM_MAX_LENGTH = 5000

export function validateTitle(value: string): string | null {
  const title = value.trim()
  if (title.length === 0) return 'Enter a title.'
  if (title.length > TITLE_MAX_LENGTH) return `Use ${TITLE_MAX_LENGTH} characters or fewer.`
  return null
}

export function validateProblem(value: string): string | null {
  const problem = value.trim()
  if (problem.length === 0) return 'Describe the problem this solves.'
  if (problem.length > PROBLEM_MAX_LENGTH) return `Use ${PROBLEM_MAX_LENGTH} characters or fewer.`
  return null
}

export function isAiTool(value: string): value is AiTool {
  return (AI_TOOLS as readonly string[]).includes(value)
}

export function validateAiTool(value: string): string | null {
  return isAiTool(value) ? null : 'Choose the AI tool.'
}

export function validateDepartment(value: string): string | null {
  return value ? null : 'Choose a department.'
}

// Returns the number in `parsed` when valid, or an error message.
export function parseHours(value: string): { ok: true; hours: number } | { ok: false; message: string } {
  const text = value.trim()
  if (text.length === 0) return { ok: false, message: 'Enter the hours saved per week (0 is fine).' }
  const hours = Number(text)
  if (!Number.isFinite(hours)) return { ok: false, message: 'Enter a number, for example 2.5.' }
  if (hours < 0) return { ok: false, message: 'Hours cannot be negative.' }
  return { ok: true, hours }
}
