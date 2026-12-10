// Friendly, instant form checks. They improve the experience only: Supabase and the
// database enforce the real rules. Each function returns an error message or null.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const FULL_NAME_MAX_LENGTH = 200 // matches the profiles.full_name CHECK
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72 // Supabase Auth (bcrypt) limit

export function validateFullName(value: string): string | null {
  const name = value.trim()
  if (name.length === 0) return 'Enter your full name.'
  if (name.length > FULL_NAME_MAX_LENGTH) {
    return `Your name must be ${FULL_NAME_MAX_LENGTH} characters or fewer.`
  }
  return null
}

export function validateEmail(value: string): string | null {
  const email = value.trim()
  if (email.length === 0) return 'Enter your email address.'
  if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address.'
  return null
}

export function validateNewPassword(value: string): string | null {
  if (value.length === 0) return 'Choose a password.'
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return `Use at most ${PASSWORD_MAX_LENGTH} characters.`
  }
  return null
}

export function validateExistingPassword(value: string): string | null {
  return value.length === 0 ? 'Enter your password.' : null
}
