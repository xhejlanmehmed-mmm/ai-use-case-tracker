import { createContext } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '../types/profile'

export type ProfileState =
  | { status: 'loading' }
  | { status: 'ready'; profile: Profile }
  | { status: 'error'; message: string }

export type AuthState =
  | { status: 'loading' } // checking for an existing session
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User; profile: ProfileState }

export type AuthContextValue = {
  state: AuthState
  // Reloads the signed-in user's profile (e.g. after choosing a department).
  refreshProfile: () => void
  // Returns an error message, or null on success.
  signOut: () => Promise<string | null>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
