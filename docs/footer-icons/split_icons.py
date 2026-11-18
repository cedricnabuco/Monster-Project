"""Recorta a imagem 'Ícones Neon Monster em Linha.png' em 4 ícones individuais.

A imagem de origem tem fundo transparente e 4 ícones em linha. Este script
detecta cada ícone pelo canal alpha, recorta pela bounding box real, centraliza
num canvas quadrado transparente com margem e salva em nav-icons.
"""
from pathlib import Path

from PIL import Image

SRC = Path(__file__).parent / "Ícones Neon Monster em Linha.png"
OUT_DIR = Path(__file__).parents[2] / "frontend" / "src" / "assets" / "nav-icons"

# Ordem dos ícones na imagem (esquerda -> direita) e nome de destino.
NAMES = ["catalogo", "ranking", "diario", "stats"]

ALPHA_THR = 20
COL_THR = 2
MARGIN_FRAC = 0.06  # margem ao redor do ícone no canvas quadrado


def find_runs(image: Image.Image) -> list[tuple[int, int]]:
    w, h = image.size
    alpha = image.split()[3].load()
    dens = [sum(1 for y in range(h) if alpha[x, y] > ALPHA_THR) for x in range(w)]
    runs: list[tuple[int, int]] = []
    start = None
    for x in range(w):
        if dens[x] > COL_THR and start is None:
            start = x
        elif dens[x] <= COL_THR and start is not None:
            runs.append((start, x - 1))
            start = None
    if start is not None:
        runs.append((start, w - 1))
    return runs


def square_canvas(icon: Image.Image) -> Image.Image:
    # recorta pela bounding box real (remove linhas/colunas totalmente vazias)
    bbox = icon.getbbox()
    if bbox:
        icon = icon.crop(bbox)
    w, h = icon.size
    side = max(w, h)
    canvas_side = int(side * (1 + 2 * MARGIN_FRAC))
    canvas = Image.new("RGBA", (canvas_side, canvas_side), (0, 0, 0, 0))
    canvas.paste(icon, ((canvas_side - w) // 2, (canvas_side - h) // 2), icon)
    return canvas


def main() -> None:
    im = Image.open(SRC).convert("RGBA")
    runs = find_runs(im)
    if len(runs) != len(NAMES):
        raise SystemExit(f"Esperava {len(NAMES)} ícones, encontrei {len(runs)}: {runs}")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for (x0, x1), name in zip(runs, NAMES):
        icon = im.crop((x0, 0, x1 + 1, im.height))
        out = square_canvas(icon)
        dest = OUT_DIR / f"{name}.png"
        out.save(dest)
        print(f"{name}.png -> {out.size}  (de x {x0}-{x1})")


if __name__ == "__main__":
    main()
