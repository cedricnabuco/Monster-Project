# Artes de fundo por lata (`monsters/<slug>/bg.jpg`)

Cada lata pode ter uma arte de fundo própria usada no pódio do Ranking
(top 1/2/3). As imagens são curadas **no lado do desenvolvimento** — não há
upload pelo app.

## Convenção de pastas

Cada lata recebe uma pasta:

```
frontend/public/images/monsters/<slug>/bg.jpg
```

- O arquivo da arte deve se chamar `bg.jpg`.
- `<slug>` é derivado do nome da lata:
  1. tudo em minúsculas;
  2. remove a palavra inicial `monster`;
  3. remove acentos (`Pêssego` → `pessego`);
  4. troca qualquer sequência de caracteres não alfanuméricos por um único `-`;
  5. remove `-` no início/fim.

Exemplos:

| Nome da lata            | `<slug>`                 |
| ----------------------- | ------------------------ |
| `Monster Mango Loco`    | `mango-loco`             |
| `Juice Mango Loco`      | `mango-loco` (ver nota)  |
| `Ultra Fiesta Mango`    | `ultra-fiesta-mango`     |
| `Dragon Iced Tea Pêssego` | `dragon-iced-tea-pessego` |

> **Nota sobre o Mango Loco:** a lata top-1 no catálogo é `Juice Mango Loco`,
> mas a arte curada vive em `monsters/mango-loco/` (combinando com o asset
> original `fundoMangoLoco.jpg`). O caminho é fixado explicitamente no seed.

## Como adicionar a arte de uma nova lata

1. Coloque a imagem em `frontend/public/images/monsters/<slug>/bg.jpg`.
2. No seed (`backend/app/seed.py`), defina na lata:
   - `background_image="/images/monsters/<slug>/bg.jpg"`;
   - `color="#RRGGBB"` (sempre HEX de 6 dígitos — ver DevPlan "color ambíguo").
3. Rode a migração/reseed para refletir no banco.

Latas sem arte curada deixam `background_image=None`; o pódio então usa o
visual neutro da marca (verde neon) como fallback.
