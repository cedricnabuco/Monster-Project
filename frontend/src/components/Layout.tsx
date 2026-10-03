import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

interface NavItem {
  to: string
  label: string
  icon: string
}

const NAV: NavItem[] = [
  { to: '/', label: 'Catálogo', icon: '🗂️' },
  { to: '/ranking', label: 'Ranking', icon: '🏆' },
  { to: '/diary', label: 'Diário', icon: '📓' },
  { to: '/stats', label: 'Stats', icon: '📊' },
]

function linkClasses({ isActive }: { isActive: boolean }): string {
  return [
    'flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium transition-colors',
    isActive ? 'text-monster-accent' : 'text-monster-muted hover:text-monster-text',
  ].join(' ')
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-10 border-b border-monster-border bg-monster-bg/90 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold tracking-tight">
          <span className="text-monster-accent">Monster</span> Project
        </h1>
      </header>

      <main className="flex-1 px-4 py-5 pb-24">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-2xl border-t border-monster-border bg-monster-surface/95 backdrop-blur">
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClasses}>
            <span aria-hidden className="text-lg">
              {item.icon}
            </span>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
