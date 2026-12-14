import type { Opportunity } from "../types";
import { sumFees } from "./metrics";
import { CURRENCIES, opportunityCurrency, opportunityFee } from "./money";
import { assertRange, inRange, reportDate, shiftDate, weekStart } from "./reportingPeriod";
import type { DateRange, ReportRanges } from "./reportingPeriod";

export type ReportCriterion = "created" | "proposal" | "closed";
export const REPORT_CRITERIA: Record<ReportCriterion, string> = {
  created: "Criação do cadastro",
  proposal: "Primeiro envio da proposta",
  closed: "Fechamento",
};
export function opportunityReportDate(opportunity: Opportunity, criterion: ReportCriterion) {
  if (criterion === "created") return reportDate(opportunity.createdAt);
  if (criterion === "proposal") return reportDate(opportunity.stageHistory["Proposta Enviada"]);
  return opportunity.stage.startsWith("Fechado") ? reportDate(opportunity.closedAt) : undefined;
}
export function reportOpportunities(opportunities: Opportunity[], range: DateRange, criterion: ReportCriterion) {
  assertRange(range);
  return opportunities
    .filter((opportunity) => inRange(opportunityReportDate(opportunity, criterion), range))
    .sort(
      (a, b) =>
        opportunityReportDate(b, criterion)!.localeCompare(opportunityReportDate(a, criterion)!) ||
        a.clientName.localeCompare(b.clientName, "pt-BR"),
    );
}

function summarize(opportunities: Opportunity[], range: DateRange) {
  const created = reportOpportunities(opportunities, range, "created");
  const proposals = reportOpportunities(opportunities, range, "proposal");
  const closed = reportOpportunities(opportunities, range, "closed");
  const won = closed.filter((opportunity) => opportunity.stage === "Fechado - Ganhou");
  const lost = closed.filter((opportunity) => opportunity.stage === "Fechado - Perdido");
  return {
    created,
    proposals,
    won,
    lost,
    counts: { created: created.length, proposals: proposals.length, won: won.length, lost: lost.length },
    winRate: closed.length ? won.length / closed.length : 0,
  };
}
export function periodChange(current: number, previous: number) {
  return { difference: current - previous, percent: previous ? (current - previous) / Math.abs(previous) : null };
}
export function calculatePeriodReport(opportunities: Opportunity[], ranges: ReportRanges) {
  assertRange(ranges.current);
  assertRange(ranges.previous);
  const current = summarize(opportunities, ranges.current);
  const previous = summarize(opportunities, ranges.previous);
  const relevant = [
    ...current.created,
    ...current.proposals,
    ...current.won,
    ...current.lost,
    ...previous.created,
    ...previous.proposals,
    ...previous.won,
    ...previous.lost,
  ];
  const currencies = CURRENCIES.map((item) => item.code).filter((currency) =>
    relevant.some((opportunity) => opportunityCurrency(opportunity) === currency),
  );
  const byCurrency = currencies.map((currency) => {
    const values = (summary: typeof current) => {
      const proposals = summary.proposals.filter((opportunity) => opportunityCurrency(opportunity) === currency);
      const won = summary.won.filter((opportunity) => opportunityCurrency(opportunity) === currency);
      const lost = summary.lost.filter((opportunity) => opportunityCurrency(opportunity) === currency);
      return {
        proposedGross: Math.round(proposals.reduce((sum, opportunity) => sum + opportunity.value, 0) * 100) / 100,
        proposedFee: sumFees(proposals),
        wonFee: sumFees(won),
        lostFee: sumFees(lost),
        missingProposedFee: proposals.filter((opportunity) => opportunityFee(opportunity) === null).length,
        missingWonFee: won.filter((opportunity) => opportunityFee(opportunity) === null).length,
        missingLostFee: lost.filter((opportunity) => opportunityFee(opportunity) === null).length,
      };
    };
    return { currency, current: values(current), previous: values(previous) };
  });
  const weekly = [];
  for (let start = weekStart(ranges.current.start); start <= ranges.current.end; start = shiftDate(start, 7)) {
    const daysToEnd = Math.round(
      (Date.parse(`${ranges.current.end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000,
    );
    const range = {
      start: start < ranges.current.start ? ranges.current.start : start,
      end: shiftDate(start, Math.min(6, daysToEnd)),
    };
    const count = (items: Opportunity[], criterion: ReportCriterion) =>
      items.filter((opportunity) => inRange(opportunityReportDate(opportunity, criterion), range)).length;
    weekly.push({
      ...range,
      created: count(current.created, "created"),
      proposals: count(current.proposals, "proposal"),
      won: count(current.won, "closed"),
      lost: count(current.lost, "closed"),
    });
    if (range.end === ranges.current.end) break;
  }
  return {
    current,
    previous,
    byCurrency,
    weekly,
    missingCreatedDate: opportunities.filter((opportunity) => !opportunityReportDate(opportunity, "created")).length,
    missingProposalDate: opportunities.filter(
      (opportunity) =>
        ["Proposta Enviada", "Negociação", "Fechado - Ganhou"].includes(opportunity.stage) &&
        !opportunityReportDate(opportunity, "proposal"),
    ).length,
    missingClosedDate: opportunities.filter(
      (opportunity) => opportunity.stage.startsWith("Fechado") && !opportunityReportDate(opportunity, "closed"),
    ).length,
  };
}
