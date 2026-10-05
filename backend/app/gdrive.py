"""Minimal Google Drive backup client (OAuth refresh-token flow).

Avoids the heavy Google SDK: it talks to two HTTPS endpoints with httpx —
the OAuth token endpoint (to turn the long-lived refresh token into a short
access token) and the Drive multipart upload endpoint.

Enable it by setting GDRIVE_CLIENT_ID / GDRIVE_CLIENT_SECRET /
GDRIVE_REFRESH_TOKEN (and optionally GDRIVE_FOLDER_ID) as secrets. See
backend/BACKUP.md for how to obtain them.
"""
from __future__ import annotations

import json

import httpx

from app.config import settings

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart"


class GDriveError(RuntimeError):
    """Raised when a Google Drive API call fails."""


def _get_access_token(client: httpx.Client) -> str:
    resp = client.post(
        TOKEN_URL,
        data={
            "client_id": settings.GDRIVE_CLIENT_ID,
            "client_secret": settings.GDRIVE_CLIENT_SECRET,
            "refresh_token": settings.GDRIVE_REFRESH_TOKEN,
            "grant_type": "refresh_token",
        },
    )
    if resp.status_code != 200:
        raise GDriveError(f"token refresh failed ({resp.status_code}): {resp.text}")
    token = resp.json().get("access_token")
    if not token:
        raise GDriveError("token refresh response had no access_token")
    return token


def upload_json(filename: str, payload: str) -> str:
    """Upload a JSON string to Drive and return the created file id.

    Raises :class:`GDriveError` on any failure and when Drive is not configured.
    """
    if not settings.gdrive_enabled:
        raise GDriveError("Google Drive backup is not configured")

    metadata: dict[str, object] = {"name": filename}
    if settings.GDRIVE_FOLDER_ID:
        metadata["parents"] = [settings.GDRIVE_FOLDER_ID]

    with httpx.Client(timeout=30) as client:
        access_token = _get_access_token(client)
        # Multipart related: first part is the JSON metadata, second is the file.
        files = {
            "metadata": (
                None,
                json.dumps(metadata),
                "application/json; charset=UTF-8",
            ),
            "file": (filename, payload, "application/json"),
        }
        resp = client.post(
            UPLOAD_URL,
            headers={"Authorization": f"Bearer {access_token}"},
            files=files,
        )
    if resp.status_code not in (200, 201):
        raise GDriveError(f"upload failed ({resp.status_code}): {resp.text}")
    return resp.json().get("id", "")
