"""FastAPI application entrypoint for the Monster Project."""
from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import export, gamification, logs, monsters, reviews, stats

app = FastAPI(title="Monster Project API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers are mounted at the ROOT prefix (no "/api"). Each router declares its
# own prefix (/monsters, /logs, /stats, /export). Recorded for FEAT-002.
app.include_router(monsters.router)
app.include_router(reviews.router)
app.include_router(logs.router)
app.include_router(stats.router)
app.include_router(export.router)
app.include_router(gamification.router)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
