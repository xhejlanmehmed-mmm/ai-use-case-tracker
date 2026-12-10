import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

// Every test runs against an in-memory fake instead of the real Supabase project.
vi.mock('../lib/supabase', async () => await import('./fake-supabase'))

beforeEach(async () => {
  const { fake } = await import('./fake-supabase')
  fake.reset()
})
afterEach(() => cleanup())
