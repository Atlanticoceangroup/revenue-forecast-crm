import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const result = await build({
  stdin: {
    contents: `export * from './src/utils/opportunityVisibility';`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(require, mod, mod.exports);
const { visibleOpportunitiesForUser } = mod.exports;

const opportunities = [
  { id: "a", businessUnit: "freight_projects", seller: "Erik" },
  { id: "b", businessUnit: "freight_projects", seller: "Outro" },
  { id: "c", businessUnit: "maritime_port", seller: "Erik" },
];

test("vendedor comum só vê as próprias oportunidades da base permitida", () => {
  const seller = { role: "seller", sellerName: "Erik", allowedBusinessUnits: ["freight_projects"] };
  assert.deepEqual(
    visibleOpportunitiesForUser(opportunities, seller, "freight_projects").map((item) => item.id),
    ["a"],
  );
});

test("manager e admin veem todas as oportunidades da base, de qualquer vendedor", () => {
  const manager = { role: "manager", sellerName: "Erik", allowedBusinessUnits: ["freight_projects"] };
  const admin = { role: "admin", sellerName: "Erik", allowedBusinessUnits: ["freight_projects"] };
  assert.deepEqual(
    visibleOpportunitiesForUser(opportunities, manager, "freight_projects").map((item) => item.id),
    ["a", "b"],
  );
  assert.deepEqual(
    visibleOpportunitiesForUser(opportunities, admin, "freight_projects").map((item) => item.id),
    ["a", "b"],
  );
});

test("base operacional fora de allowedBusinessUnits não retorna nada, nem para manager", () => {
  const manager = { role: "manager", sellerName: "Erik", allowedBusinessUnits: ["freight_projects"] };
  assert.deepEqual(visibleOpportunitiesForUser(opportunities, manager, "maritime_port"), []);
});

test("usuário nulo e lista vazia retornam lista vazia", () => {
  const seller = { role: "seller", sellerName: "Erik", allowedBusinessUnits: ["freight_projects"] };
  assert.deepEqual(visibleOpportunitiesForUser(opportunities, null, "freight_projects"), []);
  assert.deepEqual(visibleOpportunitiesForUser([], seller, "freight_projects"), []);
});
