# Implementation Plan

- [x] 0. Preparar o ambiente de testes do frontend (Vitest)
  - O frontend ainda não possui test runner configurado (`frontend/package.json` não tem `vitest` nem script `test`)
  - Instalar dependências de desenvolvimento: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`
  - Adicionar o script `"test": "vitest --run"` em `frontend/package.json` (modo single-run, sem watch)
  - Configurar o ambiente de teste em `vite.config.ts` (`test.environment = 'jsdom'`) ou criar `vitest.config.ts`
  - **IMPORTANTE para timezone**: os testes dependem de fuso negativo (UTC-3). Fixar o fuso do processo de teste definindo `TZ=America/Sao_Paulo` (ex.: via `cross-env` no script `test`, ou configurando `process.env.TZ` em um arquivo de setup) para que `new Date(iso).getFullYear/getMonth/getDate/toLocaleDateString` reflitam UTC-3 de forma determinística
  - Criar o arquivo de teste `frontend/src/pages/DiaryPage.timezone.test.ts` (as funções `toLocalDayKey` e `formatDay` devem ser exportadas de `DiaryPage.tsx` para serem testáveis diretamente)
  - _Preparação de infraestrutura — habilita as tasks 1–4_

- [x] 1. Escrever o teste exploratório da condição de bug (ANTES de implementar a correção)
  - **Property 1: Bug Condition** - Agrupamento usa o dia local
  - **CRITICAL**: Este teste DEVE FALHAR no código não corrigido — a falha confirma que o bug existe
  - **DO NOT**: não tente corrigir o teste nem o código quando ele falhar nesta etapa
  - **NOTE**: este teste codifica o comportamento esperado — ele validará a correção quando passar após a implementação (task 3.2)
  - **GOAL**: surfacear contraexemplos que demonstram o bug em `DiaryPage.tsx` (chave de agrupamento derivada de UTC via `consumed_at.slice(0, 10)`)
  - **Scoped PBT Approach**: por ser determinístico sob fuso fixo (UTC-3), escopar a propriedade aos casos concretos que satisfazem `isBugCondition(X)` → `localCalendarDay(consumed_at) <> consumed_at.slice(0,10)`
  - Fixar/garantir o fuso UTC-3 (`TZ=America/Sao_Paulo`) no ambiente de teste
  - Casos de teste (todos esperam agrupamento no **dia local**, mas falham no código atual que usa UTC):
    - Fuso negativo, horário noturno: `consumed_at = '2025-05-07T01:30:00.000Z'` → esperar chave `'2025-05-06'` (local `06/05 22:30`); código atual produz `'2025-05-07'`
    - Fuso negativo, madrugada: `consumed_at = '2025-05-07T02:00:00.000Z'` → esperar chave `'2025-05-06'` (local `06/05 23:00`); código atual produz `'2025-05-07'`
    - Cabeçalho vs. chave: `formatDay(chave)` deve exibir o mesmo dia que `formatTime(consumed_at)` implica (local `06/05`); falha no código atual porque `formatDay` parseia a chave data-only como meia-noite UTC
  - Rodar o teste no código NÃO corrigido (`npm run test` em `frontend/`)
  - **EXPECTED OUTCOME**: o teste FALHA (correto — comprova que o bug existe)
  - Documentar os contraexemplos encontrados (ex.: "chave de `2025-05-07T01:30:00.000Z` resultou em `'2025-05-07'`, mas o horário local exibido é `22:30` de `06/05`")
  - Marcar a task como concluída quando o teste estiver escrito, executado e a falha documentada
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3_

- [x] 2. Escrever os testes de preservação (ANTES de implementar a correção)
  - **Property 2: Preservation** - Entradas não-buggy inalteradas
  - **IMPORTANT**: seguir a metodologia observation-first
  - **Observar** o comportamento no código NÃO corrigido para entradas em que o dia local = dia UTC (`NOT isBugCondition`):
    - Meio do dia (não-buggy): `consumed_at = '2025-05-06T15:00:00.000Z'` em UTC-3 → local `06/05 12:00`; observar que `slice(0,10)` já produz `'2025-05-06'`
    - `formatTime('2025-05-06T15:00:00.000Z')` → observar e registrar a saída local atual (ex.: `'12:00'`)
    - Ordenação: observar que a ordem dos grupos é decrescente por chave `YYYY-MM-DD`
  - **Escrever testes baseados em propriedade** que capturam os padrões observados a partir dos Preservation Requirements do design:
    - Para todos os `consumed_at` cujo dia local coincide com o dia UTC, `toLocalDayKey(consumed_at)` deve igualar `consumed_at.slice(0, 10)` (preservação da chave original)
    - `formatTime(consumed_at)` produz exatamente a mesma saída após a correção (não deve mudar)
    - A ordenação lexicográfica decrescente sobre chaves `YYYY-MM-DD` permanece idêntica para qualquer conjunto de logs
    - O envio ao backend permanece `new Date(consumedAt).toISOString()` (contrato de `POST /logs` inalterado)
  - Testes baseados em propriedade são recomendados: geram muitos casos ao longo do domínio (datas/horários/fusos) e garantem que o comportamento não-buggy é inalterado
  - Rodar os testes no código NÃO corrigido (`npm run test` em `frontend/`)
  - **EXPECTED OUTCOME**: os testes PASSAM (confirmam o baseline a ser preservado)
  - Marcar a task como concluída quando os testes estiverem escritos, executados e passando no código não corrigido
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 3. Corrigir o agrupamento por dia no Diário para usar a data local

  - [x] 3.1 Implementar a correção em `frontend/src/pages/DiaryPage.tsx`
    - Adicionar o utilitário `toLocalDayKey(iso: string): string` que converte um ISO UTC na chave de dia **local** `YYYY-MM-DD` usando componentes locais (`getFullYear`, `getMonth() + 1`, `getDate`), com `padStart(2, '0')`
    - Trocar a chave de agrupamento no `useMemo` `grouped`: de `const key = log.consumed_at.slice(0, 10)` para `const key = toLocalDayKey(log.consumed_at)`
    - Ajustar `formatDay(dayKey: string)` para parsear a chave `YYYY-MM-DD` em componentes e construir uma `Date` **local** (`new Date(year, month - 1, day)`), evitando que `new Date("YYYY-MM-DD")` seja interpretado como meia-noite UTC; manter a formatação `pt-BR` (`weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'`)
    - Exportar `toLocalDayKey` e `formatDay` para permitir testes diretos
    - Manter a ordenação `a[0] < b[0]` (lexicográfica decrescente) — o formato da chave continua `YYYY-MM-DD`
    - NÃO alterar o envio (`createLog({ ..., consumed_at: new Date(consumedAt).toISOString() })`) nem `formatTime`
    - _Bug_Condition: isBugCondition(input) where localCalendarDay(input.consumed_at) <> input.consumed_at.slice(0, 10)_
    - _Expected_Behavior: expectedBehavior(result) — chave e cabeçalho refletem o dia de calendário local, consistente com formatTime_
    - _Preservation: Preservation Requirements do design (formatTime, ordenação e contrato de POST /logs inalterados)_
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4_

  - [x] 3.2 Verificar que o teste exploratório da condição de bug agora passa
    - **Property 1: Expected Behavior** - Agrupamento usa o dia local
    - **IMPORTANT**: re-executar o MESMO teste da task 1 — NÃO escrever um teste novo
    - O teste da task 1 codifica o comportamento esperado; quando ele passa, confirma que o comportamento esperado foi satisfeito
    - Rodar o teste exploratório da task 1 (`npm run test` em `frontend/`)
    - **EXPECTED OUTCOME**: o teste PASSA (confirma que o bug foi corrigido — chave e cabeçalho no dia local)
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 3.3 Verificar que os testes de preservação continuam passando
    - **Property 2: Preservation** - Entradas não-buggy inalteradas
    - **IMPORTANT**: re-executar os MESMOS testes da task 2 — NÃO escrever testes novos
    - Rodar os testes de preservação da task 2 (`npm run test` em `frontend/`)
    - **EXPECTED OUTCOME**: os testes PASSAM (confirma ausência de regressões — chave original preservada, `formatTime`, ordenação e contrato de `POST /logs` inalterados)
    - Confirmar que todos os testes continuam passando após a correção
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 4. Checkpoint - Garantir que todos os testes passam
  - Rodar a suíte completa: `npm run test` em `frontend/`
  - Confirmar que o teste da condição de bug (Property 1) passa e os testes de preservação (Property 2) passam
  - Rodar `npm run build` em `frontend/` para garantir que a tipagem/compilação (`tsc -b`) permanece válida após as mudanças
  - Garantir que todos os testes passam; se surgirem dúvidas, perguntar ao usuário
