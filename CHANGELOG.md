# Changelog — Monster Project 🖤⚡

Este documento registra **tudo que já foi feito** no projeto: funcionalidades
entregues, correções, migrações de banco e decisões de arquitetura já consolidadas.

> As **ideias futuras e o backlog** ficam no [BACKLOG.md](./BACKLOG.md).
> As instruções de uso e a visão geral do app ficam no [README.md](./README.md).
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

### Lote 7 — Onda 1 do plano: seleção com cor + registro rápido no diário (28/10/2026)

Primeira onda do [PLANO.md](./docs/PLANO.md). A Task 1 (editar lata pela UI do catálogo)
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
