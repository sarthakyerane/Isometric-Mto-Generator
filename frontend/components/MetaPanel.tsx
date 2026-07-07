import { DrawingMeta } from "@/types/mto";

interface Props { meta: DrawingMeta; }

const Row = ({ label, value }: { label: string; value?: string | null }) => (
  <div className="flex justify-between py-2 border-b border-slate-100 last:border-0">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="text-sm font-medium text-slate-800 text-right max-w-xs">{value || "—"}</span>
  </div>
);

export default function MetaPanel({ meta }: Props) {
  return (
    <div className="bg-white rounded-xl border border-slate-200">
      <div className="px-5 py-3 border-b border-slate-100">
        <h2 className="font-semibold text-slate-800">Drawing Metadata</h2>
      </div>
      <div className="px-5 py-2">
        <Row label="Drawing No." value={meta.drawing_no} />
        <Row label="Revision" value={meta.revision} />
        <Row label="Line Number" value={meta.line_number} />
        <Row label="NPS (Pipe Size)" value={meta.nps} />
        <Row label="Material Class" value={meta.material_class} />
        <Row label="Service" value={meta.service} />
        <Row label="Unit / Area" value={meta.unit} />
        <Row label="Engineer" value={meta.engineer} />
        <Row label="Date" value={meta.date} />
      </div>
    </div>
  );
}
