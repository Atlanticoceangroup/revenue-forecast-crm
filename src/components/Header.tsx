import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Plus, UserRound } from "lucide-react";
import { BUSINESS_UNITS } from "../constants";
import type { BusinessUnit, CurrentUser } from "../types";

export type AppTab = "list" | "panel" | "reports";

interface HeaderProps {
  onAdd: () => void;
  storageMode: "local" | "cloud";
  currentUser: CurrentUser;
  selectedBusinessUnit: BusinessUnit;
  onBusinessUnitChange: (businessUnit: BusinessUnit) => void;
  onSignOut: () => void;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  listCount: number;
}

const ROLE_LABELS: Record<CurrentUser["role"], string> = { admin: "Admin", manager: "Gestor", seller: "Vendedor" };

export function Header({
  onAdd,
  storageMode,
  currentUser,
  selectedBusinessUnit,
  onBusinessUnitChange,
  onSignOut,
  activeTab,
  onTabChange,
  listCount,
}: HeaderProps) {
  const tabs: { id: AppTab; label: string; count?: number }[] = [
    { id: "list", label: "Oportunidades", count: listCount },
    { id: "panel", label: "Painel do mês" },
    { id: "reports", label: "Relatórios" },
  ];

  return (
    <header className="border-b border-stone-200 bg-white md:sticky md:top-0 md:z-30">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 pt-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <h1 className="flex min-w-0 items-center gap-3">
            <img
              src="/atlantic-ocean-logo.png"
              alt="Atlantic Ocean"
              width={604}
              height={192}
              className="h-9 w-auto shrink-0"
            />
            <span className="hidden truncate border-l border-stone-200 pl-3 text-sm text-stone-600 sm:inline">
              Revenue Forecast CRM
            </span>
          </h1>
          {storageMode === "local" && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
              Modo local
            </span>
          )}
        </div>
        <BusinessUnitSelect
          className="hidden sm:flex"
          currentUser={currentUser}
          value={selectedBusinessUnit}
          onChange={onBusinessUnitChange}
        />
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-stone-950 px-3 text-sm font-semibold text-white hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 sm:px-4"
        >
          <Plus size={18} aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Nova oportunidade</span>
        </button>
        <AccountMenu
          currentUser={currentUser}
          storageMode={storageMode}
          selectedBusinessUnit={selectedBusinessUnit}
          onBusinessUnitChange={onBusinessUnitChange}
          onSignOut={onSignOut}
        />
      </div>
      <nav aria-label="Seções do CRM" className="mx-auto flex max-w-[1440px] gap-6 overflow-x-auto px-4 sm:px-6">
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-0.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950 ${
                active
                  ? "border-stone-950 font-semibold text-stone-950"
                  : "border-transparent text-stone-600 hover:text-stone-900"
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="text-xs font-semibold tabular-nums text-stone-500">{tab.count}</span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

function BusinessUnitSelect({
  className,
  currentUser,
  value,
  onChange,
}: {
  className: string;
  currentUser: CurrentUser;
  value: BusinessUnit;
  onChange: (businessUnit: BusinessUnit) => void;
}) {
  const availableBusinessUnits = BUSINESS_UNITS.filter((unit) => currentUser.allowedBusinessUnits.includes(unit.id));
  return (
    <label className={`${className} items-center gap-2 text-sm text-stone-600`}>
      Base
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as BusinessUnit)}
        disabled={availableBusinessUnits.length <= 1}
        className="h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm font-semibold text-stone-900 disabled:bg-stone-50"
      >
        {availableBusinessUnits.map((unit) => (
          <option key={unit.id} value={unit.id}>
            {unit.shortLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function AccountMenu({
  currentUser,
  storageMode,
  selectedBusinessUnit,
  onBusinessUnitChange,
  onSignOut,
}: {
  currentUser: CurrentUser;
  storageMode: "local" | "cloud";
  selectedBusinessUnit: BusinessUnit;
  onBusinessUnitChange: (businessUnit: BusinessUnit) => void;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-300 bg-white px-2.5 text-sm text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-950"
      >
        <UserRound size={18} aria-hidden="true" className="sm:hidden" />
        <span className="sr-only sm:not-sr-only">{currentUser.name}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-72 rounded-lg border border-stone-200 bg-white p-3 text-sm shadow-lg">
          <p className="font-semibold text-stone-950">{currentUser.name}</p>
          <p className="text-stone-600">
            {ROLE_LABELS[currentUser.role]}.{" "}
            {storageMode === "cloud" ? "Dados salvos na nuvem." : "Dados salvos só neste navegador."}
          </p>
          <BusinessUnitSelect
            className="mt-3 flex sm:hidden"
            currentUser={currentUser}
            value={selectedBusinessUnit}
            onChange={(unit) => {
              onBusinessUnitChange(unit);
              setOpen(false);
            }}
          />
          <button
            type="button"
            onClick={onSignOut}
            className="mt-3 inline-flex h-10 w-full items-center gap-2 rounded-lg border border-stone-300 px-3 font-semibold text-stone-800 hover:bg-stone-50"
          >
            <LogOut size={16} aria-hidden="true" />
            Sair
          </button>
        </div>
      )}
    </div>
  );
}
