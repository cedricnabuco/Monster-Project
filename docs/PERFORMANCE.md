# Performance — carregamento do frontend em produção

Registro das otimizações de velocidade do frontend e de como mantê-las. Foco:
reduzir o peso do carregamento inicial e estabilizar esse ganho ao longo do
tempo. Escopo desta rodada: **frontend + guarda de bundle**. O cold start de
backend/banco (maior ganho restante) ficou **fora de escopo** por decisão — ver
"Pendências" no fim.

## O que foi feito

### 1. Lazy-load por rota (`frontend/src/App.tsx`)
Só o Catálogo (`/`, landing) entra no bundle inicial. As demais rotas
(`MonsterDetailPage`, `RankingPage`, `DiaryPage`, `StatsPage`) são carregadas
sob demanda via `React.lazy` + `<Suspense fallback={<Loading />}>`. Efeito
principal: o **Recharts** (usado só na `StatsPage`) sai do download inicial e só
é baixado quando você abre a tela de estatísticas.

### 2. Vendor split (`frontend/vite.config.ts` → `build.rollupOptions.output.manualChunks`)
Bibliotecas de terceiros vão para chunks estáveis, cacheáveis a longo prazo:
- `vendor-react` → `react`, `react-dom`, `react-router-dom`
- `vendor-charts` → `recharts` (o mais pesado; fica isolado e fora do inicial)

Assim, mudar código do app não invalida o cache dos vendors no navegador.

### 3. Runtime caching da API no PWA (`frontend/vite.config.ts` → `VitePWA.workbox.runtimeCaching`)
GETs same-origin em `/api/*` usam **stale-while-revalidate**: ao abrir, o app
mostra os últimos dados do cache **na hora** e revalida em segundo plano. Isso
mascara latência de rede e cold start do backend. Detalhes:
- Cache `api-cache`, até 64 entradas, validade de 1 dia.
- `/api/export/*` é excluído (download sempre fresco).
- Só GET é cacheado (padrão do Workbox) → mutações não são afetadas.
- O service worker **não roda em `vite dev`**; só vale em build/preview/prod.

## Guarda contínua: budget de bundle

`frontend/scripts/check-bundle-size.mjs` roda ao final de `npm run build`
(encadeado no `package.json`: `tsc -b && vite build && node scripts/check-bundle-size.mjs`).

O que ele faz:
- Lê o `dist/.vite/manifest.json` (habilitado por `build.manifest: true`).
- Soma o tamanho **gzip** do que a rota inicial baixa: o chunk de entrada **+**
  seus imports estáticos (ex. `vendor-react`) **+** CSS. Rotas lazy (e o
  `vendor-charts`) **não** contam — é o ponto do code splitting.
- Falha o build (exit ≠ 0) se passar do limite.

**Limite atual: 110 kB gzip.** Baseline medido após as otimizações: **~82 kB**
(`vendor-react` ~52 + entry ~25 + css ~5). A folga cobre crescimento normal e
ainda pega uma regressão grave (ex. Recharts vazando para o bundle inicial).

### Como ajustar o limite
Se precisar subir o teto **de propósito** (nova dependência essencial no
inicial), rode uma vez para medir e então atualize o padrão:

```powershell
# medir sem falhar, testando um teto maior
$env:BUNDLE_BUDGET_KB='130'; npm run build
```

Depois edite `BUNDLE_BUDGET_KB` (o default) em `scripts/check-bundle-size.mjs`.
Subir o limite deve ser decisão consciente, não reflexo — se o inicial cresceu
sem querer, prefira lazy-load/trim antes de afrouxar o budget.

### Como verificar que a guarda funciona
```powershell
# deve FALHAR com exit 1 (teto artificialmente baixo)
$env:BUNDLE_BUDGET_KB='50'; node scripts/check-bundle-size.mjs
```

## Como conferir os ganhos localmente
```powershell
# em frontend/
npm run build      # imprime os chunks e o resultado do budget
npm run preview    # sobe o build; no DevTools:
                   #  - Network: abrir "/" NÃO baixa vendor-charts (Recharts)
                   #  - Application > Service Workers / Cache Storage: cache "api-cache"
```

## Pendências (fora do escopo desta rodada)
- [ ] **Keep-alive / cold start (maior ganho restante).** Backend FastAPI e
  Neon Postgres "dormem" no plano Hobby; a primeira abertura após ociosidade
  paga o despertar dos dois (segundos). Mitigação recomendada: ping externo
  periódico (ex. cron-job.org) em `/api/health` a cada ~5 min. O SWR acima
  **mascara** isso quando há dados em cache, mas não elimina o atraso real.
- [ ] Auditoria do nº de chamadas por tela (adiada).
- [ ] Índices compostos no Postgres para agregações de stats (ganho marginal no
  volume single-user).
