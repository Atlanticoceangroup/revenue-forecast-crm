import type { FunnelStage, Opportunity } from "../types";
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
