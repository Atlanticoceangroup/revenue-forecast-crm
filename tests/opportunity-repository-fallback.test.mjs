import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const result = await build({
  stdin: {
    contents: `export { loadOpportunities, lastLoadUsedFallback } from './src/services/opportunityRepository';`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
  define: {
    "import.meta.env": JSON.stringify({
      VITE_SUPABASE_URL: "https://test.invalid",
      VITE_SUPABASE_ANON_KEY: "public-test-key",
    }),
  },
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(require, mod, mod.exports);
const api = mod.exports;

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

test("Supabase indisponível cai para o localStorage e sinaliza o fallback", async () => {
  const originalFetch = globalThis.fetch;
  const originalStorage = globalThis.localStorage;
  globalThis.localStorage = createMemoryStorage();
  const offlineOpportunities = [{ id: "offline-1", clientName: "Cliente salvo localmente" }];
  globalThis.localStorage.setItem("crm-kanban-opportunities", JSON.stringify(offlineOpportunities));
  try {
    globalThis.fetch = async () => {
      throw new Error("network down");
    };
    assert.equal(api.lastLoadUsedFallback, false, "estado inicial não deveria indicar fallback");
    const loaded = await api.loadOpportunities();
    assert.equal(api.lastLoadUsedFallback, true, "deveria sinalizar que usou o fallback local");
    assert.equal(loaded[0].id, "offline-1");
    assert.equal(loaded[0].clientName, "Cliente salvo localmente");
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.localStorage = originalStorage;
  }
});

test("Supabase respondendo com sucesso não aciona o fallback", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify([]), { status: 200 });
    await api.loadOpportunities();
    assert.equal(api.lastLoadUsedFallback, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
