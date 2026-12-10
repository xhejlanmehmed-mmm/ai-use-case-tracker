import type { AuthError } from '@supabase/supabase-js'

// Turns a Supabase Auth error into text a person can act on. Unknown errors fall
// back to Supabase's own message. Never include passwords or keys here.
export function describeAuthError(error: AuthError): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Incorrect email or password.'
    case 'email_not_confirmed':
      return 'Please confirm your email address first. Check your inbox for the confirmation link.'
    case 'user_already_exists':
    case 'email_exists':
      return 'An account with this email already exists. Try logging in instead.'
    case 'weak_password':
      return 'That password is too weak. Choose a longer or less common password.'
    case 'email_address_invalid':
      return 'That email address is not accepted. Check it and try again.'
    case 'signup_disabled':
      return 'Sign-ups are currently turned off.'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many attempts. Please wait a few minutes and try again.'
  }

  if (error.name === 'AuthRetryableFetchError') {
    return 'Could not reach the server. Check your internet connection and try again.'
  }
  return error.message || 'Something went wrong. Please try again.'
}

export const UNEXPECTED_ERROR_MESSAGE = 'Something went wrong. Please try again.'
