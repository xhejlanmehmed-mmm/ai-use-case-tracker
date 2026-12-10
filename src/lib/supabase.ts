// The ONE place the Supabase client is created (see CLAUDE.md, section 3).
// Uses only the public anon/publishable key; the database enforces permissions
// with Row Level Security. If the settings are missing or invalid the client is
// not created and `configProblems` explains why, so the app shows a message
// instead of crashing.
import { createClient } from '@supabase/supabase-js'
import { readSupabaseConfig } from './supabase-config'

const config = readSupabaseConfig(import.meta.env)

export const configProblems: string[] = config.ok ? [] : config.problems

export const supabase = config.ok ? createClient(config.url, config.anonKey) : null
