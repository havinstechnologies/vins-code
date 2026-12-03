// Tests for the backend's router (src/index.ts). Run: node workers/backend/tests/router.test.mjs
import assert from "node:assert/strict";
import backend from "../src/index.ts";

const SITE = "https://vins-code.havinstechnologies.workers.dev";
const store = new Map();
const env = {
  QUOTA: { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }, delete: async (k) => { store.delete(k); } },
};
const req = (path, init = {}) => new Request(`https://vins-code-backend.example${path}`, { ...init, headers: { Origin: SITE, ...(init.headers || {}) } });

let r = await backend.fetch(req("/"), env);
assert.equal(r.status, 200);
assert.equal((await r.json()).service, "vins-code-backend");

// Preflights reach both halves
for (const path of ["/chat", "/models", "/notebook/quota", "/jobs/info", "/tasks/generate", "/notes/summary", "/interview"]) {
  r = await backend.fetch(req(path, { method: "OPTIONS" }), env);
  assert.equal(r.status, 204, `preflight ${path}`);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), SITE);
}

// Signed-out calls are refused by the half that owns the route
for (const [path, method] of [["/models", "GET"], ["/chat", "POST"], ["/tasks/generate", "POST"], ["/notes/summary", "POST"], ["/interview", "POST"]]) {
  r = await backend.fetch(req(path, { method, body: method === "POST" ? "{}" : undefined, headers: { "Content-Type": "application/json" } }), env);
  assert.equal(r.status, 401, `${method} ${path} without a login`);
}

// Other origins are refused
r = await backend.fetch(new Request("https://vins-code-backend.example/models", { headers: { Origin: "https://evil.example" } }), env);
assert.equal(r.status, 403);

console.log("router tests ok");
