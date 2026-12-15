import { monthLabel } from "../utils/panelMetrics";

interface MonthFilterProps {
  value: string;
  months: string[];
  onChange: (month: string) => void;
  describedBy?: string;
}

// Filtro de mês da lista e do painel. Vazio = todos os meses, que é como o CRM abre.
export function MonthFilter({ value, months, onChange, describedBy }: MonthFilterProps) {
  const options = value && !months.includes(value) ? [value, ...months] : months;
  return (
    <label className="flex items-center gap-2 text-sm text-stone-600">
      Mês
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={describedBy}
        className="h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-950"
      >
        <option value="">Todos os meses</option>
        {options.map((month) => (
          <option key={month} value={month}>
            {capitalize(monthLabel(month))}
          </option>
        ))}
      </select>
    </label>
  );
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
