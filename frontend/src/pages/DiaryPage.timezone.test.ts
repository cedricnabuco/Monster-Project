import { describe, expect, it } from 'vitest'
// Property 1: Bug Condition - Agrupamento usa o dia local.
//
// Este é o teste EXPLORATÓRIO da condição de bug (Task 1 do bugfix spec).
// Ele codifica o comportamento ESPERADO (agrupamento no dia LOCAL) e, por isso,
// DEVE FALHAR no código NÃO corrigido — a falha confirma que o bug existe.
//
// Abordagem (conforme Task 1): importar `toLocalDayKey` e `formatDay` de
// `./DiaryPage` e assertar o comportamento esperado (dia LOCAL). Como
// `toLocalDayKey` AINDA NÃO existe/é exportada (será criada na Task 3.1), o
// import resolve `undefined` e as asserções falham — essa É a falha esperada.
//
// Reforçamos a demonstração replicando INLINE a lógica ATUAL de produção
// (`consumed_at.slice(0, 10)`, data em UTC) e documentando que ela diverge do
// dia local esperado — tornando o contraexemplo explícito no relatório de falha.
//
// Ambiente: Vitest com fuso fixado em UTC-3 (America/Sao_Paulo) via cross-env.
//
// Validates: Requirements 1.1, 1.2, 1.3, 2.1, 2.2, 2.3
import { formatDay, toLocalDayKey } from './DiaryPage'

// Lógica ATUAL de produção (reproduzida inline para evidenciar o contraexemplo).
function currentGroupKey(consumedAt: string): string {
  return consumedAt.slice(0, 10)
}

// Horário local exibido pela aplicação (equivalente a formatTime em DiaryPage).
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

describe('DiaryPage timezone — Property 1: Bug Condition (agrupamento usa o dia local)', () => {
  it('fuso negativo, horário noturno: 2025-05-07T01:30:00.000Z deve agrupar em 2025-05-06 (local 06/05 22:30)', () => {
    const consumedAt = '2025-05-07T01:30:00.000Z'
    const expectedLocalKey = '2025-05-06'

    // Documenta o contraexemplo: a lógica atual produz o dia em UTC (07/05).
    expect(currentGroupKey(consumedAt)).toBe('2025-05-07')

    // Comportamento esperado: a chave deve refletir o dia LOCAL (06/05).
    expect(toLocalDayKey(consumedAt)).toBe(expectedLocalKey)
  })

  it('fuso negativo, madrugada: 2025-05-07T02:00:00.000Z deve agrupar em 2025-05-06 (local 06/05 23:00)', () => {
    const consumedAt = '2025-05-07T02:00:00.000Z'
    const expectedLocalKey = '2025-05-06'

    // Documenta o contraexemplo: a lógica atual produz o dia em UTC (07/05).
    expect(currentGroupKey(consumedAt)).toBe('2025-05-07')

    // Comportamento esperado: a chave deve refletir o dia LOCAL (06/05).
    expect(toLocalDayKey(consumedAt)).toBe(expectedLocalKey)
  })

  it('cabeçalho vs. chave: formatDay(chave) deve exibir o mesmo dia local que formatTime(consumed_at) implica (06/05)', () => {
    const consumedAt = '2025-05-07T01:30:00.000Z'

    // formatTime exibe o horário local (22:30), implicando o dia local 06/05.
    expect(formatTime(consumedAt)).toBe('22:30')

    // A chave corrigida reflete o dia local; o cabeçalho deve exibir o dia 06.
    const key = toLocalDayKey(consumedAt)
    expect(key).toBe('2025-05-06')

    // formatDay deve renderizar o dia local 06/05 (e não 07/05 como no código
    // atual, que parseia a chave data-only como meia-noite UTC).
    const header = formatDay(key)
    expect(header).toContain('06')
    expect(header.toLowerCase()).toContain('maio')
  })
})
