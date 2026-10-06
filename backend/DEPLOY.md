# Deploy do backend no Fly.io

Guia passo a passo para colocar a API do Monster Project rodando na nuvem com
HTTPS e Postgres gerenciado, no plano gratuito. Os comandos usam o Fly CLI
(`fly`). Rode-os a partir da pasta `backend/`.

> **Regra de ouro dos segredos:** nunca commite `DATABASE_URL`, chaves de
> storage ou tokens do Google Drive. Tudo que é sensível vai como
> `fly secrets set ...` (criptografado no Fly.io) — nunca no `fly.toml` nem no Git.

## 1. Pré-requisitos (uma vez)

1. Criar conta em https://fly.io (pede cartão para verificação, mas o uso aqui
   cabe no plano gratuito).
2. Instalar o Fly CLI no Windows (PowerShell):

   ```powershell
   pwsh -Command "iwr https://fly.io/install.ps1 -useb | iex"
   ```

3. Fazer login:

   ```powershell
   fly auth login
   ```

## 2. Criar o app (uma vez)

A partir de `backend/` (onde está o `fly.toml` e o `Dockerfile`):

```powershell
fly launch --no-deploy
```

- Quando perguntar, **reutilize o `fly.toml` existente** e **não** crie
  Postgres/Redis automaticamente ainda (fazemos no passo 3).
- Se o nome `monster-project` já estiver em uso, o Fly sugere outro — anote o
  nome final e ajuste `app = "..."` no `fly.toml` se necessário.

## 3. Criar e conectar o Postgres gerenciado

```powershell
fly postgres create            # escolha a região gru (São Paulo) e o preset menor
fly postgres attach <nome-do-cluster-pg>
```

O `attach` injeta automaticamente o secret **`DATABASE_URL`** no app, já no
formato `postgres://...`. O código usa SQLAlchemy, que aceita essa URL.

> Se a URL vier como `postgres://` e o driver reclamar, use o esquema explícito
> `postgresql+psycopg://` — o `psycopg` já está instalado na imagem (ver
> `Dockerfile`). Para forçar, você pode sobrescrever:
> `fly secrets set DATABASE_URL="postgresql+psycopg://USER:PASS@HOST:5432/DB"`

## 4. Configurar o CORS

Enquanto o frontend não está publicado, pode liberar só o localhost. Depois do
deploy do frontend (ver `frontend/DEPLOY.md`), inclua o domínio público:

```powershell
fly secrets set CORS_ORIGINS="https://SEU-FRONT.vercel.app,http://localhost:5173"
```

Aceita tanto CSV (acima) quanto JSON array. Vários origins separados por vírgula.

## 5. Deploy

```powershell
fly deploy
```

O `CMD` do `Dockerfile` roda `alembic upgrade head` no boot, então o schema é
criado/atualizado automaticamente a cada deploy.

## 6. Popular o catálogo (uma vez)

Depois do primeiro deploy, rode o seed dentro de uma máquina do app:

```powershell
fly ssh console -C "python -m app.seed"
```

## 7. Validar

```powershell
# Troque pela URL que o Fly mostrou (ex.: https://monster-project.fly.dev)
curl https://SEU-APP.fly.dev/health      # -> {"status":"ok"}
```

- Abra `https://SEU-APP.fly.dev/docs` (Swagger) no celular, fora do Wi-Fi de
  casa e com o PC desligado, e liste `GET /monsters` para ver o seed.

## Dormir/acordar (custo zero)

O `fly.toml` usa `auto_stop_machines = "stop"` e `min_machines_running = 0`:
quando ninguém usa, a máquina para; na primeira requisição ela acorda (leva
alguns segundos). Para uso pessoal esporádico isso mantém o custo em zero.

## Comandos úteis

```powershell
fly logs                 # ver logs em tempo real
fly status               # estado das máquinas
fly secrets list         # nomes dos secrets (sem revelar valores)
fly ssh console          # shell dentro do container
```

## Troubleshooting

**`/health` responde OK mas telas com dados dão erro 500 (ou `/health` dá 503)**
Quase sempre é a máquina do Postgres parada (`STATE = stopped` / `ROLE = error`).
Verifique e reinicie:

```powershell
fly status --app monster-project-cedric-db     # se STATE = stopped / ROLE = error
fly machine start 84ed655a273148 --app monster-project-cedric-db
```

Depois que o Postgres fica `started` / `primary` / checks `passing`, a API
volta a responder.

> **Correção de raiz aplicada (2026-10-06):** a máquina do Postgres vinha
> caindo sozinha para `stopped`/`error`, derrubando as telas com dados (500).
> A causa real era o **autostop por ociosidade** do Fly: como o app também
> dorme, nenhuma conexão ficava ativa, o Fly parava o banco, e a requisição
> seguinte falhava enquanto ele estava parado (os logs mostram `fast shutdown
> request` / `administrator command`, não falta de memória). Duas mudanças
> estabilizaram o banco:
>
> ```powershell
> # 1) desligar o autostop do banco (fica sempre ligado)
> fly machine update 84ed655a273148 --app monster-project-cedric-db --autostop=off --yes
> # 2) folga de memória (de 256MB para 512MB)
> fly machine update 84ed655a273148 --app monster-project-cedric-db --vm-memory 512 --yes
> ```
>
> Para conferir, veja a config da máquina (campos `autostop` devem ser `false`
> e `guest.memory_mb` = 512):
> `fly machine status 84ed655a273148 --app monster-project-cedric-db --display-config`
>
> **Trade-off:** manter o banco sempre ligado tira o "custo zero" por
> ociosidade, mas é o que impede o app de quebrar. Uma `shared-cpu-1x`/512MB
> costuma caber na franquia gratuita do Fly.

**Conexão com o banco falha com "server closed the connection"**
O Fly injeta a `DATABASE_URL` no esquema `postgres://`, mas o driver é o
`psycopg` v3 (esquema `postgresql+psycopg://`). O código normaliza isso
automaticamente em `app/config.py` (propriedade `DATABASE_URL`), então não é
preciso editar o secret à mão.

**Reaplicar migrações / popular o catálogo manualmente**

```powershell
fly ssh console --app monster-project-cedric -C "alembic upgrade head"
fly ssh console --app monster-project-cedric -C "python -m app.seed"
```

## Estado atual deste deploy

- App: `monster-project-cedric` → https://monster-project-cedric.fly.dev
- Postgres: `monster-project-cedric-db` (região gru), máquina `84ed655a273148`, **512 MB**
- Schema em `0003_profiles_groundwork` (head); catálogo populado (15 Monsters)
- CORS liberado para `https://frontend-ashy-alpha-93.vercel.app` e `http://localhost:5173`
- Frontend em produção: https://frontend-ashy-alpha-93.vercel.app (Vercel, time `cosqui-team`)
