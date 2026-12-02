// Local tests for the Gen AI Worker. Run: node workers/genai/test.mjs
// Uses a locally generated RSA key to sign test Firebase tokens and a fake Google key server.
// No AI is connected (src/ai.js), so the AI routes must answer 503 and never call out.
import assert from "node:assert/strict";
import { handle, verifyFirebaseToken, _resetJwks } from "./src/index.js";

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

const fetcher = async (url) => {
  url = String(url);
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  throw new Error("unexpected fetch " + url);
};
const kv = new Map();
const env = { QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } };
const req = (path, { method = "POST", body, tok, origin = ORIGIN, headers = {} } = {}) => new Request(`https://w.example${path}`, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...headers },
});
const run = async (r) => { const res = await handle(r, env, fetcher); let data = null; try { data = await res.json(); } catch {} return { status: res.status, data, res }; };

let passed = 0;
const t = async (name, fn) => { _resetJwks(); try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; } };
const msg = (text = "hello") => ({ messages: [{ role: "user", content: text }] });

await t("valid token verifies", async () => assert.equal((await verifyFirebaseToken(await token(), { fetcher })).uid, "alice"));
await t("wrong signature rejected", async () => assert.rejects(verifyFirebaseToken(await token({}, { key: other.privateKey }), { fetcher }), /signature/));
await t("expired token rejected", async () => assert.rejects(verifyFirebaseToken(await token({ exp: now - 120 }), { fetcher }), /expired/));
await t("wrong project (aud) rejected", async () => assert.rejects(verifyFirebaseToken(await token({ aud: "other-proj" }), { fetcher }), /aud/));
await t("wrong issuer rejected", async () => assert.rejects(verifyFirebaseToken(await token({ iss: "https://evil" }), { fetcher }), /iss/));
await t("unknown key id rejected", async () => assert.rejects(verifyFirebaseToken(await token({}, { kid: "nope" }), { fetcher }), /kid/));
await t("garbage token rejected", async () => assert.rejects(verifyFirebaseToken("abc", { fetcher })));

await t("preflight from site allowed", async () => { const r = await run(req("/chat", { method: "OPTIONS", headers: { "Access-Control-Request-Method": "POST" } })); assert.equal(r.status, 204); assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), ORIGIN); });
await t("preflight from codeinit.site allowed", async () => { const r = await run(req("/resume/quota", { method: "OPTIONS", origin: "https://codeinit.site", headers: { "Access-Control-Request-Method": "GET" } })); assert.equal(r.status, 204); assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), "https://codeinit.site"); });
await t("lookalike domain denied", async () => assert.equal((await run(req("/resume/quota", { method: "OPTIONS", origin: "https://codeinit.site.evil.example" }))).status, 403));
await t("preflight from other origin denied", async () => { const r = await run(req("/chat", { method: "OPTIONS", origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("request from other origin denied", async () => { const r = await run(req("/chat", { body: msg(), tok: await token(), origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("no token -> 401", async () => assert.equal((await run(req("/chat", { body: msg() }))).status, 401));
await t("forged token -> 401", async () => assert.equal((await run(req("/chat", { body: msg(), tok: await token({}, { key: other.privateKey }) }))).status, 401));

await t("AI routes: not connected -> 503, nothing stored", async () => {
  const tok = await token();
  for (const path of ["/chat", "/voice/vision"]) {
    const r = await run(req(path, { body: msg(), tok }));
    assert.equal(r.status, 503, path); assert.equal(r.data.error, "AI isn't connected yet.", path);
  }
  for (const path of ["/notebook/v1beta/models/x:generateContent", "/notebook/quota", "/resume/v1beta/models/x:streamGenerateContent", "/resume/quota"]) {
    const r = await run(req(path, { method: path.endsWith("quota") ? "GET" : "POST", body: path.endsWith("quota") ? undefined : {}, tok }));
    assert.equal(r.status, 503, path); assert.equal(r.data.error.message, "AI isn't connected yet.", path);
  }
  assert.equal(kv.size, 0);
});
await t("models: nothing connected", async () => assert.deepEqual((await run(req("/models", { method: "GET", tok: await token() }))).data, { providers: {} }));
await t("old routes are gone", async () => {
  const tok = await token();
  for (const path of ["/agent/run", "/agent/info", "/grok-key"]) assert.equal((await run(req(path, { body: {}, tok }))).status, 404, path);
});

// ---------- Code Init CLI device login ----------
const cliReq = (path, { method = "POST", body, auth, origin } = {}) => new Request(`https://w.example${path}`, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
});
let cli = {};
await t("cli: start works without an Origin (terminal)", async () => {
  const r = await run(cliReq("/cli/start"));
  assert.equal(r.status, 200);
  assert.match(r.data.user_code, /^[A-Z]{4}-[A-Z]{4}$/);
  assert.match(r.data.device_code, /^[0-9a-f]{64}$/);
  assert.match(r.data.verification_uri_complete, /\/dashboard\/cli\/\?code=/);
  cli = r.data;
});
await t("cli: poll is pending before approval", async () => {
  const r = await run(cliReq("/cli/poll", { body: { device_code: cli.device_code } }));
  assert.equal(r.data.status, "pending");
});
await t("cli: approve needs the website origin and a site login", async () => {
  assert.equal((await run(cliReq("/cli/approve", { body: { user_code: cli.user_code }, auth: await token() }))).status, 403, "no origin");
  assert.equal((await run(cliReq("/cli/approve", { body: { user_code: cli.user_code }, auth: await token(), origin: "chrome-extension://lfbhifanemiohahpkeebdffjbiimgflo" }))).status, 403, "extension origin");
  assert.equal((await run(cliReq("/cli/approve", { body: { user_code: cli.user_code }, origin: "https://codeinit.site" }))).status, 401, "no login");
  assert.equal((await run(cliReq("/cli/approve", { body: { user_code: "ZZZZ-ZZZZ" }, auth: await token(), origin: "https://codeinit.site" }))).status, 404, "unknown code");
  const ok = await run(cliReq("/cli/approve", { body: { user_code: cli.user_code.toLowerCase().replace("-", " ") }, auth: await token(), origin: "https://codeinit.site" }));
  assert.equal(ok.status, 200, "lenient code formatting");
});
await t("cli: poll hands the token over exactly once", async () => {
  const r = await run(cliReq("/cli/poll", { body: { device_code: cli.device_code } }));
  assert.equal(r.data.status, "approved");
  assert.match(r.data.token, /^cit_[0-9a-f]{64}$/);
  cli.token = r.data.token;
  assert.equal((await run(cliReq("/cli/poll", { body: { device_code: cli.device_code } }))).data.status, "expired");
  assert.ok(![...kv.values()].some((v) => String(v).includes(cli.token.slice(4))), "token is stored hashed only");
});await t("cli: token reads its account (no AI connected, chat 503); bad tokens are refused", async () => {
  const me = await run(cliReq("/cli/me", { method: "GET", auth: cli.token }));
  assert.equal(me.status, 200);
  assert.deepEqual(me.data, { email: "a@example.com", providers: {} });
  const chat = await run(cliReq("/cli/chat", { body: { stream: true, messages: [{ role: "user", content: "hi" }] }, auth: cli.token }));
  assert.equal(chat.status, 503); assert.equal(chat.data.error, "AI isn't connected yet.");
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: "cit_" + "0".repeat(64) }))).status, 401);
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: await token() }))).status, 401, "a site login is not a CLI token");
});
await t("cli: logout revokes the token", async () => {
  assert.equal((await run(cliReq("/cli/logout", { auth: cli.token }))).status, 200);
  assert.equal((await run(cliReq("/cli/me", { method: "GET", auth: cli.token }))).status, 401);
});

console.log(`\n${passed} passed`);
