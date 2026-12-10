import { describe, expect, it } from 'vitest'
import { buildUseCase } from '../../test/builders'
import { formatHours, groupByDepartment, groupByStatus, groupByTool, summarize } from './analytics-calc'

const useCases = [
  buildUseCase({ id: '1', userId: 'a', aiTool: 'Claude', status: 'In use', departmentName: 'IT', hoursSavedPerWeek: 2.5 }),
  buildUseCase({ id: '2', userId: 'a', aiTool: 'ChatGPT', status: 'Idea', departmentName: 'IT', hoursSavedPerWeek: 1 }),
  buildUseCase({ id: '3', userId: 'b', aiTool: 'Claude', status: 'In use', departmentName: 'HR', hoursSavedPerWeek: 4 }),
  buildUseCase({ id: '4', userId: 'b', aiTool: 'Copilot', status: 'Rejected', departmentName: null, hoursSavedPerWeek: 0.25 }),
]

describe('analytics calculations', () => {
  it('summarizes totals, hours in use and contributors', () => {
    expect(summarize(useCases)).toEqual({ count: 4, hours: 7.75, hoursInUse: 6.5, contributors: 2 })
    expect(summarize([])).toEqual({ count: 0, hours: 0, hoursInUse: 0, contributors: 0 })
  })

  it('groups by department sorted by hours, with a label for no department', () => {
    expect(groupByDepartment(useCases).map((g) => [g.label, g.hours])).toEqual([
      ['HR', 4],
      ['IT', 3.5],
      ['No department', 0.25],
    ])
  })

  it('lists every tool in a fixed order, including unused ones', () => {
    expect(groupByTool(useCases).map((g) => g.label)).toEqual(['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'])
    expect(groupByTool(useCases).find((g) => g.label === 'Gemini')).toMatchObject({ count: 0, hours: 0 })
  })

  it('lists every status in a fixed order', () => {
    expect(groupByStatus(useCases).map((g) => [g.label, g.count])).toEqual([
      ['Idea', 1],
      ['Testing', 0],
      ['In use', 2],
      ['Rejected', 1],
    ])
  })

  it('formats hours with at most one decimal', () => {
    expect(formatHours(7.75)).toBe('7.8')
    expect(formatHours(4)).toBe('4')
  })
})
