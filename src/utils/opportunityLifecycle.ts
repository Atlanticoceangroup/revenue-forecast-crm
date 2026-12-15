import type { FunnelStage, LossReason, Opportunity } from "../types";
import { todayIso } from "./metrics";
import { reportToday } from "./reportingPeriod";

export function opportunityLifecycle(
  initial: Opportunity | null,
  stage: FunnelStage,
  enteredAt: string,
  today = reportToday(),
) {
  const stageHistory: Opportunity["stageHistory"] = initial ? { ...initial.stageHistory } : { Prospecção: enteredAt };
  // Editing a legacy record must not manufacture dates for past events.
  if (!initial || initial.stage !== stage) stageHistory[stage] ??= today;
  return {
    stageHistory,
    closedAt: stage.startsWith("Fechado") ? (initial?.stage === stage ? initial.closedAt : today) : undefined,
  };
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
