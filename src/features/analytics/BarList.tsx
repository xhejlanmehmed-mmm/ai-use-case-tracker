import { formatHours, type Group } from './analytics-calc'

type BarListProps = {
  title: string
  groups: Group[]
}

// One series, one hue: bar length shows hours saved per week. The exact numbers are
// always printed next to the bars, so nothing depends on colour or on reading a length.
export function BarList({ title, groups }: BarListProps) {
  const max = Math.max(...groups.map((group) => group.hours), 0)

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <ul className="mt-3 space-y-3">
        {groups.map((group) => (
          <li
            key={group.label}
            title={`${group.label}: ${formatHours(group.hours)} hours per week from ${group.count} use cases`}
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-slate-800">{group.label}</span>
              <span className="shrink-0 text-slate-700">
                {formatHours(group.hours)} h · {group.count} {group.count === 1 ? 'use case' : 'use cases'}
              </span>
            </div>
            <div className="mt-1 h-2.5 rounded-r bg-slate-100" aria-hidden="true">
              <div
                className="h-full rounded-r bg-fuchsia-600"
                style={{ width: max > 0 ? `${(group.hours / max) * 100}%` : '0%' }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
