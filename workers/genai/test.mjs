// Local tests for the Gen AI Worker. Run: node workers/genai/test.mjs
// Uses a locally generated RSA key to sign test Firebase tokens and fake Google / Gemini / xAI servers.
import assert from "node:assert/strict";
import { handle, verifyFirebaseToken, validateChat, validateVoiceVision, cleanNotebookBody, _resetJwks, _resetGroq } from "./src/index.js";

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
    if (url.includes(":streamGenerateContent")) {
      const sse = (o) => `data: ${JSON.stringify(o)}\r\n\r\n`;
      return new Response(sse({ candidates: [{ content: { parts: [{ text: "thinking", thought: true }, { text: "Hel" }] } }] })
        + sse({ candidates: [{ content: { parts: [{ text: "lo **world**" }] }, finishReason: said === "long" ? "MAX_TOKENS" : "STOP" }] }), { headers: { "Content-Type": "text/event-stream" } });
    }
    if (url.includes("gemma-")) return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "secret reasoning", thought: true }, { text: "gemma answer" }] } }] }));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: `gemini says hi (${body.contents.length} turns)` }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 4 } }));
  }
  if (url === "https://api.groq.com/openai/v1/models") {
    globalThis.groqListCalls = (globalThis.groqListCalls || 0) + 1;
    return new Response(JSON.stringify({ data: [{ id: "openai/gpt-oss-20b", active: true }, { id: "llama-3.1-8b-instant", active: true }, { id: "llama-3.3-70b-versatile", active: false }, { id: "whisper-large-v3", active: true }] }));
  }
  if (url === "https://api.groq.com/openai/v1/chat/completions") {
    globalThis.lastGroq = { body: JSON.parse(init.body), auth: init.headers.Authorization };
    const said = globalThis.lastGroq.body.messages.at(-1).content;
    if (said === "groq-busy") return new Response("{}", { status: 429 });
    if (said === "groq-down") return new Response("oops", { status: 503 });
    if (globalThis.lastGroq.body.stream) {
      return new Response(["groq ", "streams"].map((c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`).join("")
        + `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`, { headers: { "Content-Type": "text/event-stream" } });
    }
    return new Response(JSON.stringify({ choices: [{ message: { content: "groq says hi" }, finish_reason: "stop" }], usage: { prompt_tokens: 3, completion_tokens: 3 } }));
  }
  throw new Error("unexpected fetch " + url);
};
const kv = new Map();
const env = { GEMINI_API_KEY: "test-gemini-key", GROQ_API_KEY: "test-groq-key", DAILY_LIMIT: "2", GROQ_DAILY_LIMIT: "2",
  QUOTA: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } } };
const req = (path, { method = "POST", body, tok, origin = ORIGIN, headers = {} } = {}) => new Request(`https://w.example${path}`, {
  method, body: body === undefined ? undefined : JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}), ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...headers },
});
const run = async (r) => { const res = await handle(r, env, fetcher); let data = null; try { data = await res.json(); } catch {} return { status: res.status, data, res }; };

let passed = 0;
const t = async (name, fn) => { _resetJwks(); _resetGroq(); try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "-", e.message); process.exitCode = 1; } };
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
await t("validation: all three optional connection tags", async () => {
  for (const codeInitTag of ["vardan", "veera", "abi"]) assert.equal(validateChat({ ...msg(), codeInitTag }), null, codeInitTag);
  assert.equal(validateChat(msg()), null, "clients without a tag remain compatible");
  assert.match(validateChat({ ...msg(), codeInitTag: "other" }), /vardan, veera, abi/);
  assert.ok(validateChat({ ...msg(), codeInitTag: 123 }));
});
await t("validation: too long", async () => assert.ok(validateChat({ provider: "gemini", messages: [{ role: "user", content: "x".repeat(8001) }] })));

await t("models lists quota", async () => { const r = await run(req("/models", { method: "GET", tok: await token() })); assert.equal(r.status, 200); assert.equal(r.data.providers.gemini.left, 2); assert.equal(r.data.providers.groq.left, 2); });
await t("gemini chat works + counts quota", async () => {
  const r = await run(req("/chat", { body: { ...msg(), codeInitTag: "abi", system: "be nice", messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "user", content: "c" }] }, tok: await token() }));
  assert.equal(r.status, 200); assert.equal(r.data.text, "gemini says hi (3 turns)"); assert.equal(r.data.left, 1);
  const g = calls.findLast((c) => c.url.includes("generativelanguage")); const gb = JSON.parse(g.init.body);
  assert.equal(g.init.headers["x-goog-api-key"], "test-gemini-key"); assert.equal(gb.contents[1].role, "model"); assert.equal(gb.systemInstruction.parts[0].text, "be nice");
  assert.equal(gb.codeInitTag, undefined, "connection selector is not forwarded to Gemini");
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

const groqChat = (content = "hi", model) => ({ body: { provider: "groq", ...(model ? { model } : {}), messages: [{ role: "user", content }] } });
await t("groq: only models this key can use are offered", async () => {
  const r = await run(req("/models", { method: "GET", tok: await token() }));
  assert.deepEqual(r.data.providers.groq.models, ["openai/gpt-oss-20b", "llama-3.1-8b-instant"]);   // 70b inactive, whisper not a chat model
  assert.equal(r.data.providers.groq.default, "openai/gpt-oss-20b"); assert.equal(r.data.providers.groq.available, true);
  assert.ok(!JSON.stringify(r.data).includes("test-groq-key"));
});
await t("groq: chat uses the secret key, reasoning kept out", async () => {
  const r = await run(req("/chat", { ...groqChat(), tok: await token({ sub: "gq1" }) }));
  assert.equal(r.status, 200); assert.equal(r.data.text, "groq says hi"); assert.equal(r.data.provider, "groq");
  assert.equal(globalThis.lastGroq.auth, "Bearer test-groq-key");
  assert.equal(globalThis.lastGroq.body.reasoning_effort, "low"); assert.equal(globalThis.lastGroq.body.include_reasoning, false);
  assert.equal(globalThis.lastGroq.body.max_completion_tokens, 1024);
  assert.ok(!JSON.stringify(r.data).includes("test-groq-key"));
});
await t("groq: llama gets no reasoning options", async () => {
  await run(req("/chat", { ...groqChat("hi", "llama-3.1-8b-instant"), tok: await token({ sub: "gq2" }) }));
  assert.equal(globalThis.lastGroq.body.reasoning_effort, undefined); assert.equal(globalThis.lastGroq.body.include_reasoning, undefined);
});
await t("groq: model the key can't use is refused", async () => {
  const r = await run(req("/chat", { ...groqChat("hi", "llama-3.3-70b-versatile"), tok: await token({ sub: "gq3" }) }));
  assert.equal(r.status, 400); assert.match(r.data.error, /isn't available/);
});
await t("groq: unknown model rejected", async () => assert.equal((await run(req("/chat", { ...groqChat("hi", "grok-4.7"), tok: await token() }))).status, 400));
await t("groq: busy -> 429 message, not counted", async () => {
  const tok = await token({ sub: "gq4" });
  const r = await run(req("/chat", { ...groqChat("groq-busy"), tok })); assert.equal(r.status, 429); assert.match(r.data.error, /Groq is busy/);
  assert.equal((await run(req("/models", { method: "GET", tok }))).data.providers.groq.left, 2);
});
await t("groq: down -> friendly 502", async () => { const r = await run(req("/chat", { ...groqChat("groq-down"), tok: await token({ sub: "gq5" }) })); assert.equal(r.status, 502); assert.match(r.data.error, /Groq could not answer/); });
await t("groq: own daily limit, separate from Gemini", async () => {
  const tok = await token({ sub: "gq6" });
  assert.equal((await run(req("/chat", { ...groqChat(), tok }))).status, 200);
  assert.equal((await run(req("/chat", { ...groqChat(), tok }))).status, 200);
  const r = await run(req("/chat", { ...groqChat(), tok })); assert.equal(r.status, 429); assert.match(r.data.error, /all 2 Groq messages/);
  assert.equal((await run(req("/chat", { body: msg(), tok }))).status, 200);   // Gemini still works
});
await t("groq: not set up -> 503 and not offered", async () => {
  const k = env.GROQ_API_KEY; delete env.GROQ_API_KEY;
  const r = await run(req("/chat", { ...groqChat(), tok: await token({ sub: "gq7" }) }));
  const m = await run(req("/models", { method: "GET", tok: await token({ sub: "gq7" }) }));
  env.GROQ_API_KEY = k;
  assert.equal(r.status, 503); assert.equal(m.data.providers.groq.available, false); assert.deepEqual(m.data.providers.groq.models, []);
});
await t("groq: model list cached (not fetched every request)", async () => {
  globalThis.groqListCalls = 0; const tok = await token({ sub: "gq8" });
  await run(req("/models", { method: "GET", tok })); await run(req("/chat", { ...groqChat(), tok })); await run(req("/chat", { ...groqChat(), tok }));
  assert.equal(globalThis.groqListCalls, 1);
});
await t("old /grok-key endpoint is gone", async () => assert.equal((await run(req("/grok-key", { body: { key: "xai-x" }, tok: await token() }))).status, 404));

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

// ---------- voice assistant screen vision ----------
const visionBody = (over = {}) => ({
  provider: "gemini",
  codeInitTag: "veera",
  model: "gemini-3.5-flash-lite",
  system: "Help with the visible screen.",
  messages: [{ role: "user", content: "What should I do next?" }],
  temperature: 0.4,
  maxTokens: 1024,
  image: { mimeType: "image/jpeg", data: "AAAA" },
  ...over,
});

await t("voice vision: validates bounded JPEG or PNG snapshots", async () => {
  assert.equal(validateVoiceVision(visionBody()), null);
  assert.equal(validateVoiceVision(visionBody({ image: { mimeType: "image/png", data: "AAAA" } })), null);
  assert.match(validateVoiceVision(visionBody({ image: null })), /required/);
  assert.match(validateVoiceVision(visionBody({ image: { mimeType: "image/gif", data: "AAAA" } })), /JPEG or PNG/);
  assert.match(validateVoiceVision(visionBody({ image: { mimeType: "image/jpeg", data: "not base64!" } })), /Invalid/);
  assert.match(validateVoiceVision(visionBody({ image: { mimeType: "image/jpeg", data: "A".repeat(1600004) } })), /oversized/);
});

await t("voice vision: requires login and allowed origin", async () => {
  assert.equal((await run(req("/voice/vision", { body: visionBody() }))).status, 401);
  assert.equal((await run(req("/voice/vision", { body: visionBody(), tok: await token(), origin: "https://evil.example" }))).status, 403);
});

await t("voice vision: sends snapshot to Gemini in memory and never echoes it", async () => {
  const before = calls.length;
  const r = await run(req("/voice/vision", { body: visionBody(), tok: await token({ sub: "vision-1" }) }));
  assert.equal(r.status, 200);
  assert.equal(r.data.text, "gemini says hi (1 turns)");
  assert.equal(r.data.left, 1);
  assert.ok(!JSON.stringify(r.data).includes("AAAA"), "snapshot is not returned to the browser");
  const call = calls.slice(before).findLast((item) => item.url.includes("generativelanguage"));
  const sent = JSON.parse(call.init.body);
  assert.equal(call.init.headers["x-goog-api-key"], "test-gemini-key");
  assert.deepEqual(sent.contents[0].parts[1], { inlineData: { mimeType: "image/jpeg", data: "AAAA" } });
  assert.equal(sent.codeInitTag, undefined);
});

await t("voice vision: malformed request is rejected before Google", async () => {
  const before = calls.filter((item) => item.url.includes("generativelanguage")).length;
  const r = await run(req("/voice/vision", { body: visionBody({ image: { mimeType: "image/gif", data: "AAAA" } }), tok: await token({ sub: "vision-bad" }) }));
  assert.equal(r.status, 400);
  assert.equal(calls.filter((item) => item.url.includes("generativelanguage")).length, before);
});

// ---------- notebook proxy (keyless AI for notebook code) ----------
const NB = "/notebook/v1beta/models/gemini-3.5-flash:generateContent";
const nbBody = (text = "what is multicloud devops", codeInitTag = "abi") => ({ codeInitTag, contents: [{ role: "user", parts: [{ text }] }] });

await t("notebook: proxies to Gemini with the server-side key, never the caller's", async () => {
  const tok = await token({ sub: "nb1" });
  const r = await run(req(NB, { body: { ...nbBody(), apiKey: "null" }, tok }));
  assert.equal(r.status, 200);
  const call = calls.findLast((c) => c.url.includes("generativelanguage"));
  assert.equal(call.init.headers["x-goog-api-key"], "test-gemini-key", "Worker attaches its own key");
  const providerBody = JSON.parse(call.init.body);
  assert.equal(providerBody.codeInitTag, undefined, "the connection tag is not sent to Google");
  assert.ok(!call.init.body.includes("null"), "the caller's api_key is never forwarded");
  assert.equal(r.res.headers.get("X-Notebook-Left"), "49");
});

await t("notebook: all three connection tags are accepted", async () => {
  for (const tag of ["vardan", "veera", "abi"]) {
    const r = await run(req(NB, { body: nbBody("hello", tag), tok: await token({ sub: `tag-${tag}` }) }));
    assert.equal(r.status, 200, tag);
  }
});

await t("notebook: missing or unknown connection tags are rejected", async () => {
  const tok = await token({ sub: "bad-tag" });
  const missing = { contents: nbBody().contents };
  assert.equal((await run(req(NB, { body: missing, tok }))).status, 400);
  const bad = await run(req(NB, { body: nbBody("hello", "abinash"), tok }));
  assert.equal(bad.status, 400);
  assert.match(bad.data.error.message, /vardan, veera, abi/);
});

await t("notebook: no login -> 401", async () => assert.equal((await run(req(NB, { body: nbBody() }))).status, 401));
await t("notebook: other origin denied", async () => assert.equal((await run(req(NB, { body: nbBody(), tok: await token(), origin: "https://evil.example" }))).status, 403));
await t("notebook: unknown model rejected", async () => {
  const r = await run(req("/notebook/v1beta/models/gpt-9:generateContent", { body: nbBody(), tok: await token() }));
  assert.equal(r.status, 400); assert.match(r.data.error.message, /Use one of/);
});
await t("notebook: bad body rejected", async () => assert.equal((await run(req(NB, { body: { codeInitTag: "abi", contents: "x" }, tok: await token() }))).status, 400));
await t("notebook: too much text rejected", async () => assert.equal((await run(req(NB, { body: nbBody("x".repeat(61000)), tok: await token() }))).status, 400));
await t("notebook: non-text parts rejected", async () => {
  const body = { codeInitTag: "abi", contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/png", data: "AA" } }] }] };
  assert.equal((await run(req(NB, { body, tok: await token() }))).status, 400);
});

await t("notebook: cleanNotebookBody keeps only safe fields", async () => {
  const out = cleanNotebookBody({
    codeInitTag: "abi",
    contents: [{ role: "model", parts: [{ text: "hi" }] }, { role: "user", parts: [{ text: "yo" }] }],
    systemInstruction: { parts: [{ text: "be brief" }] },
    generationConfig: { maxOutputTokens: 256, temperature: 0.3, responseMimeType: "application/json", candidateCount: 9 },
    tools: [{ codeExecution: {} }],
  });
  assert.deepEqual(out.contents.map((c) => c.role), ["model", "user"]);
  assert.equal(out.systemInstruction.parts[0].text, "be brief");
  assert.equal(out.generationConfig.maxOutputTokens, 256);
  assert.equal(out.generationConfig.temperature, 0.3);
  assert.equal(out.generationConfig.responseMimeType, "application/json");
  assert.equal(out.generationConfig.candidateCount, undefined, "unknown fields dropped");
  assert.equal(out.tools, undefined, "tools not passed through");
  assert.equal(out.codeInitTag, undefined, "connection selector not passed through");
  assert.equal(cleanNotebookBody({ contents: [] }), null);
  assert.equal(cleanNotebookBody(null), null);
});

await t("notebook: own daily limit, separate from the playground", async () => {
  const tok = await token({ sub: "nb2" });
  const small = { ...env, NOTEBOOK_DAILY_LIMIT: "2" };
  assert.equal((await handle(req(NB, { body: nbBody(), tok }), small, fetcher)).status, 200);
  assert.equal((await handle(req(NB, { body: nbBody(), tok }), small, fetcher)).status, 200);
  const r = await handle(req(NB, { body: nbBody(), tok }), small, fetcher);
  assert.equal(r.status, 429);
  const q = await run(req("/models", { method: "GET", tok }));
  assert.equal(q.data.providers.gemini.left, 2, "chat quota untouched");
});

await t("notebook: Gemini error is not counted", async () => {
  const tok = await token({ sub: "nb3" });
  assert.equal((await run(req(NB, { body: nbBody("boom"), tok }))).status, 502);
  assert.equal((await run(req("/notebook/quota", { method: "GET", tok }))).data.left, 50);
});

await t("notebook: quota endpoint lists the usable models", async () => {
  const r = await run(req("/notebook/quota", { method: "GET", tok: await token({ sub: "nb4" }) }));
  assert.equal(r.status, 200);
  assert.equal(r.data.dailyLimit, 50);
  assert.ok(r.data.models.includes("gemini-3.5-flash"));
});

await t("unlimited: no cap, nothing counted, left is null", async () => {
  const saved = { d: env.DAILY_LIMIT, n: env.NOTEBOOK_DAILY_LIMIT };
  env.DAILY_LIMIT = "unlimited"; env.NOTEBOOK_DAILY_LIMIT = "unlimited";
  try {
    const writes = kv.size;
    for (let i = 0; i < 5; i++) {
      const r = await run(req("/chat", { body: msg(`hi ${i}`), tok: await token({ sub: "unlimited-user", user_id: "unlimited-user" }) }));
      assert.equal(r.status, 200, `request ${i + 1} allowed`);
      assert.equal(r.data.left, null);
      assert.equal(r.data.unlimited, true);
    }
    assert.equal(kv.size, writes, "no quota counters written");
    const m = await run(req("/models", { method: "GET", tok: await token({ sub: "unlimited-user", user_id: "unlimited-user" }) }));
    assert.equal(m.data.providers.gemini.unlimited, true);
    const nb = await run(req("/notebook/quota", { method: "GET", tok: await token({ sub: "unlimited-user", user_id: "unlimited-user" }) }));
    assert.equal(nb.data.unlimited, true);
  } finally { env.DAILY_LIMIT = saved.d; env.NOTEBOOK_DAILY_LIMIT = saved.n; }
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
});
await t("cli: token chats and reads its account; bad tokens are refused", async () => {
  const me = await run(cliReq("/cli/me", { method: "GET", auth: cli.token }));
  assert.equal(me.status, 200);
  assert.ok(me.data.providers.gemini.models.length);
  const chat = await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: cli.token }));
  assert.equal(chat.status, 200);
  assert.equal(typeof chat.data.text, "string");
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [] }, auth: cli.token }))).status, 400);
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: "cit_" + "0".repeat(64) }))).status, 401);
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: await token() }))).status, 401, "a site login is not a CLI token");
});
const events = async (res) => (await res.text()).split("\n\n").filter(Boolean).map((e) => JSON.parse(e.replace(/^data: /, "")));
await t("cli: stream sends the answer piece by piece (gemini, thoughts hidden)", async () => {
  const res = await handle(cliReq("/cli/chat", { body: { stream: true, messages: [{ role: "user", content: "hi" }] }, auth: cli.token }), env, fetcher);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Content-Type"), /text\/event-stream/);
  const ev = await events(res);
  assert.deepEqual(ev.filter((e) => e.t).map((e) => e.t), ["Hel", "lo **world**"]);
  assert.deepEqual(ev.at(-1), { done: true, provider: "gemini", model: "gemini-3.5-flash-lite", truncated: false });
  assert.ok(calls.at(-1).url.endsWith(":streamGenerateContent?alt=sse"));
});
await t("cli: stream marks a cut-off answer and works for groq", async () => {
  const cut = await events(await handle(cliReq("/cli/chat", { body: { stream: true, messages: [{ role: "user", content: "long" }] }, auth: cli.token }), env, fetcher));
  assert.equal(cut.at(-1).truncated, true);
  const groq = await events(await handle(cliReq("/cli/chat", { body: { stream: true, provider: "groq", model: "llama-3.1-8b-instant", messages: [{ role: "user", content: "hi" }] }, auth: cli.token }), env, fetcher));
  assert.equal(groq.filter((e) => e.t).map((e) => e.t).join(""), "groq streams");
  assert.equal(groq.at(-1).done, true);
});
await t("cli: stream errors before the answer starts are plain JSON", async () => {
  const r = await run(cliReq("/cli/chat", { body: { stream: true, messages: [{ role: "user", content: "all-busy" }] }, auth: cli.token }));
  assert.equal(r.status, 429);
  assert.match(r.data.error, /quota/);
  const g = await run(cliReq("/cli/chat", { body: { stream: true, provider: "groq", model: "llama-3.1-8b-instant", messages: [{ role: "user", content: "groq-busy" }] }, auth: cli.token }));
  assert.equal(g.status, 429);
});
await t("cli: logout revokes the token", async () => {
  assert.equal((await run(cliReq("/cli/logout", { auth: cli.token }))).status, 200);
  assert.equal((await run(cliReq("/cli/me", { method: "GET", auth: cli.token }))).status, 401);
});

console.log(`\n${passed} passed`);
