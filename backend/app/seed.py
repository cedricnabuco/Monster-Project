"""Idempotent seed script inserting the Brazilian Monster catalog.

Run with: python -m app.seed
"""
from __future__ import annotations

from sqlalchemy import select

from app import models
from app.database import SessionLocal

# Sabores oficiais vendidos no Brasil (lata de 473 ml).
# Fontes: monsterenergy.com/pt-br e varejistas BR (São João, Super Muffato,
# Mercado Livre, Angeloni) — 2024-2026. Valores por lata de 473 ml, podem variar
# levemente por lote/região. Linha Ultra: zero açúcar, ~10 kcal, ~150 mg cafeína.
# Fotos: imagens curadas localmente, servidas pelo front em
#   /images/monsters/<slug>/can.webp (ver frontend/public/images/monsters/README.md).
#
# color: SEMPRE em HEX #RRGGBB (ou None). Resolve o item "color ambíguo" do
#   DevPlan.md — antes guardávamos nomes em português ("Preto/Prata") que não
#   são cores CSS válidas. O HEX escolhido por lata reflete o sabor/linha.
# background_image: caminho relativo à raiz do site para a arte de fundo
#   curada da lata (ex.: "/images/monsters/<slug>/bg.jpg"). Curado no lado do
#   desenvolvimento (sem upload no app). None quando a lata ainda não tem arte.
SEED_MONSTERS: list[dict] = [
    # ───────────────────────── Linha Original ─────────────────────────
    {
        "name": "Energy Original (Green)",
        "line": "Original",
        "color": "#39FF14",  # verde neon da marca
        "background_image": None,
        "flavor": "Mistura energética original",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 210,
        "sugar_g": 54,
        "country": "Brasil",
        "photo_url": "/images/monsters/energy-original-green/can.webp",
    },
    {
        "name": "Energy Absolutely Zero",
        "line": "Original",
        "color": "#7EC2D2",  # azul-claro gelo
        "background_image": None,
        "flavor": "Sabor original, zero açúcar",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/energy-absolutely-zero/can.webp",
    },
    {
        "name": "Energy Zero Sugar",
        "line": "Original",
        "color": "#39FF14",  # verde neon da marca
        "background_image": None,
        "flavor": "Sabor original, zero açúcar",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/energy-zero-sugar/can.webp",
    },
    # ──────────────── Linha Ultra (zero açúcar, ~10 kcal) ────────────────
    {
        "name": "Ultra Branco",
        "line": "Ultra",
        "color": "#E5E7EB",  # branco acinzentado
        "background_image": "/images/monsters/ultra-branco/bg.jpg",
        "flavor": "Cítrico leve",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/ultra-branco/can.webp",
    },
    {
        "name": "Ultra Watermelon",
        "line": "Ultra",
        "color": "#EE373E",  # vermelho melancia
        "background_image": None,
        "flavor": "Melancia",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/ultra-watermelon/can.webp",
    },
    {
        "name": "Ultra Violet",
        "line": "Ultra",
        "color": "#63408B",  # violeta escuro
        "background_image": None,
        "flavor": "Uva / frutas",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/ultra-violet/can.webp",
    },
    {
        "name": "Ultra Fiesta Mango",
        "line": "Ultra",
        "color": "#007C7A",  # teal/verde-azulado
        "background_image": None,
        "flavor": "Manga",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/ultra-fiesta-mango/can.webp",
    },
    {
        "name": "Ultra Peachy Keen",
        "line": "Ultra",
        "color": "#DD9080",  # pêssego (ajustado p/ a arte)
        "background_image": "/images/monsters/ultra-peachy-keen/bg.jpg",
        "flavor": "Pêssego",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/ultra-peachy-keen/can.webp",
    },
    {
        "name": "Ultra Strawberry Dreams",
        "line": "Ultra",
        "color": "#E2A5CA",  # rosa claro morango
        "background_image": None,
        "flavor": "Morango",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "/images/monsters/ultra-strawberry-dreams/can.webp",
    },
    # ─────────────────────── Linha Juice Monster ───────────────────────
    {
        "name": "Juice Mango Loco",
        "line": "Juice",
        "color": "#FDA619",  # laranja Mango Loco (ajustado p/ a arte)
        "background_image": "/images/monsters/mango-loco/bg.jpg",
        "flavor": "Manga com suco de fruta",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 250,
        "sugar_g": 64,
        "country": "Brasil",
        "photo_url": "/images/monsters/mango-loco/can.webp",
    },
    {
        "name": "Juice Pipeline Punch",
        "line": "Juice",
        "color": "#EA4D67",  # rosa-vermelho tropical
        "background_image": None,
        "flavor": "Maracujá, laranja e goiaba",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 210,
        "sugar_g": 43,
        "country": "Brasil",
        "photo_url": "/images/monsters/juice-pipeline-punch/can.webp",
    },
    {
        "name": "Juice Pacific Punch",
        "line": "Juice",
        "color": "#DCC9A4",  # bege areia
        "background_image": None,
        "flavor": "Mix de frutas tropicais",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 220,
        "sugar_g": 48,
        "country": "Brasil",
        "photo_url": "/images/monsters/juice-pacific-punch/can.webp",
    },
    {
        "name": "Juice Khaotic",
        "line": "Juice",
        "color": "#FFC20D",  # amarelo cítrico
        "background_image": None,
        "flavor": "Mix de sucos cítricos",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 190,
        "sugar_g": 44,
        "country": "Brasil",
        "photo_url": "/images/monsters/juice-khaotic/can.webp",
    },
    {
        "name": "Juice Rio Punch",
        "line": "Juice",
        "color": "#F5D80C",  # amarelo vibrante (carnaval tropical)
        "background_image": None,
        "flavor": "Mix de frutas tropicais com toque de especiarias",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 210,
        "sugar_g": 45,
        "country": "Brasil",
        "photo_url": "/images/monsters/juice-rio-punch/can.webp",
    },
    # ───────── Linha Dragon Iced Tea (chá, sem gás, baixa caloria) ─────────
    # Valores nutricionais aproximados: a Dragon Iced Tea varia bastante por
    # região; cafeína ~115 mg/lata (473 ml) nos registros brasileiros.
    {
        "name": "Dragon Iced Tea Limão",
        "line": "Dragon Iced Tea",
        "color": "#5BB935",  # verde limão
        "background_image": None,
        "flavor": "Chá gelado de limão (sem gás)",
        "caffeine_mg": 115,
        "volume_ml": 473,
        "calories": 35,
        "sugar_g": 6,
        "country": "Brasil",
        "photo_url": "/images/monsters/dragon-iced-tea-limao/can.webp",
    },
    {
        "name": "Dragon Iced Tea Pêssego",
        "line": "Dragon Iced Tea",
        "color": "#F4A97C",  # pêssego claro
        "background_image": None,
        "flavor": "Chá gelado de pêssego (sem gás)",
        "caffeine_mg": 115,
        "volume_ml": 473,
        "calories": 35,
        "sugar_g": 6,
        "country": "Brasil",
        "photo_url": "/images/monsters/dragon-iced-tea-pessego/can.webp",
    },
]


def seed() -> int:
    """Insert seed monsters that do not already exist. Returns count inserted."""
    inserted = 0
    with SessionLocal() as db:
        for data in SEED_MONSTERS:
            exists = db.scalar(
                select(models.Monster).where(models.Monster.name == data["name"])
            )
            if exists is None:
                db.add(models.Monster(**data))
                inserted += 1
        db.commit()
    return inserted


if __name__ == "__main__":
    count = seed()
    print(f"Seed complete: {count} monster(s) inserted.")
