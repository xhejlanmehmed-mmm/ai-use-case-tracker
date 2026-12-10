import type { UseCaseStatus } from '../types/use-case'

const STATUS_CLASSES: Record<UseCaseStatus, string> = {
  Idea: 'bg-slate-100 text-slate-800',
  Testing: 'bg-amber-100 text-amber-900',
  'In use': 'bg-green-100 text-green-900',
  Rejected: 'bg-red-100 text-red-900',
}

export function StatusBadge({ status }: { status: UseCaseStatus }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${STATUS_CLASSES[status]}`}>
      {status}
    </span>
  )
}
