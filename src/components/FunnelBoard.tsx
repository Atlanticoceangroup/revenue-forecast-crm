import { useState } from "react";
import { ChevronLeft, ChevronRight, SearchX } from "lucide-react";
import type { FunnelStage, Opportunity } from "../types";
import { sumFees } from "../utils/metrics";
import { formatMoney, opportunityCurrency, opportunityFee } from "../utils/money";
import { OpportunityCard } from "./OpportunityCard";

interface FunnelBoardProps {
  opportunities: Opportunity[];
  selectedStage: string;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  hiddenClosedCount: number;
  onOpen: (opportunity: Opportunity) => void;
  onMove: (id: string, stage: FunnelStage) => Promise<void>;
}

export function FunnelBoard({
  opportunities,
  selectedStage,
  selectedMonth,
  onMonthChange,
  hiddenClosedCount,
  onOpen,
  onMove,
}: FunnelBoardProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const pageCount = Math.max(1, Math.ceil(opportunities.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * pageSize;
  const pageOpportunities = opportunities.slice(firstIndex, firstIndex + pageSize);
  const currencies = [...new Set(opportunities.map(opportunityCurrency))];
  const totals = currencies
    .map(
      (currency) =>
        `${formatMoney(sumFees(opportunities.filter((opportunity) => opportunityCurrency(opportunity) === currency)), currency)} em fee`,
    )
    .join(" · ");
  const missingFeeCount = opportunities.filter((opportunity) => opportunityFee(opportunity) === null).length;

  return (
    <main className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ocean-950">
            {selectedStage || "Todas as oportunidades"}
          </h2>
          <p className="mt-1 text-xs text-ocean-400">Todas as moedas · valores na moeda de cada cotação</p>
          <p className="mt-1 text-sm text-ocean-500" aria-live="polite">
            {opportunities.length} oportunidades{totals ? ` · ${totals}` : ""} nos resultados
            {missingFeeCount > 0 ? ` · ${missingFeeCount} sem fee informado` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <label className="flex flex-col gap-1 text-sm text-ocean-600">
            Mês de fechamento
            <input
              type="month"
              value={selectedMonth}
              onChange={(event) => onMonthChange(event.target.value)}
              className="rounded-lg border border-ocean-100 bg-white px-3 py-2 focus-visible:outline-signal-500"
            />
            <span className="text-xs text-ocean-400">Aplica-se às oportunidades ganhas e perdidas.</span>
          </label>
          <label className="flex flex-col gap-1 text-sm text-ocean-600">
            Por página
            <select
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              className="rounded-lg border border-ocean-100 bg-white px-3 py-2 focus-visible:outline-signal-500"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {hiddenClosedCount > 0 && (
        <p className="mb-3 rounded-lg bg-signal-50 px-3 py-2 text-sm text-signal-700" role="status">
          {hiddenClosedCount}{" "}
          {hiddenClosedCount === 1 ? "oportunidade encerrada ficou" : "oportunidades encerradas ficaram"} fora do mês
          selecionado ou sem data de fechamento.
        </p>
      )}
      {pageOpportunities.length ? (
        <div className="space-y-3">
          {pageOpportunities.map((opportunity) => (
            <OpportunityCard key={opportunity.id} opportunity={opportunity} onOpen={onOpen} onMove={onMove} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-ocean-200 bg-white px-5 py-12 text-center">
          <SearchX size={28} className="text-ocean-300" aria-hidden="true" />
          <h3 className="font-semibold text-ocean-800">Nenhuma oportunidade encontrada</h3>
          <p className="text-sm text-ocean-500">Ajuste os filtros ou selecione outra etapa.</p>
        </div>
      )}
      {opportunities.length > 0 && (
        <nav
          aria-label="Paginação de oportunidades"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ocean-600"
        >
          <p>
            Mostrando {firstIndex + 1}–{Math.min(firstIndex + pageSize, opportunities.length)} de {opportunities.length}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPage(currentPage - 1)}
              disabled={currentPage === 1}
              aria-label="Página anterior"
              className="rounded-lg border border-ocean-100 bg-white p-2 hover:bg-tide-50 focus-visible:outline-signal-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <span aria-live="polite">
              Página {currentPage} de {pageCount}
            </span>
            <button
              type="button"
              onClick={() => setPage(currentPage + 1)}
              disabled={currentPage === pageCount}
              aria-label="Próxima página"
              className="rounded-lg border border-ocean-100 bg-white p-2 hover:bg-tide-50 focus-visible:outline-signal-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </nav>
      )}
    </main>
  );
}
