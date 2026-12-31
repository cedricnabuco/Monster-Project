# Frontend — Monster Project 🖤⚡

> Visão geral da identidade visual e das telas do app. Documento curto e
> propositalmente leve: serve para passar a ideia geral do projeto e ser fácil
> de ajustar.
>
> Irmãos: [README](../README.md) · [CHANGELOG](./CHANGELOG.md) ·
> [BACKLOG](./BACKLOG.md) · [PLANO](./PLANO.md).

---

## O que é

PWA pessoal, de um único usuário, para catalogar, avaliar e registrar o consumo
de bebidas Monster Energy. **Mobile-first**: o conteúdo vive num container
central estreito, então sempre parece um app de celular, mesmo no desktop.

**Stack:** React + TypeScript + Vite, Tailwind, Recharts, React Router. Tudo em
português.

---

## Identidade visual

- **Estética:** "neon energético sobre preto". Tema **escuro fixo**.
- **Cor da marca:** verde neon (`#39FF14`) sobre fundos quase pretos; cinzas para
  texto secundário e bordas.
- **Cor por lata:** cada Monster tem uma cor própria (hex) usada como accent nos
  lugares em que ela aparece (nome, estrelas, bolinhas, pódio).
- **Tipografia:** Inter no corpo; fonte display **"Green Energy"** (estilo logo
  Monster, caixa alta) em títulos e nomes de destaque.
- **Assinatura:** glow neon em estrelas e títulos, cantos arredondados, cards com
  sombra neon no hover.

---

## Navegação

Header fixo no topo (título + indicador de streak quando ativo) e navbar inferior
fixa com **4 abas** (ícones): **Catálogo**, **Ranking**, **Diário**, **Stats**.

Antes das abas, um **cadeado de senha** (`PasswordGate`) cobre o app até destravar
com a senha (`VITE_APP_PASSWORD`); com "lembrar por 30 dias" ele não pede de novo
no dispositivo, e um botão **Sair** volta a bloquear. É só um cadeado de UI (uso
pessoal), não proteção de dados.

---

## Telas

**Catálogo** (inicial) — grade de todas as latas. Busca, painel de filtros,
ordenação/agrupamento e toggle nacional/internacional. Marca quais já foram
experimentadas.

**Detalhe da lata** — ficha nutricional, edição dos dados da lata e avaliação
pessoal (estrelas 1–7, "já experimentei" e nota pessoal).

**Ranking** — pódio (top 3, data-driven com cor e arte de fundo por lata) + lista
do resto. Alterna entre nota e consumo, e entre nacional e internacional.

**Diário** — registro cronológico de consumos agrupado por dia. Modal para
registrar (atalhos de 1 toque para as mais consumidas + formulário completo) e
ações por registro (repetir, editar, apagar).

**Stats** — painel analítico por período: cards-resumo, destaques, gráficos
(Recharts), mapa de calor de consumo e metas/conquistas (gamificação).

---

## Dados que a UI reflete

- **Monster:** a lata/produto (nome, linha, cor, sabor, cafeína, volume, etc.).
- **Review:** experimentado, nota em estrelas 1–7 e nota pessoal.
- **ConsumptionLog:** cada consumo registrado (lata, data/hora, situação,
  volume).

Ranking, streaks, estatísticas e conquistas são derivados desses dados.
