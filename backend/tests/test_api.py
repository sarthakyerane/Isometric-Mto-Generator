from __future__ import annotations
import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.models.mto import Category, Unit, MTOItem, EndType

client = TestClient(app)


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------
def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


# ---------------------------------------------------------------------------
# Schema validation
# ---------------------------------------------------------------------------
def test_mto_item_pipe_must_have_unit_M():
    item = MTOItem(
        item_no=1, category=Category.PIPE,
        description="Pipe, ASTM A106 Gr.B", size_nps='2"',
        schedule_rating="SCH 40", material_spec="ASTM A106 Gr.B",
        end_type=EndType.BW, quantity=1, unit=Unit.M, length_m=5.0
    )
    assert item.unit == Unit.M
    assert item.length_m == 5.0


def test_mto_item_fitting_has_no_length():
    item = MTOItem(
        item_no=2, category=Category.FITTING,
        description="Elbow 90 LR, BW, ASME B16.9", size_nps='2"',
        schedule_rating="SCH 40", material_spec="ASTM A234 WPB",
        end_type=EndType.BW, quantity=3, unit=Unit.EA
    )
    assert item.length_m is None
    assert item.quantity == 3


# ---------------------------------------------------------------------------
# Upload endpoint with mock pipeline (no API key in test env)
# ---------------------------------------------------------------------------
def _make_png_bytes() -> bytes:
    img = Image.new("RGB", (100, 100), color=(200, 200, 200))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_extract_returns_mto_with_mock():
    png = _make_png_bytes()
    response = client.post(
        "/api/extract",
        files={"file": ("test.png", png, "image/png")},
    )
    assert response.status_code == 200
    data = response.json()
    assert "job_id" in data
    assert "items" in data
    assert "summary" in data
    assert "drawing_meta" in data
    # When no API key, is_mock must be True
    assert data["is_mock"] is True


def test_extract_rejects_invalid_type():
    response = client.post(
        "/api/extract",
        files={"file": ("test.txt", b"not an image", "text/plain")},
    )
    assert response.status_code == 400


def test_csv_download():
    png = _make_png_bytes()
    upload = client.post(
        "/api/extract",
        files={"file": ("test.png", png, "image/png")},
    )
    assert upload.status_code == 200
    job_id = upload.json()["job_id"]

    csv_response = client.get(f"/api/mto/{job_id}/csv")
    assert csv_response.status_code == 200
    assert "text/csv" in csv_response.headers["content-type"]
    lines = csv_response.text.strip().split("\n")
    assert len(lines) > 1  # header + at least one item


def test_get_mto_not_found():
    response = client.get("/api/mto/nonexistent-job-id")
    assert response.status_code == 404
