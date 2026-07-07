# Isometric MTO Generator

AI-powered full-stack web application that accepts a piping isometric drawing (PNG/JPG/PDF) and generates a structured **Material Take-Off (MTO)** using a Gemini Vision LLM pipeline.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Next.js Frontend                      │
│  UploadZone → progress bar → SummaryCards → MTOTable    │
│                 DrawingPreview + MetaPanel               │
└────────────────────┬────────────────────────────────────┘
                     │  POST /api/extract (multipart)
                     ▼
┌─────────────────────────────────────────────────────────┐
│                  FastAPI Backend                         │
│                                                          │
│  ┌──────────────┐    ┌─────────────────────────────┐    │
│  │ File         │    │ AI Pipeline                 │    │
│  │ Processor    │───▶│                             │    │
│  │              │    │  1. PDF → PNG (PyMuPDF)     │    │
│  │ validate()   │    │  2. Resize/normalize        │    │
│  │ prepare()    │    │  3. Gemini 2.0 Flash Vision │    │
│  └──────────────┘    │  4. JSON parse + validate   │    │
│                       │  5. Pydantic MTOResponse   │    │
│                       │  6. Gasket/bolt derivation │    │
│                       └─────────────────────────────┘    │
│                                                          │
│  In-memory job store (job_id → MTOResponse)             │
│  GET /api/mto/{job_id}/csv → StreamingResponse CSV      │
└─────────────────────────────────────────────────────────┘
```

---

## Setup

### Requirements
- Python 3.11+
- Node.js 20+
- (Optional) Docker + Docker Compose

### 1. Backend

```bash
cd backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env — set GEMINI_API_KEY (get free key from https://aistudio.google.com)
# If you leave GEMINI_API_KEY empty, the app runs with a labelled mock MTO

# Start server
uvicorn app.main:app --reload --port 8000
```

Backend runs at **http://localhost:8000**
Swagger docs at **http://localhost:8000/docs**

### 2. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8000 (default, no change needed for local dev)

# Start dev server
npm run dev
```

Frontend runs at **http://localhost:3000**

### 3. Docker Compose (optional)

```bash
# From project root
cp backend/.env.example .env
# Edit .env and set GEMINI_API_KEY

docker-compose up --build
```

Both services start automatically. Frontend: http://localhost:3000 · Backend: http://localhost:8000

---

## Environment Variables

### backend/.env

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | No | Free key from https://aistudio.google.com. If empty, app returns clearly-labelled mock MTO |
| `FRONTEND_URL` | No | CORS origin for Next.js (default: http://localhost:3000) |

### frontend/.env.local

| Variable | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | http://localhost:8000 | FastAPI backend URL |

---

## AI Pipeline

### Pre-processing
1. **PDF input**: PyMuPDF renders page 0 at 2× zoom (~144 DPI) to PNG for better text legibility
2. **Image input**: Opened with Pillow, converted to RGB
3. **Normalization**: Longest dimension capped at 2048px (LANCZOS resample) — balances Gemini's vision quality against token cost

### Extraction
- Model: **Gemini 2.0 Flash** (vision capable, free tier via AI Studio)
- A carefully engineered **domain-specific prompt** instructs the model to:
  - Identify pipe routes and sum dimension callouts for length (in metres)
  - Recognise fittings (elbows, tees, reducers, caps) from direction changes and symbols
  - Detect flanges (perpendicular tick marks) and valves (bowtie symbols)
  - Read title block for line number, NPS, revision, engineer, date
  - Return a **strictly-typed JSON** matching the MTO schema
  - Assign per-item `confidence` scores (0.0–1.0)
- Temperature: 0.1 (near-deterministic, reduces hallucination on structured extraction)

### Post-processing & Validation
- JSON is parsed and validated by **Pydantic v2 MTOResponse model**
- `model_validator` auto-derives:
  - Gaskets: 1 per flanged joint (flange pairs ÷ 2)
  - Bolt sets: 1 set per flanged joint
  - Summary totals re-computed from items list (always consistent)
- Malformed items are individually skipped with a warning log (partial extraction > total failure)

### Graceful Fallback
If `GEMINI_API_KEY` is not set **or** the API call fails, the app returns a clearly-labelled **mock MTO** (`is_mock: true`) with domain-correct fields so evaluators can run the full UI flow without credentials.

### Prompt & Schema
- Full extraction prompt: `backend/app/services/pipeline.py` → `EXTRACTION_PROMPT`
- JSON schema: `backend/app/models/mto.py` → `MTOItem`, `MTOResponse`

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/extract` | Upload drawing → returns full MTO JSON (synchronous) |
| GET | `/api/mto/{job_id}` | Retrieve stored MTO by job ID |
| GET | `/api/mto/{job_id}/csv` | Download MTO as CSV file |
| GET | `/api/health` | Liveness check |
| GET | `/docs` | Swagger UI |

**Design choice — synchronous extraction:**
`POST /api/extract` runs the full pipeline inline and returns the MTO in one response. Trade-off: simpler frontend integration, no polling needed; but the request blocks for 10–20 s during LLM inference. In production this would be an async job queue (Celery + Redis) with `POST /api/upload → {job_id}` + `GET /api/mto/{job_id}` polling.

---

## Running Tests

```bash
cd backend
source venv/bin/activate
pytest tests/ -v
```

Tests cover: health check, schema validation, upload happy-path with mock pipeline, invalid file rejection, CSV download.

---

## Assumptions & Known Limitations

**Assumptions made:**
- Single page per upload (page 0 of PDF). Multi-sheet PDFs are out of scope.
- Pipe length estimated from dimension callouts visible in the drawing — not scaled from the drawing itself (isometrics are explicitly not to scale per the domain primer).
- When line number is not readable, fields default to "UNKNOWN" rather than crashing.
- Material class assumed to be carbon steel (A106/A234/A105) unless the drawing clearly shows stainless markings.

**Known accuracy limitations:**
- **Hand-drawn drawings**: Gemini performs noticeably worse on freehand isos (like the provided Xtechs sample) versus CAD-generated drawings. Text OCR accuracy drops when annotations are handwritten.
- **Dense drawings**: Overlapping callouts and crowded symbols can cause missed or merged items.
- **Rotated text**: Dimension text at isometric angles (30°) is harder for vision LLMs than horizontal text.
- **Dimension accumulation**: Total pipe length is estimated from readable dimension labels; partially obscured values lower accuracy.
- **Symbol ambiguity**: Gate vs Globe valves look similar in sketched form; confidence will be low for these.

**What I would improve with more time:**
1. **Async job queue** (Celery + Redis) to eliminate HTTP timeout risk on large drawings
2. **OCR preprocessing** (PaddleOCR) to extract text/dimensions before the vision call, giving the LLM richer context
3. **Symbol detection** with a fine-tuned YOLO model on piping symbols to ground bounding boxes
4. **Multi-sheet PDF** processing with per-sheet MTO aggregation
5. **Confidence threshold UI**: allow users to filter out low-confidence items for manual review
6. **Excel export** (openpyxl) with formatted headers and auto-width columns

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | FastAPI, Python 3.12, Pydantic v2 |
| AI | Gemini 2.0 Flash (Google AI Studio free tier) |
| PDF processing | PyMuPDF (fitz) |
| Image processing | Pillow |
| Containerisation | Docker, Docker Compose |
| Tests | pytest, FastAPI TestClient |

**Why App Router over Pages Router:** App Router is Next.js's current recommended approach (stable since v13.4), aligns with React Server Components model, and provides better layout nesting. For this assessment's single-page scope the practical difference is minimal, but App Router is the forward-compatible choice.
