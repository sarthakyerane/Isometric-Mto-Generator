from __future__ import annotations
import logging
import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.extract import router

load_dotenv()
logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title="Isometric MTO Generator",
    description=(
        "AI-powered Material Take-Off extraction from piping isometric drawings. "
        "Upload a PNG/JPG/PDF isometric and receive a structured MTO table."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Allow Next.js dev server (port 3000) and production origin
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    os.getenv("FRONTEND_URL", "http://localhost:3000"),
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/", include_in_schema=False)
async def root() -> dict:
    return {
        "message": "Isometric MTO Generator API",
        "docs": "/docs",
        "health": "/api/health",
    }
