import { useEffect, useState, type ReactNode } from "react";
import { Pencil, X } from "lucide-react";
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
import { crmDisplayName } from "../utils/crmDisplayName";
import { stalledDays } from "../utils/metrics";
import { formatMoney, opportunityCurrency, opportunityFee } from "../utils/money";
import { describeFollowUp, formatDay, pluralDays } from "../utils/opportunityStatus";
import { reportToday } from "../utils/reportingPeriod";
import { AddOpportunityForm } from "./AddOpportunityForm";
import { Modal } from "./Modal";
import { StageSelect } from "./StageSelect";

interface OpportunityModalProps {
  opportunity: Opportunity | null;
  mode: "view" | "edit" | "create";
  initialStage?: FunnelStage;
  onClose: () => void;
  onEdit: () => void;
  onSave: (opportunity: Opportunity) => Promise<void>;
  onDelete: (opportunity: Opportunity) => void;
  onMove: (id: string, stage: FunnelStage) => Promise<void>;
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
  onMove,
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

  const title =
    mode === "create" ? "Nova oportunidade" : mode === "edit" ? "Editar oportunidade" : opportunity!.clientName;

  return (
    <Modal
      onClose={onClose}
      ariaLabel={mode === "view" ? opportunity!.clientName : title}
      panelClassName="h-full w-full overflow-y-auto bg-white shadow-xl sm:max-w-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold leading-tight text-stone-950">{title}</h2>
          {mode !== "create" && opportunity && (
            <p className="mt-1 text-sm text-stone-600">
              {mode === "edit" ? `${opportunity.clientName}: ` : ""}
              {opportunity.opportunityName}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-300 text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {mode === "view" && opportunity ? (
        <OpportunityDetails
          opportunity={opportunity}
          history={history}
          canEdit={canEdit}
          canDelete={currentUser.role === "manager" || currentUser.role === "admin"}
          onEdit={onEdit}
          onDelete={() => onDelete(opportunity)}
          onMove={onMove}
        />
      ) : (
        <div className="p-5">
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
        </div>
      )}
    </Modal>
  );
}

function OpportunityDetails({
  opportunity,
  history,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
  onMove,
}: {
  opportunity: Opportunity;
  history: OpportunityHistory[];
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMove: (id: string, stage: FunnelStage) => Promise<void>;
}) {
  const isClosed = opportunity.stage.startsWith("Fechado");
  const currency = opportunityCurrency(opportunity);
  const fee = opportunityFee(opportunity);
  const followUp = describeFollowUp(opportunity, reportToday());
  const funnelHistory = Object.entries(opportunity.stageHistory).filter(([, date]) => date);

  return (
    <div className="divide-y divide-stone-200">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-stone-950 px-4 text-sm font-semibold text-white hover:bg-stone-800"
          >
            <Pencil size={16} aria-hidden="true" />
            Editar
          </button>
          {!isClosed && (
            <div className="flex items-center gap-2 text-sm text-stone-600">
              Mudar etapa
              <StageSelect opportunity={opportunity} onMove={onMove} label="Mudar etapa" />
            </div>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4">
        <Item label="Etapa">{opportunity.stage}</Item>
        <Item label="Fee Atlantic">
          {fee === null ? "Não informado" : formatMoney(fee, currency)}
          <span className="block text-xs font-normal text-stone-600">
            Bruto {formatMoney(opportunity.value, currency)}
          </span>
        </Item>
        <Item label="Responsável">{crmDisplayName(opportunity.seller)}</Item>
        <Item label={isClosed ? "Resultado" : "Próxima ação"}>
          <span className={followUp.needsAction ? "text-amber-800" : undefined}>{followUp.date}</span>
          <span className="block text-sm font-normal text-stone-700">{followUp.text}</span>
          {followUp.overdue && <span className="block text-xs text-amber-800">{followUp.overdue}</span>}
        </Item>
      </dl>

      <section className="px-5 py-4">
        <h3 className="mb-3 text-sm font-semibold text-stone-950">Detalhes</h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
          <Item label="Probabilidade">{opportunity.probability}%</Item>
          <Item label="Base operacional">{businessUnitLabel(opportunity.businessUnit)}</Item>
          <Item label="Segmento">{opportunity.segment}</Item>
          <Item label="Serviço">{opportunity.service}</Item>
          <Item label="Prioridade">{capitalize(opportunity.priority)}</Item>
          <Item label="Origem">{capitalize(opportunity.source)}</Item>
          <Item label="Tipo de lead">{opportunity.leadType}</Item>
          <Item label="Temperatura">{capitalize(opportunity.temperature)}</Item>
          <Item label="Entrada no funil">{formatDay(opportunity.enteredAt) || "—"}</Item>
          <Item label="Última interação">
            {formatDay(opportunity.lastInteractionAt) || "—"}
            {!isClosed && (
              <span className="block text-xs font-normal text-stone-600">
                há {pluralDays(stalledDays(opportunity))}
              </span>
            )}
          </Item>
        </dl>
      </section>

      <section className="px-5 py-4">
        <h3 className="mb-2 text-sm font-semibold text-stone-950">Movimentações registradas</h3>
        {history.length ? (
          <ul className="space-y-1.5 text-sm text-stone-700">
            {history.map((item) => (
              <li key={item.id}>
                <span className="font-semibold text-stone-900">{crmDisplayName(item.changedByName)}</span> moveu de{" "}
                {item.fromStage || "sem etapa"} para {item.toStage} em {formatDateTime(item.changedAt)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-600">Nenhuma movimentação registrada ainda.</p>
        )}
      </section>

      {funnelHistory.length > 0 && (
        <section className="px-5 py-4">
          <h3 className="mb-2 text-sm font-semibold text-stone-950">Datas no funil</h3>
          <ul className="space-y-1 text-sm text-stone-700">
            {funnelHistory.map(([stage, date]) => (
              <li key={stage} className="flex justify-between gap-4">
                <span>{stage}</span>
                <span className="tabular-nums">{formatDay(date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canDelete && (
        <div className="px-5 py-4">
          <button type="button" onClick={onDelete} className="text-sm font-semibold text-red-700 hover:underline">
            Excluir oportunidade
          </button>
        </div>
      )}
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-stone-600">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-semibold text-stone-950">{children}</dd>
    </div>
  );
}

function businessUnitLabel(value: BusinessUnit) {
  return BUSINESS_UNITS.find((unit) => unit.id === value)?.label ?? value;
}

function capitalize(value: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "—";
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}
