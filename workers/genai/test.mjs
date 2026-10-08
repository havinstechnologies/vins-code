// Local tests for the Gen AI Worker. Run: node workers/genai/test.mjs
// Uses a locally generated RSA key to sign test Firebase tokens and fake Google / Gemini / xAI servers.
import assert from "node:assert/strict";
import { handle, verifyFirebaseToken, validateChat, _resetJwks, loadGrokKey } from "./src/index.js";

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
    const said = body.contents.at(-1).parts[0].text;
    if (said === "only-lite" && !url.includes("gemini-3.5-flash-lite:")) return new Response("{}", { status: 429 });
    if (said === "all-busy") return new Response("{}", { status: 429 });
    if (said === "slow-first" && url.includes("gemini-3.5-flash:")) { await new Promise((r) => setTimeout(r, 300)); }
    if (said === "slow-first" && !url.includes("gemini-3.6-flash:")) { await new Promise((r) => setTimeout(r, 150)); }
    if (body.contents.at(-1).parts[0].text === "boom") return new Response("{}", { status: 400 });
    if (body.contents.at(-1).parts[0].text === "busy") { globalThis.busyHits = (globalThis.busyHits || 0) + 1; if (globalThis.busyHits === 1) return new Response("{}", { status: 503 }); }
    if (url.includes("gemma-")) return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "secret reasoning", thought: true }, { text: "gemma answer" }] } }] }));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: `gemini says hi (${body.contents.length} turns)` }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 4 } }));
  }
  const GOOD = ["Bearer xai-goodkey-1234567890abcd", "Bearer xai-nocredit-1234567890abcd", "Bearer xai-xaidown-1234567890abcd"];
  // Real xAI answers 400 "Incorrect API key provided" for wrong keys.
  const badKey = () => new Response(JSON.stringify({ code: "invalid-argument", error: "Incorrect API key provided. You can obtain an API key from https://console.x.ai." }), { status: 400 });
  if (url === "https://api.x.ai/v1/models") return GOOD.includes(init.headers.Authorization) ? new Response("{}") : badKey();
  if (url === "https://api.x.ai/v1/chat/completions") {
    globalThis.lastGrokBody = JSON.parse(init.body);
    if (init.headers.Authorization === "Bearer xai-nocredit-1234567890abcd") return new Response(JSON.stringify({ code: "permission-denied", error: "Your team has run out of credits. Add credits in the xAI console." }), { status: 403 });
    if (init.headers.Authorization === "Bearer xai-xaidown-1234567890abcd") return new Response("oops", { status: 503 });
    if (init.headers.Authorization === "Bearer xai-revoked-1234567890abcd") return badKey();
    if (!GOOD.includes(init.headers.Authorization)) return badKey();
    return new Response(JSON.stringify({ choices: [{ message: { content: "grok says hi" } }], usage: { prompt_tokens: 3, completion_tokens: 3 } }));
  }
  throw new Error("unexpected fetch " + url);
};
const kv = new Map();
const env = { GEMINI_API_KEY: "test-gemini-key", DAILY_LIMIT: "2", GROK_ENC_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64"),
  QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } };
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
await t("preflight from codeinit.site allowed", async () => { const r = await run(req("/resume/quota", { method: "OPTIONS", origin: "https://codeinit.site", headers: { "Access-Control-Request-Method": "GET" } })); assert.equal(r.status, 204); assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), "https://codeinit.site"); });
await t("lookalike domain denied", async () => assert.equal((await run(req("/resume/quota", { method: "OPTIONS", origin: "https://codeinit.site.evil.example" }))).status, 403));
await t("preflight from other origin denied", async () => { const r = await run(req("/chat", { method: "OPTIONS", origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("request from other origin denied", async () => { const r = await run(req("/chat", { body: msg(), tok: await token(), origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("no token -> 401", async () => assert.equal((await run(req("/chat", { body: msg() }))).status, 401));
await t("forged token -> 401", async () => assert.equal((await run(req("/chat", { body: msg(), tok: await token({}, { key: other.privateKey }) }))).status, 401));

await t("validation: bad provider", async () => assert.match(validateChat({ provider: "claude", messages: [{ role: "user", content: "x" }] }), /provider/));
await t("validation: bad model", async () => assert.match(validateChat({ provider: "gemini", model: "gpt-9", messages: [{ role: "user", content: "x" }] }), /model/));
await t("validation: last must be user", async () => assert.match(validateChat({ provider: "gemini", messages: [{ role: "assistant", content: "x" }] }), /last/));
await t("validation: system role not allowed in messages", async () => assert.ok(validateChat({ provider: "gemini", messages: [{ role: "system", content: "x" }] })));
await t("validation: temperature range", async () => { assert.ok(validateChat({ provider: "gemini", temperature: 2, messages: [{ role: "user", content: "x" }] })); assert.ok(validateChat({ provider: "gemini", temperature: "hot", messages: [{ role: "user", content: "x" }] })); assert.equal(validateChat({ provider: "gemini", temperature: 0.2, messages: [{ role: "user", content: "x" }] }), null); });
await t("validation: maxTokens allowed values", async () => { assert.ok(validateChat({ provider: "gemini", maxTokens: 99999, messages: [{ role: "user", content: "x" }] })); assert.equal(validateChat({ provider: "gemini", maxTokens: 2048, messages: [{ role: "user", content: "x" }] }), null); });
await t("validation: too long", async () => assert.ok(validateChat({ provider: "gemini", messages: [{ role: "user", content: "x".repeat(8001) }] })));

await t("models lists quota", async () => { const r = await run(req("/models", { method: "GET", tok: await token() })); assert.equal(r.status, 200); assert.equal(r.data.providers.gemini.left, 2); assert.equal(r.data.providers.grok.hasKey, false); });
await t("gemini chat works + counts quota", async () => {
  const r = await run(req("/chat", { body: { ...msg(), system: "be nice", messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }] }, tok: await token() }));
  assert.equal(r.status, 200); assert.equal(r.data.text, "gemini says hi (3 turns)"); assert.equal(r.data.left, 1);
  const g = calls.findLast((c) => c.url.includes("generativelanguage")); const gb = JSON.parse(g.init.body);
  assert.equal(g.init.headers["x-goog-api-key"], "test-gemini-key"); assert.equal(gb.contents[1].role, "model"); assert.equal(gb.systemInstruction.parts[0].text, "be nice");
  assert.ok(!g.url.includes("key="), "key must not be in URL");
});
await t("gemini provider error not counted", async () => { const r = await run(req("/chat", { body: msg("boom"), tok: await token() })); assert.equal(r.status, 502); const m = await run(req("/models", { method: "GET", tok: await token() })); assert.equal(m.data.providers.gemini.left, 1); });
await t("gemini busy is retried once", async () => { const r = await run(req("/chat", { body: msg("busy"), tok: await token({ sub: "retry" }) })); assert.equal(r.status, 200); assert.equal(globalThis.busyHits, 2, "one busy reply, then one retry"); });
await t("gemini sends low thinking level", async () => { const g = calls.findLast((c) => c.url.includes("generativelanguage")); assert.equal(JSON.parse(g.init.body).generationConfig.thinkingConfig.thinkingLevel, "low"); });
await t("temperature + maxTokens forwarded to gemini", async () => {
  const r = await run(req("/chat", { body: { ...msg("t"), temperature: 0.1, maxTokens: 256 }, tok: await token({ sub: "temp" }) })); assert.equal(r.status, 200);
  const g = JSON.parse(calls.findLast((c) => c.url.includes("generativelanguage")).init.body).generationConfig; assert.equal(g.temperature, 0.1); assert.equal(g.maxOutputTokens, 256);
});
await t("defaults when not given", async () => { await run(req("/chat", { body: msg("d"), tok: await token({ sub: "temp2" }) })); const g = JSON.parse(calls.findLast((c) => c.url.includes("generativelanguage")).init.body).generationConfig; assert.equal(g.temperature, 0.8); assert.equal(g.maxOutputTokens, 1024); });
await t("all listed gemini models accepted", async () => { for (const m of ["gemini-3.5-flash-lite", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemma-4-26b-a4b-it"]) assert.equal(validateChat({ provider: "gemini", model: m, messages: [{ role: "user", content: "x" }] }), null, m); });
await t("pro / retired models rejected", async () => { for (const m of ["gemini-3.1-pro-preview", "gemini-2.5-flash", "gemini-3.8-flash", "gemma-4-31b-it"]) assert.ok(validateChat({ provider: "gemini", model: m, messages: [{ role: "user", content: "x" }] }), m); });
await t("gemma: no thinking level, thought parts hidden", async () => {
  const r = await run(req("/chat", { body: { ...msg("g"), model: "gemma-4-26b-a4b-it" }, tok: await token({ sub: "gemma" }) }));
  assert.equal(r.status, 200); assert.equal(r.data.text, "gemma answer");
  const g = JSON.parse(calls.findLast((c) => c.url.includes("gemma-")).init.body); assert.equal(g.generationConfig.thinkingConfig, undefined);
});
await t("gemini daily limit enforced", async () => {
  assert.equal((await run(req("/chat", { body: msg(), tok: await token() }))).status, 200);
  const r = await run(req("/chat", { body: msg(), tok: await token() })); assert.equal(r.status, 429); assert.match(r.data.error, /used all 2/);
});
await t("limit is per account", async () => assert.equal((await run(req("/chat", { body: msg(), tok: await token({ sub: "bob" }) }))).status, 200));
await t("gemini key never returned to client", async () => { const r = await run(req("/models", { method: "GET", tok: await token({ sub: "carol" }) })); assert.ok(!JSON.stringify(r.data).includes("test-gemini-key")); });
await t("gemini not configured -> 503", async () => { const saved = env.GEMINI_API_KEY; delete env.GEMINI_API_KEY; const r = await run(req("/chat", { body: msg(), tok: await token({ sub: "dave" }) })); env.GEMINI_API_KEY = saved; assert.equal(r.status, 503); });

const grokChat = () => ({ body: { provider: "grok", messages: [{ role: "user", content: "hi" }] } });
const setKey = async (key, sub = "alice") => run(req("/grok-key", { body: { key }, tok: await token({ sub }) }));
await t("grok without saved key -> 400 needsKey", async () => { const r = await run(req("/chat", { ...grokChat(), tok: await token() })); assert.equal(r.status, 400); assert.equal(r.data.needsKey, true); });
await t("saving an invalid-looking key -> 400", async () => assert.equal((await setKey("short")).status, 400));
await t("saving a key xAI rejects (real 400) -> not saved, shows xAI reason", async () => { const r = await setKey("xai-badkey-1234567890abcdef"); assert.equal(r.status, 400); assert.match(r.data.error, /Incorrect API key/); assert.ok(!kv.has("gk:alice")); });
await t("save good key returns only last4", async () => { const r = await setKey("xai-goodkey-1234567890abcd"); assert.equal(r.status, 200); assert.deepEqual(r.data, { hasKey: true, last4: "abcd" }); });
await t("key encrypted at rest (not plain in KV)", async () => { const v = kv.get("gk:alice"); assert.ok(v); assert.ok(!v.includes("goodkey")); });
await t("/models shows hasKey + last4, never the key", async () => { const r = await run(req("/models", { method: "GET", tok: await token() })); assert.equal(r.data.providers.grok.hasKey, true); assert.equal(r.data.providers.grok.last4, "abcd"); assert.ok(!JSON.stringify(r.data).includes("goodkey")); });
await t("grok chat uses saved key (any device)", async () => { const r = await run(req("/chat", { ...grokChat(), tok: await token() })); assert.equal(r.status, 200); assert.equal(r.data.text, "grok says hi"); });
await t("grok uses max_completion_tokens (not deprecated max_tokens)", async () => { assert.equal(globalThis.lastGrokBody.max_completion_tokens, 1024); assert.equal(globalThis.lastGrokBody.max_tokens, undefined); });
await t("grok out of credits -> clear xAI message, key kept", async () => {
  kv.set("gk:cred", kv.get("gk:alice")); await setKey("xai-nocredit-1234567890abcd", "cred");
  const r = await run(req("/chat", { ...grokChat(), tok: await token({ sub: "cred" }) })); assert.match(r.data.error, /run out of credits/); assert.ok(!r.data.error.includes("nocredit"));
});
await t("grok xAI down -> friendly 502", async () => { await setKey("xai-xaidown-1234567890abcd", "down"); const r = await run(req("/chat", { ...grokChat(), tok: await token({ sub: "down" }) })); assert.equal(r.status, 502); assert.match(r.data.error, /having problems/); });
await t("revoked key at chat time -> needsKey and key removed", async () => {
  await setKey("xai-goodkey-1234567890abcd", "rev");
  const { saveGrokKey } = await import("./src/index.js"); await saveGrokKey(env, "rev", "xai-revoked-1234567890abcd");
  const r = await run(req("/chat", { ...grokChat(), tok: await token({ sub: "rev" }) }));
  assert.equal(r.status, 401); assert.equal(r.data.needsKey, true); assert.match(r.data.error, /Incorrect API key/); assert.ok(!kv.has("gk:rev"));
});
await t("other account cannot use alice's key", async () => { const r = await run(req("/chat", { ...grokChat(), tok: await token({ sub: "bob" }) })); assert.equal(r.status, 400); });
await t("ciphertext bound to uid (copy to bob fails)", async () => { kv.set("gk:bob", kv.get("gk:alice")); await assert.rejects(loadGrokKey(env, "bob")); const r = await run(req("/chat", { ...grokChat(), tok: await token({ sub: "bob" }) })); assert.equal(r.status, 400); kv.delete("gk:bob"); });
await t("grok does not use gemini quota", async () => assert.equal((await run(req("/chat", { ...grokChat(), tok: await token() }))).status, 200));
await t("delete key", async () => { const r = await run(req("/grok-key", { method: "DELETE", tok: await token() })); assert.equal(r.data.hasKey, false); assert.ok(!kv.has("gk:alice")); assert.equal((await run(req("/chat", { ...grokChat(), tok: await token() }))).status, 400); });
await t("grok-key needs sign-in", async () => assert.equal((await run(req("/grok-key", { body: { key: "xai-goodkey-1234567890abcd" } }))).status, 401));
await t("saving without enc key configured -> 503", async () => { const k = env.GROK_ENC_KEY; delete env.GROK_ENC_KEY; const r = await setKey("xai-goodkey-1234567890abcd", "zed"); env.GROK_ENC_KEY = k; assert.equal(r.status, 503); });
await t("preflight allows DELETE", async () => { const r = await run(req("/grok-key", { method: "OPTIONS" })); assert.match(r.res.headers.get("Access-Control-Allow-Methods"), /DELETE/); });

// ---------- AI Resume Builder proxy ----------
const resumeBody = (text = "polish this") => ({ systemInstruction: { parts: [{ text: "You polish resumes." }] }, contents: [{ role: "user", parts: [{ text }] }] });
const RES = "/resume/v1beta/models/gemini-3.5-flash:generateContent";
await t("resume: needs sign-in", async () => assert.equal((await run(req(RES, { body: resumeBody() }))).status, 401));
await t("resume: other origin denied", async () => assert.equal((await run(req(RES, { body: resumeBody(), tok: await token(), origin: "https://evil.example" }))).status, 403));
await t("resume: forwards to Gemini with the secret key, never returns it", async () => {
  calls.length = 0;
  const r = await run(req(RES, { body: resumeBody(), tok: await token({ sub: "res1" }) }));
  assert.equal(r.status, 200);
  assert.match(r.data.candidates[0].content.parts[0].text, /gemini says hi/);
  const g = calls.filter((c) => c.url.includes("generativelanguage"));
  assert.equal(g.length, 4, "all resume models asked in parallel");
  for (const c of g) assert.equal(c.init.headers["x-goog-api-key"], "test-gemini-key");
  assert.ok(!JSON.stringify(r.data).includes("test-gemini-key"));
  assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
});
await t("resume: strips unknown fields (tools etc.)", async () => {
  calls.length = 0;
  await run(req(RES, { body: { ...resumeBody(), tools: [{ googleSearch: {} }], safetySettings: [] }, tok: await token({ sub: "res2" }) }));
  const sent = JSON.parse(calls.find((c) => c.url.includes("generativelanguage")).init.body);
  assert.deepEqual(Object.keys(sent).sort(), ["contents", "generationConfig", "systemInstruction"]);
});
await t("resume: fastest model wins, others cancelled", async () => {
  calls.length = 0;
  const r = await run(req(RES, { body: resumeBody("slow-first"), tok: await token({ sub: "race1" }) }));
  assert.equal(r.status, 200); assert.equal(r.res.headers.get("X-Resume-Model"), "gemini-3.6-flash");
  const losers = calls.filter((c) => c.url.includes("generativelanguage") && !c.url.includes("gemini-3.6-flash:"));
  assert.ok(losers.every((c) => c.init.signal.aborted), "slower requests aborted");
});
await t("resume: busy models skipped, one free model answers", async () => {
  const r = await run(req(RES, { body: resumeBody("only-lite"), tok: await token({ sub: "race2" }) }));
  assert.equal(r.status, 200); assert.equal(r.res.headers.get("X-Resume-Model"), "gemini-3.5-flash-lite");
});
await t("resume: all models busy -> 429, not counted", async () => {
  const tok = await token({ sub: "race3" });
  const r = await run(req(RES, { body: resumeBody("all-busy"), tok }));
  assert.equal(r.status, 429);
  assert.equal((await run(req("/resume/quota", { method: "GET", tok }))).data.left, 30);
});
await t("resume: one request = one quota use (not four)", async () => {
  const tok = await token({ sub: "race4" });
  await run(req(RES, { body: resumeBody(), tok }));
  assert.equal((await run(req("/resume/quota", { method: "GET", tok }))).data.left, 29);
});
await t("resume: unknown model rejected", async () => assert.equal((await run(req("/resume/v1beta/models/gemini-9-ultra:generateContent", { body: resumeBody(), tok: await token() }))).status, 400));
await t("resume: bad body rejected", async () => assert.equal((await run(req(RES, { body: { contents: "x" }, tok: await token() }))).status, 400));
await t("resume: too much text rejected", async () => assert.equal((await run(req(RES, { body: resumeBody("x".repeat(130000)), tok: await token() }))).status, 400));
await t("resume: own daily limit (separate from playground)", async () => {
  env.RESUME_DAILY_LIMIT = "2";
  const tok = await token({ sub: "res3" });
  assert.equal((await run(req(RES, { body: resumeBody(), tok }))).status, 200);
  assert.equal((await run(req(RES, { body: resumeBody(), tok }))).status, 200);
  const r = await run(req(RES, { body: resumeBody(), tok }));
  assert.equal(r.status, 429); assert.match(r.data.error.message, /all 2 AI requests/);
  assert.equal((await run(req("/chat", { body: msg(), tok }))).status, 200);   // playground quota untouched
  const q = await run(req("/resume/quota", { method: "GET", tok }));
  assert.deepEqual(q.data, { dailyLimit: 2, left: 0 });
  delete env.RESUME_DAILY_LIMIT;
});
await t("resume: Gemini error is not counted", async () => {
  const tok = await token({ sub: "res4" });
  assert.equal((await run(req(RES, { body: resumeBody("boom"), tok }))).status, 502);
  assert.equal((await run(req("/resume/quota", { method: "GET", tok }))).data.left, 30);
});

console.log(`\n${passed} passed`);
