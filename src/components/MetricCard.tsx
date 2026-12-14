export type MetricAccent = "neutral" | "positive" | "negative" | "warning";

interface MetricCardProps {
  label: string;
  value: string | string[];
  detail?: string;
  accent?: MetricAccent;
}

const ACCENT_STYLES: Record<MetricAccent, { border: string; value: string }> = {
  neutral: { border: "border-l-stone-300", value: "text-stone-900" },
  positive: { border: "border-l-emerald-600", value: "text-emerald-700" },
  negative: { border: "border-l-rose-600", value: "text-rose-700" },
  warning: { border: "border-l-amber-600", value: "text-amber-800" },
};

export function MetricCard({ label, value, detail, accent = "neutral" }: MetricCardProps) {
  const style = ACCENT_STYLES[accent];
  return (
    <article
      className={`flex min-h-28 flex-col justify-between rounded-lg border border-l-4 border-stone-200 bg-white p-4 shadow-soft ${style.border}`}
    >
      <p className="text-xs font-bold uppercase tracking-normal text-stone-500">{label}</p>
      <div className="mt-2">
        <strong
          className={`block break-words font-bold leading-tight tracking-tight tabular-nums ${style.value} ${Array.isArray(value) ? "space-y-1 text-sm sm:text-base" : "text-2xl"}`}
        >
          {Array.isArray(value)
            ? value.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))
            : value}
        </strong>
        {detail ? <span className="mt-1 block text-xs text-stone-500">{detail}</span> : null}
      </div>
    </article>
  );
}
