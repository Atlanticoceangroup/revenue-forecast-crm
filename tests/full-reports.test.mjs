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
    export * from './src/utils/fullReports';
    export { opportunitiesInAllowedBases } from './src/utils/opportunityVisibility';
    import React from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import { FullReports } from './src/components/FullReports';
    export const renderFullReports = (props) => renderToStaticMarkup(React.createElement(FullReports, props));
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
  businessUnit: "freight_projects",
  clientName: "Cliente Base",
  opportunityName: "Cotação",
  seller: "Erik",
  segment: "Projetos",
  service: "Carga Projeto",
  value: 1000,
  fee: 100,
  currency: "BRL",
  probability: 50,
  enteredAt: "2026-01-05",
  lastInteractionAt: "2026-11-01",
  nextStep: "Retornar",
  stage: "Proposta Enviada",
  stageHistory: {},
  source: "inbound",
  leadType: "Nets",
  priority: "média",
  temperature: "morno",
};
const opportunity = (fields) => ({ ...base, ...fields });

const opportunities = [
  opportunity({ id: "a", stage: "Fechado - Ganhou", probability: 100, closedAt: "2026-03-10", fee: 100 }),
  opportunity({
    id: "b",
    businessUnit: "maritime_port",
    seller: "Paulo Penna",
    stage: "Fechado - Ganhou",
    probability: 100,
    closedAt: "2026-11-05",
    fee: 200,
  }),
  opportunity({
    id: "c",
    businessUnit: "maritime_port",
    seller: "Ana",
    stage: "Fechado - Perdido",
    probability: 0,
    closedAt: "2026-11-20",
    fee: 50,
    lossReason: "preço",
  }),
  opportunity({ id: "d", currency: "USD", fee: 300 }),
  opportunity({ id: "e", seller: "Carlos Cezário", stage: "Fechado - Ganhou", probability: 100, fee: 70 }),
  opportunity({ id: "f", seller: "Ana", stage: "Fechado - Ganhou", probability: 100, closedAt: "2025-12-01", fee: 10 }),
];

function sheets(bytes) {
  const files = unzipSync(bytes);
  const names = [...strFromU8(files["xl/workbook.xml"]).matchAll(/<sheet name="([^"]+)"/g)].map((match) => match[1]);
  return Object.fromEntries(
    names.map((name, index) => [name, strFromU8(files[`xl/worksheets/sheet${index + 1}.xml`])]),
  );
}

test("relatório total junta as bases, ex-vendedores e o acumulado do ano", async () => {
  const workbook = sheets(
    await api.buildFullCrmWorkbook({
      opportunities,
      businessUnits: ["freight_projects", "maritime_port"],
      generatedBy: "Gestora",
      today: "2026-12-18",
    }),
  );
  assert.deepEqual(Object.keys(workbook), ["Resumo", "Acumulado do ano", "Por responsável", "Oportunidades"]);

  const summary = workbook.Resumo;
  assert.match(summary, /Relatório total do CRM/);
  assert.match(summary, /Freight Forwarder e Projetos e Serviços Marítimos e Portuários/);
  assert.match(summary, /De ex-vendedores<\/t><\/is><\/c><c r="E4" s="5"><v>2<\/v>/);
  assert.match(summary, /Todas as bases/);

  // Março (100) + novembro (200, de ex-vendedor) = 300 acumulados em novembro de 2026.
  const year = workbook["Acumulado do ano"];
  assert.match(year, />2026</);
  assert.match(year, />2025</);
  assert.equal(year.match(/>Janeiro</g).length, 2);
  assert.match(year, />Dezembro</);
  assert.match(year, /<v>300<\/v>/);
  assert.match(year, /Total de 2026/);
  assert.match(year, /Fechadas sem data de fechamento/);

  const sellers = workbook["Por responsável"];
  assert.equal(sellers.match(/>Ex-vendedores</g).length, 1);
  assert.ok(sellers.indexOf(">Erik<") < sellers.indexOf(">Ex-vendedores<"));
  assert.match(sellers, />Total<\/t><\/is><\/c><c r="B\d+" s="18"><v>6<\/v>/);

  assert.equal(workbook.Oportunidades.match(/<row /g).length, 7);
  for (const sheet of Object.values(workbook)) {
    assert.doesNotMatch(sheet, /Paulo|Cezário/);
  }
});

test("relatório de clientes traz a localização e quem não tem cadastro", async () => {
  const clients = [
    {
      id: "c1",
      legalName: "Porto Sul Ltda",
      tradeName: "Porto Sul",
      address: "Av. Atlântica, 100",
      city: "Santos",
      state: "SP",
      postalCode: "11000-000",
      country: "Brasil",
      focalPoint: "Maria",
      contactEmail: "maria@example.com",
    },
    { id: "c2", legalName: "Rotterdam Shipping BV", city: "Rotterdam", country: "Holanda" },
    { id: "c3", legalName: "Sem Endereço SA", country: "Brasil" },
  ];
  assert.equal(api.clientLocation(clients[0]), "Av. Atlântica, 100, Santos - SP, CEP 11000-000");
  assert.equal(api.clientLocation(clients[1]), "Rotterdam, Holanda");
  assert.equal(api.missingLocation(clients[1]), "");
  assert.equal(api.missingLocation(clients[2]), "Endereço, cidade e estado");
  assert.equal(api.missingLocation({ id: "x", legalName: "X", country: "Chile" }), "Cidade");
  assert.ok(api.isBrazilian(undefined) && api.isBrazilian("Brazil") && !api.isBrazilian("Holanda"));

  const workbook = sheets(
    await api.buildClientsWorkbook({
      clients,
      opportunities: [
        opportunity({ id: "1", clientId: "c1", clientName: "Porto Sul", stage: "Fechado - Ganhou", fee: 100 }),
        opportunity({ id: "2", clientName: "rotterdam shipping bv", seller: "Paulo Penna" }),
        opportunity({ id: "3", clientName: "Cliente Antigo", businessUnit: "maritime_port" }),
      ],
      today: "2026-12-18",
    }),
  );
  assert.deepEqual(Object.keys(workbook), ["Clientes", "Por cidade"]);
  const list = workbook.Clientes;
  const order = ["Porto Sul<", "Sem Endereço SA<", "Rotterdam Shipping BV<", "Cliente Antigo<"].map((name) =>
    list.indexOf(`>${name}`),
  );
  assert.ok(
    order.every((position, index) => position > 0 && (index === 0 || position > order[index - 1])),
    order,
  );
  assert.match(list, /Av\. Atlântica, 100, Santos - SP, CEP 11000-000/);
  assert.match(list, />Exterior</);
  assert.match(list, />Cliente sem cadastro</);
  assert.match(list, />Endereço, cidade e estado</);
  assert.match(list, />Ex-vendedor</);
  assert.match(list, />Marítimo \/ Portuário</);
  assert.match(list, /maria@example\.com/);
  assert.doesNotMatch(list, /Paulo/);

  const byCity = workbook["Por cidade"];
  assert.match(byCity, />Santos</);
  assert.match(byCity, />Rotterdam</);
  assert.match(byCity, />Não informado</);
});

test("relatórios completos usam todas as bases liberadas e aparecem com os dois botões", () => {
  const items = [
    opportunity({ id: "1", seller: "Erik" }),
    opportunity({ id: "2", seller: "Ana", businessUnit: "maritime_port" }),
    opportunity({ id: "3", seller: "Erik", businessUnit: "maritime_port" }),
  ];
  const manager = {
    role: "manager",
    sellerName: "Gestora",
    allowedBusinessUnits: ["freight_projects", "maritime_port"],
  };
  const seller = { role: "seller", sellerName: "Erik", allowedBusinessUnits: ["freight_projects"] };
  assert.deepEqual(
    api.opportunitiesInAllowedBases(items, manager).map((item) => item.id),
    ["1", "2", "3"],
  );
  assert.deepEqual(
    api.opportunitiesInAllowedBases(items, seller).map((item) => item.id),
    ["1"],
  );

  const html = api.renderFullReports({
    opportunities: items,
    businessUnits: ["freight_projects", "maritime_port"],
    generatedBy: "Gestora",
    loadClients: async () => [],
  });
  assert.match(html, /Planilhas completas/);
  assert.match(html, /Relatório total do CRM/);
  assert.match(html, /Freight \/ Projetos e Marítimo \/ Portuário/);
  assert.match(html, /aria-label="Baixar planilha: Clientes"/);
  assert.equal(html.match(/Baixar planilha<\/button>/g).length, 2);
});
