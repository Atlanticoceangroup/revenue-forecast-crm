import { Search } from "lucide-react";
import { BUSINESS_UNIT_SEGMENTS, FUNNEL_STAGES } from "../constants";
import type { BusinessUnit, CurrentUser, Filters, OfficialSalesSegment, OptionLists } from "../types";

interface FiltersBarProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
  optionLists: OptionLists;
  currentUser: CurrentUser;
  selectedBusinessUnit: BusinessUnit;
}

const SELECT_CLASS =
  "h-10 min-w-0 rounded-lg border border-stone-300 bg-white px-2 text-sm text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-950";

export function FiltersBar({ filters, onChange, optionLists, currentUser, selectedBusinessUnit }: FiltersBarProps) {
  const isManager = currentUser.role === "manager" || currentUser.role === "admin";
  const sellerOptions = isManager ? optionLists.sellers : [currentUser.sellerName];
  const segmentOptions = BUSINESS_UNIT_SEGMENTS[selectedBusinessUnit];
  const serviceOptions = filters.segment
    ? (optionLists.servicesBySegment[filters.segment as OfficialSalesSegment] ?? optionLists.services)
    : segmentOptions.flatMap((segment) => optionLists.servicesBySegment[segment] ?? []);
  const hasActiveFilters = Boolean(
    filters.search || filters.stage || filters.segment || filters.service || (isManager && filters.seller),
  );

  function clearFilters() {
    onChange({ seller: "", stage: "", segment: "", service: "", search: "" });
  }

  return (
    <div role="search" className="flex flex-wrap items-center gap-2">
      <label className="relative flex min-w-[220px] flex-[2_1_260px]">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500"
          size={16}
          aria-hidden="true"
        />
        <input
          type="search"
          value={filters.search}
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Buscar cliente ou oportunidade"
          aria-label="Buscar cliente ou oportunidade"
          className="h-10 w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 text-sm text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-950"
        />
      </label>
      <select
        aria-label="Filtrar por responsável"
        value={isManager ? filters.seller : currentUser.sellerName}
        onChange={(event) => onChange({ ...filters, seller: event.target.value })}
        disabled={!isManager}
        className={`${SELECT_CLASS} flex-[1_1_160px] disabled:bg-stone-50`}
      >
        {isManager && <option value="">Todos os responsáveis</option>}
        {sellerOptions.map((seller) => (
          <option key={seller} value={seller}>
            {seller}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por etapa"
        value={filters.stage}
        onChange={(event) => onChange({ ...filters, stage: event.target.value })}
        className={`${SELECT_CLASS} flex-[1_1_160px]`}
      >
        <option value="">Todas as etapas</option>
        {FUNNEL_STAGES.map((stage) => (
          <option key={stage} value={stage}>
            {stage}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por segmento"
        value={filters.segment}
        onChange={(event) => onChange({ ...filters, segment: event.target.value, service: "" })}
        className={`${SELECT_CLASS} flex-[1_1_160px]`}
      >
        <option value="">Todos os segmentos</option>
        {segmentOptions.map((segment) => (
          <option key={segment} value={segment}>
            {segment}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por serviço"
        value={filters.service}
        onChange={(event) => onChange({ ...filters, service: event.target.value })}
        className={`${SELECT_CLASS} flex-[1_1_160px]`}
      >
        <option value="">Todos os serviços</option>
        {serviceOptions.map((service) => (
          <option key={service} value={service}>
            {service}
          </option>
        ))}
      </select>
      {hasActiveFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="h-10 rounded-lg px-2 text-sm font-semibold text-stone-800 underline hover:text-stone-950"
        >
          Limpar filtros
        </button>
      )}
    </div>
  );
}
