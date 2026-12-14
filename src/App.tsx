import { useEffect, useMemo, useState } from "react";
import { DEFAULT_BUSINESS_UNIT, DEFAULT_SERVICES_BY_SEGMENT } from "./constants";
import { DashboardMetrics } from "./components/DashboardMetrics";
import { FiltersBar } from "./components/FiltersBar";
import { PeriodReport } from "./components/PeriodReport";
import { FunnelBoard } from "./components/FunnelBoard";
import { Header } from "./components/Header";
import { LoginScreen } from "./components/LoginScreen";
import { OpportunityModal } from "./components/OpportunityModal";
import { exportOpportunitiesWorkbook } from "./utils/exportWorkbook";
import {
  isSupabaseConfigured,
  lastLoadUsedFallback,
  addOption,
  addClient,
  deleteOption,
  deleteOpportunity,
  loadCurrentUser,
  loadOptionLists,
  loadOpportunities,
  persistOpportunities,
  recordStageMove,
  signIn,
  signOut,
  upsertOpportunity,
} from "./services/opportunityRepository";
import type { BusinessUnit, ClientDraft, ClientOption, CurrentUser, Filters, FunnelStage, OfficialSalesSegment, Opportunity, OptionLists } from "./types";
import { todayIso } from "./utils/metrics";
import { visibleOpportunitiesForUser } from "./utils/opportunityVisibility";
import { opportunityLifecycle } from "./utils/opportunityLifecycle";
import { reportToday } from "./utils/reportingPeriod";

function App() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [optionLists, setOptionLists] = useState<OptionLists>({
    clients: [],
    clientOptions: [],
    sellers: [],
    segments: [],
    services: [],
    servicesBySegment: DEFAULT_SERVICES_BY_SEGMENT,
  });
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [selectedBusinessUnit, setSelectedBusinessUnit] = useState<BusinessUnit>(DEFAULT_BUSINESS_UNIT);
  const [selectedMonth, setSelectedMonth] = useState(() => reportToday().slice(0, 7));
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState<Filters>({ seller: "", stage: "", segment: "", service: "", search: "" });
  const [selected, setSelected] = useState<Opportunity | null>(null);
  const [modalMode, setModalMode] = useState<"view" | "edit" | "create">("view");
  const [initialEditStage, setInitialEditStage] = useState<FunnelStage>();
  const [showOfflineFallbackWarning, setShowOfflineFallbackWarning] = useState(false);

  useEffect(() => {
    loadCurrentUser()
      .then(async (loadedUser) => {
        setCurrentUser(loadedUser);
        if (!loadedUser) return;
        setSelectedBusinessUnit(loadedUser.allowedBusinessUnits[0] ?? DEFAULT_BUSINESS_UNIT);
        const [loadedOpportunities, loadedOptions] = await Promise.all([loadOpportunities(), loadOptionLists()]);
        setOpportunities(loadedOpportunities);
        setOptionLists(loadedOptions);
        setShowOfflineFallbackWarning(lastLoadUsedFallback);
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    if (!isLoading) {
      persistOpportunities(opportunities);
    }
  }, [isLoading, opportunities]);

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

  async function handleAddOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) {
    await addOption(type, name, segment);
    const nextOptions = await loadOptionLists();
    setOptionLists(nextOptions);
  }

  async function handleAddClient(client: ClientDraft): Promise<ClientOption> {
    const createdClient = await addClient(client);
    const nextOptions = await loadOptionLists();
    setOptionLists(nextOptions);
    return createdClient;
  }

  async function handleDeleteOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) {
    await deleteOption(type, name, segment);
    const nextOptions = await loadOptionLists();
    setOptionLists(nextOptions);
  }

  async function handleLogin(email: string, password: string) {
    await signIn(email, password);
    const loadedUser = await loadCurrentUser();
    setCurrentUser(loadedUser);
    if (!loadedUser) return;
    setSelectedBusinessUnit(loadedUser.allowedBusinessUnits[0] ?? DEFAULT_BUSINESS_UNIT);
    const [loadedOpportunities, loadedOptions] = await Promise.all([loadOpportunities(), loadOptionLists()]);
    setOpportunities(loadedOpportunities);
    setOptionLists(loadedOptions);
    setShowOfflineFallbackWarning(lastLoadUsedFallback);
  }

  function handleSignOut() {
    signOut();
    setCurrentUser(null);
    setOpportunities([]);
    setSelected(null);
    setSelectedBusinessUnit(DEFAULT_BUSINESS_UNIT);
  }

  function handleBusinessUnitChange(businessUnit: BusinessUnit) {
    setSelectedBusinessUnit(businessUnit);
    setFilters((current) => ({ ...current, segment: "", service: "" }));
  }

  function handleMonthChange(month: string) {
    if (month) setSelectedMonth(month);
  }

  function canEditOpportunity(opportunity: Opportunity) {
    if (!currentUser) return false;
    const canAccessBusinessUnit = currentUser.allowedBusinessUnits.includes(opportunity.businessUnit);
    const canAccessSeller =
      currentUser.role === "manager" || currentUser.role === "admin" || opportunity.seller === currentUser.sellerName;
    return canAccessBusinessUnit && canAccessSeller;
  }

  async function handleMove(id: string, stage: FunnelStage) {
    const sourceOpportunity = opportunities.find((opportunity) => opportunity.id === id);
    if (!sourceOpportunity || sourceOpportunity.stage === stage || !currentUser || !canEditOpportunity(sourceOpportunity)) {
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
    if (!currentUser) return;
    const isCreating = modalMode === "create";
    const existing = opportunities.find((item) => item.id === opportunity.id);
    const savedOpportunity: Opportunity = {
      ...opportunity,
      createdAt: existing?.createdAt ?? opportunity.createdAt ?? (!existing ? new Date().toISOString() : undefined),
      businessUnit: existing?.businessUnit ?? selectedBusinessUnit,
      lastInteractionAt: initialEditStage && existing?.stage !== opportunity.stage ? todayIso() : opportunity.lastInteractionAt,
      seller:
        currentUser.role === "manager" || currentUser.role === "admin"
          ? opportunity.seller
          : currentUser.sellerName,
    };
    await upsertOpportunity(savedOpportunity);
    setOpportunities((current) => {
      const exists = current.some((item) => item.id === savedOpportunity.id);
      return exists
        ? current.map((item) => (item.id === savedOpportunity.id ? savedOpportunity : item))
        : [savedOpportunity, ...current];
    });
    if (existing && existing.stage !== savedOpportunity.stage) {
      await recordStageMove(savedOpportunity.id, existing.stage, savedOpportunity.stage, currentUser).catch(logHistoryError);
    }
    setSelected(isCreating ? null : savedOpportunity);
    setInitialEditStage(undefined);
    setModalMode("view");
  }

  async function handleDeleteOpportunity(opportunity: Opportunity) {
    if (currentUser?.role !== "manager" && currentUser?.role !== "admin") return;
    const confirmed = window.confirm(`Excluir a oportunidade "${opportunity.opportunityName}" de ${opportunity.clientName}?`);
    if (!confirmed) return;
    await deleteOpportunity(opportunity.id);
    setOpportunities((current) => current.filter((item) => item.id !== opportunity.id));
    setSelected(null);
    setModalMode("view");
  }

  function openCreate() {
    setSelected(null);
    setInitialEditStage(undefined);
    setModalMode("create");
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#eef3f8] px-4 py-10 text-sm font-semibold text-slate-500">
        Carregando CRM...
      </div>
    );
  }

  if (!currentUser && !isLoading) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-[#eef3f8]">
      <Header
        onAdd={openCreate}
        onExport={() => {
          if (currentUser?.role === "admin" || currentUser?.role === "manager") {
            void exportOpportunitiesWorkbook({
              opportunities: visibleOpportunities,
              businessUnit: selectedBusinessUnit,
              selectedMonth,
              generatedBy: currentUser.name,
            }).catch(() => {
              window.alert("Não foi possível gerar a planilha. Tente novamente.");
            });
          }
        }}
        storageMode={isSupabaseConfigured ? "cloud" : "local"}
        currentUser={currentUser!}
        selectedBusinessUnit={selectedBusinessUnit}
        onBusinessUnitChange={handleBusinessUnitChange}
        onSignOut={handleSignOut}
      />
      {showOfflineFallbackWarning && (
        <div className="mx-auto max-w-[1800px] px-4 pt-4 sm:px-6">
          <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            Não foi possível conectar ao Supabase agora. Exibindo dados locais, que podem estar desatualizados — evite exportar relatórios até a conexão voltar.
          </div>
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
        currentUser={currentUser!}
        selectedBusinessUnit={selectedBusinessUnit}
      />
      <PeriodReport
        opportunities={filteredOpportunities}
        businessUnit={selectedBusinessUnit}
        generatedBy={currentUser!.name}
        canExport={currentUser!.role === "admin" || currentUser!.role === "manager"}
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
        Integração pronta: configure as variáveis do Supabase em <code>.env</code> para colaboração na nuvem. A exportação de planilha
        fica restrito a administradores e gestores.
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
          onAddOption={handleAddOption}
          onAddClient={handleAddClient}
          onDeleteOption={handleDeleteOption}
          currentUser={currentUser!}
          selectedBusinessUnit={selectedBusinessUnit}
          canEdit={selected ? canEditOpportunity(selected) : true}
        />
      )}
    </div>
  );
}

function logHistoryError(error: unknown) {
  console.warn("Não foi possível registrar o histórico da movimentação.", error);
}

export default App;
