# Animações do frontend

Camada de animação do PWA (grupos 1 e 2 do plano de acabamento visual). Sem
biblioteca de animação: é tudo **CSS/Tailwind + um mínimo de JS**, de propósito,
para não estourar o orçamento de bundle (`scripts/check-bundle-size.mjs`).

Este documento é o mapa para entender e **debugar** se algo "sumir" ou parar de
animar.

## Onde mora o quê

| Efeito | Item | Arquivo(s) | Mecanismo |
| --- | --- | --- | --- |
| Tokens, keyframes e `prefers-reduced-motion` | base | `src/index.css` | CSS custom properties + `@keyframes` + classes `anim-*` |
| Loading com bolinha girando | 1.3 | `src/components/StateViews.tsx` | classe `.anim-spin` |
| Feedback de toque no card | 1.1 | `src/components/MonsterCard.tsx` | `active:scale-[0.97]` + `transition` |
| Transições suaves nos filtros + chevron | 1.2 | `src/components/CatalogFilterBar.tsx`, `.input` em `index.css` | `transition-colors` / `transition-transform` |
| Cascata de entrada do catálogo (scroll-linked) | 2.1 | `src/pages/CatalogPage.tsx`, `src/components/MonsterCard.tsx`, `src/hooks/useScrollProgress.ts` | progresso 0→1 pela posição do card; `revealStyle(p)` (fade + sobe) |
| Heatmap em cascata (scroll-linked) | 1.5 | `src/components/HeatmapGrid.tsx`, `src/hooks/useScrollProgress.ts` | um hook no contêiner; progresso distribuído às células com offset por índice |
| Barra de progresso crescendo (scroll-linked) | 1.5 | `src/components/GamificationCard.tsx`, `src/hooks/useScrollProgress.ts` | `width = pct × progresso` conforme a linha sobe na tela |
| Blocos dos Stats revelando (resumo, destaques, Cafeína) | — | `src/pages/StatsPage.tsx`, `src/components/RevealOnScroll.tsx` | `RevealOnScroll` envolve o bloco (fade + sobe) |
| Gráficos de barra amarrados ao scroll (Consumos ao longo do tempo, Consumos por Monster) | — | `src/pages/StatsPage.tsx`, `src/components/ChartReveal.tsx`, `src/utils/scrollReveal.ts` | escala os VALORES dos dados pelo progresso (`isAnimationActive={false}`); eixo de valor fixo no máximo real; `boostProgress` para completar antes do meio |
| Registros do Diário revelando | — | `src/pages/DiaryPage.tsx`, `src/components/RevealOnScroll.tsx` | `RevealOnScroll` envolve cada card de consumo |
| Modal/ConfirmDialog entrada + saída | 2.4 | `src/components/Modal.tsx`, `ConfirmDialog.tsx`, `src/hooks/useDialogAnimation.ts` | overlay fade + painel scale; desmontagem segurada até `animationend` |
| Transição de página com slide | 2.2 | `src/components/Layout.tsx` | wrapper keyed por `pathname` + `.anim-slide-in-left/right` conforme direção do swipe/tab |
| Reordenação do Ranking (FLIP) — pódio + lista | 2.3 | `src/pages/RankingPage.tsx`, `src/hooks/useFlipReorder.ts` | técnica FLIP via `transform` em JS, dois escopos |

## Tokens e convenção

Definidos em `:root` no `src/index.css`:

- Durações: `--anim-fast` (140ms), `--anim-base` (240ms), `--anim-slow` (360ms)
- Curvas: `--ease-out`, `--ease-in-out`

As classes utilitárias `anim-*` consomem esses tokens, então ajustar ritmo/curva
num lugar só propaga para quase tudo. O FLIP do Ranking seta `transition` via JS
e repete os valores (240ms / `cubic-bezier(0.22, 1, 0.36, 1)`) porque não dá para
ler CSS custom properties de forma prática ali — se mudar os tokens, alinhe o
`useFlipReorder.ts` também.

## Scroll-linked (`useScrollProgress`)

As animações de ENTRADA (cascata do catálogo, heatmap, barras de progresso)
são AMARRADAS AO SCROLL: o progresso (0→1) vem da posição do elemento na tela,
não do tempo. A animação começa quando o topo do elemento está na borda de
baixo do viewport (0) e completa quando chega ao meio da tela (1). Acima do meio
fica estável em 1 (opção X); ao rolar de volta para baixo o progresso desfaz na
mesma faixa, então a reversão é visível.

- **Teto de velocidade (sem mínimo):** o valor não salta direto para o alvo — é
  perseguido com interpolação linear (lerp, `SMOOTHING`) a cada frame. Rolar
  rápido não "estoura" a animação (fica lisa); rolar devagar deixa ela andar
  devagar junto. Ajuste a sensação mudando `SMOOTHING` em `useScrollProgress.ts`
  (menor = mais amortecido).
- **Performance:** há UM listener de scroll/resize e UM `requestAnimationFrame`
  para todos os elementos registrados (registry compartilhado no módulo), não um
  por elemento. Em grades grandes (heatmap) registramos só o contêiner e
  distribuímos o progresso às células por índice (`CELL_CASCADE_SPREAD`), em vez
  de registrar centenas de elementos.
- **Ambiente de teste (jsdom):** sem `requestAnimationFrame` confiável, o hook
  retorna progresso 1 (tudo visível), então os testes continuam vendo o
  conteúdo.

Para blocos genéricos (cards dos Stats, registros do Diário) use o componente
`RevealOnScroll` (`src/components/RevealOnScroll.tsx`), que encapsula o par
ref + estilo do hook. Para elementos com geometria própria calculada (grade do
heatmap, cards do catálogo) o hook é usado direto no componente.

Barras que crescem com o scroll (conquistas e os dois gráficos de barra) usam o
MESMO padrão: a largura/valor é `valor × progresso`, e `boostProgress`
(`src/utils/scrollReveal.ts`) faz a barra completar um pouco antes do meio da
tela, para ficar pronta por mais tempo. Nos gráficos Recharts isso é feito
escalando os dados e fixando o eixo de valor no máximo real (senão a escala
"respira"); a animação nativa do Recharts fica desligada
(`isAnimationActive={false}`).

## prefers-reduced-motion — removido de propósito

NÃO há bloco global de `prefers-reduced-motion` (é um app pessoal e o dono não
usa a opção — decisão da leva 2). Os hooks (`useDialogAnimation`,
`useFlipReorder`, `useScrollProgress`) mantêm guardas internas baseadas em
`matchMedia`/`requestAnimationFrame`, mas elas existem para CORREÇÃO (desmontar
o modal, manter os testes passando quando essas APIs não existem), não como
recurso de acessibilidade.

## Fora de escopo (etapa 3, adiada)

- **Swipe seguindo o dedo**: hoje a troca de aba dispara no fim do gesto e o
  conteúdo entra deslizando (duração fixa). O pedido de o conteúdo acompanhar o
  dedo em tempo real (arrastar e ver a próxima aba surgindo aos poucos, com
  velocidade máxima) é um mini-projeto à parte: exige mexer no
  `useHorizontalSwipe` para emitir deslocamento contínuo e renderizar as abas
  adjacentes lado a lado. Deixado para uma etapa futura.

## Debug — se algo quebrar

- **Elemento invisível na tela**: `.anim-fade-in-up` e `.anim-cell-in` começam em
  `opacity: 0` e dependem da animação para aparecer. Se o keyframe foi
  removido/renomeado, o elemento fica invisível. Confira se o `@keyframes` existe
  e o nome bate com a classe.
- **Modal/confirm "preso" na tela ao fechar**: a desmontagem espera o evento
  `animationend` do painel (ver `useDialogAnimation`). Se o nome da animação de
  saída (`anim-modal-out`) não casar com o aplicado no componente, o evento certo
  nunca vem — há uma rede de segurança por timeout (~500ms) que desmonta mesmo
  assim, mas o ideal é manter os nomes em sincronia.
- **Ambiente de teste (jsdom)**: `matchMedia` não existe e `animationend` não
  dispara. Por isso `useDialogAnimation` trata "sem `matchMedia`" como
  reduced-motion e desmonta na hora — é o que mantém os testes de Modal passando.
- **Transição de página no sentido errado**: a direção vem de `directionRef` no
  `Layout`, setado pelo swipe (`goToAdjacentTab`) e pelo clique nas abas
  (`setDirectionForTarget`). Rotas fora da barra (`/monsters/:id`) mantêm a
  direção anterior.
- **Cascata do heatmap re-disparando**: ela roda só na 1ª renderização
  (`useFirstRenderStagger`). O heatmap re-renderiza a cada resize (ResizeObserver)
  e por isso só animamos opacidade/escala, nunca layout — não mexa nisso sem
  reavaliar.
- **Nada anima em lugar nenhum**: provavelmente reduced-motion ligado no
  SO/navegador.
