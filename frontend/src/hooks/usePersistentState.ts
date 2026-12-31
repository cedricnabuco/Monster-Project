import { useEffect, useRef, useState } from 'react'

// useState que persiste o valor em sessionStorage, sobrevivendo à remontagem
// da página (o Layout remonta a rota via key={pathname}, o que zeraria um
// useState comum). A API é idêntica à do useState: [value, setValue].
//
// - Reidrata no mount lendo sessionStorage[key] (JSON.parse); em ausência ou
//   erro de parse, cai no `initial`.
// - Persiste a cada mudança de valor.
// - Defensivo: qualquer falha de storage/serialização é engolida (try/catch),
//   então ambientes sem sessionStorage (ou com quota cheia) não quebram a UI.
//
// Escopo de sessão: sessionStorage limpa ao fechar a aba, o comportamento
// desejado para filtros/estado de tela (não "grudam" entre sessões).
export function usePersistentState<T>(
  key: string,
  initial: T,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => readStored(key, initial))

  // Mantém a leitura inicial atrelada à `key` do primeiro render: se a key
  // mudar em runtime (incomum aqui), relê. Guardamos a key anterior para não
  // persistir na mesma passada em que relemos.
  const keyRef = useRef(key)
  useEffect(() => {
    if (keyRef.current !== key) {
      keyRef.current = key
      setValue(readStored(key, initial))
      return
    }
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch {
      // storage indisponível/cheio: ignora, estado segue em memória.
    }
  }, [key, value, initial])

  return [value, setValue]
}

function readStored<T>(key: string, initial: T): T {
  try {
    const raw = sessionStorage.getItem(key)
    if (raw == null) return initial
    return JSON.parse(raw) as T
  } catch {
    // JSON inválido ou storage indisponível: usa o valor inicial.
    return initial
  }
}
