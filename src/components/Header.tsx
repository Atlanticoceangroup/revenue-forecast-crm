import { Download, LogOut, Plus } from "lucide-react";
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
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="border-l-4 border-teal-700 pl-3">
          <h1 className="text-xl font-bold text-stone-900 sm:text-2xl">Revenue Forecast CRM</h1>
          <p className="text-sm text-stone-500">
            Painel executivo para previsibilidade, gargalos e conversão comercial.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-stone-100 px-3 py-2 text-xs font-bold text-stone-600">
            {storageMode === "cloud" ? "Dados na nuvem" : "Modo local"}
          </span>
          <span className="rounded-full bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800">
            {currentUser.name} ·{" "}
            {currentUser.role === "admin" ? "Admin" : currentUser.role === "manager" ? "Gestor" : "Vendedor"}
          </span>
          <label className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-600">
            Base
            <select
              value={selectedBusinessUnit}
              onChange={(event) => onBusinessUnitChange(event.target.value as BusinessUnit)}
              className="bg-transparent text-sm font-semibold text-stone-800 outline-none"
              disabled={availableBusinessUnits.length <= 1}
              title={selectedBusinessUnitLabel}
            >
              {availableBusinessUnits.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.shortLabel}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={onExport}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 ${
              currentUser.role === "seller" ? "hidden" : ""
            }`}
          >
            <Download size={18} />
            Exportar planilha
          </button>
          <button
            onClick={onAdd}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-stone-950 px-4 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-stone-800"
          >
            <Plus size={18} />
            Nova oportunidade
          </button>
          <button
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
          >
            <LogOut size={18} />
            Sair
          </button>
        </div>
      </div>
    </header>
  );
}
