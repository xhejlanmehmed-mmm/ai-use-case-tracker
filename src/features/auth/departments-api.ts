import { requireSupabase } from '../../lib/supabase'
import type { Department } from '../../types/profile'
import { UNEXPECTED_ERROR_MESSAGE } from './auth-errors'

export type DepartmentsResult =
  | { status: 'ready'; departments: Department[] }
  | { status: 'error'; message: string }

// Only logged-in users can read departments (Row Level Security), so call this after login.
export async function fetchDepartments(): Promise<DepartmentsResult> {
  try {
    const { data, error } = await requireSupabase()
      .from('departments')
      .select('id, name')
      .order('name')
    if (error) return { status: 'error', message: `Could not load departments: ${error.message}` }

    const departments: Department[] = []
    for (const row of data as unknown[]) {
      if (typeof row === 'object' && row !== null && 'id' in row && 'name' in row) {
        const { id, name } = row
        if (typeof id === 'string' && typeof name === 'string') departments.push({ id, name })
      }
    }
    return { status: 'ready', departments }
  } catch {
    return { status: 'error', message: UNEXPECTED_ERROR_MESSAGE }
  }
}
