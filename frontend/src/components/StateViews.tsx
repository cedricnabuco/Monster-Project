interface MessageProps {
  message?: string
}

export function Loading({ message = 'Carregando…' }: MessageProps) {
  return (
    <div
      className="flex items-center justify-center gap-3 py-10 text-monster-muted"
      role="status"
      aria-live="polite"
    >
      {/* Spinner: anel com um lado em verde de acento girando (anim-spin). O
          aria-hidden evita ruído a leitores de tela — o texto ao lado já
          anuncia o estado via role="status". */}
      <span
        aria-hidden
        className="h-4 w-4 flex-none rounded-full border-2 border-monster-border border-t-monster-accent anim-spin"
      />
      <span>{message}</span>
    </div>
  )
}

export function ErrorState({ message = 'Algo deu errado.' }: MessageProps) {
  return (
    <div className="card border-red-800/60 bg-red-950/30 text-red-300">
      {message}
    </div>
  )
}

export function InfoState({ message = 'Pronto!' }: MessageProps) {
  return (
    <div className="card border-green-800/60 bg-green-950/30 text-green-300">
      {message}
    </div>
  )
}

export function EmptyState({ message = 'Nada por aqui ainda.' }: MessageProps) {
  return (
    <div className="card border-dashed text-center text-monster-muted">
      {message}
    </div>
  )
}
