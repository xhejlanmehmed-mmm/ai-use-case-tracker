// The ONE place the Supabase client is created (see CLAUDE.md, section 3).
// Uses only the public anon/publishable key; the database enforces permissions
// with Row Level Security. If the settings are missing or invalid the client is
// not created and `configProblems` explains why, so the app shows a message
// instead of crashing.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readSupabaseConfig } from './supabase-config'

const config = readSupabaseConfig(import.meta.env)

export const configProblems: string[] = config.ok ? [] : config.problems

export const supabase = config.ok ? createClient(config.url, config.anonKey) : null

// For code that only runs below the configuration gate in App.tsx, where the
// client is guaranteed to exist. Throws a clear error if that is ever violated.
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check the setup message shown in the app.')
  }
  return supabase
}
