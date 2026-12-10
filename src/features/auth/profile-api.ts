import { requireSupabase } from '../../lib/supabase'
import type { Profile, Role } from '../../types/profile'
import { UNEXPECTED_ERROR_MESSAGE } from './auth-errors'

export type ProfileResult =
  | { status: 'ready'; profile: Profile }
  | { status: 'error'; message: string }

function isRole(value: unknown): value is Role {
  return value === 'employee' || value === 'manager'
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

// `departments` is the embedded row from the foreign key (an object, or null).
function readDepartmentName(value: unknown): string | null {
  const department = Array.isArray(value) ? value[0] : value
  if (typeof department === 'object' && department !== null && 'name' in department) {
    return asString(department.name)
  }
  return null
}

function parseProfile(row: unknown): Profile | null {
  if (typeof row !== 'object' || row === null) return null
  if (!('id' in row) || !('role' in row)) return null
  const id = asString(row.id)
  if (id === null || !isRole(row.role)) return null

  return {
    id,
    role: row.role,
    fullName: 'full_name' in row ? asString(row.full_name) : null,
    departmentId: 'department_id' in row ? asString(row.department_id) : null,
    departmentName: 'departments' in row ? readDepartmentName(row.departments) : null,
  }
}

// The role is read from the profiles table only, never from user metadata.
export async function fetchProfile(userId: string): Promise<ProfileResult> {
  try {
    const { data, error } = await requireSupabase()
      .from('profiles')
      .select('id, full_name, role, department_id, departments(name)')
      .eq('id', userId)
      .maybeSingle()
    if (error) return { status: 'error', message: `Could not load your profile: ${error.message}` }

    const profile = parseProfile(data)
    if (!profile) {
      return { status: 'error', message: 'Your profile could not be found. Please contact support.' }
    }
    return { status: 'ready', profile }
  } catch {
    return { status: 'error', message: UNEXPECTED_ERROR_MESSAGE }
  }
}

export type SaveDepartmentResult = { ok: true } | { ok: false; message: string }

// The database only lets users change full_name and department_id on their own row.
export async function saveDepartment(
  userId: string,
  departmentId: string,
): Promise<SaveDepartmentResult> {
  try {
    const { data, error } = await requireSupabase()
      .from('profiles')
      .update({ department_id: departmentId })
      .eq('id', userId)
      .select('id')
    if (error) return { ok: false, message: `Could not save your department: ${error.message}` }
    if (!data || data.length !== 1) {
      return { ok: false, message: 'Could not save your department. Please try again.' }
    }
    return { ok: true }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}
