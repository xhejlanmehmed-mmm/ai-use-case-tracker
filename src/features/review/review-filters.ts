import type { ReviewUseCase, UseCaseStatus } from '../../types/use-case'

export type ReviewFilters = {
  status: UseCaseStatus | ''
  // '' = all departments, NO_DEPARTMENT = use cases whose department is NULL.
  departmentId: string
  search: string
}

export const NO_DEPARTMENT = 'none'

export const EMPTY_FILTERS: ReviewFilters = { status: '', departmentId: '', search: '' }

export function filterUseCases(useCases: ReviewUseCase[], filters: ReviewFilters): ReviewUseCase[] {
  const needle = filters.search.trim().toLowerCase()
  return useCases.filter((useCase) => {
    if (filters.status && useCase.status !== filters.status) return false
    if (filters.departmentId === NO_DEPARTMENT && useCase.departmentId !== null) return false
    if (
      filters.departmentId &&
      filters.departmentId !== NO_DEPARTMENT &&
      useCase.departmentId !== filters.departmentId
    ) {
      return false
    }
    if (!needle) return true
    return [useCase.title, useCase.problem, useCase.submitterName ?? '']
      .join('\n')
      .toLowerCase()
      .includes(needle)
  })
}

export function totalHours(useCases: ReviewUseCase[]): number {
  return useCases.reduce((sum, useCase) => sum + useCase.hoursSavedPerWeek, 0)
}
