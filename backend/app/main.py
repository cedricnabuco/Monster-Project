"""FastAPI application entrypoint for the Monster Project."""
from __future__ import annotations

from fastapi import APIRouter, FastAPI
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

# Everything is served under the "/api" prefix so the Vercel services rewrite
# `/api/(.*)` -> backend forwards the full path (including "/api") straight to
# these routes. Each router keeps its own sub-prefix (/monsters, /logs, ...),
# which "/api" sits in front of: /api/monsters, /api/logs, /api/stats, etc.
api = APIRouter(prefix="/api")

api.include_router(monsters.router)
api.include_router(reviews.router)
api.include_router(logs.router)
api.include_router(stats.router)
api.include_router(export.router)
api.include_router(gamification.router)


@api.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(api)
