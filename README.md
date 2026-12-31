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
- **Tela de senha** — cadeado de UI na entrada do app: pede uma senha
  (`VITE_APP_PASSWORD`) antes de liberar as telas, com opção **"lembrar por 30 dias"**
  neste dispositivo e um botão **Sair** que volta a bloquear. É só um cadeado visual para
  uso pessoal — a senha vive no bundle e a API continua aberta, não é proteção de dados.

> 💡 As ideias futuras e o backlog do projeto estão em
> [docs/BACKLOG.md](./docs/BACKLOG.md).

---

## 🧱 Arquitetura e tecnologias

Decisões tomadas para um app **pessoal, de um único usuário**, barato de hospedar,
com persistência, back-up em nuvem e portável para o celular.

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
- **Exportar dados (congelado ❄️):** os endpoints `GET /api/export/json` e
  `GET /api/export/csv` (catálogo, avaliações e registros) continuam no backend, mas o
  botão foi **removido da UI** por decisão de uso. Dá para descongelar replugando o
  gatilho nas Estatísticas (ver [docs/BACKLOG.md](./docs/BACKLOG.md)).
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
├── docs/               # README é o ponto de entrada; detalhes aqui
│   ├── BACKLOG.md      # ideias e funcionalidades planejadas
│   ├── CHANGELOG.md    # o que já foi entregue (linha do tempo)
│   ├── PLANO.md        # backlog organizado em ondas de entrega
│   └── FRONTEND.md     # identidade visual e telas
├── infra/
│   └── docker-compose.yml  # backend + Postgres para desenvolvimento
├── scripts/
│   ├── start-app.bat   # duplo-clique: sobe backend+frontend na rede local
│   └── start-app.ps1
├── assets/
│   └── font/           # fonte da marca (Green Energy)
├── vercel.json         # deploy multi-serviço na Vercel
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

## 📜 Licença

Projeto pessoal. Monster® é marca registrada de seus respectivos donos; este é um
projeto não oficial, sem fins comerciais.
