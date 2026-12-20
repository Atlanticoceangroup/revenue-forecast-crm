import type { FunnelStage, LossReason, Opportunity } from "../types";
import { todayIso } from "./metrics";
import { isCalendarDate, reportToday } from "./reportingPeriod";

// closedAt: data de fechamento escolhida no formulário, para registrar cotações antigas no mês certo.
export function opportunityLifecycle(
  initial: Opportunity | null,
  stage: FunnelStage,
  enteredAt: string,
  today = reportToday(),
  closedAt?: string,
) {
  const closing = stage.startsWith("Fechado");
  const stageHistory: Opportunity["stageHistory"] = initial ? { ...initial.stageHistory } : { Prospecção: enteredAt };
  const nextClosedAt = closing ? closedAt || (initial?.stage === stage ? initial.closedAt : today) : undefined;
  // Editing a legacy record must not manufacture dates for past events.
  if (!initial || initial.stage !== stage) stageHistory[stage] ??= nextClosedAt ?? today;
  if (closing && closedAt) stageHistory[stage] = closedAt;
  return { stageHistory, closedAt: nextClosedAt };
}

// Regras da data de fechamento digitada. Um registro antigo fechado sem data pode continuar sem data.
export function closingDateError(closedAt: string, enteredAt: string, today = reportToday(), optional = false) {
  if (!closedAt) return optional ? null : "Informe a data de fechamento.";
  if (!isCalendarDate(closedAt)) return "Informe uma data de fechamento válida.";
  if (closedAt > today) return "A data de fechamento não pode ser depois de hoje.";
  if (isCalendarDate(enteredAt) && closedAt < enteredAt) {
    return "A data de fechamento não pode ser antes da entrada no funil.";
  }
  return null;
}

// Probabilidade de uma oportunidade reaberta que estava em 0% ou 100%: a mesma de uma oportunidade nova.
export const REOPENED_PROBABILITY = 15;

// Mudança de etapa feita direto na lista ou no detalhe, sem abrir o formulário.
// Ganhou vai a 100%, perdida vai a 0% com o motivo, e uma fechada pode ser reaberta.
export function applyStageMove(
  source: Opportunity,
  stage: FunnelStage,
  lossReason?: LossReason,
  interactionDay = todayIso(),
  today = reportToday(),
): Opportunity {
  const reopening = source.stage.startsWith("Fechado") && !stage.startsWith("Fechado");
  const probability =
    stage === "Fechado - Ganhou"
      ? 100
      : stage === "Fechado - Perdido"
        ? 0
        : reopening && (source.probability <= 0 || source.probability >= 100)
          ? REOPENED_PROBABILITY
          : source.probability;
  return {
    ...source,
    stage,
    probability,
    lossReason: stage === "Fechado - Perdido" ? lossReason : undefined,
    lastInteractionAt: interactionDay,
    ...opportunityLifecycle(source, stage, source.enteredAt, today),
  };
}
