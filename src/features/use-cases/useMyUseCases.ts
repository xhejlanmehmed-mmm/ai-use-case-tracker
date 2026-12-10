import { useCallback, useEffect, useState } from 'react'
import { fetchMyUseCases, type UseCasesResult } from './use-cases-api'

export type MyUseCasesState = { status: 'loading' } | UseCasesResult

export function useMyUseCases(userId: string) {
  const [state, setState] = useState<MyUseCasesState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    void fetchMyUseCases(userId).then((result) => {
      if (!cancelled) setState(result)
    })
    return () => {
      cancelled = true
    }
  }, [userId, attempt])

  // Reloads in the background so the list does not flash a spinner after saving.
  const reload = useCallback(() => setAttempt((count) => count + 1), [])
  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  return { state, reload, retry }
}
