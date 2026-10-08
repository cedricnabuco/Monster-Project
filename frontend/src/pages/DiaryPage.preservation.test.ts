import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
// Task 3.3: agora que a correção (Task 3.1) existe, importamos a função de
// produção `toLocalDayKey` de `./DiaryPage` para a verificação explícita de
// preservação prometida no comentário da Task 2:
// toLocalDayKey(iso) === iso.slice(0, 10) para entradas NÃO-buggy.
import { toLocalDayKey } from './DiaryPage'
// Property 2: Preservation — Entradas não-buggy inalteradas (Task 2 do bugfix spec).
//
// Metodologia observation-first: observamos o comportamento no código NÃO
// corrigido para entradas em que o dia de calendário LOCAL coincide com o dia
// de calendário em UTC (`NOT isBugCondition`) e capturamos esse baseline em
// testes que permanecem estáveis ANTES e DEPOIS da correção.
//
// IMPORTANTE: este arquivo NÃO importa `toLocalDayKey`/`formatDay` de
// `./DiaryPage` — essas funções só serão criadas na Task 3.1. Para os testes
// aqui PASSAREM agora (código não corrigido), verificamos a propriedade de
// preservação contra a lógica atual de produção (`consumed_at.slice(0, 10)`)
// para entradas não-buggy. A verificação explícita de que
// `toLocalDayKey(x) === x.slice(0, 10)` para entradas não-buggy será coberta na
// Task 3.3 (quando a função existir).
//
// Ambiente: Vitest com fuso fixado em UTC-3 (America/Sao_Paulo) via cross-env.
// Em UTC-3, horários UTC de ~09:00–20:00 mantêm o mesmo dia de calendário local
// (não cruzam a fronteira do dia), caracterizando entradas NÃO-buggy.
//
// Validates: Requirements 3.1, 3.2, 3.3, 3.4

// --- Lógica ATUAL de produção, reproduzida inline (sem depender de ./DiaryPage) ---

// Chave de agrupamento atual: porção de data do ISO em UTC.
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

// Dia de calendário LOCAL implícito por um ISO UTC (componentes locais).
// Igual à lógica que `toLocalDayKey` terá na Task 3.1; usada aqui apenas para
// classificar entradas como buggy/não-buggy e expressar o dia local esperado.
function localCalendarDay(iso: string): string {
  const d = new Date(iso)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Entrada é buggy quando o dia local difere do dia UTC (slice(0,10)).
function isBugCondition(iso: string): boolean {
  return localCalendarDay(iso) !== iso.slice(0, 10)
}

// Contrato de envio ao backend (equivalente ao createLog em DiaryPage).
function sendContract(datetimeLocal: string): string {
  return new Date(datetimeLocal).toISOString()
}

describe('DiaryPage timezone — Property 2: Preservation (entradas não-buggy inalteradas)', () => {
  // --- Baseline observado (observation-first) em exemplos concretos ---

  it('meio do dia (não-buggy): 2025-05-06T15:00:00.000Z → chave UTC já é 2025-05-06 (local 06/05 12:00)', () => {
    const consumedAt = '2025-05-06T15:00:00.000Z'

    // Pré-condição: entrada NÃO-buggy (dia local = dia UTC em UTC-3).
    expect(isBugCondition(consumedAt)).toBe(false)

    // Observação de baseline: slice(0,10) já produz o dia local esperado.
    expect(currentGroupKey(consumedAt)).toBe('2025-05-06')
    expect(currentGroupKey(consumedAt)).toBe(localCalendarDay(consumedAt))
  })

  it('formatTime estável: 2025-05-06T15:00:00.000Z → 12:00 (local UTC-3)', () => {
    // Saída local atual registrada e assertada; não deve mudar após a correção.
    expect(formatTime('2025-05-06T15:00:00.000Z')).toBe('12:00')
  })

  it('ordenação: grupos ordenados de forma decrescente por chave YYYY-MM-DD', () => {
    const logs = [
      { consumed_at: '2025-05-05T15:00:00.000Z' },
      { consumed_at: '2025-05-07T18:00:00.000Z' },
      { consumed_at: '2025-05-06T12:00:00.000Z' },
    ]

    const groups: Record<string, Array<{ consumed_at: string }>> = {}
    for (const log of logs) {
      const key = currentGroupKey(log.consumed_at)
      ;(groups[key] ??= []).push(log)
    }
    const ordered = Object.entries(groups)
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([day]) => day)

    expect(ordered).toEqual(['2025-05-07', '2025-05-06', '2025-05-05'])
  })

  it('contrato de envio: datetime-local vira o ISO UTC esperado (06/05 12:00 em UTC-3 → 15:00Z)', () => {
    // Em UTC-3, 12:00 local corresponde a 15:00Z. O contrato de POST /logs
    // (new Date(consumedAt).toISOString()) permanece inalterado pela correção.
    expect(sendContract('2025-05-06T12:00')).toBe('2025-05-06T15:00:00.000Z')
  })

  // --- Testes baseados em propriedade (fast-check) sobre o domínio não-buggy ---

  // Gera consumed_at de "meio do dia" em UTC (horas 09:00–20:00) para que, em
  // UTC-3, não haja cruzamento da fronteira do dia → entradas NÃO-buggy.
  const midDayUtcIso = fc
    .record({
      year: fc.integer({ min: 2000, max: 2099 }),
      month: fc.integer({ min: 1, max: 12 }),
      day: fc.integer({ min: 1, max: 28 }),
      hour: fc.integer({ min: 9, max: 20 }),
      minute: fc.integer({ min: 0, max: 59 }),
    })
    .map(({ year, month, day, hour, minute }) => {
      const mm = String(month).padStart(2, '0')
      const dd = String(day).padStart(2, '0')
      const hh = String(hour).padStart(2, '0')
      const mi = String(minute).padStart(2, '0')
      return `${year}-${mm}-${dd}T${hh}:${mi}:00.000Z`
    })

  it('preservação da chave: para entradas não-buggy, slice(0,10) === dia local esperado', () => {
    fc.assert(
      fc.property(midDayUtcIso, (iso) => {
        // Garantia: o gerador produz apenas entradas não-buggy em UTC-3.
        expect(isBugCondition(iso)).toBe(false)
        // Baseline preservado: a chave atual já reflete o dia local.
        expect(currentGroupKey(iso)).toBe(localCalendarDay(iso))
      }),
    )
  })

  it('preservação da chave (Task 3.3): toLocalDayKey(iso) === iso.slice(0,10) para entradas não-buggy', () => {
    // Verificação explícita prometida no comentário da Task 2: a função de
    // produção `toLocalDayKey` (correção da Task 3.1) deve coincidir com a
    // chave original `slice(0,10)` para TODAS as entradas não-buggy, provando
    // que o comportamento existente é preservado sem regressões.
    fc.assert(
      fc.property(midDayUtcIso, (iso) => {
        expect(isBugCondition(iso)).toBe(false)
        expect(toLocalDayKey(iso)).toBe(iso.slice(0, 10))
      }),
    )
  })

  it('preservação de formatTime: saída local é estável e consistente com o horário UTC-3', () => {
    fc.assert(
      fc.property(midDayUtcIso, (iso) => {
        const d = new Date(iso)
        const expectedHour = String(d.getHours()).padStart(2, '0')
        const expectedMinute = String(d.getMinutes()).padStart(2, '0')
        expect(formatTime(iso)).toBe(`${expectedHour}:${expectedMinute}`)
      }),
    )
  })

  it('preservação da ordenação: ordem decrescente lexicográfica por chave para qualquer conjunto de logs', () => {
    fc.assert(
      fc.property(fc.array(midDayUtcIso, { minLength: 1, maxLength: 20 }), (isos) => {
        const groups: Record<string, string[]> = {}
        for (const iso of isos) {
          const key = currentGroupKey(iso)
          ;(groups[key] ??= []).push(iso)
        }
        const orderedKeys = Object.entries(groups)
          .sort((a, b) => (a[0] < b[0] ? 1 : -1))
          .map(([day]) => day)

        const expected = [...orderedKeys].sort((a, b) => (a < b ? 1 : -1))
        expect(orderedKeys).toEqual(expected)
      }),
    )
  })
})
