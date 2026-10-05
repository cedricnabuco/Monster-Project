# Monster Project backend — container image
# Runs Alembic migrations then serves the FastAPI app with Uvicorn.
FROM python:3.12-slim

# Keep Python output unbuffered and skip .pyc files in the container.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install runtime dependencies first (better layer caching).
# requirements.txt covers the app deps; psycopg is added here because the
# docker-compose path targets PostgreSQL (DATABASE_URL=postgresql+psycopg://...),
# while local dev stays on SQLite and does not need it.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && pip install --no-cache-dir "psycopg[binary]>=3.1"

# Copy the application code, Alembic migrations and config.
COPY app ./app
COPY alembic ./alembic
COPY alembic.ini ./

EXPOSE 8000

# Apply migrations, then start the API bound to all interfaces.
# PORT defaults to 8000 (docker-compose) but is honored when the host sets it
# (e.g. Fly.io injects PORT), so the same image works locally and in the cloud.
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
