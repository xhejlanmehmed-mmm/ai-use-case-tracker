// Reads and validates the Supabase settings for the browser.
// Pure function (no Supabase import) so it is easy to reason about and test.

export const SUPABASE_URL_VAR = 'VITE_SUPABASE_URL'
export const SUPABASE_ANON_KEY_VAR = 'VITE_SUPABASE_ANON_KEY'

export type SupabaseConfig =
  | { ok: true; url: string; anonKey: string }
  | { ok: false; problems: string[] }

type Env = Readonly<Record<string, string | undefined>>

function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

// Supabase keys are either JWTs (their payload has a "role" claim) or the newer
// "sb_publishable_..." / "sb_secret_..." strings. A secret key in browser code
// would give every visitor full database access, so we refuse to use one.
function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true

  const parts = key.split('.')
  if (parts.length !== 3) return false
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload: unknown = JSON.parse(atob(base64))
    return (
      typeof payload === 'object' &&
      payload !== null &&
      'role' in payload &&
      payload.role === 'service_role'
    )
  } catch {
    return false
  }
}

export function readSupabaseConfig(env: Env): SupabaseConfig {
  const url = env[SUPABASE_URL_VAR]?.trim() ?? ''
  const anonKey = env[SUPABASE_ANON_KEY_VAR]?.trim() ?? ''
  const problems: string[] = []

  if (!url) {
    problems.push(`${SUPABASE_URL_VAR} is missing.`)
  } else if (!isHttpUrl(url)) {
    problems.push(`${SUPABASE_URL_VAR} is not a valid http(s) URL.`)
  }

  if (!anonKey) {
    problems.push(`${SUPABASE_ANON_KEY_VAR} is missing.`)
  } else if (isSecretKey(anonKey)) {
    problems.push(
      `${SUPABASE_ANON_KEY_VAR} looks like a secret (service_role) key. ` +
        'Use only the public anon/publishable key.',
    )
  }

  return problems.length > 0 ? { ok: false, problems } : { ok: true, url, anonKey }
}
