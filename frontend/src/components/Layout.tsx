import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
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

  // Direção da transição de página (item 2.2). 1 = avançando (próxima aba, à
  // direita) → a nova página entra pela direita; -1 = voltando → entra pela
  // esquerda. Guardado num ref porque é lido na renderização do wrapper, mas
  // mudá-lo não precisa, por si só, disparar re-render (o re-render vem da troca
  // de rota). Inicia em 1 (primeira carga entra pela direita, neutro).
  const directionRef = useRef<1 | -1>(1)

  // Troca para a aba vizinha na direção dada, sem loop: swipe na primeira/última
  // aba não faz nada. Rotas fora da barra (ex.: /monsters/:id) não navegam.
  const goToAdjacentTab = useCallback(
    (step: 1 | -1) => {
      const currentIndex = TAB_ORDER.indexOf(location.pathname)
      if (currentIndex === -1) return
      const nextIndex = currentIndex + step
      if (nextIndex < 0 || nextIndex >= TAB_ORDER.length) return
      directionRef.current = step
      navigate(TAB_ORDER[nextIndex])
    },
    [location.pathname, navigate],
  )

  // Direção ao tocar numa aba da barra: compara a posição do destino com a da
  // rota atual em TAB_ORDER. Destino à direita = avançando (1); à esquerda =
  // voltando (-1). Rotas fora da barra mantêm a direção anterior.
  const setDirectionForTarget = useCallback(
    (to: string) => {
      const from = TAB_ORDER.indexOf(location.pathname)
      const target = TAB_ORDER.indexOf(to)
      if (from === -1 || target === -1 || from === target) return
      directionRef.current = target > from ? 1 : -1
    },
    [location.pathname],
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

      <main className="flex-1 overflow-hidden px-4 py-5 pb-24" {...swipeHandlers}>
        {/* Transição de página (item 2.2): o wrapper é keyed por pathname, então
            cada troca de rota remonta e re-dispara a animação de entrada. A
            direção (entrar pela direita/esquerda) vem de directionRef, definido
            pelo swipe (goToAdjacentTab) ou pelo toque numa aba
            (setDirectionForTarget), ficando coerente com o sentido do gesto. */}
        <div
          key={location.pathname}
          className={
            directionRef.current === 1 ? 'anim-slide-in-right' : 'anim-slide-in-left'
          }
        >
          {children}
        </div>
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
            onClick={() => setDirectionForTarget(item.to)}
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
