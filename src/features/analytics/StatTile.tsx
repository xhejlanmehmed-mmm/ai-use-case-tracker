type StatTileProps = {
  label: string
  value: string
  note?: string
}

export function StatTile({ label, value, note }: StatTileProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="text-sm font-medium text-slate-600">{label}</dt>
      <dd className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{value}</dd>
      {note && <p className="mt-1 text-sm text-slate-600">{note}</p>}
    </div>
  )
}
