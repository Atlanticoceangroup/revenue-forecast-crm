import { createClient } from "@supabase/supabase-js";
import { isFormerSeller } from "../utils/crmDisplayName";
import {
  BUSINESS_UNIT_SEGMENTS,
  BUSINESS_UNITS,
  DEFAULT_BUSINESS_UNIT,
  DEFAULT_SEGMENTS,
  DEFAULT_SERVICES_BY_SEGMENT,
  DEFAULT_SELLERS,
  LEGACY_SELLER_MAP,
} from "../constants";
import { mockOpportunities } from "../data/mockData";
import { validateQuotation } from "../utils/money";
import type {
  ClientDraft,
  ClientOption,
  ClientRecord,
  CurrentUser,
  FunnelStage,
  OfficialSalesSegment,
  Opportunity,
  OpportunityHistory,
  OptionLists,
  UserRole,
} from "../types";

const STORAGE_KEY = "crm-kanban-opportunities";
const OPTION_STORAGE_KEY = "crm-kanban-options";

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabaseUrl = normalizeSupabaseUrl(rawSupabaseUrl);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// O client é sempre criado, mesmo sem configuração real (com valores placeholder),
// para simplificar o módulo: toda chamada de rede já é protegida por
// `isSupabaseConfigured` antes de usar `supabase`. A indireção em `fetch` (chamando
// `globalThis.fetch` dentro de uma arrow function, em vez de referenciá-lo direto)
// permite que os testes substituam `globalThis.fetch` a qualquer momento, mesmo
// depois deste client já ter sido criado.
const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key",
  {
    global: {
      fetch: (...args: Parameters<typeof fetch>) => globalThis.fetch(...args),
    },
  },
);

// Quando o Supabase está configurado mas uma chamada falha (rede, 5xx), as
// funções de load abaixo caem para dados locais em vez de travar o app. Essa
// flag deixa esse fallback visível para a UI avisar o usuário, em vez de só
// registrar um console.warn que ninguém vê.
export let lastLoadUsedFallback = false;

function assertNoError(error: { message: string } | null, status: number): void {
  if (error) {
    throw new Error(`Erro Supabase ${status}: ${error.message}`);
  }
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function signOut() {
  await supabase.auth.signOut();
}

// Login válido no Supabase Auth, mas sem perfil em crm_users: a pessoa ainda não foi
// liberada por quem administra o CRM. O app não cria mais esse perfil sozinho, porque
// isso dava acesso automático a qualquer conta criada no projeto.
export class AccessNotGrantedError extends Error {
  constructor() {
    super("Seu acesso ao CRM ainda não foi liberado. Peça a um gestor para cadastrar seu perfil.");
    this.name = "AccessNotGrantedError";
  }
}

export async function loadCurrentUser(): Promise<CurrentUser | null> {
  const { data, error } = await supabase.auth.getUser();
  const authUser = data.user;
  if (error || !authUser?.email) return null;

  const { data: rows, error: rowsError, status } = await supabase.from("crm_users").select("*").eq("id", authUser.id);
  assertNoError(rowsError, status);
  const user = (rows as SupabaseCrmUser[] | null)?.[0];
  if (user) return fromSupabaseUser(user);

  await supabase.auth.signOut();
  throw new AccessNotGrantedError();
}

export async function loadOpportunities(): Promise<Opportunity[]> {
  if (isSupabaseConfigured) {
    try {
      const { data, error, status } = await supabase
        .from("opportunities")
        .select("*")
        .order("created_at", { ascending: false });
      assertNoError(error, status);
      lastLoadUsedFallback = false;
      return ((data ?? []) as SupabaseOpportunity[]).map(fromSupabase).map(normalizeOpportunity);
    } catch (error) {
      console.warn("Supabase indisponível. Usando localStorage.", error);
      lastLoadUsedFallback = true;
    }
  }

  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored).map(normalizeOpportunity) : mockOpportunities;
}

export async function persistOpportunities(opportunities: Opportunity[]) {
  if (!isSupabaseConfigured) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(opportunities));
  }
}

export async function upsertOpportunity(opportunity: Opportunity) {
  validateQuotation(opportunity.value, opportunity.fee ?? null);
  if (!isSupabaseConfigured) {
    return;
  }

  const { error, status } = await supabase.from("opportunities").upsert(toSupabase(opportunity));
  assertNoError(error, status);
}

export async function deleteOpportunity(id: string) {
  if (!isSupabaseConfigured) return;
  const { error, status } = await supabase.from("opportunities").delete().eq("id", id);
  assertNoError(error, status);
}

export async function recordStageMove(
  opportunityId: string,
  fromStage: FunnelStage,
  toStage: FunnelStage,
  user: CurrentUser,
) {
  if (!isSupabaseConfigured) return;
  const { error, status } = await supabase.from("opportunity_history").insert({
    opportunity_id: opportunityId,
    changed_by: user.id,
    changed_by_name: user.name,
    changed_by_email: user.email,
    from_stage: fromStage,
    to_stage: toStage,
  });
  assertNoError(error, status);
}

export async function loadOpportunityHistory(opportunityId: string): Promise<OpportunityHistory[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error, status } = await supabase
    .from("opportunity_history")
    .select("*")
    .eq("opportunity_id", opportunityId)
    .order("changed_at", { ascending: false });
  assertNoError(error, status);
  return ((data ?? []) as SupabaseOpportunityHistory[]).map(fromSupabaseHistory);
}

export async function addClient(client: ClientDraft): Promise<ClientOption> {
  const normalized = {
    legalName: client.legalName.trim(),
    tradeName: client.tradeName?.trim(),
    taxId: client.taxId?.trim(),
    focalPoint: client.focalPoint.trim(),
    companyPhone: client.companyPhone.trim(),
    contactEmail: client.contactEmail.trim(),
    address: client.address?.trim(),
    postalCode: client.postalCode?.trim(),
    city: client.city?.trim(),
    state: client.state?.trim(),
    country: client.country?.trim() || "Brasil",
    notes: client.notes?.trim(),
  };

  if (!normalized.legalName || !normalized.focalPoint || !normalized.companyPhone || !normalized.contactEmail) {
    throw new Error("Cliente precisa ter razão social, ponto focal, telefone e e-mail.");
  }

  if (isSupabaseConfigured) {
    const { data, error, status } = await supabase
      .from("clients")
      .upsert(toSupabaseClient(normalized), { onConflict: "legal_name" })
      .select("id,legal_name,trade_name");
    assertNoError(error, status);
    const rows = (data ?? []) as SupabaseClient[];
    return toClientOption(
      rows[0] ?? { id: normalized.legalName, legal_name: normalized.legalName, trade_name: normalized.tradeName },
    );
  }

  const current = await loadOptionLists();
  const displayName = normalized.tradeName || normalized.legalName;
  const createdClient = {
    id: displayName,
    displayName,
    legalName: normalized.legalName,
  };
  const next = mergeOptionLists({
    ...current,
    clients: [...current.clients, displayName],
    clientOptions: [...current.clientOptions, createdClient],
  });
  localStorage.setItem(OPTION_STORAGE_KEY, JSON.stringify(next));
  return createdClient;
}

// Todos os clientes com contato e localização. Sem Supabase, só há o nome salvo localmente.
export async function loadClientDirectory(): Promise<ClientRecord[]> {
  if (isSupabaseConfigured) {
    const { data, error, status } = await supabase
      .from("clients")
      .select(
        "id,legal_name,trade_name,tax_id,focal_point,company_phone,contact_email,address,postal_code,city,state,country,notes",
      )
      .order("legal_name", { ascending: true });
    assertNoError(error, status);
    return ((data ?? []) as SupabaseClient[]).map(toClientRecord);
  }

  const { clientOptions } = await loadOptionLists();
  return clientOptions.map((client) => ({
    id: client.id,
    legalName: client.legalName,
    tradeName: client.displayName === client.legalName ? undefined : client.displayName,
  }));
}

export async function loadOptionLists(): Promise<OptionLists> {
  if (isSupabaseConfigured) {
    try {
      const [optionsResult, clientsResult] = await Promise.all([
        supabase.from("crm_options").select("option_type,name,segment").order("name", { ascending: true }),
        supabase.from("clients").select("id,legal_name,trade_name").order("legal_name", { ascending: true }),
      ]);
      assertNoError(optionsResult.error, optionsResult.status);
      assertNoError(clientsResult.error, clientsResult.status);
      const rows = (optionsResult.data ?? []) as SupabaseOption[];
      const clients = (clientsResult.data ?? []) as SupabaseClient[];
      const clientOptions = clients.map(toClientOption);
      lastLoadUsedFallback = false;
      return mergeOptionLists({
        clients: clientOptions.map((client) => client.displayName),
        clientOptions,
        sellers: rows.filter((row) => row.option_type === "seller").map((row) => row.name),
        segments: DEFAULT_SEGMENTS,
        services: rows.filter((row) => row.option_type === "service").map((row) => row.name),
        servicesBySegment: serviceOptionsBySegment(rows),
      });
    } catch (error) {
      console.warn("Opções do Supabase indisponíveis. Usando listas locais.", error);
      lastLoadUsedFallback = true;
    }
  }

  const stored = localStorage.getItem(OPTION_STORAGE_KEY);
  return mergeOptionLists(
    stored
      ? JSON.parse(stored)
      : {
          clients: [],
          clientOptions: [],
          sellers: [],
          segments: [],
          services: [],
          servicesBySegment: DEFAULT_SERVICES_BY_SEGMENT,
        },
  );
}

export async function addOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) {
  const normalized = name.trim();
  if (!normalized) return;
  if (type === "segments" || type === "servicesBySegment") return;

  if (isSupabaseConfigured) {
    if (type === "clients") {
      const { error, status } = await supabase
        .from("clients")
        .upsert(
          { legal_name: normalized, trade_name: normalized },
          { onConflict: "legal_name", ignoreDuplicates: true },
        );
      assertNoError(error, status);
      return;
    }

    const { error, status } = await supabase.from("crm_options").upsert(toSupabaseOption(type, normalized, segment), {
      onConflict: "option_type,name,segment",
      ignoreDuplicates: true,
    });
    assertNoError(error, status);
    return;
  }

  const current = await loadOptionLists();
  const next =
    type === "services" && segment
      ? mergeOptionLists({
          ...current,
          servicesBySegment: {
            ...current.servicesBySegment,
            [segment]: [...(current.servicesBySegment[segment] ?? []), normalized],
          },
          services: [...current.services, normalized],
        })
      : mergeOptionLists({
          ...current,
          [type]: [...(current[type] as string[]), normalized],
        });
  localStorage.setItem(OPTION_STORAGE_KEY, JSON.stringify(next));
}

export async function deleteOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment) {
  const normalized = name.trim();
  if (!normalized) return;
  if (type === "segments" || type === "servicesBySegment") return;

  if (isSupabaseConfigured) {
    if (type === "clients") {
      const { error, status } = await supabase.from("clients").delete().eq("legal_name", normalized);
      assertNoError(error, status);
      return;
    }

    const optionType = optionListKeyToSupabaseType(type);
    if (type === "services" && segment) {
      const { error, status } = await supabase
        .from("crm_options")
        .delete()
        .eq("option_type", optionType)
        .eq("name", normalized)
        .eq("segment", segment);
      assertNoError(error, status);
    } else {
      const { error, status } = await supabase
        .from("crm_options")
        .delete()
        .eq("option_type", optionType)
        .eq("name", normalized);
      assertNoError(error, status);
    }
    return;
  }

  const current = await loadOptionLists();
  const next =
    type === "services" && segment
      ? mergeOptionLists({
          ...current,
          servicesBySegment: {
            ...current.servicesBySegment,
            [segment]: (current.servicesBySegment[segment] ?? []).filter((option) => option !== normalized),
          },
          services: Object.entries(current.servicesBySegment).flatMap(([key, values]) =>
            key === segment ? values.filter((option) => option !== normalized) : values,
          ),
        })
      : mergeOptionLists({
          ...current,
          [type]: (current[type] as string[]).filter((option) => option !== normalized),
        });
  localStorage.setItem(OPTION_STORAGE_KEY, JSON.stringify(next));
}

function normalizeSupabaseUrl(url?: string) {
  return url?.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
}

interface SupabaseOpportunity {
  id: string;
  business_unit?: Opportunity["businessUnit"];
  client_id?: string;
  client_name: string;
  opportunity_name: string;
  segment?: Opportunity["segment"] | string;
  service?: string;
  seller: string;
  value: number;
  currency?: Opportunity["currency"];
  fee?: number | null;
  entered_at: string;
  created_at?: string;
  last_interaction_at: string;
  next_step: string;
  next_action_date?: string;
  probability: number;
  source: Opportunity["source"];
  lead_type: Opportunity["leadType"];
  stage: Opportunity["stage"];
  priority: Opportunity["priority"];
  temperature: Opportunity["temperature"];
  loss_reason?: Opportunity["lossReason"];
  closed_at?: string;
  stage_history: Opportunity["stageHistory"];
}

interface SupabaseOption {
  option_type: "seller" | "segment" | "service";
  name: string;
  segment?: OfficialSalesSegment | "global" | null;
}

interface SupabaseClient {
  id?: string;
  legal_name: string;
  trade_name?: string | null;
  tax_id?: string | null;
  focal_point?: string | null;
  company_phone?: string | null;
  contact_email?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  notes?: string | null;
}

interface SupabaseCrmUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  seller_name: string;
  allowed_business_units?: Opportunity["businessUnit"][];
}

interface SupabaseOpportunityHistory {
  id: number;
  opportunity_id: string;
  changed_at: string;
  changed_by_name: string;
  changed_by_email: string;
  from_stage: FunnelStage | null;
  to_stage: FunnelStage;
}

function fromSupabase(row: SupabaseOpportunity): Opportunity {
  return {
    id: row.id,
    businessUnit: normalizeBusinessUnit(row.business_unit),
    clientId: row.client_id,
    clientName: row.client_name,
    opportunityName: row.opportunity_name,
    segment: normalizeSegment(row.segment),
    service: row.service || "Não informado",
    seller: row.seller,
    value: Number(row.value),
    currency: row.currency ?? "BRL",
    fee: row.fee == null ? null : Number(row.fee),
    enteredAt: row.entered_at,
    createdAt: row.created_at,
    lastInteractionAt: row.last_interaction_at,
    nextStep: row.next_step,
    nextActionDate: row.next_action_date,
    probability: row.probability,
    source: row.source,
    leadType: row.lead_type,
    stage: row.stage,
    priority: row.priority,
    temperature: row.temperature,
    lossReason: row.loss_reason,
    closedAt: row.closed_at,
    stageHistory: row.stage_history,
  };
}

function fromSupabaseUser(row: SupabaseCrmUser): CurrentUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    sellerName: row.seller_name,
    allowedBusinessUnits: normalizeAllowedBusinessUnits(row.allowed_business_units, row.role),
  };
}

function fromSupabaseHistory(row: SupabaseOpportunityHistory): OpportunityHistory {
  return {
    id: row.id,
    opportunityId: row.opportunity_id,
    changedAt: row.changed_at,
    changedByName: row.changed_by_name,
    changedByEmail: row.changed_by_email,
    fromStage: row.from_stage ?? "",
    toStage: row.to_stage,
  };
}

function toSupabase(opportunity: Opportunity): SupabaseOpportunity {
  return {
    id: opportunity.id,
    business_unit: opportunity.businessUnit,
    client_id: opportunity.clientId,
    client_name: opportunity.clientName,
    opportunity_name: opportunity.opportunityName,
    segment: normalizeSegment(opportunity.segment),
    service: opportunity.service,
    seller: opportunity.seller,
    value: opportunity.value,
    currency: opportunity.currency ?? "BRL",
    fee: opportunity.fee ?? null,
    entered_at: opportunity.enteredAt,
    last_interaction_at: opportunity.lastInteractionAt,
    next_step: opportunity.nextStep,
    next_action_date: opportunity.nextActionDate,
    probability: opportunity.probability,
    source: opportunity.source,
    lead_type: opportunity.leadType,
    stage: opportunity.stage,
    priority: opportunity.priority,
    temperature: opportunity.temperature,
    loss_reason: opportunity.lossReason,
    closed_at: opportunity.closedAt,
    stage_history: opportunity.stageHistory,
  };
}

function toSupabaseClient(client: ClientDraft): SupabaseClient {
  return {
    legal_name: client.legalName,
    trade_name: client.tradeName || client.legalName,
    tax_id: client.taxId,
    focal_point: client.focalPoint,
    company_phone: client.companyPhone,
    contact_email: client.contactEmail,
    address: client.address,
    postal_code: client.postalCode,
    city: client.city,
    state: client.state,
    country: client.country || "Brasil",
    notes: client.notes,
  };
}

function normalizeOpportunity(opportunity: Opportunity): Opportunity {
  const segment = normalizeSegment(opportunity.segment);
  return {
    ...opportunity,
    businessUnit: businessUnitForSegment(segment),
    seller: LEGACY_SELLER_MAP[opportunity.seller] ?? opportunity.seller,
    segment,
    service: opportunity.service || "Não informado",
    nextActionDate: opportunity.nextActionDate || opportunity.lastInteractionAt,
  };
}

function normalizeBusinessUnit(value?: string): Opportunity["businessUnit"] {
  return BUSINESS_UNITS.some((unit) => unit.id === value)
    ? (value as Opportunity["businessUnit"])
    : DEFAULT_BUSINESS_UNIT;
}

function businessUnitForSegment(segment: OfficialSalesSegment): Opportunity["businessUnit"] {
  return BUSINESS_UNIT_SEGMENTS.maritime_port.includes(segment) ? "maritime_port" : "freight_projects";
}

function normalizeAllowedBusinessUnits(
  values: Opportunity["businessUnit"][] | undefined,
  role: UserRole,
): Opportunity["businessUnit"][] {
  const fallback = role === "seller" ? [DEFAULT_BUSINESS_UNIT] : BUSINESS_UNITS.map((unit) => unit.id);
  const normalized = (values?.length ? values : fallback).map((value) => normalizeBusinessUnit(value)).filter(Boolean);
  return [...new Set(normalized)];
}

function mergeOptionLists(optionLists: OptionLists): OptionLists {
  const servicesBySegment = mergeServicesBySegment(optionLists.servicesBySegment);
  const clientOptions = mergeClientOptions(optionLists);
  return {
    clients: uniqueSorted(clientOptions.map((client) => client.displayName)),
    clientOptions,
    sellers: uniqueSorted(
      (optionLists.sellers?.length ? optionLists.sellers : DEFAULT_SELLERS).filter((name) => !isFormerSeller(name)),
    ),
    segments: DEFAULT_SEGMENTS,
    services: uniqueSorted(Object.values(servicesBySegment).flat()),
    servicesBySegment,
  };
}

function mergeClientOptions(optionLists: OptionLists): ClientOption[] {
  const sourceOptions = optionLists.clientOptions?.length
    ? optionLists.clientOptions
    : (optionLists.clients?.length
        ? optionLists.clients
        : mockOpportunities.map((opportunity) => opportunity.clientName)
      ).map((name) => ({ id: name, displayName: name, legalName: name }));
  const byId = new Map<string, ClientOption>();
  for (const option of sourceOptions) {
    byId.set(option.id, option);
  }
  return [...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName, "pt-BR"));
}

function toClientRecord(client: SupabaseClient): ClientRecord {
  const text = (value?: string | null) => value?.trim() || undefined;
  return {
    id: client.id ?? client.legal_name,
    legalName: client.legal_name,
    tradeName: text(client.trade_name),
    taxId: text(client.tax_id),
    focalPoint: text(client.focal_point),
    companyPhone: text(client.company_phone),
    contactEmail: text(client.contact_email),
    address: text(client.address),
    postalCode: text(client.postal_code),
    city: text(client.city),
    state: text(client.state),
    country: text(client.country),
    notes: text(client.notes),
  };
}

function toClientOption(client: SupabaseClient): ClientOption {
  const displayName = client.trade_name || client.legal_name;
  return {
    id: client.id ?? displayName,
    displayName,
    legalName: client.legal_name,
  };
}

function toSupabaseOption(type: keyof OptionLists, name: string, segment?: OfficialSalesSegment): SupabaseOption {
  return {
    option_type: optionListKeyToSupabaseType(type),
    name,
    segment: type === "services" ? (segment ?? "Projetos") : "global",
  };
}

function optionListKeyToSupabaseType(type: keyof OptionLists): SupabaseOption["option_type"] {
  if (type === "sellers") return "seller";
  if (type === "segments") return "segment";
  return "service";
}

function serviceOptionsBySegment(rows: SupabaseOption[]): Record<OfficialSalesSegment, string[]> {
  const services = rows.filter((row) => row.option_type === "service");
  const grouped = { ...DEFAULT_SERVICES_BY_SEGMENT };
  for (const service of services) {
    const segment = normalizeSegment(service.segment ?? "");
    grouped[segment] = [...(grouped[segment] ?? []), service.name];
  }
  return grouped;
}

function mergeServicesBySegment(
  values?: Partial<Record<OfficialSalesSegment, string[]>>,
): Record<OfficialSalesSegment, string[]> {
  return DEFAULT_SEGMENTS.reduce(
    (acc, segment) => {
      acc[segment] = uniqueSorted([...(DEFAULT_SERVICES_BY_SEGMENT[segment] ?? []), ...(values?.[segment] ?? [])]);
      return acc;
    },
    {} as Record<OfficialSalesSegment, string[]>,
  );
}

function normalizeSegment(value?: string): OfficialSalesSegment {
  if (DEFAULT_SEGMENTS.includes(value as OfficialSalesSegment)) {
    return value as OfficialSalesSegment;
  }
  const normalized = value?.trim().toLowerCase() ?? "";
  if (["portos e terminais", "serviços portuários", "apoio portuário"].includes(normalized)) {
    return "Serviços Portuários";
  }
  if (["serviços marítimos", "navegação", "óleo e gás", "energia"].includes(normalized)) {
    return "Serviços Marítimos";
  }
  if (["freight forwarder", "logística", "logistica"].includes(normalized)) {
    return "Freight Forwarder";
  }
  return "Projetos";
}

function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean).map((value) => value.trim()))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
