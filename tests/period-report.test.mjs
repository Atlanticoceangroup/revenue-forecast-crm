import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { unzipSync, strFromU8 } from "fflate";

const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
    export * from './src/utils/reportingPeriod';
    export * from './src/utils/periodMetrics';
    export * from './src/utils/opportunityLifecycle';
    export { buildPeriodWorkbook } from './src/utils/exportWorkbook';
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { PeriodReport } from './src/components/PeriodReport';
    export const renderReport = (props) => renderToStaticMarkup(React.createElement(PeriodReport, props));
  `,
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(
  createRequire(import.meta.url),
  mod,
  mod.exports,
);
const api = mod.exports;

const base = {
  id: "a",
  businessUnit: "freight_projects",
  clientName: "Cliente & Atlântico",
  opportunityName: "Proposta semanal",
  seller: "Erik",
  segment: "Projetos",
  service: "Consultoria",
  value: 2349,
  fee: 190,
  currency: "BRL",
  probability: 50,
  enteredAt: "2026-10-01",
  createdAt: "2026-11-02T12:00:00Z",
  lastInteractionAt: "2026-11-01",
  nextActionDate: "2026-11-10",
  nextStep: "Retornar contato",
  stage: "Proposta Enviada",
  stageHistory: { "Proposta Enviada": "2026-11-03" },
  source: "inbound",
  leadType: "Nets",
  priority: "alta",
  temperature: "quente",
};
const ranges = api.resolveReportRanges("thisWeek", "2026-11-06");
const fixtures = [
  base,
  {
    ...base,
    id: "b",
    currency: "USD",
    fee: 50,
    createdAt: "2026-10-28T12:00:00Z",
    stage: "Fechado - Ganhou",
    closedAt: "2026-11-06",
    stageHistory: { "Proposta Enviada": "2026-10-29" },
  },
  {
    ...base,
    id: "c",
    currency: "EUR",
    fee: null,
    createdAt: "2026-11-06T02:30:00Z",
    stage: "Fechado - Perdido",
    closedAt: "2026-11-05",
    stageHistory: {},
  },
  { ...base, id: "d", currency: "EUR", fee: 0, createdAt: undefined, stageHistory: {} },
  {
    ...base,
    id: "e",
    createdAt: "2026-10-30T12:00:00Z",
    stage: "Fechado - Ganhou",
    closedAt: "2026-10-30",
    stageHistory: { "Proposta Enviada": "2026-10-28" },
    fee: 200,
  },
];

test("semanas começam segunda-feira e comparam os mesmos dias já decorridos", () => {
  assert.deepEqual(ranges, {
    current: { start: "2026-11-02", end: "2026-11-06" },
    previous: { start: "2026-10-26", end: "2026-10-30" },
  });
  assert.deepEqual(api.resolveReportRanges("lastWeek", "2026-11-06"), {
    current: { start: "2026-10-26", end: "2026-11-01" },
    previous: { start: "2026-10-19", end: "2026-10-25" },
  });
  assert.deepEqual(api.resolveReportRanges("thisWeek", "2026-11-02").current, {
    start: "2026-11-02",
    end: "2026-11-02",
  });
  assert.deepEqual(api.resolveReportRanges("thisWeek", "2026-11-01").current, {
    start: "2026-10-26",
    end: "2026-11-01",
  });
  assert.deepEqual(api.resolveReportRanges("thisWeek", "2027-01-01").previous, {
    start: "2026-12-21",
    end: "2026-12-25",
  });
});

test("mês e personalizado tratam virada de ano, ano bissexto e limites inclusivos", () => {
  assert.deepEqual(api.resolveReportRanges("thisMonth", "2026-11-06"), {
    current: { start: "2026-11-01", end: "2026-11-06" },
    previous: { start: "2026-10-01", end: "2026-10-06" },
  });
  assert.deepEqual(api.resolveReportRanges("thisMonth", "2024-03-31").previous, {
    start: "2024-02-01",
    end: "2024-02-29",
  });
  assert.deepEqual(api.resolveReportRanges("thisMonth", "2026-01-02").previous, {
    start: "2025-12-01",
    end: "2025-12-02",
  });
  assert.deepEqual(
    api.resolveReportRanges("custom", "2026-11-06", { start: "2026-11-01", end: "2026-11-03" }).previous,
    { start: "2026-10-29", end: "2026-10-31" },
  );
  assert.equal(api.rangeDays({ start: "2024-02-28", end: "2024-03-01" }), 3);
  assert.equal(api.inRange("2026-11-02", ranges.current), true);
  assert.equal(api.inRange("2026-11-06", ranges.current), true);
  assert.equal(api.inRange("2026-11-07", ranges.current), false);
  for (const range of [
    { start: "", end: "2026-11-01" },
    { start: "2026-02-30", end: "2026-03-01" },
    { start: "2026-11-07", end: "2026-11-06" },
  ])
    assert.throws(() => api.resolveReportRanges("custom", "2026-11-06", range));
});

test("datas usam São Paulo sem depender do fuso do computador", () => {
  assert.equal(api.reportDate("2026-11-06T02:59:59Z"), "2026-11-05");
  assert.equal(api.reportDate("2026-11-06T03:00:00Z"), "2026-11-06");
  assert.equal(api.reportDate("2026-11-06T00:00:00-03:00"), "2026-11-06");
  assert.equal(api.reportDate("2026-11-06"), "2026-11-06");
  for (const value of [undefined, "", "inválido", "2026-02-30", "2026-02-30T12:00:00Z", "2026-11-06T12:00:00"])
    assert.equal(api.reportDate(value), undefined);
});

test("criação, primeiro envio e fechamento são contados por datas distintas", () => {
  const report = api.calculatePeriodReport(fixtures, ranges);
  assert.deepEqual(report.current.counts, { created: 2, proposals: 1, won: 1, lost: 1 });
  assert.deepEqual(report.previous.counts, { created: 2, proposals: 2, won: 1, lost: 0 });
  assert.equal(report.current.winRate, 0.5);
  assert.equal(report.previous.winRate, 1);
  assert.equal(report.missingCreatedDate, 1);
  assert.equal(report.missingProposalDate, 1);
  assert.equal(
    api.opportunityReportDate(base, "created"),
    "2026-11-02",
    "Não usa a entrada no funil como criação do cadastro",
  );
  assert.equal(api.opportunityReportDate({ ...base, createdAt: undefined }, "created"), undefined);
  assert.deepEqual(
    api.reportOpportunities(fixtures, ranges.current, "proposal").map((item) => item.id),
    ["a"],
  );
  assert.deepEqual(
    api.reportOpportunities(fixtures, ranges.current, "closed").map((item) => item.id),
    ["b", "c"],
  );
  assert.deepEqual(
    api.reportOpportunities([{ ...base, closedAt: "2026-11-04" }], ranges.current, "closed"),
    [],
    "Oportunidade reaberta não conta como ganho atual",
  );
  assert.equal(
    api.calculatePeriodReport([{ ...base, stage: "Fechado - Ganhou", closedAt: undefined }], ranges).missingClosedDate,
    1,
  );
});

test("fees são isolados por moeda, distinguindo pendência de zero confirmado", () => {
  const report = api.calculatePeriodReport(fixtures, ranges);
  const brl = report.byCurrency.find((group) => group.currency === "BRL");
  const usd = report.byCurrency.find((group) => group.currency === "USD");
  const eur = report.byCurrency.find((group) => group.currency === "EUR");
  assert.equal(brl.current.proposedGross, 2349);
  assert.equal(brl.current.proposedFee, 190);
  assert.equal(brl.previous.wonFee, 200);
  assert.equal(usd.current.wonFee, 50);
  assert.equal(usd.previous.proposedFee, 50);
  assert.equal(eur.current.lostFee, 0);
  assert.equal(eur.current.missingLostFee, 1);
  const zero = api.calculatePeriodReport([{ ...base, fee: 0 }], ranges).byCurrency[0];
  assert.equal(zero.current.proposedFee, 0);
  assert.equal(zero.current.missingProposedFee, 0);
  assert.deepEqual(api.periodChange(2, 0), { difference: 2, percent: null });
  assert.deepEqual(api.periodChange(0, 2), { difference: -2, percent: -1 });
});

test("soma das semanas reconcilia com os totais e inclui semanas vazias", () => {
  const selection = api.resolveReportRanges("custom", "2026-11-06", { start: "2026-10-27", end: "2026-11-20" });
  const report = api.calculatePeriodReport(fixtures, selection);
  assert.equal(report.weekly.length, 4);
  assert.equal(report.weekly[0].start, "2026-10-27");
  assert.equal(report.weekly.at(-1).end, "2026-11-20");
  for (const key of ["created", "proposals", "won", "lost"])
    assert.equal(
      report.weekly.reduce((sum, week) => sum + week[key], 0),
      report.current.counts[key],
    );
  assert.equal(report.weekly.at(-1).proposals, 0);
});

test("editar dados não inventa envio nem fechamento de registros antigos", () => {
  const legacy = { ...base, stageHistory: {} };
  assert.equal(
    api.opportunityLifecycle(legacy, legacy.stage, legacy.enteredAt, "2026-11-06").stageHistory["Proposta Enviada"],
    undefined,
  );
  const closed = { ...legacy, stage: "Fechado - Ganhou" };
  assert.equal(api.opportunityLifecycle(closed, closed.stage, closed.enteredAt, "2026-11-06").closedAt, undefined);
  assert.equal(
    api.opportunityLifecycle(base, "Proposta Enviada", base.enteredAt, "2026-11-06").stageHistory["Proposta Enviada"],
    "2026-11-03",
  );
  const changed = api.opportunityLifecycle(
    { ...legacy, stage: "Prospecção" },
    "Proposta Enviada",
    legacy.enteredAt,
    "2026-11-06",
  );
  assert.equal(changed.stageHistory["Proposta Enviada"], "2026-11-06");
  assert.equal(
    api.opportunityLifecycle(null, "Proposta Enviada", "2026-11-06", "2026-11-06").stageHistory["Proposta Enviada"],
    "2026-11-06",
  );
  assert.equal(api.opportunityLifecycle(base, "Fechado - Ganhou", base.enteredAt, "2026-11-06").closedAt, "2026-11-06");
  assert.equal(
    api.opportunityLifecycle(
      { ...base, stage: "Fechado - Ganhou", closedAt: "2026-11-01" },
      "Fechado - Ganhou",
      base.enteredAt,
      "2026-11-06",
    ).closedAt,
    "2026-11-01",
  );
});

function xmlCell(xml, reference) {
  return xml.match(new RegExp('<c r="' + reference + '"[^>]*>(.*?)</c>'))?.[1] ?? "";
}

test("planilha de período reconcilia totais, datas, critérios e comparação", async () => {
  const options = {
    opportunities: fixtures,
    businessUnit: "freight_projects",
    generatedBy: "Erik",
    ranges,
    criterion: "proposal",
  };
  const files = unzipSync(await api.buildPeriodWorkbook(options));
  const workbook = strFromU8(files["xl/workbook.xml"]);
  for (const name of ["Relatório período", "Semanas", "Oportunidades atuais", "Período anterior"])
    assert.ok(workbook.includes(name));
  const summary = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.ok(xmlCell(summary, "B6").includes("Primeiro envio da proposta"));
  assert.equal(xmlCell(summary, "B8"), "<v>2</v>");
  assert.equal(xmlCell(summary, "B9"), "<v>1</v>");
  assert.equal(xmlCell(summary, "C9"), "<v>2</v>");
  assert.equal(xmlCell(summary, "D9"), "<v>-1</v>");
  assert.equal(xmlCell(summary, "E9"), "<v>-0.5</v>");
  assert.ok(summary.includes("sem reconstrução de preços históricos"));
  const current = strFromU8(files["xl/worksheets/sheet3.xml"]);
  const previous = strFromU8(files["xl/worksheets/sheet4.xml"]);
  assert.equal((current.match(/<row /g) ?? []).length, 2);
  assert.equal((previous.match(/<row /g) ?? []).length, 3);
  assert.ok(current.includes('autoFilter ref="A1:AA2"'));
  assert.ok(current.includes("Cliente &amp; Atlântico"));
  assert.notEqual(xmlCell(current, "Z2"), "");
  assert.notEqual(xmlCell(current, "AA2"), "");
  const closed = unzipSync(await api.buildPeriodWorkbook({ ...options, criterion: "closed" }));
  const detail = strFromU8(closed["xl/worksheets/sheet3.xml"]);
  assert.equal((detail.match(/<row /g) ?? []).length, 3);
  assert.ok(detail.includes("USD"));
  assert.ok(detail.includes("EUR"));
  await assert.rejects(
    api.buildPeriodWorkbook({ ...options, ranges: { ...ranges, current: { start: "2026-11-10", end: "2026-11-01" } } }),
  );
});

test("relatório vazio e acesso de vendedor têm estados explícitos", async () => {
  const props = { opportunities: [], businessUnit: "freight_projects", generatedBy: "Vendedor", canExport: false };
  const html = api.renderReport(props);
  for (const label of [
    "Esta semana",
    "Semana passada",
    "Este mês",
    "Personalizado",
    "Oportunidades criadas",
    "Propostas enviadas",
    "Primeiro envio da proposta",
    "Nenhuma atividade registrada",
  ])
    assert.ok(html.includes(label), label);
  assert.ok(!html.includes("Exportar este relatório"));
  assert.ok(api.renderReport({ ...props, canExport: true }).includes("Exportar este relatório"));
  const report = api.calculatePeriodReport([], ranges);
  assert.equal(report.current.winRate, 0);
  assert.deepEqual(report.byCurrency, []);
  const bytes = await api.buildPeriodWorkbook({ ...props, ranges, criterion: "proposal" });
  const files = unzipSync(bytes);
  assert.ok(files["xl/workbook.xml"]);
  assert.equal((strFromU8(files["xl/worksheets/sheet3.xml"]).match(/<row /g) ?? []).length, 1);
});

test("cotação antiga entra no mês em que foi fechada, não no dia do cadastro", () => {
  const created = api.opportunityLifecycle(null, "Fechado - Ganhou", "2026-03-02", "2026-12-20", "2026-03-20");
  assert.equal(created.closedAt, "2026-03-20");
  assert.deepEqual(created.stageHistory, { Prospecção: "2026-03-02", "Fechado - Ganhou": "2026-03-20" });
  const closed = {
    ...base,
    stage: "Fechado - Perdido",
    closedAt: "2026-11-01",
    stageHistory: { "Fechado - Perdido": "2026-11-01" },
  };
  const fixed = api.opportunityLifecycle(closed, closed.stage, closed.enteredAt, "2026-12-20", "2026-10-15");
  assert.equal(fixed.closedAt, "2026-10-15");
  assert.equal(fixed.stageHistory["Fechado - Perdido"], "2026-10-15");
  // Sem data escolhida, nada muda: fechar pela lista continua usando a data de hoje.
  assert.equal(api.opportunityLifecycle(base, "Fechado - Ganhou", base.enteredAt, "2026-12-20").closedAt, "2026-12-20");
  assert.equal(
    api.opportunityLifecycle(base, "Negociação", base.enteredAt, "2026-12-20", "2026-10-15").closedAt,
    undefined,
  );
});

test("data de fechamento não pode faltar, ser futura nem anterior à entrada", () => {
  assert.equal(api.closingDateError("2026-03-20", "2026-03-02", "2026-12-20"), null);
  assert.equal(api.closingDateError("2026-12-20", "2026-12-20", "2026-12-20"), null);
  assert.match(api.closingDateError("", "2026-03-02", "2026-12-20"), /Informe a data/);
  assert.equal(api.closingDateError("", "2026-03-02", "2026-12-20", true), null);
  assert.match(api.closingDateError("2026-12-21", "2026-03-02", "2026-12-20"), /depois de hoje/);
  assert.match(api.closingDateError("2026-03-01", "2026-03-02", "2026-12-20"), /antes da entrada/);
  assert.match(api.closingDateError("2026-02-30", "2026-01-02", "2026-12-20"), /válida/);
});
