import { useCallback, useEffect, useState } from 'react'
import type { Department } from '../../types/profile'
import { fetchDepartments } from './departments-api'

export type DepartmentsState =
  | { status: 'loading' }
  | { status: 'ready'; departments: Department[] }
  | { status: 'error'; message: string }

export function useDepartments() {
  const [state, setState] = useState<DepartmentsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    void fetchDepartments().then((result) => {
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

  return { state, retry }
}
