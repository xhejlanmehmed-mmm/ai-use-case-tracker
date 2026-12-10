// All calls to Supabase Auth live here (never inline in components).
import { requireSupabase } from '../../lib/supabase'
import { describeAuthError, UNEXPECTED_ERROR_MESSAGE } from './auth-errors'

export type SignInResult = { ok: true } | { ok: false; message: string }

export type SignUpResult =
  | { ok: true; emailConfirmationRequired: boolean }
  | { ok: false; message: string }

export async function signIn(email: string, password: string): Promise<SignInResult> {
  try {
    const { error } = await requireSupabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    return error ? { ok: false, message: describeAuthError(error) } : { ok: true }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}

type SignUpInput = {
  fullName: string
  email: string
  password: string
}

// Only full_name is sent as metadata. A role is NEVER sent or accepted: the database
// trigger creates every new profile as an employee.
export async function signUp({ fullName, email, password }: SignUpInput): Promise<SignUpResult> {
  try {
    const { data, error } = await requireSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: window.location.origin,
      },
    })
    if (error) return { ok: false, message: describeAuthError(error) }
    // No session means the project requires email confirmation first.
    return { ok: true, emailConfirmationRequired: data.session === null }
  } catch {
    return { ok: false, message: UNEXPECTED_ERROR_MESSAGE }
  }
}

// Returns an error message, or null on success.
// scope 'local' removes this device's session BEFORE the network request, so logging out
// never hangs on a slow or blocked request (the default 'global' scope waits for the server
// first). The server still revokes this device's refresh token.
export async function signOut(): Promise<string | null> {
  try {
    const { error } = await requireSupabase().auth.signOut({ scope: 'local' })
    return error ? describeAuthError(error) : null
  } catch {
    return UNEXPECTED_ERROR_MESSAGE
  }
}
