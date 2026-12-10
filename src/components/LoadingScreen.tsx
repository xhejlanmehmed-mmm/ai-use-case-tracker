import { Spinner } from './Spinner'

type LoadingScreenProps = {
  label: string
}

export function LoadingScreen({ label }: LoadingScreenProps) {
  return (
    <div
      role="status"
      className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-700"
    >
      <Spinner />
      <span>{label}</span>
    </div>
  )
}
