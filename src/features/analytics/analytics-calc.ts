import { USE_CASE_STATUSES, AI_TOOLS, type ReviewUseCase } from '../../types/use-case'

export type Group = { label: string; count: number; hours: number }

export type Summary = { count: number; hours: number; hoursInUse: number; contributors: number }

// Hours are decimals, so round for display only (never store the rounded value).
export function formatHours(hours: number): string {
  return new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format(hours)
}

export function summarize(useCases: ReviewUseCase[]): Summary {
  let hours = 0
  let hoursInUse = 0
  for (const useCase of useCases) {
    hours += useCase.hoursSavedPerWeek
    if (useCase.status === 'In use') hoursInUse += useCase.hoursSavedPerWeek
  }
  return {
    count: useCases.length,
    hours,
    hoursInUse,
    contributors: new Set(useCases.map((useCase) => useCase.userId)).size,
  }
}

function tally(useCases: ReviewUseCase[], labelOf: (useCase: ReviewUseCase) => string): Map<string, Group> {
  const groups = new Map<string, Group>()
  for (const useCase of useCases) {
    const label = labelOf(useCase)
    const group = groups.get(label) ?? { label, count: 0, hours: 0 }
    group.count += 1
    group.hours += useCase.hoursSavedPerWeek
    groups.set(label, group)
  }
  return groups
}

const byHoursDescending = (a: Group, b: Group) => b.hours - a.hours || a.label.localeCompare(b.label)

export function groupByDepartment(useCases: ReviewUseCase[]): Group[] {
  const groups = tally(useCases, (useCase) => useCase.departmentName ?? 'No department')
  return [...groups.values()].sort(byHoursDescending)
}

// Every tool is always listed, in a fixed order, so the chart does not jump around.
export function groupByTool(useCases: ReviewUseCase[]): Group[] {
  const groups = tally(useCases, (useCase) => useCase.aiTool)
  return AI_TOOLS.map((tool) => groups.get(tool) ?? { label: tool, count: 0, hours: 0 })
}

export function groupByStatus(useCases: ReviewUseCase[]): Group[] {
  const groups = tally(useCases, (useCase) => useCase.status)
  return USE_CASE_STATUSES.map((status) => groups.get(status) ?? { label: status, count: 0, hours: 0 })
}
