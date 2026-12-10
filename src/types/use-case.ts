export const AI_TOOLS = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'] as const
export type AiTool = (typeof AI_TOOLS)[number]

export const USE_CASE_STATUSES = ['Idea', 'Testing', 'In use', 'Rejected'] as const
export const MANAGER_COMMENT_MAX_LENGTH = 2000 // matches the use_cases.manager_comment CHECK

export type UseCaseStatus = (typeof USE_CASE_STATUSES)[number]

export type UseCase = {
  id: string
  title: string
  problem: string
  aiTool: AiTool
  // NULL in the database when the department was deleted, so the UI must handle it.
  departmentId: string | null
  departmentName: string | null
  hoursSavedPerWeek: number
  status: UseCaseStatus
  managerComment: string | null
  createdAt: string
}

// The fields an employee fills in. Status and manager comment are never part of it.
export type UseCaseInput = {
  title: string
  problem: string
  aiTool: AiTool
  departmentId: string
  hoursSavedPerWeek: number
}

// A use case as a manager sees it: with the person who submitted it.
export type ReviewUseCase = UseCase & {
  userId: string
  submitterName: string | null
}
