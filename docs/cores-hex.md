# Códigos HEX usados no app

Lista completa dos códigos de cor HEX usados no Monster Project, agrupados por
origem. As "fontes de verdade" são: o tema do frontend
(`frontend/tailwind.config.js`), os hex escritos direto nos componentes React,
o `theme-color` do `frontend/index.html` e a cor de cada lata no seed do backend
(`backend/app/seed.py`).

> O CSS compilado em `frontend/dist/` é gerado a partir do Tailwind e não é
> fonte de verdade — não está listado aqui.

---

## 1. Tema do frontend — `frontend/tailwind.config.js`

Paleta base do app (classes `monster-*` do Tailwind).

| Token              | HEX       | Uso                         |
| ------------------ | --------- | --------------------------- |
| `monster.accent`      | `#39FF14` | Verde neon da marca (acento) |
| `monster.accent-dark` | `#2BBF0F` | Verde acento escuro          |
| `monster.accent-soft` | `#7BFF5C` | Verde acento suave           |
| `monster.bg`          | `#050505` | Fundo quase preto            |
| `monster.surface`     | `#0E0E0E` | Superfície                   |
| `monster.surface-2`   | `#171717` | Superfície 2                 |
| `monster.border`      | `#262626` | Bordas                       |
| `monster.muted`       | `#8A8A8A` | Texto/elementos esmaecidos   |
| `monster.text`        | `#E8E8E8` | Texto principal              |

Sombras neon usam RGBA do mesmo verde: `rgba(57, 255, 20, 0.35)` e
`rgba(57, 255, 20, 0.5)` (equivale a `#39FF14` com transparência).

## 2. HEX escritos direto nos componentes React

| HEX       | Arquivo                                | Uso                                                        |
| --------- | -------------------------------------- | ---------------------------------------------------------- |
| `#39FF14` | `src/pages/RankingPage.tsx`            | `BRAND_ACCENT` — acento de fallback quando a lata não tem cor |
| `#171717` | `src/pages/RankingPage.tsx`            | Fallback do swatch da lata (`m.color || '#171717'`)         |
| `#171717` | `src/pages/MonsterDetailPage.tsx`      | Fallback do swatch da lata (`monster.color || '#171717'`)   |
| `#39FF14` | `src/pages/StatsPage.tsx`              | `ACCENT` dos gráficos                                       |
| `#262626` | `src/pages/StatsPage.tsx`              | `GRID` dos gráficos                                         |
| `#8A8A8A` | `src/pages/StatsPage.tsx`              | Eixo dos gráficos (`chartAxis.stroke`)                      |
| `#0E0E0E` | `src/pages/StatsPage.tsx`              | Fundo do tooltip                                            |
| `#E8E8E8` | `src/pages/StatsPage.tsx`              | Texto do tooltip                                            |

## 3. `frontend/index.html`

| HEX       | Uso                              |
| --------- | -------------------------------- |
| `#000000` | `<meta name="theme-color">` (barra do navegador) |

## 4. Cores das latas — `backend/app/seed.py`

Campo `color` de cada lata (sempre `#RRGGBB`). É a cor de destaque usada no
pódio do Ranking e no swatch do catálogo.

| Lata                       | Linha           | HEX       | Descrição                     |
| -------------------------- | --------------- | --------- | ----------------------------- |
| Energy Original (Green)    | Original        | `#39FF14` | Verde neon da marca           |
| Energy Absolutely Zero     | Original        | `#7EC2D2` | Azul-claro gelo               |
| Energy Zero Sugar          | Original        | `#39FF14` | Verde neon da marca           |
| Ultra Branco               | Ultra           | `#E5E7EB` | Branco acinzentado            |
| Ultra Watermelon           | Ultra           | `#EE373E` | Vermelho melancia             |
| Ultra Violet               | Ultra           | `#63408B` | Violeta escuro                |
| Ultra Fiesta Mango         | Ultra           | `#007C7A` | Teal/verde-azulado            |
| Ultra Peachy Keen          | Ultra           | `#DD9080` | Pêssego (ajustado p/ a arte)  |
| Ultra Strawberry Dreams    | Ultra           | `#E2A5CA` | Rosa claro morango            |
| Juice Mango Loco           | Juice           | `#FDA619` | Laranja Mango Loco            |
| Juice Pipeline Punch       | Juice           | `#EA4D67` | Rosa-vermelho tropical        |
| Juice Pacific Punch        | Juice           | `#DCC9A4` | Bege areia                    |
| Juice Khaotic              | Juice           | `#FFC20D` | Amarelo cítrico               |
| Juice Rio Punch            | Juice           | `#F5D80C` | Amarelo vibrante (carnaval)   |
| Dragon Iced Tea Limão      | Dragon Iced Tea | `#5BB935` | Verde limão                   |
| Dragon Iced Tea Pêssego    | Dragon Iced Tea | `#F4A97C` | Pêssego claro                 |

> `#39FF14` (verde neon da marca) agora é usado por duas latas: Energy Original
> (Green) e Energy Zero Sugar.

---

## Todos os HEX distintos (consolidado)

`#000000`, `#007C7A`, `#050505`, `#0E0E0E`, `#171717`, `#262626`, `#2BBF0F`,
`#39FF14`, `#5BB935`, `#63408B`, `#7BFF5C`, `#7EC2D2`, `#8A8A8A`, `#DCC9A4`,
`#DD9080`, `#E2A5CA`, `#E5E7EB`, `#E8E8E8`, `#EA4D67`, `#EE373E`, `#F4A97C`,
`#F5D80C`, `#FDA619`, `#FFC20D`
