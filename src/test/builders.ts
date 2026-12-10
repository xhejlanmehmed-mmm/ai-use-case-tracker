import type { ReviewUseCase } from '../types/use-case'

export function buildUseCase(overrides: Partial<ReviewUseCase> = {}): ReviewUseCase {
  return {
    id: 'uc-1',
    title: 'Meeting notes',
    problem: 'Writing minutes takes long',
    aiTool: 'Claude',
    departmentId: 'd-it',
    departmentName: 'IT',
    hoursSavedPerWeek: 1,
    status: 'Idea',
    managerComment: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    userId: 'u-1',
    submitterName: 'Ann Lee',
    ...overrides,
  }
}
