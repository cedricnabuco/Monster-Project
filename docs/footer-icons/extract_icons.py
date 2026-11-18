"""Split the footer-icon sheets into individual transparent PNGs.

Each source JPG is a white page containing several rounded-square icon tiles.
For every tile we:
  1. locate it by scanning for non-white regions and crop it,
  2. remove the background (white page + the dark rounded tile) with rembg,
     which segments the foreground subject regardless of its colour,
  3. tight-crop to the artwork and emit a large square transparent PNG.
"""
import os
import io
from PIL import Image
from rembg import remove, new_session

SRC_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(
    os.path.join(SRC_DIR, "..", "..", "frontend", "src", "assets", "nav-icons")
)

SHEETS = {
    "Catalogo-Ranking-Diário-Stats.jpg": ["catalogo", "ranking", "diario", "stats"],
    "FogoStreak-RankingInternacional.jpg": ["fogo-streak", "ranking-internacional"],
}

WHITE_THRESHOLD = 238
OUT_SIZE = 512
SESSION = new_session("isnet-general-use")
# Icons whose leftover flat-black halo should be flood-cleared after rembg.
# (catalogo had a side halo; the glow-on-black ones are handled separately.)
STRIP_BLACK = {"catalogo"}


def is_white(px):
    return px[0] >= WHITE_THRESHOLD and px[1] >= WHITE_THRESHOLD and px[2] >= WHITE_THRESHOLD


def column_has_content(img, x, h, step=4):
    px = img.load()
    for y in range(0, h, step):
        if not is_white(px[x, y]):
            return True
    return False


def row_has_content(img, y, x0, x1, step=4):
    px = img.load()
    for x in range(x0, x1, step):
        if not is_white(px[x, y]):
            return True
    return False


def find_column_spans(img):
    w, h = img.size
    spans, in_span, start, gap = [], False, 0, 0
    GAP_TOL = 30
    for x in range(w):
        if column_has_content(img, x, h):
            if not in_span:
                in_span, start = True, x
            gap = 0
        elif in_span:
            gap += 1
            if gap > GAP_TOL:
                spans.append((start, x - gap))
                in_span = False
    if in_span:
        spans.append((start, w - 1))
    return [(a, b) for a, b in spans if (b - a) > w * 0.05]


def find_row_span(img, x0, x1):
    _, h = img.size
    top = bottom = None
    for y in range(h):
        if row_has_content(img, y, x0, x1):
            if top is None:
                top = y
            bottom = y
    return top, bottom


def tight_crop(img):
    bbox = img.getbbox()
    return img.crop(bbox) if bbox else img


def strip_border_black(img, v_max=55, spread_max=28):
    """After rembg, flood-fill-clear any residual flat near-black pixels that
    are still connected to the image border (haloes / leftover tile). The
    bright/green/silver artwork (and already-transparent pixels) stop the fill,
    so this only removes the dark tile remnants rembg left behind."""
    from collections import deque

    img = img.convert("RGBA")
    w, h = img.size
    px = img.load()
    visited = bytearray(w * h)
    dq = deque()

    def is_residual(p):
        if p[3] == 0:
            return True  # already transparent: pass through
        r, g, b = p[0], p[1], p[2]
        v = max(r, g, b)
        spread = v - min(r, g, b)
        return v <= v_max and spread <= spread_max

    def consider(x, y):
        if 0 <= x < w and 0 <= y < h and not visited[y * w + x]:
            visited[y * w + x] = 1
            p = px[x, y]
            if is_residual(p):
                if p[3] != 0:
                    px[x, y] = (p[0], p[1], p[2], 0)
                dq.append((x, y))

    for x in range(w):
        consider(x, 0)
        consider(x, h - 1)
    for y in range(h):
        consider(0, y)
        consider(w - 1, y)
    while dq:
        x, y = dq.popleft()
        consider(x + 1, y)
        consider(x - 1, y)
        consider(x, y + 1)
        consider(x, y - 1)
    return img


def process():
    os.makedirs(OUT_DIR, exist_ok=True)
    for sheet, names in SHEETS.items():
        img = Image.open(os.path.join(SRC_DIR, sheet)).convert("RGB")
        spans = find_column_spans(img)
        print(f"{sheet}: {len(spans)} tiles (expected {len(names)})")
        for (x0, x1), name in zip(spans, names):
            if name is None:
                continue
            top, bottom = find_row_span(img, x0, x1)
            pad = 12
            crop = img.crop(
                (
                    max(0, x0 - pad),
                    max(0, top - pad),
                    min(img.size[0], x1 + pad),
                    min(img.size[1], bottom + pad),
                )
            )
            cut = remove(
                crop,
                session=SESSION,
                alpha_matting=True,
                alpha_matting_foreground_threshold=240,
                alpha_matting_background_threshold=15,
                alpha_matting_erode_size=8,
                post_process_mask=True,
            ).convert("RGBA")
            if name in STRIP_BLACK:
                cut = strip_border_black(cut)
            art = tight_crop(cut)
            w, h = art.size
            side = int(max(w, h) * 1.04)
            canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
            canvas.paste(art, ((side - w) // 2, (side - h) // 2), art)
            canvas = canvas.resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS)
            canvas.save(os.path.join(OUT_DIR, f"{name}.png"))
            print(f"  {name}: art {w}x{h} -> {OUT_SIZE}px")


if __name__ == "__main__":
    process()
