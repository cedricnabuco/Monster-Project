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

## 🧭 Backlog de funcionalidades

### Diário — registro e edição

- **mL por lata no diário** — registrar o volume (mL) de cada lata consumida no log.
  - _Não existe campo de volume hoje._ Requer nova coluna + migração Alembic.
  - ✅ **Decidido:** `volume_ml` no `Monster` (volume padrão da lata) + `volume_ml`
    opcional no `ConsumptionLog` (override por registro, cai no do monster se nulo).
    Separa "volume do produto" de "volume consumido", seguindo o padrão de `caffeine_mg`.
- **Editar um log do diário** — permitir alterar data, sabor e demais campos de um
  registro já existente.
  - O modelo já suporta; falta a API. Adicionar `PATCH /logs/{id}` e `DELETE /logs/{id}`
    em `routers/logs.py` + modo de edição em `DiaryPage.tsx`. Incluir teste em `test_api.py`.
- **Numeração de Monsters no diário** — exibir um número/índice para cada registro
  na lista do diário.
  - _Quick win:_ puramente UI em `DiaryPage.tsx`, sem mudança de API/modelo.

### Estatísticas e gráficos

- **mL total nas stats** — somar e exibir a quantidade total de mL consumida.
  - Depende do campo de volume (acima). Somar em `crud.stats_summary` (mesmo padrão de
    `caffeine_mg`) + card novo em `StatsPage`.
- **Gráfico de barras — Monsters por semana** — barras com a quantidade de Monsters
  tomados por semana.
  - Novo endpoint `GET /stats/by-week` (hoje `over-time` é por dia). Atenção à agregação
    por semana: `strftime('%Y-%W')` no SQLite vs. `date_trunc('week')` no Postgres —
    abstrair como já se faz em `_as_date`.
- **Melhoria do gráfico de consumo por Monster** — hoje não dá para ver todos os
  sabores; ajustar o gráfico para exibir todos de forma legível.
  - _Quick win:_ o backend já devolve todos os sabores; é só o eixo X do Recharts em
    `StatsPage.tsx`. Usar `angle`/`textAnchor`/`interval={0}` ou barras horizontais
    (`layout="vertical"`).
- **Rework do streak** — nas stats mostrar apenas o *melhor* streak; exibir o
  *streak atual* no canto superior direito do topo.
  - _Quick win de UI:_ `/stats/streaks` já devolve `current` + `best`. Mover o *atual*
    para o `header` em `Layout.tsx` e deixar só o *melhor* em `StatsPage`.
  - ⚠️ Resolver junto a **inconsistência de fuso** (ver seção "Correções"): o streak é
    calculado em UTC enquanto o diário já usa dia local.

### Avaliações

- **Meia estrela** — permitir notas em incrementos de 0,5 para avaliações mais precisas.
  - `Review.stars` é `Integer` hoje. ✅ **Decidido:** guardar `half_stars` inteiro (1–10)
    — evita imprecisão de float e mantém o ranking exato. Requer migração + ajuste em
    `schemas.ReviewUpsert` (`ge=1, le=10`) e refactor de `StarRating.tsx` para renderizar
    meia estrela e emitir incrementos de 0,5.

---

## 🐛 Correções e inconsistências (achadas na análise)

- **Inconsistência de fuso horário (prioridade).** `crud.streaks`,
  `consumption_over_time` e `caffeine_by_period` agrupam por `func.date(consumed_at)`,
  que opera sobre o valor **UTC**. O diário já foi corrigido para **dia local**
  (`toLocalDayKey`). Resultado: um consumo às 22:30 BRT conta num dia no diário e noutro
  no streak/gráficos. Tratar o fuso de forma consistente no backend — fazer junto do
  rework do streak.
- **Export CSV ausente.** O README promete `export.json` **e CSV**, mas só existe
  `GET /export/json`. Adicionar `GET /export/csv` reusando `crud.all_logs/all_reviews/
  list_monsters` + `StreamingResponse`.
- **`color` ambíguo.** O seed grava nomes em PT ("Preto/Prata") e o form grava hex; nomes
  em PT não são cores CSS válidas e caem no fallback. **(decidir)** normalizar `color`
  para hex (ou adicionar `color_hex`) — pré-requisito das bolinhas de cor no diário.
- **Logar erros no console.** As páginas capturam erro com mensagem genérica e descartam o
  detalhe; logar `err` ajudaria a depurar.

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
- **CRUD completo de Monster na UI** — endpoint `DELETE /monsters/{id}` e botões
  de adicionar/remover lata direto pela tela (com confirmação ao apagar).
  - O cascade já está no modelo; falta só a rota + confirmação na UI.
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

1. **Quick wins de UI** (numeração no diário, eixo do gráfico por monster, mover streak
   atual para o topo) — alto valor, zero mudança de schema.
2. **Trilha de volume/mL** (campo + migração + total nas stats) — desbloqueia dois itens.
3. **Editar/apagar log** e **`DELETE /monsters`** — CRUD direto sobre modelo que já suporta.
4. **Meia estrela** e **gráfico semanal** — exigem decisão de tipo/agregação.
5. **Inconsistência de fuso** — junto do rework do streak (mesma raiz).
6. **Offline, foto no diário e gamificação** — fases posteriores.
