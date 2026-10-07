// Local tests for the Gen AI Worker. Run: node workers/genai/test.mjs
// Uses a locally generated RSA key to sign test Firebase tokens and fake Google / Gemini / xAI servers.
import assert from "node:assert/strict";
import { handle, verifyFirebaseToken, validateChat, _resetJwks } from "./src/index.js";

const ORIGIN = "https://codeinit.cloudgcp08.workers.dev";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const other = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function token(over = {}, { key = kp.privateKey, kid = "k1" } = {}) {
  const header = b64u(JSON.stringify({ alg: "RS256", kid, typ: "JWT" }));
  const payload = b64u(JSON.stringify({ iss: "https://securetoken.google.com/codeinit-bf520", aud: "codeinit-bf520", sub: "alice", iat: now, exp: now + 3600, auth_time: now, email: "a@example.com", ...over }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64u(sig)}`;
}

const calls = [];
const fetcher = async (url, init = {}) => {
  url = String(url);
  calls.push({ url, init });
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "max-age=3600" } });
  if (url.includes("generativelanguage.googleapis.com")) {
    const body = JSON.parse(init.body);
    if (body.contents.at(-1).parts[0].text === "boom") return new Response("{}", { status: 500 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: `gemini says hi (${body.contents.length} turns)` }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 4 } }));
  }
  if (url === "https://api.x.ai/v1/chat/completions") {
    if (init.headers.Authorization !== "Bearer xai-goodkey-1234567890abcd") return new Response("{}", { status: 401 });
    return new Response(JSON.stringify({ choices: [{ message: { content: "grok says hi" } }], usage: { prompt_tokens: 3, completion_tokens: 3 } }));
  }
  throw new Error("unexpected fetch " + url);
};
const kv = new Map();
const env = { GEMINI_API_KEY: "test-gemini-key", DAILY_LIMIT: "2", QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
const req = (path, { method = "POST", body, tok, origin = ORIGIN, headers = {} } = {}) => new Request(`https://w.example${path}`, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...headers },
});
const run = async (r) => { const res = await handle(r, env, fetcher); let data = null; try { data = await res.json(); } catch {} return { status: res.status, data, res }; };

let passed = 0;
const t = async (name, fn) => { _resetJwks(); try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; } };
const msg = (text = "hello") => ({ provider: "gemini", messages: [{ role: "user", content: text }] });

await t("valid token verifies", async () => assert.equal((await verifyFirebaseToken(await token(), { fetcher })).uid, "alice"));
await t("wrong signature rejected", async () => assert.rejects(verifyFirebaseToken(await token({}, { key: other.privateKey }), { fetcher }), /signature/));
await t("expired token rejected", async () => assert.rejects(verifyFirebaseToken(await token({ exp: now - 120 }), { fetcher }), /expired/));
await t("wrong project (aud) rejected", async () => assert.rejects(verifyFirebaseToken(await token({ aud: "other-proj" }), { fetcher }), /aud/));
await t("wrong issuer rejected", async () => assert.rejects(verifyFirebaseToken(await token({ iss: "https://evil" }), { fetcher }), /iss/));
await t("unknown key id rejected", async () => assert.rejects(verifyFirebaseToken(await token({}, { kid: "nope" }), { fetcher }), /kid/));
await t("garbage token rejected", async () => assert.rejects(verifyFirebaseToken("abc", { fetcher })));

await t("preflight from site allowed", async () => { const r = await run(req("/chat", { method: "OPTIONS", headers: { "Access-Control-Request-Method": "POST" } })); assert.equal(r.status, 204); assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), ORIGIN); });
await t("preflight from other origin denied", async () => { const r = await run(req("/chat", { method: "OPTIONS", origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("request from other origin denied", async () => { const r = await run(req("/chat", { body: msg(), tok: await token(), origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("no token -> 401", async () => assert.equal((await run(req("/chat", { body: msg() }))).status, 401));
await t("forged token -> 401", async () => assert.equal((await run(req("/chat", { body: msg(), tok: await token({}, { key: other.privateKey }) }))).status, 401));

await t("validation: bad provider", async () => assert.match(validateChat({ provider: "claude", messages: [{ role: "user", content: "x" }] }), /provider/));
await t("validation: bad model", async () => assert.match(validateChat({ provider: "gemini", model: "gpt-9", messages: [{ role: "user", content: "x" }] }), /model/));
await t("validation: last must be user", async () => assert.match(validateChat({ provider: "gemini", messages: [{ role: "assistant", content: "x" }] }), /last/));
await t("validation: system role not allowed in messages", async () => assert.ok(validateChat({ provider: "gemini", messages: [{ role: "system", content: "x" }] })));
await t("validation: too long", async () => assert.ok(validateChat({ provider: "gemini", messages: [{ role: "user", content: "x".repeat(8001) }] })));

await t("models lists quota", async () => { const r = await run(req("/models", { method: "GET", tok: await token() })); assert.equal(r.status, 200); assert.equal(r.data.providers.gemini.left, 2); assert.equal(r.data.providers.grok.needsKey, true); });
await t("gemini chat works + counts quota", async () => {
  const r = await run(req("/chat", { body: { ...msg(), system: "be nice", messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }] }, tok: await token() }));
  assert.equal(r.status, 200); assert.equal(r.data.text, "gemini says hi (3 turns)"); assert.equal(r.data.left, 1);
  const g = calls.findLast((c) => c.url.includes("generativelanguage")); const gb = JSON.parse(g.init.body);
  assert.equal(g.init.headers["x-goog-api-key"], "test-gemini-key"); assert.equal(gb.contents[1].role, "model"); assert.equal(gb.systemInstruction.parts[0].text, "be nice");
  assert.ok(!g.url.includes("key="), "key must not be in URL");
});
await t("gemini provider error not counted", async () => { const r = await run(req("/chat", { body: msg("boom"), tok: await token() })); assert.equal(r.status, 502); const m = await run(req("/models", { method: "GET", tok: await token() })); assert.equal(m.data.providers.gemini.left, 1); });
await t("gemini daily limit enforced", async () => {
  assert.equal((await run(req("/chat", { body: msg(), tok: await token() }))).status, 200);
  const r = await run(req("/chat", { body: msg(), tok: await token() })); assert.equal(r.status, 429); assert.match(r.data.error, /used all 2/);
});
await t("limit is per account", async () => assert.equal((await run(req("/chat", { body: msg(), tok: await token({ sub: "bob" }) }))).status, 200));
await t("gemini key never returned to client", async () => { const r = await run(req("/models", { method: "GET", tok: await token({ sub: "carol" }) })); assert.ok(!JSON.stringify(r.data).includes("test-gemini-key")); });
await t("gemini not configured -> 503", async () => { const saved = env.GEMINI_API_KEY; delete env.GEMINI_API_KEY; const r = await run(req("/chat", { body: msg(), tok: await token({ sub: "dave" }) })); env.GEMINI_API_KEY = saved; assert.equal(r.status, 503); });

const grok = (k) => ({ body: { provider: "grok", messages: [{ role: "user", content: "hi" }] }, headers: k ? { "X-Grok-Key": k } : {} });
await t("grok without key -> 400", async () => assert.equal((await run(req("/chat", { ...grok(), tok: await token() }))).status, 400));
await t("grok with good key works", async () => { const r = await run(req("/chat", { ...grok("xai-goodkey-1234567890abcd"), tok: await token() })); assert.equal(r.status, 200); assert.equal(r.data.text, "grok says hi"); });
await t("grok with bad key -> 401 message", async () => { const r = await run(req("/chat", { ...grok("xai-badkey-1234567890abcdef"), tok: await token() })); assert.equal(r.status, 401); assert.match(r.data.error, /rejected/); });
await t("grok key not stored in KV", async () => assert.ok(![...kv.values(), ...kv.keys()].some((v) => String(v).includes("xai-"))));
await t("grok does not use gemini quota", async () => assert.equal((await run(req("/chat", { ...grok("xai-goodkey-1234567890abcd"), tok: await token() }))).status, 200));

console.log(`\n${passed} passed`);
