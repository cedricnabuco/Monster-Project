# Plano de Desenvolvimento — Monster Project 🖤⚡

Este documento concentra as **ideias futuras e o backlog** do projeto. Serve como
guia de evolução: o que ainda não está implementado, o que vem a seguir e as
funcionalidades planejadas para fases posteriores.

> As funcionalidades do núcleo (MVP) continuam descritas no [README](./README.md).
> Aqui ficam apenas os próximos passos.
>
> As notas de implementação abaixo vêm de uma análise do código atual
> (`.agents/tasks/app-improvement-analysis.md`). Decisões marcadas com **(decidir)**
> precisam de confirmação antes de implementar.

---

## ✅ Já implementado

Lote de **correções + quick wins de UI**:

- **Numeração de Monsters no diário** — cada registro exibe um índice (1..n) dentro do dia.
- **Melhoria do gráfico de consumo por Monster** — agora em barras horizontais
  (`layout="vertical"`, eixo categórico com `interval={0}`), mostrando todos os sabores
  sem corte.
- **Rework do streak** — o *streak atual* foi para o header (canto superior direito) e o
  painel de estatísticas mostra só o *recorde*. Além disso, a **regra mudou**: o streak
  agora conta o total de Monsters consumidos dentro de dias consecutivos (vários no mesmo
  dia somam), não apenas o número de dias.
- **Inconsistência de fuso** — `streaks`, `consumption_over_time` e `caffeine_by_period`
  agora agrupam pelo **dia local** (offset configurável `LOCAL_DAY_OFFSET_MINUTES`, default
  BRT/-180), alinhado ao diário. "Hoje" no streak também usa esse offset.
- **Export CSV** — novo `GET /export/csv` (`StreamingResponse`) com seções de monsters,
  reviews e logs; botão "Exportar CSV" no painel de estatísticas.
- **Logar erros no console** — as páginas do frontend passaram a logar o erro com
  `console.error` além da mensagem amigável.

Lote de **CRUD direto, avaliação em estrelas e gráfico semanal** (passos 2 e 3 da ordem de ataque):

- **Editar/apagar log do diário** — novos `PATCH /logs/{id}` e `DELETE /logs/{id}` em
  `routers/logs.py` + controles de editar/apagar (com diálogo de confirmação) em
  `DiaryPage.tsx`. O `PATCH` é parcial (só os campos enviados mudam) e re-agrupa o
  registro no dia local correto após editar a data/hora.
- **Apagar Monster do catálogo** — novo `DELETE /monsters/{id}` (usa o cascade já
  definido no modelo: remove a review e todos os logs do Monster) + botão de apagar no
  catálogo com diálogo de confirmação, desabilitado durante a requisição. Foi preciso
  ligar `PRAGMA foreign_keys=ON` no SQLite para o cascade de fato disparar em dev/teste.
- **Avaliação em 7 estrelas inteiras** — a antiga nota em meia estrela (`half_stars`,
  1–10) foi **removida** e substituída por `Review.stars` (inteiro 1–7) via migração
  Alembic `0003_seven_stars` (reescala proporcional 1–10 → 1–7 na subida, inverso na
  descida, nulos preservados). `schemas.ReviewUpsert` valida `ge=1, le=7`; `ranking` e
  `average_stars` (média direta, sem dividir por 2) ajustados; `StarRating.tsx`
  redesenhado para 7 estrelas inteiras com clique único (sem meia estrela/overlay) em
  todas as telas (cards, detalhe, ranking). Também removeu o bug de renderização de meia
  estrela e reduziu as estrelas da tela de detalhe de volta ao tamanho padrão.
- **Gráfico de barras — Monsters por semana** — novo `GET /stats/by-week` que agrega o
  consumo por semana ISO (segunda-feira como início), agrupando pelo **dia local**
  (`LOCAL_DAY_OFFSET_MINUTES`) de forma portável entre SQLite e Postgres; exibido como
  gráfico de barras no painel de estatísticas (com estados de carregando/vazio/erro).

Lote de **trilha de volume/mL** (passo 1 da ordem de ataque):

- **mL por lata no diário** — novo `volume_ml` (inteiro, opcional) no `Monster` (volume
  padrão da lata) e no `ConsumptionLog` (override por registro; cai no do monster quando
  nulo), seguindo o padrão de `caffeine_mg`. Migração Alembic `0004_volume_ml` adiciona as
  duas colunas (ambas nullable) e faz backfill de 473 ml nas latas existentes; o seed
  passa a gravar `volume_ml: 473`. `DiaryPage.tsx` ganhou um campo opcional de Volume (mL)
  no registro e na edição e exibe o volume efetivo (`log.volume_ml ?? monster.volume_ml`)
  em cada entrada; o volume também aparece/edita no catálogo e no detalhe da lata.
- **mL total nas stats** — novo `total_volume_ml` em `StatsSummary`, somado em
  `crud.stats_summary` como `COALESCE(ConsumptionLog.volume_ml, Monster.volume_ml, 0)`
  (volume efetivo por consumo, espelhando `total_caffeine_mg`); card "Volume total" no
  `StatsPage` ao lado do de cafeína.

---

## 🧭 Backlog de funcionalidades

### Diário — registro e edição

- ✅ ~~**mL por lata no diário**~~ — _implementado._ `volume_ml` no `Monster` (volume
  padrão da lata) + `volume_ml` opcional no `ConsumptionLog` (override por registro, cai
  no do monster se nulo), seguindo o padrão de `caffeine_mg`; migração `0004_volume_ml`
  (backfill 473 ml) + campo de Volume (mL) no `DiaryPage` (registro/edição + volume
  efetivo por entrada).
- ✅ ~~**Editar um log do diário**~~ — _implementado._ `PATCH /logs/{id}` e
  `DELETE /logs/{id}` em `routers/logs.py` + modo de edição/exclusão (com confirmação)
  em `DiaryPage.tsx`; testes de regressão em `test_api.py`.
- ✅ ~~**Numeração de Monsters no diário**~~ — _implementado._

### Estatísticas e gráficos

- ✅ ~~**mL total nas stats**~~ — _implementado._ `total_volume_ml` em `StatsSummary`,
  somado em `crud.stats_summary` como `COALESCE(ConsumptionLog.volume_ml,
  Monster.volume_ml, 0)` (volume efetivo por consumo, mesmo padrão de `caffeine_mg`) +
  card "Volume total" no `StatsPage`.
- ✅ ~~**Gráfico de barras — Monsters por semana**~~ — _implementado._ Novo endpoint
  `GET /stats/by-week` que agrega por semana ISO; a portabilidade SQLite/Postgres foi
  resolvida deixando `_local_day_column()` ciente do dialeto e normalizando o retorno em
  `_as_date` (o bucketing por semana acontece em Python). Gráfico de barras no `StatsPage`.
- ✅ ~~**Melhoria do gráfico de consumo por Monster**~~ — _implementado (barras
  horizontais mostrando todos os sabores)._
- ✅ ~~**Rework do streak**~~ — _implementado (atual no header, recorde nas stats; nova
  regra de soma de consumos; fuso corrigido)._

### Avaliações

- ✅ ~~**Avaliação em 7 estrelas inteiras**~~ — _implementado._ Substituiu a antiga meia
  estrela: `Review.half_stars` (1–10) virou `stars` inteiro (1–7) via migração Alembic
  `0003_seven_stars` (reescala proporcional 1–10 → 1–7); `schemas.ReviewUpsert` valida
  `ge=1, le=7`, `average_stars` passou a ser a média direta e `StarRating.tsx` renderiza
  7 estrelas inteiras com clique único. Simplifica a escala, corrige o bug de
  renderização de meia estrela e mantém o ranking exato.

---

## 🐛 Correções e inconsistências (achadas na análise)

- ✅ ~~**Inconsistência de fuso horário.**~~ _Corrigido:_ `crud.streaks`,
  `consumption_over_time` e `caffeine_by_period` agora agrupam pelo **dia local** via
  offset configurável (`LOCAL_DAY_OFFSET_MINUTES`, default -180/BRT), alinhado ao diário.
- ✅ ~~**Export CSV ausente.**~~ _Implementado:_ `GET /export/csv` (`StreamingResponse`
  reusando `crud.list_monsters/all_reviews/all_logs`).
- **`color` ambíguo.** O seed grava nomes em PT ("Preto/Prata") e o form grava hex; nomes
  em PT não são cores CSS válidas e caem no fallback. **(decidir)** normalizar `color`
  para hex (ou adicionar `color_hex`) — pré-requisito das bolinhas de cor no diário.
- ✅ ~~**Logar erros no console.**~~ _Feito:_ as páginas agora logam `err` com
  `console.error` além da mensagem amigável.

---

## 🚀 Próxima fase

- **Modo offline real** — registrar sem internet e sincronizar depois. Hoje o PWA só
  cacheia assets; exigiria IndexedDB + fila de sincronização + resolução de conflito.
- **Foto no registro diário** — foto do momento, não só do produto. Precisa de upload/
  armazenamento de imagem (campo em `ConsumptionLog` + storage).

---

## 📔 Diário e catálogo

- **Seleção de Monster no diário com marcadores de cor** — mostrar uma ou mais
  bolinhas de cor ao lado do nome (ex: Branco = branco; Mango Loco = laranja +
  amarelo), e ordenar a lista pelos mais recentemente consumidos primeiro.
  - A ordenação por "mais recente" é um quick win (usa os logs já carregados). As bolinhas
    de cor dependem de normalizar `color` (ver Correções).
- **CRUD completo de Monster na UI** — adicionar/editar lata direto pela tela.
  - ✅ _Apagar implementado:_ `DELETE /monsters/{id}` (cascade de review + logs; `PRAGMA
    foreign_keys=ON` no SQLite) + botão de apagar no catálogo com confirmação. Falta ainda
    um fluxo de **editar** uma lata existente pela UI.
- **Filtros e busca** no catálogo (cor, linha, cafeína, nota).
  - Pode ser no cliente (dados já vêm todos em `/monsters`) ou no servidor (query params).

---

## 🏆 Metas e gamificação

- **Wishlist** — marcar sabores que ainda quer experimentar.
- **Metas** — "experimentar toda a linha Ultra" etc.
- **Conquistas / badges** — gamificação leve.

---

## ✨ Extras

- **Localização opcional** de onde tomou (ponto marcado manualmente).
- **Comparador** — dois Monsters lado a lado.
- **Alerta de cafeína** — aviso ao passar de um limite diário (saúde).

---

## 🗺️ Ordem de ataque sugerida

> ✅ Já feito: quick wins de UI (numeração no diário, eixo do gráfico por monster, streak
> atual no topo), inconsistência de fuso + rework do streak, export CSV e log de erros.
> ✅ Também feito: **editar/apagar log**, **`DELETE /monsters`**, **avaliação em 7
> estrelas inteiras** (substituiu a meia estrela) e **gráfico semanal** (passos 2 e 3
> abaixo).
> ✅ E a **trilha de volume/mL** (passo 1 abaixo).

Próximos passos:

1. ✅ ~~**Trilha de volume/mL** (campo + migração + total nas stats)~~ — _implementado._
2. ✅ ~~**Editar/apagar log** e **`DELETE /monsters`**~~ — _implementado._
3. ✅ ~~**Avaliação em 7 estrelas inteiras** (substituiu a meia estrela) e **gráfico
   semanal**~~ — _implementado._
4. **`color` ambíguo** — normalizar para hex (ou `color_hex`); pré-requisito das bolinhas
   de cor no diário.
5. **Offline, foto no diário e gamificação** — fases posteriores.
