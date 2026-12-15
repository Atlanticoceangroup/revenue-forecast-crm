import { useState } from "react";
import { LOSS_REASONS } from "../constants";
import type { LossReason, Opportunity } from "../types";
import { Modal } from "./Modal";

interface LossReasonDialogProps {
  opportunity: Opportunity;
  onConfirm: (reason: LossReason) => Promise<void>;
  onCancel: () => void;
}

// Marcar como perdida direto da lista: só pede o motivo, sem abrir o formulário inteiro.
export function LossReasonDialog({ opportunity, onConfirm, onCancel }: LossReasonDialogProps) {
  const [reason, setReason] = useState<LossReason | "">(opportunity.lossReason ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setError("Escolha o motivo da perda.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onConfirm(reason);
    } catch {
      setError("Não foi possível salvar. Confira sua conexão e tente de novo.");
      setSaving(false);
    }
  }

  return (
    <Modal
      onClose={saving ? () => {} : onCancel}
      ariaLabel="Marcar como perdida"
      overlayClassName="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 px-4"
      panelClassName="w-full max-w-sm rounded-lg bg-white p-5 shadow-soft"
    >
      <form onSubmit={handleSubmit} aria-busy={saving}>
        <h2 className="text-lg font-bold text-stone-950">Marcar como perdida</h2>
        <p className="mt-1 text-sm text-stone-600">
          {opportunity.opportunityName}, de {opportunity.clientName}
        </p>
        <label className="mt-4 block text-sm font-semibold text-stone-800">
          Motivo da perda
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value as LossReason | "")}
            required
            aria-invalid={Boolean(error) && !reason}
            className="mt-1 h-10 w-full rounded-lg border border-stone-300 bg-white px-2 text-sm font-normal text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-950"
          >
            <option value="">Escolha o motivo</option>
            {LOSS_REASONS.map((item) => (
              <option key={item} value={item}>
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-100 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-stone-950 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-60"
          >
            {saving ? "Salvando…" : "Marcar como perdida"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
