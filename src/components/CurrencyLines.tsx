import { formatMoney } from "../utils/money";
import { CURRENCY_ORDER, type CurrencyAmounts } from "../utils/panelMetrics";

// Um valor por linha, uma linha por moeda com valor. Sem valores, mostra um travessão.
export function CurrencyLines({ amounts, empty = "—" }: { amounts: CurrencyAmounts; empty?: string }) {
  const lines = CURRENCY_ORDER.filter((currency) => amounts[currency]);
  if (!lines.length) return <span className="text-stone-500">{empty}</span>;
  return (
    <>
      {lines.map((currency) => (
        <span key={currency} className="block whitespace-nowrap tabular-nums">
          {formatMoney(amounts[currency]!, currency)}
        </span>
      ))}
    </>
  );
}
