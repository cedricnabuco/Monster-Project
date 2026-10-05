"""Tests for the diary photo upload endpoint (local-storage path)."""
from __future__ import annotations

import io

import pytest

from app import storage
from app.config import settings
from tests.conftest import make_monster


@pytest.fixture(autouse=True)
def _local_storage(tmp_path, monkeypatch):
    """Force the local-disk storage backend into a temp dir for each test."""
    monkeypatch.setattr(settings, "STORAGE_LOCAL_DIR", str(tmp_path / "media"))
    # Ensure S3 is considered disabled regardless of the ambient environment.
    monkeypatch.setattr(settings, "S3_ENDPOINT_URL", "")
    monkeypatch.setattr(settings, "S3_BUCKET", "")
    yield


def _make_log(client) -> int:
    monster = make_monster(client)
    resp = client.post("/logs", json={"monster_id": monster["id"], "situation": "gym"})
    assert resp.status_code == 201, resp.text
    log = resp.json()
    assert log["photo_url"] is None
    return log["id"]


def test_upload_photo_success(client):
    log_id = _make_log(client)
    files = {"file": ("pic.png", io.BytesIO(b"\x89PNG\r\n\x1a\n" + b"0" * 32), "image/png")}

    resp = client.post(f"/logs/{log_id}/photo", files=files)
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["id"] == log_id
    assert body["photo_url"] is not None
    assert body["photo_url"].startswith("/media/diary/")
    assert body["photo_url"].endswith(".png")

    # The URL is also reflected when listing logs.
    listed = client.get("/logs").json()
    assert listed[0]["photo_url"] == body["photo_url"]


def test_upload_photo_rejects_non_image(client):
    log_id = _make_log(client)
    files = {"file": ("notes.txt", io.BytesIO(b"hello"), "text/plain")}

    resp = client.post(f"/logs/{log_id}/photo", files=files)
    assert resp.status_code == 415


def test_upload_photo_rejects_oversize(client, monkeypatch):
    monkeypatch.setattr(settings, "MAX_UPLOAD_BYTES", 10)
    log_id = _make_log(client)
    files = {"file": ("big.png", io.BytesIO(b"0" * 50), "image/png")}

    resp = client.post(f"/logs/{log_id}/photo", files=files)
    assert resp.status_code == 413


def test_upload_photo_missing_log(client):
    files = {"file": ("pic.png", io.BytesIO(b"0" * 8), "image/png")}
    resp = client.post("/logs/9999/photo", files=files)
    assert resp.status_code == 404


def test_save_image_rejects_unsupported_type():
    with pytest.raises(storage.UnsupportedImageType):
        storage.save_image(b"x", "application/pdf")
