import { useCallback, useEffect, useState } from 'react'
import type { UseCaseStatus } from '../../types/use-case'
import { fetchAllUseCases, type ReviewQueueResult } from './review-api'

export type ReviewQueueState = { status: 'loading' } | ReviewQueueResult

export function useReviewQueue() {
  const [state, setState] = useState<ReviewQueueState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    void fetchAllUseCases().then((result) => {
      if (!cancelled) setState(result)
    })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  // Replaces one row after a saved review, so the list does not reload or flicker.
  const applyReview = useCallback((id: string, changes: { status: UseCaseStatus; managerComment: string | null }) => {
    setState((current) =>
      current.status === 'ready'
        ? {
            status: 'ready',
            useCases: current.useCases.map((useCase) =>
              useCase.id === id ? { ...useCase, ...changes } : useCase,
            ),
          }
        : current,
    )
  }, [])

  return { state, retry, applyReview }
}
