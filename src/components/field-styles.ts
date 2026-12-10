export function fieldClasses(hasError: boolean): string {
  return `mt-1 block w-full rounded-md border bg-white px-3 py-2 text-slate-900 focus:outline-2 focus:outline-offset-0 focus:outline-fuchsia-600 disabled:cursor-not-allowed disabled:bg-slate-100 ${
    hasError ? 'border-red-600' : 'border-slate-300'
  }`
}

export function describedBy(id: string, error?: string | null, hint?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
}
