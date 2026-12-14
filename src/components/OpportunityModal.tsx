import { CalendarDays, Edit3, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BUSINESS_UNITS } from "../constants";
import { loadOpportunityHistory } from "../services/opportunityRepository";
import type {
  BusinessUnit,
  ClientDraft,
  ClientOption,
  CurrentUser,
  Currency,
  FunnelStage,
  OfficialSalesSegment,
  Opportunity,
  OpportunityHistory,
  OptionLists,
} from "../types";
import { stalledDays } from "../utils/metrics";
import { formatMoney, opportunityCurrency, opportunityFee } from "../utils/money";
import { AddOpportunityForm } from "./AddOpportunityForm";
import { Modal } from "./Modal";

interface OpportunityModalProps {
  opportunity: Opportunity | null;
  mode: "view" | "edit" | "create";
  initialStage?: FunnelStage;
  onClose: () => void;
  onEdit: () => void;
  onSave: (opportunity: Opportunity) => Promise<void>;
  onDelete: (opportunity: Opportunity) => void;
  optionLists: OptionLists;
  onAddOption: (type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) => Promise<void>;
  onAddClient: (client: ClientDraft) => Promise<ClientOption>;
  onDeleteOption: (type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) => Promise<void>;
  currentUser: CurrentUser;
  selectedBusinessUnit: BusinessUnit;
  canEdit: boolean;
  defaultCurrency?: Currency;
}

export function OpportunityModal({
  opportunity,
  mode,
  initialStage,
  onClose,
  onEdit,
  onSave,
  onDelete,
  optionLists,
  onAddOption,
  onAddClient,
  onDeleteOption,
  currentUser,
  selectedBusinessUnit,
  canEdit,
  defaultCurrency,
}: OpportunityModalProps) {
  const [history, setHistory] = useState<OpportunityHistory[]>([]);
  const isClosed = opportunity?.stage.startsWith("Fechado") ?? false;

  useEffect(() => {
    if (mode === "view" && opportunity) {
      loadOpportunityHistory(opportunity.id)
        .then(setHistory)
        .catch(() => setHistory([]));
    }
  }, [mode, opportunity]);

  if (!opportunity && mode !== "create") {
    return null;
  }

  return (
    <Modal
      onClose={onClose}
      ariaLabel={mode === "create" ? "Nova oportunidade" : (opportunity?.clientName ?? "Detalhes da oportunidade")}
      panelClassName="h-full w-full overflow-y-auto bg-white p-5 shadow-soft sm:max-w-2xl"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-signal-600">
            {mode === "create" ? "Nova oportunidade" : opportunity?.stage}
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ocean-950">
            {mode === "create" ? "Adicionar oportunidade" : opportunity?.clientName}
          </h2>
        </div>
        <button onClick={onClose} className="rounded-lg border border-ocean-100 p-2 text-ocean-500 hover:bg-tide-50">
          <X size={20} />
        </button>
      </div>

      {mode === "view" && opportunity ? (
        <div className="space-y-5">
          <div className="rounded-xl bg-ocean-950 p-4 text-white">
            <p className="text-sm text-ocean-200">{opportunity.opportunityName}</p>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-ocean-200">Receita Atlantic (fee)</p>
                <strong className="font-display text-3xl font-semibold tabular-nums">
                  {opportunityFee(opportunity) === null
                    ? "Não informado"
                    : formatMoney(opportunityFee(opportunity)!, opportunityCurrency(opportunity))}
                </strong>
                <p className="mt-2 text-sm text-ocean-200">
                  Bruto: {formatMoney(opportunity.value, opportunityCurrency(opportunity))}
                </p>
              </div>
              <span className="rounded-full bg-signal-500/20 px-3 py-1 text-sm font-semibold text-signal-200">
                {opportunity.probability}% forecast
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-ocean-100 p-4">
            <p className="mb-3 text-xs font-semibold text-ocean-500">Movimentações registradas</p>
            <div className="space-y-2">
              {history.length ? (
                history.map((item) => (
                  <p key={item.id} className="text-sm text-ocean-600">
                    <span className="font-semibold text-ocean-800">{item.changedByName}</span> moveu de{" "}
                    <span className="font-semibold">{item.fromStage || "sem etapa"}</span> para{" "}
                    <span className="font-semibold">{item.toStage}</span> em {formatDateTime(item.changedAt)}
                  </p>
                ))
              ) : (
                <p className="text-sm text-ocean-300">Nenhuma movimentação registrada ainda.</p>
              )}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Info label="Vendedor" value={opportunity.seller} />
            <Info label="Base operacional" value={businessUnitLabel(opportunity.businessUnit)} />
            <Info label="Segmento" value={opportunity.segment} />
            <Info label="Serviço" value={opportunity.service} />
            <Info label="Prioridade" value={opportunity.priority} />
            <Info label="Origem" value={opportunity.source} />
            <Info label="Tipo de lead" value={opportunity.leadType} />
            <Info label="Temperatura" value={opportunity.temperature} />
            {!isClosed ? <Info label="Tempo parado" value={`${stalledDays(opportunity)} dias`} /> : null}
            <Info label="Entrada" value={formatDate(opportunity.enteredAt)} />
            <Info label="Última interação" value={formatDate(opportunity.lastInteractionAt)} />
            {isClosed && opportunity.closedAt ? (
              <Info label="Fechamento" value={formatDate(opportunity.closedAt)} />
            ) : null}
            {!isClosed ? (
              <Info
                label="Próxima ação"
                value={opportunity.nextActionDate ? formatDate(opportunity.nextActionDate) : "-"}
              />
            ) : null}
            {opportunity.lossReason ? <Info label="Motivo da perda" value={opportunity.lossReason} /> : null}
          </div>
          {!isClosed ? (
            <div className="rounded-xl border border-ocean-100 p-4">
              <p className="text-xs font-semibold text-ocean-500">Próximo passo</p>
              <p className="mt-2 text-sm text-ocean-700">{opportunity.nextStep}</p>
            </div>
          ) : null}
          <div className="rounded-xl border border-ocean-100 p-4">
            <p className="mb-3 text-xs font-semibold text-ocean-500">Histórico do funil</p>
            <div className="space-y-2">
              {Object.entries(opportunity.stageHistory).map(([stage, date]) => (
                <p key={stage} className="flex items-center gap-2 text-sm text-ocean-600">
                  <CalendarDays size={15} />
                  <span className="font-semibold text-ocean-800">{stage}</span>
                  <span>{formatDate(date ?? "")}</span>
                </p>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {canEdit ? (
              <button
                onClick={onEdit}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ocean-950 px-4 py-3 text-sm font-semibold text-white hover:bg-ocean-800"
              >
                <Edit3 size={17} />
                Editar oportunidade
              </button>
            ) : null}
            {currentUser.role === "manager" || currentUser.role === "admin" ? (
              <button
                onClick={() => onDelete(opportunity)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-rust-500/30 bg-rust-50 px-4 py-3 text-sm font-semibold text-rust-500"
              >
                <Trash2 size={17} />
                Excluir oportunidade
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <AddOpportunityForm
          initial={mode === "edit" ? opportunity : null}
          initialStage={initialStage}
          onSubmit={onSave}
          onCancel={onClose}
          optionLists={optionLists}
          onAddOption={onAddOption}
          onAddClient={onAddClient}
          onDeleteOption={onDeleteOption}
          currentUser={currentUser}
          selectedBusinessUnit={selectedBusinessUnit}
          defaultCurrency={defaultCurrency}
        />
      )}
    </Modal>
  );
}

function businessUnitLabel(value: BusinessUnit) {
  return BUSINESS_UNITS.find((unit) => unit.id === value)?.label ?? value;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-ocean-100 bg-tide-50 p-3">
      <p className="text-xs font-semibold text-ocean-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-ocean-800">{value}</p>
    </div>
  );
}

function formatDate(value: string) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR") : "-";
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}
