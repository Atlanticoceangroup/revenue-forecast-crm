import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { BUSINESS_UNITS, DEFAULT_BUSINESS_UNIT } from "./constants";
import { FiltersBar } from "./components/FiltersBar";
import { PeriodReport } from "./components/PeriodReport";
import { FullReports } from "./components/FullReports";
import { OpportunityList } from "./components/OpportunityList";
import { MonthlyPanel } from "./components/MonthlyPanel";
import { Header, type AppTab } from "./components/Header";
import { LoginScreen } from "./components/LoginScreen";
import { OpportunityModal } from "./components/OpportunityModal";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { LossReasonDialog } from "./components/LossReasonDialog";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { exportOpportunitiesWorkbook } from "./utils/exportWorkbook";
import {
  isSupabaseConfigured,
  lastLoadUsedFallback,
  deleteOpportunity,
  loadClientDirectory,
  loadOptionLists,
  loadOpportunities,
  persistOpportunities,
  recordStageMove,
  upsertOpportunity,
} from "./services/opportunityRepository";
import { useAuth } from "./hooks/useAuth";
import { useOptionLists } from "./hooks/useOptionLists";
import type { BusinessUnit, CurrentUser, Filters, FunnelStage, LossReason, Opportunity, OptionLists } from "./types";
import { closedWithin } from "./utils/metrics";
import { closingMonths } from "./utils/panelMetrics";
import { opportunitiesInAllowedBases, visibleOpportunitiesForUser } from "./utils/opportunityVisibility";
import { applyStageMove } from "./utils/opportunityLifecycle";
import type { QuickFilter } from "./utils/opportunityStatus";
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

  const { currentUser, isLoading, startupError, login, logout } = useAuth(loadUserData);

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
      <div className="min-h-screen bg-stone-100 px-4 py-10 text-sm font-semibold text-stone-500">Carregando CRM...</div>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLogin={login} initialError={startupError} />;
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
  const [activeTab, setActiveTab] = useState<AppTab>("list");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  // Vazio = todos os meses. O CRM abre mostrando tudo; escolher um mês é um filtro.
  const [selectedMonth, setSelectedMonth] = useState("");
  const [filters, setFilters] = useState<Filters>({ seller: "", stage: "", segment: "", service: "", search: "" });
  // Guarda só o id: depois de salvar ou mudar a etapa, o detalhe aberto mostra a versão nova.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => opportunities.find((opportunity) => opportunity.id === selectedId) ?? null,
    [opportunities, selectedId],
  );
  const [modalMode, setModalMode] = useState<"view" | "edit" | "create">("view");
  const [opportunityPendingDelete, setOpportunityPendingDelete] = useState<Opportunity | null>(null);
  const [exportError, setExportError] = useState("");
  // Oportunidade marcada como perdida na lista, esperando o motivo.
  const [pendingLossId, setPendingLossId] = useState<string | null>(null);
  const pendingLoss = opportunities.find((opportunity) => opportunity.id === pendingLossId) ?? null;
  // Aviso depois de salvar uma oportunidade em outra base, que some da base aberta.
  const [baseNotice, setBaseNotice] = useState<{ name: string; businessUnit: BusinessUnit } | null>(null);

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
        return closedWithin(opportunity, selectedMonth);
      }),
    [filteredOpportunities, selectedMonth],
  );

  function handleBusinessUnitChange(businessUnit: BusinessUnit) {
    setSelectedBusinessUnit(businessUnit);
    setBaseNotice(null);
    setFilters((current) => ({ ...current, segment: "", service: "" }));
  }

  const monthOptions = useMemo(() => closingMonths(visibleOpportunities, reportToday()), [visibleOpportunities]);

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

    // Perdida só precisa do motivo: abre a janelinha em vez do formulário inteiro.
    if (stage === "Fechado - Perdido") {
      setPendingLossId(sourceOpportunity.id);
      return;
    }
    await saveStageMove(sourceOpportunity, stage);
  }

  async function saveStageMove(source: Opportunity, stage: FunnelStage, lossReason?: LossReason) {
    const movedOpportunity = applyStageMove(source, stage, lossReason);
    await upsertOpportunity(movedOpportunity);
    setOpportunities((current) =>
      current.map((opportunity) => (opportunity.id === movedOpportunity.id ? movedOpportunity : opportunity)),
    );
    await recordStageMove(source.id, source.stage, stage, currentUser).catch(logHistoryError);
  }

  async function handleSave(opportunity: Opportunity) {
    const isCreating = modalMode === "create";
    const existing = opportunities.find((item) => item.id === opportunity.id);
    const savedOpportunity: Opportunity = {
      ...opportunity,
      createdAt: existing?.createdAt ?? opportunity.createdAt ?? (!existing ? new Date().toISOString() : undefined),
      // A base pode mudar no formulário (frete que vira marítimo e vice-versa), só para uma base liberada.
      businessUnit: currentUser.allowedBusinessUnits.includes(opportunity.businessUnit)
        ? opportunity.businessUnit
        : (existing?.businessUnit ?? selectedBusinessUnit),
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
    if (savedOpportunity.businessUnit !== selectedBusinessUnit) {
      setSelectedId(null);
      setBaseNotice({ name: savedOpportunity.opportunityName, businessUnit: savedOpportunity.businessUnit });
    } else {
      setSelectedId(isCreating ? null : savedOpportunity.id);
    }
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
    setSelectedId(null);
    setModalMode("view");
  }

  function openCreate() {
    setSelectedId(null);
    setModalMode("create");
  }

  const canExport = currentUser.role === "admin" || currentUser.role === "manager";

  function handleExport() {
    if (!canExport) return;
    void exportOpportunitiesWorkbook({
      opportunities: visibleOpportunities,
      businessUnit: selectedBusinessUnit,
      selectedMonth,
      generatedBy: currentUser.name,
    }).catch(() => {
      setExportError("Não foi possível gerar a planilha. Tente novamente.");
    });
  }

  function openDetails(opportunity: Opportunity) {
    setSelectedId(opportunity.id);
    setModalMode("view");
  }

  function showListWith(filter: QuickFilter) {
    setQuickFilter(filter);
    setActiveTab("list");
  }

  const filtersBar = (
    <FiltersBar
      filters={filters}
      onChange={setFilters}
      optionLists={optionLists}
      currentUser={currentUser}
      selectedBusinessUnit={selectedBusinessUnit}
    />
  );

  return (
    <div className="min-h-screen bg-stone-100">
      <Header
        onAdd={openCreate}
        storageMode={isSupabaseConfigured ? "cloud" : "local"}
        currentUser={currentUser}
        selectedBusinessUnit={selectedBusinessUnit}
        onBusinessUnitChange={handleBusinessUnitChange}
        onSignOut={onSignOut}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        listCount={boardOpportunities.length}
      />
      {(showOfflineFallbackWarning || exportError || baseNotice) && (
        <div className="mx-auto max-w-[1440px] space-y-3 px-4 pt-4 sm:px-6">
          {showOfflineFallbackWarning && (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
            >
              Não foi possível conectar ao Supabase agora. Exibindo dados locais, que podem estar desatualizados — evite
              exportar relatórios até a conexão voltar.
            </div>
          )}
          {baseNotice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900"
            >
              <span>
                <strong className="font-semibold">{baseNotice.name}</strong> agora está na base{" "}
                {BUSINESS_UNITS.find((unit) => unit.id === baseNotice.businessUnit)?.shortLabel}.
              </span>
              <span className="flex gap-4">
                <button
                  type="button"
                  onClick={() => handleBusinessUnitChange(baseNotice.businessUnit)}
                  className="font-semibold underline"
                >
                  Ver nessa base
                </button>
                <button type="button" onClick={() => setBaseNotice(null)} className="text-stone-600 underline">
                  Fechar
                </button>
              </span>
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
      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
        {activeTab === "list" && (
          <>
            {filtersBar}
            <OpportunityList
              key={JSON.stringify([selectedBusinessUnit, selectedMonth, filters])}
              opportunities={boardOpportunities}
              quickFilter={quickFilter}
              onQuickFilterChange={setQuickFilter}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              monthOptions={monthOptions}
              hiddenClosedCount={filteredOpportunities.length - boardOpportunities.length}
              onOpen={openDetails}
              onMove={handleMove}
              canExport={canExport}
              onExport={handleExport}
            />
          </>
        )}
        {activeTab === "panel" && (
          <MonthlyPanel
            opportunities={visibleOpportunities}
            selectedMonth={selectedMonth}
            onMonthChange={setSelectedMonth}
            monthOptions={monthOptions}
            onShowList={showListWith}
            canExport={canExport}
            onExport={handleExport}
          />
        )}
        {activeTab === "reports" && (
          <>
            {canExport && (
              <FullReports
                opportunities={opportunitiesInAllowedBases(opportunities, currentUser)}
                businessUnits={BUSINESS_UNITS.map((unit) => unit.id).filter((id) =>
                  currentUser.allowedBusinessUnits.includes(id),
                )}
                generatedBy={currentUser.name}
                loadClients={loadClientDirectory}
              />
            )}
            {filtersBar}
            <PeriodReport
              opportunities={filteredOpportunities}
              businessUnit={selectedBusinessUnit}
              generatedBy={currentUser.name}
              canExport={canExport}
            />
          </>
        )}
      </main>
      <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-xs text-stone-600 sm:px-6">
        Atlantic Ocean Services
      </footer>
      {(selected || modalMode === "create") && (
        <OpportunityModal
          opportunity={selected}
          mode={modalMode}
          onClose={() => {
            setSelectedId(null);
            setModalMode("view");
          }}
          onEdit={() => setModalMode("edit")}
          onSave={handleSave}
          onDelete={handleDeleteOpportunity}
          onMove={handleMove}
          optionLists={optionLists}
          onAddOption={onAddOption}
          onAddClient={onAddClient}
          onDeleteOption={onDeleteOption}
          currentUser={currentUser}
          selectedBusinessUnit={selectedBusinessUnit}
          canEdit={selected ? canEditOpportunity(selected) : true}
        />
      )}
      {pendingLoss && (
        <LossReasonDialog
          opportunity={pendingLoss}
          onConfirm={async (reason) => {
            await saveStageMove(pendingLoss, "Fechado - Perdido", reason);
            setPendingLossId(null);
          }}
          onCancel={() => setPendingLossId(null)}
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
