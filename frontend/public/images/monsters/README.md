# Imagens por lata (`monsters/<slug>/`)

Cada lata tem sua pasta própria com duas artes curadas **no lado do
desenvolvimento** (não há upload pelo app):

- `can.webp` — a foto da lata (campo `photo_url` do seed), usada no catálogo,
  no detalhe e na lista do Ranking.
- `bg.jpg` — a arte de fundo (campo `background_image` do seed), usada só no
  pódio do Ranking (top 1/2/3). Opcional: nem toda lata tem.

## Convenção de pastas

Cada lata recebe uma pasta:

```
frontend/public/images/monsters/<slug>/can.webp   (foto da lata)
frontend/public/images/monsters/<slug>/bg.jpg     (fundo do pódio, opcional)
```

- A foto da lata deve se chamar `can.webp`; a arte de fundo, `bg.jpg`.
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

## Como adicionar as imagens de uma nova lata

1. Coloque a foto em `frontend/public/images/monsters/<slug>/can.webp` e, se
   houver, a arte de fundo em `frontend/public/images/monsters/<slug>/bg.jpg`.
2. No seed (`backend/app/seed.py`), defina na lata:
   - `photo_url="/images/monsters/<slug>/can.webp"`;
   - `background_image="/images/monsters/<slug>/bg.jpg"` (ou `None` se não houver);
   - `color="#RRGGBB"` (sempre HEX de 6 dígitos — ver Backlog "color ambíguo").
3. Rode a migração/reseed para refletir no banco. O seed **não** atualiza latas
   que já existem (checa por `name`), então para uma lata já no banco é preciso
   um `UPDATE` direto (faça backup do `monster.db` antes).

Latas sem foto curada deixam `photo_url=None` e caem no logo de fallback
(`/images/logoVerde-Bpreta.jpg`). Latas sem arte de fundo deixam
`background_image=None`; o pódio então usa o visual neutro da marca (verde
neon) como fallback.
