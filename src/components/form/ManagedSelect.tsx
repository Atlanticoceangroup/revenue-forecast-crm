import { useEffect, useState } from "react";
import { ConfirmDialog } from "../ConfirmDialog";

export function ManagedSelect({
  label,
  name,
  defaultValue,
  options,
  onAdd,
  onDelete,
  resetKey,
}: {
  label: string;
  name: string;
  defaultValue: string;
  options: string[];
  onAdd?: (value: string) => Promise<void>;
  onDelete?: (value: string) => Promise<void>;
  resetKey?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [newValue, setNewValue] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const currentOptions = options.includes(value) ? options : [value, ...options].filter(Boolean);

  useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue, resetKey]);

  async function handleAdd() {
    const normalized = newValue.trim();
    if (!onAdd || !normalized) return;
    await onAdd(normalized);
    setValue(normalized);
    setNewValue("");
    setIsAdding(false);
  }

  async function handleConfirmDelete() {
    setIsConfirmingDelete(false);
    if (!onDelete || !value) return;
    await onDelete(value);
    const fallback = currentOptions.find((option) => option !== value) ?? "";
    setValue(fallback);
  }

  return (
    <div className="block">
      <span className="mb-1 block text-xs font-semibold text-ocean-500">{label}</span>
      <div
        className={`grid gap-2 ${
          onAdd && onDelete ? "sm:grid-cols-[1fr_auto_auto]" : onAdd || onDelete ? "sm:grid-cols-[1fr_auto]" : ""
        }`}
      >
        <select
          name={name}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="h-10 w-full rounded-lg border border-ocean-100 bg-tide-50 px-3 text-sm outline-none transition focus:border-signal-400 focus:bg-white focus:ring-2 focus:ring-signal-100"
        >
          {currentOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {onAdd ? (
          <button
            type="button"
            onClick={() => setIsAdding((current) => !current)}
            className="rounded-lg border border-ocean-100 px-3 py-2 text-xs font-semibold text-ocean-600"
          >
            Adicionar
          </button>
        ) : null}
        {onDelete ? (
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(true)}
            className="rounded-lg border border-rust-500/30 px-3 py-2 text-xs font-semibold text-rust-500"
          >
            Excluir
          </button>
        ) : null}
      </div>
      {isConfirmingDelete && (
        <ConfirmDialog
          title="Excluir item da lista"
          message={`Excluir "${value}" da lista de ${label.toLowerCase()}? Os cards existentes não serão apagados.`}
          confirmLabel="Excluir"
          danger
          onConfirm={handleConfirmDelete}
          onCancel={() => setIsConfirmingDelete(false)}
        />
      )}
      {isAdding ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            value={newValue}
            onChange={(event) => setNewValue(event.target.value)}
            placeholder={`Novo ${label.toLowerCase()}`}
            className="h-10 w-full rounded-lg border border-ocean-100 bg-white px-3 text-sm outline-none focus:border-signal-400"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="rounded-lg bg-ocean-950 px-3 py-2 text-xs font-semibold text-white hover:bg-ocean-800"
          >
            Incluir
          </button>
        </div>
      ) : null}
    </div>
  );
}
