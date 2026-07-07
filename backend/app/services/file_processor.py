from __future__ import annotations
import io
from pathlib import Path
from PIL import Image
import fitz  # PyMuPDF


ALLOWED_TYPES = {"image/png", "image/jpeg", "image/jpg", "application/pdf"}
MAX_FILE_BYTES = 20 * 1024 * 1024  # 20 MB
MAX_IMAGE_DIM = 2048  # Gemini vision works best within this


def validate_file(content_type: str, size: int) -> None:
    """Raise ValueError for invalid files."""
    if content_type not in ALLOWED_TYPES:
        raise ValueError(
            f"Unsupported file type '{content_type}'. "
            "Accepted: PNG, JPG, PDF."
        )
    if size > MAX_FILE_BYTES:
        raise ValueError(
            f"File too large ({size / 1024 / 1024:.1f} MB). Maximum is 20 MB."
        )


def pdf_to_image(pdf_bytes: bytes, page_index: int = 0) -> bytes:
    """
    Render a PDF page to PNG bytes using PyMuPDF.
    Uses 2x zoom for better text legibility when fed to the vision LLM.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    if page_index >= len(doc):
        page_index = 0
    page = doc[page_index]
    mat = fitz.Matrix(2.0, 2.0)  # 2x zoom → ~144 DPI for a 72 DPI base
    pix = page.get_pixmap(matrix=mat, colorspace=fitz.csRGB)
    return pix.tobytes("png")


def normalize_image(image_bytes: bytes) -> bytes:
    """
    Resize image so the longest side is ≤ MAX_IMAGE_DIM.
    Gemini vision accepts up to 4096px but smaller = faster & cheaper.
    """
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    w, h = img.size
    if max(w, h) > MAX_IMAGE_DIM:
        ratio = MAX_IMAGE_DIM / max(w, h)
        img = img.resize((int(w * ratio), int(h * ratio)), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def prepare_image(raw_bytes: bytes, content_type: str) -> bytes:
    """
    Full pre-processing chain:
      PDF  →  render page 0  →  normalize
      Image               →  normalize
    Returns PNG bytes ready for the vision LLM.
    """
    if content_type == "application/pdf":
        raw_bytes = pdf_to_image(raw_bytes)
    return normalize_image(raw_bytes)
