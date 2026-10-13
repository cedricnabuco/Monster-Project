"""Generate PWA app icons from the Monster Cookie logo.

Pads the source logo to a square on a black background (matching the PWA
background_color) and exports the 192x192 and 512x512 PNGs the manifest uses.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "docs" / "misc" / "LogoV2.jpg"
PUBLIC = ROOT / "frontend" / "public"
BG = (0, 0, 0)  # matches manifest background_color #000000
SIZES = (192, 512)
# Browser-tab favicon sizes bundled into a single multi-resolution .ico
FAVICON_SIZES = (16, 32, 48, 64)

# Square crop focused on the dog (ignores the dark background and the
# "MONSTER COOKIE" text below). Values are fractions of the source image
# (0..1): CENTER_X/Y is the crop center, CROP_FRACTION the side length as a
# fraction of the image height. Tweak these to zoom in/out or re-center.
CENTER_X = 0.50
CENTER_Y = 0.50
CROP_FRACTION = 0.98


def crop_to_dog(img: Image.Image) -> Image.Image:
    w, h = img.size
    side = int(h * CROP_FRACTION)
    cx, cy = int(w * CENTER_X), int(h * CENTER_Y)
    left = max(0, min(cx - side // 2, w - side))
    top = max(0, min(cy - side // 2, h - side))
    return img.crop((left, top, left + side, top + side))


def make_square(img: Image.Image) -> Image.Image:
    side = max(img.size)
    canvas = Image.new("RGB", (side, side), BG)
    offset = ((side - img.width) // 2, (side - img.height) // 2)
    canvas.paste(img, offset)
    return canvas


def main() -> None:
    img = Image.open(SRC).convert("RGB")
    square = make_square(crop_to_dog(img))
    for size in SIZES:
        out = square.resize((size, size), Image.LANCZOS)
        out.save(PUBLIC / f"pwa-{size}x{size}.png", "PNG")
        print(f"wrote {PUBLIC / f'pwa-{size}x{size}.png'} ({size}x{size})")

    # Browser-tab favicon: a 32x32 PNG plus a multi-resolution .ico.
    tab_png = square.resize((32, 32), Image.LANCZOS)
    tab_png.save(PUBLIC / "favicon-32x32.png", "PNG")
    print(f"wrote {PUBLIC / 'favicon-32x32.png'} (32x32)")

    square.resize((max(FAVICON_SIZES), max(FAVICON_SIZES)), Image.LANCZOS).save(
        PUBLIC / "favicon.ico",
        sizes=[(s, s) for s in FAVICON_SIZES],
    )
    print(f"wrote {PUBLIC / 'favicon.ico'} ({', '.join(str(s) for s in FAVICON_SIZES)})")


if __name__ == "__main__":
    main()
