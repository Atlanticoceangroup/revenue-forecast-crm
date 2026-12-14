import type { LucideIcon } from "lucide-react";

export type MetricTone = "signal" | "harbor" | "rust" | "brass" | "ocean";

interface MetricCardProps {
  label: string;
  value: string | string[];
  tone: MetricTone;
  Icon: LucideIcon;
  detail?: string;
  variant?: "hero" | "compact";
}

const HERO_TONE_CLASSES: Record<MetricTone, string> = {
  signal: "bg-ocean-900",
  harbor: "bg-harbor-600",
  rust: "bg-rust-600",
  brass: "bg-ocean-900",
  ocean: "bg-ocean-900",
};

const HERO_ICON_CLASSES: Record<MetricTone, string> = {
  signal: "bg-signal-500/20 text-signal-300",
  harbor: "bg-white/15 text-white",
  rust: "bg-white/15 text-white",
  brass: "bg-brass-500/20 text-brass-100",
  ocean: "bg-white/10 text-ocean-200",
};

const COMPACT_ICON_CLASSES: Record<MetricTone, string> = {
  signal: "bg-signal-50 text-signal-600",
  harbor: "bg-harbor-500/10 text-harbor-600",
  rust: "bg-rust-50 text-rust-500",
  brass: "bg-brass-50 text-brass-600",
  ocean: "bg-ocean-50 text-ocean-500",
};

export function MetricCard({ label, value, tone, Icon, detail, variant = "compact" }: MetricCardProps) {
  if (variant === "hero") {
    return (
      <article
        className={`${HERO_TONE_CLASSES[tone]} flex min-h-40 flex-col justify-between rounded-xl p-5 text-white shadow-soft`}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="max-w-[12rem] text-sm font-medium leading-tight text-white/75">{label}</p>
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${HERO_ICON_CLASSES[tone]}`}>
            <Icon size={18} aria-hidden="true" />
          </span>
        </div>
        <div>
          <strong
            className={`block break-words font-display font-semibold leading-tight tabular-nums ${Array.isArray(value) ? "space-y-1 text-lg" : "text-[1.75rem]"}`}
          >
            {Array.isArray(value)
              ? value.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))
              : value}
          </strong>
          {detail ? <span className="mt-2 block text-xs font-medium text-white/70">{detail}</span> : null}
        </div>
      </article>
    );
  }

  return (
    <article className="flex min-h-32 flex-col justify-between rounded-xl border border-ocean-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="max-w-36 text-xs font-semibold leading-tight text-ocean-500">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${COMPACT_ICON_CLASSES[tone]}`}>
          <Icon size={16} aria-hidden="true" />
        </span>
      </div>
      <div>
        <strong
          className={`block break-words font-display font-semibold leading-tight tabular-nums text-ocean-950 ${Array.isArray(value) ? "space-y-1 text-sm" : "text-lg"}`}
        >
          {Array.isArray(value)
            ? value.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))
            : value}
        </strong>
        {detail ? <span className="mt-1.5 block text-xs text-ocean-400">{detail}</span> : null}
      </div>
    </article>
  );
}
