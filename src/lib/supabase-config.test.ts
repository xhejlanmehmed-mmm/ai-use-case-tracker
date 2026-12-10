import { describe, expect, it } from 'vitest'
import { readSupabaseConfig } from './supabase-config'

const b64url = (value: object) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const jwtWithRole = (role: string) => `${b64url({ alg: 'HS256' })}.${b64url({ role })}.signature`
const URL_OK = 'https://example.invalid'

describe('readSupabaseConfig', () => {
  it('reports both settings when nothing is set', () => {
    const result = readSupabaseConfig({})
    expect(result.ok).toBe(false)
    expect(!result.ok && result.problems).toHaveLength(2)
  })

  it('treats blank values as missing', () => {
    const result = readSupabaseConfig({ VITE_SUPABASE_URL: '  ', VITE_SUPABASE_ANON_KEY: '' })
    expect(!result.ok && result.problems).toHaveLength(2)
  })

  it('rejects an invalid or non-http URL', () => {
    for (const url of ['not a url', 'javascript:alert(1)']) {
      const result = readSupabaseConfig({ VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: jwtWithRole('anon') })
      expect(result.ok).toBe(false)
    }
  })

  it('accepts an anon JWT and a publishable key', () => {
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: jwtWithRole('anon') }).ok).toBe(true)
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: 'sb_publishable_x' }).ok).toBe(true)
  })

  it('refuses secret keys and never echoes them', () => {
    const secret = jwtWithRole('service_role')
    const result = readSupabaseConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: secret })
    expect(result.ok).toBe(false)
    expect(JSON.stringify(result)).not.toContain(secret)
    expect(readSupabaseConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: 'sb_secret_x' }).ok).toBe(false)
  })

  it('reduces a pasted API URL to its origin', () => {
    const result = readSupabaseConfig({
      VITE_SUPABASE_URL: 'https://abc.supabase.co/rest/v1/',
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_x',
    })
    expect(result.ok && result.url).toBe('https://abc.supabase.co')
  })
})
