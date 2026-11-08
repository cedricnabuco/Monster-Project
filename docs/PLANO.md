# Plano de Implementação — Monster Project 🖤⚡

Este documento organiza o [BACKLOG](../BACKLOG.md) em **ondas de entrega** com ordem
de implementação. É a **fonte de verdade** enquanto as tarefas são refinadas e
removidas antes de começar a implementar — edite aqui conforme for decidindo o que
entra e o que sai.

> O que **já foi feito** está no [CHANGELOG](../CHANGELOG.md).
> As ideias cruas e a priorização aproximada ficam no [BACKLOG](../BACKLOG.md).
> A visão geral e as instruções de uso estão no [README](../README.md).

## 🏷️ Status das tarefas (legenda)

Cada tarefa é marcada com uma checkbox indicando seu estado:

- `- [ ]` **A fazer** — ainda será implementada.
- `- [x]` **Feita** — já concluída (o detalhe entra no [CHANGELOG](../CHANGELOG.md)).
- `- [~]` **Não será feita** — descartada de propósito; o título fica ~~riscado~~.

> O status fica no título de cada task (ex.: `### - [ ] Task 1 — ...`). Atualize a
> checkbox conforme o trabalho avança.

---

## 🎯 Problema

O backlog acumula muitas funcionalidades em várias categorias, **sem uma ordem de
execução**. Este plano reorganiza tudo em **ondas por valor/esforço** (quick wins
primeiro, esforço maior depois), com **granularidade variável**: itens simples ganham
uma boa descrição; itens que exigem decisão de design ganham uma sub-tarefa
`[REFINAR]` **antes** de qualquer código.

## ✅ Requisitos do plano

- Ondas por **valor/esforço**, misturando categorias do backlog.
- Ideias 💡 e itens firmes (não-💡) tratados **no mesmo nível** de prioridade.
- `[REFINAR]` antes de implementar: **novo fluxo do diário, exportar, importar, stats
  mais rica, metas e conquistas**.
- Cada tarefa é um **incremento demonstrável**, construindo sobre o anterior, sem
  deixar código órfão.
- **Fora do plano de propósito:** "organizar as pastas do projeto" (a estrutura atual
  está aceitável) e todas as **Fases posteriores** (Second Remaster do frontend,
  APK/PWA instalável, modo offline real, foto no registro diário).

## 🧱 Background (estado atual verificado)

- **Backend:** FastAPI + SQLAlchemy 2.x + Alembic + Pydantic v2. Routers:
  `monsters`, `reviews`, `logs`, `stats`, `export`. Modelos `Monster` / `Review` /
  `ConsumptionLog`. `Monster.color` já é hex `#RRGGBB`; `background_image` já existe.
  Migrações até `0005`. Stats agregam por **dia local** (`LOCAL_DAY_OFFSET_MINUTES`).
- **Frontend:** React + TypeScript + Vite (PWA), Tailwind, Recharts. Páginas:
  `CatalogPage`, `RankingPage`, `DiaryPage`, `StatsPage`, `MonsterDetailPage`.
  Componentes compartilhados: `StarRating`, `MonsterCard`, `ConfirmDialog`,
  `StateViews`, `Layout`. O diário usa um formulário linear fixo no topo e tem
  editar/apagar inline por registro.
- **Testes:** cobertura forte no backend (`test_api.py`, testes de migração); fraca no
  frontend (`MonsterCard`, `StarRating`, dois testes de `DiaryPage`).

## 📐 Convenções

- `[REFINAR]` = sub-tarefa de **decisão de UX/design antes de codar** (traz perguntas
  em aberto; não produz código).
- Cada tarefa indica se toca **BACK** (API/migração), **FRONT** (UI) ou **AMBOS**, com
  requisitos de **Testes** e um **Demo** (como validar o incremento).

---

## 🌊 Ondas

```mermaid
graph LR
  O1[Onda 1<br/>Quick wins diario+catalogo] --> O2[Onda 2<br/>Catalogo rico]
  O2 --> O3[Onda 3<br/>Novo fluxo do diario REFINAR]
  O3 --> O4[Onda 4<br/>Stats mais ricas]
  O4 --> O5[Onda 5<br/>Export CONGELADA]
  O5 --> O6[Onda 6<br/>Ranking intl + Wishlist]
  O6 --> O7[Onda 7<br/>Metas e Conquistas REFINAR]
  O7 --> O8[Onda 8<br/>Extras de UX]
  O8 --> O9[Onda 9<br/>Qualidade tecnica]
```

---

## - [x] Task 0 — Criar o documento do plano (`docs/PLANO.md`)

**Objetivo:** gravar este plano completo (problema, requisitos, background, diagrama de
ondas e todas as tarefas da Onda 1 à 9). Docs.
**Guidance:** este próprio documento; fonte de verdade enquanto o usuário remove
tarefas antes de implementar.
**Demo:** abrir `docs/PLANO.md` no GitHub e ver o plano em ondas com o diagrama mermaid
renderizado.

---

## 🌊 Onda 1 — Quick wins de diário e catálogo

_Atrito baixo, valor imediato._

### - [~] ~~Task 1 — Editar lata pela UI (catálogo)~~
> **Não será feita** (decisão do usuário). O backend (`PATCH /monsters/{id}` parcial +
> validação de hex + testes) já existe e permanece; apenas o fluxo de UI no catálogo foi
> descartado.

**Objetivo:** adicionar o fluxo de edição de uma lata existente direto na tela (apagar
já existe). **FRONT** (+**BACK** se faltar `PATCH /monsters/{id}`).
**Guidance:** reaproveitar o formulário de criação em modo "editar"; pré-preencher
todos os campos (nome, linha, cor hex, sabor, cafeína, calorias, açúcar, volume, país,
foto, `background_image`); validar hex no mesmo padrão do backend.
**Testes:** regressão de API do `PATCH` parcial + teste do formulário em modo edição.
**Demo:** abrir uma lata, editar volume e cor, salvar e ver refletido no card e no
detalhe.

### - [x] Task 2 — Marcadores de cor na seleção + ordenação por recente (diário)
**Objetivo:** bolinha(s) de cor ao lado do nome na seleção do diário e listar os
monsters consumidos mais recentemente primeiro. **FRONT**.
**Guidance:** ler `monster.color` (hex) direto; ordenar as opções do select pelos logs
já carregados (mais recente primeiro), demais em seguida.
**Testes:** util de ordenação "mais recente primeiro" a partir de uma lista de logs.
**Demo:** o select mostra bolinha de cor e o último monster consumido aparece no topo.

### - [x] Task 3 — 💡 Registro rápido ("tomei de novo")
**Objetivo:** botão de 1 toque para logar de novo uma lata já consumida, reusando a
última situação/volume. **FRONT** (`POST /logs`).
**Guidance:** em cada entrada do diário, um botão que cria um log com `monster_id`,
`situation` e `volume_ml` do registro-fonte e `consumed_at = agora`; feedback otimista.
**Testes:** o payload reusa situação/volume e usa o horário atual.
**Demo:** clicar "Tomei de novo" e ver um novo registro no topo do dia atual.

---

## 🌊 Onda 2 — Catálogo mais rico

_Navegação e descoberta._

### - [x] Task 4 — Filtros e busca no catálogo
**Objetivo:** filtrar/buscar por nome, linha, cafeína e nota. **FRONT** (cliente, já que
`/monsters` traz tudo).
**Guidance:** busca textual + filtros combinados com AND; reutilizar `StateViews` para
o estado vazio. (O filtro por cor foi descartado por decisão do usuário; o painel de
filtros abre por um botão chevron ao lado da barra de busca.)
**Testes:** util de filtragem combinada.
**Demo:** filtrar "linha Ultra + nota ≥ 5" e ver a lista encolher corretamente.

### - [x] Task 5 — 💡 Ordenação e agrupamento do catálogo
**Objetivo:** alternar ordenação (nota, nome, cafeína, mais consumido) e agrupar por
linha. **FRONT**.
**Guidance:** opera sobre o conjunto já filtrado da Task 4; "mais consumido" deriva da
contagem de logs.
**Testes:** util de ordenação por cada chave e de agrupamento por linha.
**Demo:** ordenar por "mais consumido" e agrupar por linha, com cabeçalhos de grupo.

### - [x] Task 6 — 💡 Estado "não experimentado" visível
**Objetivo:** destacar no catálogo o que ainda falta provar. **FRONT**.
**Guidance:** badge/realce quando `review.tried` for falso/ausente; filtro opcional
"só não experimentados" (encaixa na Task 4); gancho conceitual para Wishlist/Metas.
**Testes:** componente do card mostra/oculta o badge conforme o estado.
**Demo:** latas não experimentadas destacadas e isoláveis por um filtro.

### - [x] Task 7 — Popular o catálogo com latas internacionais
**Objetivo:** ampliar o seed/catálogo com sabores de outros países. **BACK** (seed).
**Guidance:** estender `seed.py` com entradas internacionais (nome, linha, país, cor
hex, nutrição, volume); garantir **idempotência** (não duplicar ao rodar de novo).
**Testes:** seed idempotente; novos itens com cor hex válida e país preenchido.
**Demo:** subir o app e ver latas internacionais no catálogo, com país e cor corretos.

---

## 🌊 Onda 3 — Novo fluxo de cadastrar no diário

_O item que precisava de refinamento — agora com as decisões de UX fechadas._

### - [x] Task 8 — Desenho do novo fluxo (decisões de UX fechadas)
**Objetivo:** fechar o fluxo **antes de codar**. Sem código de app (só este desenho no
plano). Substitui o antigo `[REFINAR]` de perguntas em aberto.

**Decisões fechadas:**
- **Gatilho:** botão **"Registrar consumo"** na `DiaryPage`. O formulário deixa de ficar
  fixo no topo.
- **Modal flutuante:** centralizada na tela, com o **fundo embaçado/escurecido** (overlay
  com `backdrop-blur` + escurecido). **Clicar fora cancela e fecha**; fecha também no
  **Escape**. Espelha o padrão do `ConfirmDialog` (overlay, foco inicial no painel,
  `role="dialog" aria-modal`).
- **Atalhos de 1 toque (topo da modal):** as **3 latas mais consumidas nos últimos 30
  dias** (janela por dia local). Se houver menos de 3 no período, **completa com as mais
  consumidas de todo o histórico** (sempre tenta mostrar 3; dedup; desempate estável).
  Cada atalho mostra a bolinha de cor (`ColorDot`) + nome.
- **Ação do atalho (1 toque):** cadastra **lata + "agora"**, com `situation: null` e
  `volume_ml: null` (o volume padrão da lata é resolvido na exibição). Registro cru e
  instantâneo.
- **Comportamento no clique do atalho:** a modal **espera a resposta da API** e só fecha
  após o `201`. Durante o POST, o atalho clicado mostra um **spinner (bolinha girando)** e
  fica **desabilitado** (evita duplo clique). Erro segue o padrão da página.
- **Formulário completo (abaixo dos atalhos):** os mesmos campos de hoje (`MonsterSelect`,
  situação, volume, "quando" com default "agora") + botão **Confirmar** no fim.
- **O que NÃO muda:** `POST /logs` e o shape do payload; editar/apagar inline; "Tomei de
  novo" por registro na lista.

**Mini-wireframe (textual):**
```
[ Diário ]                              ( Registrar consumo )  ← botão abre a modal

┌───────────────── modal (fundo embaçado, clicar fora fecha) ─────────────────┐
│  Registrar consumo                                               [ × ]       │
│  Mais consumidas (últimos 30 dias) — 1 toque registra agora:                 │
│   [● Mango Loco]   [● Ultra Paradise]   [● Zero Sugar]        ← spinner no    │
│                                                                 item clicado  │
│  ──────────────────────────────────────────────────────────                 │
│  Qual Monster?   [ MonsterSelect ▾ ]                                         │
│  Situação        [ ....................... ]                                 │
│  Volume (mL)     [ ....... ]                                                 │
│  Quando          [ datetime-local = agora ]                                  │
│                                                   ( Confirmar )              │
└──────────────────────────────────────────────────────────────────────────── ┘
```
**Demo:** abrir este `PLANO.md` e ver a Onda 3 com o fluxo decidido (gatilho, modal com
blur, 3 atalhos 30d com fallback pro histórico, ação de 1 toque com spinner, confirmar,
cancelar ao clicar fora/Escape).

### - [x] Task 9 — Modal de registro + formulário migrado (estrutura)
**Objetivo:** criar o componente de modal flutuante e mover o formulário de registro
atual pra dentro dele, sem quebrar o registro. **FRONT**.
**Guidance:** criar um componente de modal reutilizável (ex.: `Modal`) espelhando o
`ConfirmDialog` — overlay `fixed inset-0` com fundo embaçado (`backdrop-blur` +
escurecido), painel centralizado, fecha ao clicar fora e no Escape, foco inicial dentro
do painel, `role="dialog" aria-modal`. Adicionar o botão "Registrar consumo" na
`DiaryPage`; extrair o `<form>` de criação para um componente próprio (ex.:
`LogEntryForm`) renderizado dentro da modal, mantendo `createLog`/`POST /logs` e o reset
dos campos. A edição inline continua usando os mesmos campos, fora da modal. Não quebrar
os testes existentes de `DiaryPage`.
**Testes:** a modal abre pelo botão e fecha ao clicar fora/Escape; submeter o formulário
dentro da modal chama a API com o payload correto e insere o log no topo.
**Demo:** clicar "Registrar consumo", ver a modal com fundo embaçado, registrar um
consumo pelo formulário completo e ver o novo log no topo do dia; clicar fora fecha sem
registrar.

### - [x] Task 10 — Atalhos das 3 mais consumidas (últimos 30 dias)
**Objetivo:** adicionar, no topo da modal, os atalhos de 1 toque para as 3 latas mais
frequentes. **FRONT**.
**Guidance:** criar uma função pura (em `diaryMonsterOrder.ts` ou util novo) que recebe
`logs` + `monsters` e retorna as top-3 por contagem nos últimos 30 dias (janela por dia
local), completando com as mais consumidas de todo o histórico quando houver menos de 3
(sempre tenta 3; dedup; desempate estável). Renderizar os atalhos com `ColorDot` + nome.
No clique: `POST /logs` com `{ monster_id, situation: null, volume_ml: null, consumed_at:
agora ISO }`, aguardar o `201`, inserir o log no topo e **fechar a modal**; durante a
espera, mostrar um spinner no atalho clicado e desabilitá-lo. Erro segue o padrão da
página.
**Testes:** a função de top-3 (contagem na janela de 30d, fallback pro histórico, dedup,
caso com menos de 3 disponíveis); o clique no atalho monta o payload cru correto e fecha
a modal após sucesso; o spinner aparece durante o POST.
**Demo:** abrir a modal, ver as 3 latas mais consumidas no último mês, clicar numa delas,
ver a bolinha de carregando, a modal fechar e o novo registro aparecer no topo com
"agora".

---

## 🌊 Onda 4 — Estatísticas mais ricas

_Os `[REFINAR]` originais foram fechados num refino com o usuário. As decisões
de UX/escopo estão abaixo, na Task 11._

### - [x] Task 11 — Desenho da Onda 4 (decisões de UX fechadas)
**Objetivo:** fechar o desenho das stats **antes de codar** (substitui os antigos
`[REFINAR]` das Tasks 11–15). Sem código de app, só este desenho. Docs.

**Decisões fechadas:**
- **Período global (1 controle):** um **dropdown** único no topo da `StatsPage` recalcula
  **todos** os gráficos e cards. Fechado, mostra o período atual escrito; aberto, lista
  todos. Valores: `week`, `month`, `90d`, `180d`, `year`, `all`. Default **`90d`**.
- **Bucket automático pela janela:** o próprio período define a unidade de cada ponto
  da série temporal, para nunca ficar rasteiro (o uso típico é 1–2 latas/dia). O
  bucketing é feito **no backend em Python puro** (paridade SQLite/Postgres, como o
  `consumption_by_week` já faz).
- **Janela (dias locais, inclusiva até hoje):** reusa `_local_today()` e o offset
  `LOCAL_DAY_OFFSET_MINUTES`. `all` = sem limite inferior.
- **Filtro no backend:** cada endpoint de série ganha `?period=` (enum; valor inválido
  → **422**), filtrando pelo **dia local** via `_local_day_column()`.
- **Cores das latas:** o schema `ConsumptionByMonster` ganha `color: str | None`
  (fonte única no backend); o gráfico por-lata usa `<Cell fill={color ?? ACCENT}>`.
- **Gráficos:** mantém os gráficos atuais aplicando período + cores, **unificando a
  série temporal** num único gráfico de barras (`over-time` bucketizado), que
  **aposenta** o gráfico "por semana" separado e a linha diária fixa. Nos cards,
  **remove "Média estrelas"**.
- **Cards refletem o período:** Consumos, Favorito, Cafeína total e Volume total vêm do
  `summary?period=`. **"Provados"** e **"Recorde de streak"** continuam **globais** por
  natureza.
- **Heatmap segue o período global:** grade pequena em `week`/`month`, cheia em
  `year`/`all`.
- **Card de destaques (dinâmico, sem placeholders):**
  - Sempre: "X latas no período", "sabor favorito do período", "cafeína no período".
  - "Dia de maior consumo": só quando há consumo no período.
  - "Sabor raro": lata consumida no período cujo `monster_id` está entre os **5 sabores
    menos consumidos de todo o histórico** (só latas com ≥1 log).
  - "Estreia": lata cujo **primeiro consumo de todos os tempos** (MIN `consumed_at`
    local) cai dentro da janela.
  - "Internacional": lata do período com `country != "Brasil"` ou nulo (mesma regra do
    catálogo). É **só mais um destaque**, sem prioridade especial.
  - Opcionais aparecem só quando aplicáveis; nada de placeholder vazio.

**Tabela período → janela → bucket:**

| period | janela              | bucket                  |
| ------ | ------------------- | ----------------------- |
| `week` | 7 dias              | dia                     |
| `month`| 30 dias             | dia                     |
| `90d`  | 90 dias             | semana (segunda ISO)    |
| `180d` | 180 dias            | semana (segunda ISO)    |
| `year` | 365 dias            | mês                     |
| `all`  | histórico todo      | mês                     |

**Demo:** abrir este `PLANO.md` e ver a Onda 4 com o desenho fechado (período global,
tabela janela→bucket, cores por lata, cards que refletem o período, heatmap e regras do
card de destaques).

### - [x] Task 12 — Recorte por período no backend (fundação)
**Objetivo:** criar os helpers de período/bucketing e expor `?period=` nos endpoints de
série, sem mudar ainda o frontend. **BACK**.
**Guidance:** em `crud.py`, `period_window(period) -> (start|None, end)` em dias locais
(reusa `_local_today()`; `all` sem limite inferior) e `bucket_for(period) ->
'day'|'week'|'month'`; estender `consumption_over_time`, `caffeine_by_period` e
`stats_summary` para aceitar `period` e filtrar os logs pelo dia local na janela. A série
temporal agrega pelo bucket do período em Python puro. Validar `period` no router (enum;
inválido → 422).
**Testes:** `period_window` por período (bordas inclusivas no dia local, `all` sem
limite); bucketing dia/semana/mês; `summary` recortado.
**Demo:** `over-time?period=year` → ~12 pontos mensais; `?period=week` → pontos diários;
`summary?period=month` → totais do mês.

### - [x] Task 13 — Cor no by-monster + endpoints de destaques e heatmap
**Objetivo:** completar a API da Onda 4. **BACK**.
**Guidance:** (a) `ConsumptionByMonster` ganha `color: str | None`, preenchido em
`consumption_by_monster`, que passa a aceitar `?period=`; (b) `GET /stats/highlights?
period=` com `schemas.PeriodHighlights` (`total_count`, `favorite {id,name,color,count}`,
`caffeine_mg` e os opcionais `top_day {day,count}`, `rare [...]`, `debut [...]`,
`international [...]`, listas vazias quando não se aplica); (c) `GET /stats/heatmap?
period=` → `list[{day, count}]` por dia local na janela. Regras de highlight: favorito =
mais consumido no período; raro = `monster_id` no conjunto dos 5 menos consumidos de todo
o histórico (só ≥1 log) e consumido no período; estreia = MIN(`consumed_at`) local na
janela; internacional = `country != "Brasil"` ou nulo, consumido no período.
**Testes:** `by-monster` com `color` e período; cada regra de highlight (favorito, raro
com o corte dos 5 menos, estreia dentro/fora, internacional incluindo `country` nulo,
card sem opcionais quando vazio); heatmap por dia local.
**Demo:** `highlights?period=all` com favorito/cafeína/total (+ raro/estreia/intl quando
houver); `by-monster?period=month` com a cor hex por lata.

### - [x] Task 14 — Seletor de período global + cards/gráficos reagindo
**Objetivo:** plugar o período na tela e aplicar as cores, sem heatmap/destaques ainda.
**FRONT**.
**Guidance:** `api/client.ts` ganha o param `period` em
`getStatsSummary/getByMonster/getOverTime/getCaffeine`; `types.ts` ganha `StatPeriod` e
`color` em `ConsumptionByMonster`. Criar `PeriodSelector` (dropdown que, fechado, mostra o
período atual escrito; abre com os 6 períodos; default **`90d`**) no topo do `StatsPage`,
com refetch ao trocar. **Remover** o card "Média
estrelas"; Consumos/Favorito/Cafeína total/Volume total vêm do `summary?period=`;
"Provados" e "Recorde de streak" seguem globais. Gráfico por-monster com `<Cell fill={color
?? ACCENT}>`. Unificar a série temporal num único gráfico de barras via `over-time?period=`
(bucket do backend), aposentando o "por semana" e a linha diária; `tickFormatter` por
bucket (dia `dd/MM`, semana `dd/MM` da segunda, mês `MM/AAAA`). Cafeína no mesmo bucket.
Estados carregando/vazio/erro via `StateViews`.
**Testes:** o seletor troca o período e dispara novo fetch; por-monster renderiza uma cor
por barra; `tickFormatter` por bucket; o card "Média estrelas" não existe mais.
**Demo:** trocar para "Ano" → 12 barras mensais, barras por lata coloridas e cards
recalculados pro período.

### - [x] Task 15 — Heatmap + card de destaques e fechamento da onda
**Objetivo:** montar as duas visões novas e amarrar tudo. **FRONT**.
**Guidance:** `getHeatmap(period)` e `getHighlights(period)` no client/tipos; componente
de heatmap (grade de dias estilo GitHub, intensidade numa escala derivada do verde de
acento; grade pequena em `week`/`month`, cheia em `year`/`all`) consumindo
`/stats/heatmap?period=`; `HighlightsCard` dinâmico (frases fixas sempre; dia de maior
consumo/raro/estreia/internacional só quando preenchidos), usando `ColorDot`/cor da lata.
Ambos reagem ao `PeriodSelector`. Atualizar o `CHANGELOG.md` (lote "Onda 4") e marcar as
Tasks 11–15 no `PLANO.md`.
**Testes:** render do heatmap com mock (escala) e do `HighlightsCard` (caso completo e só
com os campos fixos).
**Demo:** trocar o período e ver o heatmap e os destaques reagirem; um consumo
internacional/raro aparece como destaque.

---

## 🌊 Onda 5 — Exportação (CONGELADA ❄️)

> **❄️ Feature congelada (decisão do usuário).** Depois de implementar o botão único de
> exportar, o usuário avaliou que não usaria a função e pediu para **congelá-la**: o
> botão foi **removido da UI** das Estatísticas. A onda não é descartada — deve ser
> **descongelada** numa fase futura (anotado no [BACKLOG](../BACKLOG.md)).
>
> **O que permanece em disco (desplugado, pronto pra descongelar):**
> - Backend: `routers/export.py` e os endpoints `GET /export/json` + `GET /export/csv`.
> - Frontend: as funções `exportJson`/`exportCsv` em `api/client.ts` e o componente
>   `ExportMenu.tsx` (+ `ExportMenu.test.tsx`), **sem** nenhum import ativo nas páginas.
>
> **Para descongelar:** replugar o `<ExportMenu/>` no cabeçalho da `StatsPage`
> (reintroduzindo os handlers `handleExport`/`handleExportCsv` e os estados
> `exporting`/`exportingCsv`) ou um gatilho equivalente.

### - [~] ~~Task 16 — Unificar os botões de export num dropdown "Exportar"~~
> **Congelada** após a implementação. O dropdown `ExportMenu` chegou a ser construído e
> testado, mas o botão foi **removido do cabeçalho das Estatísticas** por decisão do
> usuário; no lugar dele, o seletor de período (`PeriodSelector`) passou para o
> cabeçalho. O componente e seus testes ficam no repositório para quando a feature for
> descongelada.

**Objetivo (congelado):** substituir os dois botões soltos ("Exportar JSON" / "Exportar
CSV") por um único botão "Exportar" que abre um menu com os formatos. **FRONT**.

### - [~] ~~Task 17 — 💡 Implementar importação de dados~~
> **Não será feita agora** (decisão do usuário). Segue a mesma sorte do resto da onda:
> congelada para uma fase futura (ver [BACKLOG](../BACKLOG.md)).

**Objetivo (adiado):** reimportar um JSON exportado para restaurar/migrar, com validação
de schema. **AMBOS**.

---

## 🌊 Onda 6 — Ranking internacional e Wishlist

### - [x] Task 18 — Aba Ranking internacional
**Objetivo:** nova aba/visão de ranking incluindo as latas internacionais (por consumo,
nota, etc.). **AMBOS** se precisar de endpoint; senão **FRONT**.
**Guidance:** reusar o pódio data-driven (`background_image`/`color`); alternar critério
(nota, consumo). Depende da Task 7.
**Testes:** ordenação correta por critério.
**Demo:** alternar entre ranking por nota e por consumo, com internacionais presentes.
**Adendo:** a navbar mantém as **4 abas** originais (Catálogo, Ranking, Diário, Stats) e o
ranking internacional virou um **botão toggle "Internacional"** dentro da própria
`RankingPage`, ao lado do título "Ranking", espelhando o botão "Modo internacional" do
catálogo (ícone de troféu azul à esquerda do texto). A partição por país usa a **mesma
regra do catálogo** (`filterMonsters` com `mode` `national`/`international`;
`country === 'Brasil'` é nacional, o resto — incluindo país nulo — é internacional), sem
sobreposição entre os modos:
- **Modo nacional** (default) — lista **apenas as latas nacionais** com a alternância de
  critério (**Por nota** / **Por consumo**; no modo consumo cada lata mostra um selo com a
  contagem).
- **Modo internacional** — ao ativar o botão, lista **apenas as latas internacionais**,
  **trava em "Por nota"** (o seletor de critério some) e não mostra selo de consumo. A
  escolha de critério do modo nacional é preservada ao alternar de volta.

### - [~] Task 19 — Wishlist
**Objetivo:** marcar sabores que ainda quer experimentar. **AMBOS**.
**Guidance:** flag de wishlist (em `Review` ou tabela própria — decidir na
implementação, migração Alembic se precisar); toggle na UI + filtro "na wishlist";
conecta com a Task 6.
**Testes:** marcar/desmarcar + migração se houver nova coluna/tabela.
**Demo:** marcar uma lata como desejada e filtrá-la no catálogo.

---

## 🌊 Onda 7 — Metas e conquistas (gamificação)

### - [x] Task 20 — [REFINAR] Catálogo de metas e regras de badges
**Objetivo:** definir quais metas ("experimentar toda a linha Ultra") e quais
conquistas/badges e suas regras. Sem código.
**Entregável:** lista de metas e badges com a regra de cada uma e como o progresso é
calculado.
**Demo:** especificação aprovada de metas e badges.

**Catálogo aprovado** (ids são slugs estáveis; cada badge tem `current`/`target`
e desbloqueia quando `current >= target` **e** `target > 0`; `target == 0` nunca
desbloqueia — ex.: catálogo vazio). As badges são agrupadas em três categorias:

- **Coleção** (fonte: `Review.tried == true`)
  - `collection-first-sip` "Primeiro Gole" — target **1** (latas provadas).
  - `collection-explorer` "Explorador" — target **10** (latas provadas).
  - `collection-completionist` "Colecionador" — target **= nº de latas no
    catálogo** (dinâmico; catálogo vazio ⇒ target 0, não aplicável).
  - `collection-globetrotter` "Passaporte" — target **3** (`Monster.country`
    distintos e não-nulos entre latas provadas).
  - `collection-line-<slug>` "Linha {Nome} completa" — uma por **linha
    principal**: current = latas provadas da linha, target = total de latas da
    linha no catálogo. `<slug>` = nome da linha em minúsculas com espaços→hífen.
    "Linhas principais" = as **5** linhas distintas (`Monster.line` ignorando
    nulos) com mais latas no catálogo, desempate estável por nome.
- **Hábito** (fonte: `ConsumptionLog` + sequências)
  - `habit-logger` "Diário Ativo" — target **25** (total de consumos).
  - `habit-centurion` "Centurião" — target **100** (total de consumos).
  - `habit-streak-7` "Semana Cheia" — target **7** (usa `best_streak`).
  - `habit-streak-30` "Mês de Fogo" — target **30** (usa `best_streak`).
- **Curadoria** (fonte: `Review.stars`)
  - `curation-critic` "Crítico" — target **10** (latas com `stars` não-nulo).
  - `curation-perfectionist` "Nota Máxima" — target **1** (`stars == 7` em ≥1 lata).

O progresso é **derivado dos dados** a cada chamada (motor sem estado); a **data**
de desbloqueio é persistida na tabela `badge_unlocks` e reconciliada por requisição
(insere ao conquistar, apaga ao revogar, nunca reescreve enquanto conquistada).

### - [x] Task 21 — Metas
**Objetivo:** implementar metas e progresso. **AMBOS**.
**Guidance:** derivar progresso de reviews/logs (ex.: % da linha Ultra experimentada);
endpoint de progresso + UI; migração só se precisar persistir metas customizadas.
**Testes:** cálculo de progresso por meta.
**Demo:** meta com barra de progresso avançando ao experimentar latas da linha.

**Entregue:** motor `backend/app/gamification.py` (`evaluate_gamification`) +
endpoint `GET /gamification` (`GamificationOut`/`BadgeOut`) + card "Metas e
conquistas" na StatsPage, com barra de progresso por badge agrupada por categoria.

### - [x] Task 22 — Conquistas / badges
**Objetivo:** gamificação leve com badges concedidas por regras. **AMBOS**.
**Guidance:** avaliar as regras da Task 20 sobre os dados; exibir badges
conquistadas/bloqueadas; construir sobre a lógica de progresso da Task 21.
**Testes:** concede badge quando a regra é satisfeita; não concede antes.
**Demo:** desbloquear uma badge ao atingir a condição e vê-la destacada.

**Entregue:** tabela `badge_unlocks` (migração `0006_badge_unlocks`) persistindo a
**data** de desbloqueio, com reconciliação transacional **idempotente e revogável**
no motor (conquistar grava `unlocked_at`; desfazer a condição apaga o registro;
re-conquistar grava uma data nova). O card exibe `dd/MM/AAAA` nas conquistadas e
nenhuma data nas bloqueadas.

---

## 🌊 Onda 8 — Extras de UX

### - [~] ~~Task 23 — 💡 Tema claro/escuro~~
> **Não será feita** (decisão do usuário).

**Objetivo:** alternância de tema respeitando a preferência do sistema (hoje só
escuro). **FRONT**.
**Guidance:** tokens de tema via Tailwind (classe `dark`); toggle persistido
(localStorage) + `prefers-color-scheme` como default.
**Testes:** o toggle alterna a classe e persiste a escolha.
**Demo:** alternar entre claro e escuro e recarregar mantendo a escolha.

### - [~] ~~Task 24 — 💡 Tags nos registros do diário~~
> **Não será feita** (decisão do usuário).

**Objetivo:** marcar contexto ("academia", "madrugada", "estudo") e filtrar/estatísticas
por tag. **AMBOS**.
**Guidance:** tags em `ConsumptionLog` (lista; migração Alembic); UI de tags no registro
(encaixa no novo fluxo da Onda 3) + filtro por tag; opcional recorte por tag nas stats.
**Testes:** persistir/filtrar por tag + migração.
**Demo:** adicionar tags a um registro e filtrar o diário por "academia".

### - [~] ~~Task 25 — Comparador de dois Monsters~~
> **Não será feita** (decisão do usuário).

**Objetivo:** dois Monsters lado a lado (nutrição, nota, consumo). **FRONT**.
**Guidance:** seleção de duas latas e tabela/visão comparativa; reutilizar dados de
`/monsters` e contagem de logs.
**Testes:** render do comparativo com dois mocks.
**Demo:** escolher duas latas e ver a comparação lado a lado.

### - [~] ~~Task 26 — Alerta de cafeína (limite diário)~~
> **Não será feita** (decisão do usuário).

**Objetivo:** aviso ao passar de um limite diário de cafeína. **FRONT**.
**Guidance:** limite configurável (localStorage); banner/aviso quando o total do dia
atual ultrapassar. **Não é conselho médico** — apenas aviso informativo.
**Testes:** cálculo de "ultrapassou o limite hoje".
**Demo:** registrar consumo que estoura o limite e ver o aviso.

### - [ ] Task 27 — Localização opcional de onde tomou
**Objetivo:** ponto marcado manualmente no registro. **AMBOS**.
**Guidance:** campo opcional de local (texto ou coordenada manual) em `ConsumptionLog`
(migração); exibir no diário; encaixa no novo fluxo da Onda 3.
**Testes:** persistir/ler local + migração.
**Demo:** registrar um consumo com local e vê-lo na entrada do diário.

### - [~] ~~Task 28 — 💡 Compartilhar card de review~~
> **Não será feita** (decisão do usuário).

**Objetivo:** gerar uma imagem bonita da lata + nota para compartilhar. **FRONT**.
**Guidance:** renderizar um card (reusa `background_image` + cor do pódio) e exportar
como imagem (canvas / html-to-image); Web Share API quando disponível, com fallback de
download.
**Testes:** o card de compartilhamento monta com os dados certos.
**Demo:** gerar e baixar/compartilhar a imagem de review de uma lata.

---

## 🌊 Onda 9 — Interface, consistência e qualidade técnica

### - [ ] Task 29 — Padronizar o título da aba (barra superior)
**Objetivo:** título consistente em todas as telas. **FRONT**.
**Guidance:** centralizar o título por rota no `Layout`; revisar cada página.
**Demo:** navegar entre as telas e ver o título sempre consistente.

### - [ ] Task 30 — Revisar os ícones (estilo mais minimalista)
**Objetivo:** nova passada de ícones para um estilo mais limpo. **FRONT**.
**Guidance:** revisar os PNG da navbar/header; manter o destaque da aba ativa; checar
tamanhos/alinhamento.
**Demo:** navbar e header com os ícones revisados.

### - [ ] Task 31 — 💡 Acessibilidade
**Objetivo:** revisar contraste, foco de teclado e `alt`/`aria` em ícones e cards.
**FRONT**.
**Guidance:** foco visível, `alt` em imagens, `aria-label` em botões só-ícone, contraste
nos temas (conversa com a Task 23). **Nota:** conformidade WCAG completa exige teste
manual com tecnologia assistiva e revisão especializada — aqui cobrimos as melhorias
acionáveis no código.
**Testes:** presença de `aria-label`/`alt` nos componentes-chave.
**Demo:** navegar o app só pelo teclado com foco visível e leitores anunciando os
controles.

### - [ ] Task 32 — 💡 Tratamento de erros consistente
**Objetivo:** padronizar carregando/vazio/erro entre as telas. **FRONT**.
**Guidance:** consolidar o uso de `StateViews` em todas as páginas; padronizar mensagens
e o log com `console.error`.
**Testes:** cada página renderiza os três estados.
**Demo:** simular erro/vazio em cada tela e ver o mesmo padrão visual.

### - [ ] Task 33 — 💡 Otimizar imagens das latas
**Objetivo:** gerar versões comprimidas/responsivas (webp) das artes de fundo pesadas.
**FRONT/assets**.
**Guidance:** script de build para gerar webp responsivos a partir dos `bg.jpg`; servir
o formato leve no pódio/cards.
**Testes:** os assets otimizados existem e são bem menores (checagem no script).
**Demo:** pódio carregando artes de fundo leves (webp).

### - [ ] Task 34 — 💡 Cobertura de testes no frontend
**Objetivo:** cobrir os fluxos de diário, catálogo e ranking (hoje quase não há).
**FRONT** (testes).
**Guidance:** testes de página/fluxo para Diário (novo fluxo), Catálogo
(filtros/ordenação) e Ranking (critérios); consolidar utilidades extraídas nas ondas
anteriores.
**Entrega:** a própria suíte verde.
**Demo:** suíte do frontend cobrindo os três fluxos, passando.

### - [ ] Task 35 — 💡 CI (lint + testes back e front)
**Objetivo:** rodar lint e testes de backend e frontend a cada push. **Infra**.
**Guidance:** workflow que instala deps e roda lint + testes do backend (pytest) e do
frontend (vitest/eslint); construir por último, quando as suítes já estão estáveis
(Task 34).
**Demo:** abrir um PR e ver o CI rodando lint + testes e reportando status.

### - [ ] Task 36 — 💡 Adotar o formato Keep a Changelog (opcional)
**Objetivo:** migrar os "lotes com data" do CHANGELOG para seções
Added/Changed/Fixed/Removed. **Docs**.
**Guidance:** reorganizar o `CHANGELOG.md` mantendo o histórico; seguir o padrão
[Keep a Changelog](https://keepachangelog.com).
**Demo:** CHANGELOG reformatado no novo padrão.

---

## 🚫 Fora do plano (de propósito)

- [~] ~~**Organizar as pastas do projeto**~~ — a estrutura atual está aceitável; não
  entra agora.
- [~] ~~**Fases posteriores (maior esforço)**~~ — Second Remaster do frontend, APK/PWA
  instalável, modo offline real e foto no registro diário ficam para depois, fora deste
  plano.
