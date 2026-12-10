import type { ReactNode } from 'react'
import { LogoMark } from './LogoMark'

type AppShellProps = {
  children: ReactNode
  // Optional content for the right side of the header (e.g. the user menu).
  actions?: ReactNode
}

export function AppShell({ children, actions }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-fuchsia-700 focus:shadow"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <LogoMark />
            <span className="text-base font-semibold tracking-tight">AI Use-Case Tracker</span>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden text-sm text-slate-600 lg:block">Share what AI saves your team</p>
            {actions}
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-4 text-sm text-slate-600 sm:px-6">
          AI Use-Case Tracker
        </div>
      </footer>
    </div>
  )
}
