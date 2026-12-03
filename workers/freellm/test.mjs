// Tests for vins-code-freellm. Run: node workers/freellm/test.mjs
import assert from "node:assert/strict";
import { handle, _resetJwks } from "./src/index.js";

const ORIGIN = "https://vins-code.havinstechnologies.workers.dev";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256" };
const b64u = (b) => Buffer.from(b).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function token(sub = "alice") {
  const h = b64u(JSON.stringify({ alg: "RS256", kid: "k1" })), p = b64u(JSON.stringify({ iss: "https://securetoken.google.com/vins-code", aud: "vins-code", sub, iat: now, exp: now + 3600 }));
  return `${h}.${p}.${b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", kp.privateKey, new TextEncoder().encode(`${h}.${p}`)))}`;
}
const fetcher = async (url) => {
  url = String(url);
  if (url.includes("service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  throw new Error("unexpected " + url);
};
const env = {};
const req = (path, { method = "GET", body, tok, origin = ORIGIN } = {}) => new Request(`https://w.example${path}`, { method, body: body && JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}) } });
const run = async (r) => { const res = await handle(r, env, fetcher); return { status: res.status, data: await res.json().catch(() => null) }; };

let passed = 0;
const t = async (n, f) => { _resetJwks(); try { await f(); passed++; console.log("PASS", n); } catch (e) { console.log("FAIL", n, "-", e.message); process.exitCode = 1; } };

await t("needs login", async () => assert.equal((await run(req("/providers"))).status, 401));
await t("other site denied", async () => assert.equal((await run(req("/providers", { tok: await token(), origin: "https://evil.example" }))).status, 403));
await t("providers: the directory, nothing enabled, no secrets", async () => {
  const r = await run(req("/providers", { tok: await token() }));
  assert.equal(r.status, 200); assert.ok(r.data.providers.length >= 25);
  assert.ok(r.data.providers.every((p) => p.enabled === false && p.secret === undefined));
  assert.equal(r.data.providers.find((p) => p.id === "groq").secretName, "GROQ_API_KEY");
});
await t("chat: AI not connected -> 503", async () => {
  const r = await run(req("/chat", { method: "POST", body: { provider: "llm7-io", model: "codestral-latest", messages: [{ role: "user", content: "hello" }] }, tok: await token() }));
  assert.equal(r.status, 503); assert.equal(r.data.error, "AI isn't connected yet.");
});
await t("unknown route", async () => assert.equal((await run(req("/nope", { tok: await token() }))).status, 404));
console.log(`\n${passed} passed`);
