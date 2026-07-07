import { MTOSummary } from "@/types/mto";

interface Props { summary: MTOSummary; }

const cards = [
  { key: "total_pipe_length_m", label: "Pipe Length", unit: "m", icon: "📏", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "fittings", label: "Fittings", unit: "EA", icon: "🔧", color: "bg-purple-50 text-purple-700 border-purple-200" },
  { key: "flanges", label: "Flanges", unit: "EA", icon: "⚙️", color: "bg-orange-50 text-orange-700 border-orange-200" },
  { key: "valves", label: "Valves", unit: "EA", icon: "🔩", color: "bg-red-50 text-red-700 border-red-200" },
  { key: "gaskets", label: "Gaskets", unit: "SET", icon: "🔘", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { key: "bolt_sets", label: "Bolt Sets", unit: "SET", icon: "🪛", color: "bg-slate-50 text-slate-700 border-slate-200" },
  { key: "field_welds", label: "Field Welds", unit: "EA", icon: "🔥", color: "bg-yellow-50 text-yellow-700 border-yellow-200" },
] as const;

export default function SummaryCards({ summary }: Props) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
      {cards.map(({ key, label, unit, icon, color }) => (
        <div key={key} className={`rounded-xl border px-4 py-3 ${color}`}>
          <div className="text-2xl">{icon}</div>
          <div className="text-xl font-bold mt-1">
            {key === "total_pipe_length_m"
              ? Number(summary[key]).toFixed(2)
              : summary[key]}
          </div>
          <div className="text-xs font-medium opacity-70">{label} · {unit}</div>
        </div>
      ))}
    </div>
  );
}
