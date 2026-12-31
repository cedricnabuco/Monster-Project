# Changelog — Monster Project 🖤⚡

Este documento registra **tudo que já foi feito** no projeto: funcionalidades
entregues, correções, migrações de banco e decisões de arquitetura já consolidadas.

> As **ideias futuras e o backlog** ficam no [BACKLOG.md](./BACKLOG.md).
> As instruções de uso e a visão geral do app ficam no [README.md](../README.md).
> Aqui fica o registro do que já está pronto — uma linha do tempo do que foi construído.

---

## 🧱 Arquitetura consolidada

Decisões tomadas e já em uso, para um app **pessoal, de um único usuário**, barato de
hospedar, com persistência, back-up em nuvem, exportação de dados e portável para o celular.

### Formato do app: PWA

O frontend é um **PWA (Progressive Web App)**: um site que o Android (Samsung) permite
"instalar" na tela inicial, abre em tela cheia, funciona offline (cache de assets) e se
comporta como um app. Evita o custo de React Native/Flutter e publicação em loja.

### Stack do backend

| Item          | Escolha                | Motivo                                             |
| ------------- | ---------------------- | -------------------------------------------------- |
| Linguagem     | **Python 3.12+**       | Pedido do projeto.                                 |
| Framework API | **FastAPI**            | Rápido, tipado, documentação (Swagger) automática. |
| ORM           | **SQLAlchemy 2.x**     | Troca de banco (SQLite ↔ Postgres) sem reescrever. |
| Migrações     | **Alembic**            | Versiona o schema do banco.                        |
| Validação     | **Pydantic v2**        | Schemas de entrada/saída da API.                   |
| Servidor      | **Uvicorn**            | ASGI para rodar o FastAPI.                         |
| Dependências  | **uv** ou **pip**      | Gerência de pacotes.                               |

### Stack do frontend

| Item     | Escolha                      | Motivo                            |
| -------- | ---------------------------- | --------------------------------- |
| Framework| **React + TypeScript**       | Ecossistema maduro.               |
| Build    | **Vite**                     | Dev rápido.                       |
| PWA      | **vite-plugin-pwa**          | Instalável no celular + offline.  |
| Estilo   | **Tailwind CSS**             | UI rápida; tema escuro Monster.   |
| Gráficos | **Recharts**                 | Gráficos das estatísticas.        |
| HTTP     | **Axios** / fetch            | Chamadas à API.                   |

### Banco de dados

- **Desenvolvimento:** SQLite (zero configuração).
- **Produção:** **PostgreSQL** gerenciado (back-up automático na nuvem).
- Graças ao SQLAlchemy, o código é o mesmo nos dois ambientes — muda só a connection
  string (`DATABASE_URL`).

### Modelo de dados (implementado)

Separação entre **o produto** (catálogo) e **o que você consumiu** (registros):

- **Monster** — dados do produto: nome, linha/edição, cor (`color`, hex `#RRGGBB` ou
  nulo), sabor, cafeína (mg), calorias, açúcar, volume da lata (`volume_ml`, opcional),
  país, foto (opcional) e uma arte de fundo curada por lata (`background_image`, caminho
  relativo à raiz do site, opcional).
- **Review** — avaliação de um Monster: experimentado (sim/não), nota em estrelas
  inteiras (`stars`, inteiro de 1 a 7), nota pessoal. A média exibida (`average_stars`)
  é a média aritmética direta de `stars`.
- **ConsumptionLog** — registro diário: qual Monster, data/hora, situação/contexto e um
  `volume_ml` opcional (override; se nulo, usa o `volume_ml` do Monster).

Ranking, streaks e estatísticas derivam de `Review` e `ConsumptionLog`.

### Infra

- **Docker Compose** para subir backend + PostgreSQL com um comando (o backend aplica as
  migrações e serve a API).
- **`start-app.ps1`** roda `alembic upgrade head` a cada inicialização (idempotente),
  então quem usa o script não precisa migrar à mão.

---

## ✅ Funcionalidades entregues (MVP / núcleo)

- **Catálogo de Monsters** — lista de todas as latas/sabores. Para cada uma: marcar se já
  experimentou; dar nota em estrelas inteiras (1 a 7, clique único); escrever
  comentário/nota pessoal; informar volume da lata (mL); remover a lata do catálogo.
- **Ficha de cada lata** — sabor, cafeína (mg), calorias, açúcar, volume (mL),
  linha/edição, país e foto opcional.
- **Ranking** — classificação de todos os Monsters tomados, ordenados pela nota,
  apresentada como pódio (top 3 em destaque) + lista compacta, com os cards montados a
  partir da arte de fundo e da cor (hex) de cada lata.
- **Diário de consumo** — registro de cada consumo (contexto, humor, local etc.), com
  volume (mL) ajustável por registro. Cada registro pode ser editado ou apagado (com
  confirmação) direto no diário.
- **Streaks** — sequência de dias consecutivos com consumo. O valor é o total de Monsters
  tomados dentro da sequência (vários no mesmo dia somam); um dia sem registro quebra a
  sequência. Streak atual no header; recorde no painel de estatísticas.
- **Estatísticas e gráficos** — painel que atualiza a cada registro (quantidade por sabor,
  consumo ao longo do tempo, consumo por semana em barras, cafeína acumulada, volume total
  em mL, favoritos). Agregações por dia/semana usam o **dia local**.
- **Exportação de dados** — `GET /export/json` e `GET /export/csv` (catálogo, avaliações e
  registros).

---

## 📦 Lotes de implementação (linha do tempo)

### Lote 14 — Tela de senha (cadeado de UI) e reorganização da raiz

Dois ajustes fora das ondas do plano: um gate de senha na entrada do app e uma
arrumação da estrutura de pastas do repositório.

- **Cadeado de senha (`PasswordGate`)** — o `App.tsx` passou a cobrir o app com uma
  tela de senha antes de liberar as rotas. A senha vem de `VITE_APP_PASSWORD` (lida no
  build do Vite); ao acertar, o desbloqueio é **lembrado por 30 dias** neste dispositivo
  via `localStorage` (`utils/authGate.ts`: `isUnlocked`/`unlock`/`lock`, chave
  `monster.auth.unlocked` guardando o instante de expiração) e um botão **Sair** remove o
  marcador, voltando a pedir a senha. O estado de desbloqueio é compartilhado por um
  contexto leve (`components/LockContext.ts`). **É apenas um cadeado de UI** (uso
  pessoal): a senha vive no bundle do cliente e a API continua aberta — não é proteção de
  dados, e isso está anotado no próprio módulo. Falhas de `localStorage` caem no fallback
  seguro (volta a pedir senha). Testes novos: `App.test.tsx`, `PasswordGate.test.tsx` e
  `authGate.test.ts`.
- **Reorganização da raiz do repositório** — a primeira página do repo ficou mais enxuta
  sem quebrar caminhos: `docker-compose.yml` foi para `infra/` (com `build: ../backend`);
  `start-app.bat`/`start-app.ps1` foram para `scripts/` (o `.ps1` resolve a raiz subindo
  um nível, `$Root = Split-Path -Parent $ScriptDir`); a fonte da marca saiu de
  `monster FONT/` para `assets/font/` (removido o lixo AppleDouble `._*`); e
  `BACKLOG.md`/`CHANGELOG.md` foram para `docs/`. Os links relativos entre os `.md` e a
  árvore de estrutura no README foram ajustados. Comandos novos: QA local por
  `scripts/start-app.bat`; Docker por `docker compose -f infra/docker-compose.yml up --build`.

### Lote 13 — Onda 7 do plano: metas e conquistas (gamificação)

Sétima onda do [PLANO.md](./PLANO.md). Entregou as **Tasks 20, 21 e 22**: catálogo
de metas/badges, motor de progresso + endpoint + card na StatsPage, e persistência
revogável da **data** de desbloqueio. Foi construída em duas fases (motor sem estado
primeiro, persistência depois), ambas com testes verdes.

- **Endpoint `GET /gamification`** — novo router fino `backend/app/routers/gamification.py`
  montado na raiz (sem `/api`), retornando `GamificationOut { badges: BadgeOut[] }`
  (`schemas.py`). Cada `BadgeOut` traz `id`, `title`, `description`, `category`
  (`colecao`/`habito`/`curadoria`), `current`, `target`, `unlocked` e `unlocked_at`.
- **Motor de gamificação** — `backend/app/gamification.py` (`evaluate_gamification`) deriva
  o progresso dos dados a cada chamada: coleção (latas provadas, países, linhas
  principais), hábito (consumos + `best_streak`) e curadoria (latas avaliadas / nota
  máxima). Uma badge desbloqueia quando `current >= target` **e** `target > 0`; `target ==
  0` (catálogo vazio) nunca desbloqueia nem divide por zero, e `current` é limitado ao
  `target` no retorno.
- **Tabela `badge_unlocks` (migração `0006_badge_unlocks`)** — persiste *quando* cada
  badge foi conquistada (uma linha por badge, `badge_id` único + índice). Migração
  batch-safe no padrão de `0005`, com `down_revision = 0005_background_image_and_hex_color`
  e teste de migração real contra SQLite temporário (sobe cria a tabela, desce remove).
- **Reconciliação revogável e idempotente** — a cada leitura, o motor reconcilia
  `badge_unlocks` numa transação: insere `unlocked_at` ao conquistar, **apaga** o registro
  quando a condição deixa de valer (revogação, inclusive para badges que saíram do
  catálogo), e **nunca reescreve** a data enquanto a badge segue conquistada
  (idempotência). Re-conquistar grava uma data nova.
- **Card "Metas e conquistas" na StatsPage** — `frontend/src/components/GamificationCard.tsx`
  agrupa as badges por categoria com barra de progresso; conquistadas destacadas,
  bloqueadas esmaecidas. Conquistadas exibem a data `dd/MM/AAAA` (parse do dia como
  meia-noite local, sem shift de UTC); bloqueadas não mostram data. Fetch único global na
  StatsPage (não reage ao seletor de período) e a navbar continua com **4 abas**.

### Lote 12 — Onda 6 do plano: ranking internacional (botão toggle + alternância de critério)

Sexta onda do [PLANO.md](./PLANO.md). Entregou a **Task 18** (ranking internacional
com alternância de critério); a **Task 19 (Wishlist)** foi **descartada** por decisão do
usuário e permanece marcada como `[~]` no plano. Toda a entrega é **front-end** — nenhum
endpoint novo nem migração Alembic (as migrações seguem em `0005`).

- **Ranking particiona o catálogo por país via toggle** — a `RankingPage` ganhou um botão
  **"Internacional"** ao lado do título "Ranking", que alterna um modo `national`/
  `international` usando a **mesma regra de país do catálogo** (`filterMonsters` com
  `mode`; `country === 'Brasil'` é nacional, o resto — incluindo país nulo — é
  internacional). No modo nacional a página lista **apenas as latas nacionais**; ao ativar
  o toggle, **apenas as internacionais**. A navbar inferior continua com as **4 abas**
  originais (Catálogo, Ranking, Diário, Stats) — não há aba dedicada.
- **Alternância de critério no Ranking nacional (Task 18)** — a `RankingPage` ganhou um
  seletor de dois botões segmentados ("Por nota" / "Por consumo") no topo, com
  `aria-pressed` no botão ativo (mesmo padrão acessível dos toggles do catálogo). Default
  **"Por nota"**, preservando o comportamento histórico do pódio. No modo "Por consumo",
  cada lata exibe um selo discreto com a contagem de consumos (no pódio e na lista), na
  cor da própria lata, para dar sentido à ordenação.
- **Fonte de dados no cliente** — o ranking passou a carregar `listMonsters()` +
  `listLogs()` (mesma fonte de verdade da `CatalogPage`) no lugar do endpoint
  `getRanking()`, que só expunha latas avaliadas por estrelas e não carregava contagem de
  consumo. Com o catálogo completo no cliente, o filtro por país e ambos os critérios
  ficam deriváveis. `getRanking` em `api/client.ts` e o endpoint no backend **permanecem**
  no repositório, apenas sem uso nesta página.
- **Lógica de ordenação pura e reaproveitada** — novo util `utils/rankingSort.ts` com
  `rankMonsters(monsters, logs, criterion)` e o tipo `RankingCriterion =
  'rating' | 'consumption'`. Ele filtra a elegibilidade por modo (por nota → só latas com
  `stars`; por consumo → só latas com ≥1 log) e **delega a comparação** a `sortMonsters`
  de `catalogSort.ts` (`'stars'` / `'mostConsumed'`, com o mesmo desempate estável por
  nome pt-BR e id). O pódio data-driven (`background_image`/`color`) foi **reutilizado**,
  não recriado.
- **Botão toggle "Internacional" dentro do Ranking (Task 18)** — espelhando o botão "Modo
  internacional" do catálogo, a `RankingPage` exibe ao lado do título um botão com o ícone
  de **troféu azul** (`assets/nav-icons/trofeu-azul.png`, `aria-hidden` à esquerda do
  texto) e `aria-pressed` refletindo o modo ativo. No **modo internacional** o ranking
  **trava em "Por nota"** — o seletor de critério some, a ordenação é sempre por estrelas
  (`rankMonsters(..., 'rating')`) e não há selo de consumo (`consumptionCount={null}`); a
  mensagem de vazio vira "Nenhum Monster internacional avaliado ainda.". O `criterion`
  escolhido no modo nacional é preservado ao alternar de volta. O título permanece apenas
  "Ranking" e a navbar volta às 4 abas (rota `/ranking-internacional`, aba e
  `RankingInternacionalPage` **removidas**; o PNG `ranking-internacional.png` fica no disco
  sem uso).
- **PodiumCard extraído para componente compartilhado** — o pódio data-driven
  (`background_image` + `color`) e seus helpers (`ConsumptionBadge`, `POSITION_SIZES`,
  `BRAND_ACCENT`, `PHOTO_TEXT_SHADOW`) saíram de dentro da `RankingPage.tsx` para
  `components/PodiumCard.tsx` e são importados de volta pela `RankingPage` — sem qualquer
  mudança visual/comportamental no modo nacional. O componente é mantido mesmo após a
  remoção da página dedicada, pois a `RankingPage` o usa nos dois modos.
- **Escopo e verificação** — mudanças limitadas a `frontend/src`
  (`pages/RankingPage.tsx`, novo `utils/rankingSort.ts`, novo
  `components/PodiumCard.tsx`, `components/Layout.tsx`, `App.tsx`) mais os docs; a página
  dedicada `pages/RankingInternacionalPage.tsx` e seu teste foram removidos nesta
  iteração. Testes: `utils/rankingSort.test.ts` (8 casos: ordenação por nota/consumo,
  internacional participando, desempate estável, elegibilidade cruzada e imutabilidade) e
  `pages/RankingPage.test.tsx` (6 casos de fluxo: só nacionais por nota, só nacionais por
  consumo, exclusão das internacionais no modo nacional, toggle para internacional
  listando só internacionais, ausência do seletor de critério com ordem por nota no modo
  internacional e reaparecimento do seletor ao voltar ao nacional). Verificação no
  `frontend/`: `npm run test` (**128 passando**, 19 suites), `npm run lint` (0 erros; 3
  warnings pré-existentes do baseline em `LogEntryForm`/`DiaryPage`) e `npm run build`
  (ok). (Task 18 marcada como `[x]` no [PLANO.md](./PLANO.md); Task 19 permanece
  `[~]`.)

### Lote 11 — Onda 5 do plano: exportação implementada e depois CONGELADA ❄️

Quinta onda do [PLANO.md](./PLANO.md). Começou enxugada num refino (conteúdo do
export mantido, importação adiada) e entregou um botão único "Exportar" (dropdown
JSON/CSV). Ao experimentar a feature, porém, o usuário decidiu que **não a usaria** e
pediu para **congelar** a Onda 5: o botão foi **removido da UI**. A onda não foi
descartada — fica marcada para **descongelar** numa fase futura (anotado no
[BACKLOG](./BACKLOG.md)).

- **Dropdown "Exportar" (Task 16) — construído e depois removido da UI** — chegou a ser
  criado o componente `ExportMenu.tsx` (dropdown controlado espelhando o disclosure do
  `CatalogFilterBar`: fecha ao clicar fora/Escape com foco de volta no botão, chevron que
  gira 180°, `aria-haspopup="menu"`/`aria-expanded`/`aria-controls`, painel `role="menu"`
  com itens `role="menuitem"`, cada item com "Exportando…"/`disabled`), mais o seu teste
  `ExportMenu.test.tsx` (8 casos). Em seguida, por decisão do usuário, o `<ExportMenu/>`
  foi **desplugado do cabeçalho da `StatsPage`** — junto com os handlers
  `handleExport`/`handleExportCsv`, os estados `exporting`/`exportingCsv` e os imports das
  funções de export. **No lugar do botão, o `PeriodSelector` subiu para o cabeçalho**, ao
  lado do título "Estatísticas".
- **O que permanece em disco (congelado, pronto pra descongelar)** — o backend de export
  (`routers/export.py`, `GET /export/json` + `GET /export/csv`) segue **intocado**; no
  frontend, `exportJson`/`exportCsv` em `api/client.ts` e os arquivos `ExportMenu.tsx` /
  `ExportMenu.test.tsx` **continuam no repositório**, apenas sem nenhum import ativo nas
  páginas. Descongelar = replugar o `<ExportMenu/>` (ou gatilho equivalente) no cabeçalho
  das Estatísticas.
- **Escopo e verificação** — mudanças limitadas a `frontend/src` (`StatsPage.tsx`, com os
  arquivos do `ExportMenu` mantidos desplugados) e aos docs. Verificação no `frontend/`:
  `npx vitest --run` (108 passando, 16 suites — os 8 casos do `ExportMenu` continuam
  válidos testando o componente isolado), `npm run lint` (0 erros; 3 warnings
  pré-existentes do baseline em `LogEntryForm`/`DiaryPage`) e `npm run build` (ok). (Tasks
  16 e 17 marcadas como `[~]` no [PLANO.md](./PLANO.md); Onda 5 sinalizada como
  congelada no plano e no backlog.)

### Lote 8 — Onda 2 do plano: catálogo mais rico (filtros, ordenação e "não experimentado")

Segunda onda do [PLANO.md](./PLANO.md) (Tasks 4, 5 e 6), toda **client-side** —
`/monsters` já traz todas as latas com o `review` embutido.

- **Filtros e busca no catálogo (Task 4)** — barra de filtros acima da grade com busca
  textual (case-insensitive, casa nome, linha e sabor), seletor de linha pelas linhas
  existentes, faixa de cafeína (mín./máx.) e nota mínima (`review.stars >= N`). Todos os
  critérios combinam com AND. A lógica vive no util puro e testado `catalogFilter.ts`
  (`filterMonsters`, `distinctLines`); o estado dos filtros fica no `CatalogPage`. Quando
  nada casa, reusa o `EmptyState` do `StateViews`. (O filtro por cor existiu nesta onda,
  mas foi removido depois — ver o refino abaixo.)
- **Ordenação e agrupamento (Task 5)** — sobre o conjunto já filtrado, seletor de ordenação
  por nota, nome, cafeína e "mais consumido" (derivado da contagem de logs) e um toggle para
  agrupar por linha, com cabeçalhos de grupo na grade. Lógica no util puro `catalogSort.ts`
  (`sortMonsters`, `groupByLine`, `countLogsByMonster`), com desempate estável e nulos por
  último. Os logs são carregados junto do catálogo; a falha deles não bloqueia a página.
- **Estado "não experimentado" visível (Task 6)** — o `MonsterCard` passa a exibir um badge
  "Não experimentado" (com `aria-label`/`title`) quando `review.tried` é falso ou ausente,
  mantendo o ponto verde de "experimentado" quando verdadeiro. Um filtro opcional "só não
  experimentados" encaixa nos critérios da Task 4 (AND).
- **Escopo e verificação** — mudanças limitadas a `frontend/src` (backend intocado), sem
  novas dependências. Verificação no `frontend/`: `npm run test` (70 passando, 9 suites),
  `npm run lint` (0 erros; 2 warnings pré-existentes do baseline em `DiaryPage.tsx`) e
  `npm run build` (ok).
- **Refino (follow-up): filtros em painel recolhível** — a mudança é só de apresentação (não
  altera o que é filtrado): o catálogo mostra inicialmente apenas uma barra de busca discreta
  que abre um painel ancorado logo abaixo com os demais controles (linha, cafeína mín./máx.,
  nota mínima e "só não experimentados"). O painel fecha ao clicar fora e no Escape, com
  `aria-expanded`/`aria-controls` no disclosure. A barra de busca continua sempre visível e
  digitar filtra como antes. Mudança isolada em `CatalogFilterBar.tsx` (espelha o padrão do
  `MonsterSelect`), com testes novos em `CatalogFilterBar.test.tsx`; lógica de
  `catalogFilter.ts`/`catalogSort.ts` intocada.
- **Refino (follow-up): abertura por chevron + remoção do filtro de cor** — o painel deixou de
  abrir ao focar/clicar na barra de busca (no celular, focar a barra abria o teclado e o painel
  ao mesmo tempo, o que não se queria). Agora há um botão chevron explícito ao lado da barra: ele
  é o disclosure (carrega `aria-expanded`/`aria-controls`, gira 180° quando aberto) e alterna o
  painel; digitar na barra continua filtrando ao vivo sem abrir nada, e o Escape devolve o foco ao
  botão. O filtro por cor foi removido por completo (swatches no `CatalogFilterBar` e o helper
  `distinctColors` em `catalogFilter.ts`); os filtros restantes são busca textual, linha, faixa de
  cafeína, nota mínima e "só não experimentados". O ícone chevron segue a convenção de SVG inline
  do `DiaryPage`. Sem mudanças de dependências, sort/agrupamento ou backend.
- **Latas internacionais no catálogo (Task 7)** — o seed (`backend/app/seed.py`) ganhou **12
  latas internacionais** (`country != "Brasil"`), em algumas famílias: Ultra (Paradise,
  Sunrise, Rosá, Gold, Blue, Peachy Keen US), Juice/Juiced (Aussie Style Lemonade, Monarch),
  Rehab (Tea + Lemonade), Java (Mean Bean) e Original (Mega Monster, Lo-Carb). As entradas
  brasileiras ficaram intocadas e sabores que já existiam no seed BR (ex.: Pipeline/Pacific
  Punch, Ultra Fiesta/Watermelon/Violet) foram pulados. A nutrição deste lote é **aproximada e
  varia por região/lote** (fontes: sites regionais Monster Energy, Caffeine Informer, Barista
  Life) — anotado nos comentários do seed; o volume também muda por mercado (US ≈ 473 ml,
  Europa 500 ml, Mega ≈ 710 ml). Toda nova lata tem cor hex `#RRGGBB` válida e país preenchido;
  as **fotos/artes serão curadas depois** (`background_image = None`, `photo_url` já apontando
  para `/images/monsters/<slug>/can.webp`). O `seed()` continua **idempotente** (chaveado por
  `name`): a 1ª execução insere 28 e a 2ª insere 0. Novo módulo de testes
  `backend/tests/test_seed.py` cobre idempotência, cor hex + país e presença de internacionais.
  Sem mudança de schema/migração (todos os campos já existiam). (Task 7 marcada como concluída
  no [PLANO.md](./PLANO.md).)
- **Toggle "modo internacional" no catálogo** — um único botão no topo do catálogo alterna, em
  modo toggle, entre o modo **normal** (padrão: só latas **nacionais**, `country === "Brasil"`) e
  o **modo internacional** (só **internacionais**, `country !== "Brasil"`, incluindo `country`
  nulo). Busca, ordenação e agrupamento continuam operando **dentro** do modo selecionado. A
  lógica entrou no util puro `catalogFilter.ts` via o novo campo `mode` em `CatalogFilterCriteria`
  (combina com os demais critérios por **AND**; ausente = no-op), com testes de unidade; a página
  semeia `mode: 'national'` como estado inicial em memória. O botão usa o estilo `btn-ghost`
  existente com borda de acento quando ativo e `aria-pressed` para acessibilidade. Sem novas
  dependências e sem mudanças no backend/seed.

### Lote 9 — Onda 3 do plano: novo fluxo de registrar no diário (modal + atalhos)

Terceira onda do [PLANO.md](./PLANO.md) (Tasks 8, 9 e 10), toda **front-end** —
`POST /logs` e o shape do payload ficaram intocados.

- **Desenho do fluxo (Task 8)** — decisões de UX fechadas e registradas no `PLANO.md`
  (substituindo o antigo `[REFINAR]`): o formulário de registro deixa de ficar fixo no
  topo e passa a abrir por um botão **"Registrar consumo"** numa modal flutuante, com
  atalhos de 1 toque para as latas mais consumidas.
- **Modal de registro + formulário migrado (Task 9)** — novo componente reutilizável
  `Modal.tsx` (overlay `fixed inset-0` com `backdrop-blur` + escurecido, painel
  centralizado, fecha ao clicar fora e no Escape, foco inicial no painel,
  `role="dialog" aria-modal`), espelhando o padrão do `ConfirmDialog`. O formulário de
  criação (lata, situação, volume, quando) foi extraído para `LogEntryForm.tsx`,
  mantendo o payload e o reset pós-submit; o helper `toLocalInputValue` virou export
  reusado pela edição inline. Editar/apagar inline e o "Tomei de novo" por registro
  ficaram intactos.
- **Atalhos das 3 mais consumidas (Task 10)** — no topo da modal, atalhos de 1 toque
  com bolinha de cor + nome para as **3 latas mais consumidas nos últimos 30 dias**
  (janela por dia local), completando com as mais consumidas de todo o histórico quando
  o período tem menos de 3 (dedup; desempate estável). Um toque faz `POST /logs` cru
  (`situation: null`, `volume_ml: null`, `consumed_at: agora`), espera o `201`, insere o
  log no topo e fecha a modal; durante o POST o atalho clicado mostra um spinner e fica
  desabilitado. Lógica no util puro e testado `diaryMonsterOrder.ts`
  (`topMonstersForQuickLog`, `consumptionCountInWindow`).
- **Correção (follow-up): trava de scroll** — enquanto a modal está aberta o scroll da
  página de fundo fica travado (`document.body.style.overflow = 'hidden'`, restaurado no
  cleanup), evitando que o fundo role por trás do overlay.
- **Escopo e verificação** — mudanças limitadas a `frontend/src` (backend intocado), sem
  novas dependências. Verificação no `frontend/`: `npm run build` (ok) e `npx vitest --run`
  (90 passando, 12 suites), incluindo testes novos para `topMonstersForQuickLog` e o
  atalho de 1 toque na UI (`DiaryPage.quicklog.test.tsx`). (Tasks 9 e 10 marcadas como
  concluídas no [PLANO.md](./PLANO.md); Task 8 marcada como feita.)

### Lote 10 — Onda 4 do plano: estatísticas mais ricas (período, cores, heatmap e destaques)

Quarta onda do [PLANO.md](./PLANO.md) (Tasks 11–15). Os `[REFINAR]` originais
foram fechados num refino com o usuário e o desenho ficou gravado na Task 11. Sem
migração Alembic (todos os campos usados já existiam) e sem novas dependências.

- **Desenho da Onda 4 (Task 11)** — decisões de UX fechadas e registradas no `PLANO.md`:
  período global de 6 valores (`week`, `month`, `90d`, `180d`, `year`, `all`, default
  `90d`) com **bucket automático pela janela** (semana/mês → por dia; 90d/180d → por
  semana ISO; ano/sempre → por mês), cores das latas nos gráficos, cards que refletem o
  período (exceto "Provados" e "Recorde de streak", globais por natureza), heatmap
  seguindo o período e as regras do card de destaques.
- **Recorte por período no backend (Task 12)** — novos helpers em `crud.py`:
  `period_window(period)` (janela em dias locais inclusiva até hoje, reusando
  `_local_today()`; `all` sem limite inferior), `bucket_for(period)` e `_bucket_key` (dia
  → próprio dia; semana → segunda ISO; mês → dia 1), e `_period_filter` (cláusula WHERE
  sobre o dia local dialect-aware). `stats_summary`, `consumption_over_time` e
  `caffeine_by_period` passaram a aceitar `period`: o summary recorta consumos/cafeína/
  volume/favorito pela janela (mantendo `total_tried` e a média de estrelas globais); as
  séries agregam pelo bucket do período em **Python puro** (paridade SQLite/Postgres,
  como o `consumption_by_week`). O router valida `period` por um `Enum` (valor inválido →
  **422**).
- **Cor no by-monster + highlights + heatmap (Task 13)** — `schemas.ConsumptionByMonster`
  ganhou `color: str | None` (preenchido em `consumption_by_monster`, que também aceita
  `period`). Novo `GET /stats/highlights?period=` (`schemas.PeriodHighlights`): sempre
  `total_count`, `favorite {id,name,color,count}` e `caffeine_mg`; opcionais `top_day`,
  `rare`, `debut` e `international` (listas vazias/nulo quando não se aplica). Regras:
  favorito = mais consumido no período; **raro** = lata consumida no período que está
  entre os 5 sabores menos consumidos de todo o histórico (só latas com ≥1 log);
  **estreia** = lata cujo primeiro consumo local de todos os tempos cai na janela;
  **internacional** = lata do período com `country != "Brasil"` ou nulo (só mais um
  destaque, sem prioridade). Novo `GET /stats/heatmap?period=` com contagem por dia local
  na janela. Testes novos em `backend/tests/test_stats_period.py` (17 casos cobrindo
  janela/bucket, 422, summary recortado, cor por lata, cada regra de highlight e o
  heatmap).
- **Seletor de período + cards/gráficos reagindo (Task 14)** — `api/client.ts` e
  `types.ts` ganharam `period` nas chamadas de stats, o tipo `StatPeriod` e `color` em
  `ConsumptionByMonster`. Novo `PeriodSelector` — um **dropdown** acessível (espelha o
  padrão de listbox do `MonsterSelect`: trigger com o período atual escrito + chevron,
  abre a lista, navegação por teclado, fecha no Escape/clique fora) com os 6 períodos e
  default **`90d`** — no topo do `StatsPage`, com refetch ao trocar. O card **"Média
  estrelas" foi removido**; Consumos/Favorito/Cafeína total/Volume total vêm do
  `summary?period=`, "Provados" e "Recorde de streak" seguem globais. O gráfico "por
  Monster" agora pinta cada barra com a cor da lata (`<Cell fill={color ?? ACCENT}>`). A
  série temporal foi unificada num único gráfico de barras via `over-time?period=` (bucket
  do backend), **aposentando** o gráfico "por semana" separado e a linha diária fixa; o
  `tickFormatter` formata por bucket (dia/semana `dd/MM`, mês `MM/AAAA`). A cafeína usa o
  mesmo bucket.
- **Heatmap + card de destaques (Task 15)** — `getHeatmap`/`getHighlights` no client;
  novo `HeatmapGrid` (grade de dias estilo GitHub em CSS puro, colunas por semana, 4
  degraus de intensidade derivados do verde de acento, preenchendo lacunas; segue o
  período global) e `HighlightsCard` (monta as frases dinamicamente, sem placeholders,
  usando o `ColorDot`). O `ColorDot` foi extraído do `MonsterSelect` para um componente
  compartilhado (`components/ColorDot.tsx`). Testes novos de render para `HighlightsCard`
  (caso completo e só com os campos fixos), `PeriodSelector` (troca de período,
  `aria-pressed`) e `HeatmapGrid` (dias com lacuna preenchida e estado vazio).
- **Escopo e verificação** — backend intocado além de stats (sem mudança no `POST /logs`
  nem no diário). Backend: `pytest` (68 passando). Frontend: `npx vitest --run` (99
  passando, 15 suites), `npm run lint` (0 erros; 3 warnings pré-existentes do baseline em
  `LogEntryForm`/`DiaryPage`) e `npm run build` (ok). O endpoint `GET /stats/by-week`
  permanece na API (sem uso no front agora). (Tasks 11–15 marcadas como concluídas no
  [PLANO.md](./PLANO.md).)

### Lote 7 — Onda 1 do plano: seleção com cor + registro rápido no diário (28/10/2026)

Primeira onda do [PLANO.md](./PLANO.md). A Task 1 (editar lata pela UI do catálogo)
foi descartada por decisão do usuário — o backend dela (`PATCH /monsters/{id}` parcial)
permanece, só o fluxo de UI não entra.

- **Seletor de Monster com marcador de cor (diário)** — o `<select>` nativo do diário foi
  substituído por um componente `MonsterSelect` customizado e acessível (padrão listbox,
  navegação por teclado e `aria-*`), que exibe uma bolinha com a cor da lata
  (`monster.color`, hex) ao lado do nome, com fallback neutro quando a cor é nula. Aplicado
  tanto no formulário de criação quanto no de edição inline.
- **Ordenação "mais recente primeiro" (diário)** — as opções do seletor passam a listar os
  monsters consumidos mais recentemente primeiro, derivando o último `consumed_at` por
  `monster_id` dos logs já carregados; monsters sem consumo vêm depois, em ordem
  alfabética. A lógica foi extraída no util puro `sortMonstersByRecent`, com testes.
- **Registro rápido "Tomei de novo" (diário)** — cada entrada do diário ganhou um botão de
  1 toque que cria um novo log reusando `monster_id`, `situation` e `volume_ml` do
  registro-fonte com `consumed_at = agora` (mesmo caminho ISO da criação normal). Update
  otimista e botão desabilitado durante a requisição; testes cobrindo o payload (reuso de
  situação/volume) e o uso do horário atual.
- **Escopo e verificação** — mudanças limitadas a `frontend/src` (backend intocado),
  preservando editar/apagar inline, numeração e agrupamento por dia local. Verificação no
  `frontend/`: `npm run test` (38 passando, 7 suites), `npm run lint` (0 erros; 2 warnings
  pré-existentes do baseline) e `npm run build` (ok). Observação não bloqueante para a
  futura Task 31 (Acessibilidade): o padrão ARIA do listbox ainda está incompleto (o foco
  não entra na lista; falta `aria-activedescendant`).

### Lote 1 — Correções + quick wins de UI (08/10/2026)

- **Numeração de Monsters no diário** — cada registro exibe um índice (1..n) dentro do dia.
- **Melhoria do gráfico de consumo por Monster** — barras horizontais
  (`layout="vertical"`, eixo categórico com `interval={0}`), mostrando todos os sabores
  sem corte.
- **Rework do streak** — o *streak atual* foi para o header (canto superior direito) e o
  painel de estatísticas mostra só o *recorde*. A regra mudou: o streak conta o total de
  Monsters consumidos dentro de dias consecutivos (vários no mesmo dia somam), não apenas
  o número de dias.
- **Correção de inconsistência de fuso** — `streaks`, `consumption_over_time` e
  `caffeine_by_period` passaram a agrupar pelo **dia local** (offset configurável
  `LOCAL_DAY_OFFSET_MINUTES`, default BRT/-180), alinhado ao diário. "Hoje" no streak
  também usa esse offset.
- **Export CSV** — novo `GET /export/csv` (`StreamingResponse`) com seções de monsters,
  reviews e logs; botão "Exportar CSV" no painel de estatísticas.
- **Log de erros no console** — as páginas do frontend passaram a logar o erro com
  `console.error` além da mensagem amigável.

### Lote 2 — CRUD direto e avaliação em estrelas (08–10/10/2026)

- **Editar/apagar log do diário** — novos `PATCH /logs/{id}` e `DELETE /logs/{id}` em
  `routers/logs.py` + controles de editar/apagar (com diálogo de confirmação) em
  `DiaryPage.tsx`. O `PATCH` é parcial (só os campos enviados mudam) e re-agrupa o
  registro no dia local correto após editar a data/hora. Testes de regressão em
  `test_api.py`.
- **Apagar Monster do catálogo** — novo `DELETE /monsters/{id}` (usa o cascade do modelo:
  remove a review e todos os logs do Monster) + botão de apagar no catálogo com diálogo de
  confirmação, desabilitado durante a requisição. Foi preciso ligar `PRAGMA
  foreign_keys=ON` no SQLite para o cascade disparar em dev/teste.
- **Avaliação em 7 estrelas inteiras** — a antiga nota em meia estrela (`half_stars`,
  1–10) foi **removida** e substituída por `Review.stars` (inteiro 1–7) via migração
  Alembic `0003_seven_stars` (reescala proporcional 1–10 → 1–7 na subida, inverso na
  descida, nulos preservados). `schemas.ReviewUpsert` valida `ge=1, le=7`; `ranking` e
  `average_stars` (média direta, sem dividir por 2) ajustados; `StarRating.tsx`
  redesenhado para 7 estrelas inteiras com clique único (sem meia estrela/overlay) em
  todas as telas (cards, detalhe, ranking). Também removeu o bug de renderização de meia
  estrela e reduziu as estrelas da tela de detalhe de volta ao tamanho padrão.

### Lote 3 — Gráfico semanal (08/10/2026)

- **Gráfico de barras — Monsters por semana** — novo `GET /stats/by-week` que agrega o
  consumo por semana ISO (segunda-feira como início), agrupando pelo **dia local**
  (`LOCAL_DAY_OFFSET_MINUTES`) de forma portável entre SQLite e Postgres. A portabilidade
  foi resolvida deixando `_local_day_column()` ciente do dialeto e normalizando o retorno
  em `_as_date` (o bucketing por semana acontece em Python). Exibido como gráfico de
  barras no painel de estatísticas (com estados de carregando/vazio/erro).

### Lote 4 — Trilha de volume/mL (10/10/2026)

- **mL por lata no diário** — novo `volume_ml` (inteiro, opcional) no `Monster` (volume
  padrão da lata) e no `ConsumptionLog` (override por registro; cai no do monster quando
  nulo), seguindo o padrão de `caffeine_mg`. Migração Alembic `0004_volume_ml` adiciona as
  duas colunas (ambas nullable) e faz backfill de 473 mL nas latas existentes; o seed
  passa a gravar `volume_ml: 473`. `DiaryPage.tsx` ganhou um campo opcional de Volume (mL)
  no registro e na edição e exibe o volume efetivo (`log.volume_ml ?? monster.volume_ml`)
  em cada entrada; o volume também aparece/edita no catálogo e no detalhe da lata.
- **mL total nas stats** — novo `total_volume_ml` em `StatsSummary`, somado em
  `crud.stats_summary` como `COALESCE(ConsumptionLog.volume_ml, Monster.volume_ml, 0)`
  (volume efetivo por consumo, espelhando `total_caffeine_mg`); card "Volume total" no
  `StatsPage` ao lado do de cafeína.

### Lote 5 — Cor em hex, arte por lata e pódio do Ranking (11–13/10/2026)

- **`color` normalizado para hex + `background_image`** — resolve o item "color ambíguo"
  do backlog. O seed gravava nomes em PT ("Preto/Prata") que não são cores CSS válidas.
  Agora `Monster.color` é um hex `#RRGGBB` (ou nulo), validado no Pydantic por
  `_validate_hex_color` em `schemas.py` (rejeita nomes e o atalho de 3 dígitos `#RGB`; o
  frontend usa o valor direto em estilos inline). Nova coluna `background_image`
  (caminho relativo à raiz do site para a arte curada da lata) em `models.py`, `schemas.py`
  e seed, com testes em `test_api.py`.
- **Migração `0005_background_image_and_hex_color`** — adiciona `background_image`
  (`batch_alter_table`, seguro no SQLite) e normaliza cada nome PT legado para o hex
  correspondente via `UPDATE` por valor (linhas que já eram hex não são tocadas). Juice
  Mango Loco ("Amarelo/Laranja") é fixado em `#FF6A00` e recebe sua arte de fundo. O
  `downgrade` só reverte o drop da coluna — a normalização PT→hex é lossy e fica como
  está (mesmo padrão do `0002`). Testes em `test_migration_0005_background_image.py`.
- **Pódio do Ranking** — `RankingPage.tsx` redesenhado: top 3 em destaque "agressivo" +
  lista compacta abaixo. Os cards são **data-driven**, montados a partir de
  `background_image` e `color` de cada lata (sem tokens fixos por sabor), com glow do card
  na cor da lata. Helpers de "photo-glow" generalizados em `StarRating`/`index.css`;
  testes em `MonsterCard.test.tsx`.
- **Convenção de imagens por lata** — pasta por lata em
  `frontend/public/images/monsters/<slug>/` (`can.webp` para a lata, `bg.jpg` para a arte
  de fundo do pódio), documentada no README da pasta. Artes de fundo adicionadas para
  Mango Loco, Ultra Branco e Ultra Peachy Keen.

### Lote 6 — Identidade visual e ícones (12–27/10/2026)

- **Fonte de display "Monster"** — `GreenEnergy.ttf` adicionada em `frontend/public/fonts`
  e registrada no Tailwind (`font-display`); aplicada na palavra "Monster" do header.
- **Ícones PNG na navbar** — a barra de navegação inferior passou a usar ícones PNG
  (Catálogo, Ranking, Diário, Stats) carregados de `src/assets/nav-icons`, com destaque
  (borda na cor de acento) na aba ativa; ícone de fogo para o streak no header.
- **Ícones PWA e favicon** — `pwa-192x192.png`/`pwa-512x512.png` e favicon regerados
  (script `frontend/scripts/gen_pwa_icons.py`).
- **Limpeza visual do catálogo** — `MonsterCard`, `CatalogPage` e `MonsterDetailPage`
  enxugados (remoção de código morto e ajustes de layout).
- **Backup automático do banco** — `start-app.ps1` passou a fazer backup do `monster.db`
  antes de rodar as migrações na inicialização.

---

## 🗃️ Migrações de banco (Alembic)

Aplicar sempre com `alembic upgrade head` dentro de `backend/` após atualizar o código.
Reverter uma migração: `alembic downgrade -1`.

| Revisão            | O que faz                                                                 |
| ------------------ | ------------------------------------------------------------------------- |
| `0001_initial`     | Schema inicial (monsters, reviews, logs).                                 |
| `0002_half_stars`  | Nota em meia estrela (`half_stars`, 1–10). _(substituída depois)_         |
| `0003_seven_stars` | Reescala as notas 1–10 → 1–7 (`stars`, inteiro), sem perder dados.        |
| `0004_volume_ml`   | Adiciona `volume_ml` em monsters e logs (backfill de 473 mL nas latas).   |
| `0005_background_image_and_hex_color` | Adiciona `background_image`; normaliza `color` (nomes PT → hex `#RRGGBB`). |

> ⚠️ Se o backend subir com o schema desatualizado, as telas quebram com "não foi possível
> carregar" (o ORM espera colunas que ainda não existem no banco).
>
> ⚠️ Uma variável de ambiente `DATABASE_URL` definida na sessão **sobrepõe** o
> `backend/.env`. Confirme o alvo antes de migrar com
> `python -c "from app.config import settings; print(settings.DATABASE_URL)"`.

---

## 🐛 Correções e inconsistências já resolvidas

- ✅ **Inconsistência de fuso horário** — `crud.streaks`, `consumption_over_time` e
  `caffeine_by_period` agora agrupam pelo **dia local** via offset configurável
  (`LOCAL_DAY_OFFSET_MINUTES`, default -180/BRT), alinhado ao diário.
- ✅ **Export CSV ausente** — implementado `GET /export/csv` (`StreamingResponse` reusando
  `crud.list_monsters` / `all_reviews` / `all_logs`).
- ✅ **Log de erros no console** — as páginas passaram a logar `err` com `console.error`
  além da mensagem amigável.
- ✅ **Bug de renderização de meia estrela** — eliminado junto com a migração para 7
  estrelas inteiras.
- ✅ **`color` ambíguo (nomes PT vs. hex)** — `color` normalizado para hex `#RRGGBB` com
  validação no schema e migração `0005`; nomes em PT que caíam no fallback foram
  eliminados.

---

## 📑 Referências

- Análise de código que originou vários itens:
  `.agents/tasks/app-improvement-analysis.md`.
- Especificações relacionadas em `.kiro/specs/` (ex.:
  `seven-star-rating-replace-half-star`).
