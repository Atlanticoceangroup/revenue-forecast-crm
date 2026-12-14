import type React from "react";

export function Select({
  label,
  options,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: string[] }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ocean-500">{label}</span>
      <select
        {...props}
        className="h-10 w-full rounded-lg border border-ocean-100 bg-tide-50 px-3 text-sm outline-none transition focus:border-signal-400 focus:bg-white focus:ring-2 focus:ring-signal-100"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
