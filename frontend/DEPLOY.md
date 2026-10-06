# Deploy do frontend (PWA) na Vercel

O frontend é um PWA React + Vite. Publicamos o build estático na Vercel (plano
gratuito), apontando para a API já hospedada no Fly.io (ver `backend/DEPLOY.md`).
HTTPS é obrigatório para PWA — a Vercel já entrega HTTPS por padrão.

## Pré-requisitos

- Backend já publicado e acessível (ex.: `https://SEU-APP.fly.dev`).
- Repositório no GitHub/GitLab (a Vercel faz deploy a partir do Git) **ou** o
  Vercel CLI instalado (`npm i -g vercel`).

## Opção A — Deploy pelo painel da Vercel (recomendado)

1. Acesse https://vercel.com e faça login (pode usar a conta do GitHub).
2. **Add New → Project** e importe o repositório.
3. Em **Root Directory**, selecione `frontend/` (o projeto Vite não está na raiz).
4. A Vercel detecta Vite automaticamente. O `frontend/vercel.json` já define
   build (`npm run build`), saída (`dist`) e os rewrites de SPA.
5. Em **Environment Variables**, adicione:

   | Nome            | Valor                        |
   | --------------- | ---------------------------- |
   | `VITE_API_URL`  | `https://SEU-APP.fly.dev`    |

   > Essa variável é lida em build time (`import.meta.env.VITE_API_URL`). Se
   > mudar a URL do backend depois, atualize aqui e refaça o deploy.

6. **Deploy**. Ao final, anote o domínio gerado (ex.:
   `https://monster-project.vercel.app`).

## Opção B — Vercel CLI

```powershell
cd frontend
vercel            # primeira vez: vincula o projeto e pergunta as configs
vercel env add VITE_API_URL   # cole https://SEU-APP.fly.dev (ambiente Production)
vercel --prod     # publica em produção
```

## Depois do deploy: liberar o CORS no backend

Com o domínio público do frontend em mãos, autorize-o no backend (Fly.io):

```powershell
fly secrets set CORS_ORIGINS="https://monster-project.vercel.app,http://localhost:5173"
```

(Troque pelo seu domínio real. Reinicia o app automaticamente.)

## Validar o PWA

1. Abra o domínio da Vercel no celular (Chrome/Edge).
2. Menu → **Instalar app** / **Adicionar à tela inicial**.
3. Abra pelo ícone na tela inicial: deve abrir em tela cheia (standalone).
4. Modo avião: o shell do app ainda carrega (service worker em cache). As telas
   que dependem da API mostram estado de erro/carregando até reconectar — isso é
   esperado nesta fase (offline real com sync é backlog).
5. No desktop, dá para inspecionar em DevTools → **Application → Manifest** e
   **Service Workers**.

## Observação sobre o modo "acordar" do backend

Como o backend no Fly.io dorme quando ocioso, a primeira chamada após um tempo
parado leva alguns segundos (cold start). O app apenas mostra o estado de
carregando por mais tempo nessa primeira requisição; depois fica normal.

## Estado atual deste deploy (2026-10-06)

- **URL pública do app:** https://frontend-ashy-alpha-93.vercel.app
- Projeto Vercel: `frontend` (time `cosqui-team`), root `frontend/`, framework Vite.
- `VITE_API_URL` = `https://monster-project-cedric.fly.dev` (build + runtime).
- CORS já liberado no backend para este domínio.

### Como refazer o deploy (depois de mudar o código)

```powershell
cd frontend
vercel deploy --prod --yes -e VITE_API_URL="https://monster-project-cedric.fly.dev" --build-env VITE_API_URL="https://monster-project-cedric.fly.dev"
```

### Sobre "login" ao abrir o site (Deployment Protection)

A Vercel liga por padrão a **Deployment Protection (Vercel Authentication)**.
Com ela, as **URLs de deployment específicas** (ex.: `frontend-xxxxx-cosqui-team.vercel.app`)
pedem login da Vercel — mas o **domínio de produção estável**
(`https://frontend-ashy-alpha-93.vercel.app`) fica **público**. Use e compartilhe
sempre o domínio de produção.

Se quiser liberar também as URLs de deployment (ou tiver qualquer tela de login
ao abrir o site), desligue no painel: **Vercel → Project `frontend` → Settings →
Deployment Protection → Vercel Authentication → Disabled**. Essa opção não é
configurável pelo Vercel CLI; só pelo painel.
