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
# Fotos: URLs oficiais de web-assests.monsterenergy.com.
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
        "photo_url": "https://web-assests.monsterenergy.com/mnst/4e8fb79e-e45a-4a2b-b1ea-14ca29aa7f0f.webp",
    },
    {
        "name": "Energy Absolutely Zero",
        "line": "Original",
        "color": "#9CA3AF",  # prata/grafite
        "background_image": None,
        "flavor": "Sabor original, zero açúcar",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/0bcf4538-7fdd-49f3-b0fe-07a657b22b02.webp",
    },
    {
        "name": "Energy Zero Sugar",
        "line": "Original",
        "color": "#1F2937",  # quase preto
        "background_image": None,
        "flavor": "Sabor original, zero açúcar",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/08558266-2a35-42c7-b38d-cc64dee52bf8.webp",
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
        "photo_url": "https://web-assests.monsterenergy.com/mnst/2a0394e2-72f5-4a5f-a300-3430e92b2bcc.webp",
    },
    {
        "name": "Ultra Watermelon",
        "line": "Ultra",
        "color": "#FB4B6A",  # rosa-vermelho de melancia
        "background_image": None,
        "flavor": "Melancia",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/434d38f2-4c69-41cf-8332-5de290374fff.webp",
    },
    {
        "name": "Ultra Violet",
        "line": "Ultra",
        "color": "#8B5CF6",  # violeta
        "background_image": None,
        "flavor": "Uva / frutas",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/fd918562-3409-4351-999a-85edd27aed6e.webp",
    },
    {
        "name": "Ultra Fiesta Mango",
        "line": "Ultra",
        "color": "#FF8A1E",  # laranja manga
        "background_image": None,
        "flavor": "Manga",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/beb7aec9-78b1-4a0e-ab05-86c68fb0ed92.webp",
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
        "photo_url": "https://web-assests.monsterenergy.com/mnst/ece7b4eb-a303-4bcf-8e43-15c25537fd9a.webp",
    },
    {
        "name": "Ultra Strawberry Dreams",
        "line": "Ultra",
        "color": "#FF6FA3",  # rosa morango
        "background_image": None,
        "flavor": "Morango",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/ea1afa91-0177-4a22-a02d-7548b7ac5f9c.webp",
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
        "photo_url": "https://web-assests.monsterenergy.com/mnst/390eebc8-8ce7-4f6f-b749-fbe1654fa9c2.webp",
    },
    {
        "name": "Juice Pipeline Punch",
        "line": "Juice",
        "color": "#FF8A1E",  # laranja tropical
        "background_image": None,
        "flavor": "Maracujá, laranja e goiaba",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 210,
        "sugar_g": 43,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/3f67ce71-791c-44dc-b157-f95b43d6a424.webp",
    },
    {
        "name": "Juice Pacific Punch",
        "line": "Juice",
        "color": "#2563EB",  # azul pacífico
        "background_image": None,
        "flavor": "Mix de frutas tropicais",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 220,
        "sugar_g": 48,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/030490c8-7885-443e-9336-6fd80c31535a.webp",
    },
    {
        "name": "Juice Khaotic",
        "line": "Juice",
        "color": "#FF8A1E",  # laranja cítrico
        "background_image": None,
        "flavor": "Mix de sucos cítricos",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 190,
        "sugar_g": 44,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/5a2afbe9-3ac3-4b77-ae10-7afd516f2dc4.webp",
    },
    # ───────── Linha Dragon Iced Tea (chá, sem gás, baixa caloria) ─────────
    # Valores nutricionais aproximados: a Dragon Iced Tea varia bastante por
    # região; cafeína ~115 mg/lata (473 ml) nos registros brasileiros.
    {
        "name": "Dragon Iced Tea Limão",
        "line": "Dragon Iced Tea",
        "color": "#E7C100",  # amarelo dourado (limão)
        "background_image": None,
        "flavor": "Chá gelado de limão (sem gás)",
        "caffeine_mg": 115,
        "volume_ml": 473,
        "calories": 35,
        "sugar_g": 6,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/2b5bfc18-fb32-4f23-80ac-7f3b58ac16ef.webp",
    },
    {
        "name": "Dragon Iced Tea Pêssego",
        "line": "Dragon Iced Tea",
        "color": "#D99A2B",  # âmbar
        "background_image": None,
        "flavor": "Chá gelado de pêssego (sem gás)",
        "caffeine_mg": 115,
        "volume_ml": 473,
        "calories": 35,
        "sugar_g": 6,
        "country": "Brasil",
        "photo_url": "https://web-assests.monsterenergy.com/mnst/00502e05-a89a-4da2-94b4-676ae408af5a.webp",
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
