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
#
# Lote internacional (country != "Brasil"): sabores vendidos fora do Brasil
# (USA / Europa / Austrália), adicionados para enriquecer o catálogo (Task 7 da
# Onda 2). A nutrição deste lote é APROXIMADA e varia por região/lote — fontes:
# sites regionais Monster Energy (monsterenergy.com/*), Caffeine Informer e
# Barista Life. O volume também muda por mercado (US 16 fl oz ≈ 473 ml; Europa
# 500 ml; Mega 24 fl oz ≈ 710 ml). As fotos/artes deste lote ainda serão
# curadas depois (background_image = None por enquanto); os photo_url apontam
# para /images/monsters/<slug>/can.webp no mesmo padrão das latas BR.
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
    # ════════════════════════════════════════════════════════════════════
    # Lote internacional (Task 7, Onda 2) — sabores vendidos fora do Brasil.
    # Nutrição APROXIMADA, varia por região/lote (fontes: sites regionais
    # Monster Energy, Caffeine Informer, Barista Life). Fotos serão curadas
    # depois: background_image = None por enquanto.
    # ════════════════════════════════════════════════════════════════════
    # ──────── Linha Ultra internacional (zero açúcar, ~10 kcal) ────────
    {
        "name": "Ultra Paradise",
        "line": "Ultra",
        "color": "#8BC34A",  # verde kiwi/maçã-verde
        "background_image": None,
        "flavor": "Kiwi e maçã-verde com toque de pepino e limão",
        "caffeine_mg": 150,
        "volume_ml": 500,
        "calories": 10,
        "sugar_g": 0,
        "country": "Europa",
        "photo_url": "/images/monsters/ultra-paradise/can.webp",
    },
    {
        "name": "Ultra Sunrise",
        "line": "Ultra",
        "color": "#F9A825",  # laranja cítrico
        "background_image": None,
        "flavor": "Laranja cítrica",
        "caffeine_mg": 155,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "USA",
        "photo_url": "/images/monsters/ultra-sunrise/can.webp",
    },
    {
        "name": "Ultra Rosá",
        "line": "Ultra",
        "color": "#E57399",  # rosé/floral
        "background_image": None,
        "flavor": "Frutas vermelhas com nota floral",
        "caffeine_mg": 150,
        "volume_ml": 500,
        "calories": 10,
        "sugar_g": 0,
        "country": "Europa",
        "photo_url": "/images/monsters/ultra-rosa/can.webp",
    },
    {
        "name": "Ultra Gold",
        "line": "Ultra",
        "color": "#E6B800",  # dourado abacaxi
        "background_image": None,
        "flavor": "Abacaxi dourado (Golden Pineapple)",
        "caffeine_mg": 150,
        "volume_ml": 500,
        "calories": 10,
        "sugar_g": 0,
        "country": "Malta",
        "photo_url": "/images/monsters/ultra-gold/can.webp",
    },
    {
        "name": "Ultra Blue",
        "line": "Ultra",
        "color": "#2196F3",  # azul berry
        "background_image": None,
        "flavor": "Frutas azuis / berry",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "USA",
        "photo_url": "/images/monsters/ultra-blue/can.webp",
    },
    # ───────── Linha Juiced internacional (com suco, carbonatada) ─────────
    {
        "name": "Juiced Aussie Style Lemonade",
        "line": "Juice",
        "color": "#CDDC39",  # amarelo-limão limonada
        "background_image": None,
        # Nutrição aproximada: limonada carbonatada; açúcar ~ médio da linha.
        "flavor": "Limonada carbonatada estilo australiano",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 190,
        "sugar_g": 48,
        "country": "Austrália",
        "photo_url": "/images/monsters/juiced-aussie-lemonade/can.webp",
    },
    # ───────── Linha Rehab (chá + limonada, sem gás, baixa caloria) ─────────
    {
        "name": "Rehab Tea + Lemonade",
        "line": "Rehab",
        "color": "#F6C453",  # amarelo chá/limonada
        "background_image": None,
        # Nutrição aproximada: chá/limonada não carbonatado, baixa caloria.
        "flavor": "Chá com limonada (sem gás)",
        "caffeine_mg": 155,
        "volume_ml": 458,
        "calories": 25,
        "sugar_g": 5,
        "country": "USA",
        "photo_url": "/images/monsters/rehab-tea-lemonade/can.webp",
    },
    # ───────────── Linha Java Monster (café + energia) ─────────────
    {
        "name": "Java Monster Mean Bean",
        "line": "Java",
        "color": "#6F4E37",  # marrom café
        "background_image": None,
        # Nutrição aproximada: linha café, calorias/açúcar mais altos.
        "flavor": "Café com leite e baunilha",
        "caffeine_mg": 200,
        "volume_ml": 443,
        "calories": 200,
        "sugar_g": 25,
        "country": "USA",
        "photo_url": "/images/monsters/java-mean-bean/can.webp",
    },
    # ───────────── Linha Original internacional (Mega, 24 fl oz) ─────────────
    {
        "name": "Mega Monster",
        "line": "Original",
        "color": "#39FF14",  # verde neon da marca (base do green original)
        "background_image": None,
        # Nutrição aproximada: Mega 24 fl oz (~710 ml); calorias/açúcar
        # escalonados a partir do green original.
        "flavor": "Mistura energética original (lata gigante)",
        "caffeine_mg": 240,
        "volume_ml": 710,
        "calories": 290,
        "sugar_g": 77,
        "country": "USA",
        "photo_url": "/images/monsters/mega-monster/can.webp",
    },
    # ───────────── Extras internacionais conhecidos ─────────────
    {
        "name": "Ultra Peachy Keen (US)",
        "line": "Ultra",
        "color": "#F2A65A",  # pêssego (variante US)
        "background_image": None,
        "flavor": "Pêssego (edição internacional)",
        "caffeine_mg": 150,
        "volume_ml": 473,
        "calories": 10,
        "sugar_g": 0,
        "country": "USA",
        "photo_url": "/images/monsters/ultra-peachy-keen-us/can.webp",
    },
    {
        "name": "Energy Lo-Carb",
        "line": "Original",
        "color": "#1E88E5",  # azul Lo-Carb
        "background_image": None,
        # Nutrição aproximada: versão baixa em carboidratos do original.
        "flavor": "Sabor original, baixo em carboidratos",
        "caffeine_mg": 140,
        "volume_ml": 473,
        "calories": 20,
        "sugar_g": 3,
        "country": "USA",
        "photo_url": "/images/monsters/energy-lo-carb/can.webp",
    },
    {
        "name": "Juice Monarch",
        "line": "Juice",
        "color": "#F48FB1",  # rosa pêssego/flor de laranjeira
        "background_image": None,
        # Nutrição aproximada: linha Juice internacional.
        "flavor": "Pêssego com flor de laranjeira",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 200,
        "sugar_g": 46,
        "country": "USA",
        "photo_url": "/images/monsters/juice-monarch/can.webp",
    },
    # ──────── Lote internacional 2 (Task 7) — fotos curadas localmente ────────
    # Sabores adicionados a partir das artes fornecidas pelo usuário. Nutrição
    # APROXIMADA (fontes: sites regionais Monster Energy, Caffeine Informer),
    # varia por região/lote. Latas de 473-500 ml.
    # ─────────── Linha Rehab internacional (chá, sem gás) ───────────
    {
        "name": "Rehab Tea + Peach",
        "line": "Rehab",
        "color": "#F0A552",  # laranja pêssego
        "background_image": None,
        "flavor": "Chá com pêssego (sem gás)",
        "caffeine_mg": 160,
        "volume_ml": 458,
        "calories": 25,
        "sugar_g": 5,
        "country": "USA",
        "photo_url": "/images/monsters/rehab-tea-peach/can.webp",
    },
    {
        "name": "Rehab Tea + Wild Berry",
        "line": "Rehab",
        "color": "#B5356E",  # magenta frutas vermelhas
        "background_image": None,
        "flavor": "Chá com frutas vermelhas (sem gás)",
        "caffeine_mg": 160,
        "volume_ml": 458,
        "calories": 25,
        "sugar_g": 5,
        "country": "USA",
        "photo_url": "/images/monsters/rehab-tea-wild-berry/can.webp",
    },
    # ─────────── Linha Juiced internacional (com suco) ───────────
    {
        "name": "Juiced Viking Berry",
        "line": "Juice",
        "color": "#E05A8C",  # rosa berry
        "background_image": None,
        # Nutrição aproximada: linha Juiced (com suco), carbonatada.
        "flavor": "Mix de frutas vermelhas nórdicas",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 210,
        "sugar_g": 46,
        "country": "USA",
        "photo_url": "/images/monsters/juice-viking-berry/can.webp",
    },
    {
        "name": "Juiced Bad Apple",
        "line": "Juice",
        "color": "#C0392B",  # vermelho maçã
        "background_image": None,
        "flavor": "Maçã vermelha com suco de fruta",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 210,
        "sugar_g": 45,
        "country": "USA",
        "photo_url": "/images/monsters/juice-bad-apple/can.webp",
    },
    {
        "name": "Juiced Ripper",
        "line": "Juice",
        "color": "#F4C430",  # amarelo cítrico tropical
        "background_image": None,
        "flavor": "Mix de frutas tropicais cítricas",
        "caffeine_mg": 160,
        "volume_ml": 500,
        "calories": 230,
        "sugar_g": 55,
        "country": "Europa",
        "photo_url": "/images/monsters/juice-ripper/can.webp",
    },
    # ─────────── Linha Ultra / Reserve internacional ───────────
    {
        "name": "Ultra Fantasy Ruby Red",
        "line": "Ultra",
        "color": "#D81B60",  # vermelho rubi
        "background_image": None,
        "flavor": "Cítrico com frutas vermelhas, zero açúcar",
        "caffeine_mg": 150,
        "volume_ml": 500,
        "calories": 10,
        "sugar_g": 0,
        "country": "Europa",
        "photo_url": "/images/monsters/ultra-fantasy-ruby-red/can.webp",
    },
    {
        "name": "Reserve White Pineapple",
        "line": "Reserve",
        "color": "#E8D44D",  # amarelo abacaxi claro
        "background_image": None,
        # Nutrição aproximada: linha Reserve (com açúcar), ~160 mg cafeína.
        "flavor": "Abacaxi branco",
        "caffeine_mg": 160,
        "volume_ml": 473,
        "calories": 200,
        "sugar_g": 47,
        "country": "USA",
        "photo_url": "/images/monsters/reserve-white-pineapple/can.webp",
    },
    # ─────────── Edição de piloto (Lando Norris, zero açúcar) ───────────
    {
        "name": "Lando Norris Zero Sugar",
        "line": "Original",
        "color": "#E8A317",  # dourado/âmbar da arte
        "background_image": None,
        # Edição especial do piloto de F1; zero açúcar, ~10 kcal.
        "flavor": "Energético cítrico, zero açúcar (edição Lando Norris)",
        "caffeine_mg": 150,
        "volume_ml": 500,
        "calories": 10,
        "sugar_g": 0,
        "country": "Europa",
        "photo_url": "/images/monsters/lando-norris/can.webp",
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
