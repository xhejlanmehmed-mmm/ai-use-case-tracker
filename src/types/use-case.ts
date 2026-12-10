export const AI_TOOLS = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'] as const
export type AiTool = (typeof AI_TOOLS)[number]

export type UseCaseStatus = 'Idea' | 'Testing' | 'In use' | 'Rejected'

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
