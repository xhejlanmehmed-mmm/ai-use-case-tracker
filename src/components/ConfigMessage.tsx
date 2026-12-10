import { SUPABASE_ANON_KEY_VAR, SUPABASE_URL_VAR } from '../lib/supabase-config'

type ConfigMessageProps = {
  problems: string[]
}

export function ConfigMessage({ problems }: ConfigMessageProps) {
  return (
    <section
      aria-labelledby="config-heading"
      className="mx-auto max-w-2xl rounded-xl border border-amber-300 bg-amber-50 p-6 sm:p-8"
    >
      <h1 id="config-heading" className="text-xl font-semibold text-amber-950">
        Setup needed: connect the app to Supabase
      </h1>
      <p className="mt-2 text-slate-800">
        The app cannot start yet because its Supabase settings are not complete:
      </p>

      <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-900">
        {problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>

      <h2 className="mt-6 text-base font-semibold text-amber-950">How to fix it</h2>
      <ol className="mt-2 list-decimal space-y-2 pl-5 text-slate-800">
        <li>
          Copy <code className="rounded bg-white px-1.5 py-0.5 text-sm">.env.example</code> to a new
          file named <code className="rounded bg-white px-1.5 py-0.5 text-sm">.env</code>.
        </li>
        <li>
          In the Supabase dashboard open <strong>Project Settings → API</strong> and copy the project
          URL into <code className="rounded bg-white px-1.5 py-0.5 text-sm">{SUPABASE_URL_VAR}</code>{' '}
          and the public anon/publishable key into{' '}
          <code className="rounded bg-white px-1.5 py-0.5 text-sm">{SUPABASE_ANON_KEY_VAR}</code>.
        </li>
        <li>Stop and restart the dev server so it picks up the new values.</li>
      </ol>

      <p className="mt-6 rounded-md border border-amber-300 bg-white p-3 text-sm text-slate-800">
        <strong>Never</strong> use the <code>service_role</code> / secret key here. It would give every
        visitor full access to your database. The <code>.env</code> file is ignored by Git and must
        never be committed.
      </p>
    </section>
  )
}
