import { Link } from 'react-router-dom'
import type { Monster } from '../types'
import { useScrollProgress, revealStyle } from '../hooks/useScrollProgress'

interface MonsterCardProps {
  monster: Monster
  // Quando true, o card revela amarrado ao scroll (fade + sobe conforme entra
  // da borda de baixo até o meio da tela; reverte ao rolar de volta). Ver
  // useScrollProgress. Omitido/false: card estático, sem animação de entrada.
  reveal?: boolean
  // Rota de origem repassada no state da navegação, para o botão voltar do
  // detalhe retornar à tela correta (ex.: '/' no catálogo). Omitido: sem state.
  from?: string
}

// Fallback image used when a monster has no photo_url. Served from
// frontend/public/images (see frontend/public/images/README.md).
const FALLBACK_IMAGE = '/images/logoVerde-Bpreta.jpg'

export default function MonsterCard({
  monster,
  reveal = false,
  from,
}: MonsterCardProps) {
  const tried = monster.review?.tried ?? false
  // Progresso 0→1 ligado à posição do card na tela (scroll-linked).
  const [revealRef, progress] = useScrollProgress<HTMLAnchorElement>()

  return (
    <Link
      ref={reveal ? revealRef : undefined}
      to={`/monsters/${monster.id}`}
      state={from ? { from } : undefined}
      style={reveal ? revealStyle(progress) : undefined}
      // Feedback de TOQUE (mobile): ao pressionar, o card "afunda" de leve
      // (scale 0.97) com uma transição rápida — sem depender de hover. O hover
      // (borda/glow) só vale em dispositivos com mouse (hoverOnlyWhenSupported
      // no tailwind.config.js).
      className="card relative flex flex-col items-center gap-3 transition duration-150 ease-out active:scale-[0.97] hover:border-monster-accent hover:shadow-neon"
    >
      {tried ? (
        <span
          role="img"
          aria-label="Experimentado"
          title="Experimentado"
          className="absolute right-2 top-2 z-10 h-3 w-3 rounded-full bg-monster-accent shadow-neon"
        />
      ) : (
        <span
          aria-label="Não experimentado"
          title="Não experimentado"
          className="absolute left-2 top-2 z-10 rounded-full border border-monster-border bg-monster-surface-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-monster-muted"
        >
          Não experimentado
        </span>
      )}
      <img
        src={monster.photo_url || FALLBACK_IMAGE}
        alt={monster.name}
        className="h-24 w-24 flex-none rounded-lg bg-black/20 object-contain p-1"
        loading="lazy"
      />
      <h3 className="w-full text-balance break-words text-center font-semibold leading-tight text-monster-text">
        {monster.name}
      </h3>
    </Link>
  )
}
