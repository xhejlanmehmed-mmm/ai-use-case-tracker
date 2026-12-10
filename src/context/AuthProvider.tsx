import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { fetchProfile, type ProfileResult } from '../features/auth/profile-api'
import { signOut } from '../features/auth/auth-api'
import { requireSupabase } from '../lib/supabase'
import { AuthContext, type AuthContextValue, type AuthState, type ProfileState } from './auth-context'

type AuthProviderProps = {
  children: ReactNode
}

// A loaded profile result, tagged with the request it answers.
type LoadedProfile = { key: string; result: ProfileResult }

export function AuthProvider({ children }: AuthProviderProps) {
  // undefined = still checking, null = signed out, Session = signed in.
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [loaded, setLoaded] = useState<LoadedProfile | null>(null)
  const [reloadCount, setReloadCount] = useState(0)

  // Single source of truth for the session. The callback only stores it: it must not
  // await other Supabase calls (that can deadlock). Supabase fires INITIAL_SESSION
  // right after subscribing, so signed-out visitors resolve here too.
  useEffect(() => {
    const { data } = requireSupabase().auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  // Identifies "this user, this reload". A result for any other key is ignored, so
  // the profile of a previously signed-in user can never be shown.
  const requestKey = userId ? `${userId}:${reloadCount}` : null

  // Load the profile (including the role) from the database for the current user.
  useEffect(() => {
    if (!userId || !requestKey) return
    let cancelled = false
    void fetchProfile(userId).then((result) => {
      if (!cancelled) setLoaded({ key: requestKey, result })
    })
    return () => {
      cancelled = true
    }
  }, [userId, requestKey])

  const refreshProfile = useCallback(() => setReloadCount((count) => count + 1), [])

  const value = useMemo<AuthContextValue>(() => {
    let state: AuthState
    if (session === undefined) {
      state = { status: 'loading' }
    } else if (session === null) {
      state = { status: 'signed-out' }
    } else {
      const profile: ProfileState =
        loaded !== null && loaded.key === requestKey ? loaded.result : { status: 'loading' }
      state = { status: 'signed-in', user: session.user, profile }
    }
    return { state, refreshProfile, signOut }
  }, [session, loaded, requestKey, refreshProfile])

  return <AuthContext value={value}>{children}</AuthContext>
}
