// Local tests for the Gen AI Worker. Run: node workers/backend/tests/genai.test.mjs
// Uses a locally generated RSA key to sign test Firebase tokens and a fake Google key server.
// The AI routes run against the real AI backend (workers/backend/src/ai) with a stand-in for Groq's API; without the
// AI_BACKEND binding they must answer 503 and never call out.
import assert from "node:assert/strict";
import { handle, verifyFirebaseToken, _resetJwks } from "../src/genai/index.js";
import * as backend from "../src/ai/groq.ts";

const ORIGIN = "https://vins-code.havinstechnologies.workers.dev";
const kp = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const other = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const now = Math.floor(Date.now() / 1000);
async function token(over = {}, { key = kp.privateKey, kid = "k1" } = {}) {
  const header = b64u(JSON.stringify({ alg: "RS256", kid, typ: "JWT" }));
  const payload = b64u(JSON.stringify({ iss: "https://securetoken.google.com/vins-code", aud: "vins-code", sub: "alice", iat: now, exp: now + 3600, auth_time: now, email: "a@example.com", ...over }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64u(sig)}`;
}

const fetcher = async (url) => {
  url = String(url);
  if (url.includes("googleapis.com/service_accounts")) return new Response(JSON.stringify({ keys: [jwk] }));
  throw new Error("unexpected fetch " + url);
};
const kv = new Map();
const QUOTA = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
const env = { QUOTA };   // no AI_BACKEND: nothing connected

// Groq stand-in: answers "answer from <model>", streams it in pieces, and records what it was sent.
const sent = [];
const groq = async (url, init = {}) => {
  url = String(url);
  if (url.endsWith("/models")) return Response.json({ data: [...new Set(Object.values(backend.MODELS).flat())].map((id) => ({ id })) });
  const body = JSON.parse(init.body);
  sent.push(body);
  const text = body.response_format ? '{"name":"Ada"}' : `answer from ${body.model}`;
  if (!body.stream) return Response.json({ model: body.model, choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { prompt_tokens: 7, completion_tokens: 2 } });
  const chunks = [...text.match(/.{1,5}/g).map((t) => ({ choices: [{ delta: { content: t } }] })), { choices: [{ delta: {}, finish_reason: "stop" }], x_groq: { usage: { prompt_tokens: 7, completion_tokens: 2 } } }];
  return new Response(chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") + "data: [DONE]\n\n");
};
const aiEnv = { GROQ_API_KEYS: "gk1,gk2" };
const AI_BACKEND = { chat: (r) => backend.chat(aiEnv, r, groq), stream: (r) => backend.stream(aiEnv, r, groq), models: () => backend.models(aiEnv, groq) };
const live = { QUOTA, AI_BACKEND, DAILY_LIMIT: "3", NOTEBOOK_DAILY_LIMIT: "unlimited", RESUME_DAILY_LIMIT: "30" };
const runLive = async (r) => { const res = await handle(r, live, fetcher); const text = await res.text(); let data = null; try { data = JSON.parse(text); } catch {} return { status: res.status, data, text, res }; };
const sse = (text) => text.split(/\r?\n\r?\n/).filter(Boolean).map((l) => JSON.parse(l.slice(6)));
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
await t("preflight from vins-code.havinstechnologies.workers.dev allowed", async () => { const r = await run(req("/resume/quota", { method: "OPTIONS", origin: "https://vins-code.havinstechnologies.workers.dev", headers: { "Access-Control-Request-Method": "GET" } })); assert.equal(r.status, 204); assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), "https://vins-code.havinstechnologies.workers.dev"); });
await t("lookalike domain denied", async () => assert.equal((await run(req("/resume/quota", { method: "OPTIONS", origin: "https://vins-code.havinstechnologies.workers.dev.evil.example" }))).status, 403));
await t("preflight from other origin denied", async () => { const r = await run(req("/chat", { method: "OPTIONS", origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("request from other origin denied", async () => { const r = await run(req("/chat", { body: msg(), tok: await token(), origin: "https://evil.example" })); assert.equal(r.status, 403); });
await t("no token -> 401", async () => assert.equal((await run(req("/chat", { body: msg() }))).status, 401));
await t("forged token -> 401", async () => assert.equal((await run(req("/chat", { body: msg(), tok: await token({}, { key: other.privateKey }) }))).status, 401));

const image = { mimeType: "image/jpeg", data: "AAAA" };
const nbBody = { vinsCodeTag: "abi", contents: [{ role: "user", parts: [{ text: "hi" }] }] };
await t("AI routes without the backend binding: 503, nothing stored", async () => {
  const tok = await token();
  for (const [path, body] of [["/chat", msg()], ["/voice/vision", { ...msg(), image }]]) {
    const r = await run(req(path, { body, tok }));
    assert.equal(r.status, 503, path); assert.equal(r.data.error, "AI isn't connected yet.", path);
  }
  for (const path of ["/notebook/v1beta/models/x:generateContent", "/resume/v1beta/models/x:streamGenerateContent"]) {
    const r = await run(req(path, { body: path.startsWith("/notebook") ? nbBody : { contents: [{ role: "user", parts: [{ text: "hi" }] }] }, tok }));
    assert.equal(r.status, 503, path); assert.equal(r.data.error.message, "AI isn't connected yet.", path);
  }
  assert.equal(kv.size, 0);
});
await t("models without the backend: none available", async () => {
  const { ai } = (await run(req("/models", { method: "GET", tok: await token() }))).data;
  assert.equal(ai.available, false); assert.deepEqual(ai.models, []);
});

// ---------- with the AI backend ----------
await t("models: Vins Code's models (no Groq ids), with today's quota", async () => {
  const r = await runLive(req("/models", { method: "GET", tok: await token() }));
  assert.deepEqual(r.data, { ai: { models: ["pro", "fast", "code"], default: "pro", available: true, vision: true, dailyLimit: 3, left: 3, unlimited: false } });
  assert.ok(!/groq|gpt-oss|qwen|llama/i.test(r.text));
});
await t("chat: answer, model, usage; quota counted", async () => {
  kv.clear(); sent.length = 0;
  const r = await runLive(req("/chat", { body: { model: "code", system: "be kind", maxTokens: 256, temperature: 0.3, ...msg() }, tok: await token() }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.data, { model: "code", text: `answer from ${backend.MODELS.code[0]}`, truncated: false, usage: { input: 7, output: 2 }, left: 2, unlimited: false });
  assert.deepEqual(sent[0].messages, [{ role: "system", content: "be kind" }, { role: "user", content: "hello" }]);
  assert.equal(sent[0].max_completion_tokens, 256);
});
await t("chat: old pages sending Gemini or Groq names get the default model", async () => {
  for (const body of [{ provider: "gemini", model: "gemini-3.5-flash" }, { provider: "groq", model: "openai/gpt-oss-20b" }]) {
    kv.clear();
    const r = await runLive(req("/chat", { body: { ...body, ...msg() }, tok: await token() }));
    assert.equal(r.status, 200); assert.equal(r.data.model, "pro");
  }
});
await t("chat: daily limit", async () => {
  const tok = await token();
  kv.clear();
  for (let i = 0; i < 3; i++) assert.equal((await runLive(req("/chat", { body: msg(), tok }))).status, 200);
  const r = await runLive(req("/chat", { body: msg(), tok }));
  assert.equal(r.status, 429); assert.match(r.data.error, /all 3 AI messages/);
});
await t("chat: bad input refused before the AI", async () => {
  sent.length = 0; kv.clear();
  const tok = await token();
  for (const body of [{ provider: "openai", ...msg() }, { model: "bad model!", ...msg() }, { maxTokens: 9999, ...msg() }, { messages: [{ role: "assistant", content: "x" }] }]) {
    assert.equal((await runLive(req("/chat", { body, tok }))).status, 400, JSON.stringify(body));
  }
  assert.equal(sent.length, 0);
});
await t("voice vision: the screen goes with the last message to a vision model", async () => {
  sent.length = 0; kv.clear();
  const history = [{ role: "user", content: "hi" }, { role: "assistant", content: "hello" }, { role: "user", content: "what's on my screen?" }];
  const r = await runLive(req("/voice/vision", { body: { model: "fast", messages: history, image }, tok: await token() }));
  assert.equal(r.status, 200);
  assert.equal(r.data.model, "vision");
  assert.equal(sent[0].model, backend.MODELS.vision[0]);
  const last = sent[0].messages.at(-1);
  assert.deepEqual(last.content, [{ type: "text", text: "what's on my screen?" }, { type: "image_url", image_url: { url: "data:image/jpeg;base64,AAAA" } }]);
  assert.equal(sent[0].messages[1].content, "hello");
  assert.equal((await runLive(req("/voice/vision", { body: { ...msg(), image: { mimeType: "image/gif", data: "AAAA" } }, tok: await token() }))).status, 400);
});
await t("notebook: Gemini in, Gemini out; connection tag required", async () => {
  sent.length = 0;
  const tok = await token();
  const r = await runLive(req("/notebook/v1beta/models/gemini-2.5-flash:generateContent", { body: { ...nbBody, systemInstruction: { parts: [{ text: "teach" }] }, generationConfig: { maxOutputTokens: 300, temperature: 0.1 } }, tok }));
  assert.equal(r.status, 200);
  assert.equal(r.data.candidates[0].content.parts[0].text, "answer from openai/gpt-oss-120b");
  assert.equal(r.data.candidates[0].finishReason, "STOP");
  assert.deepEqual(r.data.usageMetadata, { promptTokenCount: 7, candidatesTokenCount: 2, totalTokenCount: 9 });
  assert.equal(r.res.headers.get("X-Notebook-Left"), "unlimited");
  assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), ORIGIN);
  assert.equal(sent[0].max_completion_tokens, 300);
  assert.equal(sent[0].messages[0].content, "teach");
  assert.ok(!JSON.stringify(sent[0]).includes("abi"), "the tag is never sent on");
  assert.equal((await runLive(req("/notebook/v1beta/models/x:generateContent", { body: { ...nbBody, vinsCodeTag: "nobody" }, tok }))).status, 400);
  assert.equal((await runLive(req("/notebook/v1beta/models/x:generateContent", { body: { vinsCodeTag: "abi", contents: [] }, tok }))).status, 400);
});
await t("notebook: streaming in Gemini's SSE shape", async () => {
  const r = await runLive(req("/notebook/v1beta/models/fast:streamGenerateContent", { body: nbBody, tok: await token() }));
  assert.equal(r.status, 200);
  assert.match(r.res.headers.get("Content-Type"), /event-stream/);
  const chunks = sse(r.text);
  assert.equal(chunks.map((c) => c.candidates[0].content.parts[0].text).join(""), "answer from openai/gpt-oss-20b");
  assert.equal(chunks.at(-1).candidates[0].finishReason, "STOP");
  assert.equal(chunks.at(-1).modelVersion, "fast");
});
await t("resume: JSON mode, page images to a vision model, quota header", async () => {
  sent.length = 0; kv.clear();
  const tok = await token();
  let r = await runLive(req("/resume/v1beta/models/gemini-3.5-flash:generateContent", { body: { contents: [{ role: "user", parts: [{ text: "improve" }] }], generationConfig: { responseMimeType: "application/json" } }, tok }));
  assert.equal(r.status, 200);
  assert.equal(r.data.candidates[0].content.parts[0].text, '{"name":"Ada"}');
  assert.deepEqual(sent[0].response_format, { type: "json_object" });
  assert.equal(r.res.headers.get("X-Resume-Left"), "29");
  const pages = Array.from({ length: 7 }, () => ({ inlineData: { mimeType: "image/png", data: "AAAA" } }));
  r = await runLive(req("/resume/v1beta/models/gemini-3.5-flash:streamGenerateContent", { body: { contents: [{ role: "user", parts: [{ text: "read this resume" }, ...pages] }] }, tok }));
  assert.equal(r.status, 200);
  assert.equal(sent[1].model, backend.MODELS.vision[0]);
  assert.equal(sent[1].messages.at(-1).content.filter((p) => p.type === "image_url").length, 5, "Groq takes 5 images");
  assert.equal((await runLive(req("/resume/v1beta/models/x:generateContent", { body: { contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/gif", data: "AAAA" } }] }] }, tok }))).status, 400);
  assert.equal((await runLive(req("/resume/quota", { method: "GET", tok }))).data.left, 28);
});
await t("old routes are gone", async () => {
  const tok = await token();
  for (const path of ["/agent/run", "/agent/info", "/grok-key"]) assert.equal((await run(req(path, { body: {}, tok }))).status, 404, path);
});

// ---------- Vins Code CLI device login ----------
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
  assert.equal((await run(cliReq("/cli/approve", { body: { user_code: cli.user_code }, origin: "https://vins-code.havinstechnologies.workers.dev" }))).status, 401, "no login");
  assert.equal((await run(cliReq("/cli/approve", { body: { user_code: "ZZZZ-ZZZZ" }, auth: await token(), origin: "https://vins-code.havinstechnologies.workers.dev" }))).status, 404, "unknown code");
  const ok = await run(cliReq("/cli/approve", { body: { user_code: cli.user_code.toLowerCase().replace("-", " ") }, auth: await token(), origin: "https://vins-code.havinstechnologies.workers.dev" }));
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
await t("cli: token reads its account; chat answers and streams; bad tokens are refused", async () => {
  const me = await runLive(cliReq("/cli/me", { method: "GET", auth: cli.token }));
  assert.equal(me.status, 200);
  assert.deepEqual(me.data, { email: "a@example.com", providers: { vinscode: { available: true, default: "pro", models: ["pro", "fast", "code"] } } });
  const once = await runLive(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: cli.token }));
  assert.deepEqual(once.data, { provider: "vinscode", model: "pro", text: "answer from openai/gpt-oss-120b", truncated: false });
  const old = await runLive(cliReq("/cli/chat", { body: { provider: "gemini", stream: true, messages: [{ role: "user", content: "hi" }] }, auth: cli.token }));
  const events = sse(old.text);
  assert.equal(events.filter((e) => e.t).map((e) => e.t).join(""), "answer from openai/gpt-oss-120b");
  assert.deepEqual(events.at(-1), { done: true, provider: "vinscode", model: "pro", truncated: false });
  const off = await run(cliReq("/cli/chat", { body: { stream: true, messages: [{ role: "user", content: "hi" }] }, auth: cli.token }));
  assert.equal(off.status, 503); assert.equal(off.data.error, "AI isn't connected yet.");
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: "cit_" + "0".repeat(64) }))).status, 401);
  assert.equal((await run(cliReq("/cli/chat", { body: { messages: [{ role: "user", content: "hi" }] }, auth: await token() }))).status, 401, "a site login is not a CLI token");
});
await t("cli: logout revokes the token", async () => {
  assert.equal((await run(cliReq("/cli/logout", { auth: cli.token }))).status, 200);
  assert.equal((await run(cliReq("/cli/me", { method: "GET", auth: cli.token }))).status, 401);
});

console.log(`\n${passed} passed`);
