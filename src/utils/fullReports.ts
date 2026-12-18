import { BUSINESS_UNITS, FUNNEL_STAGES } from "../constants";
import type { BusinessUnit, ClientRecord, Currency, Opportunity } from "../types";
import { crmDisplayName, isFormerSeller } from "./crmDisplayName";
import {
  STYLE,
  buildWorkbook,
  businessUnitLabel,
  cell,
  columnName,
  createOpportunitiesSheet,
  downloadWorkbook,
  empty,
  excelDateSerial,
  excelDateTimeSerial,
} from "./exportWorkbook";
import type { WorkbookCell, WorksheetDefinition } from "./exportWorkbook";
import { CURRENCIES, formatMoney, opportunityCurrency, opportunityFee } from "./money";

export const FORMER_SELLERS_LABEL = "Ex-vendedores";

export interface FullCrmWorkbookOptions {
  opportunities: Opportunity[];
  businessUnits: BusinessUnit[];
  generatedBy: string;
  // Data de hoje (AAAA-MM-DD) no fuso do relatório: define o ano corrente do acumulado.
  today: string;
}

export interface ClientsWorkbookOptions {
  clients: ClientRecord[];
  opportunities: Opportunity[];
  today: string;
}

export async function exportFullCrmWorkbook(options: FullCrmWorkbookOptions) {
  downloadWorkbook(await buildFullCrmWorkbook(options), `crm-relatorio-total-${options.today}.xlsx`);
}

export async function exportClientsWorkbook(options: ClientsWorkbookOptions) {
  downloadWorkbook(await buildClientsWorkbook(options), `crm-clientes-${options.today}.xlsx`);
}

// Relatório total: tudo o que a pessoa enxerga em todas as suas bases, sem filtro de tela,
// de mês ou de responsável. Ex-vendedores entram somados numa linha própria.
export function buildFullCrmWorkbook(options: FullCrmWorkbookOptions) {
  const baseOrder = (unit: BusinessUnit) => BUSINESS_UNITS.findIndex((item) => item.id === unit);
  const sorted = [...options.opportunities].sort(
    (a, b) =>
      baseOrder(a.businessUnit) - baseOrder(b.businessUnit) ||
      a.clientName.localeCompare(b.clientName, "pt-BR") ||
      a.opportunityName.localeCompare(b.opportunityName, "pt-BR"),
  );
  return buildWorkbook(
    [summarySheet(options), yearSheet(options), sellersSheet(options.opportunities), createOpportunitiesSheet(sorted)],
    null,
  );
}

export function buildClientsWorkbook({ clients, opportunities }: ClientsWorkbookOptions) {
  const summaries = summarizeClients(clients, opportunities);
  return buildWorkbook([clientsSheet(summaries), localitySheet(summaries)], null);
}

const isWon = (opportunity: Opportunity) => opportunity.stage === "Fechado - Ganhou";
const isLost = (opportunity: Opportunity) => opportunity.stage === "Fechado - Perdido";
const isOpen = (opportunity: Opportunity) => !opportunity.stage.startsWith("Fechado");

function currenciesIn(opportunities: Opportunity[]): Currency[] {
  const found = CURRENCIES.map((item) => item.code).filter((code) =>
    opportunities.some((opportunity) => opportunityCurrency(opportunity) === code),
  );
  return found.length ? found : ["BRL"];
}

function feeTotal(opportunities: Opportunity[], currency: Currency, weighted = false) {
  return opportunities.reduce((total, opportunity) => {
    if (opportunityCurrency(opportunity) !== currency) return total;
    const fee = opportunityFee(opportunity) ?? 0;
    return total + (weighted ? fee * (opportunity.probability / 100) : fee);
  }, 0);
}

function winRate(won: number, lost: number) {
  return won + lost ? won / (won + lost) : null;
}

function headerRow(labels: string[]) {
  return labels.map((label) => cell(label, STYLE.header));
}

function shortLabel(unit: BusinessUnit) {
  return BUSINESS_UNITS.find((item) => item.id === unit)?.shortLabel ?? unit;
}

function summarySheet({ opportunities, businessUnits, generatedBy }: FullCrmWorkbookOptions): WorksheetDefinition {
  const rows: WorkbookCell[][] = [
    [cell("Relatório total do CRM", STYLE.title)],
    [cell(businessUnits.map(businessUnitLabel).join(" e "), STYLE.subtitle)],
    [
      cell("Gerado por", STYLE.label),
      cell(generatedBy),
      empty(),
      cell("Gerado em", STYLE.label),
      cell(excelDateTimeSerial(new Date()), STYLE.dateTime),
    ],
    [
      cell("Oportunidades", STYLE.label),
      cell(opportunities.length, STYLE.integer),
      empty(),
      cell("De ex-vendedores", STYLE.label),
      cell(opportunities.filter((opportunity) => isFormerSeller(opportunity.seller)).length, STYLE.integer),
    ],
    [
      cell(
        "Inclui todas as oportunidades das bases acima: abertas e fechadas, de todos os meses e de todos os responsáveis, inclusive de quem saiu da empresa. Os filtros da tela não se aplicam. Valores por moeda, sem conversão cambial.",
        STYLE.wrapped,
      ),
    ],
    [empty()],
    [cell("Por base", STYLE.section)],
    headerRow([
      "Base",
      "Moeda",
      "Oportunidades",
      "Abertas",
      "Ganhas",
      "Perdidas",
      "Taxa de ganho",
      "Fee em aberto",
      "Previsão do fee",
      "Fee ganho",
      "Fee perdido",
      "Sem fee",
    ]),
  ];
  for (const unit of businessUnits) {
    const items = opportunities.filter((opportunity) => opportunity.businessUnit === unit);
    for (const currency of currenciesIn(items)) rows.push(baseRow(businessUnitLabel(unit), currency, items, false));
  }
  for (const currency of currenciesIn(opportunities)) {
    rows.push(baseRow("Todas as bases", currency, opportunities, true));
  }

  rows.push(
    [empty()],
    [cell("Por etapa", STYLE.section)],
    headerRow(["Etapa", ...businessUnits.map(shortLabel), "Total"]),
  );
  for (const stage of FUNNEL_STAGES) {
    const inStage = opportunities.filter((opportunity) => opportunity.stage === stage);
    rows.push([
      cell(stage),
      ...businessUnits.map((unit) =>
        cell(inStage.filter((opportunity) => opportunity.businessUnit === unit).length, STYLE.integer),
      ),
      cell(inStage.length, STYLE.integer),
    ]);
  }
  rows.push([
    cell("Total", STYLE.header),
    ...businessUnits.map((unit) =>
      cell(opportunities.filter((opportunity) => opportunity.businessUnit === unit).length, STYLE.totalInteger),
    ),
    cell(opportunities.length, STYLE.totalInteger),
  ]);

  return {
    name: "Resumo",
    rows,
    widths: [32, 10, 15, 12, 12, 12, 14, 18, 18, 18, 18, 12],
    merges: ["A1:L1", "A2:L2", "A5:L5"],
    rowHeights: { 5: 30 },
  };
}

function baseRow(label: string, currency: Currency, opportunities: Opportunity[], total: boolean) {
  const group = opportunities.filter((opportunity) => opportunityCurrency(opportunity) === currency);
  const open = group.filter(isOpen);
  const won = group.filter(isWon);
  const lost = group.filter(isLost);
  const integer = total ? STYLE.totalInteger : STYLE.integer;
  const money = total ? STYLE.totalCurrency : STYLE.currency;
  return [
    cell(label, total ? STYLE.header : STYLE.normal),
    cell(currency, total ? STYLE.header : STYLE.normal),
    cell(group.length, integer),
    cell(open.length, integer),
    cell(won.length, integer),
    cell(lost.length, integer),
    cell(winRate(won.length, lost.length), STYLE.percent),
    cell(feeTotal(open, currency), money),
    cell(feeTotal(open, currency, true), money),
    cell(feeTotal(won, currency), money),
    cell(feeTotal(lost, currency), money),
    cell(group.filter((opportunity) => opportunityFee(opportunity) === null).length, integer),
  ];
}

const monthName = (month: number) => {
  const name = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(new Date(2000, month - 1, 1, 12));
  return name.charAt(0).toUpperCase() + name.slice(1);
};

const closingYearMonth = (opportunity: Opportunity) =>
  /^\d{4}-\d{2}/.test(opportunity.closedAt ?? "") ? opportunity.closedAt!.slice(0, 7) : null;

// Ganhas e perdidas mês a mês pela data de fechamento, com o fee ganho acumulado no ano.
function yearSheet({ opportunities, today }: FullCrmWorkbookOptions): WorksheetDefinition {
  const closed = opportunities.filter((opportunity) => isWon(opportunity) || isLost(opportunity));
  const dated = closed.filter((opportunity) => closingYearMonth(opportunity));
  const undated = closed.filter((opportunity) => !closingYearMonth(opportunity));
  const currencies = currenciesIn(closed);
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));
  const years = [
    ...new Set([currentYear, ...dated.map((opportunity) => Number(closingYearMonth(opportunity)!.slice(0, 4)))]),
  ].sort((a, b) => b - a);
  const headers = [
    "Mês",
    "Ganhas",
    "Perdidas",
    "Taxa de ganho",
    ...currencies.map((currency) => `Fee ganho ${currency}`),
    ...currencies.map((currency) => `Acumulado no ano ${currency}`),
    ...currencies.map((currency) => `Fee perdido ${currency}`),
  ];
  const lastColumn = columnName(headers.length);
  const rows: WorkbookCell[][] = [
    [cell("Acumulado do ano", STYLE.title)],
    [
      cell(
        "Ganhas e perdidas pelo mês da data de fechamento, em todas as bases e de todos os responsáveis, inclusive ex-vendedores. Oportunidades abertas não entram nesta aba.",
        STYLE.wrapped,
      ),
    ],
  ];

  for (const year of years) {
    const inYear = dated.filter((opportunity) => closingYearMonth(opportunity)!.startsWith(`${year}-`));
    const latestMonth = Math.max(0, ...inYear.map((opportunity) => Number(closingYearMonth(opportunity)!.slice(5, 7))));
    const lastMonth = year < currentYear ? 12 : Math.max(year === currentYear ? currentMonth : 1, latestMonth);
    const running = new Map(currencies.map((currency) => [currency, 0]));
    rows.push([empty()], [cell(String(year), STYLE.section)], headerRow(headers));
    for (let month = 1; month <= lastMonth; month++) {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      const items = inYear.filter((opportunity) => closingYearMonth(opportunity) === key);
      const won = items.filter(isWon);
      const lost = items.filter(isLost);
      for (const currency of currencies) running.set(currency, running.get(currency)! + feeTotal(won, currency));
      rows.push([
        cell(monthName(month)),
        cell(won.length, STYLE.integer),
        cell(lost.length, STYLE.integer),
        cell(winRate(won.length, lost.length), STYLE.percent),
        ...currencies.map((currency) => cell(feeTotal(won, currency), STYLE.currency)),
        ...currencies.map((currency) => cell(running.get(currency)!, STYLE.currency)),
        ...currencies.map((currency) => cell(feeTotal(lost, currency), STYLE.currency)),
      ]);
    }
    const won = inYear.filter(isWon);
    const lost = inYear.filter(isLost);
    rows.push([
      cell(`Total de ${year}`, STYLE.header),
      cell(won.length, STYLE.totalInteger),
      cell(lost.length, STYLE.totalInteger),
      cell(winRate(won.length, lost.length), STYLE.percent),
      ...currencies.map((currency) => cell(feeTotal(won, currency), STYLE.totalCurrency)),
      ...currencies.map((currency) => cell(feeTotal(won, currency), STYLE.totalCurrency)),
      ...currencies.map((currency) => cell(feeTotal(lost, currency), STYLE.totalCurrency)),
    ]);
  }

  if (undated.length) {
    const won = undated.filter(isWon);
    const lost = undated.filter(isLost);
    rows.push(
      [empty()],
      [cell("Fechadas sem data de fechamento", STYLE.section)],
      [
        cell(
          "Não entram em nenhum mês. Informe a data de fechamento no CRM para que contem no ano certo.",
          STYLE.subtitle,
        ),
      ],
      headerRow(headers),
      [
        cell("Sem data"),
        cell(won.length, STYLE.integer),
        cell(lost.length, STYLE.integer),
        cell(winRate(won.length, lost.length), STYLE.percent),
        ...currencies.map((currency) => cell(feeTotal(won, currency), STYLE.currency)),
        ...currencies.map(() => empty()),
        ...currencies.map((currency) => cell(feeTotal(lost, currency), STYLE.currency)),
      ],
    );
  }

  return {
    name: "Acumulado do ano",
    rows,
    widths: [22, 10, 10, 14, ...currencies.flatMap(() => [18, 20, 18])],
    merges: [`A1:${lastColumn}1`, `A2:${lastColumn}2`],
    rowHeights: { 2: 30 },
  };
}

// Uma linha por responsável, com quem saiu da empresa somado em "Ex-vendedores",
// para que o total bata com o Resumo.
function sellersSheet(opportunities: Opportunity[]): WorksheetDefinition {
  const currencies = currenciesIn(opportunities);
  const groups = new Map<string, Opportunity[]>();
  for (const opportunity of opportunities) {
    const key = isFormerSeller(opportunity.seller)
      ? FORMER_SELLERS_LABEL
      : opportunity.seller.trim() || "Sem responsável";
    groups.set(key, [...(groups.get(key) ?? []), opportunity]);
  }
  const names = [...groups.keys()]
    .filter((name) => name !== FORMER_SELLERS_LABEL)
    .sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (groups.has(FORMER_SELLERS_LABEL)) names.push(FORMER_SELLERS_LABEL);

  const row = (label: string, items: Opportunity[], total: boolean) => {
    const open = items.filter(isOpen);
    const won = items.filter(isWon);
    const lost = items.filter(isLost);
    const integer = total ? STYLE.totalInteger : STYLE.integer;
    const money = total ? STYLE.totalCurrency : STYLE.currency;
    return [
      cell(label, total ? STYLE.header : STYLE.normal),
      cell(items.length, integer),
      cell(open.length, integer),
      cell(won.length, integer),
      cell(lost.length, integer),
      cell(winRate(won.length, lost.length), STYLE.percent),
      ...currencies.map((currency) => cell(feeTotal(open, currency), money)),
      ...currencies.map((currency) => cell(feeTotal(won, currency), money)),
      cell(items.filter((opportunity) => opportunityFee(opportunity) === null).length, integer),
    ];
  };

  const headers = [
    "Responsável",
    "Oportunidades",
    "Abertas",
    "Ganhas",
    "Perdidas",
    "Taxa de ganho",
    ...currencies.map((currency) => `Fee em aberto ${currency}`),
    ...currencies.map((currency) => `Fee ganho ${currency}`),
    "Sem fee",
  ];
  const rows = [
    headerRow(headers),
    ...names.map((name) => row(crmDisplayName(name), groups.get(name)!, false)),
    row("Total", opportunities, true),
  ];
  return {
    name: "Por responsável",
    rows,
    widths: [28, 15, 12, 12, 12, 14, ...currencies.flatMap(() => [18, 18]), 12],
    freezeRows: 1,
    autoFilter: `A1:${columnName(headers.length)}${Math.max(rows.length - 1, 1)}`,
  };
}

interface ClientSummary {
  record: ClientRecord | null;
  name: string;
  opportunities: Opportunity[];
}

const normalizedName = (value: string) => value.trim().toLocaleLowerCase("pt-BR");

export function isBrazilian(country?: string) {
  const value = (country ?? "").trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
  return !value || ["brasil", "brazil", "br", "bra"].includes(value);
}

// Brasil: endereço, cidade - UF e CEP. Exterior: cidade, estado ou província e país.
export function clientLocation(client: ClientRecord) {
  const parts = isBrazilian(client.country)
    ? [
        client.address,
        [client.city, client.state].filter(Boolean).join(" - "),
        client.postalCode && `CEP ${client.postalCode}`,
      ]
    : [client.city, client.state, client.country];
  return parts.filter(Boolean).join(", ");
}

export function missingLocation(client: ClientRecord) {
  const missing = (
    isBrazilian(client.country)
      ? [!client.address && "endereço", !client.city && "cidade", !client.state && "estado"]
      : [!client.city && "cidade"]
  ).filter((item): item is string => Boolean(item));
  if (!missing.length) return "";
  const text = missing.length > 1 ? `${missing.slice(0, -1).join(", ")} e ${missing[missing.length - 1]}` : missing[0];
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Liga cada oportunidade ao cadastro do cliente (pelo id ou pelo nome). Nomes usados em
// oportunidades sem cadastro também entram, para a lista ter todos os clientes.
function summarizeClients(clients: ClientRecord[], opportunities: Opportunity[]): ClientSummary[] {
  const byId = new Map(clients.map((client) => [client.id, client]));
  const byName = new Map<string, ClientRecord>();
  for (const client of clients) {
    for (const name of [client.legalName, client.tradeName]) {
      if (name && !byName.has(normalizedName(name))) byName.set(normalizedName(name), client);
    }
  }
  const linked = new Map<string, Opportunity[]>();
  const withoutRecord = new Map<string, { name: string; items: Opportunity[] }>();
  for (const opportunity of opportunities) {
    const record =
      (opportunity.clientId && byId.get(opportunity.clientId)) || byName.get(normalizedName(opportunity.clientName));
    if (record) {
      linked.set(record.id, [...(linked.get(record.id) ?? []), opportunity]);
    } else if (opportunity.clientName.trim()) {
      const key = normalizedName(opportunity.clientName);
      const entry = withoutRecord.get(key) ?? { name: opportunity.clientName.trim(), items: [] };
      entry.items.push(opportunity);
      withoutRecord.set(key, entry);
    }
  }

  const missingLast = (value?: string) => value?.trim() || "￿";
  const sortKey = ({ record, name }: ClientSummary) =>
    !record
      ? ["2", "", "", name]
      : isBrazilian(record.country)
        ? ["0", missingLast(record.state), missingLast(record.city), name]
        : ["1", missingLast(record.country), missingLast(record.city), name];

  return [
    ...clients.map((record) => ({
      record,
      name: record.tradeName || record.legalName,
      opportunities: linked.get(record.id) ?? [],
    })),
    ...[...withoutRecord.values()].map(({ name, items }) => ({ record: null, name, opportunities: items })),
  ].sort((a, b) => {
    const left = sortKey(a);
    const right = sortKey(b);
    for (let index = 0; index < left.length; index++) {
      const order = left[index].localeCompare(right[index], "pt-BR");
      if (order) return order;
    }
    return 0;
  });
}

function originLabel(record: ClientRecord | null) {
  if (!record) return "Sem cadastro";
  return isBrazilian(record.country) ? "Brasil" : "Exterior";
}

function wonFeeText(opportunities: Opportunity[]) {
  const won = opportunities.filter(isWon);
  return currenciesIn(won)
    .map((currency) => ({ currency, total: feeTotal(won, currency) }))
    .filter(({ total }) => total > 0)
    .map(({ currency, total }) => formatMoney(total, currency))
    .join(" + ");
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function clientsSheet(summaries: ClientSummary[]): WorksheetDefinition {
  const headers = [
    "Cliente",
    "Razão social",
    "CNPJ / Tax ID",
    "Brasil ou exterior",
    "Localização",
    "País",
    "Estado",
    "Cidade",
    "Endereço",
    "CEP",
    "O que falta na localização",
    "Ponto focal",
    "Telefone",
    "E-mail",
    "Bases",
    "Responsáveis",
    "Oportunidades",
    "Abertas",
    "Ganhas",
    "Fee ganho",
    "Última interação",
    "Observações",
  ];
  const rows: WorkbookCell[][] = [headerRow(headers)];
  for (const { record, name, opportunities } of summaries) {
    const lastInteraction = opportunities
      .map((opportunity) => opportunity.lastInteractionAt)
      .filter(Boolean)
      .sort()
      .pop();
    const missing = record ? missingLocation(record) : "Cliente sem cadastro";
    rows.push([
      cell(name),
      cell(record?.legalName ?? ""),
      cell(record?.taxId ?? ""),
      cell(originLabel(record)),
      cell(record ? clientLocation(record) : "", STYLE.wrapped),
      cell(record ? record.country || "Brasil" : ""),
      cell(record?.state ?? ""),
      cell(record?.city ?? ""),
      cell(record?.address ?? "", STYLE.wrapped),
      cell(record?.postalCode ?? ""),
      cell(missing, missing ? STYLE.amber : STYLE.normal),
      cell(record?.focalPoint ?? ""),
      cell(record?.companyPhone ?? ""),
      cell(record?.contactEmail ?? ""),
      cell(unique(opportunities.map((opportunity) => shortLabel(opportunity.businessUnit))).join(", ")),
      cell(unique(opportunities.map((opportunity) => crmDisplayName(opportunity.seller))).join(", ")),
      cell(opportunities.length, STYLE.integer),
      cell(opportunities.filter(isOpen).length, STYLE.integer),
      cell(opportunities.filter(isWon).length, STYLE.integer),
      cell(wonFeeText(opportunities)),
      cell(excelDateSerial(lastInteraction), STYLE.date),
      cell(record?.notes ?? "", STYLE.wrapped),
    ]);
  }
  return {
    name: "Clientes",
    rows,
    widths: [30, 34, 20, 16, 46, 16, 10, 20, 40, 12, 26, 24, 18, 30, 28, 28, 15, 10, 10, 24, 16, 40],
    freezeRows: 1,
    freezeColumns: 1,
    autoFilter: `A1:${columnName(headers.length)}${Math.max(rows.length, 1)}`,
  };
}

// Clientes agrupados por cidade, para planejar visitas e envios.
function localitySheet(summaries: ClientSummary[]): WorksheetDefinition {
  const notInformed = "Não informado";
  const groups = new Map<string, { origin: string; country: string; state: string; city: string; names: string[] }>();
  for (const { record, name } of summaries) {
    const brazilian = record ? isBrazilian(record.country) : false;
    const entry = {
      origin: originLabel(record),
      country: record ? record.country || "Brasil" : "",
      state: record ? record.state || (brazilian ? notInformed : "") : "",
      city: record ? record.city || notInformed : "",
      names: [] as string[],
    };
    const key = [entry.origin, entry.country, entry.state, entry.city].map(normalizedName).join("|");
    const group = groups.get(key) ?? entry;
    group.names.push(name);
    groups.set(key, group);
  }
  const headers = ["Brasil ou exterior", "País", "Estado", "Cidade", "Clientes", "Nomes"];
  const rows: WorkbookCell[][] = [headerRow(headers)];
  for (const group of groups.values()) {
    rows.push([
      cell(group.origin),
      cell(group.country),
      cell(group.state),
      cell(group.city),
      cell(group.names.length, STYLE.integer),
      cell(group.names.join("; "), STYLE.wrapped),
    ]);
  }
  rows.push([cell("Total", STYLE.header), empty(), empty(), empty(), cell(summaries.length, STYLE.totalInteger)]);
  return {
    name: "Por cidade",
    rows,
    widths: [18, 18, 16, 24, 10, 80],
    freezeRows: 1,
    autoFilter: `A1:F${Math.max(rows.length - 1, 1)}`,
  };
}
