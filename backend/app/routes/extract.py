from __future__ import annotations
import csv
import io
import uuid
from typing import Dict

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse

from app.models.mto import MTOResponse, ExtractionError, Category
from app.services.file_processor import validate_file, prepare_image
from app.services.pipeline import run_pipeline

router = APIRouter(prefix="/api", tags=["MTO"])

# In-memory job store: job_id → MTOResponse
# Trade-off: simple for assessment scope; production would use Redis/DB.
_job_store: Dict[str, MTOResponse] = {}


@router.post(
    "/extract",
    response_model=MTOResponse,
    summary="Upload isometric drawing and extract MTO synchronously",
    responses={
        400: {"model": ExtractionError, "description": "Invalid file"},
        422: {"model": ExtractionError, "description": "Extraction failed"},
    },
)
async def extract_mto(file: UploadFile = File(...)) -> MTOResponse:
    """
    Accept a PNG/JPG/PDF piping isometric drawing and return a structured MTO.

    Design choice — synchronous:
    The extraction is done inline and the full MTO is returned in one response.
    Trade-off: simpler integration for the frontend but blocks the request thread
    during LLM inference (~5-15 s). In production this would be an async job queue.
    """
    content_type = file.content_type or ""
    raw_bytes = await file.read()

    try:
        validate_file(content_type, len(raw_bytes))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    try:
        image_bytes = prepare_image(raw_bytes, content_type)
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Could not pre-process file: {e}"
        )

    job_id = str(uuid.uuid4())

    try:
        result = run_pipeline(image_bytes, job_id)
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Extraction pipeline failed: {e}"
        )

    _job_store[job_id] = result
    return result


@router.get(
    "/mto/{job_id}",
    response_model=MTOResponse,
    summary="Retrieve a previously extracted MTO by job ID",
)
async def get_mto(job_id: str) -> MTOResponse:
    if job_id not in _job_store:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")
    return _job_store[job_id]


@router.get(
    "/mto/{job_id}/csv",
    summary="Download MTO as CSV",
    response_class=StreamingResponse,
)
async def download_csv(job_id: str) -> StreamingResponse:
    if job_id not in _job_store:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")

    mto = _job_store[job_id]
    buf = io.StringIO()
    writer = csv.writer(buf)

    # Header row
    writer.writerow([
        "item_no", "category", "description", "size_nps",
        "schedule_rating", "material_spec", "end_type",
        "quantity", "unit", "length_m", "confidence", "remarks"
    ])

    for item in mto.items:
        writer.writerow([
            item.item_no,
            item.category.value,
            item.description,
            item.size_nps,
            item.schedule_rating,
            item.material_spec,
            item.end_type.value,
            item.quantity,
            item.unit.value,
            item.length_m if item.length_m is not None else "",
            f"{item.confidence:.2f}" if item.confidence is not None else "",
            item.remarks,
        ])

    buf.seek(0)
    filename = f"MTO_{mto.drawing_meta.drawing_no}_{job_id[:8]}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/health", summary="Liveness check")
async def health() -> dict:
    return {"status": "ok", "service": "mto-generator"}
