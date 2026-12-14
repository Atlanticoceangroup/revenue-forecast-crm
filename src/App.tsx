import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { DEFAULT_BUSINESS_UNIT } from "./constants";
import { DashboardMetrics } from "./components/DashboardMetrics";
import { FiltersBar } from "./components/FiltersBar";
import { PeriodReport } from "./components/PeriodReport";
import { FunnelBoard } from "./components/FunnelBoard";
import { Header } from "./components/Header";
import { LoginScreen } from "./components/LoginScreen";
import { OpportunityModal } from "./components/OpportunityModal";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { exportOpportunitiesWorkbook } from "./utils/exportWorkbook";
import {
  isSupabaseConfigured,
  lastLoadUsedFallback,
  deleteOpportunity,
  loadOptionLists,
  loadOpportunities,
  persistOpportunities,
  recordStageMove,
  upsertOpportunity,
} from "./services/opportunityRepository";
import { useAuth } from "./hooks/useAuth";
import { useOptionLists } from "./hooks/useOptionLists";
import type { BusinessUnit, CurrentUser, Filters, FunnelStage, Opportunity, OptionLists } from "./types";
import { todayIso } from "./utils/metrics";
import { visibleOpportunitiesForUser } from "./utils/opportunityVisibility";
import { opportunityLifecycle } from "./utils/opportunityLifecycle";
import { reportToday } from "./utils/reportingPeriod";

function App() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const optionListsState = useOptionLists();
  const [selectedBusinessUnit, setSelectedBusinessUnit] = useState<BusinessUnit>(DEFAULT_BUSINESS_UNIT);
  const [showOfflineFallbackWarning, setShowOfflineFallbackWarning] = useState(false);

  async function loadUserData(user: CurrentUser) {
    setSelectedBusinessUnit(user.allowedBusinessUnits[0] ?? DEFAULT_BUSINESS_UNIT);
    const [loadedOpportunities, loadedOptions] = await Promise.all([loadOpportunities(), loadOptionLists()]);
    setOpportunities(loadedOpportunities);
    optionListsState.setOptionLists(loadedOptions);
    setShowOfflineFallbackWarning(lastLoadUsedFallback);
  }

  const { currentUser, isLoading, login, logout } = useAuth(loadUserData);

  useEffect(() => {
    if (!isLoading) {
      persistOpportunities(opportunities);
    }
  }, [isLoading, opportunities]);

  function handleSignOut() {
    logout();
    setOpportunities([]);
    setSelectedBusinessUnit(DEFAULT_BUSINESS_UNIT);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#eef3f8] px-4 py-10 text-sm font-semibold text-slate-500">Carregando CRM...</div>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLogin={login} />;
  }

  return (
    <ErrorBoundary>
      <AuthenticatedApp
        currentUser={currentUser}
        opportunities={opportunities}
        setOpportunities={setOpportunities}
        optionLists={optionListsState.optionLists}
        onAddOption={optionListsState.handleAddOption}
        onAddClient={optionListsState.handleAddClient}
        onDeleteOption={optionListsState.handleDeleteOption}
        selectedBusinessUnit={selectedBusinessUnit}
        setSelectedBusinessUnit={setSelectedBusinessUnit}
        showOfflineFallbackWarning={showOfflineFallbackWarning}
        onSignOut={handleSignOut}
      />
    </ErrorBoundary>
  );
}

interface AuthenticatedAppProps {
  currentUser: CurrentUser;
  opportunities: Opportunity[];
  setOpportunities: Dispatch<SetStateAction<Opportunity[]>>;
  optionLists: OptionLists;
  onAddOption: ReturnType<typeof useOptionLists>["handleAddOption"];
  onAddClient: ReturnType<typeof useOptionLists>["handleAddClient"];
  onDeleteOption: ReturnType<typeof useOptionLists>["handleDeleteOption"];
  selectedBusinessUnit: BusinessUnit;
  setSelectedBusinessUnit: (businessUnit: BusinessUnit) => void;
  showOfflineFallbackWarning: boolean;
  onSignOut: () => void;
}

function AuthenticatedApp({
  currentUser,
  opportunities,
  setOpportunities,
  optionLists,
  onAddOption,
  onAddClient,
  onDeleteOption,
  selectedBusinessUnit,
  setSelectedBusinessUnit,
  showOfflineFallbackWarning,
  onSignOut,
}: AuthenticatedAppProps) {
  const [selectedMonth, setSelectedMonth] = useState(() => reportToday().slice(0, 7));
  const [filters, setFilters] = useState<Filters>({ seller: "", stage: "", segment: "", service: "", search: "" });
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [modalMode, setModalMode] = useState<"view" | "edit" | "create">("view");
  const [initialEditStage, setInitialEditStage] = useState<FunnelStage>();
  const [opportunityPendingDelete, setOpportunityPendingDelete] = useState<Opportunity | null>(null);
  const [exportError, setExportError] = useState("");

  const visibleOpportunities = useMemo(
    () => visibleOpportunitiesForUser(opportunities, currentUser, selectedBusinessUnit),
    [currentUser, opportunities, selectedBusinessUnit],
  );

  const filteredOpportunities = useMemo(() => {
    const search = filters.search.trim().toLowerCase();
    return visibleOpportunities.filter((opportunity) => {
      const matchesSeller = !filters.seller || opportunity.seller === filters.seller;
      const matchesStage = !filters.stage || opportunity.stage === filters.stage;
      const matchesSegment = !filters.segment || opportunity.segment === filters.segment;
      const matchesService = !filters.service || opportunity.service === filters.service;
      const matchesSearch =
        !search ||
        opportunity.clientName.toLowerCase().includes(search) ||
        opportunity.opportunityName.toLowerCase().includes(search) ||
        opportunity.segment.toLowerCase().includes(search) ||
        opportunity.service.toLowerCase().includes(search);
      return matchesSeller && matchesStage && matchesSegment && matchesService && matchesSearch;
    });
  }, [filters, visibleOpportunities]);

  const boardOpportunities = useMemo(
    () =>
      filteredOpportunities.filter((opportunity) => {
        if (!opportunity.stage.startsWith("Fechado")) return true;
        return opportunity.closedAt?.startsWith(selectedMonth);
      }),
    [filteredOpportunities, selectedMonth],
  );

  function handleBusinessUnitChange(businessUnit: BusinessUnit) {
    setSelectedBusinessUnit(businessUnit);
    setFilters((current) => ({ ...current, segment: "", service: "" }));
  }

  function handleMonthChange(month: string) {
    if (month) setSelectedMonth(month);
  }

  function canEditOpportunity(opportunity: Opportunity) {
    const canAccessBusinessUnit = currentUser.allowedBusinessUnits.includes(opportunity.businessUnit);
    const canAccessSeller =
      currentUser.role === "manager" || currentUser.role === "admin" || opportunity.seller === currentUser.sellerName;
    return canAccessBusinessUnit && canAccessSeller;
  }

  async function handleMove(id: string, stage: FunnelStage) {
    const sourceOpportunity = opportunities.find((opportunity) => opportunity.id === id);
    if (!sourceOpportunity || sourceOpportunity.stage === stage || !canEditOpportunity(sourceOpportunity)) {
      return;
    }

    if (stage === "Fechado - Perdido") {
      setSelected(sourceOpportunity);
      setInitialEditStage(stage);
      setModalMode("edit");
      return;
    }

    const movedOpportunity: Opportunity = {
      ...sourceOpportunity,
      stage,
      probability: stage === "Fechado - Ganhou" ? 100 : sourceOpportunity.probability,
      lossReason: undefined,
      lastInteractionAt: todayIso(),
      ...opportunityLifecycle(sourceOpportunity, stage, sourceOpportunity.enteredAt),
    };

    await upsertOpportunity(movedOpportunity);
    setOpportunities((current) =>
      current.map((opportunity) => (opportunity.id === id ? movedOpportunity : opportunity)),
    );
    await recordStageMove(id, sourceOpportunity.stage, stage, currentUser).catch(logHistoryError);
  }

  async function handleSave(opportunity: Opportunity) {
    const isCreating = modalMode === "create";
    const existing = opportunities.find((item) => item.id === opportunity.id);
    const savedOpportunity: Opportunity = {
      ...opportunity,
      createdAt: existing?.createdAt ?? opportunity.createdAt ?? (!existing ? new Date().toISOString() : undefined),
      businessUnit: existing?.businessUnit ?? selectedBusinessUnit,
      lastInteractionAt:
        initialEditStage && existing?.stage !== opportunity.stage ? todayIso() : opportunity.lastInteractionAt,
      seller:
        currentUser.role === "manager" || currentUser.role === "admin" ? opportunity.seller : currentUser.sellerName,
    };
    await upsertOpportunity(savedOpportunity);
    setOpportunities((current) => {
      const exists = current.some((item) => item.id === savedOpportunity.id);
      return exists
        ? current.map((item) => (item.id === savedOpportunity.id ? savedOpportunity : item))
        : [savedOpportunity, ...current];
    });
    if (existing && existing.stage !== savedOpportunity.stage) {
      await recordStageMove(savedOpportunity.id, existing.stage, savedOpportunity.stage, currentUser).catch(
        logHistoryError,
      );
    }
    setSelected(isCreating ? null : savedOpportunity);
    setInitialEditStage(undefined);
    setModalMode("view");
  }

  function handleDeleteOpportunity(opportunity: Opportunity) {
    if (currentUser.role !== "manager" && currentUser.role !== "admin") return;
    setOpportunityPendingDelete(opportunity);
  }

  async function confirmDeleteOpportunity() {
    if (!opportunityPendingDelete) return;
    await deleteOpportunity(opportunityPendingDelete.id);
    setOpportunities((current) => current.filter((item) => item.id !== opportunityPendingDelete.id));
    setOpportunityPendingDelete(null);
    setSelected(null);
    setModalMode("view");
  }

  function openCreate() {
    setSelected(null);
    setInitialEditStage(undefined);
    setModalMode("create");
  }

  return (
    <div className="min-h-screen bg-[#eef3f8]">
      <Header
        onAdd={openCreate}
        onExport={() => {
          if (currentUser.role === "admin" || currentUser.role === "manager") {
            void exportOpportunitiesWorkbook({
              opportunities: visibleOpportunities,
              businessUnit: selectedBusinessUnit,
              selectedMonth,
              generatedBy: currentUser.name,
            }).catch(() => {
              setExportError("Não foi possível gerar a planilha. Tente novamente.");
            });
          }
        }}
        storageMode={isSupabaseConfigured ? "cloud" : "local"}
        currentUser={currentUser}
        selectedBusinessUnit={selectedBusinessUnit}
        onBusinessUnitChange={handleBusinessUnitChange}
        onSignOut={onSignOut}
      />
      {(showOfflineFallbackWarning || exportError) && (
        <div className="mx-auto max-w-[1800px] space-y-3 px-4 pt-4 sm:px-6">
          {showOfflineFallbackWarning && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
            >
              Não foi possível conectar ao Supabase agora. Exibindo dados locais, que podem estar desatualizados — evite
              exportar relatórios até a conexão voltar.
            </div>
          )}
          {exportError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900"
            >
              {exportError}
              <button onClick={() => setExportError("")} className="shrink-0 text-red-700 underline">
                Fechar
              </button>
            </div>
          )}
        </div>
      )}
      <DashboardMetrics
        opportunities={visibleOpportunities}
        selectedMonth={selectedMonth}
        onMonthChange={handleMonthChange}
      />
      <FiltersBar
        filters={filters}
        onChange={setFilters}
        optionLists={optionLists}
        currentUser={currentUser}
        selectedBusinessUnit={selectedBusinessUnit}
      />
      <PeriodReport
        opportunities={filteredOpportunities}
        businessUnit={selectedBusinessUnit}
        generatedBy={currentUser.name}
        canExport={currentUser.role === "admin" || currentUser.role === "manager"}
      />
      <FunnelBoard
        key={JSON.stringify([selectedBusinessUnit, selectedMonth, filters])}
        opportunities={boardOpportunities}
        selectedStage={filters.stage}
        selectedMonth={selectedMonth}
        onMonthChange={handleMonthChange}
        hiddenClosedCount={filteredOpportunities.length - boardOpportunities.length}
        onOpen={(opportunity) => {
          setSelected(opportunity);
          setInitialEditStage(undefined);
          setModalMode("view");
        }}
        onMove={handleMove}
      />
      <footer className="mx-auto max-w-[1800px] px-4 pb-8 text-xs text-slate-500 sm:px-6">
        Integração pronta: configure as variáveis do Supabase em <code>.env</code> para colaboração na nuvem. A
        exportação de planilha fica restrito a administradores e gestores.
        <span className="mt-2 block font-semibold text-slate-400">
          Desenvolvido por Paulo Penna - Atlantic Ocean Services 2026
        </span>
      </footer>
      {(selected || modalMode === "create") && (
        <OpportunityModal
          opportunity={selected}
          mode={modalMode}
          initialStage={initialEditStage}
          onClose={() => {
            setSelected(null);
            setInitialEditStage(undefined);
            setModalMode("view");
          }}
          onEdit={() => setModalMode("edit")}
          onSave={handleSave}
          onDelete={handleDeleteOpportunity}
          optionLists={optionLists}
          onAddOption={onAddOption}
          onAddClient={onAddClient}
          onDeleteOption={onDeleteOption}
          currentUser={currentUser}
          selectedBusinessUnit={selectedBusinessUnit}
          canEdit={selected ? canEditOpportunity(selected) : true}
        />
      )}
      {opportunityPendingDelete && (
        <ConfirmDialog
          title="Excluir oportunidade"
          message={`Excluir a oportunidade "${opportunityPendingDelete.opportunityName}" de ${opportunityPendingDelete.clientName}?`}
          confirmLabel="Excluir"
          danger
          onConfirm={confirmDeleteOpportunity}
          onCancel={() => setOpportunityPendingDelete(null)}
        />
      )}
    </div>
  );
}

function logHistoryError(error: unknown) {
  console.warn("Não foi possível registrar o histórico da movimentação.", error);
}

export default App;
