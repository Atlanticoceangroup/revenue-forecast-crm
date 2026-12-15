import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const result = await build({
  stdin: {
    contents: `
      export { signIn, loadCurrentUser, AccessNotGrantedError } from './src/services/opportunityRepository';
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { LoginScreen } from './src/components/LoginScreen';
      export const renderLogin = (props) => renderToStaticMarkup(React.createElement(LoginScreen, props));
      import { Header } from './src/components/Header';
      export const renderHeader = (props) => renderToStaticMarkup(React.createElement(Header, props));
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
    "import.meta.env": JSON.stringify({
      VITE_SUPABASE_URL: "https://test.invalid",
      VITE_SUPABASE_ANON_KEY: "public-test-key",
    }),
  },
});
const mod = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(require, mod, mod.exports);
const api = mod.exports;

const USER_ID = "00000000-0000-4000-8000-000000000001";
const EMAIL = "pessoa@exemplo.test";

function fakeJwt() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: USER_ID, email: EMAIL, role: "authenticated", exp })}.assinatura`;
}

// Simula o Supabase: login por senha, /auth/v1/user, logout e a leitura de crm_users.
function mockSupabase(crmUserRows) {
  const requests = [];
  const authUser = { id: USER_ID, email: EMAIL, aud: "authenticated", role: "authenticated" };
  const json = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input?.url ?? input);
    const method = (init.method ?? input?.method ?? "GET").toUpperCase();
    requests.push({ url, method });
    if (url.includes("/auth/v1/token")) {
      return json({
        access_token: fakeJwt(),
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "refresh-token",
        user: authUser,
      });
    }
    if (url.includes("/auth/v1/user")) return json(authUser);
    if (url.includes("/auth/v1/logout")) return new Response(null, { status: 204 });
    if (url.includes("/rest/v1/crm_users") && method === "GET") return json(crmUserRows);
    return json({ message: `requisição inesperada: ${method} ${url}` }, 500);
  };
  return requests;
}

test("login sem perfil em crm_users não cria perfil e encerra a sessão", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const requests = mockSupabase([]);
    await api.signIn(EMAIL, "senha-de-teste");
    await assert.rejects(api.loadCurrentUser(), (error) => {
      assert.ok(error instanceof api.AccessNotGrantedError);
      assert.match(error.message, /ainda não foi liberado/);
      return true;
    });
    const writesToProfiles = requests.filter(
      (request) => request.url.includes("/rest/v1/crm_users") && request.method !== "GET",
    );
    assert.deepEqual(writesToProfiles, [], "o app não pode mais criar o próprio perfil");
    assert.ok(
      requests.some((request) => request.url.includes("/auth/v1/logout")),
      "a sessão de quem não tem perfil precisa ser encerrada",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("login com perfil usa papel e bases definidos no banco", async () => {
  const originalFetch = globalThis.fetch;
  try {
    const requests = mockSupabase([
      {
        id: USER_ID,
        email: EMAIL,
        name: "Gestora de Teste",
        role: "manager",
        seller_name: "Gestora de Teste",
        allowed_business_units: ["freight_projects", "maritime_port"],
      },
    ]);
    await api.signIn(EMAIL, "senha-de-teste");
    const user = await api.loadCurrentUser();
    assert.equal(user.role, "manager");
    assert.deepEqual(user.allowedBusinessUnits, ["freight_projects", "maritime_port"]);
    assert.ok(!requests.some((request) => request.url.includes("/rest/v1/crm_users") && request.method !== "GET"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("tela de login explica quando o acesso ainda não foi liberado", () => {
  const message = new api.AccessNotGrantedError().message;
  const html = api.renderLogin({ onLogin: async () => {}, initialError: message });
  assert.match(html, /role="alert"/);
  assert.ok(html.includes("Seu acesso ao CRM ainda não foi liberado"));
  assert.doesNotMatch(api.renderLogin({ onLogin: async () => {} }), /role="alert"/);
});

test("logo da Atlantic Ocean aparece no login e no topo", () => {
  const logo = /<img src="\/atlantic-ocean-logo.png" alt="Atlantic Ocean"/;
  assert.match(api.renderLogin({ onLogin: async () => {} }), logo);
  const header = api.renderHeader({
    onAdd: () => {},
    storageMode: "cloud",
    currentUser: {
      name: "Gestora",
      role: "manager",
      sellerName: "Gestora",
      allowedBusinessUnits: ["freight_projects"],
    },
    selectedBusinessUnit: "freight_projects",
    onBusinessUnitChange: () => {},
    onSignOut: () => {},
    activeTab: "list",
    onTabChange: () => {},
    listCount: 3,
  });
  assert.match(header, logo);
  assert.match(header, /<h1[^>]*>[\s\S]*Revenue Forecast CRM[\s\S]*<\/h1>/);
});
