import { BarChart3, Download, LogOut, Plus } from "lucide-react";
import { BUSINESS_UNITS } from "../constants";
import type { BusinessUnit, CurrentUser } from "../types";

interface HeaderProps {
  onAdd: () => void;
  onExport: () => void;
  storageMode: "local" | "cloud";
  currentUser: CurrentUser;
  selectedBusinessUnit: BusinessUnit;
  onBusinessUnitChange: (businessUnit: BusinessUnit) => void;
  onSignOut: () => void;
}

export function Header({
  onAdd,
  onExport,
  storageMode,
  currentUser,
  selectedBusinessUnit,
  onBusinessUnitChange,
  onSignOut,
}: HeaderProps) {
  const availableBusinessUnits = BUSINESS_UNITS.filter((unit) => currentUser.allowedBusinessUnits.includes(unit.id));
  const selectedBusinessUnitLabel =
    BUSINESS_UNITS.find((unit) => unit.id === selectedBusinessUnit)?.shortLabel ?? "Base comercial";

  return (
    <header className="sticky top-0 z-30 bg-ocean-950 text-white shadow-deck">
      <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-signal-500/15 text-signal-300">
            <BarChart3 size={22} />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Revenue Forecast CRM
            </h1>
            <p className="text-sm text-ocean-200">
              Painel executivo para previsibilidade, gargalos e conversão comercial.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-white/10 px-3 py-2 text-xs font-semibold text-ocean-100">
            {storageMode === "cloud" ? "Dados na nuvem" : "Modo local"}
          </span>
          <span className="rounded-full bg-signal-500/15 px-3 py-2 text-xs font-semibold text-signal-200">
            {currentUser.name} ·{" "}
            {currentUser.role === "admin" ? "Admin" : currentUser.role === "manager" ? "Gestor" : "Vendedor"}
          </span>
          <label className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-ocean-100">
            Base
            <select
              value={selectedBusinessUnit}
              onChange={(event) => onBusinessUnitChange(event.target.value as BusinessUnit)}
              className="bg-transparent text-sm font-semibold text-white outline-none"
              disabled={availableBusinessUnits.length <= 1}
              title={selectedBusinessUnitLabel}
            >
              {availableBusinessUnits.map((unit) => (
                <option key={unit.id} value={unit.id} className="text-ocean-900">
                  {unit.shortLabel}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={onExport}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10 ${
              currentUser.role === "seller" ? "hidden" : ""
            }`}
          >
            <Download size={18} />
            Exportar planilha
          </button>
          <button
            onClick={onAdd}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-signal-500 px-4 py-3 text-sm font-semibold text-ocean-950 shadow-soft transition hover:bg-signal-400"
          >
            <Plus size={18} />
            Nova oportunidade
          </button>
          <button
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <LogOut size={18} />
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}
