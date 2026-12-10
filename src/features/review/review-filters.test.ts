import { describe, expect, it } from 'vitest'
import { buildUseCase } from '../../test/builders'
import { EMPTY_FILTERS, filterUseCases, NO_DEPARTMENT, totalHours } from './review-filters'

const useCases = [
  buildUseCase({ id: '1', title: 'Meeting notes', status: 'Idea', departmentId: 'd-it', hoursSavedPerWeek: 2 }),
  buildUseCase({ id: '2', title: 'Code bot', status: 'Testing', departmentId: 'd-it', hoursSavedPerWeek: 5, submitterName: 'Bob' }),
  buildUseCase({ id: '3', title: 'Policies', status: 'Idea', departmentId: null, departmentName: null, hoursSavedPerWeek: 3 }),
]

describe('filterUseCases', () => {
  it('returns everything without filters', () => {
    expect(filterUseCases(useCases, EMPTY_FILTERS)).toHaveLength(3)
  })

  it('filters by status', () => {
    expect(filterUseCases(useCases, { ...EMPTY_FILTERS, status: 'Testing' }).map((u) => u.id)).toEqual(['2'])
  })

  it('filters by department, including use cases with no department', () => {
    expect(filterUseCases(useCases, { ...EMPTY_FILTERS, departmentId: 'd-it' })).toHaveLength(2)
    expect(filterUseCases(useCases, { ...EMPTY_FILTERS, departmentId: NO_DEPARTMENT }).map((u) => u.id)).toEqual(['3'])
  })

  it('searches title, problem and submitter name, ignoring case', () => {
    expect(filterUseCases(useCases, { ...EMPTY_FILTERS, search: 'CODE' }).map((u) => u.id)).toEqual(['2'])
    expect(filterUseCases(useCases, { ...EMPTY_FILTERS, search: 'bob' }).map((u) => u.id)).toEqual(['2'])
  })

  it('combines filters and totals hours', () => {
    const result = filterUseCases(useCases, { ...EMPTY_FILTERS, status: 'Idea', departmentId: 'd-it' })
    expect(result.map((u) => u.id)).toEqual(['1'])
    expect(totalHours(useCases)).toBe(10)
  })
})
