import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const result = await build({
  stdin: {
    contents: `
      export * from './src/utils/opportunityStatus';
      export * from './src/utils/panelMetrics';
      export { applyStageMove, REOPENED_PROBABILITY } from './src/utils/opportunityLifecycle';
      import React from 'react';
      import { LossReasonDialog } from './src/components/LossReasonDialog';
      import { AddOpportunityForm } from './src/components/AddOpportunityForm';
      export const renderLossDialog = (props) => renderToStaticMarkup(React.createElement(LossReasonDialog, {
        onConfirm: async () => {}, onCancel: () => {}, ...props,
      }));
      export const renderForm = (props) => renderToStaticMarkup(React.createElement(AddOpportunityForm, {
        onSubmit: async () => {}, onCancel: () => {}, onAddOption: async () => {}, onAddClient: async () => ({}),
        onDeleteOption: async () => {}, selectedBusinessUnit: 'freight_projects',
        optionLists: { clientOptions: [], sellers: [], services: [], servicesBySegment: {} },
        ...props,
      }));
      import { renderToStaticMarkup } from 'react-dom/server';
      import { OpportunityList } from './src/components/OpportunityList';
      export const renderList = (props) => renderToStaticMarkup(React.createElement(OpportunityList, {
        quickFilter: 'all', onQuickFilterChange: () => {}, selectedMonth: '2026-12', onMonthChange: () => {},
        monthOptions: [], hiddenClosedCount: 0, onOpen: () => {}, onMove: async () => {}, canExport: false, onExport: () => {},
        ...props,
      }));
    `,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
  define: {
    "import.meta.env": JSON.stringify({ VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" }),
  },
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(require, mod, mod.exports);
const api = mod.exports;

// "Sem interação" é contado a partir de hoje; as datas dos casos são relativas a hoje.
function daysAgo(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}
const today = daysAgo(0);

const base = {
  businessUnit: "freight_projects",
  clientName: "Cliente",
  opportunityName: "Cotação",
  segment: "Projetos",
  service: "Carga Projeto",
  seller: "Ana",
  value: 1000,
  fee: 100,
  currency: "BRL",
  probability: 50,
  enteredAt: "2026-11-01",
  lastInteractionAt: daysAgo(1),
  nextActionDate: daysAgo(-3),
  nextStep: "Ligar para o cliente",
  source: "inbound",
  leadType: "Nets",
  stage: "Negociação",
  priority: "alta",
  temperature: "quente",
  stageHistory: {},
};

const records = [
  { ...base, id: "upcoming", clientName: "Próxima" },
  { ...base, id: "late", clientName: "Atrasada", nextActionDate: daysAgo(5), lastInteractionAt: daysAgo(10) },
  { ...base, id: "no-next", clientName: "Sem ação", nextActionDate: undefined, fee: null },
  { ...base, id: "text-no-next", clientName: "Texto", nextStep: "Sem próxima ação definida" },
  {
    ...base,
    id: "won",
    clientName: "Ganha",
    stage: "Fechado - Ganhou",
    closedAt: "2026-12-03",
    enteredAt: "2026-11-23",
    seller: "Bruno",
    currency: "USD",
    fee: 300,
  },
  {
    ...base,
    id: "lost",
    clientName: "Perdida",
    stage: "Fechado - Perdido",
    closedAt: "2026-12-05",
    enteredAt: "2026-11-15",
    lossReason: "preço",
  },
  { ...base, id: "former", clientName: "Antigo", seller: "Paulo Penna" },
];

test("filtros rápidos usam o mesmo critério do painel", () => {
  const ids = (filter) =>
    records.filter((record) => api.matchesQuickFilter(record, filter, today)).map((record) => record.id);
  assert.deepEqual(ids("overdue"), ["late"]);
  assert.deepEqual(ids("noNextAction"), ["no-next", "text-no-next"]);
  assert.deepEqual(ids("stalled"), ["late"]);
  assert.deepEqual(ids("noFee"), ["no-next"]);
  assert.deepEqual(ids("closed"), ["won", "lost"]);
  assert.equal(ids("all").length, records.length);
});

test("lista põe atrasadas primeiro e fechadas por último", () => {
  const order = api.sortForFollowUp(records, today).map((record) => record.id);
  assert.equal(order[0], "late");
  assert.deepEqual(order.slice(1, 3).sort(), ["no-next", "text-no-next"]);
  assert.deepEqual(order.slice(-2), ["lost", "won"]);
});

test("próxima ação explica atraso, falta de ação e resultado", () => {
  const late = api.describeFollowUp(records[1], today);
  assert.equal(late.overdue, "Atrasada há 5 dias");
  assert.equal(late.stalled, "Sem interação há 10 dias");
  assert.ok(late.needsAction);
  const none = api.describeFollowUp(records[2], today);
  assert.equal(none.date, "Sem próxima ação");
  assert.equal(none.text, "Defina o próximo passo");
  const lost = api.describeFollowUp(records[5], today);
  assert.equal(lost.text, "Perdida: preço");
  assert.match(lost.date, /^Fechada em /);
  assert.equal(api.pluralDays(1), "1 dia");
});

test("painel por responsável soma só o mês e deixa o ex-vendedor de fora", () => {
  const rows = api.summarizeBySeller(records, "2026-12");
  assert.deepEqual(
    rows.map((row) => row.seller),
    ["Bruno", "Ana"],
  );
  const ana = rows.find((row) => row.seller === "Ana");
  assert.equal(ana.openCount, 4);
  assert.deepEqual(ana.openFee, { BRL: 300 });
  assert.equal(ana.openWithoutFee, 1);
  assert.equal(ana.stalled, 1);
  assert.equal(ana.lost, 1);
  const bruno = rows.find((row) => row.seller === "Bruno");
  assert.equal(bruno.won, 1);
  assert.deepEqual(bruno.wonFee, { USD: 300 });
  assert.deepEqual(
    api.summarizeBySeller(records, "2026-11").map((row) => row.won + row.lost),
    [0],
  );
});

test("funil, motivos de perda e ciclo médio do mês", () => {
  const negotiation = api.summarizeByStage(records).find((row) => row.stage === "Negociação");
  assert.equal(negotiation.openCount, 5);
  assert.deepEqual(negotiation.openFee, { BRL: 400 });
  assert.equal(negotiation.advanced, null);
  assert.deepEqual(api.summarizeLossReasons(records, "2026-12"), [{ reason: "preço", count: 1, fee: { BRL: 100 } }]);
  assert.equal(api.averageCycleDays(records, "2026-12"), 15);
  assert.equal(api.averageCycleDays(records, "2026-10"), null);
  assert.deepEqual(api.addAmounts([{ BRL: 0.1 }, { BRL: 0.2, EUR: 5 }]), { BRL: 0.3, EUR: 5 });
  // Intl separa moeda e número com espaço não separável.
  assert.equal(api.currencySentence({ USD: 300, BRL: 100 }).replace(/\s/g, " "), "BRL 100,00, USD 300,00");
  assert.equal(api.monthLabel("2026-12"), "dezembro de 2026");
});

test("lista mostra contagens dos filtros e marca a próxima ação atrasada", () => {
  const html = api.renderList({ opportunities: records });
  assert.match(html, /aria-pressed="true"[^>]*>Todas<span[^>]*>7<\/span>/);
  assert.match(html, />Atrasadas<span[^>]*>1<\/span>/);
  assert.match(html, />Sem próxima ação<span[^>]*>2<\/span>/);
  assert.ok(html.includes("Atrasada há 5 dias"));
  assert.ok(html.includes("7 oportunidades, ordenadas pela próxima ação."));
  const filtered = api.renderList({ opportunities: records, quickFilter: "overdue" });
  assert.ok(filtered.includes("1 oportunidade, ordenadas pela próxima ação."));
  assert.ok(!filtered.includes(">Próxima<"));
});

test("sem mês escolhido vale para todos os meses, inclusive fechadas sem data", () => {
  const legacy = { ...base, id: "legacy", stage: "Fechado - Ganhou", closedAt: undefined, fee: 50 };
  const older = { ...records[4], id: "older", closedAt: "2026-08-20" };
  const all = [...records, legacy, older];
  assert.ok(api.closedInMonth(legacy, ""));
  assert.ok(!api.closedInMonth(legacy, "2026-12"));
  assert.ok(!api.closedInMonth(records[0], ""));
  assert.deepEqual(api.closingMonths(all, "2026-12-15"), ["2026-12", "2026-08"]);
  assert.equal(api.monthLabel(""), "todos os meses");
  // Ciclo médio ignora quem não tem data de fechamento.
  assert.equal(api.averageCycleDays(all, ""), api.averageCycleDays([...records, older], ""));
  const bruno = api.summarizeBySeller(all, "").find((row) => row.seller === "Bruno");
  assert.equal(bruno.won, 2);
  const html = api.renderList({ opportunities: all, selectedMonth: "", monthOptions: ["2026-12", "2026-08"] });
  assert.ok(html.includes("Mostrando oportunidades de todos os meses."));
  assert.match(html, />Fechadas<span[^>]*>4<\/span>/);
  assert.match(html, /<option value="2026-08">Agosto de 2026<\/option>/);
});

test("etapa muda direto na lista: ganha, perdida com motivo e reaberta", () => {
  const open = { ...base, id: "open", probability: 60, closedAt: undefined, lossReason: undefined };
  const won = api.applyStageMove(open, "Fechado - Ganhou", undefined, "2026-12-15", "2026-12-15");
  assert.equal(won.probability, 100);
  assert.equal(won.closedAt, "2026-12-15");
  assert.equal(won.lastInteractionAt, "2026-12-15");
  assert.equal(won.stageHistory["Fechado - Ganhou"], "2026-12-15");
  // Uma ganha pode virar perdida: guarda o motivo e a data da mudança.
  const lost = api.applyStageMove(
    { ...won, closedAt: "2026-12-01" },
    "Fechado - Perdido",
    "preço",
    "2026-12-16",
    "2026-12-16",
  );
  assert.equal(lost.probability, 0);
  assert.equal(lost.lossReason, "preço");
  assert.equal(lost.closedAt, "2026-12-16");
  // Reaberta: sai a data de fechamento e o motivo, e a probabilidade volta à de uma oportunidade nova.
  const reopened = api.applyStageMove(lost, "Negociação", undefined, "2026-12-17", "2026-12-17");
  assert.equal(reopened.closedAt, undefined);
  assert.equal(reopened.lossReason, undefined);
  assert.equal(reopened.probability, api.REOPENED_PROBABILITY);
  assert.equal(api.applyStageMove(open, "Proposta Enviada").probability, 60);
});

test("seletor de etapa vale também para fechadas e a perda pede só o motivo", () => {
  const html = api.renderList({ opportunities: [records[4]] });
  const select = html.match(/<select[^>]*aria-label="Etapa de [^"]*"[^>]*>/)[0];
  assert.doesNotMatch(select, / disabled=""/);
  const dialog = api.renderLossDialog({ opportunity: records[0] });
  assert.ok(dialog.includes("Marcar como perdida"));
  assert.ok(dialog.includes("Motivo da perda"));
  assert.match(dialog, /<option value="preço">Preço<\/option>/);
  assert.doesNotMatch(dialog, /name="nextStep"/);
});

test("formulário troca a base só para quem tem as duas", () => {
  const maritime = {
    ...base,
    id: "mar",
    businessUnit: "maritime_port",
    segment: "Serviços Portuários",
    service: "Apoio Portuário",
  };
  const manager = { role: "manager", sellerName: "Ana", allowedBusinessUnits: ["freight_projects", "maritime_port"] };
  const html = api.renderForm({ initial: maritime, currentUser: manager });
  assert.match(html, /<select[^>]*name="businessUnit"/);
  assert.match(html, /<option value="maritime_port" selected="">/);
  assert.ok(html.includes("Serviços Portuários"));
  assert.ok(!html.includes(">Freight Forwarder<"));
  const seller = { role: "seller", sellerName: "Ana", allowedBusinessUnits: ["freight_projects"] };
  const sellerHtml = api.renderForm({ initial: { ...base, id: "frt" }, currentUser: seller });
  assert.doesNotMatch(sellerHtml, /name="businessUnit"/);
  assert.match(sellerHtml, /name="businessUnitLabel"[^>]*readOnly|readOnly[^>]*name="businessUnitLabel"/i);
});

test("formulário mostra a data de fechamento só quando a cotação está fechada", () => {
  const closedAtInput = (html) => html.match(/<input[^>]*name="closedAt"[^>]*>/)?.[0] ?? "";
  const manager = { role: "manager", sellerName: "Ana", allowedBusinessUnits: ["freight_projects"] };
  assert.doesNotMatch(api.renderForm({ initial: { ...base, id: "open" }, currentUser: manager }), /name="closedAt"/);
  const won = api.renderForm({
    initial: { ...base, id: "won", stage: "Fechado - Ganhou", closedAt: "2026-03-20" },
    currentUser: manager,
  });
  assert.match(won, /Data de fechamento/);
  assert.match(closedAtInput(won), /value="2026-03-20"/);
  assert.match(closedAtInput(won), /required=""/);
  const fresh = closedAtInput(api.renderForm({ initialStage: "Fechado - Perdido", currentUser: manager }));
  assert.match(fresh, /required=""/);
  assert.match(fresh, /value="\d{4}-\d{2}-\d{2}"/);
  // Registro antigo fechado sem data não é obrigado a ganhar uma agora.
  const undated = api.renderForm({
    initial: { ...base, id: "old", stage: "Fechado - Perdido", lossReason: "preço" },
    currentUser: manager,
  });
  assert.match(closedAtInput(undated), /value=""/);
  assert.doesNotMatch(closedAtInput(undated), /required/);
});
