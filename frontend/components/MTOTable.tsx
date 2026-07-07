import { MTOItem } from "@/types/mto";

interface Props {
  items: MTOItem[];
  onExportCSV: () => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  PIPE: "bg-blue-100 text-blue-700",
  FITTING: "bg-purple-100 text-purple-700",
  FLANGE: "bg-orange-100 text-orange-700",
  VALVE: "bg-red-100 text-red-700",
  GASKET: "bg-emerald-100 text-emerald-700",
  BOLT: "bg-slate-100 text-slate-700",
  SUPPORT: "bg-yellow-100 text-yellow-700",
};

function ConfidenceBadge({ value }: { value?: number | null }) {
  if (value == null) return <span className="text-slate-300">—</span>;
  const pct = Math.round(value * 100);
  const color =
    value >= 0.8 ? "bg-green-100 text-green-700" :
    value >= 0.5 ? "bg-yellow-100 text-yellow-700" :
    "bg-red-100 text-red-700";
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${color}`}>
      {pct}%
    </span>
  );
}

export default function MTOTable({ items, onExportCSV }: Props) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <h2 className="font-semibold text-slate-800">Material Take-Off</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">{items.length} items</span>
          <button
            onClick={onExportCSV}
            className="text-sm px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
          >
            ⬇ CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wide">
            <tr>
              {["#", "Category", "Description", "Size (NPS)", "Sch/Rating", "Material", "End", "Qty", "Unit", "Length (m)", "Confidence", "Remarks"].map((h) => (
                <th key={h} className="text-left px-4 py-3 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.item_no} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-400 font-mono">{item.item_no}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${CATEGORY_COLORS[item.category] || "bg-slate-100 text-slate-600"}`}>
                    {item.category}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700 max-w-xs">{item.description}</td>
                <td className="px-4 py-3 font-mono text-slate-600">{item.size_nps}</td>
                <td className="px-4 py-3 text-slate-600">{item.schedule_rating}</td>
                <td className="px-4 py-3 text-slate-600 max-w-xs">{item.material_spec}</td>
                <td className="px-4 py-3 font-mono text-slate-500">{item.end_type}</td>
                <td className="px-4 py-3 font-semibold text-slate-800">{item.quantity}</td>
                <td className="px-4 py-3 font-mono text-slate-500">{item.unit}</td>
                <td className="px-4 py-3 text-slate-600">{item.length_m != null ? item.length_m.toFixed(2) : "—"}</td>
                <td className="px-4 py-3"><ConfidenceBadge value={item.confidence} /></td>
                <td className="px-4 py-3 text-slate-400 text-xs max-w-xs">{item.remarks || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {items.length === 0 && (
          <div className="text-center py-12 text-slate-400">No items extracted from this drawing.</div>
        )}
      </div>
    </div>
  );
}
