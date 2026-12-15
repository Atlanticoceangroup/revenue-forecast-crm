import { useRef, useState } from "react";
import { FUNNEL_STAGES } from "../constants";
import type { FunnelStage, Opportunity } from "../types";
import { stageTone } from "../utils/opportunityStatus";

interface StageSelectProps {
  opportunity: Opportunity;
  onMove: (id: string, stage: FunnelStage) => Promise<void>;
  disabled?: boolean;
  label?: string;
}

// Muda a etapa direto da lista ou do detalhe. Oportunidades fechadas não voltam pelo seletor.
export function StageSelect({ opportunity, onMove, disabled = false, label }: StageSelectProps) {
  const [isMoving, setIsMoving] = useState(false);
  const [error, setError] = useState("");
  const movingRef = useRef(false);
  const isClosed = opportunity.stage.startsWith("Fechado");

  async function handleChange(stage: FunnelStage) {
    if (movingRef.current || stage === opportunity.stage) return;
    movingRef.current = true;
    setIsMoving(true);
    setError("");
    try {
      await onMove(opportunity.id, stage);
    } catch {
      setError("Não foi possível salvar a etapa. Recarregue a página e tente de novo.");
    } finally {
      movingRef.current = false;
      setIsMoving(false);
    }
  }

  return (
    <div className="min-w-0" aria-busy={isMoving}>
      <select
        aria-label={label ?? `Etapa de ${opportunity.opportunityName}`}
        value={opportunity.stage}
        disabled={isClosed || isMoving || disabled}
        onChange={(event) => void handleChange(event.target.value as FunnelStage)}
        className={`h-9 w-full max-w-[13rem] truncate rounded-full border px-3 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 disabled:cursor-default disabled:opacity-100 ${stageTone(
          opportunity.stage,
        )}`}
      >
        {FUNNEL_STAGES.map((stage) => (
          <option key={stage} value={stage}>
            {stage}
          </option>
        ))}
      </select>
      {isMoving && <p className="mt-1 text-xs text-stone-600">Salvando etapa…</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
