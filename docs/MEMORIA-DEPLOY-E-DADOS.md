# Memória — Integração, deploy e correção de produção

Registro do trabalho feito em sessão (dez/2026) para consolidar branches, migrar
dados para produção e corrigir a tela de Estatísticas. Serve de referência para
entender o estado atual e evitar repetir os mesmos tropeços.

## Resumo em uma linha

Juntamos o trabalho de produto (gamificação) com a infra de deploy numa só
`main`, migramos os dados reais para o Postgres de produção e corrigimos dois
bugs que só apareciam no Postgres. Produto no ar e com os dados corretos.

## Estado final

- **Branch de produção:** `main` (SHA final desta sessão: `e617b95`). É a default no GitHub.
- **Produção:** https://monster-project-beta.vercel.app — rodando, com os dados reais.
- **Banco de produção:** Neon Postgres (projeto Vercel `cosqui-team/monster-project`).
- **Checkout de trabalho local:** `onda-7-gamificacao` (intacto; o trabalho pesado foi feito em worktrees isolados).
- **Dados em produção:** 36 monsters, 16 reviews, 28 consumos, 7 badges — migrados do SQLite local (`backend/monster.db`), que era a fonte da verdade.

## O que foi feito, em ordem

1. **Integração de branches.** `vercel-services` (infra de deploy: rotas sob `/api`,
   compatibilidade Postgres/psycopg v3) e `onda-7-gamificacao` (gamificação) foram
   mescladas numa branch de integração e promovidas para a `main`. Conflitos
   resolvidos preservando os dois lados.
2. **Migração de dados.** O SQLite local foi migrado para o Postgres de produção
   (sobrescrevendo dados de teste que estavam lá). Schema de produção subido de
   `0005` para `0006` via Alembic antes de inserir os dados.
3. **Correção da tela de Estatísticas.** Seis endpoints `/api/stats/*` davam
   HTTP 500 em produção; corrigidos e colocados no ar.

## Bugs encontrados (e por que só apareciam em produção)

Os dois bugs têm a mesma origem: código testado em **SQLite** (dev) que quebra em
**Postgres** (produção), porque os dois tratam tipos e SQL de forma diferente.

1. **Listener de PRAGMA do SQLite rodando no Postgres.** Uma versão antiga do
   `backend/app/database.py` executava `PRAGMA foreign_keys=ON` em toda conexão;
   no Postgres isso aborta a transação. A `main` já tem o fix (gate por
   `isinstance(sqlite3.Connection)`). Lição: rodar migrations/scripts a partir do
   código da `main`, não do checkout antigo.
2. **Comparação de data contra string.** Em `crud._period_filter`, a coluna de dia
   era comparada com string ISO. No SQLite `func.date()` devolve texto (funciona);
   no Postgres devolve `date` e `date <= varchar` não existe → 500. Fix: comparar
   com objetos `date` do Python (`date <= date` nativo no PG; SQLite segue igual).
   Arquivo: `backend/app/crud.py`.

## Armadilhas de infraestrutura (anotar para a próxima)

- **Neon pooled vs unpooled.** A connection string com `-pooler` no host (PgBouncer)
  **aborta transações** em migrations/DDL. Para rodar Alembic ou scripts, usar o
  host **direto/unpooled** (o mesmo host, sem `-pooler`).
- **Production Branch do Vercel é config separada da default do GitHub.** Trocar a
  default no GitHub para `main` **não** fez o Vercel deployar `main` como produção —
  o push virou *Preview*. Foi preciso promover o build à mão (`vercel promote`).
  **Pendência:** ajustar no painel do Vercel → Project Settings → Git →
  *Production Branch* → `main`, senão todo push na `main` cai em preview e exige
  promoção manual.
- **Segredos.** A `DATABASE_URL` de produção passou pela sessão (num arquivo
  `.env.migrate` git-ignored, depois apagado). Recomendado **rotacionar a senha do
  Postgres no Neon** por precaução. `.vercel/`, `.env.local` e `.env.*.local` estão
  no `.gitignore`.

## Limpeza de branches

- Removidas: worktrees e branches de integração/correção temporárias; branch
  abandonada `tentativa-deploy-cloud-1` (local e remota).
- **Mantida:** `vercel-services` (ainda no GitHub, por decisão do usuário).

## Pendências em aberto

- [ ] Ajustar a *Production Branch* do Vercel para `main` (evita promoção manual).
- [ ] Rotacionar a senha do Postgres no Neon (higiene de segredo).
- [ ] Decidir o destino da branch `vercel-services` (manter ou remover depois).
- [ ] **Keep-alive / cold start** do backend FastAPI e Neon (maior ganho de velocidade restante; adiado). Ver `docs/PERFORMANCE.md`.
