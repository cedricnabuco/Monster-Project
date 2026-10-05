"""Tests for the Google Drive backup endpoints (Drive API mocked)."""
from __future__ import annotations

import pytest

from app import gdrive
from app.config import settings
from tests.conftest import make_monster


def test_backup_status_defaults_not_configured(client):
    resp = client.get("/backup/status")
    assert resp.status_code == 200
    body = resp.json()
    assert body["configured"] is False
    assert body["interval_hours"] == settings.BACKUP_INTERVAL_HOURS


def test_backup_run_unconfigured_returns_503(client):
    resp = client.post("/backup/run")
    assert resp.status_code == 503


def test_backup_run_uploads_bundle(client, monkeypatch):
    # Pretend Drive is configured.
    monkeypatch.setattr(settings, "GDRIVE_CLIENT_ID", "cid")
    monkeypatch.setattr(settings, "GDRIVE_CLIENT_SECRET", "secret")
    monkeypatch.setattr(settings, "GDRIVE_REFRESH_TOKEN", "refresh")

    # Seed a little data so the bundle is non-trivial.
    monster = make_monster(client)
    client.post("/logs", json={"monster_id": monster["id"], "situation": "x"})

    captured: dict[str, str] = {}

    def fake_upload(filename: str, payload: str) -> str:
        captured["filename"] = filename
        captured["payload"] = payload
        return "fake-file-id-123"

    # Patch the symbol used by the router module.
    monkeypatch.setattr("app.routers.backup.gdrive.upload_json", fake_upload)

    resp = client.post("/backup/run")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["file_id"] == "fake-file-id-123"
    assert body["filename"].startswith("monster-backup-")
    assert body["filename"].endswith(".json")

    # The uploaded payload is the export bundle JSON.
    assert "monsters" in captured["payload"]
    assert "logs" in captured["payload"]


def test_backup_run_surfaces_drive_error(client, monkeypatch):
    monkeypatch.setattr(settings, "GDRIVE_CLIENT_ID", "cid")
    monkeypatch.setattr(settings, "GDRIVE_CLIENT_SECRET", "secret")
    monkeypatch.setattr(settings, "GDRIVE_REFRESH_TOKEN", "refresh")

    def boom(filename: str, payload: str) -> str:
        raise gdrive.GDriveError("drive is down")

    monkeypatch.setattr("app.routers.backup.gdrive.upload_json", boom)

    resp = client.post("/backup/run")
    assert resp.status_code == 502
    assert "drive is down" in resp.json()["detail"]
