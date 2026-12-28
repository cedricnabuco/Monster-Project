import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { getStreaks } from '../api/client'
import { useHorizontalSwipe } from '../hooks/useHorizontalSwipe'
import catalogoIcon from '../assets/nav-icons/catalogo.png'
import rankingIcon from '../assets/nav-icons/ranking.png'
import diarioIcon from '../assets/nav-icons/diario.png'
import statsIcon from '../assets/nav-icons/stats.png'
import fogoStreakIcon from '../assets/nav-icons/fogo-streak.png'

interface NavItem {
  to: string
  label: string
  icon: string
}

const NAV: NavItem[] = [
  { to: '/', label: 'Catálogo', icon: catalogoIcon },
  { to: '/ranking', label: 'Ranking', icon: rankingIcon },
  { to: '/diary', label: 'Diário', icon: diarioIcon },
  { to: '/stats', label: 'Stats', icon: statsIcon },
]

function linkClasses({ isActive }: { isActive: boolean }): string {
  return [
    'flex flex-1 flex-col items-center justify-center py-2 transition-colors',
    isActive ? 'text-monster-accent' : 'text-monster-muted hover:text-monster-text',
  ].join(' ')
}

function iconClasses(isActive: boolean): string {
  return [
    'flex items-center justify-center rounded-md p-1 transition-colors',
    isActive ? 'border border-monster-accent bg-monster-bg' : 'border border-transparent',
  ].join(' ')
}

// Ordem canônica das abas para a navegação por swipe. Deriva de NAV (fonte
// única da verdade), então reordenar a barra também reordena o swipe.
const TAB_ORDER = NAV.map((item) => item.to)

export default function Layout({ children }: { children: ReactNode }) {
  const [currentStreak, setCurrentStreak] = useState<number | null>(null)
  const location = useLocation()
  const navigate = useNavigate()

  // Troca para a aba vizinha na direção dada, sem loop: swipe na primeira/última
  // aba não faz nada. Rotas fora da barra (ex.: /monsters/:id) não navegam.
  const goToAdjacentTab = useCallback(
    (step: 1 | -1) => {
      const currentIndex = TAB_ORDER.indexOf(location.pathname)
      if (currentIndex === -1) return
      const nextIndex = currentIndex + step
      if (nextIndex < 0 || nextIndex >= TAB_ORDER.length) return
      navigate(TAB_ORDER[nextIndex])
    },
    [location.pathname, navigate],
  )

  const swipeHandlers = useHorizontalSwipe({
    onSwipeLeft: () => goToAdjacentTab(1),
    onSwipeRight: () => goToAdjacentTab(-1),
  })

  useEffect(() => {
    let active = true
    getStreaks()
      .then((s) => {
        if (active) setCurrentStreak(s.current_streak)
      })
      .catch((err) => {
        console.error('Falha ao carregar o streak atual:', err)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-monster-border bg-monster-bg/90 px-4 py-3 backdrop-blur">
        <h1 className="text-lg font-bold tracking-tight">
          <span className="font-display text-xl uppercase tracking-wide text-monster-accent">
            Monster
          </span>{' '}
          Project
        </h1>
        {currentStreak != null && currentStreak > 0 && (
          <span
            className="flex items-center gap-1 text-sm font-semibold text-monster-accent"
            title="Streak atual"
          >
            <img src={fogoStreakIcon} alt="" aria-hidden className="h-6 w-6 object-contain" />
            {currentStreak}
          </span>
        )}
      </header>

      <main className="flex-1 px-4 py-5 pb-24" {...swipeHandlers}>
        {children}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-2xl border-t border-monster-border bg-monster-surface/95 backdrop-blur">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={linkClasses}
            aria-label={item.label}
            title={item.label}
          >
            {({ isActive }) => (
              <span className={iconClasses(isActive)}>
                <img
                  src={item.icon}
                  alt={item.label}
                  className="h-11 w-11 object-contain"
                />
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
