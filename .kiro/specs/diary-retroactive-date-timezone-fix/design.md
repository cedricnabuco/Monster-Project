# Diary Retroactive Date Timezone Fix Bugfix Design

## Overview

Ao registrar um consumo retroativamente no Diário (`DiaryPage.tsx`), o item é agrupado e exibido na data errada para usuários em fusos horários cujo dia de calendário local difere do dia de calendário em UTC. A causa raiz é a derivação da chave de agrupamento de dia via `log.consumed_at.slice(0, 10)`, que extrai a porção de data do ISO em **UTC**, enquanto a exibição do horário (`formatTime`) e do cabeçalho do dia usam formatação **local**. Esse descompasso faz um consumo cujo horário local é, por exemplo, `06/05 22:30` (UTC-3) ser agrupado em `07/05` (UTC).

A estratégia de correção é derivar a chave de dia a partir da data **local** do `consumed_at`, produzindo uma chave no formato `YYYY-MM-DD` que corresponde ao dia de calendário local. A função `formatDay` é ajustada para formatar o cabeçalho a partir dessa chave local sem reintroduzir conversão UTC (hoje `new Date("2025-05-07")` é interpretado como meia-noite UTC, agravando o problema). O contrato da API, o backend e a serialização de envio (`new Date(consumedAt).toISOString()`) permanecem inalterados — apenas a lógica de agrupamento e formatação de cabeçalho no cliente muda.

## Glossary

- **Bug_Condition (C)**: A condição que dispara o bug — o dia de calendário local do `consumed_at` difere do dia de calendário em UTC, de modo que a chave derivada de `slice(0, 10)` (UTC) não corresponde ao dia local exibido.
- **Property (P)**: O comportamento desejado — a chave de agrupamento e o cabeçalho do dia devem refletir o dia de calendário **local** do `consumed_at`, consistente com `formatTime`.
- **Preservation**: O comportamento inalterado — para registros em que o dia local e o dia UTC coincidem, o agrupamento e a exibição permanecem idênticos; `formatTime`, a ordenação dos grupos e o contrato de `POST /logs` não mudam.
- **toLocalDayKey**: Nova função utilitária que converte um ISO UTC (`consumed_at`) na chave de dia **local** no formato `YYYY-MM-DD` usando os componentes de data locais (`getFullYear`, `getMonth`, `getDate`).
- **groupDiaryLogsByDay**: A lógica que percorre `logs` e os agrupa por chave de dia dentro do `useMemo` de `DiaryPage.tsx`.
- **formatDay**: A função em `DiaryPage.tsx` que formata o cabeçalho do grupo de dia para `pt-BR`; será ajustada para formatar a partir da chave de dia local sem reintroduzir conversão UTC.
- **consumed_at**: Campo ISO 8601 em UTC (`...Z`) retornado pela API para cada `ConsumptionLog`.

## Bug Details

### Bug Condition

O bug se manifesta quando o dia de calendário **local** do `consumed_at` difere do dia de calendário em **UTC**. O agrupamento em `DiaryPage.tsx` deriva a chave de dia de `log.consumed_at.slice(0, 10)`, que lê a data em UTC, enquanto `formatTime` exibe o horário local. Em fusos negativos (ex.: UTC-3), horários da madrugada/noite da data local avançam para o dia seguinte em UTC; em fusos positivos, podem recuar para o dia anterior.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type ConsumptionLog { consumed_at: ISO_UTC_String }
  OUTPUT: boolean

  localDay := localCalendarDay(input.consumed_at)   // componentes de data locais
  utcDay   := input.consumed_at.slice(0, 10)        // porção de data em UTC

  RETURN localDay <> utcDay
END FUNCTION
```

### Examples

- **UTC-3, horário noturno (relato do usuário)**: usuário seleciona `06/05 22:30` no `datetime-local`. Envio: `new Date('2025-05-06T22:30').toISOString()` → `2025-05-07T01:30:00.000Z`. Esperado: agrupar em `06/05` (dia local). Atual: `slice(0, 10)` → `"2025-05-07"`, agrupa em `07/05`, enquanto `formatTime` mostra `22:30`.
- **UTC-3, madrugada**: `consumed_at = 2025-05-07T02:00:00.000Z` corresponde a `06/05 23:00` local. Esperado: grupo `06/05`. Atual: grupo `07/05`.
- **UTC+9, início do dia**: `consumed_at = 2025-05-06T20:00:00.000Z` corresponde a `07/05 05:00` local. Esperado: grupo `07/05`. Atual: `slice(0, 10)` → `06/05` (dia anterior).
- **Edge case — meio do dia (não-buggy)**: `consumed_at = 2025-05-06T15:00:00.000Z` em UTC-3 corresponde a `06/05 12:00` local. Dia local e UTC coincidem (`06/05`). Comportamento deve permanecer inalterado.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Registros cujo dia local e dia UTC coincidem devem continuar agrupados e exibidos exatamente como antes.
- `formatTime` deve continuar mostrando o horário local no formato atual (HH:MM, pt-BR).
- A ordenação dos grupos deve continuar do dia mais recente para o mais antigo.
- O envio ao backend via `POST /logs` deve continuar persistindo `consumed_at` sem alterar o contrato da API (`new Date(consumedAt).toISOString()` permanece inalterado).

**Scope:**
Todas as entradas em que o dia de calendário local e o dia de calendário em UTC coincidem (`NOT isBugCondition`) devem permanecer completamente inalteradas por esta correção. Isso inclui:
- Consumos registrados em horários diurnos em que a conversão local↔UTC não cruza a fronteira do dia.
- Exibição de horário via `formatTime` (sempre local, sem mudança).
- Persistência e contrato de `POST /logs` (apenas cliente de leitura/agrupamento muda).

**Note:** O comportamento correto esperado para entradas buggy está definido na seção Correctness Properties (Property 1). Esta seção foca no que NÃO deve mudar.

## Hypothesized Root Cause

Com base na análise do bug e na leitura de `DiaryPage.tsx`, as causas são:

1. **Chave de agrupamento derivada de UTC**: `const key = log.consumed_at.slice(0, 10)` extrai a porção de data diretamente do ISO em UTC (`...Z`), ignorando o fuso local. Quando o dia local difere do dia UTC, o log cai no grupo errado.

2. **`formatDay` reintroduz UTC ao parsear chave de data-only**: `formatDay` recebe a chave `"YYYY-MM-DD"` e chama `new Date(iso).toLocaleDateString(...)`. Uma string de data sem horário é interpretada como meia-noite **UTC**, de modo que mesmo o cabeçalho pode exibir um dia diferente após `toLocaleDateString` reconverter para local — um segundo ponto de divergência.

3. **Inconsistência entre agrupamento (UTC) e exibição (local)**: `formatTime` usa `toLocaleTimeString` (local), então o horário mostrado e a chave do grupo são derivados de bases de fuso diferentes, produzindo o descompasso visível.

## Correctness Properties

Property 1: Bug Condition - Agrupamento usa o dia local

_For any_ `ConsumptionLog` em que a condição de bug se mantém (`isBugCondition` retorna true — o dia de calendário local difere do dia em UTC), a lógica corrigida de agrupamento SHALL derivar a chave de dia a partir da data **local** do `consumed_at` e o cabeçalho renderizado via `formatDay` SHALL exibir esse mesmo dia de calendário local, consistente com o horário mostrado por `formatTime` do mesmo registro.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation - Entradas não-buggy inalteradas

_For any_ `ConsumptionLog` em que a condição de bug NÃO se mantém (`isBugCondition` retorna false — dia local e dia UTC coincidem), a lógica corrigida SHALL produzir a mesma chave de agrupamento, o mesmo cabeçalho de dia, o mesmo horário (`formatTime`) e a mesma ordenação de grupos que a lógica original, preservando o comportamento existente e o contrato de `POST /logs`.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

## Fix Implementation

### Changes Required

Assumindo que a análise de causa raiz está correta:

**File**: `frontend/src/pages/DiaryPage.tsx`

**Funções**: nova `toLocalDayKey`, `formatDay` (ajuste), `grouped` (`useMemo`)

**Specific Changes**:

1. **Adicionar utilitário `toLocalDayKey`**: Converte um ISO UTC na chave de dia **local** `YYYY-MM-DD` usando componentes locais, sem conversão UTC adicional.
   ```ts
   function toLocalDayKey(iso: string): string {
     const d = new Date(iso)
     const year = d.getFullYear()
     const month = String(d.getMonth() + 1).padStart(2, '0')
     const day = String(d.getDate()).padStart(2, '0')
     return `${year}-${month}-${day}`
   }
   ```

2. **Derivar a chave de agrupamento a partir da data local**: Trocar `const key = log.consumed_at.slice(0, 10)` por `const key = toLocalDayKey(log.consumed_at)` no `useMemo` `grouped`.

3. **Ajustar `formatDay` para formatar a partir da chave local sem reintroduzir UTC**: Parsear a chave `YYYY-MM-DD` em componentes e construir uma `Date` **local** (`new Date(year, month - 1, day)`), evitando que `new Date("YYYY-MM-DD")` seja interpretado como meia-noite UTC.
   ```ts
   function formatDay(dayKey: string): string {
     const [year, month, day] = dayKey.split('-').map(Number)
     const localDate = new Date(year, month - 1, day)
     return localDate.toLocaleDateString('pt-BR', {
       weekday: 'long',
       day: '2-digit',
       month: 'long',
       year: 'numeric',
     })
   }
   ```

4. **Manter a ordenação inalterada**: A comparação lexicográfica `a[0] < b[0]` sobre chaves `YYYY-MM-DD` continua válida (ordem decrescente), pois o formato permanece o mesmo.

5. **Não alterar o envio nem o contrato da API**: `createLog({ ..., consumed_at: new Date(consumedAt).toISOString() })` e `formatTime` permanecem exatamente como estão.

## Testing Strategy

### Validation Approach

A estratégia segue duas fases: primeiro, surfacear contraexemplos que demonstram o bug no código **não corrigido**; depois, verificar que a correção funciona para entradas buggy e preserva o comportamento das entradas não-buggy.

### Exploratory Bug Condition Checking

**Goal**: Surfacear contraexemplos que demonstram o bug ANTES de implementar a correção. Confirmar ou refutar a análise de causa raiz. Se refutar, re-hipotetizar.

**Test Plan**: Escrever testes que, dado um `consumed_at` em UTC cuja data local difere da data UTC (simulando um fuso negativo via mock de `getTimezoneOffset`/`Date`, ou fixando o TZ do ambiente de teste para `America/Sao_Paulo`), assertem que a chave de agrupamento atual (`slice(0, 10)`) cai no dia local esperado. Rodar no código NÃO corrigido para observar as falhas.

**Test Cases**:
1. **Fuso negativo, horário noturno**: `consumed_at = 2025-05-07T01:30:00.000Z` em TZ UTC-3; esperar grupo `2025-05-06` (vai falhar no código não corrigido, que agrupa em `2025-05-07`).
2. **Fuso negativo, madrugada**: `consumed_at = 2025-05-07T02:00:00.000Z` em UTC-3; esperar grupo `2025-05-06` (falha no código não corrigido).
3. **Cabeçalho vs. chave**: verificar que `formatDay(chave)` exibe o mesmo dia que `formatTime(consumed_at)` implica (falha no código não corrigido devido ao parse UTC de data-only).
4. **Edge case — meio do dia**: `consumed_at = 2025-05-06T15:00:00.000Z` em UTC-3; esperar grupo `2025-05-06` (pode passar no código não corrigido — delimita o escopo do bug).

**Expected Counterexamples**:
- A chave de agrupamento cai no dia seguinte (UTC-N) ou anterior (UTC+N) ao dia local selecionado.
- Causas possíveis: `slice(0, 10)` lê UTC; `formatDay` reparsa data-only como UTC; divergência entre base de fuso do agrupamento e de `formatTime`.

### Fix Checking

**Goal**: Verificar que, para todas as entradas em que a condição de bug se mantém, a função corrigida produz o comportamento esperado (chave e cabeçalho no dia local).

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  key := toLocalDayKey(input.consumed_at)
  ASSERT key = localCalendarDay(input.consumed_at)
  ASSERT formatDay(key) matches localCalendarDay(input.consumed_at)
END FOR
```

### Preservation Checking

**Goal**: Verificar que, para todas as entradas em que a condição de bug NÃO se mantém, a função corrigida produz o mesmo resultado que a função original.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT groupKeyOriginal(input) = toLocalDayKey(input.consumed_at)
  ASSERT formatTime(input.consumed_at) unchanged
  ASSERT ordenação dos grupos unchanged
END FOR
```

**Testing Approach**: Testes baseados em propriedade são recomendados para preservation checking porque:
- Geram muitos casos automaticamente ao longo do domínio de entrada (datas, horários, fusos).
- Capturam edge cases que testes unitários manuais poderiam perder (fronteiras de dia, horário de verão).
- Fornecem garantia forte de que o comportamento é inalterado para todas as entradas não-buggy.

**Test Plan**: Observar o comportamento no código NÃO corrigido para entradas diurnas (dia local = dia UTC), então escrever testes baseados em propriedade que capturam esse comportamento e verificam que a correção o mantém.

**Test Cases**:
1. **Preservação de horário diurno**: Observar que `consumed_at` diurno agrupa no dia correto no código não corrigido; verificar que continua após a correção.
2. **Preservação de `formatTime`**: Observar o horário exibido no código não corrigido; verificar que `formatTime` produz exatamente a mesma saída após a correção.
3. **Preservação da ordenação**: Observar a ordem decrescente dos grupos no código não corrigido; verificar que a ordenação lexicográfica sobre chaves `YYYY-MM-DD` permanece idêntica.
4. **Preservação do contrato de envio**: Verificar que `createLog` continua enviando `consumed_at` via `new Date(consumedAt).toISOString()` sem alteração.

### Unit Tests

- `toLocalDayKey` retorna a data local correta para ISOs em UTC em fusos negativos, positivos e UTC.
- `formatDay` formata o cabeçalho a partir da chave `YYYY-MM-DD` como data local (sem desvio UTC).
- Agrupamento posiciona um log noturno de fuso negativo no dia local esperado.
- `formatTime` permanece inalterado para os mesmos insumos.

### Property-Based Tests

- Gerar `consumed_at` aleatórios e fusos variados; verificar que `toLocalDayKey(consumed_at)` sempre iguala o dia de calendário local implícito por `formatTime`.
- Gerar entradas não-buggy (dia local = dia UTC); verificar que a chave corrigida iguala `consumed_at.slice(0, 10)` original (preservação).
- Verificar invariante: para qualquer conjunto de logs, a ordenação dos grupos permanece decrescente por chave de dia.

### Integration Tests

- Fluxo completo: registrar um consumo retroativo noturno (fuso negativo) e verificar que aparece sob o cabeçalho do dia local selecionado no formulário.
- Alternar entre registros de múltiplos dias e verificar que cada um cai no grupo local correto.
- Verificar consistência visual: o horário exibido (`formatTime`) e o cabeçalho do dia (`formatDay`) referem-se ao mesmo dia de calendário local.
