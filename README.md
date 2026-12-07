# Monster Project 🖤⚡

App pessoal para catalogar, avaliar e registrar o consumo de bebidas **Monster**.

Projeto de uso individual: um catálogo das latas, suas notas e avaliações, um
diário de consumo e um painel de estatísticas que evolui a cada registro.

---

## ✨ Funcionalidades

### Núcleo (MVP)

- **Catálogo de Monsters** — lista de todas as latas/sabores. Para cada uma você pode:
  - marcar se já experimentou;
  - dar uma nota em **estrelas inteiras, de 1 a 7** (clique único por estrela);
  - escrever um comentário/nota pessoal;
  - informar o **volume da lata (mL)** — volume padrão do produto;
  - **remover a lata** do catálogo (com confirmação; apaga também a avaliação e os
    registros de consumo daquele Monster).
- **Ficha de cada lata** — sabor, cafeína (mg), calorias, açúcar, volume (mL),
  linha/edição, país.
- **Foto da lata (opcional)** — imagem do produto no catálogo.
- **Ranking** — classificação de todos os Monsters que você já tomou, ordenados pela sua nota.
- **Diário de consumo** — toda vez que tomar um Monster, você abre o app, escolhe qual foi
  e registra a situação (contexto, humor, local etc.). Pode ajustar o **volume (mL)** por
  registro (override da lata; se vazio, usa o volume padrão do Monster). Cada registro
  pode ser **editado** (sabor, data/hora, situação, volume) ou **apagado** (com
  confirmação) direto no diário.
- **Streaks** — sequência de dias consecutivos com consumo registrado. O valor é o
  total de Monsters tomados dentro da sequência (vários no mesmo dia somam); um dia
  sem registro quebra a sequência. O **streak atual** aparece no topo (header) e o
  **recorde** fica no painel de estatísticas.
- **Estatísticas e gráficos** — painel que atualiza automaticamente a cada registro
  (quantidade por sabor, consumo ao longo do tempo, **consumo por semana** em barras,
  cafeína acumulada, **volume total (mL)** consumido, favoritos...). Agregações por dia
  (e por semana) usam o **dia local** (mesmo critério do diário).

> 💡 As ideias futuras e o backlog do projeto estão em
> [DevPlan.md](./DevPlan.md).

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
- **Exportar dados:** endpoints `GET /api/export/json` e `GET /api/export/csv` com catálogo
  (monsters), avaliações (reviews) e registros (logs).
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
  calorias, açúcar, volume da lata (`volume_ml`, opcional), país, foto (opcional).
- **Review** — sua avaliação de um Monster: experimentado (sim/não), nota em estrelas
  inteiras (`stars`, inteiro de 1 a 7), nota pessoal.
- **ConsumptionLog** — registro diário: qual Monster, data/hora, situação/contexto e um
  `volume_ml` opcional (override; se nulo, usa o `volume_ml` do Monster).

> ℹ️ A nota é guardada como inteiro `stars` (1–7): escala simples de estrelas
> inteiras, sem meia estrela, o que evita imprecisão de ponto flutuante e mantém
> o ranking exato. A média exibida (`average_stars`) é a média aritmética direta
> de `stars`.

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
alembic upgrade head        # cria/atualiza o schema no banco (monster.db em dev)
python -m app.seed          # opcional: popula alguns Monsters de exemplo
uvicorn app.main:app --reload
```

- API em `http://localhost:8000`
- Documentação interativa (Swagger) em `http://localhost:8000/docs`

> ⚠️ **Já tem um `monster.db` de uma versão anterior?** Sempre rode
> `alembic upgrade head` dentro de `backend/` depois de atualizar o código. Se o
> backend subir com o schema desatualizado, as telas quebram com "não foi possível
> carregar" (o ORM espera colunas que ainda não existem no banco). Migrações recentes:
> `0003_seven_stars` reescala as notas (1–10 → 1–7, sem perder dados) e
> `0004_volume_ml` adiciona `volume_ml` em monsters e logs (com backfill de 473 mL nas
> latas existentes). Reverter uma migração: `alembic downgrade -1`.
>
> ⚠️ **Confira a `DATABASE_URL` antes de migrar.** Uma variável de ambiente
> `DATABASE_URL` definida na sessão **sobrepõe** o `backend/.env`. Se ela estiver
> apontando para um banco de teste/scratch, o `alembic upgrade` migra o banco errado e o
> `monster.db` real continua desatualizado. Verifique com
> `python -c "from app.config import settings; print(settings.DATABASE_URL)"` dentro de
> `backend/`.
>
> ℹ️ O `start-app.ps1` já roda `alembic upgrade head` **a cada inicialização** (operação
> idempotente), então quem usa o script não precisa migrar à mão.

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

**`VITE_API_URL`** aponta para a API, que é servida sob o prefixo `/api` (padrão
`http://localhost:8000/api` para `vite dev` puro). Rode o backend antes para o
frontend conseguir carregar os dados. Em produção/`vercel dev`, deixe a variável
em branco: o cliente usa a base `/api` na mesma origem e o rewrite `/api/(.*)` do
Vercel encaminha para o serviço de backend.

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
`http://localhost:8000/api` (a API é servida sob o prefixo `/api`).

---

## 📜 Licença

Projeto pessoal. Monster® é marca registrada de seus respectivos donos; este é um
projeto não oficial, sem fins comerciais.
