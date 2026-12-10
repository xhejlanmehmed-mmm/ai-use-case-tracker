// Types for the only environment variables the browser app reads.
// Only variables prefixed with VITE_ are exposed to the browser, so never
// put a secret in one of them.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
