# Monster Project 🖤⚡

App pessoal para catalogar, avaliar e registrar o consumo de bebidas **Monster**.

Projeto de uso individual: um catálogo das latas, suas notas e avaliações, um
diário de consumo e um painel de estatísticas que evolui a cada registro.

---

## ✨ Funcionalidades

### Núcleo (MVP)

- **Catálogo de Monsters** — lista de todas as latas/sabores. Para cada uma você pode:
  - marcar se já experimentou;
  - dar uma nota em estrelas (1–5);
  - escrever um comentário/nota pessoal.
- **Ficha de cada lata** — sabor, cafeína (mg), calorias, açúcar, linha/edição, país.
- **Foto da lata (opcional)** — imagem do produto no catálogo.
- **Ranking** — classificação de todos os Monsters que você já tomou, ordenados pela sua nota.
- **Diário de consumo** — toda vez que tomar um Monster, você abre o app, escolhe qual foi
  e registra a situação (contexto, humor, local etc.).
- **Streaks** — contagem de dias seguidos em que você registrou pelo menos um Monster.
- **Estatísticas e gráficos** — painel que atualiza automaticamente a cada registro
  (quantidade por sabor, consumo ao longo do tempo, cafeína acumulada, favoritos...).

- **Foto no registro diário** — foto do momento (não só do produto), tirada pela
  câmera do celular e anexada à entrada do diário.
- **Backup em nuvem** — envio do backup (`export.json`) para o Google Drive, por
  botão ("Fazer backup agora") ou agendado.
- **Deploy** — backend no Fly.io (API + PostgreSQL gerenciado) e frontend PWA na
  Vercel, acessível fora de casa sem o PC ligado.

### Ideias futuras (backlog)

- **Perfis (estilo Netflix)** — o modelo de dados já está preparado (tabela
  `profiles` + `profile_id` nos registros); falta a tela de seleção e a
  associação por perfil na API. *(terreno pronto)*
- **Modo offline real** — registrar sem internet e sincronizar depois. *(próxima fase)*
- **Seleção de Monster no diário com marcadores de cor** — mostrar uma ou mais
  bolinhas de cor ao lado do nome (ex: Branco = branco; Mango Loco = laranja +
  amarelo), e ordenar a lista pelos mais recentemente consumidos primeiro.
- **CRUD completo de Monster na UI** — endpoint `DELETE /monsters/{id}` e botões
  de adicionar/remover lata direto pela tela (com confirmação ao apagar).
- **Wishlist** — marcar sabores que ainda quer experimentar.
- **Metas** — "experimentar toda a linha Ultra" etc.
- **Filtros e busca** no catálogo (cor, linha, cafeína, nota).
- **Localização opcional** de onde tomou (ponto marcado manualmente).
- **Conquistas / badges** — gamificação leve.
- **Comparador** — dois Monsters lado a lado.
- **Alerta de cafeína** — aviso ao passar de um limite diário (saúde).

---

## 🧱 Arquitetura e tecnologias

Decisões tomadas para um app **pessoal, de um único usuário**, barato de hospedar,
com persistência, back-up em nuvem, exportação de dados e portável para o celular.

### Formato do app: PWA

Em vez de um app nativo publicado na loja, o frontend é um **PWA (Progressive Web App)**:
um site que o Android (Samsung) permite "instalar" na tela inicial, abre em tela cheia,
funciona offline e se comporta como um app. Evita o custo de React Native/Flutter e
publicação em loja; se um dia quiser um app nativo, o mesmo PWA pode ser empacotado.

### Backend

| Item          | Escolha                | Motivo                                             |
| ------------- | ---------------------- | -------------------------------------------------- |
| Linguagem     | **Python 3.12+**       | Pedido do projeto.                                 |
| Framework API | **FastAPI**            | Rápido, tipado, documentação (Swagger) automática. |
| ORM           | **SQLAlchemy 2.x**     | Troca de banco (SQLite ↔ Postgres) sem reescrever. |
| Migrações     | **Alembic**            | Versiona o schema do banco.                        |
| Validação     | **Pydantic v2**        | Schemas de entrada/saída da API.                   |
| Servidor      | **Uvicorn**            | ASGI para rodar o FastAPI.                         |
| Dependências  | **uv** ou **pip**      | Gerência de pacotes.                               |

### Banco de dados

- **Desenvolvimento:** SQLite (zero configuração — rodamos na hora).
- **Produção:** **PostgreSQL** gerenciado (back-up automático na nuvem).

Graças ao SQLAlchemy, o código é o mesmo nos dois ambientes — muda só a connection string.

### Frontend

| Item     | Escolha                      | Motivo                            |
| -------- | ---------------------------- | --------------------------------- |
| Framework| **React + TypeScript**       | Ecossistema maduro.               |
| Build    | **Vite**                     | Dev rápido.                       |
| PWA      | **vite-plugin-pwa**          | Instalável no celular + offline.  |
| Estilo   | **Tailwind CSS**             | UI rápida; tema escuro Monster.   |
| Gráficos | **Recharts**                 | Gráficos das estatísticas.        |
| HTTP     | **Axios** / fetch            | Chamadas à API.                   |

### Persistência, back-up e exportação

- **Persistência:** banco PostgreSQL (ou SQLite em dev).
- **Exportar dados:** endpoint que gera `export.json` (e CSV) com catálogo + registros.
- **Back-up em nuvem:** (1) banco gerenciado com back-up automático e (2) dump
  periódico enviado para um storage de objetos. Se o celular for perdido, os dados
  permanecem na nuvem — o celular é só uma janela para eles.

### Hospedagem (sugestão, planos gratuitos/baratos)

- **Frontend:** Vercel ou Netlify.
- **Backend + Postgres:** Railway, Render ou Fly.io.

### Dev / infra

- **Docker Compose** para subir backend + Postgres com um comando.

---

## 📂 Estrutura planejada do repositório

```
Monster-Project/
├── backend/            # API FastAPI (Python)
│   ├── app/
│   ├── alembic/
│   └── pyproject.toml
├── frontend/           # PWA React + Vite + TypeScript
│   ├── src/
│   └── package.json
├── docker-compose.yml  # backend + Postgres para desenvolvimento
└── README.md
```

---

## 🗃️ Modelo de dados (rascunho)

Separação entre **o produto** (catálogo) e **o que você consumiu** (registros):

- **Monster** — dados do produto: nome, linha/edição, cor, sabor, cafeína (mg),
  calorias, açúcar, país, foto (opcional).
- **Review** — sua avaliação de um Monster: experimentado (sim/não), estrelas (1–5), nota pessoal.
- **ConsumptionLog** — registro diário: qual Monster, data/hora, situação/contexto
  e **foto do momento** (opcional).
- **Profile** — perfil de usuário (groundwork para o modo multiusuário estilo
  Netflix). Ainda não exposto na API; `Review` e `ConsumptionLog` têm um
  `profile_id` opcional, e um perfil padrão possui os dados existentes.

Ranking, streaks e estatísticas derivam de `Review` e `ConsumptionLog`.

---

## 🚀 Como rodar

Instruções testadas no **Windows / PowerShell** — separe comandos com `;` (não `&&`)
e use aspas em caminhos com espaços. Em macOS/Linux troque a ativação do venv por
`source .venv/bin/activate`.

### 1. Backend (FastAPI, porta 8000)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .            # ou: pip install -r requirements.txt
Copy-Item .env.example .env # opcional; o padrão já usa SQLite
alembic upgrade head        # cria o schema no banco (monster.db em dev)
python -m app.seed          # opcional: popula alguns Monsters de exemplo
uvicorn app.main:app --reload
```

- API em `http://localhost:8000`
- Documentação interativa (Swagger) em `http://localhost:8000/docs`

**`DATABASE_URL`** controla o banco (lido do ambiente ou de `backend/.env`):

- Padrão (dev): `sqlite:///./monster.db`
- PostgreSQL: `postgresql+psycopg://monster:monster@localhost:5432/monster`

A troca entre SQLite e Postgres é só a connection string — nenhuma mudança de código.

### 2. Frontend (React + Vite PWA, porta 5173)

```powershell
cd frontend
npm install
Copy-Item .env.example .env # define VITE_API_URL
npm run dev                 # dev server em http://localhost:5173
npm run build               # build de produção (gera o PWA em dist/)
```

**`VITE_API_URL`** aponta para a API (padrão `http://localhost:8000`). Rode o backend
antes para o frontend conseguir carregar os dados.

### 3. Tudo junto com Docker (backend + PostgreSQL)

Sobe o PostgreSQL e o backend (que aplica as migrações e serve a API) com um comando:

```powershell
docker compose up --build
```

- Backend em `http://localhost:8000` (docs em `http://localhost:8000/docs`)
- PostgreSQL em `localhost:5432` (usuário/senha/banco: `monster`), com volume
  nomeado para persistência
- O backend no container usa
  `DATABASE_URL=postgresql+psycopg://monster:monster@db:5432/monster`

Para validar o arquivo de compose sem subir nada: `docker compose config`.
O frontend continua rodando localmente com `npm run dev` apontando para
`http://localhost:8000`.

### 4. Acesso pela rede local (celular na mesma Wi-Fi)

Para usar no celular dentro de casa, sem deploy, rode `start-app.ps1` na raiz
(clique direito → "Executar com PowerShell"). Ele detecta o IP do PC, grava os
`.env`, libera o firewall e sobe backend + frontend. O celular acessa
`http://<ip-do-pc>:5173`. Requer o PC ligado e na mesma rede — para uso fora de
casa, veja o deploy em produção abaixo.

---

## ☁️ Produção (usar fora de casa, sem o PC ligado)

A aplicação é publicada em serviços gratuitos para ficar acessível de qualquer
lugar:

- **Backend + PostgreSQL:** Fly.io — passo a passo em [`backend/DEPLOY.md`](backend/DEPLOY.md).
- **Frontend (PWA):** Vercel — passo a passo em [`frontend/DEPLOY.md`](frontend/DEPLOY.md).
- **Fotos do diário:** object storage S3-compatível (Cloudflare R2 ou Backblaze
  B2); sem ele, as fotos ficam só em disco local (dev).
- **Backup em nuvem:** Google Drive — passo a passo em [`backend/BACKUP.md`](backend/BACKUP.md).

> **Segredos:** connection string do Postgres, chaves do storage e tokens do
> Drive ficam como *secrets* no Fly.io (`fly secrets set ...`), nunca no Git.
> O app não tem autenticação por enquanto (uso pessoal, dados não sensíveis);
> ao implementar perfis, revisitar isso.

### Variáveis de ambiente do backend

| Variável | Para quê | Onde |
| --- | --- | --- |
| `DATABASE_URL` | Banco (SQLite em dev, Postgres em prod) | `.env` / secret Fly |
| `CORS_ORIGINS` | Origens liberadas (CSV ou JSON array) | `.env` / secret Fly |
| `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, `S3_PUBLIC_BASE_URL` | Fotos do diário (R2/B2) | secrets Fly |
| `STORAGE_LOCAL_DIR`, `MAX_UPLOAD_BYTES` | Fallback local e limite de upload | `.env` |
| `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN`, `GDRIVE_FOLDER_ID` | Backup no Google Drive | secrets Fly |
| `BACKUP_INTERVAL_HOURS` | Intervalo do backup automático (0 = desliga) | `.env` / secret Fly |

Detalhes e exemplos comentados em [`backend/.env.example`](backend/.env.example).

### Variável de ambiente do frontend

| Variável | Para quê |
| --- | --- |
| `VITE_API_URL` | URL pública do backend (ex.: `https://monster-project.fly.dev`) |

---

## 📜 Licença

Projeto pessoal. Monster® é marca registrada de seus respectivos donos; este é um
projeto não oficial, sem fins comerciais.
