interface MessageProps {
  message?: string
}

export function Loading({ message = 'Carregando…' }: MessageProps) {
  return (
    <div className="flex items-center gap-3 py-10 text-monster-muted">
      <span className="h-3 w-3 animate-pulse rounded-full bg-monster-accent" />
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
