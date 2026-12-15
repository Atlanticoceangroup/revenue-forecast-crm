import type { FunnelStage, Opportunity } from "../types";
import { daysBetween, isOpenOpportunity, stalledDays } from "./metrics";
import { opportunityFee } from "./money";

// Filtros rápidos da lista: cada um responde "o que eu preciso fazer agora?".
export type QuickFilter = "all" | "overdue" | "noNextAction" | "stalled" | "noFee" | "closed";

export const QUICK_FILTERS: { id: QuickFilter; label: string; needsAction: boolean }[] = [
  { id: "all", label: "Todas", needsAction: false },
  { id: "overdue", label: "Atrasadas", needsAction: true },
  { id: "noNextAction", label: "Sem próxima ação", needsAction: true },
  { id: "stalled", label: "Sem interação há +7 dias", needsAction: true },
  { id: "noFee", label: "Sem fee", needsAction: true },
  { id: "closed", label: "Fechadas no mês", needsAction: false },
];

export const STALLED_AFTER_DAYS = 7;

// Mesmo critério do indicador "Sem próxima ação" do painel.
export function hasNextAction(opportunity: Opportunity) {
  return Boolean(opportunity.nextActionDate) && !opportunity.nextStep.toLowerCase().includes("sem próxima ação");
}

export function overdueDays(opportunity: Opportunity, today: string) {
  if (!isOpenOpportunity(opportunity) || !hasNextAction(opportunity)) return 0;
  const date = opportunity.nextActionDate!;
  return date < today ? daysBetween(date, today) : 0;
}

export function isStalled(opportunity: Opportunity) {
  return isOpenOpportunity(opportunity) && stalledDays(opportunity) > STALLED_AFTER_DAYS;
}

export function matchesQuickFilter(opportunity: Opportunity, filter: QuickFilter, today: string) {
  const open = isOpenOpportunity(opportunity);
  switch (filter) {
    case "overdue":
      return overdueDays(opportunity, today) > 0;
    case "noNextAction":
      return open && !hasNextAction(opportunity);
    case "stalled":
      return isStalled(opportunity);
    case "noFee":
      return opportunityFee(opportunity) === null;
    case "closed":
      return !open;
    default:
      return true;
  }
}

// Atrasadas primeiro, depois as sem próxima ação, depois as próximas por data; fechadas por último.
function followUpRank(opportunity: Opportunity, today: string) {
  if (!isOpenOpportunity(opportunity)) return 3;
  if (!hasNextAction(opportunity)) return 1;
  return opportunity.nextActionDate! < today ? 0 : 2;
}

export function sortForFollowUp(opportunities: Opportunity[], today: string) {
  return [...opportunities].sort((a, b) => {
    const rank = followUpRank(a, today) - followUpRank(b, today);
    if (rank) return rank;
    const group = followUpRank(a, today);
    const byDate =
      group === 3
        ? (b.closedAt ?? "").localeCompare(a.closedAt ?? "")
        : group === 1
          ? a.lastInteractionAt.localeCompare(b.lastInteractionAt)
          : (a.nextActionDate ?? "").localeCompare(b.nextActionDate ?? "");
    return byDate || a.clientName.localeCompare(b.clientName, "pt-BR");
  });
}

export interface FollowUp {
  date: string;
  needsAction: boolean;
  text: string;
  overdue: string;
  stalled: string;
}

export function describeFollowUp(opportunity: Opportunity, today: string): FollowUp {
  if (!isOpenOpportunity(opportunity)) {
    const result =
      opportunity.stage === "Fechado - Ganhou"
        ? "Ganha"
        : `Perdida${opportunity.lossReason ? `: ${opportunity.lossReason}` : ""}`;
    return {
      date: opportunity.closedAt ? `Fechada em ${formatDay(opportunity.closedAt)}` : "Fechada sem data",
      needsAction: false,
      text: result,
      overdue: "",
      stalled: "",
    };
  }
  const late = overdueDays(opportunity, today);
  const idle = stalledDays(opportunity);
  const next = hasNextAction(opportunity);
  return {
    date: next ? formatDay(opportunity.nextActionDate!) : "Sem próxima ação",
    needsAction: !next || late > 0,
    text: next ? opportunity.nextStep : "Defina o próximo passo",
    overdue: late > 0 ? `Atrasada há ${pluralDays(late)}` : "",
    stalled: idle > STALLED_AFTER_DAYS ? `Sem interação há ${pluralDays(idle)}` : "",
  };
}

export function stageTone(stage: FunnelStage) {
  if (stage === "Fechado - Ganhou") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (stage === "Fechado - Perdido") return "border-red-200 bg-red-50 text-red-800";
  if (stage === "Proposta Enviada" || stage === "Negociação") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-stone-200 bg-stone-50 text-stone-700";
}

export function formatDay(value?: string) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR") : "";
}

export function pluralDays(days: number) {
  return `${days} ${days === 1 ? "dia" : "dias"}`;
}
