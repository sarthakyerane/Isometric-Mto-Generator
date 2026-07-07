interface Props {
  url: string;
  isPdf?: boolean;
}

export default function DrawingPreview({ url, isPdf }: Props) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
        <h2 className="font-semibold text-slate-800">Drawing Preview</h2>
        <span className="text-xs text-slate-400">{isPdf ? "PDF" : "Image"}</span>
      </div>
      <div className="p-4 flex items-center justify-center bg-slate-50 min-h-64">
        {isPdf ? (
          <iframe src={url} className="w-full h-96 rounded border border-slate-200" title="Isometric Drawing Preview" />
        ) : (
          <img src={url} alt="Uploaded isometric drawing" className="max-h-96 object-contain rounded" />
        )}
      </div>
    </div>
  );
}
