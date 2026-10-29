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
  O4 --> O5[Onda 5<br/>Export/Import REFINAR]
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

### - [ ] Task 4 — Filtros e busca no catálogo
**Objetivo:** filtrar/buscar por cor, linha, cafeína e nota. **FRONT** (cliente, já que
`/monsters` traz tudo).
**Guidance:** busca textual + filtros combinados com AND; reutilizar `StateViews` para
o estado vazio.
**Testes:** util de filtragem combinada.
**Demo:** filtrar "linha Ultra + nota ≥ 5" e ver a lista encolher corretamente.

### - [ ] Task 5 — 💡 Ordenação e agrupamento do catálogo
**Objetivo:** alternar ordenação (nota, nome, cafeína, mais consumido) e agrupar por
linha. **FRONT**.
**Guidance:** opera sobre o conjunto já filtrado da Task 4; "mais consumido" deriva da
contagem de logs.
**Testes:** util de ordenação por cada chave e de agrupamento por linha.
**Demo:** ordenar por "mais consumido" e agrupar por linha, com cabeçalhos de grupo.

### - [ ] Task 6 — 💡 Estado "não experimentado" visível
**Objetivo:** destacar no catálogo o que ainda falta provar. **FRONT**.
**Guidance:** badge/realce quando `review.tried` for falso/ausente; filtro opcional
"só não experimentados" (encaixa na Task 4); gancho conceitual para Wishlist/Metas.
**Testes:** componente do card mostra/oculta o badge conforme o estado.
**Demo:** latas não experimentadas destacadas e isoláveis por um filtro.

### - [ ] Task 7 — Popular o catálogo com latas internacionais
**Objetivo:** ampliar o seed/catálogo com sabores de outros países. **BACK** (seed).
**Guidance:** estender `seed.py` com entradas internacionais (nome, linha, país, cor
hex, nutrição, volume); garantir **idempotência** (não duplicar ao rodar de novo).
**Testes:** seed idempotente; novos itens com cor hex válida e país preenchido.
**Demo:** subir o app e ver latas internacionais no catálogo, com país e cor corretos.

---

## 🌊 Onda 3 — Novo fluxo de cadastrar no diário

_O item que precisa de refinamento._

### - [ ] Task 8 — [REFINAR] UX do novo fluxo de registro no diário
**Objetivo:** decidir o novo fluxo **antes de codar**. Sem código.
**Perguntas em aberto:**
- Passo único vs. multi-etapa (lata → situação/volume → confirmar)?
- Seleção da lata: busca com bolinhas de cor (Task 2) vs. grade de cards vs. "recentes"
  em destaque?
- Situação: texto livre (hoje) vs. chips/sugestões rápidas? (conversa com as Tags da
  Onda 8)
- Volume: manter opcional com default da lata; oferecer presets (lata inteira / meia)?
- "Quando": default "agora" com atalho para editar; esconder o datetime por padrão?
- Onde o formulário vive: topo fixo (hoje) vs. botão flutuante que abre folha/modal?
**Entregável:** mini-wireframe textual + decisões fechadas.
**Demo:** documento de decisão do fluxo revisado e aprovado.

### - [ ] Task 9 — Implementar o novo fluxo (estrutura e seleção)
**Objetivo:** construir a primeira fatia do fluxo decidido na Task 8, sem quebrar o
registro atual. **FRONT**.
**Guidance:** isolar o formulário de registro num componente próprio (ex.:
`LogEntryForm`), mantendo `POST /logs`; implementar a etapa de seleção conforme o
refino.
**Testes:** componente (seleção obrigatória; submit chama a API com payload correto).
**Demo:** registrar um consumo pelo novo formulário, com os logs ainda agrupados por
dia.

### - [ ] Task 10 — Completar o novo fluxo (situação/volume/quando + atalhos)
**Objetivo:** finalizar os demais passos/atalhos do refino (presets de volume, "agora"
com edição opcional, chips de situação se decidido). **FRONT**.
**Guidance:** construir sobre a Task 9; preservar editar/apagar inline; manter o
"Registro rápido" (Task 3) coerente com o novo componente.
**Testes:** presets de volume aplicam o valor correto; "agora" preenche o horário
atual.
**Demo:** fluxo completo ponta a ponta, com atalhos e edição/exclusão intactas.

---

## 🌊 Onda 4 — Estatísticas mais ricas

### - [ ] Task 11 — [REFINAR] Quais visões a tela de stats deve ter
**Objetivo:** decidir o conjunto de visões/gráficos antes de implementar. Sem código.
**Guidance:** quais gráficos novos (distribuição de notas, cafeína por dia, top
sabores...), ordem, hierarquia visual e o que remover.
**Entregável:** lista priorizada de visões.
**Demo:** lista de visões aprovada.

### - [ ] Task 12 — 💡 Filtro por período
**Objetivo:** ver stats de semana/mês/ano específico, não só o acumulado. **AMBOS**.
**Guidance:** aceitar `start`/`end` (ou `period`) nos endpoints, respeitando o dia
local (`LOCAL_DAY_OFFSET_MINUTES`); seletor de período no `StatsPage`.
**Testes:** API de recorte por período (bordas inclusivas no dia local).
**Demo:** trocar para "este mês" e ver cards/gráficos recalcularem.

### - [ ] Task 13 — 💡 Resumo do período (card de destaques)
**Objetivo:** card com narrativa ("X latas este mês", "sabor favorito", "recorde de
cafeína em um dia"). **AMBOS**.
**Guidance:** endpoint ou extensão de `stats_summary` para o período ativo (reusa o
recorte da Task 12).
**Testes:** cálculos de destaque.
**Demo:** o card de destaques muda conforme o período selecionado.

### - [ ] Task 14 — 💡 Mapa de calor de consumo (estilo GitHub)
**Objetivo:** grade de dias do ano colorida pela intensidade de consumo. **AMBOS**.
**Guidance:** endpoint com contagem por dia local (reaproveita a agregação diária do
streak); componente de heatmap no `StatsPage`.
**Testes:** API da contagem por dia (fuso local correto).
**Demo:** heatmap com dias mais intensos destacados.

### - [ ] Task 15 — Implementar as visões aprovadas
**Objetivo:** montar os gráficos/visões decididos na Task 11 que ainda faltam. **FRONT**
(Recharts).
**Guidance:** compor com Tasks 12/13/14; estados de carregando/vazio/erro consistentes.
**Testes:** render dos novos gráficos com dados mock.
**Demo:** tela de stats repaginada reagindo ao período.

---

## 🌊 Onda 5 — Exportação e importação

### - [ ] Task 16 — [REFINAR] + ajustar as funções de exportar
**Objetivo:** decidir e padronizar o que o export inclui (formatos, campos, nomes) e
então ajustar. **BACK**.
**Guidance:** `[REFINAR]` primeiro (quais dados em JSON vs CSV, versionar o schema?),
depois ajustar `export.py` para o comportamento padronizado.
**Testes:** seções/campos do JSON e do CSV.
**Demo:** exportar JSON e CSV padronizados e inspecionar o conteúdo.

### - [ ] Task 17 — 💡 [REFINAR] + implementar importação de dados
**Objetivo:** reimportar um JSON exportado para restaurar/migrar, com validação de
schema. **AMBOS**.
**Guidance:** `[REFINAR]` a política (merge vs. substituir, IDs/duplicatas, versão do
schema). Depois `POST /import/json` validando com Pydantic; UI com upload + confirmação
(reusar `ConfirmDialog`).
**Testes:** schema válido aplica; inválido rejeita; política de conflito respeitada.
**Demo:** exportar, apagar algo, reimportar e ver os dados restaurados.

---

## 🌊 Onda 6 — Ranking internacional e Wishlist

### - [ ] Task 18 — Aba Ranking internacional
**Objetivo:** nova aba/visão de ranking incluindo as latas internacionais (por consumo,
nota, etc.). **AMBOS** se precisar de endpoint; senão **FRONT**.
**Guidance:** reusar o pódio data-driven (`background_image`/`color`); alternar critério
(nota, consumo). Depende da Task 7.
**Testes:** ordenação correta por critério.
**Demo:** alternar entre ranking por nota e por consumo, com internacionais presentes.

### - [ ] Task 19 — Wishlist
**Objetivo:** marcar sabores que ainda quer experimentar. **AMBOS**.
**Guidance:** flag de wishlist (em `Review` ou tabela própria — decidir na
implementação, migração Alembic se precisar); toggle na UI + filtro "na wishlist";
conecta com a Task 6.
**Testes:** marcar/desmarcar + migração se houver nova coluna/tabela.
**Demo:** marcar uma lata como desejada e filtrá-la no catálogo.

---

## 🌊 Onda 7 — Metas e conquistas (gamificação)

### - [ ] Task 20 — [REFINAR] Catálogo de metas e regras de badges
**Objetivo:** definir quais metas ("experimentar toda a linha Ultra") e quais
conquistas/badges e suas regras. Sem código.
**Entregável:** lista de metas e badges com a regra de cada uma e como o progresso é
calculado.
**Demo:** especificação aprovada de metas e badges.

### - [ ] Task 21 — Metas
**Objetivo:** implementar metas e progresso. **AMBOS**.
**Guidance:** derivar progresso de reviews/logs (ex.: % da linha Ultra experimentada);
endpoint de progresso + UI; migração só se precisar persistir metas customizadas.
**Testes:** cálculo de progresso por meta.
**Demo:** meta com barra de progresso avançando ao experimentar latas da linha.

### - [ ] Task 22 — Conquistas / badges
**Objetivo:** gamificação leve com badges concedidas por regras. **AMBOS**.
**Guidance:** avaliar as regras da Task 20 sobre os dados; exibir badges
conquistadas/bloqueadas; construir sobre a lógica de progresso da Task 21.
**Testes:** concede badge quando a regra é satisfeita; não concede antes.
**Demo:** desbloquear uma badge ao atingir a condição e vê-la destacada.

---

## 🌊 Onda 8 — Extras de UX

### - [ ] Task 23 — 💡 Tema claro/escuro
**Objetivo:** alternância de tema respeitando a preferência do sistema (hoje só
escuro). **FRONT**.
**Guidance:** tokens de tema via Tailwind (classe `dark`); toggle persistido
(localStorage) + `prefers-color-scheme` como default.
**Testes:** o toggle alterna a classe e persiste a escolha.
**Demo:** alternar entre claro e escuro e recarregar mantendo a escolha.

### - [ ] Task 24 — 💡 Tags nos registros do diário
**Objetivo:** marcar contexto ("academia", "madrugada", "estudo") e filtrar/estatísticas
por tag. **AMBOS**.
**Guidance:** tags em `ConsumptionLog` (lista; migração Alembic); UI de tags no registro
(encaixa no novo fluxo da Onda 3) + filtro por tag; opcional recorte por tag nas stats.
**Testes:** persistir/filtrar por tag + migração.
**Demo:** adicionar tags a um registro e filtrar o diário por "academia".

### - [ ] Task 25 — Comparador de dois Monsters
**Objetivo:** dois Monsters lado a lado (nutrição, nota, consumo). **FRONT**.
**Guidance:** seleção de duas latas e tabela/visão comparativa; reutilizar dados de
`/monsters` e contagem de logs.
**Testes:** render do comparativo com dois mocks.
**Demo:** escolher duas latas e ver a comparação lado a lado.

### - [ ] Task 26 — Alerta de cafeína (limite diário)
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

### - [ ] Task 28 — 💡 Compartilhar card de review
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
