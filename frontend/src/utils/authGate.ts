// Cadeado visual do app (sem usuário, só senha). Este módulo cuida de "lembrar
// o desbloqueio neste dispositivo" por um tempo, usando localStorage com um
// timestamp de expiração.
//
// AVISO DE SEGURANÇA: isto é apenas um cadeado de UI. A senha vive no bundle
// entregue ao navegador e a API continua aberta — não trate como proteção real
// de dados. É intencional (uso pessoal).
//
// Diferente do usePersistentState (sessionStorage, limpa ao fechar a aba), aqui
// usamos localStorage para sobreviver entre sessões, com validade de 30 dias.

// Quanto tempo o desbloqueio é "lembrado" antes de pedir a senha de novo.
export const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000 // 30 dias

// Chave dedicada no localStorage. Guardamos o instante de EXPIRAÇÃO (ms epoch).
const STORAGE_KEY = 'monster.auth.unlocked'

// Lê o marcador e diz se o dispositivo está desbloqueado (marcador presente e
// ainda dentro da validade). Defensivo: qualquer falha de storage/parse ou
// valor inválido é tratada como "bloqueado".
export function isUnlocked(now: number = Date.now()): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw == null) return false
    const expiresAt = Number(raw)
    if (!Number.isFinite(expiresAt)) return false
    return now < expiresAt
  } catch {
    return false
  }
}

// Grava o desbloqueio, válido por REMEMBER_MS a partir de agora. Falhas de
// storage são engolidas (o gate volta a pedir senha, que é o fallback seguro).
export function unlock(now: number = Date.now()): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(now + REMEMBER_MS))
  } catch {
    // storage indisponível/cheio: ignora; app segue, só não "lembra".
  }
}

// Remove o marcador, forçando a tela de senha no próximo gate (botão "Sair").
export function lock(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage indisponível: nada a fazer.
  }
}
