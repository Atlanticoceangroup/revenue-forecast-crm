import type React from "react";

export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ocean-500">{label}</span>
      <input
        {...props}
        className="h-10 w-full rounded-lg border border-ocean-100 bg-tide-50 px-3 text-sm outline-none transition focus:border-signal-400 focus:bg-white focus:ring-2 focus:ring-signal-100"
      />
    </label>
  );
}
