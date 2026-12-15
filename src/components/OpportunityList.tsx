import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, SearchX } from "lucide-react";
import type { FunnelStage, Opportunity } from "../types";
import { crmDisplayName } from "../utils/crmDisplayName";
import { isOpenOpportunity } from "../utils/metrics";
import { formatMoney, opportunityCurrency, opportunityFee } from "../utils/money";
import {
  QUICK_FILTERS,
  describeFollowUp,
  matchesQuickFilter,
  sortForFollowUp,
  type FollowUp,
  type QuickFilter,
} from "../utils/opportunityStatus";
import { currencySentence, sumByCurrency } from "../utils/panelMetrics";
import { reportToday } from "../utils/reportingPeriod";
import { MonthFilter } from "./MonthFilter";
import { StageSelect } from "./StageSelect";

interface OpportunityListProps {
  opportunities: Opportunity[];
  quickFilter: QuickFilter;
  onQuickFilterChange: (filter: QuickFilter) => void;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  monthOptions: string[];
  hiddenClosedCount: number;
  onOpen: (opportunity: Opportunity) => void;
  onMove: (id: string, stage: FunnelStage) => Promise<void>;
  canExport: boolean;
  onExport: () => void;
}

export function OpportunityList({
  opportunities,
  quickFilter,
  onQuickFilterChange,
  selectedMonth,
  onMonthChange,
  monthOptions,
  hiddenClosedCount,
  onOpen,
  onMove,
  canExport,
  onExport,
}: OpportunityListProps) {
  const [today] = useState(reportToday);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        QUICK_FILTERS.map((filter) => [
          filter.id,
          opportunities.filter((opportunity) => matchesQuickFilter(opportunity, filter.id, today)).length,
        ]),
      ) as Record<QuickFilter, number>,
    [opportunities, today],
  );
  const rows = useMemo(
    () =>
      sortForFollowUp(
        opportunities.filter((opportunity) => matchesQuickFilter(opportunity, quickFilter, today)),
        today,
      ),
    [opportunities, quickFilter, today],
  );

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * pageSize;
  const pageRows = rows.slice(firstIndex, firstIndex + pageSize);
  const openFee = currencySentence(sumByCurrency(rows.filter(isOpenOpportunity)));
  const withoutFee = rows.filter((opportunity) => opportunityFee(opportunity) === null).length;

  function changeQuickFilter(filter: QuickFilter) {
    onQuickFilterChange(filter);
    setPage(1);
  }

  return (
    <section aria-label="Lista de oportunidades" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="group" aria-label="Filtros rápidos" className="flex flex-wrap gap-2">
          {QUICK_FILTERS.map((filter) => {
            const active = filter.id === quickFilter;
            const count = counts[filter.id];
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => changeQuickFilter(filter.id)}
                className={`inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 ${
                  active
                    ? "border-stone-950 bg-stone-950 text-white"
                    : "border-stone-300 bg-white text-stone-900 hover:bg-stone-50"
                }`}
              >
                {filter.id === "closed" && !selectedMonth ? "Fechadas" : filter.label}
                <span
                  className={`font-bold tabular-nums ${
                    active ? "text-stone-200" : filter.needsAction && count ? "text-amber-800" : "text-stone-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <MonthFilter
            value={selectedMonth}
            months={monthOptions}
            onChange={onMonthChange}
            describedBy="list-month-hint"
          />
          {canExport && (
            <button
              type="button"
              onClick={onExport}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50"
            >
              <Download size={16} aria-hidden="true" />
              Exportar planilha
            </button>
          )}
        </div>
      </div>
      <p id="list-month-hint" className="text-xs text-stone-600">
        {selectedMonth
          ? "Abertas aparecem sempre. Ganhas e perdidas aparecem no mês em que foram fechadas."
          : "Mostrando oportunidades de todos os meses. Escolha um mês para ver só as ganhas e perdidas dele."}
        {hiddenClosedCount > 0 &&
          ` ${hiddenClosedCount} ${
            hiddenClosedCount === 1 ? "oportunidade encerrada ficou" : "oportunidades encerradas ficaram"
          } fora do mês selecionado ou sem data de fechamento.`}
      </p>

      {pageRows.length ? (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-stone-200 bg-white md:block">
            <table className="w-full min-w-[960px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-left text-xs text-stone-600">
                  <th scope="col" className="w-[27%] border-b border-stone-200 bg-stone-50 px-4 py-2.5 font-semibold">
                    Cliente e oportunidade
                  </th>
                  <th scope="col" className="w-[15%] border-b border-stone-200 bg-stone-50 px-4 py-2.5 font-semibold">
                    Etapa
                  </th>
                  <th
                    scope="col"
                    className="w-[14%] border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-right font-semibold"
                  >
                    Fee Atlantic
                  </th>
                  <th
                    scope="col"
                    className="w-[6%] border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-right font-semibold"
                  >
                    Prob.
                  </th>
                  <th scope="col" className="w-[12%] border-b border-stone-200 bg-stone-50 px-4 py-2.5 font-semibold">
                    Responsável
                  </th>
                  <th scope="col" className="w-[20%] border-b border-stone-200 bg-stone-50 px-4 py-2.5 font-semibold">
                    Próxima ação
                  </th>
                  <th scope="col" className="w-[6%] border-b border-stone-200 bg-stone-50 px-4 py-2.5">
                    <span className="sr-only">Detalhe</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((opportunity) => (
                  <tr key={opportunity.id} className="align-top hover:bg-stone-50/70">
                    <td className="border-b border-stone-100 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpen(opportunity)}
                        className="block max-w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950"
                      >
                        <span className="block font-semibold text-stone-950 hover:underline">
                          {opportunity.clientName}
                        </span>
                        <span className="block text-[13px] text-stone-600">{opportunity.opportunityName}</span>
                      </button>
                    </td>
                    <td className="border-b border-stone-100 px-4 py-3">
                      <StageSelect opportunity={opportunity} onMove={onMove} />
                    </td>
                    <td className="border-b border-stone-100 px-4 py-3 text-right">
                      <FeeCell opportunity={opportunity} />
                    </td>
                    <td className="border-b border-stone-100 px-4 py-3 text-right tabular-nums">
                      {opportunity.probability}%
                    </td>
                    <td className="border-b border-stone-100 px-4 py-3 text-stone-800">
                      {crmDisplayName(opportunity.seller)}
                    </td>
                    <td className="border-b border-stone-100 px-4 py-3">
                      <FollowUpCell followUp={describeFollowUp(opportunity, today)} />
                    </td>
                    <td className="border-b border-stone-100 px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpen(opportunity)}
                        aria-label={`Abrir ${opportunity.opportunityName}, cliente ${opportunity.clientName}`}
                        className="h-9 rounded-lg border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950"
                      >
                        Abrir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-200 bg-white md:hidden">
            {pageRows.map((opportunity) => (
              <li key={opportunity.id} className="space-y-2 px-4 py-3">
                <button
                  type="button"
                  onClick={() => onOpen(opportunity)}
                  aria-label={`Abrir ${opportunity.opportunityName}, cliente ${opportunity.clientName}`}
                  className="flex w-full items-start justify-between gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-stone-950">{opportunity.clientName}</span>
                    <span className="block text-[13px] text-stone-600">{opportunity.opportunityName}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-stone-500" />
                </button>
                <div className="flex items-start justify-between gap-3">
                  <StageSelect opportunity={opportunity} onMove={onMove} />
                  <div className="text-right text-sm">
                    <FeeCell opportunity={opportunity} />
                  </div>
                </div>
                <div className="flex items-start justify-between gap-3 text-sm">
                  <FollowUpCell followUp={describeFollowUp(opportunity, today)} />
                  <span className="shrink-0 text-[13px] text-stone-600">{crmDisplayName(opportunity.seller)}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-stone-300 bg-white px-5 py-12 text-center">
          <SearchX size={28} className="text-stone-500" aria-hidden="true" />
          <h2 className="font-semibold text-stone-900">Nenhuma oportunidade encontrada</h2>
          <p className="text-sm text-stone-600">Ajuste a busca e os filtros acima.</p>
          {quickFilter !== "all" && (
            <button
              type="button"
              onClick={() => changeQuickFilter("all")}
              className="mt-1 text-sm font-semibold text-stone-900 underline"
            >
              Mostrar todas
            </button>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
          <p aria-live="polite">
            {rows.length} {rows.length === 1 ? "oportunidade" : "oportunidades"}, ordenadas pela próxima ação.
            {openFee && ` Fee em aberto: ${openFee}.`}
            {withoutFee > 0 && ` ${withoutFee} sem fee informado.`}
          </p>
          <nav aria-label="Paginação de oportunidades" className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              Por página
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-stone-300 bg-white px-2 text-stone-900"
              >
                {[10, 20, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <span className="tabular-nums">
              {firstIndex + 1}–{Math.min(firstIndex + pageSize, rows.length)} de {rows.length}
            </span>
            <button
              type="button"
              onClick={() => setPage(currentPage - 1)}
              disabled={currentPage === 1}
              aria-label="Página anterior"
              className="rounded-lg border border-stone-300 bg-white p-2 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setPage(currentPage + 1)}
              disabled={currentPage === pageCount}
              aria-label="Próxima página"
              className="rounded-lg border border-stone-300 bg-white p-2 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </nav>
        </div>
      )}
    </section>
  );
}

function FeeCell({ opportunity }: { opportunity: Opportunity }) {
  const fee = opportunityFee(opportunity);
  const currency = opportunityCurrency(opportunity);
  return (
    <>
      <span
        className={`block whitespace-nowrap ${fee === null ? "italic text-stone-600" : "font-semibold tabular-nums text-stone-950"}`}
      >
        {fee === null ? "Não informado" : formatMoney(fee, currency)}
      </span>
      <span className="block whitespace-nowrap text-xs tabular-nums text-stone-600">
        Bruto {formatMoney(opportunity.value, currency)}
      </span>
    </>
  );
}

function FollowUpCell({ followUp }: { followUp: FollowUp }) {
  return (
    <div className="min-w-0">
      <p className={`font-semibold ${followUp.needsAction ? "text-amber-800" : "text-stone-900"}`}>{followUp.date}</p>
      <p className="line-clamp-2 text-[13px] text-stone-600">{followUp.text}</p>
      {followUp.overdue && <p className="text-xs font-semibold text-amber-800">{followUp.overdue}</p>}
      {followUp.stalled && <p className="text-xs text-stone-600">{followUp.stalled}</p>}
    </div>
  );
}
