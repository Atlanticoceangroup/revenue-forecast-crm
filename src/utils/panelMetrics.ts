import { OPEN_STAGES } from "../constants";
import type { Currency, FunnelStage, LossReason, Opportunity } from "../types";
import { isFormerSeller } from "./crmDisplayName";
import { closedWithin, daysBetween, isOpenOpportunity, stageConversion } from "./metrics";
import { CURRENCIES, formatMoney, opportunityCurrency, opportunityFee } from "./money";
import { isStalled } from "./opportunityStatus";

// Valores por moeda, sem conversão cambial. Só entram moedas com fee informado.
export type CurrencyAmounts = Partial<Record<Currency, number>>;

export const CURRENCY_ORDER: Currency[] = CURRENCIES.map((item) => item.code);

function round(value: number) {
  return Math.round(value * 100) / 100;
}

export function sumByCurrency(opportunities: Opportunity[]): CurrencyAmounts {
  const totals: CurrencyAmounts = {};
  for (const opportunity of opportunities) {
    const fee = opportunityFee(opportunity);
    if (fee === null) continue;
    const currency = opportunityCurrency(opportunity);
    totals[currency] = round((totals[currency] ?? 0) + fee);
  }
  return totals;
}

export function currencySentence(amounts: CurrencyAmounts) {
  return CURRENCY_ORDER.filter((currency) => amounts[currency])
    .map((currency) => formatMoney(amounts[currency]!, currency))
    .join(", ");
}

export function addAmounts(list: CurrencyAmounts[]): CurrencyAmounts {
  const totals: CurrencyAmounts = {};
  for (const amounts of list) {
    for (const currency of CURRENCY_ORDER) {
      if (amounts[currency] !== undefined) totals[currency] = round((totals[currency] ?? 0) + amounts[currency]!);
    }
  }
  return totals;
}

// Mês vazio: fechadas em qualquer mês.
export function closedInMonth(opportunity: Opportunity, month: string) {
  return !isOpenOpportunity(opportunity) && closedWithin(opportunity, month);
}

// Meses que aparecem no filtro: o mês atual e todo mês com algum fechamento, do mais recente ao mais antigo.
export function closingMonths(opportunities: Opportunity[], today: string) {
  const months = new Set([today.slice(0, 7)]);
  for (const opportunity of opportunities) {
    if (!isOpenOpportunity(opportunity) && opportunity.closedAt) months.add(opportunity.closedAt.slice(0, 7));
  }
  return [...months].sort().reverse();
}

export interface SellerSummary {
  seller: string;
  openCount: number;
  openFee: CurrencyAmounts;
  openWithoutFee: number;
  stalled: number;
  won: number;
  lost: number;
  wonFee: CurrencyAmounts;
}

// Uma linha por vendedor do time atual. Quem saiu da empresa fica fora, como nos rankings.
export function summarizeBySeller(opportunities: Opportunity[], month: string): SellerSummary[] {
  const bySeller = new Map<string, Opportunity[]>();
  for (const opportunity of opportunities) {
    if (isFormerSeller(opportunity.seller)) continue;
    bySeller.set(opportunity.seller, [...(bySeller.get(opportunity.seller) ?? []), opportunity]);
  }
  return [...bySeller]
    .map(([seller, items]) => {
      const open = items.filter(isOpenOpportunity);
      const won = items.filter((item) => item.stage === "Fechado - Ganhou" && closedInMonth(item, month));
      const lost = items.filter((item) => item.stage === "Fechado - Perdido" && closedInMonth(item, month));
      return {
        seller,
        openCount: open.length,
        openFee: sumByCurrency(open),
        openWithoutFee: open.filter((item) => opportunityFee(item) === null).length,
        stalled: open.filter(isStalled).length,
        won: won.length,
        lost: lost.length,
        wonFee: sumByCurrency(won),
      };
    })
    .filter((row) => row.openCount || row.won || row.lost)
    .sort((a, b) => b.won - a.won || b.openCount - a.openCount || a.seller.localeCompare(b.seller, "pt-BR"));
}

export interface StageSummary {
  stage: FunnelStage;
  openCount: number;
  openFee: CurrencyAmounts;
  stalled: number;
  // Parte das oportunidades que passaram por esta etapa e chegaram à seguinte. null = ninguém passou.
  advanced: number | null;
}

export function summarizeByStage(opportunities: Opportunity[]): StageSummary[] {
  return OPEN_STAGES.map((stage) => {
    const open = opportunities.filter((item) => isOpenOpportunity(item) && item.stage === stage);
    const entered = opportunities.some((item) => item.stageHistory[stage]);
    return {
      stage,
      openCount: open.length,
      openFee: sumByCurrency(open),
      stalled: open.filter(isStalled).length,
      advanced: entered ? stageConversion(opportunities, stage) : null,
    };
  });
}

export interface LossSummary {
  reason: LossReason | "não informado";
  count: number;
  fee: CurrencyAmounts;
}

export function summarizeLossReasons(opportunities: Opportunity[], month: string): LossSummary[] {
  const byReason = new Map<LossSummary["reason"], Opportunity[]>();
  for (const opportunity of opportunities) {
    if (opportunity.stage !== "Fechado - Perdido" || !closedInMonth(opportunity, month)) continue;
    const reason = opportunity.lossReason ?? "não informado";
    byReason.set(reason, [...(byReason.get(reason) ?? []), opportunity]);
  }
  return [...byReason]
    .map(([reason, items]) => ({ reason, count: items.length, fee: sumByCurrency(items) }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason, "pt-BR"));
}

// Dias entre a entrada no funil e o fechamento, das fechadas no mês (ou em todos os meses).
export function averageCycleDays(opportunities: Opportunity[], month: string) {
  const closed = opportunities.filter((item) => closedInMonth(item, month) && item.enteredAt && item.closedAt);
  if (!closed.length) return null;
  return closed.reduce((sum, item) => sum + daysBetween(item.enteredAt, item.closedAt), 0) / closed.length;
}

export function monthLabel(month: string) {
  if (!month) return "todos os meses";
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return new Date(year, monthNumber - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}
