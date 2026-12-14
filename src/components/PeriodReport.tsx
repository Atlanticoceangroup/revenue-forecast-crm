import { useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import type { BusinessUnit, Opportunity } from "../types";
import {
  calculatePeriodReport,
  opportunityReportDate,
  periodChange,
  REPORT_CRITERIA,
  reportOpportunities,
} from "../utils/periodMetrics";
import type { ReportCriterion } from "../utils/periodMetrics";
import { rangeLabel, reportToday, resolveReportRanges, shortDate } from "../utils/reportingPeriod";
import type { DateRange, PeriodPreset, ReportRanges } from "../utils/reportingPeriod";
import { formatMoney, opportunityCurrency, opportunityFee } from "../utils/money";
import { exportPeriodWorkbook } from "../utils/exportWorkbook";

interface PeriodReportProps {
  opportunities: Opportunity[];
  businessUnit: BusinessUnit;
  generatedBy: string;
  canExport: boolean;
}

export function PeriodReport({ opportunities, businessUnit, generatedBy, canExport }: PeriodReportProps) {
  const [today] = useState(reportToday);
  const [preset, setPreset] = useState<PeriodPreset>("thisWeek");
  const [custom, setCustom] = useState<DateRange>(() => resolveReportRanges("thisWeek", today).current);
  const [criterion, setCriterion] = useState<ReportCriterion>("proposal");
  const [pagination, setPagination] = useState({ key: "", page: 1 });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const exportingRef = useRef(false);
  let ranges: ReportRanges | null = null;
  let error = "";
  try {
    ranges = resolveReportRanges(preset, today, custom);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : "Confira o período.";
  }
  const start = ranges?.current.start;
  const end = ranges?.current.end;
  const previousStart = ranges?.previous.start;
  const previousEnd = ranges?.previous.end;
  const report = useMemo(
    () =>
      start && end && previousStart && previousEnd
        ? calculatePeriodReport(opportunities, {
            current: { start, end },
            previous: { start: previousStart, end: previousEnd },
          })
        : null,
    [opportunities, start, end, previousStart, previousEnd],
  );
  const details = useMemo(
    () => (start && end ? reportOpportunities(opportunities, { start, end }, criterion) : []),
    [opportunities, start, end, criterion],
  );
  const pageKey = `${start}:${end}:${criterion}`;
  const pageCount = Math.max(1, Math.ceil(details.length / 10));
  const page = Math.min(pagination.key === pageKey ? pagination.page : 1, pageCount);
  const dates = preset === "custom" ? custom : ranges!.current;

  async function exportReport() {
    if (!ranges || !canExport || exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    setExportError("");
    try {
      await exportPeriodWorkbook({ opportunities, businessUnit, generatedBy, ranges, criterion });
    } catch {
      setExportError("Não foi possível gerar o relatório. Tente novamente.");
    } finally {
      exportingRef.current = false;
      setExporting(false);
    }
  }

  return (
    <section aria-labelledby="period-report-title" className="mx-auto max-w-[1800px] px-4 pt-5 sm:px-6">
      <div className="rounded-xl border border-ocean-100 bg-white p-4 shadow-soft sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="period-report-title" className="font-display text-lg font-semibold text-ocean-950">
              Relatório por período
            </h2>
            <p className="mt-1 text-sm text-ocean-500">
              Criação, propostas e fechamentos por suas respectivas datas. Considera a base e os filtros de vendedor,
              etapa, segmento, serviço e busca acima.
            </p>
          </div>
          {canExport && (
            <button
              type="button"
              disabled={!ranges || exporting}
              onClick={() => void exportReport()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-ocean-200 px-3 text-sm font-semibold text-ocean-700 disabled:opacity-50"
            >
              <Download size={16} aria-hidden="true" />
              {exporting ? "Gerando..." : "Exportar este relatório"}
            </button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-ocean-600">
            Período
            <select
              value={preset}
              onChange={(event) => {
                setPreset(event.target.value as PeriodPreset);
                setExportError("");
              }}
              className="mt-1 block min-h-10 rounded-lg border border-ocean-200 bg-white px-3 text-sm"
            >
              <option value="thisWeek">Esta semana</option>
              <option value="lastWeek">Semana passada</option>
              <option value="thisMonth">Este mês</option>
              <option value="custom">Personalizado</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-ocean-600">
            De
            <input
              type="date"
              value={dates.start}
              onChange={(event) => {
                setCustom({ ...dates, start: event.target.value });
                setPreset("custom");
                setExportError("");
              }}
              className="mt-1 block min-h-10 rounded-lg border border-ocean-200 px-3 text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-ocean-600">
            Até
            <input
              type="date"
              value={dates.end}
              onChange={(event) => {
                setCustom({ ...dates, end: event.target.value });
                setPreset("custom");
                setExportError("");
              }}
              className="mt-1 block min-h-10 rounded-lg border border-ocean-200 px-3 text-sm"
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-rust-500">
            {error}
          </p>
        )}
        {exportError && (
          <p role="alert" className="mt-3 text-sm font-semibold text-rust-500">
            {exportError}
          </p>
        )}
        {report && ranges && (
          <>
            <p className="mt-3 text-xs text-ocean-400">
              Atual: {rangeLabel(ranges.current)} · Comparação: {rangeLabel(ranges.previous)}. Esta semana e este mês
              vão até hoje; a comparação usa os mesmos dias da semana ou do mês anterior. No personalizado, usa os dias
              imediatamente anteriores de mesma duração. Fuso: São Paulo.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-5">
              {(
                [
                  ["created", "Oportunidades criadas"],
                  ["proposals", "Propostas enviadas"],
                  ["won", "Ganhas"],
                  ["lost", "Perdidas"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="rounded-lg bg-tide-50 p-3">
                  <h3 className="text-xs font-semibold text-ocean-600">{label}</h3>
                  <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-ocean-950">
                    {report.current.counts[key]}
                  </p>
                  <p className="mt-1 text-xs text-ocean-400">
                    {comparisonLabel(report.current.counts[key], report.previous.counts[key])}
                  </p>
                </div>
              ))}
              <div className="rounded-lg bg-tide-50 p-3">
                <h3 className="text-xs font-semibold text-ocean-600">Win rate dos fechamentos</h3>
                <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-ocean-950">
                  {Math.round(report.current.winRate * 100)}%
                </p>
                <p className="mt-1 text-xs text-ocean-400">
                  {Math.round(report.previous.winRate * 100)}% antes ·{" "}
                  {signed(Math.round((report.current.winRate - report.previous.winRate) * 100))} p.p.
                </p>
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="mb-2 text-left font-semibold text-ocean-800">
                  Valores por moeda — atual e anterior
                </caption>
                <thead className="border-b border-ocean-100 text-xs text-ocean-500">
                  <tr>
                    <th scope="col" className="p-2">
                      Moeda
                    </th>
                    <th scope="col" className="p-2">
                      Bruto das propostas
                    </th>
                    <th scope="col" className="p-2">
                      Fee das propostas
                    </th>
                    <th scope="col" className="p-2">
                      Fee ganho
                    </th>
                    <th scope="col" className="p-2">
                      Fee perdido
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.byCurrency.map((group) => (
                    <tr key={group.currency} className="border-b border-ocean-50 align-top">
                      <th scope="row" className="p-2">
                        {group.currency}
                      </th>
                      {(
                        [
                          ["proposedGross", null],
                          ["proposedFee", "missingProposedFee"],
                          ["wonFee", "missingWonFee"],
                          ["lostFee", "missingLostFee"],
                        ] as const
                      ).map(([key, missing]) => (
                        <td key={key} className="min-w-40 p-2">
                          <p className="font-semibold">{formatMoney(group.current[key], group.currency)}</p>
                          <p className="mt-1 text-xs text-ocean-400">
                            Antes: {formatMoney(group.previous[key], group.currency)}
                          </p>
                          <p className="mt-1 text-xs text-ocean-400">
                            Variação: {formatMoney(group.current[key] - group.previous[key], group.currency)}
                          </p>
                          {missing && (group.current[missing] > 0 || group.previous[missing] > 0) && (
                            <p className="mt-1 text-xs text-brass-600">
                              Parcial: {group.current[missing]} sem fee no atual; {group.previous[missing]} no anterior.
                            </p>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {!report.byCurrency.length && (
                    <tr>
                      <td colSpan={5} className="p-3 text-ocean-500">
                        Nenhuma atividade registrada nos dois períodos.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <details className="mt-4 rounded-lg border border-ocean-100 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-ocean-700">Evolução por semana</summary>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Atividades por semana no período atual</caption>
                  <thead className="text-xs text-ocean-500">
                    <tr>
                      {["Semana", "Criadas", "Propostas", "Ganhas", "Perdidas"].map((label) => (
                        <th key={label} scope="col" className="p-2">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.weekly.map((week) => (
                      <tr key={week.start} className="border-t border-ocean-50">
                        <th scope="row" className="whitespace-nowrap p-2 font-normal">
                          {rangeLabel(week)}
                        </th>
                        {[week.created, week.proposals, week.won, week.lost].map((value, index) => (
                          <td key={index} className="p-2">
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            <details className="mt-3 rounded-lg border border-ocean-100 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-ocean-700">
                Oportunidades que compõem o relatório
              </summary>
              <label className="mt-3 block text-xs font-semibold text-ocean-600">
                Detalhar por
                <select
                  value={criterion}
                  onChange={(event) => setCriterion(event.target.value as ReportCriterion)}
                  className="ml-2 min-h-10 rounded-lg border border-ocean-200 bg-white px-3 text-sm"
                >
                  {Object.entries(REPORT_CRITERIA).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-2 text-xs text-ocean-500">
                A aba de oportunidades na exportação usa este critério: {REPORT_CRITERIA[criterion]}.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Oportunidades por {REPORT_CRITERIA[criterion]}</caption>
                  <thead className="text-xs text-ocean-500">
                    <tr>
                      {["Data", "Cliente / oportunidade", "Vendedor", "Etapa atual", "Bruto", "Fee Atlantic"].map(
                        (label) => (
                          <th key={label} scope="col" className="p-2">
                            {label}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {details.slice((page - 1) * 10, page * 10).map((opportunity) => (
                      <tr key={opportunity.id} className="border-t border-ocean-50 align-top">
                        <td className="whitespace-nowrap p-2">
                          {shortDate(opportunityReportDate(opportunity, criterion)!)}
                        </td>
                        <td className="min-w-44 p-2">
                          <p className="font-semibold">{opportunity.clientName}</p>
                          <p className="text-xs text-ocean-500">{opportunity.opportunityName}</p>
                        </td>
                        <td className="p-2">{opportunity.seller}</td>
                        <td className="p-2">{opportunity.stage}</td>
                        <td className="whitespace-nowrap p-2">
                          {formatMoney(opportunity.value, opportunityCurrency(opportunity))}
                        </td>
                        <td className="whitespace-nowrap p-2">
                          {opportunityFee(opportunity) === null
                            ? "Não informado"
                            : formatMoney(opportunityFee(opportunity)!, opportunityCurrency(opportunity))}
                        </td>
                      </tr>
                    ))}
                    {!details.length && (
                      <tr>
                        <td colSpan={6} className="p-3 text-ocean-500">
                          Nenhuma oportunidade com essa data no período.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {details.length > 0 && (
                <nav
                  aria-label="Paginação do relatório"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ocean-600"
                >
                  <p>
                    {details.length} oportunidades · Página {page} de {pageCount}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page === 1}
                      onClick={() => setPagination({ key: pageKey, page: page - 1 })}
                      className="min-h-10 rounded border border-ocean-200 px-3 disabled:opacity-40"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={page === pageCount}
                      onClick={() => setPagination({ key: pageKey, page: page + 1 })}
                      className="min-h-10 rounded border border-ocean-200 px-3 disabled:opacity-40"
                    >
                      Próxima
                    </button>
                  </div>
                </nav>
              )}
            </details>
            <div className="mt-3 space-y-1 text-xs text-ocean-500">
              <p>
                Propostas: primeira entrada registrada em “Proposta Enviada”, uma vez por oportunidade. Ganhos e perdas:
                situação e data de fechamento atuais. Valores: cotação atual, sem reconstrução de preços históricos.
              </p>
              {(report.missingCreatedDate > 0 || report.missingProposalDate > 0 || report.missingClosedDate > 0) && (
                <p className="text-brass-600">
                  Dados sem data conhecida não são estimados: {report.missingCreatedDate} sem criação;{" "}
                  {report.missingProposalDate} em proposta, negociação ou ganho sem envio registrado;{" "}
                  {report.missingClosedDate} fechadas sem data.
                </p>
              )}
              <p>O período deste relatório não altera a lista principal nem os indicadores gerais.</p>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function signed(value: number) {
  return `${value > 0 ? "+" : ""}${value}`;
}
function comparisonLabel(current: number, previous: number) {
  const change = periodChange(current, previous);
  return `${previous} antes · ${signed(change.difference)}${change.percent === null ? (current ? " · sem base percentual" : "") : ` (${signed(Math.round(change.percent * 100))}%)`}`;
}
