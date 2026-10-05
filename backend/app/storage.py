"""Object storage abstraction for diary photos.

Two backends, chosen automatically:

* **S3-compatible** (Cloudflare R2 / Backblaze B2) when the ``S3_*`` settings are
  configured. Objects live in a bucket and survive deploys/restarts — the right
  choice for the ephemeral cloud host (Fly.io).
* **Local disk** fallback (``STORAGE_LOCAL_DIR``) when S3 is not configured.
  Handy for local dev; NOT durable in the cloud.

The public contract is small: :func:`save_image` takes raw bytes + content type
and returns a public URL to read the image back.
"""
from __future__ import annotations

import uuid
from pathlib import Path

from app.config import settings

# Map a handful of allowed image content types to file extensions.
ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
}


class UnsupportedImageType(ValueError):
    """Raised when an upload is not one of the allowed image content types."""


def _new_key(content_type: str, prefix: str) -> str:
    ext = ALLOWED_IMAGE_TYPES[content_type]
    return f"{prefix}/{uuid.uuid4().hex}.{ext}"


def save_image(data: bytes, content_type: str, *, prefix: str = "diary") -> str:
    """Persist an image and return a public URL to read it.

    Raises :class:`UnsupportedImageType` for non-image content types.
    """
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise UnsupportedImageType(content_type)

    key = _new_key(content_type, prefix)
    if settings.s3_enabled:
        return _save_s3(data, content_type, key)
    return _save_local(data, key)


# ────────────────────────────── S3 backend ──────────────────────────────
def _s3_client():
    # Imported lazily so the dependency is only needed when S3 is enabled.
    import boto3  # type: ignore[import-untyped]
    from botocore.config import Config  # type: ignore[import-untyped]

    return boto3.client(
        "s3",
        endpoint_url=settings.S3_ENDPOINT_URL,
        aws_access_key_id=settings.S3_ACCESS_KEY_ID,
        aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
        region_name=settings.S3_REGION,
        config=Config(signature_version="s3v4"),
    )


def _save_s3(data: bytes, content_type: str, key: str) -> str:
    client = _s3_client()
    client.put_object(
        Bucket=settings.S3_BUCKET,
        Key=key,
        Body=data,
        ContentType=content_type,
    )
    base = settings.S3_PUBLIC_BASE_URL or f"{settings.S3_ENDPOINT_URL}/{settings.S3_BUCKET}"
    return f"{base.rstrip('/')}/{key}"


# ──────────────────────────── Local backend ─────────────────────────────
def _save_local(data: bytes, key: str) -> str:
    root = Path(settings.STORAGE_LOCAL_DIR)
    dest = root / key
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    # Served by the /media StaticFiles mount in app.main.
    return f"/media/{key}"
