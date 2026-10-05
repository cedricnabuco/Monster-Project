"""FastAPI application entrypoint for the Monster Project."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app import crud, gdrive
from app.config import settings
from app.routers import backup, export, logs, monsters, reviews, stats


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    """Start the in-process backup scheduler when Drive is configured."""
    task: asyncio.Task | None = None
    if settings.gdrive_enabled and settings.BACKUP_INTERVAL_HOURS > 0:
        task = asyncio.create_task(_backup_loop())
    try:
        yield
    finally:
        if task is not None:
            task.cancel()


app = FastAPI(title="Monster Project API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# When object storage (S3/R2) is NOT configured, uploaded photos are saved on
# local disk and served from /media. In production (S3 enabled) images are read
# straight from the bucket's public URL, so this mount is unnecessary.
if not settings.s3_enabled:
    media_dir = Path(settings.STORAGE_LOCAL_DIR)
    media_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media", StaticFiles(directory=str(media_dir)), name="media")

# Routers are mounted at the ROOT prefix (no "/api"). Each router declares its
# own prefix (/monsters, /logs, /stats, /export). Recorded for FEAT-002.
app.include_router(monsters.router)
app.include_router(reviews.router)
app.include_router(logs.router)
app.include_router(stats.router)
app.include_router(export.router)
app.include_router(backup.router)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


# ── Agendador de backup em processo (opcional) ──
# Dispara um backup a cada BACKUP_INTERVAL_HOURS enquanto o app estiver de pé.
# Observação: no Fly.io com auto_stop_machines, a máquina dorme quando ociosa e
# o timer não roda enquanto dormindo. Para um backup garantido mesmo com o app
# dormindo, use uma "scheduled machine" do Fly chamando POST /backup/run
# (ver backend/BACKUP.md). Os dois métodos coexistem sem problema.
async def _backup_loop() -> None:
    from app.database import SessionLocal

    interval = settings.BACKUP_INTERVAL_HOURS * 3600
    while True:
        await asyncio.sleep(interval)
        db = SessionLocal()
        try:
            bundle = crud.build_export_bundle(db)
            payload = bundle.model_dump_json(indent=2)
            filename = backup._backup_filename()
            gdrive.upload_json(filename, payload)
        except Exception:  # noqa: BLE001 — nunca derrubar o app por falha de backup
            pass
        finally:
            db.close()
