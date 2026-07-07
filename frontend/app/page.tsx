"use client";

import { useState, useCallback, useRef } from "react";
import { MTOResponse } from "@/types/mto";
import MTOTable from "@/components/MTOTable";
import SummaryCards from "@/components/SummaryCards";
import DrawingPreview from "@/components/DrawingPreview";
import MetaPanel from "@/components/MetaPanel";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const MAX_SIZE_MB = 20;

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mto, setMto] = useState<MTOResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const validateAndSet = (f: File) => {
    const allowed = ["image/png", "image/jpeg", "image/jpg", "application/pdf"];
    if (!allowed.includes(f.type)) {
      setError("Only PNG, JPG, and PDF files are supported.");
      return;
    }
    if (f.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`File too large. Maximum is ${MAX_SIZE_MB} MB.`);
      return;
    }
    setError(null);
    setMto(null);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) validateAndSet(dropped);
  }, []);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) validateAndSet(f);
  };

  const handleExtract = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setProgress(10);

    const formData = new FormData();
    formData.append("file", file);

    const progressInterval = setInterval(() => {
      setProgress((p) => Math.min(p + 5, 85));
    }, 800);

    try {
      const res = await fetch(`${API_BASE}/api/extract`, {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Extraction failed.");
      }

      const data: MTOResponse = await res.json();
      setMto(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error occurred.");
    } finally {
      clearInterval(progressInterval);
      setLoading(false);
      setTimeout(() => setProgress(0), 600);
    }
  };

  const handleDownloadCSV = async () => {
    if (!mto) return;
    const res = await fetch(`${API_BASE}/api/mto/${mto.job_id}/csv`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `MTO_${mto.drawing_meta.drawing_no}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Isometric MTO Generator</h1>
            <p className="text-sm text-slate-500">AI-powered Material Take-Off from piping isometric drawings</p>
          </div>
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">
            Gemini Vision · FastAPI · Next.js
          </span>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={`relative cursor-pointer rounded-xl border-2 border-dashed p-10 flex flex-col items-center justify-center gap-3 transition-all ${dragging ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50"}`}
        >
          <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={onInputChange} className="hidden" />
          <div className="text-4xl">📐</div>
          <div className="text-center">
            <p className="font-semibold text-slate-700">{file ? file.name : "Drop your isometric drawing here"}</p>
            <p className="text-sm text-slate-400 mt-1">PNG, JPG, or PDF · Max {MAX_SIZE_MB} MB · Click or drag & drop</p>
          </div>
          {file && <span className="text-xs text-green-600 font-medium bg-green-50 px-3 py-1 rounded-full">✓ {(file.size / 1024).toFixed(0)} KB ready</span>}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">⚠ {error}</div>
        )}

        {loading && (
          <div className="space-y-2">
            <div className="w-full bg-slate-200 rounded-full h-2">
              <div className="bg-blue-500 h-2 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-sm text-slate-500 text-center">Analysing drawing with Gemini Vision… this may take 10–20 seconds</p>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={handleExtract}
            disabled={!file || loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "⏳ Extracting…" : "🔍 Extract MTO"}
          </button>
          {mto && (
            <button onClick={handleDownloadCSV} className="px-6 py-3 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition-colors">
              ⬇ Export CSV
            </button>
          )}
        </div>

        {mto?.is_mock && (
          <div className="bg-amber-50 border border-amber-300 text-amber-800 px-4 py-3 rounded-lg text-sm font-medium">
            ⚠ MOCK MTO — No GEMINI_API_KEY configured. Set the key in backend/.env to enable real AI extraction.
          </div>
        )}

        {mto && (
          <div className="space-y-6">
            <SummaryCards summary={mto.summary} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {previewUrl && <DrawingPreview url={previewUrl} isPdf={file?.type === "application/pdf"} />}
              <MetaPanel meta={mto.drawing_meta} />
            </div>
            <MTOTable items={mto.items} onExportCSV={handleDownloadCSV} />
          </div>
        )}

        {!mto && !loading && (
          <div className="text-center py-16 text-slate-400">
            <p className="text-5xl mb-3">🗂️</p>
            <p>Upload an isometric drawing to generate your MTO</p>
          </div>
        )}
      </div>
    </main>
  );
}
