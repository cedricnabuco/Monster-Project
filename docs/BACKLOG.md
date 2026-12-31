# Backlog — Monster Project 🖤⚡

Este documento é o **backlog** do projeto: ideias e funcionalidades planejadas, em
ordem aproximada de prioridade (do topo, próximo a atacar, para o fim, fases
posteriores de maior esforço).

> O que **já foi feito** (funcionalidades entregues, correções, migrações e decisões de
> arquitetura consolidadas) está registrado no [CHANGELOG.md](./CHANGELOG.md).
> As funcionalidades do núcleo (MVP) e as instruções de uso estão no
> [README](../README.md).

---

## 🧭 Diário e catálogo

- **Novo fluxo de cadastrar bebida no diário** — repensar a tela/etapas de registrar um
  consumo (seleção da lata, situação, volume) para ficar mais rápido e direto.
- **Marcadores de cor na seleção de Monster + ordenação por recente** — mostrar uma ou
  mais bolinhas de cor ao lado do nome no diário (ex: Branco = branco; Mango Loco =
  laranja + amarelo) e listar os mais recentemente consumidos primeiro. A cor já está
  normalizada em hex (`monsters.color`), então as bolinhas podem ler o valor direto. A
  ordenação por "mais recente" usa os logs já carregados.
- **Editar lata pela UI** — falta o fluxo de **editar** uma lata existente direto pela
  tela. (Apagar já está implementado; ver CHANGELOG.)
- **Filtros e busca** no catálogo (cor, linha, cafeína, nota). Pode ser no cliente (dados
  já vêm todos em `/monsters`) ou no servidor (query params).
- **Popular o catálogo com latas internacionais** — ampliar o seed/catálogo com sabores
  de outros países.
- 💡 **Registro rápido ("tomei de novo")** — botão de 1 toque para logar outra vez uma
  lata já consumida, reusando a última situação/volume. Encurta o caminho mais comum do
  diário.
- 💡 **Ordenação e agrupamento do catálogo** — alternar entre ordenar por nota, nome,
  cafeína ou mais consumido, e agrupar por linha (Ultra, Juice, Energy...).
- 💡 **Estado "não experimentado" visível** — destacar no catálogo o que ainda falta
  provar (conversa direto com a futura Wishlist e as Metas).

---

## 🏆 Ranking, metas e gamificação

- **Aba Ranking internacional** — nova aba com ranking (por consumo, nota, etc.),
  incluindo as latas internacionais do catálogo.
- **Wishlist** — marcar sabores que ainda quer experimentar.
- **Metas** — "experimentar toda a linha Ultra" etc.
- **Conquistas / badges** — gamificação leve.

---

## 📊 Estatísticas

- **Tornar a tela de estatísticas mais interessante** — gráficos/visões mais ricos e
  informativos.
- ❄️ **Exportação (CONGELADA) — descongelar numa fase futura** — a Onda 5 chegou a
  entregar um botão de exportar (dropdown JSON/CSV), mas foi **congelada** por decisão do
  usuário: o botão foi **removido da UI**. O backend (`GET /export/json` + `/export/csv`)
  e o componente de frontend (`ExportMenu.tsx`, desplugado) **permanecem no repositório**.
  Quando houver vontade de usar export de novo, **descongelar**: replugar o `ExportMenu`
  no cabeçalho das Estatísticas (ou outro gatilho) e, se fizer sentido, retomar a
  importação (Task 17) e a padronização do conteúdo do export antes adiadas.
- 💡 **Mapa de calor de consumo (estilo GitHub)** — grade de dias do ano colorida pela
  intensidade de consumo; reaproveita a agregação por dia local que o streak já usa.
- 💡 **Filtro por período** — ver stats de uma semana/mês/ano específico, não só o total
  acumulado.
- 💡 **Resumo do período** — card com destaques ("X latas este mês", "sabor favorito",
  "recorde de cafeína em um dia") para dar narrativa aos números.
- 💡 **Importar dados** — contrapartida do export: reimportar um JSON exportado para
  restaurar/migrar (útil quando o app virar instalável). Validar schema na entrada.

---

## 🎨 Interface e visual

- **Padronizar o título da aba** (barra superior) — ajustar e deixar consistente em todas
  as telas.
- **Revisar os ícones** — nova passada para um estilo mais minimalista.

---

## ✨ Extras

- **Localização opcional** de onde tomou (ponto marcado manualmente).
- **Comparador** — dois Monsters lado a lado.
- **Alerta de cafeína** — aviso ao passar de um limite diário (saúde).
- 💡 **Tags nos registros do diário** — marcar contexto ("academia", "madrugada",
  "estudo") e filtrar/estatísticas por tag.
- 💡 **Tema claro/escuro** — alternância de tema (hoje é só escuro), respeitando a
  preferência do sistema.
- 💡 **Compartilhar card de review** — gerar uma imagem bonita da lata + nota para
  compartilhar (reusa a arte de fundo e a cor da lata que o pódio já monta).

---

## 🧹 Manutenção e organização

- **Organizar as pastas do projeto** — a estrutura está saindo do controle; reorganizar
  em algo mais claro e sustentável.
- **Resolver arquivos/imagens duplicados** — localizar e consolidar arquivos e imagens
  repetidos.
- 💡 **Otimizar imagens das latas** — as artes de fundo (`bg.jpg`) têm vários MB; gerar
  versões comprimidas/responsivas (webp) para não pesar o carregamento do pódio.
- 💡 **Adotar o formato Keep a Changelog** — o `CHANGELOG.md` já usa o nome técnico padrão;
  falta, opcionalmente, migrar os "lotes com data" para o formato
  [Keep a Changelog](https://keepachangelog.com) (seções Added/Changed/Fixed/Removed).

---

## 🔧 Qualidade técnica e robustez

- 💡 **Cobertura de testes no frontend** — o backend tem testes; o frontend quase não
  (só `MonsterCard.test.tsx`). Cobrir os fluxos de diário, catálogo e ranking.
- 💡 **Tratamento de erros consistente** — padronizar estados de carregando/vazio/erro
  entre as telas (hoje variam).
- 💡 **CI** — rodar lint + testes (back e front) automaticamente a cada push.
- 💡 **Acessibilidade** — revisar contraste, foco de teclado e `alt`/`aria` nos ícones e
  cards.

---

## 🚀 Fases posteriores (maior esforço)

- **Frontend — Second Remaster** — nova grande repaginada do frontend.
- **App particular instalável** — poder baixar e usar no celular sem passar pela Play
  Store (uso pessoal). Caminho provável: PWA instalável (já é PWA) ou empacotar como APK
  (ex: TWA/Capacitor) e instalar via sideload — investigar viabilidade.
- **Modo offline real** — registrar sem internet e sincronizar depois. Hoje o PWA só
  cacheia assets; exigiria IndexedDB + fila de sincronização + resolução de conflito.
- **Foto no registro diário** — foto do momento, não só do produto. Precisa de upload/
  armazenamento de imagem (campo em `ConsumptionLog` + storage).
