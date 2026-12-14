import { useState } from "react";
import type { ClientDraft, ClientOption } from "../../types";

export function ClientSelect({
  name,
  defaultValue,
  options,
  onAddClient,
}: {
  name: string;
  defaultValue: string;
  options: ClientOption[];
  onAddClient: (client: ClientDraft) => Promise<ClientOption>;
}) {
  const [value, setValue] = useState(defaultValue);
  const [isAdding, setIsAdding] = useState(false);
  const [clientError, setClientError] = useState("");
  const [draft, setDraft] = useState<ClientDraft>({
    legalName: "",
    tradeName: "",
    taxId: "",
    focalPoint: "",
    companyPhone: "",
    contactEmail: "",
    address: "",
    postalCode: "",
    city: "",
    state: "",
    country: "Brasil",
    notes: "",
  });
  const selectedClient = options.find((option) => option.id === value);
  const currentOptions =
    selectedClient || !value ? options : [{ id: value, displayName: value, legalName: value }, ...options];

  async function handleAddClient() {
    if (
      !draft.legalName.trim() ||
      !draft.focalPoint.trim() ||
      !draft.companyPhone.trim() ||
      !draft.contactEmail.trim()
    ) {
      setClientError("Preencha razão social, ponto focal, telefone e e-mail do cliente.");
      return;
    }
    setClientError("");
    const createdClient = await onAddClient(draft);
    setValue(createdClient.id);
    setDraft({
      legalName: "",
      tradeName: "",
      taxId: "",
      focalPoint: "",
      companyPhone: "",
      contactEmail: "",
      address: "",
      postalCode: "",
      city: "",
      state: "",
      country: "Brasil",
      notes: "",
    });
    setIsAdding(false);
  }

  return (
    <div className="block sm:col-span-2">
      <span className="mb-1 block text-xs font-semibold text-ocean-500">Cliente</span>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <select
          name={name}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="h-10 w-full rounded-lg border border-ocean-100 bg-tide-50 px-3 text-sm outline-none transition focus:border-signal-400 focus:bg-white focus:ring-2 focus:ring-signal-100"
        >
          {currentOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.displayName}
            </option>
          ))}
        </select>
        <input type="hidden" name="clientName" value={selectedClient?.displayName ?? value} />
        <button
          type="button"
          onClick={() => setIsAdding((current) => !current)}
          className="rounded-lg border border-ocean-100 px-3 py-2 text-xs font-semibold text-ocean-600"
        >
          Cadastrar cliente
        </button>
      </div>
      {isAdding ? (
        <div className="mt-3 grid gap-3 rounded-lg border border-ocean-100 bg-tide-50 p-3 sm:grid-cols-2">
          <ClientField
            label="Razão social"
            value={draft.legalName}
            required
            onChange={(legalName) => setDraft({ ...draft, legalName })}
          />
          <ClientField
            label="Nome fantasia"
            value={draft.tradeName ?? ""}
            onChange={(tradeName) => setDraft({ ...draft, tradeName })}
          />
          <ClientField label="CNPJ" value={draft.taxId ?? ""} onChange={(taxId) => setDraft({ ...draft, taxId })} />
          <ClientField
            label="Ponto focal"
            value={draft.focalPoint}
            required
            onChange={(focalPoint) => setDraft({ ...draft, focalPoint })}
          />
          <ClientField
            label="Telefone"
            value={draft.companyPhone}
            required
            onChange={(companyPhone) => setDraft({ ...draft, companyPhone })}
          />
          <ClientField
            label="E-mail"
            value={draft.contactEmail}
            required
            type="email"
            onChange={(contactEmail) => setDraft({ ...draft, contactEmail })}
          />
          <ClientField
            label="Endereço"
            value={draft.address ?? ""}
            onChange={(address) => setDraft({ ...draft, address })}
          />
          <ClientField
            label="CEP"
            value={draft.postalCode ?? ""}
            onChange={(postalCode) => setDraft({ ...draft, postalCode })}
          />
          <ClientField label="Cidade" value={draft.city ?? ""} onChange={(city) => setDraft({ ...draft, city })} />
          <ClientField label="Estado" value={draft.state ?? ""} onChange={(state) => setDraft({ ...draft, state })} />
          <ClientField
            label="País"
            value={draft.country ?? "Brasil"}
            onChange={(country) => setDraft({ ...draft, country })}
          />
          <ClientField
            label="Observações"
            value={draft.notes ?? ""}
            onChange={(notes) => setDraft({ ...draft, notes })}
          />
          {clientError && (
            <p role="alert" className="text-sm font-semibold text-rust-500 sm:col-span-2">
              {clientError}
            </p>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="rounded-lg border border-ocean-100 px-3 py-2 text-xs font-semibold text-ocean-600"
            >
              Cancelar cadastro
            </button>
            <button
              type="button"
              onClick={handleAddClient}
              className="rounded-lg bg-ocean-950 px-3 py-2 text-xs font-semibold text-white hover:bg-ocean-800"
            >
              Incluir cliente
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ClientField({
  label,
  value,
  onChange,
  required,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-ocean-500">
        {label}
        {required ? " *" : ""}
      </span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-lg border border-ocean-100 bg-white px-3 text-sm outline-none focus:border-signal-400"
      />
    </label>
  );
}
