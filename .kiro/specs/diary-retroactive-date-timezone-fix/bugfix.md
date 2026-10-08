# Bugfix Requirements Document

## Introduction

Ao registrar um consumo retroativamente no Diário (página `DiaryPage.tsx`), o registro é agrupado e exibido na data errada. Embora o formulário mostre a data escolhida pelo usuário (ex.: terça, dia 6), o item aparece listado no dia anterior (segunda, dia 5).

A causa está na conversão de fuso horário: no envio, `consumed_at` é serializado com `new Date(consumedAt).toISOString()`, convertendo o horário local do input `datetime-local` para UTC. O agrupamento por dia usa `log.consumed_at.slice(0, 10)`, que extrai a data em **UTC**, enquanto a exibição do horário (`formatTime`) e do dia (`formatDay`) usam formatação **local** (`toLocale*`). Em fusos negativos (ex.: UTC-3), horários da madrugada da data escolhida recuam para o dia anterior em UTC, fazendo o log cair no grupo de dia errado e gerando descompasso entre o horário exibido e o cabeçalho do dia.

Impacto: usuários em fusos negativos veem consumos retroativos (e consumos de madrugada) agrupados no dia errado, comprometendo a confiabilidade do Diário.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN o usuário registra um consumo cujo horário local, convertido para UTC, cai em um dia de calendário diferente (ex.: fuso UTC-3 e horário entre 00:00 e 02:59 da data escolhida) THEN o sistema agrupa o log no dia anterior ao da data selecionada no formulário

1.2 WHEN o agrupamento por dia é calculado via `log.consumed_at.slice(0, 10)` THEN o sistema usa a data em UTC, divergindo da data local exibida pelo horário (`formatTime`) do mesmo registro

1.3 WHEN o cabeçalho do grupo é renderizado com `formatDay(day)` a partir da chave de dia em UTC THEN o sistema exibe um dia de calendário que pode não corresponder à data que o usuário selecionou no formulário

### Expected Behavior (Correct)

2.1 WHEN o usuário registra um consumo cujo horário local, convertido para UTC, cai em um dia de calendário diferente THEN o sistema SHALL agrupar o log na data **local** selecionada no formulário

2.2 WHEN o agrupamento por dia é calculado THEN o sistema SHALL derivar a chave de dia a partir da data **local** do `consumed_at`, mantendo consistência com o horário exibido (`formatTime`) do mesmo registro

2.3 WHEN o cabeçalho do grupo é renderizado THEN o sistema SHALL exibir o dia de calendário **local** correspondente à data selecionada pelo usuário

### Unchanged Behavior (Regression Prevention)

3.1 WHEN o horário local do consumo e sua conversão para UTC estão no mesmo dia de calendário THEN o sistema SHALL CONTINUE TO agrupar e exibir o log na data correta

3.2 WHEN o horário de um registro é exibido via `formatTime` THEN o sistema SHALL CONTINUE TO mostrar o horário local no formato atual (HH:MM, pt-BR)

3.3 WHEN logs de múltiplos dias são listados THEN o sistema SHALL CONTINUE TO ordenar os grupos do dia mais recente para o mais antigo

3.4 WHEN um consumo é enviado ao backend via `POST /logs` THEN o sistema SHALL CONTINUE TO persistir o `consumed_at` sem alterar o contrato da API existente

## Derivação da Condição de Bug

**Bug Condition** — identifica entradas que disparam o bug:

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type { consumedAtLocal: LocalDateTime, tzOffsetMinutes: integer }
  OUTPUT: boolean

  // O dia de calendário local difere do dia de calendário em UTC
  RETURN localCalendarDay(X.consumedAtLocal) <> utcCalendarDay(toUTC(X.consumedAtLocal))
END FUNCTION
```

Em fusos negativos (UTC-N), a conversão local→UTC **avança** o relógio em N horas, portanto a chave de dia em UTC pode cair no **dia seguinte** ao local. Em fusos positivos (UTC+N), a conversão **recua**, podendo cair no **dia anterior**. O bug ocorre sempre que o dia de calendário local e o dia de calendário em UTC divergem.

**Property — Fix Checking** (comportamento correto para entradas buggy):

```pascal
// Property: Fix Checking - agrupamento usa dia local
FOR ALL X WHERE isBugCondition(X) DO
  groupKey ← groupDiaryLogsByDay'(X)
  ASSERT groupKey = localCalendarDay(X.consumedAtLocal)
  ASSERT dayHeader(groupKey) matches localCalendarDay(X.consumedAtLocal)
END FOR
```

**Preservation — Preservation Checking** (entradas não-buggy inalteradas):

```pascal
// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT groupDiaryLogsByDay(X) = groupDiaryLogsByDay'(X)
END FOR
```

- **F**: lógica atual de agrupamento usando `consumed_at.slice(0, 10)` (data UTC)
- **F'**: lógica corrigida que deriva a chave de dia a partir da data local do `consumed_at`

**Contraexemplo concreto** (UTC-3): usuário seleciona `06/05 22:30` no `datetime-local`.
- Envio: `new Date('2025-05-06T22:30').toISOString()` → `2025-05-07T01:30:00.000Z` (dia **07** em UTC).
- Agrupamento: `consumed_at.slice(0, 10)` → `"2025-05-07"`, agrupando no dia **07**.
- Exibição do horário: `formatTime` (local) mostra `22:30` do dia **06**.
- Resultado: descompasso entre o grupo de dia (UTC, dia 07) e a data/horário local (dia 06) que o usuário selecionou.

O relato do usuário (dia 6 caindo no dia 5) é a mesma classe de defeito: a chave de agrupamento derivada de UTC via `slice(0,10)` diverge da data local selecionada no formulário sempre que `localCalendarDay <> utcCalendarDay`. A correção deve derivar a chave de dia a partir da data **local** do `consumed_at`, mantendo consistência com `formatTime`.
