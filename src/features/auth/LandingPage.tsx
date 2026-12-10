// Landing / sign-in placeholder. Authentication is NOT implemented yet:
// the form below is intentionally disabled and sends nothing anywhere.
export function LandingPage() {
  return (
    <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
      <section aria-labelledby="landing-heading">
        <h1
          id="landing-heading"
          className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
        >
          Turn AI experiments into time saved
        </h1>
        <p className="mt-4 text-lg text-slate-700">
          Share the ways you use AI at work, and see which ideas are paying off across the company.
        </p>

        <dl className="mt-8 space-y-5">
          <div>
            <dt className="font-semibold text-slate-900">For employees</dt>
            <dd className="mt-1 text-slate-700">
              Submit a use case: the problem, the AI tool you used, your department, and how many
              hours it saves each week.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">For managers</dt>
            <dd className="mt-1 text-slate-700">
              Review every submission, update its status, leave a comment, and see the total impact.
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="signin-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h2 id="signin-heading" className="text-xl font-semibold text-slate-900">
          Sign in
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Sign-in is coming soon. This form is a placeholder and does not work yet.
        </p>

        <form className="mt-6 space-y-4" onSubmit={(event) => event.preventDefault()}>
          <fieldset disabled className="space-y-4">
            <legend className="sr-only">Sign in with email and password</legend>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-800">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className="mt-1 block w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-slate-900 placeholder:text-slate-500 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-800">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                className="mt-1 block w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-slate-900 disabled:cursor-not-allowed"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-indigo-600 px-4 py-2 font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              Sign in (not available yet)
            </button>
          </fieldset>
        </form>
      </section>
    </div>
  )
}
