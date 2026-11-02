// Tests for freellm-codeinti. Run: node workers/freellm/test.mjs
import assert from "node:assert/strict";
import { handle, _resetJwks, validateChat, accessWindow } from "./src/index.js";

const ORIGIN = "https://codeinit.site";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256" };
const b64u = (b) => Buffer.from(b).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function token(sub = "alice") {
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1" })), p = b64u(JSON.stringify({ iss: "https://securetoken.google.com/codeinit-bf520", aud: "codeinit-bf520", sub, iat: now, exp: now + 3600 }));
  return `${h}.${p}.${b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${h}.${p}`)))}`;
}
const calls = [];
const fetcher = async (url, init = {}) => {
  url = String(url); calls.push({ url, init });
  if (url.includes("service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  if (url === "https://api.llm7.io/v1/chat/completions") return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: "hi from llm7" } }] }));
  if (url === "https://api.groq.com/openai/v1/chat/completions") return new Response(JSON.stringify({ error: { message: "bad key sk-groq-secret-123" } }), { status: 401 });
  throw new Error("unexpected " + url);
};
const kv = new Map();
const env = { DAILY_LIMIT: "3", SESSION_HOURS: "4", AI: { run: async (m, i) => ({ response: `workers-ai says hi (${m})` }) },
  QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } };
const req = (path, { method = "GET", body, tok, origin = ORIGIN } = {}) => new Request(`https://w.example${path}`, { method, body: body && JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}) } });
const run = async (r) => { const res = await handle(r, env, fetcher); return { status: res.status, data: await res.json().catch(() => null) }; };
const chat = (provider, model, sub) => ({ method: "POST", body: { provider, model, messages: [{ role: "user", content: "hello" }] } });

let passed = 0;
const t = async (n, f) => { _resetJwks(); try { await f(); passed++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };

env.LLM7_IO_API_KEY = "llm7tok";
await t("needs login", async () => assert.equal((await run(req("/providers"))).status, 401));
await t("other site denied", async () => assert.equal((await run(req("/providers", { tok: await token(), origin: "https://evil.example" }))).status, 403));
await t("providers: list with enabled flags, no secrets", async () => {
  const r = await run(req("/providers", { tok: await token() }));
  assert.equal(r.status, 200); assert.ok(r.data.providers.length >= 25);
  const by = Object.fromEntries(r.data.providers.map((p) => [p.id, p]));
  assert.equal(by["llm7-io"].enabled, true); assert.equal(by["cloudflare-workers-ai"].enabled, true); assert.equal(by["groq"].enabled, false);
  assert.equal(by["groq"].secretName, "GROQ_API_KEY"); assert.equal(by["groq"].secret, undefined);
  assert.equal(r.data.window.active, false);   // listing does not start the 4-hour clock
});
await t("chat: LLM7 works, returns raw response + status + ms", async () => {
  const r = await run(req("/chat", { ...chat("llm7-io", "codestral-latest"), tok: await token("c1") }));
  assert.equal(r.status, 200); assert.equal(r.data.status, 200); assert.equal(r.data.response.choices[0].message.content, "hi from llm7");
  assert.equal(typeof r.data.ms, "number"); assert.equal(r.data.window.active, true);
  assert.equal(calls.at(-1).init.headers.Authorization, "Bearer llm7tok");
});
await t("chat: Workers AI via binding", async () => {
  const r = await run(req("/chat", { ...chat("cloudflare-workers-ai", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"), tok: await token("c2") }));
  assert.match(r.data.response.choices[0].message.content, /workers-ai says hi/);
});
await t("chat: provider without key -> needsKey", async () => {
  const r = await run(req("/chat", { ...chat("groq", "llama-3.3-70b-versatile"), tok: await token("c3") }));
  assert.equal(r.status, 400); assert.equal(r.data.needsKey, true); assert.match(r.data.error, /GROQ_API_KEY/);
});
await t("chat: secret is sent, and scrubbed from provider errors", async () => {
  env.GROQ_API_KEY = "sk-groq-secret-123";
  const r = await run(req("/chat", { ...chat("groq", "llama-3.3-70b-versatile"), tok: await token("c4") }));
  assert.equal(calls.at(-1).init.headers.Authorization, "Bearer sk-groq-secret-123");
  assert.equal(r.data.status, 401); assert.ok(!JSON.stringify(r.data).includes("sk-groq-secret-123"));
  delete env.GROQ_API_KEY;
});
await t("chat: a learner's own key unlocks a provider and is scrubbed from errors", async () => {
  const r = await run(req("/chat", { method: "POST", body: { provider: "groq", model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: "hello" }], apiKey: "sk-groq-secret-123" }, tok: await token("byok") }));
  assert.equal(calls.at(-1).init.headers.Authorization, "Bearer sk-groq-secret-123");   // the user key is used
  assert.equal(r.data.status, 401);                                                      // (the mock provider rejects it)
  assert.ok(!JSON.stringify(r.data).includes("sk-groq-secret-123"));                     // never reflected back
  assert.equal(JSON.stringify(r.data.request).includes("apiKey"), false);               // not echoed in the shown request
});
await t("chat: a server secret still wins over a supplied key", async () => {
  env.GROQ_API_KEY = "sk-server-999";
  const r = await run(req("/chat", { method: "POST", body: { provider: "groq", model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: "hi" }], apiKey: "sk-user-should-be-ignored" }, tok: await token("byok2") }));
  assert.equal(calls.at(-1).init.headers.Authorization, "Bearer sk-server-999");
  assert.equal(r.data.status, 401); delete env.GROQ_API_KEY;
});
await t("validation", async () => {
  assert.ok(validateChat({ provider: "groq", model: "m", messages: [{ role: "user", content: "a" }], apiKey: "has space" }));
  assert.ok(validateChat({ provider: "groq", model: "m", messages: [{ role: "user", content: "a" }], apiKey: 123 }));
  assert.equal(validateChat({ provider: "groq", model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: "a" }], apiKey: "sk-abc_DEF-123" }), null);
  assert.ok(validateChat({ provider: "nope", model: "x", messages: [{ role: "user", content: "a" }] }));
  assert.ok(validateChat({ provider: "groq", model: "bad model!", messages: [{ role: "user", content: "a" }] }));
  assert.ok(validateChat({ provider: "groq", model: "m", messages: [{ role: "tool", content: "a" }] }));
  assert.ok(validateChat({ provider: "groq", model: "m", messages: [{ role: "user", content: "a" }], max_tokens: 99999 }));
  assert.equal(validateChat({ provider: "groq", model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: "a" }] }), null);
});
await t("daily request cap", async () => {
  const tok = await token("cap");
  for (let i = 0; i < 3; i++) assert.equal((await run(req("/chat", { ...chat("llm7-io", "codestral-latest"), tok }))).status, 200);
  assert.equal((await run(req("/chat", { ...chat("llm7-io", "codestral-latest"), tok }))).status, 429);
});
await t("4-hour window: starts on first request, revoked after 4 hours", async () => {
  const uid = "win", tok = await token(uid);
  assert.equal((await run(req("/chat", { ...chat("llm7-io", "codestral-latest"), tok }))).status, 200);
  const day = new Date().toISOString().slice(0, 10);
  const startedAt = Number(kv.get(`fw:${day}:${uid}`)); assert.ok(startedAt > 0);
  const in3h = await accessWindow(env, uid, { now: startedAt + 3 * 3600000 }); assert.equal(in3h.active, true); assert.equal(Math.round(in3h.msLeft / 60000), 60);
  kv.set(`fw:${day}:${uid}`, String(Date.now() - 4 * 3600000 - 1000));   // pretend 4h passed
  const r = await run(req("/chat", { ...chat("llm7-io", "codestral-latest"), tok }));
  assert.equal(r.status, 403); assert.equal(r.data.expired, true); assert.match(r.data.error, /4 hours/);
  const p = await run(req("/providers", { tok })); assert.equal(p.data.window.expired, true);
});
await t("4-hour window is per user", async () => assert.equal((await run(req("/chat", { ...chat("llm7-io", "codestral-latest"), tok: await token("other") }))).status, 200));
await t("Workers AI: OpenAI-shaped output passed through", async () => {
  const old = env.AI.run; env.AI.run = async () => ({ choices: [{ message: { role: "assistant", content: "oai shape" } }] });
  const r = await run(req("/chat", { ...chat("cloudflare-workers-ai", "@cf/openai/gpt-oss-20b"), tok: await token("oai") }));
  env.AI.run = old; assert.equal(r.data.response.choices[0].message.content, "oai shape");
});
await t("unknown route", async () => assert.equal((await run(req("/nope", { tok: await token() }))).status, 404));
console.log(`\n${passed} passed`);
